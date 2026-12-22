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

use std::path::{Path, PathBuf};

use url::Url;

use crate::error::UtilError;

/// `packageDir` for a module's file path: the nearest ancestor directory of
/// the module holding a package.json, `None` when there is none.
pub fn package_dir(module: &Path) -> Option<PathBuf> {
    module
        .parent()?
        .ancestors()
        .find(|dir| dir.join("package.json").exists())
        .map(Path::to_path_buf)
}

/// `packageDir(moduleUrl)`: [`package_dir`] for a `file:` URL, as
/// `import.meta.url` gives it.
pub fn package_dir_of_url(module_url: &str) -> Result<Option<PathBuf>, UtilError> {
    let url = Url::parse(module_url).map_err(|_| UtilError::new("Invalid URL"))?;
    if url.scheme() != "file" {
        return Err(UtilError::new("The URL must be of scheme file"));
    }
    let path = url
        .to_file_path()
        .map_err(|()| UtilError::new("File URL path must be absolute"))?;
    Ok(package_dir(&path))
}

#[cfg(test)]
mod tests {
    // Ported from src/tests/packageDir.unit.test.ts
    use std::fs;

    use super::*;

    fn package_root() -> tempfile::TempDir {
        let root = tempfile::Builder::new()
            .prefix("packageDir-")
            .tempdir()
            .unwrap();
        fs::write(root.path().join("package.json"), "{}").unwrap();
        root
    }

    fn module_url(path: &Path) -> Url {
        Url::from_file_path(path).unwrap()
    }

    #[test]
    fn finds_the_package_from_a_module_in_src() {
        let root = package_root();
        let module = root.path().join("src").join("index.ts");
        assert_eq!(package_dir(&module).as_deref(), Some(root.path()));
    }

    #[test]
    fn finds_the_same_package_from_a_deeper_build_variant() {
        let root = package_root();
        let module = root
            .path()
            .join("dist")
            .join("esm")
            .join("api")
            .join("x.js");
        assert_eq!(package_dir(&module).as_deref(), Some(root.path()));
    }

    #[test]
    fn accepts_the_url_as_a_string() {
        let root = package_root();
        let url = module_url(&root.path().join("src").join("a.ts"));
        assert_eq!(
            package_dir_of_url(url.as_str()).unwrap().as_deref(),
            Some(root.path())
        );
    }

    #[test]
    fn stops_at_the_nearest_package_json() {
        let root = package_root();
        let nested = root.path().join("node_modules").join("dep");
        fs::create_dir_all(nested.join("lib")).unwrap();
        fs::write(nested.join("package.json"), "{}").unwrap();
        assert_eq!(package_dir(&nested.join("lib").join("i.js")), Some(nested));
    }

    #[test]
    fn is_none_when_no_package_json_is_above_the_module() {
        let root = package_root();
        fs::remove_file(root.path().join("package.json")).unwrap();
        assert_eq!(package_dir(&root.path().join("src").join("a.ts")), None);
    }

    #[test]
    fn finds_this_package_from_its_own_module() {
        let own = package_dir(Path::new(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/rust/package_dir.rs"
        )))
        .unwrap();
        let manifest = fs::read_to_string(own.join("package.json")).unwrap();
        let manifest: serde_json::Value = serde_json::from_str(&manifest).unwrap();
        assert_eq!(manifest["name"], "@prosopo/util");
    }

    #[test]
    fn rejects_a_url_that_is_not_a_file_url() {
        assert!(package_dir_of_url("https://example.com/a.js").is_err());
    }
}
