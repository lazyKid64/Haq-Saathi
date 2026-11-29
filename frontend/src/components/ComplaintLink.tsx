import { useI18n } from '../i18n/context';
import { MegaphoneIcon } from './icons';

/** Secondary entry to Shikayat at the bottom of results / done. */
export function ComplaintLink({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="complaint-link"
      className="inline-flex min-h-[52px] framed:min-h-[44px] framed:text-sm items-center justify-center gap-2 rounded-full border-2 border-shikayat/50 bg-shikayat-tint px-5 font-bold text-shikayat"
    >
      <MegaphoneIcon size={22} />
      <span className="break-words">{t('common.complaint')}</span>
    </button>
  );
}
