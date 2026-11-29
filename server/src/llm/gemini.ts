import { LlmError, type LlmProvider, type LlmRequest, DEFAULT_TIMEOUT_MS } from './provider';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
  error?: { code?: number; message?: string };
}

/** Google Gemini (AI Studio API key) via the REST generateContent endpoint. */
export class GeminiProvider implements LlmProvider {
  readonly name = 'gemini';
  /**
   * Extraction is short and structured; "thinking" adds ~6s and ~1.8k tokens for
   * no accuracy gain on our tests. Disabled unless the model rejects the setting.
   */
  private thinkingOff = true;

  constructor(
    private readonly apiKey: string,
    readonly model: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async generate(req: LlmRequest): Promise<string> {
    try {
      return await this.call(req);
    } catch (err) {
      // Some models reject thinkingBudget with a generic 400 "invalid argument".
      if (this.thinkingOff && err instanceof LlmError && /thinking|HTTP 400/i.test(err.message)) {
        this.thinkingOff = false; // model doesn't support thinkingBudget: 0
        return this.call(req);
      }
      throw err;
    }
  }

  private async call(req: LlmRequest): Promise<string> {
    const body = {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [
        {
          role: 'user',
          parts: [
            { text: req.prompt },
            ...(req.audio
              ? [
                  {
                    inlineData: {
                      mimeType: req.audio.mimeType,
                      data: req.audio.data.toString('base64'),
                    },
                  },
                ]
              : []),
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        ...(req.json ? { responseMimeType: 'application/json' } : {}),
        ...(this.thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    };

    let res: Response;
    try {
      res = await this.fetchImpl(`${BASE}/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST',
        // Key in a header, never in the URL (keeps it out of logs).
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(req.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (err) {
      const name = (err as Error)?.name;
      if (name === 'TimeoutError' || name === 'AbortError') {
        throw new LlmError('llm_timeout', 'Gemini request timed out');
      }
      throw new LlmError('llm_unavailable', `Gemini request failed: ${(err as Error)?.message}`);
    }

    const data = (await res.json().catch(() => ({}))) as GeminiResponse;
    if (!res.ok) {
      // Never include the key; only status + Google's message.
      throw new LlmError(
        'llm_unavailable',
        `Gemini HTTP ${res.status}: ${data.error?.message ?? ''}`,
      );
    }
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text) throw new LlmError('llm_bad_response', 'Gemini returned no text');
    return text;
  }
}
