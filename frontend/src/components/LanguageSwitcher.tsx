import { useI18n } from '../i18n/context';
import { GlobeIcon } from './icons';

/** Header pill showing the current language; opens the picker. */
export function LanguageSwitcher({
  onOpen,
  tone = 'light',
}: {
  onOpen: () => void;
  tone?: 'light' | 'dark';
}) {
  const { t, language } = useI18n();
  const styles =
    tone === 'dark'
      ? 'border-white/40 bg-white/10 text-white hover:bg-white/20'
      : 'border-border bg-white text-ink hover:bg-stone';
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t('common.change_language')}: ${language.native}`}
      data-testid="language-switcher"
      className={`inline-flex min-h-touch max-w-[9.5rem] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${styles}`}
    >
      <GlobeIcon size={18} className="shrink-0" />
      <span className="truncate">{language.native}</span>
    </button>
  );
}
