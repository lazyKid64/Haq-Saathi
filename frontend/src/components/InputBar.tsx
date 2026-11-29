import { useEffect, useRef, useState } from 'react';
import { useMicDevices } from '../hooks/useMicDevices';
import { useVoiceCapture, type CaptureError } from '../hooks/useVoiceCapture';
import { canRecord } from '../lib/recorder';
import { useVoice } from '../hooks/voiceContext';
import { useI18n } from '../i18n/context';
import { ErrorBanner } from './ErrorBanner';
import { InfoNote } from './InfoNote';
import { KeyboardIcon, MicIcon, SendIcon } from './icons';
import { MicButton, type MicState } from './MicButton';
import { LevelMeter, MicSettings } from './MicSettings';
import { TranscriptCard } from './TranscriptCard';

export type InputMode = 'mic' | 'keyboard';

/** The user's last chosen input mode, kept for the session across steps. */
let preferredMode: InputMode = 'mic';

interface InputBarProps {
  /** Same callback for speech and typed text. */
  onSubmit: (text: string, meta?: { via: 'voice' | 'keyboard'; durationMs?: number }) => void;
  /** Parent is working on the answer (shows spinner, blocks input). */
  processing?: boolean;
  placeholder?: string;
  /** Compact = 72px mic for bottom bars. */
  compact?: boolean;
  /** Label under the mic while idle. */
  idleLabel?: string;
  /**
   * One slim row (mic · status · speak/write · mic settings) for chat screens,
   * so the conversation above keeps most of the screen.
   */
  dense?: boolean;
}

const ERROR_KEY: Record<CaptureError, string> = {
  'no-speech': 'speak.no_speech',
  'audio-capture': 'voice.audio_capture',
  'not-allowed': 'voice.mic_denied',
  network: 'voice.network',
  'language-not-supported': 'voice.lang_unsupported',
  unknown: 'speak.no_speech',
  'stt-failed': 'voice.stt_failed',
};

/** Errors that mean voice can't work here at all → switch to keyboard at once. */
const FATAL: CaptureError[] = ['not-allowed', 'audio-capture', 'language-not-supported'];

/**
 * Mic ⇄ keyboard input. Mic mode: giant mic + live transcript. Keyboard mode:
 * plain textarea (works with Wispr Flow / any voice keyboard — no interception)
 * + send. After 2 failed voice attempts, switches to keyboard automatically.
 */
export function InputBar({
  onSubmit,
  processing,
  placeholder,
  compact,
  idleLabel,
  dense,
}: InputBarProps) {
  const { t, language } = useI18n();
  const voice = useVoice();
  const failuresRef = useRef(0);
  const startedRef = useRef(0);
  const [note, setNote] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [mode, setModeState] = useState<InputMode>(preferredMode);
  const setMode = (m: InputMode) => {
    preferredMode = m;
    setModeState(m);
  };

  const mics = useMicDevices();
  const [micPanel, setMicPanel] = useState(false);
  const stt = useVoiceCapture({
    lang: language.code,
    sttLang: language.stt,
    deviceId: mics.selected,
    onSwitched: () => {
      setNote(t('voice.switched_server'));
      // Carry straight on with the backup engine (it is active on the next render).
      window.setTimeout(() => sttRef.current?.start(), 0);
    },
    onStart: () => {
      startedRef.current = Date.now();
      voice.cancel();
    },
    onFinal: (heard) => {
      failuresRef.current = 0;
      onSubmit(heard, { via: 'voice', durationMs: Date.now() - startedRef.current });
    },
    // Each failed attempt is reported exactly once.
    onError: (err) => {
      if (FATAL.includes(err)) {
        setMode('keyboard');
        setNote(t(ERROR_KEY[err]));
        return;
      }
      failuresRef.current += 1;
      if (failuresRef.current >= 2) {
        setMode('keyboard');
        setNote(t('speak.switched_keyboard'));
      }
    },
  });

  const sttRef = useRef(stt);
  sttRef.current = stt;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const effectiveMode: InputMode = stt.supported ? mode : 'keyboard';

  useEffect(() => {
    if (effectiveMode === 'keyboard' && mode === 'keyboard')
      textareaRef.current?.focus({ preventScroll: true });
  }, [effectiveMode, mode]);

  const micState: MicState =
    processing || stt.status === 'transcribing'
      ? 'processing'
      : stt.status === 'listening'
        ? 'listening'
        : stt.status === 'error'
          ? 'error'
          : 'idle';

  const toggleMic = () => {
    if (stt.status === 'listening') stt.stop();
    else if (stt.status !== 'transcribing') {
      setNote(null);
      setMicPanel(false);
      stt.start();
    }
  };

  const send = () => {
    const v = text.trim();
    if (!v || processing) return;
    onSubmit(v, { via: 'keyboard' });
    setText('');
  };

  const showSttError =
    effectiveMode === 'mic' && stt.status === 'error' && stt.error && !FATAL.includes(stt.error);

  const statusText =
    micState === 'listening'
      ? t('speak.listening')
      : stt.status === 'transcribing'
        ? t('speak.transcribing')
        : micState === 'processing'
          ? t('speak.processing')
          : (idleLabel ?? t('speak.tap_to_speak'));
  const sttErrorText =
    stt.error === 'stt-failed' || stt.error === 'network'
      ? t(ERROR_KEY[stt.error])
      : `${t('speak.no_speech')} — ${t('speak.tip_close')}`;
  const sendButton = (size: string, icon: number) => (
    <button
      type="button"
      onClick={send}
      disabled={processing || !text.trim()}
      aria-label={t('common.send')}
      data-testid="send-button"
      className={`inline-flex ${size} shrink-0 items-center justify-center rounded-full bg-saffron text-ink shadow-soft disabled:opacity-50`}
    >
      {processing ? (
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink border-t-transparent" />
      ) : (
        <SendIcon size={icon} className="rtl:-scale-x-100" />
      )}
    </button>
  );

  if (dense) {
    return (
      <div className="flex w-full flex-col gap-2" data-testid="input-bar" data-mode={effectiveMode}>
        {!stt.supported && (
          <InfoNote testId="stt-unavailable">{t('voice.stt_unavailable')}</InfoNote>
        )}
        {note && (
          <InfoNote tone="warning" testId="input-note">
            {note}
          </InfoNote>
        )}
        {micPanel && (
          <MicSettings
            devices={mics.devices}
            selected={mics.selected}
            onSelect={mics.setSelected}
            onRefresh={() => void mics.refresh()}
            canChoose={stt.serverOk}
            onClose={() => setMicPanel(false)}
          />
        )}
        {showSttError && <ErrorBanner message={sttErrorText} />}
        {effectiveMode === 'mic' && (stt.transcript || micState === 'listening') && (
          <TranscriptCard
            label={t('speak.transcript_label')}
            text={stt.transcript}
            interim={stt.interim}
          />
        )}

        <div className="flex w-full items-center gap-2">
          {effectiveMode === 'mic' ? (
            <>
              <MicButton state={micState} onClick={toggleMic} size={56} />
              <div className="min-w-0 flex-1">
                <p
                  className="break-words text-sm font-semibold leading-snug text-ink-2"
                  aria-live="polite"
                >
                  {statusText}
                </p>
                {stt.engine === 'server' && micState === 'listening' && (
                  <LevelMeter level={stt.level} testId="mic-level" />
                )}
              </div>
            </>
          ) : (
            <>
              <textarea
                ref={textareaRef}
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={placeholder ?? t('speak.placeholder')}
                aria-label={placeholder ?? t('speak.placeholder')}
                data-testid="text-input"
                disabled={processing}
                className="min-h-[48px] min-w-0 flex-1 resize-none rounded-2xl border-2 border-green/60 bg-cream px-3 py-2.5 text-base leading-snug text-ink placeholder:text-muted focus:border-green focus:outline-none"
              />
              {sendButton('h-12 w-12', 22)}
            </>
          )}

          {stt.supported && (
            <div
              role="group"
              className="inline-flex shrink-0 rounded-full bg-stone p-0.5"
              aria-label={`${t('common.speak')} / ${t('common.write')}`}
            >
              {(['mic', 'keyboard'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={effectiveMode === m}
                  aria-label={m === 'mic' ? t('common.speak') : t('common.write')}
                  title={m === 'mic' ? t('common.speak') : t('common.write')}
                  data-testid={`mode-${m}`}
                  onClick={() => {
                    if (m === 'keyboard' && stt.status === 'listening') stt.reset();
                    setMode(m);
                  }}
                  className={`inline-flex min-h-touch min-w-touch items-center justify-center rounded-full ${
                    effectiveMode === m ? 'bg-white text-green shadow-soft' : 'text-muted'
                  }`}
                >
                  {m === 'mic' ? <MicIcon size={20} /> : <KeyboardIcon size={20} />}
                </button>
              ))}
            </div>
          )}
          {effectiveMode === 'mic' && canRecord() && micState === 'idle' && !micPanel && (
            <button
              type="button"
              data-testid="mic-settings-open"
              onClick={() => setMicPanel(true)}
              aria-label={t('mic.settings')}
              title={t('mic.settings')}
              className="inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-full border border-border text-green"
            >
              <SettingsIcon />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex w-full flex-col items-center gap-4 framed:gap-2"
      data-testid="input-bar"
      data-mode={effectiveMode}
    >
      {stt.supported && (
        <div
          role="group"
          className="inline-flex rounded-full bg-stone p-1"
          aria-label={`${t('common.speak')} / ${t('common.write')}`}
        >
          {(['mic', 'keyboard'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={effectiveMode === m}
              data-testid={`mode-${m}`}
              onClick={() => {
                if (m === 'keyboard' && stt.status === 'listening') stt.reset();
                setMode(m);
              }}
              className={`inline-flex min-h-touch items-center gap-2 rounded-full px-4 text-sm font-semibold ${
                effectiveMode === m ? 'bg-white text-green shadow-soft' : 'text-muted'
              }`}
            >
              {m === 'mic' ? <MicIcon size={18} /> : <KeyboardIcon size={18} />}
              {m === 'mic' ? t('common.speak') : t('common.write')}
            </button>
          ))}
        </div>
      )}

      {!stt.supported && <InfoNote testId="stt-unavailable">{t('voice.stt_unavailable')}</InfoNote>}
      {note && (
        <InfoNote tone="warning" testId="input-note">
          {note}
        </InfoNote>
      )}

      {effectiveMode === 'mic' ? (
        <>
          <MicButton state={micState} onClick={toggleMic} size={compact ? 72 : 124} />
          <p className="text-center text-base font-semibold text-ink-2" aria-live="polite">
            {micState === 'listening'
              ? t('speak.listening')
              : stt.status === 'transcribing'
                ? t('speak.transcribing')
                : micState === 'processing'
                  ? t('speak.processing')
                  : (idleLabel ?? t('speak.tap_to_speak'))}
          </p>
          {stt.engine === 'server' && micState === 'listening' && (
            <div className="w-full max-w-[240px]">
              <LevelMeter level={stt.level} testId="mic-level" />
            </div>
          )}
          {canRecord() && micState === 'idle' && !micPanel && (
            <button
              type="button"
              data-testid="mic-settings-open"
              onClick={() => setMicPanel(true)}
              className="inline-flex min-h-touch items-center gap-2 rounded-full px-4 text-sm font-semibold text-green underline underline-offset-2"
            >
              <MicIcon size={16} />
              {t('mic.settings')}
            </button>
          )}
          {micPanel && (
            <MicSettings
              devices={mics.devices}
              selected={mics.selected}
              onSelect={mics.setSelected}
              onRefresh={() => void mics.refresh()}
              canChoose={stt.serverOk}
              onClose={() => setMicPanel(false)}
            />
          )}
          {showSttError && (
            <ErrorBanner
              message={
                stt.error === 'stt-failed' || stt.error === 'network'
                  ? t(ERROR_KEY[stt.error])
                  : `${t('speak.no_speech')} — ${t('speak.tip_close')}`
              }
            />
          )}
          {(stt.transcript || micState === 'listening') && (
            <TranscriptCard
              label={t('speak.transcript_label')}
              text={stt.transcript}
              interim={stt.interim}
            />
          )}
        </>
      ) : (
        <div className="flex w-full items-end gap-3">
          <textarea
            ref={textareaRef}
            rows={compact ? 2 : 4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder ?? t('speak.placeholder')}
            aria-label={placeholder ?? t('speak.placeholder')}
            data-testid="text-input"
            disabled={processing}
            className="min-w-0 flex-1 resize-none rounded-2xl border-2 border-green/60 bg-cream px-4 py-3 text-lg leading-snug text-ink placeholder:text-muted focus:border-green focus:outline-none"
          />
          <button
            type="button"
            onClick={send}
            disabled={processing || !text.trim()}
            aria-label={t('common.send')}
            data-testid="send-button"
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-saffron text-ink shadow-soft disabled:opacity-50"
          >
            {processing ? (
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink border-t-transparent" />
            ) : (
              <SendIcon size={26} className="rtl:-scale-x-100" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}

/** "Microphone settings" (sliders) icon for the slim chat bar. */
function SettingsIcon() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  );
}
