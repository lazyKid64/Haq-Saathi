import { LANGUAGES, type LangCode } from '../i18n/languages';

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

const clean = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Matches a spoken/typed phrase ("Tamil", "বাংলা", "mujhe oriya chahiye") to a
 * language: exact alias/native/English name as a word, else a fuzzy match
 * (edit distance ≤ 2 for words of 5+ letters). Returns null if nothing is close.
 */
export function matchLanguage(transcript: string): LangCode | null {
  const text = clean(transcript);
  if (!text) return null;
  const words = text.split(' ');
  const padded = ` ${text} `;

  // 1. Exact phrase match, longest name first ("hindi english" style names).
  const candidates = LANGUAGES.flatMap((l) =>
    [l.native, l.english, ...l.aliases].map((name) => ({ code: l.code, name: clean(name) })),
  ).sort((a, b) => b.name.length - a.name.length);
  for (const c of candidates) {
    if (c.name && padded.includes(` ${c.name} `)) return c.code;
  }

  // 2. Fuzzy word match.
  let best: { code: LangCode; dist: number } | null = null;
  for (const w of words) {
    if (w.length < 4) continue;
    for (const c of candidates) {
      if (c.name.includes(' ') || c.name.length < 4) continue;
      const d = levenshtein(w, c.name);
      const limit = c.name.length >= 5 ? 2 : 1;
      if (d <= limit && (!best || d < best.dist)) best = { code: c.code, dist: d };
    }
  }
  return best?.code ?? null;
}
