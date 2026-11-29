import { useI18n } from '../i18n/context';
import { CheckIcon, XIcon } from './icons';

/** Huge Yes (green filled) / No (red outline). size lg = 132px (follow-up), md = 64px. */
export function YesNoButtons({
  onYes,
  onNo,
  size = 'lg',
  disabled,
}: {
  onYes: () => void;
  onNo: () => void;
  size?: 'lg' | 'md';
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const h =
    size === 'lg'
      ? 'min-h-[132px] flex-col text-2xl framed:min-h-[84px] framed:flex-row'
      : 'min-h-[64px] text-xl';
  const icon = size === 'lg' ? 44 : 28;
  return (
    <div className="grid w-full grid-cols-2 gap-3">
      <button
        type="button"
        onClick={onYes}
        disabled={disabled}
        data-testid="yes-button"
        className={`inline-flex items-center justify-center gap-2 rounded-card bg-green px-3 font-extrabold text-white shadow-soft active:scale-[0.98] disabled:opacity-50 ${h}`}
      >
        <CheckIcon size={icon} strokeWidth={3} />
        <span className="break-words">{t('common.yes')}</span>
      </button>
      <button
        type="button"
        onClick={onNo}
        disabled={disabled}
        data-testid="no-button"
        className={`inline-flex items-center justify-center gap-2 rounded-card border-[3px] border-danger bg-white px-3 font-extrabold text-danger shadow-soft active:scale-[0.98] disabled:opacity-50 ${h}`}
      >
        <XIcon size={icon} strokeWidth={3} />
        <span className="break-words">{t('common.no')}</span>
      </button>
    </div>
  );
}
