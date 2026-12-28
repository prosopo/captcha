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

import type { IncomingHttpHeaders } from "node:http";
import { handleErrors } from "@prosopo/api-express-router";
import { type Logger, getLogger } from "@prosopo/logger";
import type { ProviderEnvironment } from "@prosopo/types-env";
import { randomAsHex } from "@prosopo/util-crypto";
import type { NextFunction, Request, Response } from "express";
import { calculateJa4 } from "./ja4.js";

export const DEFAULT_JA4 = "ja4";

export const getJA4 = async (headers: IncomingHttpHeaders, logger?: Logger) => {
	logger = logger || getLogger("info", "provider:ja4");

	// Default JA4+ fingerprint for development
	if (process.env.NODE_ENV === "development") {
		return {
			ja4PlusFingerprint: `${DEFAULT_JA4}${randomAsHex().slice(28, 32)}`,
		};
	}

	try {
		// Node joins repeated headers with ", ", which base64 never contains,
		// so a comma means more than one ClientHello was sent.
		const xTlsClientHello = headers["x-tls-clienthello"] ?? "";
		if (typeof xTlsClientHello !== "string" || xTlsClientHello.includes(",")) {
			return { ja4PlusFingerprint: DEFAULT_JA4 };
		}

		// Decode the base64 ClientHello message
		const clientHelloBuffer = Buffer.from(xTlsClientHello, "base64");

		// Debug: Check first few bytes
		logger.debug(() => ({
			msg: "ClientHello First Bytes:",
			data: { hex: clientHelloBuffer.subarray(0, 5).toString("hex") },
		}));

		// Check first byte after the initial 5
		if (clientHelloBuffer[5] !== 0x01) {
			logger.debug(() => ({
				msg: "Invalid ClientHello message: First byte is not 0x01",
			}));
			return { ja4PlusFingerprint: DEFAULT_JA4 };
		}

		const ja4PlusFingerprint = calculateJa4(clientHelloBuffer);

		return { ja4PlusFingerprint };
	} catch (e) {
		logger.error(() => ({
			msg: "Error generating JA4+ fingerprint:",
			err: e instanceof Error ? e : new Error(String(e)),
		}));
		return { ja4PlusFingerprint: DEFAULT_JA4 };
	}
};

export const ja4Middleware = (env: ProviderEnvironment) => {
	return async (req: Request, res: Response, next: NextFunction) => {
		try {
			req.logger.debug(() => ({ data: { url: req.url } }));
			const ja4 = await getJA4(req.headers, req.logger);

			req.ja4 = ja4.ja4PlusFingerprint || "";
			req.logger = req.logger.with(
				{
					ja4: req.ja4,
				},
				"ja4",
			);
			next();
		} catch (err) {
			return handleErrors(err as Error, req, res, next);
		}
	};
};
