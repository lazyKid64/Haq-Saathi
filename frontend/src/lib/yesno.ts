/**
 * Instant yes/no detection from the locale's word lists (voice.yes_words /
 * voice.no_words, "|"-separated). The server's normalizer is the fallback.
 */
const clean = (s: string) =>
  ` ${s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;

const UNKNOWN = [
  'pata nahi',
  'nahi pata',
  'पता नहीं',
  'नहीं पता',
  "don't know",
  'dont know',
  'not sure',
];

export function detectYesNo(text: string, yesWords: string, noWords: string): boolean | null {
  const t = clean(text);
  if (UNKNOWN.some((u) => t.includes(clean(u)))) return null;
  const has = (list: string) =>
    list
      .split('|')
      .map((w) => clean(w))
      .some((w) => w.trim() && t.includes(w));
  const yes = has(yesWords);
  const no = has(noWords);
  if (no) return false; // "haan, nahi hai" → no
  if (yes) return true;
  return null;
}

/** Short answers only: a long sentence with "nahi" in it is probably a value, not a "no". */
export function isShortAnswer(text: string): boolean {
  return clean(text).trim().split(' ').length <= 3;
}
