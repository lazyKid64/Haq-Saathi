import { generateWithRetry, parseJsonReply, type LlmProvider } from '../llm';
import { mockExtract } from '../mock/extractor';
import { EXTRACT_SYSTEM, extractUserPrompt } from '../prompts/extract';
import { completeProfile, type ExtractResult, type Lang, type Profile } from '../profile';
import { finalizeProfile, mergeIntoExisting, sanitizeExtract } from './sanitize';

export interface ExtractInput {
  transcript: string;
  lang: Lang;
  existingProfile?: Partial<Profile>;
}

/**
 * Extracts a profile. With an LLM: strict JSON → zod-validated; one retry on
 * invalid JSON; then falls back to the rule-based extractor. Without: rules only.
 */
export async function extractProfile(
  input: ExtractInput,
  llm: LlmProvider | null,
): Promise<ExtractResult> {
  let result: Omit<ExtractResult, 'source'> | null = null;
  let source: ExtractResult['source'] = 'rules';

  if (llm) {
    for (let attempt = 0; attempt < 2 && !result; attempt++) {
      try {
        const text = await generateWithRetry(
          llm,
          {
            system: EXTRACT_SYSTEM,
            prompt: extractUserPrompt(input.transcript, input.lang),
            json: true,
          },
          1,
        );
        result = sanitizeExtract(parseJsonReply(text));
        if (result) source = 'llm';
      } catch {
        // timeout / network / HTTP error — try once more, then fall back
      }
    }
  }

  if (!result) {
    const m = mockExtract(input.transcript);
    result = {
      profile: m.profile,
      confidence: m.confidence,
      originalTerms: m.originalTerms,
      conflicts: m.conflicts,
    };
    source = 'rules';
  }

  if (input.existingProfile) {
    result = mergeIntoExisting(completeProfile(input.existingProfile), result);
  }
  finalizeProfile(result);
  return { ...result, source };
}
