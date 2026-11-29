/** Digit blocks of Indic + Arabic scripts (each block's code point for zero). */
const DIGIT_ZEROS = [
  0x0660, // Arabic-Indic
  0x06f0, // Extended Arabic-Indic (Urdu)
  0x0966, // Devanagari
  0x09e6, // Bengali / Assamese
  0x0a66, // Gurmukhi
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
];

/** Converts any script's digits to ASCII 0–9. */
export function toAsciiDigits(text: string): string {
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const zero = DIGIT_ZEROS.find((z) => cp >= z && cp <= z + 9);
    out += zero === undefined ? ch : String(cp - zero);
  }
  return out;
}

/**
 * Lower-cases, converts digits, strips punctuation (keeps letters/marks of every
 * script, digits, '.' inside numbers), collapses whitespace.
 */
export function cleanText(text: string): string {
  return toAsciiDigits(text.normalize('NFC'))
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, '$1') // 1,50,000 → 150000
    .replace(/[^\p{L}\p{M}\d.\s'-]/gu, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/[-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Loose phonetic key for Roman-script Hindi words so that spelling variants
 * match: pachees/pachchis/pacchis → "pacis"-ish. Non-Latin text is returned as is.
 */
export function romanKey(word: string): string {
  if (!/^[a-z']+$/.test(word)) return word;
  return word
    .replace(/'/g, '')
    .replace(/chh/g, 'c')
    .replace(/ch/g, 'c')
    .replace(/kh/g, 'k')
    .replace(/sh/g, 's')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/([a-z])\1+/g, '$1');
}

/** Whole-phrase containment on a cleaned string (word boundaries via spaces). */
export function containsPhrase(cleaned: string, phrase: string): boolean {
  const p = cleanText(phrase);
  if (!p) return false;
  return ` ${cleaned} `.includes(` ${p} `);
}

/** Index of a whole phrase in a cleaned string, or -1. */
export function phraseIndex(cleaned: string, phrase: string): number {
  const p = cleanText(phrase);
  if (!p) return -1;
  const i = ` ${cleaned} `.indexOf(` ${p} `);
  return i;
}
