// Copyright 2021-2026 Prosopo (UK) Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

use unicode_normalization::UnicodeNormalization;
use unicode_properties::{GeneralCategory, GeneralCategoryGroup, UnicodeGeneralCategory};

fn group(c: char) -> GeneralCategoryGroup {
    c.general_category_group()
}

/// `normaliseForMatching`: the letters and digits of `text`, lower-cased,
/// after NFKD with the combining marks dropped, so names that differ only in
/// punctuation, spacing, case, accents or full-width forms compare equal.
pub fn normalise_for_matching(text: &str) -> String {
    // unicode-normalization's tables are a Unicode version ahead of the
    // general categories (and of V8), and decompose characters those leave
    // unassigned; V8 drops such characters as neither letters nor digits.
    let unmarked: String = text
        .chars()
        .filter(|c| c.general_category() != GeneralCategory::Unassigned)
        .nfkd()
        .filter(|c| group(*c) != GeneralCategoryGroup::Mark)
        .collect();
    unmarked
        .to_lowercase()
        .chars()
        .filter(|c| {
            matches!(
                group(*c),
                GeneralCategoryGroup::Letter | GeneralCategoryGroup::Number
            )
        })
        .collect()
}

#[cfg(test)]
mod tests {
    // Ported from src/tests/text.unit.test.ts
    use super::*;

    #[test]
    fn drops_case_punctuation_and_whitespace() {
        assert_eq!(
            normalise_for_matching("  Example Hosting , Inc. "),
            "examplehostinginc"
        );
        assert_eq!(
            normalise_for_matching("Example Hosting,Inc."),
            "examplehostinginc"
        );
    }

    #[test]
    fn folds_accents_and_full_width_forms() {
        assert_eq!(normalise_for_matching("Ｔéléhost　Ｓ.Ａ."), "telehostsa");
    }

    #[test]
    fn keeps_letters_and_digits_from_non_latin_scripts() {
        assert_eq!(
            normalise_for_matching("さくらインターネット 株式会社"),
            "さくらインターネット株式会社"
        );
        assert_eq!(normalise_for_matching("M247 Europe SRL"), "m247europesrl");
    }

    #[test]
    fn returns_an_empty_string_for_punctuation_only_input() {
        assert_eq!(normalise_for_matching(" -., "), "");
    }
}
