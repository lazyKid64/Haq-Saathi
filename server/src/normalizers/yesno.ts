import { loadData } from '../lib/data';
import type { Lang } from '../profile';
import { cleanText, containsPhrase } from './text';

type YesNoData = Record<string, { yes: string[]; no: string[] }> & { _unknown?: string[] };

/** Locale code → yes/no list key. Hinglish uses the Hindi (Roman + Devanagari) list. */
function listKeys(lang: Lang): string[] {
  const own = lang === 'hinglish' ? 'hi' : lang;
  return Array.from(new Set([own, 'hi', 'en']));
}

export interface YesNoResult {
  value: boolean | null;
  confidence: number;
}

/**
 * Detects yes/no in a spoken answer. "No" wins when both appear ("haan, nahi hai"
 * → the user is usually saying "no, there isn't"), but with lower confidence.
 */
export function parseYesNo(text: string, lang: Lang): YesNoResult {
  const data = loadData<YesNoData>('yes-no.json');
  const cleaned = cleanText(text);
  if (!cleaned) return { value: null, confidence: 0 };
  // "pata nahi" = "I don't know" — not a "no".
  if ((data._unknown ?? []).some((w) => containsPhrase(cleaned, w))) {
    return { value: null, confidence: 0 };
  }

  let yes = false;
  let no = false;
  for (const key of listKeys(lang)) {
    const entry = data[key];
    if (!entry) continue;
    if (entry.yes.some((w) => containsPhrase(cleaned, w))) yes = true;
    if (entry.no.some((w) => containsPhrase(cleaned, w))) no = true;
  }

  const words = cleaned.split(' ').length;
  if (no && !yes) return { value: false, confidence: words <= 3 ? 0.95 : 0.85 };
  if (yes && !no) return { value: true, confidence: words <= 3 ? 0.95 : 0.85 };
  if (yes && no) return { value: false, confidence: 0.6 };
  return { value: null, confidence: 0 };
}
