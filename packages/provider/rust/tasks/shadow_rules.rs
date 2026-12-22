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

//! shadowRules.ts.

use serde_json::Value;

/// `mergeShadowRules`: the rules a session recorded and the ones matched now, each once, the
/// recorded first; none when both are empty.
pub fn merge_shadow_rules(recorded: Option<&Value>, matched: Option<&[String]>) -> Option<Vec<Value>> {
    let mut merged: Vec<Value> = Vec::new();
    let recorded: &[Value] = recorded.and_then(Value::as_array).map_or(&[], Vec::as_slice);
    let matched: Vec<Value> = matched.unwrap_or_default().iter().map(|rule| Value::String(rule.clone())).collect();
    for rule in recorded.iter().chain(matched.iter()) {
        if !merged.contains(rule) {
            merged.push(rule.clone());
        }
    }
    (!merged.is_empty()).then_some(merged)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn keeps_the_recorded_rules_first_and_each_rule_once() {
        let matched: Vec<String> = vec!["b".to_string(), "c".to_string()];
        assert_eq!(merge_shadow_rules(Some(&json!(["a", "b"])), Some(&matched)), Some(vec![json!("a"), json!("b"), json!("c")]));
    }

    #[test]
    fn has_none_when_neither_side_has_any() {
        assert_eq!(merge_shadow_rules(None, None), None);
        assert_eq!(merge_shadow_rules(Some(&json!([])), Some(&[])), None);
    }
}
