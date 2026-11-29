import { createContext, useContext } from 'react';
import type { Params } from './format';
import type { Language, LangCode } from './languages';

export interface I18nValue {
  /** Current UI language. */
  lang: LangCode;
  language: Language;
  /** Whether the user has picked a language (persisted). */
  chosen: boolean;
  setLang: (code: LangCode) => void;
  /** Translate a key with optional {params}. Falls back to English, then the key. */
  t: (key: string, params?: Params) => string;
  /** True once the active locale file has loaded. */
  ready: boolean;
}

export const I18nContext = createContext<I18nValue | null>(null);

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
