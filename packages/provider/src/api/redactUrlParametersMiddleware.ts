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
import type { IUserDataSlim } from "@prosopo/types-database";
import { stripUrlParamValues } from "@prosopo/util";
import type { NextFunction, Request, Response } from "express";
import { getMaintenanceMode } from "./admin/apiToggleMaintenanceModeEndpoint.js";

export type ClientRecordLookup = (
	siteKey: string,
) => Promise<Pick<IUserDataSlim, "settings"> | undefined>;

// Runs ahead of every handler that stores request headers, so the referer is
// rewritten once rather than at each place it is persisted.
export const redactUrlParametersMiddleware = (
	getClientRecord: ClientRecordLookup,
) => {
	return async (req: Request, _res: Response, next: NextFunction) => {
		const referer = req.headers.referer;
		const siteKey = req.headers["prosopo-site-key"];
		if (
			getMaintenanceMode() ||
			typeof referer !== "string" ||
			typeof siteKey !== "string"
		) {
			next();
			return;
		}
		try {
			const record = await getClientRecord(siteKey);
			const names = record?.settings?.redactedUrlParameters;
			if (names?.length) {
				req.headers.referer = stripUrlParamValues(referer, names);
			}
		} catch (err) {
			req.logger.warn(() => ({
				err,
				msg: "Could not load client settings to redact the referer",
			}));
		}
		next();
	};
};
