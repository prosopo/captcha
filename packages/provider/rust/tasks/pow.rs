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

//! tasks/powCaptcha/powTasksUtils.ts, the checks a PoW solution submission runs, and
//! powTasks.ts's `verifyPowCaptchaSolution` with submitPoWCaptchaSolution.ts's
//! `buildEscalation`.

use crate::composite_ip::{get_composite_ip_address, is_same_ip_origin};
use crate::device_platform::Platform;
use crate::tasks::decision::{RoutingBaseline, RoutingContext};
use crate::tasks::decision_machine::output::RoutingOutput;
use crate::tasks::frictionless::compute_frictionless_score;
use crate::tasks::post_solve_routing::{session_routing_signals, PostSolveRoutingContext};
use crate::tasks::detection::{collector_length, DecodedSubmission, DetectionServices, PackedBehaviour};
use crate::tasks::usage_counters::build_all_window_increments;
use crate::tasks::verify::VerifyServices;
use bson::Document;
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, ProsopoError as CodedError};
use prosopo_common::ProsopoError;
use prosopo_database::challenges::{is_blocking, Coords};
use prosopo_database::records::{ChallengeRecord, StoredResult};
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::api_types::ClientMetaData;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::datasets::CaptchaStatus;
use prosopo_types::decision_machine::{CounterCaptchaType, CounterKind};
use prosopo_types::reasons::{FrictionlessReason, ResultReason};
use prosopo_types::stored::SimdReadingsStage;
use prosopo_types_database::number::json_to_bson;
use serde_json::{json, Map, Value};
use prosopo_util_crypto::js::js_number_to_string;
use prosopo_util_crypto::signature::signature_verify;
use prosopo_util_crypto::u8a::U8aLike;
use sha2::{Digest, Sha256};

/// `validateSolution`: whether `sha256(nonce + challenge)` meets `difficulty`, the nonce
/// written as JS writes a number.
pub fn validate_solution(nonce: f64, challenge: &str, difficulty: f64) -> Result<bool, String> {
    let message: String = format!("{}{challenge}", js_number_to_string(nonce));
    let hash = Sha256::digest(message.as_bytes());
    prosopo_util::hash_meets_difficulty(&hash, difficulty).map_err(|error| error.to_string())
}

/// Why a solution submission could not be judged: a refusal main's TS throws as a coded error
/// (passed on as it is when not severe), or a fault (a 500 to the widget).
#[derive(Debug)]
pub enum PowSolutionError {
    Coded(CodedError),
    Failed(String),
    /// A `TypeError` the TS throws, by its message.
    TypeError(String),
}

impl From<prosopo_common::coded::Thrown> for PowSolutionError {
    fn from(error: prosopo_common::coded::Thrown) -> PowSolutionError {
        match error {
            prosopo_common::coded::Thrown::Prosopo(error) => PowSolutionError::Coded(*error),
            other => PowSolutionError::Failed(crate::legacy_bridge::message(&other)),
        }
    }
}

impl From<CodedError> for PowSolutionError {
    fn from(error: CodedError) -> PowSolutionError {
        PowSolutionError::Coded(error)
    }
}

impl PowSolutionError {
    /// What the handler's catch receives.
    pub fn thrown(self) -> prosopo_common::coded::Thrown {
        match self {
            PowSolutionError::Coded(error) => prosopo_common::coded::Thrown::from(error),
            PowSolutionError::Failed(message) => prosopo_common::coded::Thrown::from(prosopo_common::coded::JsError::new(message)),
            PowSolutionError::TypeError(message) => prosopo_common::coded::Thrown::from(prosopo_common::coded::JsError::builtin("TypeError", message)),
        }
    }
}

/// `checkPowSignature`: `signature` is `address`'s over the UTF-8 of `message`, else
/// UNAUTHORIZED at `PROV-75`. A signature or address that cannot be read is invalid too
/// (signatureCheck.ts's `isSignatureValid`).
pub fn check_pow_signature(message: &str, signature: &str, address: &str, signature_type: Option<&str>) -> Result<(), CodedError> {
    let valid: bool = signature_verify(U8aLike::Bytes(message.as_bytes()), U8aLike::Str(signature), U8aLike::Str(address)).is_ok_and(|verification| verification.is_valid);
    if valid {
        return Ok(());
    }
    let label: String = signature_type.map_or_else(|| "undefined".to_string(), str::to_string);
    let mut context: ErrorRecord = ErrorRecord::new()
        .with("ERROR", format!("Signature is invalid for this message: {label}"))
        .with("failedFuncName", "checkPowSignature")
        .with("address", address)
        .with("message", message)
        .with("signature", signature);
    if let Some(signature_type) = signature_type {
        context = context.with("signatureType", signature_type);
    }
    Err(CodedError::new(ErrorCode::Unauthorized, ErrorSite::new("PROV-75")).with_message("Invalid signature").with_context(context))
}

/// The challenge's issue time, `parseInteger(at(split, 0), { min: 0 })`, else INVALID_TIMESTAMP at
/// `PROV-96`.
pub(crate) fn challenge_timestamp(challenge: &str, part: Option<&str>, function: &str, site: &'static str) -> Result<f64, CodedError> {
    prosopo_util::parse_integer(prosopo_util::NumericInput::Str(part.unwrap_or_default()), prosopo_util::ParseIntegerOptions::min(0.0)).map_err(|error| {
        CodedError::new(ErrorCode::InvalidTimestamp, ErrorSite::new(site))
            .with_cause(prosopo_common::coded::JsError::builtin("ParseError", error.message()).with_prop("kind", Value::from(error.kind().as_str())).with_prop("input", Value::from(error.input())))
            .with_context(ErrorRecord::new().with("failedFuncName", function).with("challenge", challenge))
    })
}

/// `isCoordsAllZero`: there are coordinates, and every group has some and all are `(0, 0)`.
pub fn is_coords_all_zero(coords: Option<&[Vec<[f64; 2]>]>) -> bool {
    coords.is_some_and(|groups| !groups.is_empty() && groups.iter().all(|group| !group.is_empty() && group.iter().all(|[x, y]| *x == 0.0 && *y == 0.0)))
}

/// `isInteractiveCaptchaType`.
pub fn is_interactive_captcha_type(captcha_type: CaptchaType) -> bool {
    matches!(captcha_type, CaptchaType::Image | CaptchaType::Puzzle | CaptchaType::IconOrder)
}

/// `VerifyPowCaptchaSolutionResult`: the post-PoW router's output, and the device it judged.
#[derive(Debug, Clone, PartialEq)]
pub struct PowVerified {
    pub verified: bool,
    pub routed: Option<RoutingOutput>,
    pub device: Option<Platform>,
    /// The solve was stored as escalated; the caller stands it with `stand_escalated_solve` if
    /// no escalation is served.
    pub escalation_recorded: bool,
}

impl PowVerified {
    fn unverified() -> PowVerified {
        PowVerified { verified: false, routed: None, device: None, escalation_recorded: false }
    }
}

/// postSolveRouting.ts's `ESCALATED_RESULT`: a correct solve the routing machine escalated, so
/// its token can never verify.
pub(crate) fn escalated_result() -> StoredResult {
    StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaDecisionMachineDenied.as_str()))
}

/// What a PoW solution submission carries.
pub struct PowSubmission<'a> {
    pub challenge: &'a str,
    pub provider_signature: &'a str,
    pub nonce: f64,
    /// `solutionTimeout`, or `verifiedTimeout` for a site that predates it.
    pub timeout: f64,
    pub user_signature: &'a str,
    /// `req.ip`.
    pub ip: &'a str,
    pub behavioral_data: Option<&'a str>,
    pub salt: Option<&'a str>,
    pub simd_readings: Option<&'a str>,
    pub client_meta_data: Option<&'a ClientMetaData>,
    /// `summariseFingerprintProof` of the submission's proof.
    pub fingerprint_summary: Option<&'a Map<String, Value>>,
}

impl From<ProsopoError> for PowSolutionError {
    fn from(error: ProsopoError) -> PowSolutionError {
        PowSolutionError::Failed(error.message().to_string())
    }
}

/// Where a PoW result is written: the record, its linked session, and what the record keeps of
/// the submission.
struct PowResultWrite<'a> {
    challenge: &'a str,
    session_id: Option<&'a str>,
    user_signature: Option<&'a str>,
    coords: Option<&'a Coords>,
    client_meta_data: Option<&'a ClientMetaData>,
}

/// What the PoW verify needs of the provider.
pub struct PowSolutionServices<'a> {
    pub services: &'a VerifyServices,
    pub detection: DetectionServices<'a>,
    pub provider_address: &'a str,
    pub now_ms: f64,
    pub logger: &'a Logger,
    /// `setPostPowContext`: without it the routing pass is skipped.
    pub routing: Option<&'a PostSolveRoutingContext>,
}

fn result_json(result: &StoredResult) -> Value {
    let mut out: Map<String, Value> = Map::new();
    out.insert("status".to_string(), json!(result.status.as_str()));
    if let Some(reason) = &result.reason {
        out.insert("reason".to_string(), json!(reason));
    }
    Value::Object(out)
}

/// The session side of a submission: submitted, with its result, `blocked` where the result
/// blocks, and the render's client metadata.
pub(crate) fn submitted_session(captcha_type: CaptchaType, result: &StoredResult, client_meta_data: Option<&ClientMetaData>) -> (Map<String, Value>, Document) {
    let mut cached: Map<String, Value> = Map::new();
    let mut stored: Document = Document::new();
    cached.insert("userSubmitted".to_string(), json!(true));
    stored.insert("userSubmitted", true);
    cached.insert("result".to_string(), result_json(result));
    stored.insert("result", result.to_document());
    if is_blocking(captcha_type, result) {
        cached.insert("blocked".to_string(), json!(true));
        stored.insert("blocked", true);
    }
    if let Some(meta) = client_meta_data {
        let value: Value = serde_json::to_value(meta).unwrap_or(Value::Null);
        stored.insert("clientMetaData", json_to_bson(&value));
        cached.insert("clientMetaData".to_string(), value);
    }
    (cached, stored)
}

pub(crate) fn coords_of(salt: &str) -> Result<Option<Coords>, String> {
    let extracted: Vec<f64> = prosopo_util::extract_data(salt).map_err(|error| error.to_string())?;
    if extracted.len() < 2 {
        return Ok(None);
    }
    let built: Coords = vec![vec![vec![extracted[0], extracted[1]]]];
    prosopo_util::assert_coords_safe(&built, "coords").map_err(|error| error.to_string())?;
    Ok(Some(built))
}

impl PowSolutionServices<'_> {
    async fn refuse(&self, record: &ChallengeRecord, submission: &PowSubmission<'_>, reason: ResultReason, coords: Option<&Coords>) -> Result<PowVerified, PowSolutionError> {
        let result: StoredResult = StoredResult::new(CaptchaStatus::Disapproved, Some(reason.as_str()));
        let db = &self.services.db;
        let record_write = db.update_pow_captcha_record_result(submission.challenge, &result, false, true, Some(submission.user_signature), coords);
        let session_write = async {
            if let Some(session_id) = record.session_id.as_deref().filter(|id| !id.is_empty()) {
                self.services.update_session_record_with_cache(session_id, submitted_session(CaptchaType::Pow, &result, None), false, self.logger).await;
            }
        };
        let (written, ()) = futures_util::join!(record_write, session_write);
        written?;
        Ok(PowVerified::unverified())
    }

    /// `verifyPowCaptchaSolution`.
    pub async fn verify(&self, submission: &PowSubmission<'_>) -> Result<PowVerified, PowSolutionError> {
        check_pow_signature(submission.challenge, submission.provider_signature, self.provider_address, Some("challenge"))?;
        let split: Vec<&str> = submission.challenge.split(prosopo_types::datasets::POW_SEPARATOR).collect();
        let part = |index: usize| split.get(index).copied().ok_or_else(|| PowSolutionError::Failed(format!("Index {index} is out of bounds")));
        let timestamp: f64 = challenge_timestamp(submission.challenge, Some(part(0)?), "verifyPowCaptchaSolution", "PROV-96")?;
        let user_account: &str = part(1)?;
        check_pow_signature(&prosopo_util::number_to_string(timestamp), submission.user_signature, user_account, Some("timestamp"))?;
        let db = &self.services.db;
        let Some(record) = db.get_pow_captcha_record_by_challenge(submission.challenge).await? else {
            self.logger.debug(|| LogRecord::msg(format!("No record of this challenge: {}", submission.challenge)));
            return Ok(PowVerified::unverified());
        };
        if record.user_submitted == Some(true) || !db.claim_pow_captcha_submission(submission.challenge).await? {
            self.logger.debug(|| LogRecord::msg(format!("Challenge already submitted: {}", submission.challenge)));
            return Ok(PowVerified::unverified());
        }
        let mut coords: Option<Coords> = None;
        if let Some(salt) = submission.salt.filter(|salt| !salt.is_empty()) {
            match coords_of(salt) {
                Ok(read) => coords = read,
                Err(error) => {
                    self.logger.warn(|| LogRecord::msg("Failed to extract coordinates from salt").with_data(json!({ "error": { "message": error }, "salt": salt })));
                    return self.refuse(&record, submission, ResultReason::CaptchaInvalidSalt, None).await;
                }
            }
        }
        if !prosopo_util::verify_recency_at(submission.challenge, submission.timeout, self.now_ms) {
            return self.refuse(&record, submission, ResultReason::CaptchaInvalidTimestamp, coords.as_ref()).await;
        }
        let correct: bool = validate_solution(submission.nonce, submission.challenge, record.difficulty.unwrap_or(f64::NAN)).map_err(PowSolutionError::Failed)?;
        let result: StoredResult =
            if correct { StoredResult::new(CaptchaStatus::Approved, None) } else { StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaInvalidSolution.as_str())) };
        let dapp_account: &str = part(2)?;
        let ip = prosopo_util::get_ip_address(submission.ip).map_err(|error| PowSolutionError::Failed(error.to_string()))?;
        if correct {
            if let Some(counters) = self.services.usage_counters() {
                let bucket: Option<&str> = submission.fingerprint_summary.and_then(|summary| summary.get("bucketId")).and_then(Value::as_str);
                counters.incr_many_async(dapp_account, build_all_window_increments(CounterKind::Solved, CounterCaptchaType::Type(CaptchaType::Pow), ip.address(), user_account, None, bucket));
            }
        }
        let decoded: DecodedSubmission = self.detection.decode_submission_payloads(record.session_id.as_deref(), submission.behavioral_data, submission.simd_readings).await;
        let mut record_updates: Document = Document::new();
        let mut routing_behaviour: Option<Value> = None;
        let mut routing_input: Option<Value> = None;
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
                let batch = behaviour.get("input").filter(|input| prosopo_types::input_batch::is_input_batch(&input.to_json()));
                let stored_batch = batch.map(crate::tasks::decoded::trim_batch).transpose();
                match stored_batch {
                    Err(message) => self.logger.error(|| {
                        LogRecord::msg("Failed to process behavioral data").with_err(prosopo_logger::ErrorObject::new("TypeError", message))
                    }),
                    Ok(stored_batch) => {
                        record_updates.insert("deviceCapability", unpacked.device_capability.to_bson());
                        match stored_batch {
                            Some(stored_batch) => {
                                record_updates.insert("input", stored_batch.to_bson());
                                routing_input = batch.map(|input| input.to_json());
                            }
                            None => {
                                record_updates.insert("behavioralDataPacked", unpacked.packed().to_bson());
                            }
                        }
                        let mut behaviour_packed: Map<String, Value> = ["c1", "c2", "c3", "c4"].iter().zip(unpacked.collectors.iter()).map(|(key, collector)| (key.to_string(), collector.to_json())).collect();
                        if let Some(capability) = behaviour.get("deviceCapability") {
                            behaviour_packed.insert("d".to_string(), capability.to_json());
                        }
                        routing_behaviour = Some(Value::Object(behaviour_packed));
                    }
                }
            }
        }
        if let Some(summary) = submission.fingerprint_summary {
            record_updates.insert("fingerprintSummary", json_to_bson(&Value::Object(summary.clone())));
        }
        let stored_meta: Option<ClientMetaData> = crate::client_meta_data::to_stored_client_meta_data(submission.client_meta_data);
        if let Some(meta) = &stored_meta {
            record_updates.insert("clientMetaData", json_to_bson(&serde_json::to_value(meta).unwrap_or(Value::Null)));
        }
        if !record_updates.is_empty() {
            db.update_pow_captcha_record(submission.challenge, &record_updates).await?;
        }
        let written = PowResultWrite {
            challenge: submission.challenge,
            session_id: record.session_id.as_deref(),
            user_signature: Some(submission.user_signature),
            coords: coords.as_ref(),
            client_meta_data: stored_meta.as_ref(),
        };
        let simd_write = async {
            if let (Some(session_id), Some(readings)) = (record.session_id.as_deref().filter(|id| !id.is_empty()), decoded.simd.clone()) {
                self.detection.record_session_simd_readings_if_absent_with_cache(session_id, readings, SimdReadingsStage::Submit).await;
            }
        };
        if !correct {
            let (recorded, ()) = futures_util::join!(self.record_pow_result(&written, &result, false), simd_write);
            recorded?;
            return Ok(PowVerified::unverified());
        }
        simd_write.await;
        let linked: bool = record.session_id.as_deref().is_some_and(|id| !id.is_empty());
        let escalate_for_missing_coords: bool = coords.is_none() && linked;
        let solve_ip = get_composite_ip_address(submission.ip);
        let escalate_for_ip_change: bool = linked && !is_same_ip_origin(&record.ip_address, &solve_ip);
        if escalate_for_ip_change {
            self.logger.info(|| {
                LogRecord::msg("PoW solve arrived from a different address than the challenge").with_data(json!({
                    "challenge": submission.challenge,
                    "issuedType": record.ip_address.ip_type.as_str(),
                    "solvedType": solve_ip.ip_type.as_str(),
                }))
            });
        }
        let (mut routed, device) = match self.routing {
            Some(routing) => match self.post_pow_routing(routing, &record, dapp_account, user_account, routing_behaviour.as_ref(), routing_input.as_ref(), coords.as_ref()).await? {
                Some((routed, device)) => (Some(routed), Some(device)),
                None => (None, None),
            },
            None => (None, None),
        };
        if (escalate_for_missing_coords || escalate_for_ip_change) && !routed.as_ref().is_some_and(|routed| is_interactive_captcha_type(routed.captcha_type)) {
            let reason: FrictionlessReason = if escalate_for_missing_coords { FrictionlessReason::MissingCoordinates } else { FrictionlessReason::IpChanged };
            routed = Some(RoutingOutput { reason: Some(reason.as_str().to_string()), ..RoutingOutput::baseline(CaptchaType::Image, None, None) });
        }
        let escalation_recorded: bool = routed.as_ref().is_some_and(|routed| is_interactive_captcha_type(routed.captcha_type));
        let recorded: StoredResult = if escalation_recorded { escalated_result() } else { result };
        self.record_pow_result(&written, &recorded, escalation_recorded).await?;
        Ok(PowVerified { verified: true, routed, device, escalation_recorded })
    }

    /// `standEscalatedSolve`: stands a solve `verify` recorded as escalated when no escalation
    /// was served after all, so its token verifies as it would have had routing not fired.
    pub async fn stand_escalated_solve(&self, challenge: &str) -> Result<(), PowSolutionError> {
        let Some(record) = self.services.db.get_pow_captcha_record_by_challenge(challenge).await? else {
            return Ok(());
        };
        let written = PowResultWrite { challenge, session_id: record.session_id.as_deref(), user_signature: None, coords: record.coords.as_ref(), client_meta_data: None };
        self.record_pow_result(&written, &StoredResult::new(CaptchaStatus::Approved, None), false).await
    }

    /// `recordPowResult`: the record's result and the session's, the session not blocked by an
    /// escalation, which is not a block: the user is still being challenged.
    async fn record_pow_result(&self, written: &PowResultWrite<'_>, result: &StoredResult, escalated: bool) -> Result<(), PowSolutionError> {
        let record_write = self.services.db.update_pow_captcha_record_result(written.challenge, result, false, true, written.user_signature, written.coords);
        let session_write = async {
            if let Some(session_id) = written.session_id.filter(|id| !id.is_empty()) {
                let (mut cached, mut stored) = submitted_session(CaptchaType::Pow, result, written.client_meta_data);
                if escalated {
                    cached.remove("blocked");
                    stored.remove("blocked");
                }
                self.services.update_session_record_with_cache(session_id, (cached, stored), false, self.logger).await;
            }
        };
        let (recorded, ()) = futures_util::join!(record_write, session_write);
        recorded?;
        Ok(())
    }

    /// `runPostPowRouting`: the post-PoW router's output over the originating session's
    /// signals, the submit request's and the solve's, with the device it judged; none without a
    /// linked session.
    async fn post_pow_routing(
        &self,
        routing: &PostSolveRoutingContext,
        record: &ChallengeRecord,
        dapp_account: &str,
        user_account: &str,
        behaviour: Option<&Value>,
        input: Option<&Value>,
        coords: Option<&Coords>,
    ) -> Result<Option<(RoutingOutput, Platform)>, PowSolutionError> {
        let Some(session_id) = record.session_id.as_deref().filter(|id| !id.is_empty()) else {
            self.logger.debug(|| LogRecord::msg("Skipping post-pow routing: PoW record has no linked session"));
            return Ok(None);
        };
        let Some(session) = self.services.db.get_session_record_by_session_id(session_id).await? else {
            self.logger.debug(|| LogRecord::msg("Skipping post-pow routing: session record not found").with_data(json!({ "sessionId": session_id })));
            return Ok(None);
        };
        let device: Platform = routing.device(session.web_view, behaviour);
        let mut raw: Map<String, Value> = routing.raw.clone();
        if let Some(behaviour) = behaviour {
            raw.insert("behavioralDataPacked".to_string(), behaviour.clone());
        }
        if let Some(input) = input {
            raw.insert("input".to_string(), input.clone());
        }
        let points: Option<Vec<Vec<[f64; 2]>>> =
            coords.map(|groups| groups.iter().map(|group| group.iter().map(|point| [point.first().copied().unwrap_or(f64::NAN), point.get(1).copied().unwrap_or(f64::NAN)]).collect()).collect());
        raw.insert("coordsAllZero".to_string(), json!(is_coords_all_zero(points.as_deref())));
        if let Some(coords) = coords {
            raw.insert("coords".to_string(), json!(coords));
        }
        raw.extend(session_routing_signals(&session));
        let context: RoutingContext = RoutingContext {
            dapp_account: dapp_account.to_string(),
            user_account: user_account.to_string(),
            tier: routing.tier.clone(),
            ip: routing.ip.clone(),
            country_code: routing.country_code.clone(),
            score: compute_frictionless_score(&session.score_components),
            platform: device.to_json(),
            raw,
            d: crate::tasks::post_solve_routing::detector_data(&session),
            refresh: None,
        };
        let baseline: RoutingBaseline = RoutingBaseline { captcha_type: CaptchaType::Pow, solved_images_count: None, pow_difficulty: record.difficulty };
        let counters = self.services.usage_counters().map(|counters| counters.as_ref());
        let routed: RoutingOutput = self.services.decisions.apply_router(counters, &baseline, &context, "postPow", self.logger).await;
        Ok(Some((routed, device)))
    }
}

pub use crate::tasks::escalation::{Escalation, EscalationServices, SiteConstraints};
use crate::tasks::escalation::{record_behaviour, EscalationOrigin};

impl EscalationServices<'_> {
    /// submitPoWCaptchaSolution.ts's `buildEscalation`: the PoW solve's escalation, minted over
    /// its session with the record's own behavioural data and fingerprint summary.
    pub async fn build(&self, verified: &PowVerified, challenge: &str, per_connection: &Map<String, Value>, site: &SiteConstraints) -> Result<Option<Escalation>, PowSolutionError> {
        let Some(routed) = verified.routed.as_ref().filter(|_| verified.verified) else {
            return Ok(None);
        };
        if !is_interactive_captcha_type(routed.captcha_type) {
            return Ok(None);
        }
        let Some((record, document)) = self.services.db.get_pow_captcha_record_for_verify(challenge).await? else {
            return Ok(None);
        };
        let Some(session_id) = record.session_id.clone().filter(|id| !id.is_empty()) else {
            return Ok(None);
        };
        let origin: EscalationOrigin = EscalationOrigin {
            session_id,
            dapp_account: record.dapp_account.clone(),
            captcha_type: CaptchaType::Pow,
            behaviour: record_behaviour(&document, None),
            fingerprint_summary: document.get("fingerprintSummary").cloned(),
        };
        self.mint(routed, &origin, verified.device.as_ref(), per_connection, site).await.map_err(PowSolutionError::Failed)
    }
}
