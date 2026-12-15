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

import {
	type ApiEndpoint,
	type ApiEndpointResponse,
	ApiEndpointResponseStatus,
} from "@prosopo/api-route";
import { type Logger, getLogger } from "@prosopo/logger";
import {
	GetAllDecisionMachineModulesBody,
	GetAllDecisionMachineModulesResponse,
	RemoveDecisionMachineModuleBody,
	RemoveDecisionMachineModuleResponse,
	UpdateDecisionMachineModuleBody,
	UpdateDecisionMachineModuleResponse,
} from "@prosopo/types";
import type { z } from "zod";
import type { ClientTaskManager } from "../../tasks/client/clientTasks.js";

const respond = async (
	scope: string,
	logger: Logger | undefined,
	work: (logger: Logger) => Promise<object>,
): Promise<ApiEndpointResponse> => {
	const log = logger
		? logger.with({}, `admin:${scope}`)
		: getLogger("info", `provider:admin:${scope}`);
	try {
		return { status: ApiEndpointResponseStatus.SUCCESS, data: await work(log) };
	} catch (error) {
		log.error(() => ({ msg: `Error in ${scope}`, err: error }));
		return {
			status: ApiEndpointResponseStatus.FAIL,
			error: error instanceof Error ? error.message : String(error),
		};
	}
};

type UpdateBody = typeof UpdateDecisionMachineModuleBody;

export class ApiUpdateDecisionMachineModuleEndpoint
	implements ApiEndpoint<UpdateBody>
{
	public constructor(private readonly clientTaskManager: ClientTaskManager) {}

	processRequest(
		args: z.infer<UpdateBody>,
		logger?: Logger,
	): Promise<ApiEndpointResponse> {
		return respond("decision-machine-module:update", logger, async (log) => {
			const result =
				await this.clientTaskManager.updateDecisionMachineModule(args);
			log.info(() => ({ msg: "Decision machine module stored", data: result }));
			return UpdateDecisionMachineModuleResponse.parse(result);
		});
	}

	public getRequestArgsSchema(): UpdateBody {
		return UpdateDecisionMachineModuleBody;
	}
}

type GetAllBody = typeof GetAllDecisionMachineModulesBody;

export class ApiGetAllDecisionMachineModulesEndpoint
	implements ApiEndpoint<GetAllBody>
{
	public constructor(private readonly clientTaskManager: ClientTaskManager) {}

	processRequest(
		_args: z.infer<GetAllBody>,
		logger?: Logger,
	): Promise<ApiEndpointResponse> {
		return respond("decision-machine-module:get-all", logger, async () =>
			GetAllDecisionMachineModulesResponse.parse(
				await this.clientTaskManager.getAllDecisionMachineModules(),
			),
		);
	}

	public getRequestArgsSchema(): GetAllBody {
		return GetAllDecisionMachineModulesBody;
	}
}

type RemoveBody = typeof RemoveDecisionMachineModuleBody;

export class ApiRemoveDecisionMachineModuleEndpoint
	implements ApiEndpoint<RemoveBody>
{
	public constructor(private readonly clientTaskManager: ClientTaskManager) {}

	processRequest(
		args: z.infer<RemoveBody>,
		logger?: Logger,
	): Promise<ApiEndpointResponse> {
		return respond("decision-machine-module:remove", logger, async (log) => {
			const result = await this.clientTaskManager.removeDecisionMachineModule(
				args.name,
			);
			log.info(() => ({
				msg: "Decision machine module removed",
				data: result,
			}));
			return RemoveDecisionMachineModuleResponse.parse(result);
		});
	}

	public getRequestArgsSchema(): RemoveBody {
		return RemoveDecisionMachineModuleBody;
	}
}
