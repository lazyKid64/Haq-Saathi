import { generateWithRetry, parseJsonReply, type LlmProvider } from '../llm';
import { parseLandQuantity } from '../normalizers/land';
import { parseNumber } from '../normalizers/numbers';
import { cleanText } from '../normalizers/text';
import { parseYesNo } from '../normalizers/yesno';
import { NORMALIZE_SYSTEM, normalizeUserPrompt } from '../prompts/normalize';
import { ENUM_VALUES, FIELD_KIND, type Lang, type Profile, type ProfileField } from '../profile';
import { coerceField } from './sanitize';

export interface NormalizeInput {
  field: ProfileField;
  transcript: string;
  lang: Lang;
  /** 'confirm' = read-back answer: may be yes, no, or a corrected value. */
  mode?: 'value' | 'confirm';
}

export interface NormalizeResult {
  value: Profile[ProfileField];
  confidence: number;
  /** Read-back intent (confirm mode only). */
  intent?: 'yes' | 'no' | 'value' | 'unclear';
  /** Values for related fields heard in the same answer (e.g. land_unit with land_value). */
  related?: Partial<Profile>;
  source: 'rules' | 'llm';
}

const NAME_FILLERS = [
  'mera naam',
  'meraa naam',
  'my name is',
  'naam',
  'hai',
  'he',
  'hoon',
  'hun',
  'main',
  'mai',
  'i am',
  "i'm",
  'ji',
  'मेरा नाम',
  'नाम',
  'है',
  'हूँ',
  'हूं',
  'मैं',
  'जी',
];

function stripFillers(text: string): string {
  let t = ` ${text.trim()} `;
  for (const f of [...NAME_FILLERS].sort((a, b) => b.length - a.length)) {
    t = t.replace(new RegExp(`\\s${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s)`, 'giu'), ' ');
  }
  return t
    .replace(/[,.!?।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Deterministic normalization; returns null value when it can't decide. */
export function normalizeByRules(input: NormalizeInput): Omit<NormalizeResult, 'source'> {
  const { field, transcript, lang } = input;
  const kind = FIELD_KIND[field];

  if (kind === 'boolean') {
    const r = parseYesNo(transcript, lang);
    return { value: r.value, confidence: r.confidence };
  }

  if (kind === 'number') {
    if (field === 'land_value') {
      const q = parseLandQuantity(transcript);
      if (q) return { value: q.value, confidence: 0.9, related: { land_unit: q.unit } };
    }
    const n = parseNumber(transcript, { strict: false });
    const v = coerceField(field, n);
    return { value: v, confidence: v === null ? 0 : 0.9 };
  }

  if (kind === 'enum') {
    const v = coerceField(field, transcript);
    return { value: v, confidence: v === null ? 0 : 0.85 };
  }

  // Free-text fields: keep the user's words (minus fillers). Always < 0.8 so the
  // read-back step confirms them.
  const text = field === 'land_unit' ? transcript : stripFillers(transcript);
  const v = coerceField(field, text);
  const titled =
    typeof v === 'string' && field === 'name' && /^[a-z]/.test(v)
      ? v.replace(/(^|\s)([a-z])/g, (_m, s, c) => s + c.toUpperCase())
      : v;
  return { value: titled, confidence: titled === null ? 0 : 0.75 };
}

async function normalizeByLlm(
  input: NormalizeInput,
  llm: LlmProvider,
): Promise<Omit<NormalizeResult, 'source'> | null> {
  const kind = FIELD_KIND[input.field];
  try {
    const text = await generateWithRetry(llm, {
      system: NORMALIZE_SYSTEM,
      prompt: normalizeUserPrompt(
        input.field,
        kind,
        ENUM_VALUES[input.field],
        input.transcript,
        input.lang,
      ),
      json: true,
    });
    const raw = parseJsonReply(text) as { value?: unknown; confidence?: unknown } | undefined;
    if (!raw || typeof raw !== 'object') return null;
    const value = coerceField(input.field, raw.value);
    const c = Number(raw.confidence);
    if (value === null) return { value: null, confidence: 0 };
    return { value, confidence: Number.isFinite(c) ? Math.min(1, Math.max(0, c)) : 0.7 };
  } catch {
    return null;
  }
}

/** Rules first, LLM only as fallback (and only when the rules found nothing). */
export async function normalizeAnswer(
  input: NormalizeInput,
  llm: LlmProvider | null,
): Promise<NormalizeResult> {
  if (input.mode === 'confirm') return confirmAnswer(input, llm);

  const rules = normalizeByRules(input);
  if (rules.value !== null || !llm) return { ...rules, source: 'rules' };
  const viaLlm = await normalizeByLlm(input, llm);
  return viaLlm ? { ...viaLlm, source: 'llm' } : { ...rules, source: 'rules' };
}

/** Read-back answer: "haan" → yes, "nahi" → no, anything else → a corrected value. */
async function confirmAnswer(
  input: NormalizeInput,
  llm: LlmProvider | null,
): Promise<NormalizeResult> {
  const words = cleanText(input.transcript).split(' ').filter(Boolean).length;
  const yn = parseYesNo(input.transcript, input.lang);
  const isBoolField = FIELD_KIND[input.field] === 'boolean';

  // Short yes/no answers are confirmations (for boolean fields the value is the answer).
  if (yn.value !== null && (words <= 3 || isBoolField)) {
    return {
      value: isBoolField ? yn.value : null,
      confidence: yn.confidence,
      intent: isBoolField ? 'value' : yn.value ? 'yes' : 'no',
      source: 'rules',
    };
  }

  const v = await normalizeAnswer({ ...input, mode: 'value' }, llm);
  if (v.value !== null) return { ...v, intent: 'value' };
  return { value: null, confidence: 0, intent: 'unclear', source: v.source };
}
