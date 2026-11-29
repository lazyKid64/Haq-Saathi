import { useI18n } from '../i18n/context';
import { AlertIcon, XIcon } from './icons';

/** Friendly, localized error message (role=alert). Never shows technical details. */
export function ErrorBanner({
  message,
  onDismiss,
  onRetry,
}: {
  message: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      data-testid="error-banner"
      className="flex items-start gap-2.5 rounded-2xl border border-danger/30 bg-red-50 px-4 py-3 text-danger"
    >
      <AlertIcon size={22} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="break-words font-semibold leading-snug">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 min-h-touch font-semibold underline underline-offset-2"
          >
            {t('common.retry')}
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('common.close')}
          className="-m-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-danger/10"
        >
          <XIcon size={20} />
        </button>
      )}
    </div>
  );
}

/** Small transient confirmation (e.g. "Copied"). */
export function Toast({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 mx-auto w-fit max-w-[min(90vw,360px)] rounded-full bg-ink px-5 py-3 text-center font-semibold text-white shadow-lg"
    >
      {message}
    </div>
  );
}
