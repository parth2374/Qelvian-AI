import type { FunctionReturnType } from "convex/server";

import type { api } from "@/convex/_generated/api";

export type HeaderSummary = NonNullable<
  FunctionReturnType<typeof api.header.getSummary>
>;