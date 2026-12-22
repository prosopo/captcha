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

//! RFC 9421 §2.5 signature base for the components Web Bot Auth signers cover: OpenAI signs
//! `@authority`, `@method` and `signature-agent`; Google signs `@target-uri`, `@method` and
//! `signature-agent;key="g"`. Anything else is an error, which the verifier reports as an
//! unsupported component.

use std::fmt;

use crate::structured_fields::{get_dictionary_member, CoveredComponent, ParamValue};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SignatureBaseInput {
    /// RFC 9421 §2.2.3: host and optional port, lowercased.
    pub authority: String,
    pub method: String,
    /// The full request URI the signer targeted, verbatim.
    pub target_uri: String,
    pub path: String,
    /// The `Signature-Agent` header exactly as received, quotes intact.
    pub signature_agent: String,
}

/// Why a signature base cannot be rebuilt. `Display` gives the TS error message.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SignatureBaseError {
    UnsupportedComponent { name: String },
    InvalidKeyParameter { name: String },
    MissingDictionaryMember { name: String, key: String },
}

impl fmt::Display for SignatureBaseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            SignatureBaseError::UnsupportedComponent { name } => write!(
                f,
                "unsupported covered component \"{name}\" for Web Bot Auth"
            ),
            SignatureBaseError::InvalidKeyParameter { name } => {
                write!(f, "invalid key parameter on \"{name}\"")
            }
            SignatureBaseError::MissingDictionaryMember { name, key } => {
                write!(f, "\"{name}\" has no member \"{key}\"")
            }
        }
    }
}

impl std::error::Error for SignatureBaseError {}

fn signature_agent_value(
    component: &CoveredComponent,
    header: &str,
) -> Result<String, SignatureBaseError> {
    match component.params.get("key") {
        None => Ok(header.to_string()),
        Some(ParamValue::String(key)) => get_dictionary_member(header, key)
            .map(str::to_string)
            .ok_or_else(|| SignatureBaseError::MissingDictionaryMember {
                name: component.name.clone(),
                key: key.clone(),
            }),
        Some(_) => Err(SignatureBaseError::InvalidKeyParameter {
            name: component.name.clone(),
        }),
    }
}

fn component_value(
    component: &CoveredComponent,
    values: &SignatureBaseInput,
) -> Result<String, SignatureBaseError> {
    match component.name.as_str() {
        "@authority" => Ok(values.authority.clone()),
        "@method" => Ok(values.method.clone()),
        "@target-uri" => Ok(values.target_uri.clone()),
        "@path" => Ok(values.path.clone()),
        "signature-agent" => signature_agent_value(component, &values.signature_agent),
        other => Err(SignatureBaseError::UnsupportedComponent {
            name: other.to_string(),
        }),
    }
}

pub fn build_signature_base(
    covered_components: &[CoveredComponent],
    values: &SignatureBaseInput,
    signature_params_serialised: &str,
) -> Result<String, SignatureBaseError> {
    let mut lines: Vec<String> = Vec::with_capacity(covered_components.len() + 1);
    for component in covered_components {
        lines.push(format!(
            "{}: {}",
            component.identifier,
            component_value(component, values)?
        ));
    }
    lines.push(format!(
        "\"@signature-params\": {signature_params_serialised}"
    ));
    Ok(lines.join("\n"))
}
