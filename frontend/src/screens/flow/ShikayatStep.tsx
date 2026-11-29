import { useEffect, useRef, useState } from 'react';
import { AppHeader } from '../../components/AppHeader';
import { ChatBubble } from '../../components/ChatBubble';
import { ErrorBanner, Toast } from '../../components/ErrorBanner';
import { CopyIcon, DownloadIcon, PlayIcon, SpinnerIcon } from '../../components/icons';
import { InputBar } from '../../components/InputBar';
import { ReplayButton } from '../../components/ReplayButton';
import { useVoice } from '../../hooks/voiceContext';
import { useI18n } from '../../i18n/context';
import { ApiError, downloadPdf, draftComplaint, type ComplaintResult } from '../../services/api';

type Stage = 'listen' | 'district' | 'village' | 'drafting' | 'preview';

interface Line {
  id: number;
  from: 'app' | 'user';
  text: string;
  voiceMs?: number;
}

function VoiceNote({
  text,
  ms,
  onPlay,
  label,
}: {
  text: string;
  ms?: number;
  onPlay: () => void;
  label: string;
}) {
  const secs = ms ? Math.max(1, Math.round(ms / 1000)) : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPlay}
          aria-label={label}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green text-white"
        >
          <PlayIcon size={18} className="rtl:-scale-x-100" />
        </button>
        <span aria-hidden="true" className="flex h-8 flex-1 items-center gap-[3px]">
          {[8, 14, 22, 12, 26, 18, 10, 24, 16, 9, 20, 13, 7, 17, 11].map((h, i) => (
            <span key={i} className="w-[3px] rounded-full bg-green/60" style={{ height: h }} />
          ))}
        </span>
        {secs && (
          <span className="shrink-0 text-xs font-semibold tabular-nums text-muted">
            0:{String(secs).padStart(2, '0')}
          </span>
        )}
      </div>
      <p className="break-words">{text}</p>
    </div>
  );
}

/** Shikayat: speak a complaint → formal letter in your language + English → PDF / copy. */
export function ShikayatStep({
  name,
  district: knownDistrict,
  village: knownVillage,
  onBack,
  onLanguage,
  demo,
}: {
  name: string | null;
  district: string | null;
  village: string | null;
  onBack: () => void;
  onLanguage: () => void;
  demo?: boolean;
}) {
  const { t, lang, language, ready } = useI18n();
  const voice = useVoice();
  const [stage, setStage] = useState<Stage>('listen');
  const [lines, setLines] = useState<Line[]>([]);
  const [complaint, setComplaint] = useState('');
  const [district, setDistrict] = useState<string | null>(knownDistrict);
  const [village, setVillage] = useState<string | null>(knownVillage);
  const [letter, setLetter] = useState<ComplaintResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const seq = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);

  const say = (text: string) => {
    setLines((l) => [...l, { id: ++seq.current, from: 'app', text }]);
    voice.speak(text);
  };

  // Greet once the locale has loaded (never in the English fallback).
  const greeted = useRef(false);
  useEffect(() => {
    if (!ready || greeted.current) return;
    greeted.current = true;
    say(t('shikayat.prompt'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- greet once
  }, [ready]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [lines.length, stage]);

  const draft = async (text: string, d: string | null, v: string | null) => {
    setStage('drafting');
    setError(null);
    try {
      const r = await draftComplaint({
        transcript: text,
        lang,
        profile: { name },
        district: d ?? undefined,
        village: v ?? undefined,
      });
      setLetter(r);
      setStage('preview');
      voice.speak(`${t('shikayat.spoken_ready')} ${r.summaryLocal}`);
    } catch (err) {
      setError(t(err instanceof ApiError ? err.messageKey : 'error.generic'));
      setStage('village');
    }
  };

  // Ask district, then village (both optional), then draft.
  const next = (text: string, d: string | null, v: string | null, from: Stage) => {
    if (from === 'listen' && !d) {
      setStage('district');
      say(t('shikayat.ask_district'));
    } else if ((from === 'listen' || from === 'district') && !v) {
      setStage('village');
      say(t('shikayat.ask_village'));
    } else void draft(text, d, v);
  };

  const onInput = (text: string, meta?: { via: 'voice' | 'keyboard'; durationMs?: number }) => {
    setLines((l) => [
      ...l,
      {
        id: ++seq.current,
        from: 'user',
        text,
        voiceMs: meta?.via === 'voice' ? meta.durationMs : undefined,
      },
    ]);
    if (stage === 'listen') {
      setComplaint(text);
      next(text, district, village, 'listen');
    } else if (stage === 'district') {
      setDistrict(text);
      next(complaint, text, village, 'district');
    } else if (stage === 'village') {
      setVillage(text);
      next(complaint, district, text, 'village');
    }
  };

  const skip = () => {
    if (stage === 'district') next(complaint, null, village, 'district');
    else if (stage === 'village') void draft(complaint, district, null);
  };

  const copy = async () => {
    if (!letter) return;
    const text = `${letter.letterLocal}\n\n———\n\n${letter.letterEnglish}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for non-secure contexts / older browsers.
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setToast(t('shikayat.copied'));
    window.setTimeout(() => setToast(null), 2000);
  };

  const download = async () => {
    if (!letter) return;
    setDownloading(true);
    setError(null);
    try {
      await downloadPdf({
        type: 'complaint',
        lang,
        letterLocal: letter.letterLocal,
        letterEnglish: lang === 'en' ? undefined : letter.letterEnglish,
      });
    } catch (err) {
      setError(t(err instanceof ApiError ? err.messageKey : 'error.pdf_failed'));
    } finally {
      setDownloading(false);
    }
  };

  const inputStage = stage === 'listen' || stage === 'district' || stage === 'village';

  return (
    <div
      className="flex min-h-[var(--app-h)] flex-col framed:h-[var(--app-h)] framed:min-h-0"
      data-testid="shikayat"
      data-stage={stage}
    >
      <AppHeader
        variant="shikayat"
        title={t('shikayat.title')}
        subtitle={t('shikayat.subtitle')}
        onBack={onBack}
        onLanguage={onLanguage}
        demo={demo}
      />
      <main className="flex flex-1 flex-col gap-3 px-4 py-4 framed:min-h-0 framed:overflow-y-auto">
        {lines.map((l) => (
          <ChatBubble key={l.id} from={l.from}>
            {l.from === 'user' && l.voiceMs !== undefined ? (
              <VoiceNote
                text={l.text}
                ms={l.voiceMs}
                label={t('common.replay')}
                onPlay={() => voice.speak(l.text)}
              />
            ) : (
              l.text
            )}
          </ChatBubble>
        ))}
        {stage === 'listen' && lines.length <= 1 && (
          <p className="break-words px-1 text-sm text-muted">{t('shikayat.example')}</p>
        )}

        {stage === 'drafting' && (
          <div
            className="flex items-center gap-3 rounded-card bg-white p-4 text-ink-2 shadow-soft"
            role="status"
          >
            <SpinnerIcon size={22} />
            <span>{t('shikayat.drafting')}</span>
          </div>
        )}

        {stage === 'preview' && letter && (
          <section
            className="flex flex-col gap-3 rounded-card border-[2.5px] border-shikayat/40 bg-white p-4 shadow-soft"
            data-testid="letter-preview"
          >
            <h2 className="break-words text-lg font-extrabold text-shikayat">
              {t('shikayat.preview_title', { language: language.native })}
            </h2>
            <div
              className="max-h-[22rem] overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-stone p-3 text-base leading-relaxed text-ink"
              data-testid="letter-local"
            >
              {letter.letterLocal}
            </div>
            {lang !== 'en' && (
              <details className="rounded-2xl bg-stone p-3">
                <summary className="flex min-h-touch cursor-pointer items-center font-semibold text-ink-2">
                  English
                </summary>
                <div
                  className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink"
                  dir="ltr"
                  lang="en"
                  data-testid="letter-english"
                >
                  {letter.letterEnglish}
                </div>
              </details>
            )}
            <ReplayButton
              text={`${t('shikayat.spoken_ready')} ${letter.summaryLocal}`}
              className="self-start"
            />
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={download}
                disabled={downloading}
                data-testid="complaint-download"
                className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-shikayat px-4 font-extrabold text-white shadow-soft disabled:opacity-70"
              >
                {downloading ? <SpinnerIcon size={22} /> : <DownloadIcon size={22} />}
                <span className="break-words">{t('shikayat.download')}</span>
              </button>
              <button
                type="button"
                onClick={copy}
                data-testid="complaint-copy"
                className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full border-[2.5px] border-shikayat bg-white px-4 font-extrabold text-shikayat"
              >
                <CopyIcon size={22} />
                <span className="break-words">{t('shikayat.copy')}</span>
              </button>
            </div>
          </section>
        )}

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        <div ref={endRef} />
      </main>

      {inputStage && (
        <div className="sticky bottom-0 flex flex-col items-center gap-1 border-t border-border bg-white/95 px-3 py-2 backdrop-blur">
          <InputBar
            compact
            dense
            onSubmit={onInput}
            placeholder={stage === 'listen' ? t('shikayat.example') : undefined}
          />
          {stage !== 'listen' && (
            <button
              type="button"
              onClick={skip}
              data-testid="shikayat-skip"
              className="min-h-touch px-4 text-base font-semibold text-muted underline underline-offset-4"
            >
              {t('common.skip')}
            </button>
          )}
        </div>
      )}
      {toast && <Toast message={toast} />}
    </div>
  );
}
