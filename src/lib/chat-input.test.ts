import { describe, expect, it } from "vitest";
import { parseChatInput } from "./chat-input";

describe("successive patient questions", () => {
  it("keeps both patient messages and the assistant step metadata", () => {
    const messages = parseChatInput({ messages: [
      { id: "u1", role: "user", parts: [{ type: "text", text: "Quels soins ?" }] },
      { id: "a1", role: "assistant", parts: [{ type: "step-start" }, { type: "reasoning", text: "", providerMetadata: { openai: { itemId: "rs_test", reasoningEncryptedContent: "opaque" } } }, { type: "text", text: "Soins des pieds." }] },
      { id: "u2", role: "user", parts: [{ type: "text", text: "Et les tarifs ?" }] },
    ] });
    expect(messages).toHaveLength(3);
    expect(messages[2]?.parts[0]).toEqual({ type: "text", text: "Et les tarifs ?" });
    expect(messages[1]?.parts[0]?.type).toBe("step-start");
  });
  it("rejects a patient text without content", () => {
    expect(() => parseChatInput({ messages: [{ id: "u", role: "user", parts: [{ type: "text" }] }] })).toThrow();
  });
});