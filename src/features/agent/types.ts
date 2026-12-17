export interface GeminiPart {
  text?: string;
  /** Gemini 3.x requires this to be echoed back with function-call parts. */
  thoughtSignature?: string;
  functionCall?: {
    name: string;
    args?: Record<string, unknown>;
    id?: string;
  };
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
    id?: string;
  };
}

export interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

export interface GeminiFunctionCall {
  name: string;
  args: Record<string, unknown>;
  id?: string;
}

export interface GeminiResponse {
  text: string;
  parts: GeminiPart[];
  calls: GeminiFunctionCall[];
  finishReason?: string;
}

export type AgentErrorKind =
  | "missing_key"
  | "http"
  | "network"
  | "blocked"
  | "invalid_response"
  | "no_document";

export class AgentError extends Error {
  readonly kind: AgentErrorKind;
  readonly status?: number;

  constructor(
    kind: AgentErrorKind,
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = "AgentError";
    this.kind = kind;
    this.status = status;
  }
}

export interface AgentRunResult {
  text: string;
  applied: number;
  rounds: number;
}
