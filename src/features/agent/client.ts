import { getAgentConfig } from "./config";
import { getFolioTools, getOpenAITools } from "./tools";
import type {
  GeminiContent,
  GeminiFunctionCall,
  GeminiPart,
  GeminiResponse,
  AgentError,
} from "./types";
import { AgentError as AgentErrorClass } from "./types";
import { SYSTEM_PROMPT } from "./prompt";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Pure parser so retry and blocked-response behaviour can be tested offline. */
export function parseGeminiResponse(data: unknown): GeminiResponse {
  if (!isRecord(data)) {
    throw new AgentErrorClass(
      "invalid_response",
      "Gemini returned an unexpected response.",
    );
  }

  const feedback = data.promptFeedback;
  if (isRecord(feedback) && typeof feedback.blockReason === "string") {
    throw new AgentErrorClass(
      "blocked",
      `Gemini blocked the request (${feedback.blockReason}). Try a different instruction.`,
    );
  }

  const candidates = Array.isArray(data.candidates) ? data.candidates : [];
  const candidate = candidates.find(isRecord);
  const rawParts =
    candidate && isRecord(candidate.content) && Array.isArray(candidate.content.parts)
      ? candidate.content.parts
      : [];

  const parts: GeminiPart[] = [];
  const calls: GeminiFunctionCall[] = [];
  const texts: string[] = [];

  for (const raw of rawParts) {
    if (!isRecord(raw)) continue;

    if (typeof raw.text === "string" && raw.text.trim().length > 0) {
      parts.push({
        text: raw.text,
        ...(typeof raw.thoughtSignature === "string"
          ? { thoughtSignature: raw.thoughtSignature }
          : {}),
      });
      texts.push(raw.text.trim());
      continue;
    }

    if (isRecord(raw.functionCall) && typeof raw.functionCall.name === "string") {
      const call: GeminiFunctionCall = {
        name: raw.functionCall.name,
        args: isRecord(raw.functionCall.args) ? raw.functionCall.args : {},
        ...(typeof raw.functionCall.id === "string"
          ? { id: raw.functionCall.id }
          : {}),
      };
      parts.push({
        functionCall: call,
        ...(typeof raw.thoughtSignature === "string"
          ? { thoughtSignature: raw.thoughtSignature }
          : {}),
      });
      calls.push(call);
    }
  }

  return {
    text: texts.join("\n").trim(),
    parts,
    calls,
    ...(typeof candidate?.finishReason === "string"
      ? { finishReason: candidate.finishReason }
      : {}),
  };
}

interface GenerateOptions {
  signal?: AbortSignal;
}

type OpenAIMessage =
  | { role: "system" | "user"; content: string }
  | {
      role: "assistant";
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: "function";
        function: { name: string; arguments: string };
      }>;
    }
  | { role: "tool"; tool_call_id: string; content: string };

function toOpenAIMessages(contents: GeminiContent[]): OpenAIMessage[] {
  const messages: OpenAIMessage[] = [{ role: "system", content: SYSTEM_PROMPT }];

  for (const content of contents) {
    if (content.role === "user") {
      // A user turn may contain functionResponse parts (tool results) or text.
      const toolParts = content.parts.filter((p) => p.functionResponse);
      const textParts = content.parts.filter(
        (p) => typeof p.text === "string" && p.text.trim().length > 0,
      );

      for (const part of toolParts) {
        const fr = part.functionResponse!;
        messages.push({
          role: "tool",
          tool_call_id: fr.id ?? fr.name,
          content: JSON.stringify(fr.response ?? {}),
        });
      }

      if (textParts.length > 0) {
        messages.push({
          role: "user",
          content: textParts.map((p) => p.text!.trim()).join("\n"),
        });
      }
      continue;
    }

    // model -> assistant
    const text = content.parts
      .map((p) => (typeof p.text === "string" ? p.text.trim() : ""))
      .filter(Boolean)
      .join("\n");
    const calls = content.parts
      .map((p) => p.functionCall)
      .filter((c): c is GeminiFunctionCall => Boolean(c?.name));

    if (calls.length > 0) {
      messages.push({
        role: "assistant",
        content: text || null,
        tool_calls: calls.map((call, index) => ({
          id: call.id ?? `call_${index}`,
          type: "function" as const,
          function: {
            name: call.name,
            arguments: JSON.stringify(call.args ?? {}),
          },
        })),
      });
    } else {
      messages.push({ role: "assistant", content: text || "" });
    }
  }

  return messages;
}

function parseOpenAIResponse(data: unknown): GeminiResponse {
  if (!isRecord(data)) {
    throw new AgentErrorClass("invalid_response", "The model returned an unexpected response.");
  }

  const choices = Array.isArray(data.choices) ? data.choices : [];
  const choice = choices.find(isRecord);
  const message = choice && isRecord(choice.message) ? choice.message : null;
  if (!message) {
    // Some providers return error in body with 200; surface it.
    if (isRecord(data.error) && typeof data.error.message === "string") {
      throw new AgentErrorClass("http", `Model error: ${clip(data.error.message, 240)}`);
    }
    throw new AgentErrorClass("invalid_response", "The model returned no message.");
  }

  const text = typeof message.content === "string" ? message.content.trim() : "";
  const rawCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
  const calls: GeminiFunctionCall[] = [];
  const parts: GeminiPart[] = [];

  if (text) parts.push({ text });

  for (const raw of rawCalls) {
    if (!isRecord(raw)) continue;
    const fn = isRecord(raw.function) ? raw.function : null;
    if (!fn || typeof fn.name !== "string") continue;
    let args: Record<string, unknown> = {};
    if (typeof fn.arguments === "string" && fn.arguments.trim()) {
      try {
        const parsed = JSON.parse(fn.arguments);
        args = isRecord(parsed) ? parsed : {};
      } catch {
        args = {};
      }
    } else if (isRecord(fn.arguments)) {
      args = fn.arguments;
    }
    const call: GeminiFunctionCall = {
      name: fn.name,
      args,
      ...(typeof raw.id === "string" ? { id: raw.id } : {}),
    };
    calls.push(call);
    parts.push({ functionCall: call });
  }

  return {
    text,
    parts,
    calls,
    ...(typeof choice?.finish_reason === "string"
      ? { finishReason: choice.finish_reason }
      : {}),
  };
}

async function generateWithGemini(
  contents: GeminiContent[],
  options: GenerateOptions,
): Promise<GeminiResponse> {
  const config = getAgentConfig();

  let response: Response;
  try {
    response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.apiKey,
      },
      body: JSON.stringify({
        contents,
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        tools: getFolioTools(config.webGrounding),
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 2048,
        },
      }),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new AgentErrorClass(
      "network",
      "Could not reach Gemini. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    let detail = "";
    try {
      const body: unknown = await response.json();
      if (isRecord(body) && isRecord(body.error) && typeof body.error.message === "string") {
        detail = body.error.message;
      }
    } catch {
      // The status code is enough of a hint on its own.
    }

    const hint =
      response.status === 401 || response.status === 403
        ? " Check that the API key is valid and has the Generative Language API enabled."
        : response.status === 429
          ? " The rate limit was reached; wait a moment and retry."
          : "";

    throw new AgentErrorClass(
      "http",
      `Gemini request failed (${response.status}).${hint}${detail ? ` ${clip(detail, 240)}` : ""}`,
      response.status,
    );
  }

  const data: unknown = await response.json().catch(() => null);
  return parseGeminiResponse(data);
}

async function generateWithGroq(
  contents: GeminiContent[],
  options: GenerateOptions,
): Promise<GeminiResponse> {
  const config = getAgentConfig();

  let response: Response;
  try {
    response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: toOpenAIMessages(contents),
        tools: getOpenAITools(),
        tool_choice: "auto",
        temperature: 0.2,
        max_tokens: 2048,
      }),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new AgentErrorClass(
      "network",
      "Could not reach Groq. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    let detail = "";
    try {
      const body: unknown = await response.json();
      if (isRecord(body) && isRecord(body.error) && typeof body.error.message === "string") {
        detail = body.error.message;
      }
    } catch {
      // ignore
    }

    const hint =
      response.status === 401 || response.status === 403
        ? " Check that the API key is valid."
        : response.status === 429
          ? " The rate limit was reached; wait a moment and retry."
          : "";

    throw new AgentErrorClass(
      "http",
      `Groq request failed (${response.status}).${hint}${detail ? ` ${clip(detail, 240)}` : ""}`,
      response.status,
    );
  }

  const data: unknown = await response.json().catch(() => null);
  return parseOpenAIResponse(data);
}

export async function generateContent(
  contents: GeminiContent[],
  options: GenerateOptions = {},
): Promise<GeminiResponse> {
  const config = getAgentConfig();
  if (!config.apiKey) {
    throw new AgentErrorClass(
      "missing_key",
      "Add VITE_GEMINI_API_KEY (or VITE_GROQ_API_KEY) to .env.local and restart the dev server.",
    );
  }

  return config.provider === "groq"
    ? generateWithGroq(contents, options)
    : generateWithGemini(contents, options);
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function describeAgentError(error: unknown): string {
  if (error instanceof AgentErrorClass) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong while talking to Gemini.";
}

export type { AgentError };
