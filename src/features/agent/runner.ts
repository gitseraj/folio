import { canvasApi } from "@/features/canvas/api";
import { isAgentConfigured } from "./config";
import { generateContent } from "./client";
import { buildUserPrompt } from "./prompt";
import { TOOL_NAMES } from "./tools";
import type {
  AgentRunResult,
  GeminiContent,
  GeminiFunctionCall,
  GeminiPart,
} from "./types";
import { AgentError } from "./types";

const MAX_ROUNDS = 4;

interface RunOptions {
  signal?: AbortSignal;
  onProgress?: (text: string) => void;
}

function functionResponsePart(
  call: GeminiFunctionCall,
  response: Record<string, unknown>,
): GeminiPart {
  return {
    functionResponse: {
      name: call.name,
      response,
      ...(call.id ? { id: call.id } : {}),
    },
  };
}

function localSummary(applied: number): string {
  if (applied === 0) return "I inspected the canvas but made no changes.";
  return `Applied ${applied} canvas action${applied === 1 ? "" : "s"}.`;
}

/**
 * Runs the model/tool loop. Canvas writes always go through the typed action
 * API, so model output is validated with the same rules as hand edits.
 */
export async function runAgent(
  instruction: string,
  options: RunOptions = {},
): Promise<AgentRunResult> {
  if (!isAgentConfigured()) {
    throw new AgentError(
      "missing_key",
      "Add an API key to .env.local (VITE_GEMINI_API_KEY or VITE_GROQ_API_KEY) and restart the dev server.",
    );
  }

  const snapshot = canvasApi.describe();
  if (!snapshot) {
    throw new AgentError("no_document", "No document is open yet.");
  }

  const contents: GeminiContent[] = [
    {
      role: "user",
      parts: [{ text: buildUserPrompt(instruction, snapshot) }],
    },
  ];

  let applied = 0;

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    const response = await generateContent(contents, { signal: options.signal });

    if (response.text) options.onProgress?.(response.text);

    if (response.calls.length === 0) {
      return {
        text: response.text || localSummary(applied),
        applied,
        rounds: round,
      };
    }

    contents.push({
      role: "model",
      parts: response.parts.length > 0
        ? response.parts
        : response.calls.map((call) => ({ functionCall: call })),
    });

    const responses: GeminiPart[] = [];

    for (const call of response.calls) {
      if (call.name === TOOL_NAMES.describe) {
        responses.push(
          functionResponsePart(call, {
            canvas: canvasApi.describe(snapshot.documentId),
          }),
        );
        continue;
      }

      if (call.name === TOOL_NAMES.apply) {
        const actions = Array.isArray(call.args.actions)
          ? call.args.actions
          : call.args;
        const result = canvasApi.apply(snapshot.documentId, actions);
        applied += result.applied;

        responses.push(
          functionResponsePart(call, {
            ok: result.ok,
            applied: result.applied,
            createdIds: result.createdIds,
            affectedIds: result.affectedIds,
            errors: result.errors.map((error) => ({
              index: error.index,
              code: error.code,
              path: error.path,
              message: error.message,
            })),
            hint: result.ok
              ? "The batch was applied. Continue or finish with a short answer."
              : "The batch was rejected. Correct the reported errors and retry.",
          }),
        );
        continue;
      }

      responses.push(
        functionResponsePart(call, {
          error: `Unknown tool "${call.name}". Use describe_canvas or apply_canvas_actions.`,
        }),
      );
    }

    contents.push({ role: "user", parts: responses });
  }

  return { text: localSummary(applied), applied, rounds: MAX_ROUNDS };
}
