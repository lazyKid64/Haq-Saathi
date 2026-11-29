import { z } from 'zod';
import { generateWithRetry, parseJsonReply, type LlmProvider } from '../llm';
import { translate } from '../lib/locales';
import { COMPLAINT_SYSTEM, complaintUserPrompt } from '../prompts/complaint';
import type { Lang } from '../profile';

const LANGUAGE_NAMES: Record<Lang, string> = {
  hi: 'Hindi (Devanagari)',
  en: 'English',
  hinglish: 'Hinglish (Hindi written in Roman script)',
  bn: 'Bengali',
  mr: 'Marathi',
  te: 'Telugu',
  ta: 'Tamil',
  gu: 'Gujarati',
  ur: 'Urdu',
  kn: 'Kannada',
  or: 'Odia',
  ml: 'Malayalam',
  pa: 'Punjabi (Gurmukhi)',
  as: 'Assamese',
};

/** Native language name for "(… in {language})". */
const NATIVE: Record<Lang, string> = {
  hi: 'हिन्दी',
  en: 'English',
  hinglish: 'Hinglish',
  bn: 'বাংলা',
  mr: 'मराठी',
  te: 'తెలుగు',
  ta: 'தமிழ்',
  gu: 'ગુજરાતી',
  ur: 'اردو',
  kn: 'ಕನ್ನಡ',
  or: 'ଓଡ଼ିଆ',
  ml: 'മലയാളം',
  pa: 'ਪੰਜਾਬੀ',
  as: 'অসমীয়া',
};

export interface ComplaintInput {
  transcript: string;
  lang: Lang;
  name?: string | null;
  district?: string | null;
  village?: string | null;
}

export interface ComplaintResult {
  letterLocal: string;
  letterEnglish: string;
  summaryLocal: string;
  source: 'llm' | 'rules';
}

const LlmComplaint = z.object({
  letterLocal: z.string().trim().min(40).max(6000),
  letterEnglish: z.string().trim().min(40).max(6000),
  summaryLocal: z.string().trim().min(1).max(300),
});

const clean = (s: string | null | undefined) => (s ?? '').trim() || null;

function details(lang: Lang, input: ComplaintInput) {
  return {
    name: clean(input.name) ?? translate(lang, 'letter.name_placeholder'),
    village: clean(input.village) ?? translate(lang, 'shikayat.placeholder_village'),
    district: clean(input.district) ?? translate(lang, 'shikayat.placeholder_district'),
  };
}

/** Deterministic letter from locale templates; the user's own words are quoted verbatim. */
export function templateLetter(lang: Lang, input: ComplaintInput, date: string): string {
  const d = details(lang, input);
  const t = (k: string, p?: Record<string, string>) => translate(lang, k, p);
  return [
    t('letter.to'),
    '',
    t('letter.subject'),
    '',
    t('letter.greeting'),
    '',
    t('letter.intro', d),
    '',
    `“${input.transcript.trim()}”`,
    '',
    t('letter.request'),
    '',
    t('letter.closing'),
    d.name,
    `${d.village}, ${d.district}`,
    t('letter.date', { date }),
  ].join('\n');
}

function templateEnglish(input: ComplaintInput, date: string): string {
  const base = templateLetter('en', input, date);
  if (input.lang === 'en') return base;
  const note = translate('en', 'letter.original_note', { language: NATIVE[input.lang] });
  return base.replace(`“${input.transcript.trim()}”`, `“${input.transcript.trim()}”\n${note}`);
}

function shortSummary(text: string): string {
  const words = text.trim().split(/\s+/);
  return words.length > 12 ? `${words.slice(0, 12).join(' ')}…` : text.trim();
}

/**
 * Drafts the complaint letter. With an LLM: a formal letter in the user's language
 * + English (validated). Otherwise (or on failure): locale templates around the
 * user's own words. Unknown details always stay as visible placeholders.
 */
export async function draftComplaint(
  input: ComplaintInput,
  llm: LlmProvider | null,
  now = new Date(),
): Promise<ComplaintResult> {
  const date = now.toISOString().slice(0, 10);

  if (llm) {
    const d = details(input.lang, input);
    const en = details('en', input);
    try {
      const text = await generateWithRetry(llm, {
        system: COMPLAINT_SYSTEM,
        prompt: complaintUserPrompt({
          transcript: input.transcript,
          language: LANGUAGE_NAMES[input.lang],
          ...d,
          date: translate(input.lang, 'letter.date', { date }),
          englishPlaceholders: en,
        }),
        json: true,
        timeoutMs: 15_000,
      });
      const parsed = LlmComplaint.safeParse(parseJsonReply(text));
      if (parsed.success) return { ...parsed.data, source: 'llm' };
    } catch {
      /* fall through to the template */
    }
  }

  return {
    letterLocal: templateLetter(input.lang, input, date),
    letterEnglish: templateEnglish(input, date),
    summaryLocal: shortSummary(input.transcript),
    source: 'rules',
  };
}
