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

//! interactiveCaptchaManager.ts's `submitInteractiveCaptchaSolution`, the submission the
//! puzzle, audio and icon-order solution routes share, with each type's grading
//! (puzzleTasksUtils.ts, audioTasksUtils.ts, icon-order-assets' `gradeClicks`).

use crate::tasks::detection::{collector_length, DecodedSubmission, DetectionServices, PackedBehaviour};
use crate::tasks::decision::RoutingBaseline;
use crate::tasks::escalation::{Escalation, PostSolve, PostSolveSubject};
use crate::tasks::pow::{challenge_timestamp, check_pow_signature, coords_of, submitted_session, PowSolutionError};
use crate::tasks::usage_counters::build_all_window_increments;
use crate::tasks::verify::VerifyServices;
use bson::Document;
use prosopo_database::challenges::{Coords, Interactive};
use prosopo_database::records::{ChallengeRecord, StoredResult};
use prosopo_icon_order_assets::{grade_clicks, Click, IconTargetGeometry};
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::api_types::ClientMetaData;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::datasets::CaptchaStatus;
use prosopo_types::decision_machine::{CounterCaptchaType, CounterKind};
use prosopo_types::reasons::ResultReason;
use prosopo_types::stored::SimdReadingsStage;
use prosopo_types_database::number::json_to_bson;
use prosopo_types::challenge_marks::{icon_order_trail, puzzle_trail, trail_in_batch, trail_json, TrailPoint};
use serde_json::{json, Map, Value};

/// `FAR_PUZZLE_MISS_DISTANCE`.
pub const FAR_PUZZLE_MISS_DISTANCE: f64 = 50.0;

/// `PUZZLE_BOARD_WIDTH` / `PUZZLE_BOARD_HEIGHT` / `PUZZLE_BACKGROUND_DRIFT` / `PUZZLE_BACKGROUND_ZOOM` in @prosopo/types.
const PUZZLE_BOARD_CENTRE: (f64, f64) = (150.0, 100.0);
const PUZZLE_BACKGROUND_DRIFT: f64 = 0.08;
const PUZZLE_BACKGROUND_ZOOM: f64 = 1.03;

/// `puzzleDropDistance`.
pub fn puzzle_drop_distance(final_x: f64, final_y: f64, target_x: f64, target_y: f64) -> f64 {
    ((final_x - target_x).powi(2) + (final_y - target_y).powi(2)).sqrt()
}

/// `displayedPuzzlePoint`: where a background point appears while the piece is held at `piece`.
fn displayed_puzzle_point(point: (f64, f64), piece: (f64, f64), origin: (f64, f64)) -> (f64, f64) {
    let (centre_x, centre_y) = PUZZLE_BOARD_CENTRE;
    (
        centre_x + PUZZLE_BACKGROUND_ZOOM * (point.0 - centre_x) - (piece.0 - origin.0) * PUZZLE_BACKGROUND_DRIFT,
        centre_y + PUZZLE_BACKGROUND_ZOOM * (point.1 - centre_y) - (piece.1 - origin.1) * PUZZLE_BACKGROUND_DRIFT,
    )
}

/// `validatePuzzleSolution`: within `tolerance` of the target as it appeared on the board at the drop.
pub fn validate_puzzle_solution(final_point: (f64, f64), target: (f64, f64), origin: (f64, f64), tolerance: f64) -> bool {
    let (displayed_x, displayed_y) = displayed_puzzle_point(target, final_point, origin);
    puzzle_drop_distance(final_point.0, final_point.1, displayed_x, displayed_y) <= tolerance
}

/// `normaliseAudioAnswer`: the ASCII digits, in order.
pub fn normalise_audio_answer(raw: &str) -> String {
    raw.chars().filter(char::is_ascii_digit).collect()
}

/// `validateAudioSolution`: the digits match exactly, and neither side is empty.
pub fn validate_audio_solution(submitted: &str, expected: &str) -> bool {
    let normalised: String = normalise_audio_answer(submitted);
    !normalised.is_empty() && !expected.is_empty() && normalised == expected
}

/// What a submission answered, by type, as the parsed body has it.
pub enum Answer<'a> {
    Puzzle { final_x: f64, final_y: f64, puzzle_events: &'a Value },
    Audio { answer: &'a str, replays: f64, audio_events: Value },
    IconOrder { clicks: &'a Value, icon_order_events: &'a Value },
}

impl Answer<'_> {
    /// The routing machine's phase after this type's solve.
    fn phase(&self) -> &'static str {
        match self {
            Answer::Puzzle { .. } => "postPuzzle",
            Answer::Audio { .. } => "postAudio",
            Answer::IconOrder { .. } => "postIconOrder",
        }
    }

    /// `logLabel`.
    fn label(&self) -> &'static str {
        match self {
            Answer::Puzzle { .. } => "puzzle",
            Answer::Audio { .. } => "audio",
            Answer::IconOrder { .. } => "icon-order",
        }
    }

    /// `rawFor`: what of the answer and its record the routing machine reads, the trail the
    /// input batch carries over the one sent beside it.
    fn routing_raw(&self, record: &ChallengeRecord, challenge: &str, input: Option<&Value>) -> Result<Map<String, Value>, String> {
        let mut raw: Map<String, Value> = Map::new();
        let point = |x: Option<f64>, y: Option<f64>| {
            let mut out: Map<String, Value> = Map::new();
            for (key, value) in [("x", x), ("y", y)] {
                if let Some(value) = value {
                    out.insert(key.to_string(), json!(value));
                }
            }
            Value::Object(out)
        };
        match self {
            Answer::Puzzle { puzzle_events, .. } => {
                let trail: Option<Vec<TrailPoint>> = trail_in_batch(input, challenge, puzzle_trail)?;
                raw.insert("puzzleEvents".to_string(), trail.map_or_else(|| (*puzzle_events).clone(), |trail| trail_json(&trail)));
                raw.insert("puzzleOrigin".to_string(), point(record.origin_x, record.origin_y));
                raw.insert("puzzleTarget".to_string(), point(record.target_x, record.target_y));
            }
            Answer::Audio { replays, audio_events, .. } => {
                raw.insert("audioEvents".to_string(), audio_events.clone());
                raw.insert("audioReplays".to_string(), json!(replays));
            }
            Answer::IconOrder { clicks, icon_order_events } => {
                let trail: Option<Vec<TrailPoint>> = trail_in_batch(input, challenge, icon_order_trail)?;
                raw.insert("iconOrderEvents".to_string(), trail.map_or_else(|| (*icon_order_events).clone(), |trail| trail_json(&trail)));
                raw.insert("iconOrderClicks".to_string(), (*clicks).clone());
            }
        }
        Ok(raw)
    }

    fn kind(&self) -> Interactive {
        match self {
            Answer::Puzzle { .. } => Interactive::Puzzle,
            Answer::Audio { .. } => Interactive::Audio,
            Answer::IconOrder { .. } => Interactive::IconOrder,
        }
    }

    fn is_correct(&self, record: &ChallengeRecord) -> bool {
        let number = |value: Option<f64>| value.unwrap_or(f64::NAN);
        match self {
            Answer::Puzzle { final_x, final_y, .. } => validate_puzzle_solution(
                (*final_x, *final_y),
                (number(record.target_x), number(record.target_y)),
                (number(record.origin_x), number(record.origin_y)),
                number(record.tolerance),
            ),
            Answer::Audio { answer, .. } => validate_audio_solution(answer, record.answer.as_deref().unwrap_or_default()),
            Answer::IconOrder { clicks, .. } => {
                let targets: Vec<IconTargetGeometry> =
                    record.targets.iter().flatten().map(|target| IconTargetGeometry { x: target.x, y: target.y, size: target.size }).collect();
                let clicks: Vec<Click> = clicks
                    .as_array()
                    .into_iter()
                    .flatten()
                    .map(|click| Click { x: click.get("x").and_then(Value::as_f64).unwrap_or(f64::NAN), y: click.get("y").and_then(Value::as_f64).unwrap_or(f64::NAN) })
                    .collect();
                grade_clicks(&targets, &clicks, number(record.tolerance))
            }
        }
    }

    /// `isFarMiss`: a puzzle dropped `FAR_PUZZLE_MISS_DISTANCE` or more from its target. Only
    /// the puzzle counts far misses.
    fn is_far_miss(&self, record: &ChallengeRecord) -> bool {
        match self {
            Answer::Puzzle { final_x, final_y, .. } => {
                puzzle_drop_distance(*final_x, *final_y, record.target_x.unwrap_or(f64::NAN), record.target_y.unwrap_or(f64::NAN)) >= FAR_PUZZLE_MISS_DISTANCE
            }
            _ => false,
        }
    }

    /// `persistInteraction`: the raw interaction, whatever the verdict; the trail left off when
    /// the stored input batch carries it.
    fn interaction(&self, record: &ChallengeRecord, challenge: &str, stored_input: Option<&Value>) -> Result<Document, String> {
        let mut out: Document = Document::new();
        match self {
            Answer::Puzzle { final_x, final_y, puzzle_events } => {
                if trail_in_batch(stored_input, challenge, puzzle_trail)?.is_none() {
                    out.insert("puzzleEvents", json_to_bson(puzzle_events));
                }
                out.insert("finalX", prosopo_types_database::number::js_number(*final_x));
                out.insert("finalY", prosopo_types_database::number::js_number(*final_y));
                let distance: f64 = puzzle_drop_distance(*final_x, *final_y, record.target_x.unwrap_or(f64::NAN), record.target_y.unwrap_or(f64::NAN));
                out.insert("distanceFromTarget", prosopo_types_database::number::js_number(distance));
            }
            Answer::Audio { answer, replays, audio_events } => {
                out.insert("audioEvents", json_to_bson(audio_events));
                out.insert("replays", *replays);
                out.insert("submittedAnswer", normalise_audio_answer(answer));
            }
            Answer::IconOrder { clicks, icon_order_events } => {
                out.insert("clicks", json_to_bson(clicks));
                if trail_in_batch(stored_input, challenge, icon_order_trail)?.is_none() {
                    out.insert("iconOrderEvents", json_to_bson(icon_order_events));
                }
            }
        }
        Ok(out)
    }
}

/// What an interactive submission carries besides its answer.
pub struct InteractiveSubmission<'a> {
    pub challenge: &'a str,
    pub provider_signature: &'a str,
    pub timeout: f64,
    pub user_signature: &'a str,
    pub ip: &'a str,
    pub behavioral_data: Option<&'a str>,
    pub salt: Option<&'a str>,
    pub simd_readings: Option<&'a str>,
    pub client_meta_data: Option<&'a ClientMetaData>,
    pub answer: Answer<'a>,
}

/// What the interactive submission needs of the provider.
pub struct InteractiveServices<'a> {
    pub services: &'a VerifyServices,
    pub detection: DetectionServices<'a>,
    pub provider_address: &'a str,
    pub now_ms: f64,
    pub logger: &'a Logger,
}

fn captcha_type_of(kind: Interactive) -> CaptchaType {
    match kind {
        Interactive::Puzzle => CaptchaType::Puzzle,
        Interactive::Audio => CaptchaType::Audio,
        Interactive::IconOrder => CaptchaType::IconOrder,
    }
}

impl InteractiveServices<'_> {
    /// `recordSubmissionResult`: the record's verdict, then the session's, cached and stored. An
    /// escalated solve does not block its session.
    #[allow(clippy::too_many_arguments)]
    async fn record_result(&self, kind: Interactive, record: &ChallengeRecord, result: &StoredResult, user_signature: &str, coords: Option<&Coords>, client_meta_data: Option<&ClientMetaData>, escalated: bool) -> Result<(), PowSolutionError> {
        self.services.db.update_interactive_captcha_record_result(kind, &record.challenge, result, false, true, Some(user_signature), coords, None).await?;
        if let Some(session_id) = record.session_id.as_deref().filter(|id| !id.is_empty()) {
            let (mut cached, mut stored) = submitted_session(captcha_type_of(kind), result, client_meta_data);
            if escalated {
                cached.remove("blocked");
                stored.remove("blocked");
            }
            self.services.update_session_record_with_cache(session_id, (cached, stored), false, self.logger).await;
        }
        Ok(())
    }

    /// `submitInteractiveCaptchaSolution`: whether the answer was right, recorded once, and the
    /// escalation post-solve routing asked for.
    pub async fn submit(&self, submission: &InteractiveSubmission<'_>, post_solve: Option<&PostSolve<'_>>) -> Result<(bool, Option<Escalation>), PowSolutionError> {
        let kind: Interactive = submission.answer.kind();
        check_pow_signature(submission.challenge, submission.provider_signature, self.provider_address, Some("challenge"))?;
        let split: Vec<&str> = submission.challenge.split(prosopo_types::datasets::POW_SEPARATOR).collect();
        let part = |index: usize| split.get(index).copied().ok_or_else(|| PowSolutionError::Failed(format!("Index {index} is out of bounds")));
        let timestamp: f64 = challenge_timestamp(submission.challenge, Some(part(0)?), "submitInteractiveCaptchaSolution", "PROV-97")?;
        let user_account: &str = part(1)?;
        check_pow_signature(&prosopo_util::number_to_string(timestamp), submission.user_signature, user_account, Some("timestamp"))?;
        let db = &self.services.db;
        let Some(record) = db.get_interactive_captcha_record_by_challenge(kind, submission.challenge).await? else {
            self.logger.debug(|| LogRecord::msg(format!("No record of this challenge: {}", submission.challenge)));
            return Ok((false, None));
        };
        let (coords, salt_unreadable): (Option<Coords>, bool) = match submission.salt.filter(|salt| !salt.is_empty()).map(coords_of) {
            None => (None, false),
            Some(Ok(coords)) => (coords, false),
            Some(Err(error)) => {
                self.logger.warn(|| LogRecord::msg("Failed to extract coordinates from salt").with_data(json!({ "error": { "message": error }, "salt": submission.salt })));
                (None, true)
            }
        };
        let claimed: bool = match kind {
            Interactive::Puzzle => db.claim_puzzle_captcha_submission(submission.challenge).await?,
            _ => db.claim_interactive_captcha_submission(kind, submission.challenge).await?,
        };
        if !claimed {
            self.logger.debug(|| LogRecord::msg(format!("Challenge already submitted: {}", submission.challenge)));
            return Ok((false, None));
        }
        if salt_unreadable {
            let result: StoredResult = StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaInvalidSalt.as_str()));
            self.record_result(kind, &record, &result, submission.user_signature, None, None, false).await?;
            return Ok((false, None));
        }
        if !prosopo_util::verify_recency_at(submission.challenge, submission.timeout, self.now_ms) {
            let result: StoredResult = StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaInvalidTimestamp.as_str()));
            self.record_result(kind, &record, &result, submission.user_signature, coords.as_ref(), None, false).await?;
            return Ok((false, None));
        }
        let correct: bool = submission.answer.is_correct(&record);
        let result: StoredResult =
            if correct { StoredResult::new(CaptchaStatus::Approved, None) } else { StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaInvalidSolution.as_str())) };
        let dapp_account: &str = part(2)?;
        let ip = prosopo_util::get_ip_address(submission.ip).map_err(|error| PowSolutionError::Failed(error.to_string()))?;
        if let Some(counters) = self.services.usage_counters() {
            let counted: Option<CounterKind> = if correct {
                Some(CounterKind::Solved)
            } else if submission.answer.is_far_miss(&record) {
                Some(CounterKind::FarMiss)
            } else {
                None
            };
            if let Some(counted) = counted {
                counters.incr_many_async(dapp_account, build_all_window_increments(counted, CounterCaptchaType::Type(captcha_type_of(kind)), ip.address(), user_account, None, None));
            }
        }
        let decoded: DecodedSubmission = self.detection.decode_submission_payloads(record.session_id.as_deref(), submission.behavioral_data, submission.simd_readings).await;
        let mut behaviour_packed: Option<Value> = None;
        let mut input: Option<Value> = None;
        let mut stored_input: Option<Value> = None;
        if submission.behavioral_data.is_some_and(|data| !data.is_empty()) {
            if let Some(behaviour) = &decoded.behavioural {
                let unpacked: PackedBehaviour = PackedBehaviour::of(behaviour);
                let length = |key: &str| collector_length(behaviour, key);
                let device_capability: Value = unpacked.device_capability.to_json();
                self.logger.info(|| {
                    LogRecord::msg("Behavioral analysis completed").with_data(json!({
                        "userAccount": user_account,
                        "dappAccount": dapp_account,
                        "challenge": submission.challenge,
                        "mouseEventsCount": length("collector1"),
                        "touchEventsCount": length("collector2"),
                        "clickEventsCount": length("collector3"),
                        "scrollEventsCount": length("collector4"),
                        "deviceCapability": device_capability,
                        "captchaResult": if correct { "passed" } else { "failed" },
                    }))
                });
                let mut packed: Map<String, Value> = ["c1", "c2", "c3", "c4"].iter().zip(unpacked.collectors.iter()).map(|(key, collector)| (key.to_string(), collector.to_json())).collect();
                if let Some(capability) = behaviour.get("deviceCapability") {
                    packed.insert("d".to_string(), capability.to_json());
                }
                behaviour_packed = Some(Value::Object(packed));
                let mut updates: Document = Document::new();
                match behaviour.get("input").filter(|input| prosopo_types::input_batch::is_input_batch(&input.to_json())) {
                    Some(batch) => {
                        input = Some(batch.to_json());
                        match crate::tasks::decoded::trim_batch(batch) {
                            Ok(trimmed) => {
                                updates.insert("input", trimmed.to_bson());
                                stored_input = Some(trimmed.to_json());
                            }
                            Err(message) => {
                                self.logger.error(|| {
                                    LogRecord::msg("Failed to process behavioral data").with_err(prosopo_logger::ErrorObject::new("TypeError", message))
                                });
                                updates.clear();
                            }
                        }
                    }
                    None => {
                        updates.insert("behavioralDataPacked", unpacked.packed().to_bson());
                    }
                }
                if stored_input.is_some() || input.is_none() {
                    updates.insert("deviceCapability", unpacked.device_capability.to_bson());
                    db.update_interactive_captcha_record(kind, submission.challenge, &updates).await?;
                }
            }
        }
        let interaction: Document = submission.answer.interaction(&record, submission.challenge, stored_input.as_ref()).map_err(PowSolutionError::TypeError)?;
        db.update_interactive_captcha_record(kind, submission.challenge, &interaction).await?;
        let stored_meta: Option<ClientMetaData> = crate::client_meta_data::to_stored_client_meta_data(submission.client_meta_data);
        if let Some(meta) = &stored_meta {
            let mut updates: Document = Document::new();
            updates.insert("clientMetaData", json_to_bson(&serde_json::to_value(meta).unwrap_or(Value::Null)));
            db.update_interactive_captcha_record(kind, submission.challenge, &updates).await?;
        }
        let escalation: Option<Escalation> = match post_solve.filter(|_| correct) {
            Some(post_solve) => {
                let mut raw: Map<String, Value> = Map::new();
                if let Some(coords) = &coords {
                    raw.insert("coords".to_string(), json!(coords));
                }
                raw.extend(submission.answer.routing_raw(&record, submission.challenge, input.as_ref()).map_err(PowSolutionError::TypeError)?);
                let subject: PostSolveSubject<'_> = PostSolveSubject {
                    challenge: submission.challenge,
                    session_id: record.session_id.as_deref(),
                    dapp_account: &record.dapp_account,
                    user_account: &record.user_account,
                    solved_type: captcha_type_of(kind),
                    behaviour: behaviour_packed,
                    input,
                };
                let solved: CaptchaType = captcha_type_of(kind);
                let baseline_for = |session: &prosopo_database::session::Session| -> Option<RoutingBaseline> {
                    let captcha_type: CaptchaType = if kind == Interactive::Audio { session.captcha_type } else { solved };
                    matches!(captcha_type, CaptchaType::Pow | CaptchaType::Image | CaptchaType::Puzzle | CaptchaType::IconOrder)
                        .then_some(RoutingBaseline { captcha_type, solved_images_count: None, pow_difficulty: None })
                };
                post_solve.run(submission.answer.phase(), submission.answer.label(), baseline_for, raw, subject).await
            }
            None => None,
        };
        let recorded: StoredResult = if escalation.is_some() { StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaDecisionMachineDenied.as_str())) } else { result };
        self.record_result(kind, &record, &recorded, submission.user_signature, coords.as_ref(), stored_meta.as_ref(), escalation.is_some()).await?;
        if let (Some(session_id), Some(readings)) = (record.session_id.as_deref().filter(|id| !id.is_empty()), decoded.simd) {
            self.detection.record_session_simd_readings_if_absent_with_cache(session_id, readings, SimdReadingsStage::Submit).await;
        }
        Ok(match escalation {
            Some(escalation) => (false, Some(escalation)),
            None => (correct, None),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_a_drop_on_the_target_as_shown_after_a_long_drag() {
        assert!(validate_puzzle_solution((238.0, 100.0), (250.0, 100.0), (50.0, 100.0), 5.0));
    }

    #[test]
    fn rejects_a_drop_on_the_targets_image_coordinates_after_a_long_drag() {
        assert!(!validate_puzzle_solution((250.0, 100.0), (250.0, 100.0), (50.0, 100.0), 10.0));
    }

    #[test]
    fn measures_euclidean_distance_against_the_tolerance() {
        assert!(validate_puzzle_solution((153.0, 104.0), (150.0, 100.0), (153.0, 104.0), 5.0));
        assert!(!validate_puzzle_solution((153.0, 104.0), (150.0, 100.0), (153.0, 104.0), 4.0));
    }

    #[test]
    fn accepts_drops_on_the_shown_target_from_any_direction() {
        assert!(validate_puzzle_solution((106.0, 56.0), (100.0, 50.0), (200.0, 150.0), 2.0));
        assert!(!validate_puzzle_solution((100.0, 50.0), (100.0, 50.0), (200.0, 150.0), 2.0));
    }
}
