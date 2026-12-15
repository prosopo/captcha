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

import { handleErrors } from "@prosopo/api-express-router";
import { ProsopoError } from "@prosopo/common";
import {
	type HardcodedProvider,
	getProviderHostname,
	pickWeightedProvider,
} from "@prosopo/load-balancer";
import type { DataResidency } from "@prosopo/types";
import { validateAddress } from "@prosopo/util-crypto";
import type { NextFunction, Request, Response } from "express";
import { getMaintenanceMode } from "./admin/apiToggleMaintenanceModeEndpoint.js";
import type { ClientRecordLookup } from "./redactUrlParametersMiddleware.js";

/**
 * The region this node is in, from `PROSOPO_PROVIDER_REGION`. A node without
 * one is in no region, so it serves no site that requires one.
 */
export const readProviderRegion = (
	envVars: NodeJS.ProcessEnv = process.env,
): string | undefined => {
	const region = envVars.PROSOPO_PROVIDER_REGION?.trim();
	return region ? region : undefined;
};

export const servesRegion = (
	required: DataResidency | undefined,
	nodeRegion: string | undefined,
): boolean => required === undefined || required === nodeRegion;

/**
 * The region a site key must be served from, or undefined when it may be
 * served anywhere. Anything that cannot be a registered site key, or whose
 * record cannot be read, is treated as unrestricted here; the domain check
 * that follows refuses those on its own.
 */
export const requiredRegionFor = async (
	siteKey: string,
	getClientRecord: ClientRecordLookup,
): Promise<DataResidency | undefined> => {
	try {
		validateAddress(siteKey, false, 42);
		const record = await getClientRecord(siteKey);
		return record?.settings?.dataResidency;
	} catch {
		return undefined;
	}
};

export const pickHostInRegion = (
	providers: HardcodedProvider[],
	region: DataResidency,
	random: () => number = Math.random,
): string | undefined => {
	const chosen = pickWeightedProvider(
		providers.filter((provider) => provider.region === region),
		random,
	);
	return chosen ? getProviderHostname(chosen) : undefined;
};

/**
 * Refuses a client request for a site this node may not serve, before
 * anything about the request is processed or stored.
 */
export const dataResidencyMiddleware = (
	getClientRecord: ClientRecordLookup,
	nodeRegion: string | undefined,
) => {
	return async (req: Request, res: Response, next: NextFunction) => {
		const siteKey = req.headers["prosopo-site-key"];
		if (getMaintenanceMode() || typeof siteKey !== "string") {
			next();
			return;
		}
		const required = await requiredRegionFor(siteKey, getClientRecord);
		if (servesRegion(required, nodeRegion)) {
			next();
			return;
		}
		handleErrors(
			new ProsopoError({
				code: "FORBIDDEN",
				errorSite: "PROV-104",
				context: { siteKey, region: required },
			}),
			req,
			res,
			next,
		);
	};
};
