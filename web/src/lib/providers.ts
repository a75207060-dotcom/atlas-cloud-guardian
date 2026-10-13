// Provider abstraction. The frontend never talks to provider APIs directly;
// all execution goes through these adapters. If a provider credential is not
// configured, models are reported unavailable — no fake output is ever returned.

export type ProviderMessage = { role: "system" | "user" | "assistant"; content: string };

export type ProviderUsage = { inputTokens: number; outputTokens: number };

export type ChatEvent =
  | { type: "delta"; text: string }
  | { type: "usage"; usage: ProviderUsage }
  | { type: "provider_error"; code: string; message: string };

export interface ChatAdapter {
  /** Stream a chat completion. Yields deltas and terminates with usage (if the provider reports it). */
  streamChat(params: {
    model: string;
    messages: ProviderMessage[];
    reasoning?: string;
    signal?: AbortSignal;
  }): AsyncGenerator<ChatEvent>;
}

export type ProviderConfig = { baseUrl?: string; apiKey: string };

/** Env-based provider credentials. Server-side only — never sent to the browser. */
export function getProviderConfig(providerSlug: string): ProviderConfig | null {
  const key = (name: string) => process.env[name];
  switch (providerSlug) {
    case "openai":
      return key("OPENAI_API_KEY")
        ? { apiKey: key("OPENAI_API_KEY")!, baseUrl: key("OPENAI_BASE_URL") ?? "https://api.openai.com/v1" }
        : null;
    case "xai":
      return key("XAI_API_KEY")
        ? { apiKey: key("XAI_API_KEY")!, baseUrl: key("XAI_BASE_URL") ?? "https://api.x.ai/v1" }
        : null;
    case "deepseek":
      return key("DEEPSEEK_API_KEY")
        ? { apiKey: key("DEEPSEEK_API_KEY")!, baseUrl: key("DEEPSEEK_BASE_URL") ?? "https://api.deepseek.com/v1" }
        : null;
    case "anthropic":
      return key("ANTHROPIC_API_KEY")
        ? { apiKey: key("ANTHROPIC_API_KEY")!, baseUrl: key("ANTHROPIC_BASE_URL") ?? "https://api.anthropic.com/v1" }
        : null;
    case "custom":
      return key("OPENAI_COMPAT_API_KEY") && key("OPENAI_COMPAT_BASE_URL")
        ? { apiKey: key("OPENAI_COMPAT_API_KEY")!, baseUrl: key("OPENAI_COMPAT_BASE_URL")! }
        : null;
    default:
      // open-weight / local / google / meta providers: no cloud adapter in this build
      return null;
  }
}

/** OpenAI-compatible chat-completions adapter (works for OpenAI, xAI, DeepSeek, vLLM, Ollama-openai, LocalAI). */
export function openAICompatibleAdapter(config: ProviderConfig): ChatAdapter {
  return {
    async *streamChat(params) {
      const body: Record<string, unknown> = {
        model: params.model,
        messages: params.messages,
        stream: true,
        stream_options: { include_usage: true },
      };
      if (params.reasoning) body.reasoning_effort = params.reasoning;

      let response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: params.signal,
      });

      // Some providers reject reasoning_effort; retry honestly without it.
      if (!response.ok && params.reasoning && response.status === 400) {
        delete body.reasoning_effort;
        response = await fetch(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify(body),
          signal: params.signal,
        });
      }

      if (!response.ok || !response.body) {
        const text = await response.text().catch(() => "");
        yield {
          type: "provider_error",
          code: "PROVIDER_ERROR",
          message: `Provider returned ${response.status}. ${text.slice(0, 300)}`,
        };
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            const delta = json.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta) yield { type: "delta", text: delta };
            if (json.usage) {
              yield {
                type: "usage",
                usage: {
                  inputTokens: json.usage.prompt_tokens ?? 0,
                  outputTokens: json.usage.completion_tokens ?? 0,
                },
              };
            }
          } catch {
            // ignore malformed keepalive fragments
          }
        }
      }
    },
  };
}

/** Anthropic messages adapter (streaming SSE). */
export function anthropicAdapter(config: ProviderConfig): ChatAdapter {
  return {
    async *streamChat(params) {
      const system = params.messages
        .filter((m) => m.role === "system")
        .map((m) => m.content)
        .join("\n\n");
      const messages = params.messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: m.role, content: m.content }));
      const body: Record<string, unknown> = {
        model: params.model,
        system: system || undefined,
        messages,
        max_tokens: 4096,
        stream: true,
      };
      const response = await fetch(`${config.baseUrl}/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
        signal: params.signal,
      });
      if (!response.ok || !response.body) {
        const text = await response.text().catch(() => "");
        yield {
          type: "provider_error",
          code: "PROVIDER_ERROR",
          message: `Provider returned ${response.status}. ${text.slice(0, 300)}`,
        };
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          try {
            const json = JSON.parse(trimmed.slice(5).trim());
            if (json.type === "content_block_delta" && json.delta?.text) {
              yield { type: "delta", text: json.delta.text };
            }
            if (json.type === "message_start" && json.message?.usage) {
              yield {
                type: "usage",
                usage: {
                  inputTokens: json.message.usage.input_tokens ?? 0,
                  outputTokens: 0,
                },
              };
            }
            if (json.type === "message_delta" && json.usage) {
              yield {
                type: "usage",
                usage: {
                  inputTokens: 0,
                  outputTokens: json.usage.output_tokens ?? 0,
                },
              };
            }
          } catch {
            // ignore malformed fragments
          }
        }
      }
    },
  };
}

export function getChatAdapter(providerSlug: string): ChatAdapter | null {
  const config = getProviderConfig(providerSlug);
  if (!config) return null;
  if (providerSlug === "anthropic") return anthropicAdapter(config);
  return openAICompatibleAdapter(config);
}
