// OpsLogger (FR-05-05, FR-13-01, FR-13-03): one JSON line per request in the Pages Function logs.
// No IP address, key or prompt text is logged; only the input Pokémon ids, outcome and timing.
import type { GeminiFailure } from './gemini';
import type { RuleId } from './validator';

export interface OpsEvent {
  event: 'recommend';
  outcome: 'ai' | 'fallback' | 'cache_hit' | 'rate_limited' | 'bad_request' | 'version_mismatch' | 'error';
  inputs?: string[];
  gemini?: 'ok' | GeminiFailure;
  failedRules?: RuleId[];
  removedSentences?: number;
  /** True when KV failed and rate limiting fell back to per-isolate memory (R4-P4-2). */
  kvFallback?: boolean;
  ms: number;
}

export type OpsSink = (event: OpsEvent) => void;

export const consoleSink: OpsSink = (event) => {
  console.log(JSON.stringify(event));
};
