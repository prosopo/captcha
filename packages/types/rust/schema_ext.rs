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

//! zod builders the schema library does not have yet, composed from the ones it has.

use prosopo_api_route::schema::{any, Data, IssueData, Schema};
use serde_json::{json, Map, Value};

/// An issue another schema reported, raised again at the current path with its key order.
pub(crate) fn reraise(issue: Map<String, Value>) -> IssueData {
    issue
        .into_iter()
        .fold(IssueData::new(), |data, (key, value)| data.with(&key, value))
}

fn join_values(values: &[Value]) -> String {
    values
        .iter()
        .map(|value| match value {
            Value::String(text) => format!("'{text}'"),
            other => other.to_string(),
        })
        .collect::<Vec<String>>()
        .join(" | ")
}

/// `discriminatedUnion(discriminator, options)` as zod 3.23 parses it: a non-object is an
/// `invalid_type`, an unknown discriminator an `invalid_union_discriminator` at the
/// discriminator's path, and otherwise the matching option decides.
pub(crate) fn discriminated_union(
    discriminator: &'static str,
    options: Vec<(Value, Schema)>,
) -> Schema {
    any().transform(move |data: Data, ctx| {
        let chosen: &Schema = match &data {
            Some(Value::Object(map)) => {
                match options
                    .iter()
                    .find(|(value, _)| map.get(discriminator) == Some(value))
                {
                    Some((_, schema)) => schema,
                    None => {
                        let values: Vec<Value> =
                            options.iter().map(|(value, _)| value.clone()).collect();
                        ctx.add_issue(
                            IssueData::code("invalid_union_discriminator")
                                .with("options", Value::Array(values.clone()))
                                .with("path", json!([discriminator]))
                                .with(
                                    "message",
                                    format!(
                                        "Invalid discriminator value. Expected {}",
                                        join_values(&values)
                                    ),
                                ),
                        );
                        return None;
                    }
                }
            }
            _ => &options[0].1,
        };
        match chosen.safe_parse(data.as_ref()) {
            Ok(parsed) => parsed,
            Err(issues) => {
                for issue in issues {
                    ctx.add_issue(reraise(issue));
                }
                None
            }
        }
    })
}
