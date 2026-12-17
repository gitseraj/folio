const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const GROQ_API_BASE = "https://api.groq.com/openai/v1";

export type AgentProvider = "gemini" | "groq";

export interface AgentConfig {
  apiKey: string;
  model: string;
  endpoint: string;
  provider: AgentProvider;
  /** Google Search grounding is a paid feature on some API plans (Gemini only). */
  webGrounding: boolean;
}

/**
 * The key is read from Vite's env at build/dev time. It is never written into
 * a document, a variable, or local storage.
 */
export function getAgentConfig(): AgentConfig {
  const geminiKey = (import.meta.env.VITE_GEMINI_API_KEY ?? "").trim();
  const groqKey = (import.meta.env.VITE_GROQ_API_KEY ?? "").trim();
  const apiKey = groqKey || geminiKey;
  const provider: AgentProvider =
    groqKey || apiKey.startsWith("gsk_") ? "groq" : "gemini";

  const envModel = (import.meta.env.VITE_GEMINI_MODEL ?? "").trim();
  const looksLikeGeminiModel = /gemini/i.test(envModel);
  const model =
    envModel && !(provider === "groq" && looksLikeGeminiModel)
      ? envModel
      : provider === "groq"
        ? DEFAULT_GROQ_MODEL
        : DEFAULT_GEMINI_MODEL;

  return {
    apiKey,
    model,
    endpoint:
      provider === "groq"
        ? `${GROQ_API_BASE}/chat/completions`
        : `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent`,
    provider,
    webGrounding:
      provider === "gemini" &&
      import.meta.env.VITE_GEMINI_WEB_GROUNDING === "true",
  };
}

export function isAgentConfigured(): boolean {
  return getAgentConfig().apiKey.length > 0;
}
