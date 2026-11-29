import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import en from './locales/en.json';
import { I18nContext, type I18nValue } from './context';
import { interpolate, type Messages, type Params } from './format';
import { getLanguage, isLangCode, type LangCode } from './languages';

const STORAGE_KEY = 'hs.lang';

// Lazy-load every locale except English (bundled as the fallback).
const loaders = import.meta.glob<{ default: Messages }>('./locales/*.json');

function readStoredLang(): LangCode | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isLangCode(v) ? v : null;
  } catch {
    return null;
  }
}

export function I18nProvider({
  children,
  initialLang,
}: {
  children: ReactNode;
  /** Forces a language (e.g. ?lang= on the dev gallery); not persisted. */
  initialLang?: LangCode;
}) {
  const stored = readStoredLang();
  const [lang, setLangState] = useState<LangCode>(initialLang ?? stored ?? 'hi');
  const [chosen, setChosen] = useState<boolean>(Boolean(initialLang ?? stored));
  const [messages, setMessages] = useState<Messages>(en as Messages);
  const [loadedLang, setLoadedLang] = useState<LangCode>('en');

  useEffect(() => {
    let cancelled = false;
    if (lang === 'en') {
      setMessages(en as Messages);
      setLoadedLang('en');
      return;
    }
    const load = loaders[`./locales/${lang}.json`];
    if (!load) return;
    load()
      .then((mod) => {
        if (cancelled) return;
        setMessages(mod.default);
        setLoadedLang(lang);
      })
      .catch(() => {
        /* offline: keep previous messages; English fallback still works */
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const language = getLanguage(lang)!;

  // <html lang dir> drive fonts, screen readers and RTL mirroring.
  // The landing page (/) is English-first regardless of the app language.
  const { pathname } = useLocation();
  const onLanding = pathname === '/';
  useEffect(() => {
    const html = document.documentElement;
    html.lang = onLanding ? 'en' : lang === 'hinglish' ? 'hi-Latn' : `${lang}-IN`;
    html.dir = onLanding ? 'ltr' : language.dir;
  }, [lang, language.dir, onLanding]);

  const setLang = useCallback((code: LangCode) => {
    setLangState(code);
    setChosen(true);
    try {
      localStorage.setItem(STORAGE_KEY, code); // only the code — nothing personal
    } catch {
      /* private mode: language just isn't remembered */
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Params) => {
      const local = loadedLang === lang ? messages[key] : undefined;
      const fallback = (en as Messages)[key];
      const template =
        typeof local === 'string' ? local : typeof fallback === 'string' ? fallback : key;
      return interpolate(template, params);
    },
    [messages, loadedLang, lang],
  );

  const value = useMemo<I18nValue>(
    () => ({ lang, language, chosen, setLang, t, ready: loadedLang === lang }),
    [lang, language, chosen, setLang, t, loadedLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
