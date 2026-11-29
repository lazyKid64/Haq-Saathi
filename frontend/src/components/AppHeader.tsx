import type { ReactNode } from 'react';
import { useI18n } from '../i18n/context';
import { ArrowBackIcon, MegaphoneIcon } from './icons';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AppHeaderProps {
  /** Opens the language picker; hides the switcher when omitted. */
  onLanguage?: () => void;
  /** Coloured header with title (read-back = green, Shikayat = rust). */
  variant?: 'default' | 'green' | 'shikayat';
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  /** Opens Shikayat (complaint) — reachable from every screen. */
  onComplaint?: () => void;
  demo?: boolean;
  /** Extra content under the title row (e.g. a progress strip). */
  children?: ReactNode;
}

export function AppHeader({
  onLanguage,
  variant = 'default',
  title,
  subtitle,
  onBack,
  onComplaint,
  demo,
  children,
}: AppHeaderProps) {
  const { t } = useI18n();
  const colored = variant !== 'default';
  const bg =
    variant === 'green'
      ? 'bg-green text-white'
      : variant === 'shikayat'
        ? 'bg-shikayat text-white'
        : 'bg-white text-ink';

  return (
    <header className={`sticky top-0 z-20 shadow-soft ${bg}`}>
      <div className="flex min-h-[60px] items-center gap-2 px-3 py-2 framed:min-h-[52px] framed:py-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common.back')}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${colored ? 'hover:bg-white/15' : 'hover:bg-stone'}`}
          >
            <ArrowBackIcon />
          </button>
        )}
        {colored ? (
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-2 break-words text-lg font-extrabold leading-tight framed:text-base">
              {title}
            </h1>
            {/* One line only, so the conversation below keeps the screen. */}
            {subtitle && (
              <p
                className="truncate text-sm leading-snug opacity-90 framed:text-xs"
                title={subtitle}
              >
                {subtitle}
              </p>
            )}
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <img
              src="/logo-mark.svg"
              alt=""
              width={268}
              height={176}
              className="h-9 w-auto shrink-0"
            />
            <span className="truncate text-xl font-extrabold text-green">{t('app.name')}</span>
          </div>
        )}
        {demo && (
          <span
            data-testid="demo-badge"
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${colored ? 'bg-white/15 text-white' : 'bg-saffron-tint text-saffron-text'}`}
          >
            {t('common.demo_mode')}
          </span>
        )}
        {onComplaint && (
          <button
            type="button"
            onClick={onComplaint}
            aria-label={t('common.complaint')}
            title={t('common.complaint')}
            data-testid="complaint-button"
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border ${colored ? 'border-white/40 text-white hover:bg-white/15' : 'border-border text-shikayat hover:bg-shikayat-tint'}`}
          >
            <MegaphoneIcon size={22} />
          </button>
        )}
        {onLanguage && <LanguageSwitcher onOpen={onLanguage} tone={colored ? 'dark' : 'light'} />}
      </div>
      {children}
    </header>
  );
}
