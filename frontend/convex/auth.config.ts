import type { AuthConfig } from "convex/server";

export default {
  providers: [
    {
      domain: (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env.CLERK_FRONTEND_API_URL!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;