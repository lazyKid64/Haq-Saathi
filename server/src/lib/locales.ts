import fs from 'node:fs';
import path from 'node:path';

/**
 * The UI locale files are the single source of truth for every user-facing
 * string, including the PDF. The server reads the same JSON files.
 */
export const LOCALES_DIR = process.env.LOCALES_DIR
  ? path.resolve(process.env.LOCALES_DIR)
  : path.resolve(__dirname, '..', '..', '..', 'frontend', 'src', 'i18n', 'locales');

type Messages = Record<string, string>;
const cache = new Map<string, Messages>();

function load(lang: string): Messages {
  if (!cache.has(lang)) {
    try {
      cache.set(lang, JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, `${lang}.json`), 'utf8')));
    } catch {
      cache.set(lang, {});
    }
  }
  return cache.get(lang)!;
}

/** Translate with {params}; falls back to English, then the key itself. */
export function translate(
  lang: string,
  key: string,
  params?: Record<string, string | number>,
): string {
  const local = load(lang)[key];
  const template = typeof local === 'string' ? local : (load('en')[key] ?? key);
  if (!params) return template;
  return template.replace(/\{([a-z_]+)\}/g, (m, k: string) =>
    k in params ? String(params[k]) : m,
  );
}

/** Fail fast at startup if the locale files are missing (e.g. a broken Docker image). */
export function assertLocales(): void {
  for (const f of ['en.json', 'hi.json']) {
    if (!fs.existsSync(path.join(LOCALES_DIR, f))) {
      throw new Error(`Locale file ${f} not found in ${LOCALES_DIR}`);
    }
  }
}
