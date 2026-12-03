// Copyright 2017-2025 @polkadot/util-crypto authors & contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * @summary Utilities for working with JWTs
 */

export {
	CLOCK_SKEW_LEEWAY_SECONDS,
	JWT_LIFETIME_EXCEEDED_ERROR,
	jwtVerify,
} from "./jwtVerify.js";
export type { JWT, JWTPayload, JWTVerifyResult } from "../types.js";
