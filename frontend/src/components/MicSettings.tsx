import { useEffect, useState } from 'react';
import type { MicDevice } from '../hooks/useMicDevices';
import { useI18n } from '../i18n/context';
import { mapMediaError, meter, micConstraints } from '../lib/recorder';
import { CheckIcon } from './icons';
import { InfoNote } from './InfoNote';

/** Horizontal loudness bar (0..1). */
export function LevelMeter({ level, testId }: { level: number; testId?: string }) {
  const { t } = useI18n();
  const pct = Math.round(Math.min(1, level) * 100);
  return (
    <div
      role="meter"
      aria-label={t('mic.level')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      data-testid={testId}
      className="h-3 w-full overflow-hidden rounded-full bg-stone"
    >
      <div
        className="h-full rounded-full bg-green transition-[width] duration-75"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/**
 * Pick which microphone to use (laptop mic, earbuds, headset, phone mic…) and
 * check it with a live level bar. Opening it asks for mic permission, which also
 * lets the browser show the microphones' real names.
 */
export function MicSettings({
  devices,
  selected,
  onSelect,
  onRefresh,
  canChoose,
  onClose,
}: {
  devices: MicDevice[];
  selected: string;
  onSelect: (id: string) => void;
  onRefresh: () => void;
  /** False in demo mode: only the default mic can be used for speaking. */
  canChoose: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [level, setLevel] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);

  // Live test of the selected mic while the panel is open.
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopMeter = () => undefined as void;
    let alive = true;
    setFailed(null);
    navigator.mediaDevices
      ?.getUserMedia(micConstraints(selected || undefined))
      .then((s) => {
        if (!alive) return s.getTracks().forEach((tr) => tr.stop());
        stream = s;
        stopMeter = meter(s, (l) => setLevel(Math.round(l * 20) / 20));
        onRefresh(); // labels become visible once permission is granted
      })
      .catch((e) => {
        if (!alive) return;
        setFailed(
          mapMediaError(e) === 'not-allowed' ? t('voice.mic_denied') : t('voice.audio_capture'),
        );
      });
    return () => {
      alive = false;
      stopMeter();
      stream?.getTracks().forEach((tr) => tr.stop());
      setLevel(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const options = [{ deviceId: '', label: t('mic.default') }, ...devices];

  return (
    <section
      data-testid="mic-settings"
      aria-label={t('mic.settings')}
      className="flex w-full flex-col gap-3 rounded-3xl border border-line bg-white p-4 shadow-soft"
    >
      <h3 className="text-base font-bold text-ink">{t('mic.choose')}</h3>
      {canChoose ? (
        <ul className="flex flex-col gap-2" role="radiogroup" aria-label={t('mic.choose')}>
          {options.map((d) => {
            const on = d.deviceId === selected;
            return (
              <li key={d.deviceId || 'default'}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-testid={`mic-option-${d.deviceId || 'default'}`}
                  onClick={() => onSelect(d.deviceId)}
                  className={`flex min-h-touch w-full items-center gap-3 rounded-2xl border-2 px-4 py-2 text-start text-sm font-semibold ${
                    on ? 'border-green bg-green/5 text-green' : 'border-line text-ink-2'
                  }`}
                >
                  <span className="min-w-0 flex-1 break-words">{d.label}</span>
                  {on && <CheckIcon size={18} className="shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <InfoNote testId="mic-default-only">{t('mic.default_only')}</InfoNote>
      )}

      {failed ? (
        <InfoNote tone="warning" testId="mic-test-failed">
          {failed}
        </InfoNote>
      ) : (
        <>
          <p className="text-sm text-ink-2">{t('mic.test_hint')}</p>
          <LevelMeter level={level} testId="mic-test-level" />
          <p className="text-xs text-muted">{t('mic.not_hearing')}</p>
        </>
      )}
      {canChoose && <p className="text-xs text-muted">{t('mic.privacy')}</p>}

      <button
        type="button"
        onClick={onClose}
        data-testid="mic-settings-done"
        className="inline-flex min-h-touch items-center justify-center rounded-full bg-green px-6 font-semibold text-white"
      >
        {t('mic.done')}
      </button>
    </section>
  );
}
