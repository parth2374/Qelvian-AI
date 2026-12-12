import { httpRouter } from "convex/server";
import type { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";

const http = httpRouter();

// The Python backend proves who it is with the same INTERNAL_API_KEY it
// already uses for the GitHub endpoints. Set it in Convex with:
//   npx convex env set INTERNAL_API_KEY <the value from your .env>
function isAuthorized(request: Request) {
  const expected = (globalThis as typeof globalThis & {
    process?: { env?: Record<string, string | undefined> };
  }).process?.env?.INTERNAL_API_KEY;
  const provided = request.headers.get("X-Internal-API-Key");

  return Boolean(expected) && provided === expected;
}

http.route({
  path: "/agent-events",
  method: "POST",

  handler: httpAction(async (ctx, request) => {
    if (!isAuthorized(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const body = await request.json();

      const result = await ctx.runMutation(
        internal.usage.recordAgentEvent,
        body
      );

      return Response.json(result);
    } catch (error) {
      console.error("agent-events failed:", error);

      return new Response("Bad request", { status: 400 });
    }
  }),
});

http.route({
  path: "/conflict-events",
  method: "POST",

  handler: httpAction(async (ctx, request) => {
    if (!isAuthorized(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const body = await request.json();
      const result = await ctx.runMutation(internal.pullRequests.recordResolution, body);

      return Response.json(result);
    } catch (error) {
      console.error("conflict-events failed:", error);

      return new Response("Bad request", { status: 400 });
    }
  }),
});

http.route({
  path: "/agent-check",
  method: "POST",

  handler: httpAction(async (ctx, request) => {
    if (!isAuthorized(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const body = await request.json();

      const result = await ctx.runQuery(internal.usage.checkRunAllowed, {
        backendWorkspaceId: String(body.backendWorkspaceId),
      });

      return Response.json(result);
    } catch (error) {
      console.error("agent-check failed:", error);

      return new Response("Bad request", { status: 400 });
    }
  }),
});

http.route({
  path: "/board/dispatch",
  method: "POST",

  handler: httpAction(async (ctx, request) => {
    if (!isAuthorized(request)) {
      return new Response("Unauthorized", { status: 401 });
    }

    try {
      const body = await request.json();
      const taskId = body.taskId as Id<"boardTasks">;

      switch (body.op) {
        case "claim":
          return Response.json(
            await ctx.runMutation(internal.board.dispatchClaim, {
              skipBackendWorkspaceIds: body.skip ?? [],
            })
          );

        case "attach":
          return Response.json(
            await ctx.runMutation(internal.board.dispatchAttach, {
              taskId,
              runId: body.runId,
            })
          );

        case "release":
          await ctx.runMutation(internal.board.dispatchRelease, { taskId });
          return Response.json({ ok: true });

        case "report":
          await ctx.runMutation(internal.board.dispatchReport, {
            taskId,
            runId: body.runId ?? undefined,
            state: body.state,
            message: body.message ?? undefined,
            prUrl: body.prUrl ?? undefined,
            prNumber: body.prNumber ?? undefined,
            branch: body.branch ?? undefined,
          });
          return Response.json({ ok: true });

        case "running":
          return Response.json(
            await ctx.runQuery(internal.board.dispatchRunning, {})
          );

        default:
          return new Response("Unknown op", { status: 400 });
      }
    } catch (error) {
      console.error("board dispatch failed:", error);

      return new Response("Bad request", { status: 400 });
    }
  }),
});

export default http;