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

//! The provider's tasks (src/tasks), as the routes come to need them.

pub mod audio;
pub mod audio_alternative;
pub mod background_writes;
pub mod captcha_type_selection;
pub mod client;
pub mod cron;
pub mod decision;
pub mod decoded;
pub mod decision_input;
pub mod decision_machine;
pub mod detection;
pub mod dns_event;
pub mod dns_sidecar_health;
pub mod email;
pub mod escalation;
pub mod frictionless;
pub mod image;
pub mod interactive;
pub mod post_solve_routing;
pub mod pow;
pub mod puzzle;
pub mod puzzle_key;
pub mod request;
pub mod scheduled_task_lease;
pub mod served_captcha_ids;
pub mod schedulers;
pub mod shadow_rules;
pub mod spam;
pub mod spam_sync;
pub mod traffic;
pub mod usage_counters;
pub mod verify;
#[cfg(test)]
mod verify_helpers_equivalence;
