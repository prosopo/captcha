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

import type { PoWCaptcha, UserCommitment } from "@prosopo/types";
import { type QueryFilter, Schema } from "mongoose";
import type { IDatabase } from "./mongo.js";
import {
	type AudioCaptchaRecord,
	AudioCaptchaRecordSchema,
	type IconOrderCaptchaRecord,
	IconOrderCaptchaRecordSchema,
	type PoWCaptchaRecord,
	PoWCaptchaRecordSchema,
	type PuzzleCaptchaRecord,
	PuzzleCaptchaRecordSchema,
	type SessionRecord,
	SessionRecordSchema,
	type UserCommitmentRecord,
	UserCommitmentRecordSchema,
} from "./provider.js";

// StoredSession is now the same as SessionRecord since we merged the schemas
export type StoredSession = SessionRecord;

export const StoredSessionRecordSchema: typeof SessionRecordSchema =
	SessionRecordSchema.clone();
StoredSessionRecordSchema.removeIndex({ token: 1 });

const ONE_YEAR = 60 * 60 * 24 * 365;

const storedAtTimestamp = { type: Date, required: false, expires: ONE_YEAR };

export const StoredUserCommitmentRecordSchema: Schema = new Schema({
	...UserCommitmentRecordSchema.obj,
});
StoredUserCommitmentRecordSchema.index({ sessionId: 1 });
StoredUserCommitmentRecordSchema.add({ storedAtTimestamp });

export const StoredPoWCaptchaRecordSchema: Schema = new Schema({
	...PoWCaptchaRecordSchema.obj,
});
StoredPoWCaptchaRecordSchema.index({ sessionId: 1 });
StoredPoWCaptchaRecordSchema.add({ storedAtTimestamp });

export const StoredPuzzleCaptchaRecordSchema: Schema = new Schema({
	...PuzzleCaptchaRecordSchema.obj,
});
StoredPuzzleCaptchaRecordSchema.index({ sessionId: 1 });
StoredPuzzleCaptchaRecordSchema.add({ storedAtTimestamp });

export const StoredAudioCaptchaRecordSchema: Schema = new Schema({
	...AudioCaptchaRecordSchema.obj,
});
StoredAudioCaptchaRecordSchema.index({ sessionId: 1 });
StoredAudioCaptchaRecordSchema.add({ storedAtTimestamp });

export const StoredIconOrderCaptchaRecordSchema: Schema = new Schema({
	...IconOrderCaptchaRecordSchema.obj,
});
StoredIconOrderCaptchaRecordSchema.index({ sessionId: 1 });
StoredIconOrderCaptchaRecordSchema.add({ storedAtTimestamp });

export type SaveCaptchasArgs = {
	sessionEvents?: StoredSession[];
	imageCaptchaEvents?: UserCommitmentRecord[];
	powCaptchaEvents?: PoWCaptchaRecord[];
	puzzleCaptchaEvents?: PuzzleCaptchaRecord[];
	iconOrderCaptchaEvents?: IconOrderCaptchaRecord[];
	audioCaptchaEvents?: AudioCaptchaRecord[];
};

export interface ICaptchaDatabase extends IDatabase {
	saveCaptchas(events: SaveCaptchasArgs): Promise<void>;
	getCaptchas(
		filter: QueryFilter<CaptchaProperties>,
		limit: number,
	): Promise<{
		userCommitmentRecords: UserCommitmentRecord[];
		powCaptchaRecords: PoWCaptchaRecord[];
		puzzleCaptchaRecords: PuzzleCaptchaRecord[];
		audioCaptchaRecords: AudioCaptchaRecord[];
		iconOrderCaptchaRecords: IconOrderCaptchaRecord[];
	}>;
}

export interface CaptchaProperties
	extends Partial<UserCommitment & PoWCaptcha> {}
