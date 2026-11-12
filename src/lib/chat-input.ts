import { z } from "zod";
import type { UIMessage } from "ai";

// SDK assistant messages include step-start and reasoning metadata, not only text.
const part = z.union([
  z.object({ type: z.literal("text"), text: z.string().max(12000) }).passthrough(),
  z.object({ type: z.literal("reasoning"), text: z.string().max(30000) }).passthrough(),
  z.object({ type: z.literal("step-start") }).passthrough(),
]);
export const chatInputSchema = z.object({
  messages: z.array(z.object({
    id: z.string().min(1).max(200),
    role: z.enum(["user", "assistant"]),
    parts: z.array(part).max(50),
  }).passthrough()).min(1).max(100),
});

export function parseChatInput(value: unknown): UIMessage[] {
  return chatInputSchema.parse(value).messages as UIMessage[];
}