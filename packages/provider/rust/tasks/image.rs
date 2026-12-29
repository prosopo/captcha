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

//! tasks/image: imgCaptchaTasks.ts's `getRandomCaptchasAndRequestHash`, which draws an image
//! challenge's captchas and stores the pending request they are answered against.

use bson::{Bson, DateTime, Document};
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, ProsopoError as CodedError};
use prosopo_common::{ErrorClass, ErrorOptions, ErrorSource, ProsopoError};
use prosopo_database::image::StorePendingImageCommitment;
use prosopo_database::provider::{CaptchaItems, ProviderDatabase};
use prosopo_database::records::CompositeIpAddress;
use prosopo_datasets::compute_pending_request_hash;
use prosopo_keyring::KeyringPair;
use prosopo_types::timeouts::DEFAULT_IMAGE_CAPTCHA_TIMEOUT;
use prosopo_util_crypto::js::JoinValue;
use prosopo_util_crypto::random::random_as_hex;
use prosopo_util_crypto::u8a::{u8a_to_hex, U8aLike};
use crate::tasks::served_captcha_ids::{mint_served_id, serve_under_fresh_ids, to_dataset_ids, ServedImageChallenge};

/// The captchas drawn for one image challenge, the request hash they are answered against and
/// the provider's signature over it.
pub struct ImageChallenge {
    pub captchas: Vec<Document>,
    pub request_hash: String,
    pub timestamp: i64,
    pub signed_request_hash: String,
}

/// What `getRandomCaptchasAndRequestHash` is asked for.
pub struct ImageChallengeRequest<'a> {
    pub dataset_id: &'a str,
    /// Where ungraded rounds come from; without one they come from `dataset_id`.
    pub unlabelled_dataset_id: Option<&'a str>,
    pub user: &'a str,
    pub dapp: &'a str,
    pub ip_address: &'a CompositeIpAddress,
    pub solved_count: f64,
    pub unsolved_count: f64,
    pub threshold: f64,
    pub session_id: Option<&'a str>,
    pub ip_info: Option<&'a Bson>,
    /// The site's image `solutionTimeout`, which caps the summed per-image limits.
    pub solution_timeout: Option<f64>,
    pub logger: &'a prosopo_logger::Logger,
}

/// `shuffleArray`, drawing from `Math.random`.
fn shuffle<T>(items: &mut [T], random: impl Fn() -> f64) {
    for index in (1..items.len()).rev() {
        let other: usize = (random() * (index + 1) as f64).floor() as usize;
        items.swap(index, other);
    }
}

/// `Math.abs(Math.trunc(count))`, with NaN as no count at all.
fn whole_count(count: f64) -> usize {
    if count.is_nan() {
        return 0;
    }
    count.trunc().abs() as usize
}

/// A captcha's time limit as `captcha.timeLimitMs || DEFAULT_IMAGE_CAPTCHA_TIMEOUT` reads it.
fn time_limit_ms(captcha: &Document) -> f64 {
    let limit: f64 = match captcha.get("timeLimitMs") {
        Some(Bson::Double(limit)) => *limit,
        Some(Bson::Int32(limit)) => f64::from(*limit),
        Some(Bson::Int64(limit)) => *limit as f64,
        _ => 0.0,
    };
    if limit == 0.0 || limit.is_nan() {
        DEFAULT_IMAGE_CAPTCHA_TIMEOUT as f64
    } else {
        limit
    }
}

/// `getUngradedCaptchas`: ungraded rounds only collect answers, so a challenge without them is
/// still a complete test and is served rather than failed.
async fn get_ungraded_captchas(db: &ProviderDatabase, dataset_id: &str, count: usize, logger: &prosopo_logger::Logger) -> Vec<Document> {
    match db.get_random_captcha(false, dataset_id, Some(count as f64)).await {
        Ok(captchas) => captchas,
        Err(error) => {
            logger.warn(|| {
                prosopo_logger::LogRecord::msg("No unsolved captchas to mix in, serving graded rounds only")
                    .with_err(error.to_json())
                    .with_data(serde_json::json!({ "datasetId": dataset_id, "count": count }))
            });
            Vec::new()
        }
    }
}

/// Submission grades from the stored captchas, so an ungraded round can carry the graded
/// dataset's ids and look like every other round.
fn as_graded_dataset(mut captcha: Document, graded: Option<&Document>) -> Document {
    for key in ["datasetId", "datasetContentId"] {
        match graded.and_then(|graded| graded.get(key)) {
            Some(value) => captcha.insert(key, value.clone()),
            None => captcha.remove(key),
        };
    }
    captcha
}

/// `getRandomCaptchasAndRequestHash`: the solved and unsolved captchas drawn from the dataset
/// and shuffled together, a fresh salt, and the pending request stored with its deadline.
pub async fn get_random_captchas_and_request_hash(db: &ProviderDatabase, pair: &KeyringPair, request: &ImageChallengeRequest<'_>) -> Result<ImageChallenge, ProsopoError> {
    db.get_dataset_details(request.dataset_id).await.map_err(crate::legacy_bridge::legacy)?;
    let unsolved_count: usize = whole_count(request.unsolved_count);
    let solved_count: usize = whole_count(request.solved_count);
    if solved_count == 0 {
        return Err(ProsopoError::new(ErrorClass::Env, ErrorSource::key("CONFIG.INVALID_CAPTCHA_NUMBER"), ErrorOptions::default()));
    }
    let mut captchas: Vec<Document> = db.get_random_captcha(true, request.dataset_id, Some(solved_count as f64)).await.map_err(crate::legacy_bridge::legacy)?;
    if unsolved_count > 0 {
        let ungraded: Vec<Document> = get_ungraded_captchas(db, request.unlabelled_dataset_id.unwrap_or(request.dataset_id), unsolved_count, request.logger).await;
        let graded: Option<Document> = captchas.first().cloned();
        captchas.extend(ungraded.into_iter().map(|captcha| as_graded_dataset(captcha, graded.as_ref())));
    }
    let source = db.source();
    shuffle(&mut captchas, || source.random());
    let served: ServedImageChallenge = serve_under_fresh_ids(&captchas, &mut mint_served_id);
    let salt: String = random_as_hex(32);
    let mut captcha_ids: Vec<String> = served.captchas.iter().map(|captcha| captcha.get_str("captchaId").unwrap_or_default().to_string()).collect();
    let request_hash: String = compute_pending_request_hash(&mut captcha_ids, JoinValue::from(request.user), &salt);
    let now: DateTime = source.now();
    let signature: Vec<u8> = pair
        .sign(U8aLike::Bytes(request_hash.as_bytes()), false)
        .map_err(|error| ProsopoError::new(ErrorClass::Env, ErrorSource::message(error.to_string()), ErrorOptions::default()))?;
    let time_limit: f64 = captchas.iter().map(time_limit_ms).sum();
    let capped: f64 = time_limit.min(request.solution_timeout.unwrap_or(time_limit));
    let deadline: DateTime = DateTime::from_millis(now.timestamp_millis() + capped as i64);
    db.store_pending_image_commitment(&StorePendingImageCommitment {
        user_account: request.user,
        dapp_account: request.dapp,
        request_hash: &request_hash,
        salt: &salt,
        deadline_timestamp: deadline,
        requested_at_timestamp: now,
        ip_address: request.ip_address,
        threshold: request.threshold,
        session_id: request.session_id,
        ip_info: request.ip_info,
        served_captchas: Some(&served.served_captchas),
    })
    .await
    .map_err(crate::legacy_bridge::legacy)?;
    Ok(ImageChallenge { captchas: served.captchas, request_hash, timestamp: now.timestamp_millis(), signed_request_hash: u8a_to_hex(&signature) })
}

#[cfg(test)]
mod tests {
    use super::*;
    use bson::doc;
    use std::cell::RefCell;

    #[test]
    fn shuffles_as_shuffle_array_does() {
        let draws: RefCell<Vec<f64>> = RefCell::new(vec![0.0, 0.99, 0.5]);
        let mut items: Vec<u8> = vec![1, 2, 3, 4];
        shuffle(&mut items, || draws.borrow_mut().remove(0));
        assert_eq!(items, vec![4, 2, 3, 1]);
    }

    #[test]
    fn counts_as_abs_trunc_reads_them() {
        assert_eq!([whole_count(2.9), whole_count(-3.2), whole_count(0.4), whole_count(f64::NAN)], [2, 3, 0, 0]);
    }

    #[test]
    fn falls_back_to_the_default_time_limit_for_a_missing_or_zero_one() {
        assert_eq!(time_limit_ms(&doc! {}), 60_000.0);
        assert_eq!(time_limit_ms(&doc! { "timeLimitMs": 0 }), 60_000.0);
        assert_eq!(time_limit_ms(&doc! { "timeLimitMs": 5000 }), 5000.0);
    }
}

/// What an image solution submission carries.
pub struct ImageSubmission<'a> {
    pub user: &'a str,
    pub dapp: &'a str,
    pub request_hash: &'a str,
    /// The `captchas` the body parsed to.
    pub captchas: &'a serde_json::Value,
    pub user_signature: &'a str,
    /// `Number.parseInt(timestamp)`.
    pub timestamp: f64,
    pub provider_signature: &'a str,
    pub ip: &'a str,
    pub headers: Document,
    pub ja4: String,
    pub behavioral_data: Option<&'a str>,
    pub ip_info: Option<Bson>,
    pub simd_readings: Option<&'a str>,
    pub client_meta_data: Option<&'a prosopo_types::api_types::ClientMetaData>,
}

/// `DappUserSolutionResult`: each captcha's proof (an empty one when not verified).
#[derive(Debug, Clone, PartialEq)]
pub struct ImageVerdict {
    pub captchas: Vec<(String, prosopo_types::datasets::MerkleProof)>,
    pub verified: bool,
}

/// Why an image solution could not be judged: a coded refusal, or a fault.
#[derive(Debug)]
pub enum ImageSolutionError {
    Coded(CodedError),
    Plain(String),
    /// A `TypeError` the TS throws, by its message.
    TypeError(String),
}

impl From<prosopo_common::coded::Thrown> for ImageSolutionError {
    fn from(error: prosopo_common::coded::Thrown) -> ImageSolutionError {
        match error {
            prosopo_common::coded::Thrown::Prosopo(error) => ImageSolutionError::Coded(*error),
            other => ImageSolutionError::Plain(crate::legacy_bridge::message(&other)),
        }
    }
}

impl From<ProsopoError> for ImageSolutionError {
    fn from(error: ProsopoError) -> ImageSolutionError {
        ImageSolutionError::Plain(error.message().to_string())
    }
}

impl From<CodedError> for ImageSolutionError {
    fn from(error: CodedError) -> ImageSolutionError {
        ImageSolutionError::Coded(error)
    }
}

impl ImageSolutionError {
    pub fn thrown(self) -> prosopo_common::coded::Thrown {
        match self {
            ImageSolutionError::Coded(error) => prosopo_common::coded::Thrown::from(error),
            ImageSolutionError::Plain(message) => prosopo_common::coded::Thrown::from(prosopo_common::coded::JsError::new(message)),
            ImageSolutionError::TypeError(message) => prosopo_common::coded::Thrown::from(prosopo_common::coded::JsError::builtin("TypeError", message)),
        }
    }
}

fn coded(code: ErrorCode, site: &'static str, message: Option<&str>, context: ErrorRecord) -> CodedError {
    let error: CodedError = CodedError::new(code, ErrorSite::new(site)).with_context(context);
    match message {
        Some(message) => error.with_message(message),
        None => error,
    }
}

/// Captchas stored before `solved` was recorded are all solved ones.
fn is_graded(captcha: &CaptchaItems) -> bool {
    captcha.solved != Some(false)
}

fn shares_one_dataset(captchas: &[&CaptchaItems]) -> bool {
    captchas.iter().all(|captcha| Some(&captcha.dataset_id) == captchas.first().map(|first| &first.dataset_id))
}

/// `DappUserSolutionResult`'s escalation as well as its verdict.
pub struct ImageOutcome {
    pub verdict: ImageVerdict,
    pub escalation: Option<crate::tasks::escalation::Escalation>,
}

/// What `dappUserSolution` needs of the provider.
pub struct ImageSolutionServices<'a> {
    pub services: &'a crate::tasks::verify::VerifyServices,
    pub detection: crate::tasks::detection::DetectionServices<'a>,
    pub provider_address: &'a str,
    pub now: DateTime,
    pub logger: &'a prosopo_logger::Logger,
    /// `NODE_ENV === "test"`, under which the TS skips the scripted-selection check.
    pub node_env_test: bool,
}

impl ImageSolutionServices<'_> {
    /// `dappUserSolution`: the user's answers to a pending image request, graded against the
    /// dataset's solutions and committed.
    pub async fn dapp_user_solution(&self, submission: &ImageSubmission<'_>, post_solve: Option<&crate::tasks::escalation::PostSolve<'_>>) -> Result<ImageOutcome, ImageSolutionError> {
        use crate::pairs::{construct_pair_list, peel_checkbox_input_method, peel_checkbox_prefix, resolve_input_methods, selections_look_scripted};
        use prosopo_database::records::{StoredResult, UserCommitment};
        use prosopo_logger::LogRecord;
        use prosopo_types::api_types::{CaptchaSolution, SolutionRecord};
        use prosopo_types::datasets::{CaptchaStatus, InputMethod};
        use prosopo_types::reasons::ResultReason;
        use prosopo_types::stored::SimdReadingsStage;
        use crate::tasks::detection::{collector_length, PackedBehaviour};
        use prosopo_util_crypto::signature::signature_verify;
        use serde_json::{json, Value};

        let timestamp_text: String = prosopo_util::number_to_string(submission.timestamp);
        let user_valid: bool = signature_verify(U8aLike::Bytes(timestamp_text.as_bytes()), U8aLike::Str(submission.user_signature), U8aLike::Str(submission.user)).is_ok_and(|checked| checked.is_valid);
        if !user_valid {
            let error = coded(ErrorCode::Unauthorized, "PROV-62", Some("Invalid signature"), ErrorRecord::new().with("failedFuncName", "dappUserSolution").with("userAccount", submission.user));
            self.logger.info(|| LogRecord::msg("Invalid user timestamp signature").with_err(prosopo_common::coded::Thrown::from(error.clone()).to_json()));
            return Err(error.into());
        }
        let provider_valid: bool =
            signature_verify(U8aLike::Bytes(submission.request_hash.as_bytes()), U8aLike::Str(submission.provider_signature), U8aLike::Str(self.provider_address)).is_ok_and(|checked| checked.is_valid);
        if !provider_valid {
            let error = coded(
                ErrorCode::Unauthorized,
                "PROV-63",
                Some("Invalid signature"),
                ErrorRecord::new().with("failedFuncName", "dappUserSolution").with("userAccount", submission.user).with("error", "requestHash signature is invalid"),
            );
            self.logger.info(|| LogRecord::msg("Invalid provider requestHash signature").with_err(prosopo_common::coded::Thrown::from(error.clone()).to_json()));
            return Err(error.into());
        }
        let mut response: ImageVerdict = ImageVerdict { captchas: Vec::new(), verified: false };
        let stored_meta = crate::client_meta_data::to_stored_client_meta_data(submission.client_meta_data);
        let db = &self.services.db;
        let pending = db.get_pending_image_commitment(submission.request_hash).await?;
        let pending_session: Option<&str> = pending.as_ref().and_then(|pending| pending.session_id.as_deref()).filter(|id| !id.is_empty());
        let session_read = async {
            match pending_session {
                Some(session_id) => db.get_session_record_by_session_id(session_id).await.map(|session| session.and_then(|session| session.fingerprint_summary)),
                None => Ok(None),
            }
        };
        let (decoded, session_fingerprint) = futures_util::join!(self.detection.decode_submission_payloads(pending_session, submission.behavioral_data, submission.simd_readings), session_read);
        let session_fingerprint: Option<Bson> = session_fingerprint?.filter(|summary| !matches!(summary, Bson::Null));
        let received_values: &[Value] = submission.captchas.as_array().map(Vec::as_slice).unwrap_or_default();
        let unverified_ids: Vec<String> = received_values.iter().map(|captcha| captcha.get("captchaId").and_then(Value::as_str).unwrap_or_default().to_string()).collect();
        let Some(pending) = pending else {
            self.logger.info(|| LogRecord::msg("No pending record found"));
            self.logger.info(|| LogRecord::msg("Request hash not found"));
            return Ok(ImageOutcome { verdict: response, escalation: None });
        };
        // Records written before the issuing site was stored carry an empty dappAccount; they are
        // accepted so challenges in flight at deploy still complete.
        let issued_to_this_site: bool = pending.dapp_account.is_empty() || pending.dapp_account == submission.dapp;
        let not_found = || {
            if !issued_to_this_site {
                self.logger.info(|| {
                    LogRecord::msg("Image solution submitted for a different site than the challenge was issued to").with_data(json!({ "requestHash": submission.request_hash }))
                });
            }
            self.logger.info(|| LogRecord::msg("Request hash not found"));
            Ok(ImageOutcome { verdict: ImageVerdict { captchas: Vec::new(), verified: false }, escalation: None })
        };
        if pending.deadline_timestamp < self.now {
            self.logger.info(|| LogRecord::msg("Deadline for responding to captcha has expired"));
            return not_found();
        }
        let mut sorted_ids: Vec<String> = unverified_ids.clone();
        let pending_hash: String = compute_pending_request_hash(&mut sorted_ids, JoinValue::from(submission.user), &pending.salt);
        if pending_hash != submission.request_hash || !issued_to_this_site {
            return not_found();
        }
        // The widget commits to the ids it was served, so the commitment id and proofs are built
        // from `committed`; everything graded and stored uses the dataset ids in `received`.
        let committed: Vec<CaptchaSolution> = prosopo_datasets::parse_and_sort_captcha_solutions(submission.captchas).map_err(|error| ImageSolutionError::Plain(error.to_string()))?;
        let received: Vec<CaptchaSolution> = match &pending.served_captchas {
            Some(served) => match to_dataset_ids(&committed, served) {
                Some(received) => received,
                None => {
                    // Consumed, so a refused submission cannot be retried against the same challenge.
                    db.update_pending_image_commitment_status(submission.request_hash).await?;
                    self.logger.info(|| LogRecord::msg("Image solution named ids that were not served in this challenge").with_data(json!({ "requestHash": submission.request_hash })));
                    return Ok(ImageOutcome { verdict: response, escalation: None });
                }
            },
            None => committed.clone(),
        };
        let captcha_ids: Vec<String> = committed.iter().map(|captcha| captcha.captcha_id.clone()).collect();
        let dataset_ids: Vec<String> = received.iter().map(|captcha| captcha.captcha_id.clone()).collect();
        let stored = db.get_captcha_by_id(&dataset_ids).await?;
        if received.len() != stored.len() {
            return Err(coded(
                ErrorCode::InvalidData,
                "PROV-66",
                Some("Invalid captcha id"),
                ErrorRecord::new().with("failedFuncName", "validateReceivedCaptchasAgainstStoredCaptchas").with("captchas", submission.captchas.clone()),
            )
            .into());
        }
        let (graded, ungraded): (Vec<&CaptchaItems>, Vec<&CaptchaItems>) = stored.iter().partition(|captcha| is_graded(captcha));
        let first_dataset: &str = graded.first().map_or("", |captcha| captcha.dataset_id.as_str());
        if graded.is_empty() || !shares_one_dataset(&graded) || !shares_one_dataset(&ungraded) {
            return Err(coded(
                ErrorCode::InvalidData,
                "PROV-67",
                Some("Dataset ids do not match"),
                ErrorRecord::new().with("failedFuncName", "validateReceivedCaptchasAgainstStoredCaptchas").with("captchas", submission.captchas.clone()),
            )
            .into());
        }
        let raw_flat: Vec<Vec<f64>> = received.iter().map(|captcha| prosopo_util::extract_data(&captcha.salt)).collect::<Result<_, _>>().map_err(|error| ImageSolutionError::Plain(error.to_string()))?;
        let peeled = peel_checkbox_prefix(&raw_flat, &received.iter().map(|captcha| captcha.solution.len()).collect::<Vec<usize>>());
        let mut pairs: Vec<Vec<[f64; 2]>> = Vec::new();
        if let Some(checkbox) = peeled.checkbox {
            pairs.push(vec![checkbox]);
        }
        for list in &peeled.flat {
            pairs.push(construct_pair_list(list).map_err(ImageSolutionError::Plain)?);
        }
        let declared: Vec<Option<Vec<InputMethod>>> = received.iter().map(|captcha| captcha.input_methods.clone()).collect();
        let input_methods: Option<Vec<Vec<InputMethod>>> = match resolve_input_methods(&raw_flat, &declared) {
            Some(raw) if peeled.checkbox.is_some() => Some(peel_checkbox_input_method(raw)),
            other => other,
        };
        let input_methods_declared: bool = declared.iter().any(Option::is_some);
        let leaves: Vec<String> = committed.iter().map(prosopo_datasets::compute_captcha_solution_hash).collect();
        let mut tree = prosopo_datasets::CaptchaMerkleTree::new();
        tree.build(&leaves).map_err(|_| {
            ImageSolutionError::Coded(coded(
                ErrorCode::RecordNotFound,
                "PROV-69",
                Some("Captcha solution commitment does not exist"),
                ErrorRecord::new().with("failedFuncName", "buildTreeAndGetCommitmentId").with("commitmentId", Value::Null),
            ))
        })?;
        let commitment_id: String = tree.get_root().map_err(|error| ImageSolutionError::Plain(error.to_string()))?.hash.clone();
        if first_dataset.is_empty() {
            return Err(coded(ErrorCode::InvalidData, "PROV-64", Some("captcha id mismatch"), ErrorRecord::new().with("failedFuncName", "dappUserSolution")).into());
        }
        if !db.update_pending_image_commitment_status(submission.request_hash).await? {
            self.logger.info(|| LogRecord::msg("Request hash already consumed by a concurrent submission"));
            return Ok(ImageOutcome { verdict: response, escalation: None });
        }
        let mut behavioral_data_packed: Option<Bson> = None;
        let mut routing_behaviour: Option<Value> = None;
        let mut input: Option<Result<Bson, String>> = None;
        let mut routing_input: Option<Value> = None;
        let mut device_capability: Option<String> = None;
        if submission.behavioral_data.is_some_and(|data| !data.is_empty()) {
            if let Some(behaviour) = &decoded.behavioural {
                let unpacked: PackedBehaviour = PackedBehaviour::of(behaviour);
                let length = |key: &str| collector_length(behaviour, key);
                let capability: Value = unpacked.device_capability.to_json();
                self.logger.info(|| {
                    LogRecord::msg("Behavioral analysis completed").with_data(json!({
                        "userAccount": submission.user,
                        "dappAccount": submission.dapp,
                        "requestHash": submission.request_hash,
                        "mouseEventsCount": length("collector1"),
                        "touchEventsCount": length("collector2"),
                        "clickEventsCount": length("collector3"),
                        "scrollEventsCount": length("collector4"),
                        "deviceCapability": capability,
                    }))
                });
                behavioral_data_packed = Some(unpacked.packed().to_bson());
                let mut packed: serde_json::Map<String, Value> = ["c1", "c2", "c3", "c4"].iter().zip(unpacked.collectors.iter()).map(|(key, collector)| (key.to_string(), collector.to_json())).collect();
                if let Some(capability) = behaviour.get("deviceCapability") {
                    packed.insert("d".to_string(), capability.to_json());
                }
                routing_behaviour = Some(Value::Object(packed));
                if let Some(batch) = behaviour.get("input").filter(|batch| prosopo_types::input_batch::is_input_batch(&batch.to_json())) {
                    input = Some(crate::tasks::decoded::trim_batch(batch).map(|trimmed| trimmed.to_bson()));
                    routing_input = Some(batch.to_json());
                }
                device_capability = capability.as_str().filter(|capability| !capability.is_empty()).map(str::to_string);
            }
        }
        let input: Option<Bson> = input.transpose().map_err(ImageSolutionError::TypeError)?;
        let ip_address = crate::composite_ip::get_composite_ip_address(submission.ip);
        let commit: UserCommitment = UserCommitment {
            user_account: submission.user.to_string(),
            dapp_account: submission.dapp.to_string(),
            dataset_id: first_dataset.to_string(),
            provider_account: self.provider_address.to_string(),
            id: commitment_id.clone(),
            result: StoredResult::new(CaptchaStatus::Pending, None),
            user_signature: submission.user_signature.to_string(),
            ip_address,
            provided_ip: None,
            metadata: None,
            client_meta_data: stored_meta.clone(),
            headers: submission.headers.clone(),
            ja4: submission.ja4.clone(),
            user_submitted: true,
            server_checked: false,
            ip_info: submission.ip_info.clone(),
            parsed_user_agent_info: None,
            stored_at_timestamp: None,
            requested_at_timestamp: DateTime::from_millis(submission.timestamp as i64),
            submitted_at_timestamp: Some(self.now),
            verified_at_timestamp: None,
            failed_at_timestamp: None,
            last_updated_timestamp: None,
            pending_stage: None,
            session_id: pending.session_id.clone(),
            coords: None,
            input_methods: if input_methods_declared { input_methods.clone() } else { None },
            pending: false,
            salt: pending.salt.clone(),
            request_hash: pending.request_hash.clone(),
            deadline_timestamp: pending.deadline_timestamp,
            threshold: pending.threshold,
            device_capability,
            behavioral_data_packed: if input.is_some() { None } else { behavioral_data_packed },
            label: None,
            label_reason: None,
            labelled_by: None,
            labelled_at: None,
            input,
            fingerprint_summary: session_fingerprint,
        };
        let central_copy = db.store_user_image_captcha_solution_held(&received, &commit).await?;
        let mut solutions: Vec<SolutionRecord> = Vec::new();
        for captcha in &graded {
            let Some(found) = db.get_solution_by_captcha_id(&captcha.captcha_id).await? else {
                return Err(coded(ErrorCode::SolutionNotFound, "PROV-65", None, ErrorRecord::new().with("failedFuncName", "dappUserSolution")).into());
            };
            solutions.push(SolutionRecord {
                solution: CaptchaSolution { captcha_id: found.captcha_id, captcha_content_id: found.captcha_content_id, solution: found.solution, salt: found.salt, input_methods: None },
                dataset_id: found.dataset_id,
                dataset_content_id: found.dataset_content_id,
            });
        }
        let total_images: f64 = graded.first().map_or(0.0, |captcha| captcha.items.len() as f64);
        let mut received_graded: Vec<CaptchaSolution> =
            received.iter().filter(|captcha| graded.iter().any(|stored| stored.captcha_id == captcha.captcha_id)).cloned().collect();
        let coords: Vec<Vec<Vec<f64>>> = pairs.iter().map(|list| list.iter().map(|pair| pair.to_vec()).collect()).collect();
        let scripted: bool = !self.node_env_test && selections_look_scripted(&pairs, input_methods.as_deref());
        let correct: bool = !scripted && prosopo_datasets::compare_captcha_solutions(&mut received_graded, &mut solutions, total_images, pending.threshold);
        let escalation: Option<crate::tasks::escalation::Escalation> = match post_solve.filter(|_| correct) {
            Some(post_solve) => {
                let mut raw: serde_json::Map<String, Value> = serde_json::Map::new();
                raw.insert("coords".to_string(), json!(coords));
                let subject = crate::tasks::escalation::PostSolveSubject {
                    challenge: submission.request_hash,
                    session_id: pending.session_id.as_deref(),
                    dapp_account: submission.dapp,
                    user_account: submission.user,
                    solved_type: prosopo_types::captcha_type::CaptchaType::Image,
                    behaviour: routing_behaviour,
                    input: routing_input,
                };
                let baseline_for = |session: &prosopo_database::session::Session| {
                    Some(crate::tasks::decision::RoutingBaseline { captcha_type: prosopo_types::captcha_type::CaptchaType::Image, solved_images_count: session.solved_images_count, pow_difficulty: None })
                };
                post_solve.run("postImage", "image", baseline_for, raw, subject).await
            }
            None => None,
        };
        let verified: bool = correct && escalation.is_none();
        let result: StoredResult = if escalation.is_some() {
            StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaDecisionMachineDenied.as_str()))
        } else if verified {
            StoredResult::new(CaptchaStatus::Approved, None)
        } else {
            StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::CaptchaInvalidSolution.as_str()))
        };
        let commitment_write = async {
            if verified {
                db.approve_dapp_user_commitment(&commitment_id, Some(&coords)).await
            } else {
                db.disapprove_dapp_user_commitment(&commitment_id, result.reason.as_deref(), Some(&coords)).await
            }
        };
        let session_writes = async {
            if let Some(session_id) = pending.session_id.as_deref().filter(|id| !id.is_empty()) {
                let simd = async {
                    if let Some(readings) = decoded.simd.clone() {
                        self.detection.record_session_simd_readings_if_absent_with_cache(session_id, readings, SimdReadingsStage::Submit).await;
                    }
                };
                let mut updates = crate::tasks::pow::submitted_session(prosopo_types::captcha_type::CaptchaType::Image, &result, stored_meta.as_ref());
                updates.0.shift_remove("blocked");
                updates.1.remove("blocked");
                futures_util::join!(self.services.update_session_record_with_cache(session_id, updates, false, self.logger), simd);
            }
        };
        let (written, ()) = futures_util::join!(commitment_write, session_writes);
        central_copy.send();
        written?;
        response.verified = verified;
        response.captchas = if verified {
            let mut proofs = Vec::new();
            for (index, id) in captcha_ids.iter().enumerate() {
                proofs.push((id.clone(), tree.proof(&leaves[index]).map_err(|error| ImageSolutionError::Plain(error.to_string()))?));
            }
            proofs
        } else {
            captcha_ids.iter().map(|id| (id.clone(), vec![Vec::new()])).collect()
        };
        Ok(ImageOutcome { verdict: response, escalation })
    }
}

#[cfg(test)]
mod ungraded_rounds {
    //! tests/unit/tasks/imgCaptcha/imgCaptchaUngradedRounds.unit.test.ts, over an in-memory
    //! store of captchas, solutions and commitments that keeps every command sent to it.
    use super::*;
    use crate::api::block::HardBlockVerdictCache;
    use crate::tasks::decision::{DecisionMachineRunner, RunnerLimits};
    use crate::tasks::detection::DetectionServices;
    use crate::tasks::verify::VerifyServices;
    use bson::doc;
    use prosopo_database::operation::{Executor, Operation, Reply, ReplyFuture};
    use prosopo_database::source::SystemSource;
    use prosopo_keyring::{get_pair, Secret};
    use prosopo_logger::{get_logger, LogLevel, Logger};
    use serde_json::{json, Value};
    use std::sync::{Arc, Mutex, OnceLock};
    use std::time::Duration;

    const USER: &str = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
    const DAPP: &str = "5C7bfXYwachNuvmasEFtWi9BMS41uBvo6KpYHVSQmad4nWzw";
    const SALT: &str = "0x00";

    fn hash(byte: &str) -> String {
        format!("0x{}", byte.repeat(32))
    }

    fn graded_dataset() -> String {
        hash("d1")
    }

    fn unlabelled_dataset() -> String {
        hash("e1")
    }

    fn item(byte: &str) -> Document {
        doc! { "hash": hash(byte), "data": format!("https://example.com/{byte}.png"), "type": "image" }
    }

    fn captcha(id: &str, dataset_id: &str, solved: Option<bool>) -> Document {
        let mut captcha: Document = doc! {
            "captchaId": hash(id),
            "captchaContentId": hash(&format!("c{}", &id[1..])),
            "datasetId": dataset_id,
            "datasetContentId": format!("{dataset_id}-content"),
            "salt": SALT,
            "target": "dog",
            "items": [item("a1"), item("a2"), item("a3")],
        };
        if let Some(solved) = solved {
            captcha.insert("solved", solved);
        }
        captcha
    }

    fn solution(id: &str, dataset_id: &str, selected: &[&str]) -> Document {
        doc! {
            "captchaId": hash(id),
            "captchaContentId": hash(&format!("c{}", &id[1..])),
            "datasetId": dataset_id,
            "datasetContentId": format!("{dataset_id}-content"),
            "salt": SALT,
            "solution": selected.iter().map(|byte| hash(byte)).collect::<Vec<String>>(),
        }
    }

    #[derive(Default)]
    struct Store {
        datasets: Vec<Document>,
        captchas: Vec<Document>,
        solutions: Vec<Document>,
        pending: Mutex<Option<Document>>,
        sent: Mutex<Vec<Document>>,
    }

    impl Store {
        fn sent(&self, command: &str, collection: &str) -> Vec<Document> {
            self.sent.lock().expect("unpoisoned").iter().filter(|sent| sent.get_str(command).ok() == Some(collection)).cloned().collect()
        }

        fn updates(&self, collection: &str) -> Vec<Document> {
            self.sent("update", collection)
                .iter()
                .flat_map(|sent| sent.get_array("updates").cloned().unwrap_or_default())
                .filter_map(|statement| statement.as_document().and_then(|statement| statement.get_document("u").ok()).cloned())
                .collect()
        }

        fn find(&self, collection: &str, filter: &Document) -> Vec<Document> {
            let id_in = |key: &str| -> Option<Vec<String>> {
                let ids: &Vec<Bson> = filter.get_document(key).ok()?.get_array("$in").ok()?;
                Some(ids.iter().filter_map(|id| id.as_str().map(str::to_string)).collect())
            };
            let same = |document: &Document, key: &str| filter.get(key).is_none_or(|wanted| document.get(key) == Some(wanted));
            match collection {
                "datasets" => self.datasets.iter().filter(|dataset| same(dataset, "datasetId")).cloned().collect(),
                "solutions" => self.solutions.iter().filter(|solution| same(solution, "captchaId")).cloned().collect(),
                "usercommitments" => self.pending.lock().expect("unpoisoned").iter().cloned().collect(),
                "captchas" => match id_in("captchaId") {
                    Some(ids) => self.captchas.iter().filter(|captcha| captcha.get_str("captchaId").is_ok_and(|id| ids.iter().any(|wanted| wanted == id))).cloned().collect(),
                    None if filter.get_document("randomKey").is_ok_and(|range| range.contains_key("$gte")) => {
                        self.captchas.iter().filter(|captcha| same(captcha, "datasetId") && same(captcha, "solved")).cloned().collect()
                    }
                    None => Vec::new(),
                },
                _ => Vec::new(),
            }
        }
    }

    impl Executor for Store {
        fn send(&self, operation: Operation) -> ReplyFuture<'_> {
            let command: Document = operation.command();
            self.sent.lock().expect("unpoisoned").push(command.clone());
            let reply: Reply = match &operation {
                Operation::Find { collection, filter, limit, .. } => {
                    let mut found: Vec<Document> = self.find(collection, filter);
                    if let Some(limit) = limit.filter(|limit| *limit > 0) {
                        found.truncate(limit as usize);
                    }
                    Reply::Documents(found)
                }
                Operation::Update { .. } => Reply::Update { matched: 1, modified: 1, upserted: 0 },
                Operation::Insert { documents, .. } => Reply::Insert { inserted: documents.len() as u64 },
                _ => Reply::Documents(Vec::new()),
            };
            Box::pin(async move { Ok(reply) })
        }
    }

    fn logger() -> Logger {
        get_logger(LogLevel::Fatal, "imgCaptchaUngradedRounds.test")
    }

    fn database(store: &Arc<Store>) -> Arc<ProviderDatabase> {
        Arc::new(ProviderDatabase::new(store.clone(), Arc::new(SystemSource), logger()))
    }

    fn provider() -> KeyringPair {
        get_pair(Some(Secret::Text("//Alice")), None, None, None).expect("the provider pair")
    }

    fn issuing_store() -> Arc<Store> {
        Arc::new(Store {
            datasets: vec![doc! { "datasetId": graded_dataset(), "datasetContentId": "content", "format": "SelectAll", "contentTree": [], "solutionTree": [] }],
            captchas: vec![
                captcha("01", &graded_dataset(), Some(true)),
                captcha("02", &graded_dataset(), Some(true)),
                captcha("03", &graded_dataset(), Some(false)),
                captcha("e1", &unlabelled_dataset(), Some(false)),
            ],
            ..Store::default()
        })
    }

    async fn issue(store: &Arc<Store>, unsolved_count: f64, unlabelled_dataset_id: Option<&str>) -> ImageChallenge {
        let ip_address: CompositeIpAddress = prosopo_database::composite_ip::get_composite_ip_address("127.0.0.1");
        let dataset_id: String = graded_dataset();
        let logger: Logger = logger();
        let request: ImageChallengeRequest<'_> = ImageChallengeRequest {
            dataset_id: &dataset_id,
            unlabelled_dataset_id,
            user: USER,
            dapp: DAPP,
            ip_address: &ip_address,
            solved_count: 2.0,
            unsolved_count,
            threshold: 0.8,
            session_id: None,
            ip_info: None,
            solution_timeout: None,
            logger: &logger,
        };
        get_random_captchas_and_request_hash(&database(store), &provider(), &request).await.expect("a challenge")
    }

    /// The dataset ids behind the challenge, which only the stored commitment's `servedCaptchas` knows.
    fn issued_ids(store: &Store) -> Vec<String> {
        fn served(document: &Document) -> Option<Vec<String>> {
            if let Ok(entries) = document.get_array("servedCaptchas") {
                return Some(entries.iter().filter_map(|entry| entry.as_document()?.get_str("captchaId").ok().map(str::to_string)).collect());
            }
            document.values().find_map(|value| match value {
                Bson::Document(inner) => served(inner),
                Bson::Array(values) => values.iter().find_map(|value| value.as_document().and_then(served)),
                _ => None,
            })
        }
        let mut ids: Vec<String> = store.sent.lock().expect("unpoisoned").iter().find_map(served).expect("a stored commitment with served captchas");
        ids.sort();
        ids
    }

    #[tokio::test]
    async fn draws_the_ungraded_round_from_the_unlabelled_dataset_on_top_of_the_graded_ones() {
        let store: Arc<Store> = issuing_store();
        issue(&store, 1.0, Some(&unlabelled_dataset())).await;
        assert_eq!(issued_ids(&store), [hash("01"), hash("02"), hash("e1")]);
    }

    #[tokio::test]
    async fn serves_the_ungraded_round_under_the_graded_datasets_ids() {
        let store: Arc<Store> = issuing_store();
        let challenge: ImageChallenge = issue(&store, 1.0, Some(&unlabelled_dataset())).await;
        let served_dataset_ids: std::collections::HashSet<&str> = challenge.captchas.iter().map(|captcha| captcha.get_str("datasetId").expect("a dataset id")).collect();
        assert_eq!(served_dataset_ids.len(), 1);
        assert!(!served_dataset_ids.contains(unlabelled_dataset().as_str()));
        assert!(challenge.captchas.iter().all(|captcha| !captcha.contains_key("datasetContentId")));
    }

    #[tokio::test]
    async fn draws_ungraded_rounds_from_the_challenges_dataset_without_an_unlabelled_one() {
        let store: Arc<Store> = issuing_store();
        issue(&store, 1.0, None).await;
        assert_eq!(issued_ids(&store), [hash("01"), hash("02"), hash("03")]);
    }

    #[tokio::test]
    async fn serves_the_graded_rounds_only_when_there_are_no_unsolved_captchas() {
        let store: Arc<Store> = issuing_store();
        issue(&store, 1.0, Some(&hash("ff"))).await;
        assert_eq!(issued_ids(&store), [hash("01"), hash("02")]);
    }

    #[tokio::test]
    async fn does_not_look_for_unsolved_captchas_when_none_are_wanted() {
        let store: Arc<Store> = issuing_store();
        issue(&store, 0.0, Some(&unlabelled_dataset())).await;
        assert_eq!(issued_ids(&store), [hash("01"), hash("02")]);
        let unsolved_draws: usize = store.sent("find", "captchas").iter().filter(|find| find.get_document("filter").is_ok_and(|filter| filter.get_bool("solved").ok() == Some(false))).count();
        assert_eq!(unsolved_draws, 0);
    }

    /// A store holding the captchas, their solutions and a pending request, whose hash
    /// [`submit`] sets once it knows the user.
    fn submitting_store(captchas: Vec<Document>, solutions: Vec<Document>) -> Arc<Store> {
        let pending: Document = doc! {
            "dappAccount": DAPP,
            "pending": true,
            "salt": SALT,
            "deadlineTimestamp": DateTime::from_millis(DateTime::now().timestamp_millis() + 60_000),
            "requestedAtTimestamp": DateTime::now(),
            "ipAddress": { "lower": 2_130_706_433_i64, "type": "v4" },
            "threshold": 1.0,
        };
        Arc::new(Store { captchas, solutions, pending: Mutex::new(Some(pending)), ..Store::default() })
    }

    fn mixed_captchas() -> Vec<Document> {
        vec![captcha("01", &graded_dataset(), Some(true)), captcha("02", &graded_dataset(), Some(true)), captcha("e1", &unlabelled_dataset(), Some(false))]
    }

    fn mixed_solutions() -> Vec<Document> {
        vec![solution("01", &graded_dataset(), &["a1"]), solution("02", &graded_dataset(), &["a2", "a3"])]
    }

    fn answers_json(answers: &[(&str, &[&str])]) -> Value {
        Value::Array(
            answers
                .iter()
                .map(|(id, selected)| {
                    json!({
                        "captchaId": hash(id),
                        "captchaContentId": hash(&format!("c{}", &id[1..])),
                        "solution": selected.iter().map(|byte| hash(byte)).collect::<Vec<String>>(),
                        "salt": SALT,
                    })
                })
                .collect(),
        )
    }

    async fn submit(store: &Arc<Store>, answers: &[(&str, &[&str])]) -> Result<ImageOutcome, ImageSolutionError> {
        let logger: Logger = logger();
        let db: Arc<ProviderDatabase> = database(store);
        let limits: RunnerLimits = RunnerLimits { exec_timeout: Duration::from_secs(2), load_timeout_ms: 1000, cache_ttl: Duration::from_secs(300), wasm_max_pages: 1024 };
        let services: VerifyServices = VerifyServices {
            decisions: Arc::new(DecisionMachineRunner::new(db.clone(), None, limits)),
            db,
            write_queue: OnceLock::new(),
            usage_counters: OnceLock::new(),
            logger: logger.clone(),
            ip_info: None,
            verdict_cache: Arc::new(HardBlockVerdictCache::new(1000.0, 10)),
            dns_servers: None,
        };
        let user: KeyringPair = get_pair(Some(Secret::Text("//Bob")), None, None, None).expect("the user pair");
        let provider: KeyringPair = provider();
        let timestamp: f64 = DateTime::now().timestamp_millis() as f64;
        let user_signature: String = u8a_to_hex(&user.sign(U8aLike::Bytes(prosopo_util::number_to_string(timestamp).as_bytes()), false).expect("signs"));
        let user_address: String = user.address().expect("an address");
        let provider_address: String = provider.address().expect("an address");
        let captchas: Value = answers_json(answers);
        let image: ImageSolutionServices<'_> = ImageSolutionServices {
            services: &services,
            detection: DetectionServices { db: &services.db, write_queue: None, pool: None, decoder: None, logger: &logger },
            provider_address: &provider_address,
            now: DateTime::now(),
            logger: &logger,
            node_env_test: true,
        };
        let mut ids: Vec<String> = answers.iter().map(|(id, _)| hash(id)).collect();
        let request_hash: String = compute_pending_request_hash(&mut ids, JoinValue::from(user_address.as_str()), SALT);
        store.pending.lock().expect("unpoisoned").as_mut().expect("a pending request").insert("requestHash", request_hash.as_str());
        let provider_signature: String = u8a_to_hex(&provider.sign(U8aLike::Bytes(request_hash.as_bytes()), false).expect("signs"));
        let submission: ImageSubmission<'_> = ImageSubmission {
            user: &user_address,
            dapp: DAPP,
            request_hash: &request_hash,
            captchas: &captchas,
            user_signature: &user_signature,
            timestamp,
            provider_signature: &provider_signature,
            ip: "127.0.0.1",
            headers: Document::new(),
            ja4: String::new(),
            behavioral_data: None,
            ip_info: None,
            simd_readings: None,
            client_meta_data: None,
        };
        image.dapp_user_solution(&submission, None).await
    }

    const RIGHT_GRADED: [(&str, &[&str]); 2] = [("01", &["a1"]), ("02", &["a2", "a3"])];

    #[tokio::test]
    async fn passes_whatever_the_answer_to_the_ungraded_round() {
        for ungraded in [&[][..], &["a1", "a2", "a3"][..]] {
            let answers: Vec<(&str, &[&str])> = vec![RIGHT_GRADED[0], RIGHT_GRADED[1], ("e1", ungraded)];
            let store: Arc<Store> = submitting_store(mixed_captchas(), mixed_solutions());
            let outcome: ImageOutcome = submit(&store, &answers).await.expect("judged");
            assert!(outcome.verdict.verified, "{ungraded:?}");
        }
    }

    #[tokio::test]
    async fn fails_a_wrong_graded_round() {
        let answers: Vec<(&str, &[&str])> = vec![("01", &["a2"]), RIGHT_GRADED[1], ("e1", &["a1"])];
        let store: Arc<Store> = submitting_store(mixed_captchas(), mixed_solutions());
        assert!(!submit(&store, &answers).await.expect("judged").verdict.verified);
    }

    #[tokio::test]
    async fn commits_against_the_graded_dataset_and_stores_the_ungraded_answer() {
        let answers: Vec<(&str, &[&str])> = vec![RIGHT_GRADED[0], RIGHT_GRADED[1], ("e1", &["a3"])];
        let store: Arc<Store> = submitting_store(mixed_captchas(), mixed_solutions());
        submit(&store, &answers).await.expect("judged");
        let committed: Vec<String> = store
            .updates("usercommitments")
            .iter()
            .filter_map(|update| update.get_document("$set").ok().and_then(|set| set.get_str("datasetId").ok()).map(str::to_string))
            .collect();
        assert_eq!(committed, [graded_dataset()]);
        let stored_ungraded: Vec<Document> = store
            .updates("usersolutions")
            .into_iter()
            .filter(|update| update.get_document("$set").is_ok_and(|set| set.get_str("captchaId").ok() == Some(hash("e1").as_str())))
            .collect();
        assert_eq!(stored_ungraded.len(), 1);
        let selected: &Vec<Bson> = stored_ungraded[0].get_document("$set").expect("a $set").get_array("solution").expect("the answer");
        assert_eq!(selected, &vec![Bson::String(hash("a3"))]);
    }

    fn refusal(result: Result<ImageOutcome, ImageSolutionError>) -> String {
        match result {
            Err(ImageSolutionError::Coded(error)) => error.error_id(),
            Err(other) => panic!("not a coded refusal: {}", other.thrown().to_json()),
            Ok(_) => panic!("judged"),
        }
    }

    #[tokio::test]
    async fn refuses_a_challenge_with_no_graded_round() {
        let answers: Vec<(&str, &[&str])> = vec![("e1", &["a1"])];
        let store: Arc<Store> = submitting_store(mixed_captchas(), mixed_solutions());
        assert_eq!(refusal(submit(&store, &answers).await), "INVALID_DATA:PROV-67");
    }

    #[tokio::test]
    async fn refuses_graded_rounds_from_two_datasets() {
        let captchas: Vec<Document> = vec![captcha("01", &graded_dataset(), Some(true)), captcha("02", &hash("d2"), Some(true))];
        let answers: Vec<(&str, &[&str])> = RIGHT_GRADED.to_vec();
        let store: Arc<Store> = submitting_store(captchas, mixed_solutions());
        assert_eq!(refusal(submit(&store, &answers).await), "INVALID_DATA:PROV-67");
    }

    #[tokio::test]
    async fn grades_a_captcha_stored_before_solved_was_recorded() {
        let captchas: Vec<Document> = vec![captcha("01", &graded_dataset(), None), captcha("02", &graded_dataset(), None)];
        let answers: Vec<(&str, &[&str])> = vec![("01", &["a3"]), RIGHT_GRADED[1]];
        let store: Arc<Store> = submitting_store(captchas, mixed_solutions());
        assert!(!submit(&store, &answers).await.expect("judged").verdict.verified);
    }
}
