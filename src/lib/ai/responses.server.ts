import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type ModelMessage, type UIMessage } from "ai";

import {
  createLovableAiGatewayRunIdFetch,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
} from "./run-id.server.ts";

export function createResponsesCall(
  request: Request,
  config: { baseURL: string; apiKey: string; model: string },
  messages: ModelMessage[],
  instructions?: string,
  originalMessages?: UIMessage[],
  onFailure?: (status: number, message: string) => Promise<void>,
) {
  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  let upstreamFailure: { status: number; message: string } | undefined;
  const provider = createOpenAI({
    baseURL: `${config.baseURL.replace(/\/+$/, "").replace(/\/v1$/, "")}/v1`,
    apiKey: config.apiKey,
    headers: { "Lovable-API-Key": config.apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: async (input, init) => {
      const response = await runIdFetch.fetch(input, init);
      if (!response.ok) {
        let message = "L’assistant est indisponible pour le moment.";
        try {
          const payload = (await response.clone().json()) as {
            message?: string;
            error?: { message?: string };
          };
          message = payload.message || payload.error?.message || message;
        } catch {
          /* Keep a safe fallback. */
        }
        upstreamFailure = { status: response.status, message };
        await onFailure?.(response.status, message);
      }
      return response;
    },
  });
  const reasoning = config.model !== "openai/chat-latest";
  const result = streamText({
    model: provider.responses(config.model),
    // AI SDK 6 lacks `instructions`: rename this key to `system` there.
    ...(instructions ? { system: instructions } : {}),
    messages,
    maxRetries: 0,
    abortSignal: request.signal,
    providerOptions: {
      openai: {
        store: false,
        ...(reasoning
          ? {
              forceReasoning: true,
              reasoningEffort: "medium",
              reasoningSummary: "auto",
              include: ["reasoning.encrypted_content"],
            }
          : {}),
      },
    },
  });
  return {
    result,
    response: async () => {
      const stream = await withLovableAiGatewayRunIdHeader(
        result.toUIMessageStreamResponse({
          ...(originalMessages ? { originalMessages } : {}),
          sendReasoning: true,
          onFinish: () => {},
          onError: (e) => (e instanceof Error ? e.message : "L’assistant n’a pas pu répondre."),
        }),
        runIdFetch,
      );
      if (upstreamFailure) {
        await stream.body?.cancel();
        return new Response(upstreamFailure.message, {
          status: upstreamFailure.status,
          headers: stream.headers,
        });
      }
      return stream;
    },
  };
}
