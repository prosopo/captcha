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
import { ApiPrefix, PublicApiPaths } from "@prosopo/types";

// Express matches routes case-insensitively against the path alone, so any
// gate that decides whether a request reaches a route must do the same.
export const routingPath = (url: string): string => {
	const queryStart = url.search(/[?#]/);
	const path = queryStart === -1 ? url : url.slice(0, queryStart);
	return path.toLowerCase();
};

const withoutTrailingSlash = (path: string): string =>
	path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;

export const isRoute = (url: string, route: string): boolean =>
	withoutTrailingSlash(routingPath(url)) === route.toLowerCase();

export const isApiRoute = (url: string): boolean => {
	const path = routingPath(url);
	return path === ApiPrefix || path.startsWith(`${ApiPrefix}/`);
};

export const isHealthzRoute = (url: string): boolean =>
	isRoute(url, PublicApiPaths.Healthz);
