/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agentCatalog from "../agentCatalog.js";
import type * as agents from "../agents.js";
import type * as board from "../board.js";
import type * as boardCatalog from "../boardCatalog.js";
import type * as boardSeed from "../boardSeed.js";
import type * as conflictConfig from "../conflictConfig.js";
import type * as dashboard from "../dashboard.js";
import type * as github from "../github.js";
import type * as header from "../header.js";
import type * as http from "../http.js";
import type * as ide from "../ide.js";
import type * as ideCatalog from "../ideCatalog.js";
import type * as pullRequests from "../pullRequests.js";
import type * as usage from "../usage.js";
import type * as users from "../users.js";
import type * as workspaces from "../workspaces.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agentCatalog: typeof agentCatalog;
  agents: typeof agents;
  board: typeof board;
  boardCatalog: typeof boardCatalog;
  boardSeed: typeof boardSeed;
  conflictConfig: typeof conflictConfig;
  dashboard: typeof dashboard;
  github: typeof github;
  header: typeof header;
  http: typeof http;
  ide: typeof ide;
  ideCatalog: typeof ideCatalog;
  pullRequests: typeof pullRequests;
  usage: typeof usage;
  users: typeof users;
  workspaces: typeof workspaces;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
