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

import { stringToHex, u8aToHex } from "@polkadot/util";
import { ProsopoError } from "@prosopo/common";
import {
	compareCaptchaSolutions,
	computePendingRequestHash,
	parseAndSortCaptchaSolutions,
} from "@prosopo/datasets";
import {
	ApiParams,
	type BehavioralDataPacked,
	type Captcha,
	type CaptchaSolution,
	CaptchaStatus,
	CaptchaType,
	type ClientMetaData,
	DEFAULT_IMAGE_CAPTCHA_TIMEOUT,
	type DappUserSolutionResult,
	DecisionMachineDecision,
	type DecisionMachineInput,
	type Hash,
	type IPAddress,
	type IPInfoResponse,
	type ImageVerificationResponse,
	type InputBatch,
	type PendingImageCaptchaRequest,
	type ProsopoCaptchaCountConfigSchemaOutput,
	type RequestHeaders,
	ResultReason,
	type Session,
	SimdReadingsStage,
	type UserCommitment,
	isBlockingCaptchaResult,
	isInputBatch,
	trimBatch,
} from "@prosopo/types";
import { describeMatchedRule } from "@prosopo/user-access-policy";
import { at, extractData } from "@prosopo/util";
import { randomAsHex } from "@prosopo/util-crypto";
import { rawTlsSignalsFromRecord } from "../../api/rawTlsSignalsMiddleware.js";
import {
	getCompositeIpAddress,
	getIpAddressFromComposite,
} from "../../compositeIpAddress.js";
import {
	constructPairList,
	peelCheckboxInputMethod,
	peelCheckboxPrefix,
	resolveInputMethods,
	selectionsLookScripted,
} from "../../pairs.js";
import { checkLangRules } from "../../rules/lang.js";
import { deepValidateIpAddress, shuffleArray } from "../../util.js";
import {
	type UsageCounters,
	buildAllWindowIncrements,
} from "../../util/usageCounters.js";
import {
	isClientSessionMismatch,
	toStoredClientMetaData,
} from "../../utils/clientMetaData.js";
import { deriveTrafficPolicies } from "../../utils/devicePlatform.js";
import { storedBehaviour } from "../../utils/storedBehaviour.js";
import {
	CaptchaManager,
	type CaptchaManagerDeps,
	type VerificationResponseArgs,
} from "../captchaManager.js";
import { DecisionMachineRunner } from "../decisionMachine/decisionMachineRunner.js";
import {
	computeDnsAsymmetry,
	enrichDnsEvent,
	getIpInfoAsn,
} from "../dnsEvent/enrichDnsEvent.js";
import { computeFrictionlessScore } from "../frictionless/frictionlessTasksUtils.js";
import {
	ESCALATED_RESULT,
	type PostSolveRequest,
	runPostSolveRouting,
} from "../postSolveRouting.js";
import type { VerifyImageCaptchaSolutionArgs } from "../serverVerifyArgs.js";
import { mergeShadowRules } from "../shadowRules.js";
import { isSignatureValid } from "../signatureCheck.js";
import { solvedOnHostname } from "../solvedOnHostname.js";
import {
	evaluateEmailSpamRules,
	normaliseEmailForMatching,
} from "../spam/evaluateEmailSpamRules.js";
import { buildTreeAndGetCommitmentId } from "./imgCaptchaTasksUtils.js";
import { serveUnderFreshIds, toDatasetIds } from "./servedCaptchaIds.js";

// Captcha docs stored before `solved` was recorded are all solved ones.
const isGraded = (captcha: Captcha): boolean => captcha.solved !== false;

const sharesOneDataset = (captchas: Captcha[]): boolean =>
	captchas.every((captcha) => captcha.datasetId === captchas[0]?.datasetId);

export interface ImageSolutionSubmission {
	userAccount: string;
	dappAccount: string;
	requestHash: string;
	captchas: CaptchaSolution[];
	/** Proves the user owns `userAccount`. */
	userTimestampSignature: string;
	timestamp: number;
	providerRequestHashSignature: string;
	ipAddress: IPAddress;
	headers: RequestHeaders;
	ja4: string;
	behavioralData?: string;
	ipInfo?: IPInfoResponse;
	simdReadings?: string;
	clientMetaData?: ClientMetaData;
	/** Set to have the routing machine judge a correct solve again. */
	postSolve?: PostSolveRequest;
}

export class ImgCaptchaManager extends CaptchaManager {
	private decisionMachineRunner: DecisionMachineRunner;
	private readonly usageCounters: UsageCounters | null;

	constructor({
		usageCounters,
		...deps
	}: CaptchaManagerDeps & { usageCounters?: UsageCounters | null }) {
		super(deps);
		const { db, config } = deps;
		this.config = config;
		this.decisionMachineRunner = new DecisionMachineRunner(db);
		this.usageCounters = usageCounters ?? null;
	}

	async getCaptchaWithProof(
		datasetId: Hash,
		solved: boolean,
		size: number,
	): Promise<Captcha[]> {
		const captchaDocs = await this.db.getRandomCaptcha(solved, datasetId, size);
		if (!captchaDocs) {
			throw new ProsopoError({
				code: "DB_QUERY_FAILED",
				errorSite: "PROV-59",
				message: "Failed to get captcha",
				context: {
					failedFuncName: this.getCaptchaWithProof.name,
					datasetId,
					solved,
					size,
				},
			});
		}

		return captchaDocs;
	}

	// Ungraded rounds only collect answers, so a challenge without them is
	// still a complete test and is served rather than failed.
	private async getUngradedCaptchas(
		datasetId: Hash,
		count: number,
	): Promise<Captcha[]> {
		try {
			return await this.getCaptchaWithProof(datasetId, false, count);
		} catch (err) {
			this.logger.warn(() => ({
				err,
				msg: "No unsolved captchas to mix in, serving graded rounds only",
				data: { datasetId, count },
			}));
			return [];
		}
	}

	async getRandomCaptchasAndRequestHash({
		datasetId,
		unlabelledDatasetId,
		userAccount,
		dappAccount,
		ipAddress,
		captchaConfig,
		threshold,
		sessionId,
		ipInfo,
		solutionTimeout,
	}: {
		datasetId: Hash;
		/** Where ungraded rounds come from; without one they come from `datasetId`. */
		unlabelledDatasetId?: Hash;
		userAccount: string;
		dappAccount: string;
		ipAddress: IPAddress;
		captchaConfig: ProsopoCaptchaCountConfigSchemaOutput;
		threshold: number;
		sessionId?: string;
		ipInfo?: IPInfoResponse;
		/** The site's image `solutionTimeout`, which caps the summed per-image limits. */
		solutionTimeout?: number;
	}): Promise<{
		captchas: Captcha[];
		requestHash: string;
		timestamp: number;
		signedRequestHash: string;
	}> {
		const dataset = await this.db.getDatasetDetails(datasetId);
		if (!dataset) {
			throw new ProsopoError({
				code: "DB_QUERY_FAILED",
				errorSite: "PROV-60",
				message: "Failed to get dataset",
				context: {
					failedFuncName: this.getRandomCaptchasAndRequestHash.name,
					dataset,
					datasetId,
				},
			});
		}

		const unsolvedCount: number = Math.abs(
			Math.trunc(captchaConfig.unsolved.count),
		);
		const solvedCount: number = Math.abs(
			Math.trunc(captchaConfig.solved.count),
		);

		if (!solvedCount) {
			throw new ProsopoError({
				code: "CONFIG_INVALID",
				errorSite: "PROV-61",
				message: "Please configure captchas configurations correctly",
			});
		}

		const solved = await this.getCaptchaWithProof(datasetId, true, solvedCount);

		const graded = solved[0];
		// Submission grades from the stored captchas, so the ungraded rounds can
		// carry the graded dataset's ids and look like every other round.
		const unsolved = (
			unsolvedCount
				? await this.getUngradedCaptchas(
						unlabelledDatasetId ?? datasetId,
						unsolvedCount,
					)
				: []
		).map((captcha) => ({
			...captcha,
			datasetId: graded?.datasetId,
			datasetContentId: graded?.datasetContentId,
		}));
		const captchas: Captcha[] = shuffleArray([...solved, ...unsolved]);
		const served = serveUnderFreshIds(captchas);
		const salt = randomAsHex();

		const requestHash = computePendingRequestHash(
			served.captchas.map((c) => c.captchaId),
			userAccount,
			salt,
		);

		const currentTime = Date.now();
		const signedRequestHash = u8aToHex(
			this.pair.sign(stringToHex(requestHash)),
		);

		const timeLimit = captchas
			// if 2 captchas with 30s time limit, this will add to 1 minute (30s * 2)
			.map((captcha) => captcha.timeLimitMs || DEFAULT_IMAGE_CAPTCHA_TIMEOUT)
			.reduce((a, b) => a + b, 0);
		const deadlineDate = new Date(
			Math.min(timeLimit, solutionTimeout ?? timeLimit) + currentTime,
		);

		await this.db.storePendingImageCommitment({
			userAccount,
			dappAccount,
			requestHash,
			salt,
			deadlineTimestamp: deadlineDate,
			requestedAtTimestamp: new Date(currentTime),
			ipAddress: getCompositeIpAddress(ipAddress),
			threshold,
			sessionId,
			ipInfo,
			servedCaptchas: served.servedCaptchas,
		});
		return {
			captchas: served.captchas,
			requestHash,
			timestamp: currentTime,
			signedRequestHash,
		};
	}

	/**
	 * Validate and store the image captcha solution(s) from the Dapp User
	 */
	async dappUserSolution({
		userAccount,
		dappAccount,
		requestHash,
		captchas,
		userTimestampSignature,
		timestamp,
		providerRequestHashSignature,
		ipAddress,
		headers,
		ja4,
		behavioralData,
		ipInfo,
		simdReadings,
		clientMetaData,
		postSolve,
	}: ImageSolutionSubmission): Promise<DappUserSolutionResult> {
		// check that the signature is valid (i.e. the user has signed the request hash with their private key, proving they own their account)
		if (
			!isSignatureValid(
				timestamp.toString(),
				userTimestampSignature,
				userAccount,
			)
		) {
			// the signature is not valid, so the user is not the owner of the account. May have given a false account address with good reputation in an attempt to impersonate
			const err = new ProsopoError({
				code: "UNAUTHORIZED",
				errorSite: "PROV-62",
				message: "Invalid signature",
				context: { failedFuncName: this.dappUserSolution.name, userAccount },
			});
			this.logger.info(() => ({
				err,
				msg: "Invalid user timestamp signature",
			}));
			throw err;
		}

		// check that the requestHash signature is valid and signed by the provider
		if (
			!isSignatureValid(
				requestHash.toString(),
				providerRequestHashSignature,
				this.pair.address,
			)
		) {
			// the signature is not valid, so the user is not the owner of the account. May have given a false account address with good reputation in an attempt to impersonate
			const err = new ProsopoError({
				code: "UNAUTHORIZED",
				errorSite: "PROV-63",
				message: "Invalid signature",
				context: {
					failedFuncName: this.dappUserSolution.name,
					userAccount,
					error: "requestHash signature is invalid",
				},
			});
			this.logger.info(() => ({
				err,
				msg: "Invalid provider requestHash signature",
			}));
			throw err;
		}

		let response: DappUserSolutionResult = {
			captchas: [],
			verified: false,
		};

		// Written to both the commitment and the linked session record so the
		// clientSessionId the verify call correlates against lives on each.
		const storedClientMetaData = toStoredClientMetaData(clientMetaData);

		const pendingRecord = await this.db.getPendingImageCommitment(requestHash);

		// The detector lives only in provider pool bundles; THIS session's bundle
		// (promoted onto the session record at frictionless time) is resolved once
		// and both payloads decode together. img submit may attach to multiple
		// sessions, all sharing this bundle.
		// The session is read alongside the decode rather than after it: its
		// fingerprint summary is copied onto the commitment below.
		const [decodedPayloads, sessionRecord] = await Promise.all([
			this.decodeSubmissionPayloads(pendingRecord?.sessionId, {
				behavioural: behavioralData,
				simd: simdReadings,
			}),
			pendingRecord?.sessionId
				? this.db.getSessionRecordBySessionId(pendingRecord.sessionId)
				: undefined,
		]);
		const decodedSimdReadings = decodedPayloads.simd;
		const pushSimdAttachIfAny = (
			sessionId: string,
			writes: Promise<void>[],
		): void => {
			if (decodedSimdReadings) {
				writes.push(
					this.recordSessionSimdReadingsIfAbsentWithCache(
						sessionId,
						decodedSimdReadings,
						SimdReadingsStage.submit,
					),
				);
			}
		};

		const unverifiedCaptchaIds = captchas.map((captcha) => captcha.captchaId);
		const pendingRequest = await this.validateDappUserSolutionRequestIsPending(
			requestHash,
			pendingRecord,
			userAccount,
			unverifiedCaptchaIds,
		);
		// Records written before the issuing site was stored carry an empty
		// dappAccount; they are accepted so challenges in flight at deploy
		// still complete.
		const issuedToThisSite =
			!pendingRecord?.dappAccount || pendingRecord.dappAccount === dappAccount;
		if (!issuedToThisSite) {
			this.logger.info(() => ({
				msg: "Image solution submitted for a different site than the challenge was issued to",
				data: { requestHash },
			}));
		}
		if (pendingRecord && pendingRequest && issuedToThisSite) {
			const servedCaptchas = pendingRecord.servedCaptchas;
			const submittedCaptchas = servedCaptchas
				? parseAndSortCaptchaSolutions(captchas)
				: undefined;
			const datasetCaptchas =
				servedCaptchas && submittedCaptchas
					? toDatasetIds(submittedCaptchas, servedCaptchas)
					: captchas;
			if (!datasetCaptchas) {
				// Consumed, so a refused submission cannot be retried against
				// the same challenge.
				await this.db.updatePendingImageCommitmentStatus(requestHash);
				this.logger.info(() => ({
					msg: "Image solution named ids that were not served in this challenge",
					data: { requestHash },
				}));
				return response;
			}
			const { storedCaptchas, receivedCaptchas } =
				await this.validateReceivedCaptchasAgainstStoredCaptchas(
					datasetCaptchas,
				);
			const gradedCaptchas = storedCaptchas.filter(isGraded);
			const gradedIds = new Set(
				gradedCaptchas.map((captcha) => captcha.captchaId),
			);
			const receivedGradedCaptchas = receivedCaptchas.filter((captcha) =>
				gradedIds.has(captcha.captchaId),
			);
			// The widget commits to the ids it was served, so the commitment id
			// and proofs are built from those; the solution records keep the
			// dataset ids.
			const committedCaptchas = submittedCaptchas ?? receivedCaptchas;
			const captchaIds = committedCaptchas.map((captcha) => captcha.captchaId);

			const rawFlat = receivedCaptchas.map((c) => extractData(c.salt));
			const { checkbox: checkboxCoordPair, flat } = peelCheckboxPrefix(
				rawFlat,
				receivedCaptchas.map((c) => c.solution.length),
			);
			const shapePairs = flat.map((list) => constructPairList(list));
			const pairs: [number, number][][] = checkboxCoordPair
				? [[checkboxCoordPair], ...shapePairs]
				: shapePairs;
			const rawInputMethods = resolveInputMethods(
				rawFlat,
				receivedCaptchas.map((c) => c.inputMethods),
			);
			const inputMethods =
				rawInputMethods && checkboxCoordPair
					? peelCheckboxInputMethod(rawInputMethods)
					: rawInputMethods;
			const inputMethodsDeclared = receivedCaptchas.some(
				(c) => c.inputMethods !== undefined,
			);

			const { tree, commitmentId } =
				buildTreeAndGetCommitmentId(committedCaptchas);

			const datasetId = at(gradedCaptchas, 0).datasetId;

			if (!datasetId) {
				throw new ProsopoError({
					code: "INVALID_DATA",
					errorSite: "PROV-64",
					message: "captcha id mismatch",
					context: { failedFuncName: this.dappUserSolution.name },
				});
			}

			// Only do stuff if the request is in the local DB
			// prevent this request hash from being used twice. The flip is
			// conditional on the request still being pending, so concurrent
			// submissions (e.g. brute-forcing answers in parallel) get one try.
			const claimedRequest =
				await this.db.updatePendingImageCommitmentStatus(requestHash);
			if (!claimedRequest) {
				this.logger.info(() => ({
					msg: "Request hash already consumed by a concurrent submission",
				}));
				return response;
			}

			// Process behavioral data if provided
			let behavioralDataPacked: BehavioralDataPacked | undefined;
			let input: InputBatch | undefined;
			let deviceCapability: string | undefined;
			if (behavioralData) {
				try {
					const decryptedData = decodedPayloads.behavioural;

					if (decryptedData) {
						// Log behavioral analytics using unpacked data counts
						this.logger?.info(() => ({
							msg: "Behavioral analysis completed",
							data: {
								userAccount,
								dappAccount,
								requestHash,
								mouseEventsCount: decryptedData.collector1?.length || 0,
								touchEventsCount: decryptedData.collector2?.length || 0,
								clickEventsCount: decryptedData.collector3?.length || 0,
								scrollEventsCount: decryptedData.collector4?.length || 0,
								deviceCapability: decryptedData.deviceCapability,
							},
						}));

						// Convert to packed format for storage
						behavioralDataPacked = {
							c1: decryptedData.collector1 || [],
							c2: decryptedData.collector2 || [],
							c3: decryptedData.collector3 || [],
							c4: decryptedData.collector4 || [],
							d: decryptedData.deviceCapability,
						};

						deviceCapability = decryptedData.deviceCapability;
						if (isInputBatch(decryptedData.input)) input = decryptedData.input;
					}
				} catch (error) {
					this.logger?.error(() => ({
						msg: "Failed to process behavioral data",
						err: error,
					}));
					// Don't fail the captcha if behavioral analysis fails
				}
			}

			const commit: UserCommitment = {
				id: commitmentId,
				userAccount: userAccount,
				dappAccount,
				providerAccount: this.pair.address,
				datasetId,
				result: { status: CaptchaStatus.pending },
				userSignature: userTimestampSignature,
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				sessionId: pendingRecord.sessionId,
				ja4,
				ipInfo,
				pending: false,
				salt: pendingRecord.salt,
				requestHash: pendingRecord[ApiParams.requestHash],
				threshold: pendingRecord.threshold,
				deadlineTimestamp: pendingRecord.deadlineTimestamp,
				...(input
					? { input: trimBatch(input) }
					: behavioralDataPacked && { behavioralDataPacked }),
				...(deviceCapability && { deviceCapability }),
				...(storedClientMetaData && {
					clientMetaData: storedClientMetaData,
				}),
				...(inputMethodsDeclared && inputMethods && { inputMethods }),
				...(sessionRecord?.fingerprintSummary && {
					fingerprintSummary: sessionRecord.fingerprintSummary,
				}),
			};
			await this.db.storeUserImageCaptchaSolution(receivedCaptchas, commit);

			const solutionRecords = await Promise.all(
				gradedCaptchas.map(async (captcha) => {
					const solutionRecord = await this.db.getSolutionByCaptchaId(
						captcha.captchaId,
					);
					if (!solutionRecord) {
						throw new ProsopoError({
							code: "SOLUTION_NOT_FOUND",
							errorSite: "PROV-65",
							context: { failedFuncName: this.dappUserSolution.name },
						});
					}
					return solutionRecord;
				}),
			);

			const totalImages = gradedCaptchas[0]?.items.length || 0;

			if (
				selectionsLookScripted(pairs, inputMethods) &&
				process.env.NODE_ENV !== "test"
			) {
				// Write commitment disapproval and session update in parallel
				const writePromises: Promise<void>[] = [
					this.db.disapproveDappUserCommitment({
						commitmentId,
						reason: ResultReason.CAPTCHA_INVALID_SOLUTION,
						coords: pairs,
					}),
				];
				if (pendingRecord.sessionId) {
					writePromises.push(
						this.updateSessionRecordWithCache(pendingRecord.sessionId, {
							userSubmitted: true,
							result: {
								status: CaptchaStatus.disapproved,
								reason: ResultReason.CAPTCHA_INVALID_SOLUTION,
							},
							...(storedClientMetaData && {
								clientMetaData: storedClientMetaData,
							}),
						}),
					);
					pushSimdAttachIfAny(pendingRecord.sessionId, writePromises);
				}
				await Promise.all(writePromises);
				response = {
					captchas: captchaIds.map((id) => ({
						captchaId: id,
						proof: [[]],
					})),
					verified: false,
				};
				return response;
			}

			const correct = compareCaptchaSolutions(
				receivedGradedCaptchas,
				solutionRecords,
				totalImages,
				pendingRecord.threshold,
			);
			const escalation =
				correct && postSolve
					? await runPostSolveRouting({
							db: this.db,
							runner: this.decisionMachineRunner,
							counters: this.usageCounters,
							logger: this.logger,
							label: "image",
							postSolve: {
								...postSolve,
								phase: "postImage",
								baselineFor: (session) => ({
									captchaType: CaptchaType.image,
									...(session.solvedImagesCount !== undefined && {
										solvedImagesCount: session.solvedImagesCount,
									}),
								}),
								raw: { coords: pairs },
							},
							subject: {
								challenge: requestHash,
								sessionId: pendingRecord.sessionId,
								dappAccount,
								userAccount,
								solvedType: CaptchaType.image,
								behavioralDataPacked,
								input,
							},
						})
					: undefined;

			if (escalation) {
				const writePromises: Promise<void>[] = [
					this.db.disapproveDappUserCommitment({
						commitmentId,
						reason: ESCALATED_RESULT.reason,
						coords: pairs,
					}),
				];
				if (pendingRecord.sessionId) {
					writePromises.push(
						this.updateSessionRecordWithCache(pendingRecord.sessionId, {
							userSubmitted: true,
							result: ESCALATED_RESULT,
							...(storedClientMetaData && {
								clientMetaData: storedClientMetaData,
							}),
						}),
					);
					pushSimdAttachIfAny(pendingRecord.sessionId, writePromises);
				}
				await Promise.all(writePromises);
				response = {
					captchas: captchaIds.map((id) => ({
						captchaId: id,
						proof: [[]],
					})),
					verified: false,
					escalation,
				};
			} else if (correct) {
				response = {
					captchas: captchaIds.map((id, index) => ({
						captchaId: id,
						proof: tree.proof(at(tree.leaves, index).hash),
					})),
					verified: true,
				};
				// Write commitment approval and session update in parallel
				const writePromises: Promise<void>[] = [
					this.db.approveDappUserCommitment(commitmentId, pairs),
				];
				if (pendingRecord.sessionId) {
					writePromises.push(
						this.updateSessionRecordWithCache(pendingRecord.sessionId, {
							userSubmitted: true,
							result: { status: CaptchaStatus.approved },
							...(storedClientMetaData && {
								clientMetaData: storedClientMetaData,
							}),
						}),
					);
					pushSimdAttachIfAny(pendingRecord.sessionId, writePromises);
				}
				await Promise.all(writePromises);
			} else {
				// Write commitment disapproval and session update in parallel
				const writePromises: Promise<void>[] = [
					this.db.disapproveDappUserCommitment({
						commitmentId,
						reason: ResultReason.CAPTCHA_INVALID_SOLUTION,
						coords: pairs,
					}),
				];
				if (pendingRecord.sessionId) {
					writePromises.push(
						this.updateSessionRecordWithCache(pendingRecord.sessionId, {
							userSubmitted: true,
							result: {
								status: CaptchaStatus.disapproved,
								reason: ResultReason.CAPTCHA_INVALID_SOLUTION,
							},
							...(storedClientMetaData && {
								clientMetaData: storedClientMetaData,
							}),
						}),
					);
					pushSimdAttachIfAny(pendingRecord.sessionId, writePromises);
				}
				await Promise.all(writePromises);
				response = {
					captchas: captchaIds.map((id) => ({
						captchaId: id,
						proof: [[]],
					})),
					verified: false,
				};
			}
		} else {
			this.logger.info(() => ({
				msg: "Request hash not found",
			}));
		}
		return response;
	}

	/**
	 * Validate length of received captchas array matches length of captchas found in database
	 * Validate that the graded captchas share one dataset, and the ungraded ones another (or the same)
	 */
	async validateReceivedCaptchasAgainstStoredCaptchas(
		captchas: CaptchaSolution[],
	): Promise<{
		storedCaptchas: Captcha[];
		receivedCaptchas: CaptchaSolution[];
		captchaIds: string[];
	}> {
		const receivedCaptchas = parseAndSortCaptchaSolutions(captchas);
		const captchaIds = receivedCaptchas.map((captcha) => captcha.captchaId);
		const storedCaptchas = await this.db.getCaptchaById(captchaIds);
		if (!storedCaptchas || receivedCaptchas.length !== storedCaptchas.length) {
			throw new ProsopoError({
				code: "INVALID_DATA",
				errorSite: "PROV-66",
				message: "Invalid captcha id",
				context: {
					failedFuncName:
						this.validateReceivedCaptchasAgainstStoredCaptchas.name,
					captchas,
				},
			});
		}
		const gradedCaptchas = storedCaptchas.filter(isGraded);
		const ungradedCaptchas = storedCaptchas.filter(
			(captcha) => !isGraded(captcha),
		);
		if (
			gradedCaptchas.length === 0 ||
			!sharesOneDataset(gradedCaptchas) ||
			!sharesOneDataset(ungradedCaptchas)
		) {
			throw new ProsopoError({
				code: "INVALID_DATA",
				errorSite: "PROV-67",
				message: "Dataset ids do not match",
				context: {
					failedFuncName:
						this.validateReceivedCaptchasAgainstStoredCaptchas.name,
					captchas,
				},
			});
		}
		return { storedCaptchas, receivedCaptchas, captchaIds };
	}

	/**
	 * Validate that a Dapp User is responding to their own pending captcha request
	 * @param {string} requestHash
	 * @param {PendingImageCaptchaRequest} pendingRecord
	 * @param {string} userAccount
	 * @param {string[]} captchaIds
	 */
	async validateDappUserSolutionRequestIsPending(
		requestHash: string,
		pendingRecord: PendingImageCaptchaRequest | undefined,
		userAccount: string,
		captchaIds: string[],
	): Promise<boolean> {
		const currentTime = new Date();
		// only proceed if there is a pending record
		if (!pendingRecord) {
			this.logger.info(() => ({
				msg: "No pending record found",
			}));
			return false;
		}

		if (pendingRecord.deadlineTimestamp < currentTime) {
			// deadline for responding to the captcha has expired
			this.logger.info(() => ({
				msg: "Deadline for responding to captcha has expired",
			}));
			return false;
		}
		if (pendingRecord) {
			const pendingHashComputed = computePendingRequestHash(
				captchaIds,
				userAccount,
				pendingRecord.salt,
			);
			return requestHash === pendingHashComputed;
		}
		return false;
	}

	async verifyImageCaptchaSolution({
		user,
		dappAccount: dapp,
		commitmentId,
		env,
		maxVerifiedTime,
		settings: {
			captchaTimeouts,
			disallowWebView,
			spamEmailDomainCheckEnabled: spamEmailDomainCheckingEnabled = false,
			spamFilter,
			trafficFilter,
			storeMetadata = false,
			detectionRuleActions,
		},
		ip,
		email,
		clientSessionId,
		userAccessRulesStorage,
	}: VerifyImageCaptchaSolutionArgs): Promise<ImageVerificationResponse> {
		// Bind the commitmentId/dapp context once so every log line in this
		// method carries it without repeating the fields in each `data` block.
		const logger = this.logger.with({ commitmentId, dapp });

		// An image token has carried its `commitmentId` since the Procaptcha
		// token was introduced (#1263, 2024-06-06) — `Manager.ts` sets it
		// unconditionally on every `onHuman` for this captcha type. It is
		// `optional()` on the schema only because PoW shares the token shape and
		// identifies its work by `challenge` instead.
		//
		// The fallback that used to stand here searched the account's entire
		// history for any approved commitment. It predates the token and could
		// only ever return the wrong record: for a returning user whose current
		// solve was not yet approved it produced an approved commitment from an
		// earlier visit, which carries no `clientSessionId`, so the correlation
		// below compared the live session id against `undefined` and reported a
		// replay that never happened. Seen in production at scale on the image
		// path while PoW, which resolves its exact challenge record, saw
		// effectively none of it.
		//
		// Verifying a token against a commitment it does not name is not a
		// weaker answer, it is an answer to a different question. Without an id
		// there is nothing to verify.
		if (!commitmentId) {
			logger.debug(() => ({
				msg: "Not verified - token carried no commitmentId",
			}));
			return {
				status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
				verified: false,
			};
		}

		const solution = await this.db.getDappUserCommitmentById(commitmentId);

		// No solution exists
		if (!solution) {
			logger.debug(() => ({
				msg: "Not verified - no solution found",
			}));
			return {
				status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
				verified: false,
			};
		}

		const belongsToCaller =
			solution.dappAccount === dapp && solution.userAccount === user;
		const notVerifiedForCaller: ImageVerificationResponse = {
			status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
			verified: false,
		};
		// Another site or user gets the same answer whether or not the token has
		// been used, so it cannot learn anything about the token's state.
		const alreadyVerified: ImageVerificationResponse = belongsToCaller
			? {
					status: "API.USER_ALREADY_VERIFIED",
					verified: false,
					...(solution.sessionId && { sessionId: solution.sessionId }),
				}
			: notVerifiedForCaller;

		// -- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING ---- WARNING --
		// Do not move this code down or put any other code before it. We want to drop out as early as possible if the
		// solution has already been checked by the server. Moving this code around could result in solutions being
		// re-usable.
		if (solution.serverChecked) {
			return alreadyVerified;
		}

		// The claim is conditional on the commitment not being checked yet, so
		// of several concurrent verifies of one token only one gets past here.
		const claimed = await this.db.markDappUserCommitmentsChecked([solution.id]);
		if (claimed === 0) {
			return alreadyVerified;
		}
		// -- END WARNING --

		// Any verify consumes the commitment, so a token cannot be tried against
		// other sites or users after its first presentation.
		if (!belongsToCaller) {
			logger.debug(() => ({
				msg: "Not verified - commitment belongs to another site or user",
				data: {
					commitmentDapp: solution.dappAccount,
					commitmentUser: solution.userAccount,
					user,
				},
			}));
			return notVerifiedForCaller;
		}

		// A solution exists but is disapproved
		if (solution.result.status === CaptchaStatus.disapproved) {
			return {
				status: solution.result.reason || "API.USER_NOT_VERIFIED",
				verified: false,
				...(solution.sessionId && { sessionId: solution.sessionId }),
			};
		}

		// The site server's own window, default 1 minute, capped by the site's
		// image `verifiedTimeout`.
		maxVerifiedTime = Math.min(
			maxVerifiedTime || 60 * 1000,
			captchaTimeouts?.image?.verifiedTimeout ?? Number.POSITIVE_INFINITY,
		);

		const currentTime = Date.now();
		const submittedAt = solution.submittedAtTimestamp;
		const timeSinceCompletion =
			submittedAt instanceof Date
				? currentTime - submittedAt.getTime()
				: Number.POSITIVE_INFINITY;

		// A solution exists but has timed out
		if (timeSinceCompletion > maxVerifiedTime) {
			logger.debug(() => ({
				msg: "Not verified - timed out",
			}));
			return {
				status: "API.USER_NOT_VERIFIED_TIME_EXPIRED",
				verified: false,
				...(solution.sessionId && { sessionId: solution.sessionId }),
			};
		}

		// Accumulate commitment updates in memory to batch writes.
		// Instead of writing after each check, we collect all updates and
		// perform a single batch write at the end.
		const commitmentUpdates: Partial<UserCommitment> = {};
		let failStatus: ResultReason | undefined;
		// Set only by the access-policy branch below, and stamped onto the
		// session at the end so the audit page can name the rule behind an
		// ACCESS_POLICY_BLOCK.
		let matchedRule: Session["matchedRule"];

		// The site rendered the widget with a session id, so the solve has to
		// carry the same one — otherwise the token was earned in a different
		// session (or outside the widget entirely) and is being replayed here.
		// Cheap and purely local, so it runs before any I/O-bound check.
		if (
			isClientSessionMismatch(
				clientSessionId,
				solution.clientMetaData?.clientSessionId,
			)
		) {
			logger.info(() => ({
				msg: "Client session mismatch in server image verification",
				data: {
					hasRecordedClientSessionId: Boolean(
						solution.clientMetaData?.clientSessionId,
					),
				},
			}));
			commitmentUpdates.result = {
				status: CaptchaStatus.disapproved,
				reason: ResultReason.CLIENT_SESSION_MISMATCH,
			};
			failStatus = ResultReason.CLIENT_SESSION_MISMATCH;
		}

		// Read before the hard-block check, which needs its head hash.
		const sessionRecord = solution.sessionId
			? await this.getSessionRecordWithOriginFallback(solution.sessionId)
			: undefined;

		// Check user access policies for hard blocks
		if (!failStatus && userAccessRulesStorage) {
			try {
				const blockPolicy = await this.checkForHardBlock({
					userAccessRulesStorage,
					challengeRecord: solution,
					userAccount: solution.userAccount,
					headers: solution.headers,
					headHash: sessionRecord?.decryptedHeadHash,
					coords: solution.coords,
					countryCode: solution.ipInfo?.isValid
						? solution.ipInfo.countryCode
						: undefined,
					asn: solution.ipInfo?.isValid ? solution.ipInfo.asnNumber : undefined,
				});

				if (blockPolicy) {
					logger.info(() => ({
						msg: "User blocked by access policy in server image verification",
						data: {
							userAccount: solution.userAccount,
							dappAccount: solution.dappAccount,
							policy: blockPolicy,
						},
					}));
					commitmentUpdates.result = {
						status: CaptchaStatus.disapproved,
						reason: ResultReason.ACCESS_POLICY_BLOCK,
					};
					failStatus = ResultReason.ACCESS_POLICY_BLOCK;
					matchedRule = describeMatchedRule(blockPolicy);
				}
			} catch (error) {
				logger.warn(() => ({
					msg: "Failed to check user access policies in server image verification",
					error,
				}));
			}
		}

		// Check email domain against spam list if email is provided
		if (!failStatus && email && spamEmailDomainCheckingEnabled) {
			try {
				const isSpam = await this.checkSpamEmail(email);
				if (isSpam) {
					const emailDomain = email.split("@")[1] || "unknown";
					logger.info(() => ({
						msg: "Spam email domain detected in server image verification",
						data: { emailDomain },
					}));
					commitmentUpdates.result = {
						status: CaptchaStatus.disapproved,
						reason: ResultReason.SPAM_EMAIL_DOMAIN,
					};
					failStatus = ResultReason.SPAM_EMAIL_DOMAIN;
				}
			} catch (error) {
				logger.warn(() => ({
					msg: "Failed to check spam email domain in server image verification",
					error,
				}));
			}
		}

		// Spam filter: configurable per-site email pattern rules
		if (
			!failStatus &&
			spamFilter?.enabled &&
			spamFilter.emailRules?.enabled &&
			email
		) {
			const result = evaluateEmailSpamRules(
				email,
				spamFilter.emailRules,
				logger,
			);
			if (result.isSpam) {
				logger.info(() => ({
					msg: "Spam filter rejected email in image verification",
					data: { reason: result.reason },
				}));
				commitmentUpdates.result = {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.SPAM_EMAIL_RULE,
				};
				failStatus = ResultReason.SPAM_EMAIL_RULE;
			}
		}

		// Per-email submission-count check. Runs before we persist
		// `metadata.emailNormalised` for the current commitment so the
		// count reflects PRIOR verified submissions only. Silently no-op
		// when `storeMetadata` is off — nothing gets written under that
		// mode, so no historical rows would exist to count against.
		const maxEmailSubmissionCount =
			spamFilter?.enabled && spamFilter.emailRules?.enabled
				? spamFilter.emailRules.maxEmailSubmissionCount
				: undefined;
		let emailNormalised: string | undefined;
		if (
			!failStatus &&
			maxEmailSubmissionCount !== undefined &&
			email &&
			storeMetadata
		) {
			emailNormalised = normaliseEmailForMatching(email);
			if (emailNormalised) {
				try {
					const priorCount = await this.db.countCommitmentsByNormalisedEmail(
						dapp,
						emailNormalised,
					);
					if (priorCount >= maxEmailSubmissionCount) {
						logger.info(() => ({
							msg: "Email submission count exceeded in image verification",
							data: { priorCount, maxEmailSubmissionCount },
						}));
						commitmentUpdates.result = {
							status: CaptchaStatus.disapproved,
							reason: ResultReason.SPAM_EMAIL_COUNT_EXCEEDED,
						};
						failStatus = ResultReason.SPAM_EMAIL_COUNT_EXCEEDED;
					}
				} catch (error) {
					logger.warn(() => ({
						msg: "Failed to check email submission count in image verification",
						error,
					}));
				}
			}
		}

		const enrichedDnsEvent = await enrichDnsEvent(
			sessionRecord?.dnsEvent,
			env.ipInfoService,
			ip ?? solution.ipInfo?.ip,
		);

		if (!failStatus) {
			const check = await this.resolveTrafficFilterCheck({
				recordIpInfo: solution.ipInfo,
				trafficFilter,
				currentIpInfo: ip ? await env.ipInfoService.lookup(ip) : undefined,
				enrichedDnsEvent,
			});
			if (check.isBlocked) {
				logger.info(() => ({
					msg: "Traffic filter rejected request",
					data: {
						ip,
						reason: check.reason,
						dnsPeerIp: enrichedDnsEvent?.peerIp,
						dnsResolverIp: enrichedDnsEvent?.resolverIp,
						dnsPeerAsn: getIpInfoAsn(enrichedDnsEvent?.peerIpInfo),
						dnsResolverAsn: getIpInfoAsn(enrichedDnsEvent?.resolverIpInfo),
						dnsPathValid: enrichedDnsEvent?.pathValid,
					},
				}));
				commitmentUpdates.result = {
					status: CaptchaStatus.disapproved,
					reason: check.reason,
				};
				failStatus = check.reason;
			}
		}

		// Persist dapp-server-provided metadata when the site opts in.
		// Gated purely by `storeMetadata` — independent of the spam-email
		// checks above, which inspect the email but never write it.
		// `emailNormalised` is written alongside `email` so the per-email
		// submission-count check has an indexed field to query against
		// (see `countCommitmentsByNormalisedEmail`); its shape is a
		// subset of the raw value (dots collapsed for gmail, `+tag`
		// stripped) so it never leaks anything the raw field doesn't.
		if (storeMetadata && email) {
			commitmentUpdates.metadata = {
				email,
				emailNormalised: emailNormalised ?? normaliseEmailForMatching(email),
			};
		}

		// IP validation: accumulate providedIp update
		if (ip) {
			const solutionIpAddress = getIpAddressFromComposite(solution.ipAddress);
			// Get client settings for IP validation rules
			const clientRecord = await this.db.getClientRecord(dapp);

			const ipValidationRules = clientRecord?.settings?.ipValidationRules;

			// Accumulate providedIp instead of writing immediately
			commitmentUpdates.providedIp = getCompositeIpAddress(ip);

			if (!failStatus && ipValidationRules?.enabled === true) {
				const ipValidation = await deepValidateIpAddress({
					ip,
					challengeIpAddress: solutionIpAddress,
					logger,
					ipInfoService: env.ipInfoService,
					ipValidationRules,
					dnsPeerIp: enrichedDnsEvent?.peerIp,
				});

				if (!ipValidation.isValid) {
					logger.error(() => ({
						msg: "IP validation failed for image captcha",
						data: {
							ip,
							solutionIp: solutionIpAddress.address,
							error: ipValidation.errorMessage,
							distanceKm: ipValidation.distanceKm,
						},
					}));
					failStatus = ResultReason.FAILED_IP_VALIDATION;
				}
			}
		}

		let isApproved =
			!failStatus && solution.result.status === CaptchaStatus.approved;
		let failureStatus = failStatus || ResultReason.USER_NOT_VERIFIED;

		// Solved-counter writes: fire-and-forget, only on successful image
		// captcha verification (before any decision-machine veto runs). The
		// user did the visual work so we record it.
		if (
			!failStatus &&
			solution.result.status === CaptchaStatus.approved &&
			this.usageCounters
		) {
			const ipValue = ip ?? "";
			this.usageCounters.incrManyAsync(
				solution.dappAccount,
				buildAllWindowIncrements({
					kind: "solved",
					captchaType: CaptchaType.image,
					ip: ipValue,
					userAccount: solution.userAccount,
					peerIp: enrichedDnsEvent?.peerIp,
				}),
			);
		}

		let score: number | undefined;
		if (sessionRecord) {
			const dnsAsymmetry = computeDnsAsymmetry(
				enrichedDnsEvent,
				solution.ipInfo,
				trafficFilter,
			);
			if (dnsAsymmetry > 0) {
				sessionRecord.scoreComponents = {
					...sessionRecord.scoreComponents,
					dnsAsymmetry,
				};
			}
			score = computeFrictionlessScore(sessionRecord?.scoreComponents);
			logger.info(() => ({
				data: {
					scoreComponents: sessionRecord?.scoreComponents,
					score: score,
					dnsPeerAsn: getIpInfoAsn(enrichedDnsEvent?.peerIpInfo),
					dnsResolverAsn: getIpInfoAsn(enrichedDnsEvent?.resolverIpInfo),
				},
			}));

			if (
				!failStatus &&
				disallowWebView === true &&
				(sessionRecord.webView === true ||
					(sessionRecord.scoreComponents.webView || 0) > 0)
			) {
				logger.info(() => ({
					msg: "Disallowing webview access - user not verified",
				}));
				commitmentUpdates.result = {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.DISALLOWED_WEBVIEW,
				};
				failStatus = ResultReason.DISALLOWED_WEBVIEW;
				isApproved = false;
				failureStatus = ResultReason.DISALLOWED_WEBVIEW;
			}
		}

		let shadowRules: string[] | undefined;
		// Decision machine evaluation (only if still approved)
		if (isApproved) {
			const decisionInput: DecisionMachineInput = {
				userAccount: solution.userAccount,
				dappAccount: solution.dappAccount,
				captchaResult: "passed",
				headers: solution.headers,
				captchaType: CaptchaType.image,
				behavioralDataPacked: storedBehaviour(solution, sessionRecord),
				...(solution.input && { input: solution.input }),
				deviceCapability: solution.deviceCapability,
				countryCode: solution.ipInfo?.isValid
					? solution.ipInfo.countryCode
					: undefined,
				ipInfo: solution.ipInfo,
				dnsEvent: enrichedDnsEvent,
				score,
				threshold: sessionRecord?.threshold,
				scoreComponents: sessionRecord?.scoreComponents,
				decryptedHeadHash: sessionRecord?.decryptedHeadHash,
				userSitekeyIpHash: sessionRecord?.userSitekeyIpHash,
				simdReadings: sessionRecord?.simdReadings,
				// Everything the detector reported for this session.
				d: sessionRecord?.d,
				frictionlessReason: sessionRecord?.reason,
				ruleType: sessionRecord?.ruleType,
				webView: sessionRecord?.webView,
				iFrame: sessionRecord?.iFrame,
				currentUrl: sessionRecord?.currentUrl,
				iframeUrl: sessionRecord?.iframeUrl,
				coords: solution.coords,
				// tcp-probe fields — see powTasks.ts for the reasoning.
				...rawTlsSignalsFromRecord(sessionRecord),
				webrtc: sessionRecord?.webrtc,
				webBotAuthAgent: sessionRecord?.webBotAuthAgent,
				matchedRule: sessionRecord?.matchedRule,
				// Which egress categories this site blocks. Gates the
				// egress-sensitive TCP-stack deny rules — a VPN
				// concentrator legitimately terminates the handshake, so
				// on a site that accepts VPN users the observed stack
				// says nothing about the client.
				trafficPolicies: deriveTrafficPolicies(trafficFilter),
				detectionRuleActions,
			};

			try {
				const decision = await this.decisionMachineRunner.decide(
					decisionInput,
					logger,
				);
				shadowRules = mergeShadowRules(
					sessionRecord?.shadowRules,
					decision.shadowRules,
				);
				if (decision.decision === DecisionMachineDecision.Deny) {
					// Decision machines are operator-authored JS — their `reason`
					// is just `string | undefined`. Cast to `ResultReason` at the
					// boundary so the strict types on `CaptchaResult` hold.
					const dmReason = (decision.reason ||
						ResultReason.CAPTCHA_DECISION_MACHINE_DENIED) as ResultReason;
					logger.info(() => ({
						msg: "Decision machine denied user verification",
						data: {
							reason: decision.reason,
						},
					}));
					commitmentUpdates.result = {
						status: CaptchaStatus.disapproved,
						reason: dmReason,
					};
					isApproved = false;
					failureStatus = dmReason;
				}
			} catch (error) {
				logger.error(() => ({
					msg: "Failed to process decision machine",
					err: error,
				}));
			}
		}

		// Batch writes: separate non-streaming updates from streaming result writes.
		// - providedIp / metadata use updateDappUserCommitment (no central streaming)
		// - approve/disapprove use dedicated methods that trigger centralStreamer
		const writePromises: Promise<void>[] = [];

		// Write non-streaming metadata fields if accumulated.
		const sideUpdates: Partial<UserCommitment> = {};
		if (commitmentUpdates.providedIp) {
			sideUpdates.providedIp = commitmentUpdates.providedIp;
		}
		if (commitmentUpdates.metadata) {
			sideUpdates.metadata = commitmentUpdates.metadata;
		}
		if (Object.keys(sideUpdates).length > 0) {
			writePromises.push(
				this.db.updateDappUserCommitment(solution.id, sideUpdates),
			);
		}

		// Write result via the streaming-aware methods
		if (commitmentId) {
			if (isApproved) {
				writePromises.push(this.db.approveDappUserCommitment(commitmentId));
			} else if (commitmentUpdates.result) {
				writePromises.push(
					this.db.disapproveDappUserCommitment({
						commitmentId,
						reason: commitmentUpdates.result.reason,
					}),
				);
			}
		}

		// Update session with final server verification result (different collection)
		const finalResult = isApproved
			? { status: CaptchaStatus.approved as const }
			: commitmentUpdates.result || {
					status: CaptchaStatus.disapproved as const,
					reason: failureStatus,
				};

		if (solution.sessionId) {
			writePromises.push(
				this.updateSessionRecordWithCache(
					solution.sessionId,
					{
						serverChecked: true,
						result: finalResult,
						// Server-verify Disapprovals (traffic filter, IP validation,
						// spam rules, decision-machine veto, etc.) are blocks —
						// mark the session so the Overview chart and other
						// aggregations pick them up without inspecting
						// result.reason. User solution failures
						// (CAPTCHA_INVALID_SOLUTION) are excluded — see
						// `isBlockingCaptchaResult`.
						...(isBlockingCaptchaResult(CaptchaType.image, finalResult) && {
							blocked: true,
						}),
						...(matchedRule && { matchedRule }),
						...(shadowRules && { shadowRules }),
					},
					true,
				),
			);
		}

		if (writePromises.length > 0) {
			await Promise.all(writePromises);
		}

		const hostname = isApproved
			? solvedOnHostname(sessionRecord?.currentUrl, solution.headers)
			: undefined;
		return {
			status: isApproved ? ResultReason.USER_VERIFIED : failureStatus,
			verified: isApproved,
			commitmentId: solution.id.toString(),
			...(Number.isFinite(score) && { score }),
			...(solution.sessionId && { sessionId: solution.sessionId }),
			...(hostname && { hostname }),
		};
	}

	checkLangRules(acceptLanguage: string): number {
		return checkLangRules(this.config, acceptLanguage);
	}

	override getVerificationResponse({
		commitmentId,
		...args
	}: VerificationResponseArgs & {
		commitmentId?: Hash;
	}): ImageVerificationResponse {
		return {
			...super.getVerificationResponse(args),
			...(commitmentId && {
				[ApiParams.commitmentId]: commitmentId,
			}),
		};
	}
}
