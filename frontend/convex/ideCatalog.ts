import { v } from "convex/values";

export const agentWindowValidator = v.object({ x: v.number(), y: v.number(), width: v.number(), height: v.number() });