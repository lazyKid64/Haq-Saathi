import { useI18n } from '../i18n/context';
import { MicIcon, SpinnerIcon } from './icons';

export type MicState = 'idle' | 'listening' | 'processing' | 'error';

/** Giant round green mic with saffron halo rings. Size 124 (main) or 72 (bottom bar). */
export function MicButton({
  state,
  onClick,
  size = 124,
  disabled,
}: {
  state: MicState;
  onClick: () => void;
  size?: 124 | 72 | 56;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const big = size === 124;
  const halo1 = big ? 160 : size === 72 ? 92 : 68;
  const halo2 = big ? 196 : size === 72 ? 108 : 76;
  const listening = state === 'listening';
  const label = listening ? t('mic.stop') : t('mic.start');

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: halo2, height: halo2 }}
    >
      <span
        aria-hidden="true"
        className={`absolute rounded-full bg-saffron/15 ${listening ? 'animate-halo' : ''}`}
        style={{ width: halo2, height: halo2 }}
      />
      <span
        aria-hidden="true"
        className={`absolute rounded-full bg-saffron/30 ${listening ? 'animate-halo [animation-delay:300ms]' : ''}`}
        style={{ width: halo1, height: halo1 }}
      />
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || state === 'processing'}
        aria-label={label}
        aria-pressed={listening}
        data-testid="mic-button"
        data-state={state}
        className={`relative inline-flex items-center justify-center rounded-full text-white shadow-halo transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-70 ${
          state === 'error' ? 'bg-danger' : listening ? 'bg-green-dark' : 'bg-green'
        }`}
        style={{ width: size, height: size }}
      >
        {state === 'processing' ? (
          <SpinnerIcon size={big ? 52 : size === 72 ? 32 : 26} />
        ) : (
          <MicIcon size={big ? 56 : size === 72 ? 32 : 26} strokeWidth={2.2} />
        )}
      </button>
    </div>
  );
}
