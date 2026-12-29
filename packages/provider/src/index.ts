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

export * from "./tasks/index.js";
export {
	syncSpamEmailDomains,
	type UpdateSpamEmailDomainsOptions,
	updateSpamEmailDomains,
} from "./tasks/spam/updateSpamEmailDomains.js";
export * from "./util.js";
export * from "./api/block.js";
export * from "./api/captcha.js";
export * from "./api/verify.js";
export * from "./api/ja4Middleware.js";
export * from "./api/handshakeTimingMiddleware.js";
export * from "./api/public.js";
export * from "./api/domainMiddleware.js";
export * from "./api/startProviderApi.js";
// TEMPORARY - remove with the migration itself, one release after rollout.
export * from "./migrations/frictionlessLadder.js";
export * from "./schedulers/captchaScheduler.js";
export * from "./schedulers/getClientList.js";
export * from "./schedulers/updateSpamEmailDomains.js";
export * from "./api/headerCheckMiddleware.js";
export * from "./api/admin/createApiAdminRoutesProvider.js";
export * from "./api/ignoreMiddleware.js";
export * from "./api/robotsMiddleware.js";
export * from "./compositeIpAddress.js";
export * from "./services/ipComparison.js";
export * from "./api/blacklistRequestInspector.js";
export { FrictionlessReason } from "./tasks/frictionless/frictionlessTasks.js";
export {
	DEFAULT_DETECTOR_POOL_DIR,
	filterPoolBundles,
	persistDetectorBundlePool,
} from "./tasks/detection/bundlePool.js";
export {
	ASSIGN_SECRET_BYTES,
	writeAssignSecret,
} from "./tasks/detection/assignSecret.js";
export { decodeOpenPayload } from "./tasks/detection/openPayload.js";
export * from "./decisionMachine.js";
