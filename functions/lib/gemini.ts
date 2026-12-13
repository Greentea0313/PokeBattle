// GeminiClient (IF-03, FR-04-08, PR-03): one generateContent call, 8 s limit, no retry.
import type { Prompt } from './prompt';

export const GEMINI_TIMEOUT_MS = 8000;
export const GEMINI_MAX_OUTPUT_TOKENS = 4096;
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export type GeminiFailure = 'no_key' | 'timeout' | 'rate_limited' | 'server_error' | 'client_error' | 'network' | 'empty';
export type GeminiResult = { ok: true; text: string } | { ok: false; reason: GeminiFailure; status?: number };

export interface GeminiOptions {
  apiKey: string | undefined;
  model?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxOutputTokens?: number;
  /** Thinking token budget (default 0), or 'off' to omit thinkingConfig for models without it (AR2-P3-1). */
  thinkingBudget?: number | 'off';
}

export function parseGeminiTuning(env: {
  GEMINI_MAX_OUTPUT_TOKENS?: string;
  GEMINI_THINKING_BUDGET?: string;
}): Pick<GeminiOptions, 'maxOutputTokens' | 'thinkingBudget'> {
  const maxRaw = env.GEMINI_MAX_OUTPUT_TOKENS?.trim();
  const maxParsed = maxRaw && /^\d+$/.test(maxRaw) ? Number(maxRaw) : NaN;
  const maxOutputTokens = maxParsed >= 256 && maxParsed <= 65536 ? maxParsed : GEMINI_MAX_OUTPUT_TOKENS;

  const budgetRaw = env.GEMINI_THINKING_BUDGET?.trim().toLowerCase();
  let thinkingBudget: number | 'off' = 'off';
  if (budgetRaw === 'off') thinkingBudget = 'off';
  else if (budgetRaw && /^\d+$/.test(budgetRaw)) thinkingBudget = Number(budgetRaw);

  return { maxOutputTokens, thinkingBudget };
}

export async function callGemini(prompt: Prompt, options: GeminiOptions): Promise<GeminiResult> {
  if (!options.apiKey) return { ok: false, reason: 'no_key' };
  const model = options.model || DEFAULT_GEMINI_MODEL;
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? GEMINI_TIMEOUT_MS);
  try {
    const generationConfig: Record<string, unknown> = {
      temperature: 0.4,
      maxOutputTokens: options.maxOutputTokens ?? GEMINI_MAX_OUTPUT_TOKENS,
      responseMimeType: 'application/json',
      responseSchema: prompt.schema,
    };
    const budget = options.thinkingBudget ?? 'off';
    if (budget !== 'off') generationConfig.thinkingConfig = { thinkingBudget: budget };

    const response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      // The key travels only in this header; it is never logged or returned (FR-04-08).
      headers: { 'content-type': 'application/json', 'x-goog-api-key': options.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt.system }] },
        contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
        generationConfig,
      }),
      signal: controller.signal,
    });
    if (response.status === 429) return { ok: false, reason: 'rate_limited', status: 429 };
    if (response.status >= 500) return { ok: false, reason: 'server_error', status: response.status };
    if (!response.ok) return { ok: false, reason: 'client_error', status: response.status };
    const body = (await response.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
    const text =
      body.candidates?.[0]?.content?.parts
        ?.filter((part) => !part.thought)
        .map((part) => part.text ?? '')
        .join('') ?? '';
    return text ? { ok: true, text } : { ok: false, reason: 'empty' };
  } catch (error) {
    if (controller.signal.aborted) return { ok: false, reason: 'timeout' };
    return { ok: false, reason: (error as Error)?.name === 'AbortError' ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
  }
}
