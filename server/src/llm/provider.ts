/**
 * Provider-agnostic LLM interface. Swapping providers = adding one file that
 * implements this and registering it in ./index.ts.
 */
export interface LlmRequest {
  /** System instruction. */
  system: string;
  /** User content. */
  prompt: string;
  /** Ask the model for strict JSON output. */
  json?: boolean;
  /** Optional audio sent alongside the prompt (speech-to-text). */
  audio?: { data: Buffer; mimeType: string };
  timeoutMs?: number;
}

export interface LlmProvider {
  readonly name: string;
  readonly model: string;
  /** Returns the raw text of the model's reply. Throws LlmError on failure. */
  generate(req: LlmRequest): Promise<string>;
}

export type LlmErrorCode = 'llm_timeout' | 'llm_unavailable' | 'llm_bad_response';

export class LlmError extends Error {
  constructor(
    public readonly code: LlmErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

export const DEFAULT_TIMEOUT_MS = 10_000;

/** Calls the provider with a timeout; retries once on any failure. */
export async function generateWithRetry(
  llm: LlmProvider,
  req: LlmRequest,
  attempts = 2,
): Promise<string> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await llm.generate({ timeoutMs: DEFAULT_TIMEOUT_MS, ...req });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof LlmError ? lastErr : new LlmError('llm_unavailable', String(lastErr));
}

/** Parses JSON from a model reply, tolerating ```json fences. Returns undefined if invalid. */
export function parseJsonReply(text: string): unknown {
  const stripped = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    return JSON.parse(stripped);
  } catch {
    return undefined;
  }
}
