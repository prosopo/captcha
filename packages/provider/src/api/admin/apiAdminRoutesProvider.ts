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

import type { ApiRoutes, ApiRoutesProvider } from "@prosopo/api-route";
import { AdminApiPaths } from "@prosopo/types";
import type { Tasks } from "../../tasks/index.js";
import { ApiClearAllCountersEndpoint } from "./apiClearAllCountersEndpoint.js";
import {
	ApiGetAllDecisionMachineModulesEndpoint,
	ApiRemoveDecisionMachineModuleEndpoint,
	ApiUpdateDecisionMachineModuleEndpoint,
} from "./apiDecisionMachineModuleEndpoints.js";
import { ApiDnsEventEndpoint } from "./apiDnsEventEndpoint.js";
import { ApiGetAllDecisionMachinesEndpoint } from "./apiGetAllDecisionMachinesEndpoint.js";
import { ApiGetDecisionMachineEndpoint } from "./apiGetDecisionMachineEndpoint.js";
import { ApiGetSessionEndpoint } from "./apiGetSessionEndpoint.js";
import { ApiRegisterSiteKeyEndpoint } from "./apiRegisterSiteKeyEndpoint.js";
import { ApiRegisterSiteKeysEndpoint } from "./apiRegisterSiteKeysEndpoint.js";
import { ApiRemoveAllDecisionMachinesEndpoint } from "./apiRemoveAllDecisionMachinesEndpoint.js";
import { ApiRemoveDecisionMachineEndpoint } from "./apiRemoveDecisionMachineEndpoint.js";
import { ApiRemoveSiteKeyEndpoint } from "./apiRemoveSiteKeyEndpoint.js";
import { ApiRemoveSiteKeysEndpoint } from "./apiRemoveSiteKeysEndpoint.js";
import { ApiReplaceDetectorPoolEndpoint } from "./apiReplaceDetectorPoolEndpoint.js";
import { ApiToggleMaintenanceModeEndpoint } from "./apiToggleMaintenanceModeEndpoint.js";
import { ApiUpdateDecisionMachineEndpoint } from "./apiUpdateDecisionMachineEndpoint.js";

class ApiAdminRoutesProvider implements ApiRoutesProvider {
	public constructor(private readonly tasks: Tasks) {}

	public getRoutes(): ApiRoutes {
		return {
			[AdminApiPaths.SiteKeyRegister]: new ApiRegisterSiteKeyEndpoint(
				this.tasks.clientTaskManager,
			),
			[AdminApiPaths.SiteKeysRegister]: new ApiRegisterSiteKeysEndpoint(
				this.tasks.clientTaskManager,
			),
			[AdminApiPaths.UpdateDecisionMachine]:
				new ApiUpdateDecisionMachineEndpoint(this.tasks.clientTaskManager),
			[AdminApiPaths.GetAllDecisionMachines]:
				new ApiGetAllDecisionMachinesEndpoint(this.tasks.clientTaskManager),
			[AdminApiPaths.GetDecisionMachine]: new ApiGetDecisionMachineEndpoint(
				this.tasks.clientTaskManager,
			),
			[AdminApiPaths.RemoveDecisionMachine]:
				new ApiRemoveDecisionMachineEndpoint(this.tasks.clientTaskManager),
			[AdminApiPaths.RemoveAllDecisionMachines]:
				new ApiRemoveAllDecisionMachinesEndpoint(this.tasks.clientTaskManager),
			[AdminApiPaths.UpdateDecisionMachineModule]:
				new ApiUpdateDecisionMachineModuleEndpoint(
					this.tasks.clientTaskManager,
				),
			[AdminApiPaths.GetAllDecisionMachineModules]:
				new ApiGetAllDecisionMachineModulesEndpoint(
					this.tasks.clientTaskManager,
				),
			[AdminApiPaths.RemoveDecisionMachineModule]:
				new ApiRemoveDecisionMachineModuleEndpoint(
					this.tasks.clientTaskManager,
				),
			[AdminApiPaths.ClearAllCounters]: new ApiClearAllCountersEndpoint(
				this.tasks.usageCounters,
			),
			[AdminApiPaths.SiteKeyRemove]: new ApiRemoveSiteKeyEndpoint(
				this.tasks.clientTaskManager,
			),
			[AdminApiPaths.SiteKeysRemove]: new ApiRemoveSiteKeysEndpoint(
				this.tasks.clientTaskManager,
			),
			[AdminApiPaths.ToggleMaintenanceMode]:
				new ApiToggleMaintenanceModeEndpoint(),
			[AdminApiPaths.DnsEvent]: new ApiDnsEventEndpoint(
				this.tasks.db,
				this.tasks.env.ipInfoService,
			),
			[AdminApiPaths.ReplaceDetectorPool]: new ApiReplaceDetectorPoolEndpoint(),
			[AdminApiPaths.GetSession]: new ApiGetSessionEndpoint(this.tasks),
		};
	}
}

export { ApiAdminRoutesProvider };
