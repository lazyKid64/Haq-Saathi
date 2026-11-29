import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useI18n } from '../../i18n/context';
import { getLanguage, type LangCode } from '../../i18n/languages';
import { formatValue } from '../../lib/formatValue';
import { ApiError, checkEligibility, extract, getSchemes } from '../../services/api';
import type { ProfileField } from '../../services/types';
import { Icon, MicIcon, SendIcon, SpinnerIcon } from '../icons';

type Status = 'idle' | 'listening' | 'thinking' | 'done' | 'error';

interface Outcome {
  text: string;
  chips: string[];
  schemes: Array<{ id: string; icon: string; name: string }>;
  stillToAsk: number;
}

/** Fields worth showing as "we heard" chips, in this order. */
const SHOW: ProfileField[] = [
  'name',
  'age',
  'marital_status',
  'gender',
  'children_count',
  'land_value',
  'has_bpl_card',
  'has_ration_card',
  'has_lpg_connection',
  'house_type',
  'is_rural',
  'state',
];

/**
 * "Try it right here": one sentence (voice or typed) → the real extraction and
 * eligibility APIs → chips + schemes on the landing page. "Continue" carries the
 * sentence into the app (in memory only, via router state).
 */
export function TryIt() {
  const { t, lang, chosen, setLang } = useI18n();
  const navigate = useNavigate();
  // Landing default is Hindi (also understands Hinglish and English).
  const tryLang: LangCode = chosen ? lang : 'hi';
  const [status, setStatus] = useState<Status>('idle');
  const [typed, setTyped] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (text: string) => {
    const said = text.trim();
    if (!said) return;
    setStatus('thinking');
    setError(null);
    try {
      const [r, schemes] = await Promise.all([extract(said, tryLang), getSchemes()]);
      const e = await checkEligibility(r.profile);
      const chips = SHOW.filter((f) => r.profile[f] !== null && r.profile[f] !== undefined).map(
        (f) => `${t(`field.${f}`)}: ${formatValue(f, r.profile[f], t, r.profile)}`,
      );
      setOutcome({
        text: said,
        chips,
        schemes: e.eligible
          .map((id) => schemes.find((s) => s.id === id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s))
          .map((s) => ({ id: s.id, icon: s.icon, name: t(s.nameKey) })),
        stillToAsk: e.undecided.length,
      });
      setStatus('done');
    } catch (err) {
      setError(t(err instanceof ApiError ? err.messageKey : 'error.generic'));
      setStatus('error');
    }
  };

  const stt = useSpeechRecognition({
    lang: getLanguage(tryLang)!.stt,
    onStart: () => setStatus('listening'),
    onFinal: (text) => void run(text),
    onError: () => {
      setStatus('idle');
      setError('Couldn’t hear you — type the sentence below instead.');
    },
  });

  const continueInApp = () => {
    if (!outcome) return;
    if (!chosen) setLang(tryLang);
    navigate('/app', { state: { transcript: outcome.text, lang: tryLang } });
  };

  const listening = status === 'listening' || stt.status === 'listening';

  return (
    <div
      className="mt-7 max-w-xl rounded-card-lg border border-white/70 bg-white/85 p-4 shadow-[0_18px_40px_-18px_rgba(20,60,35,0.35)] backdrop-blur-md"
      data-testid="try-it"
    >
      <div className="flex items-center gap-4">
        {
          <button
            type="button"
            onClick={() => {
              if (!stt.supported) {
                setError(
                  'Speaking isn’t available in this browser — type the sentence below instead.',
                );
                return;
              }
              if (listening) stt.stop();
              else stt.start();
            }}
            disabled={status === 'thinking'}
            aria-label={listening ? 'Stop listening' : 'Speak one sentence about yourself'}
            aria-pressed={listening}
            className={`relative inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-white shadow-halo disabled:opacity-70 ${listening ? 'bg-green-dark' : 'bg-green'}`}
          >
            {listening && (
              <span
                aria-hidden="true"
                className="absolute -inset-2 rounded-full bg-saffron/30 motion-safe:animate-halo"
              />
            )}
            {status === 'thinking' ? (
              <SpinnerIcon size={28} />
            ) : (
              <MicIcon size={30} className="relative" />
            )}
          </button>
        }
        <div className="min-w-0">
          <p className="text-lg font-extrabold leading-tight">Try it right here — tap and speak</p>
          <p className="mt-0.5 text-sm text-muted">
            One sentence, e.g.{' '}
            <span lang="hi-Latn">“Main Sunita hoon, vidhwa hoon, umar 45, BPL card hai…”</span>
          </p>
        </div>
      </div>

      {(listening || stt.transcript) && status !== 'done' && (
        <p
          className="mt-3 rounded-2xl border-2 border-dashed border-green/50 bg-green-tint px-3 py-2 text-base"
          aria-live="polite"
        >
          {stt.transcript || '…'}
        </p>
      )}

      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(typed);
        }}
      >
        <label htmlFor="try-text" className="sr-only">
          Or type one sentence about yourself
        </label>
        <input
          id="try-text"
          data-testid="try-input"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="…or type it here"
          className="min-h-touch min-w-0 flex-1 rounded-full border-2 border-border bg-cream px-4 text-base focus:border-green focus:outline-none"
        />
        <button
          type="submit"
          data-testid="try-send"
          disabled={!typed.trim() || status === 'thinking'}
          aria-label="Check my schemes"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-saffron text-ink disabled:opacity-50"
        >
          <SendIcon size={22} />
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      {status === 'done' && outcome && (
        <div
          className="mt-4 border-t border-border pt-4"
          data-testid="try-result"
          aria-live="polite"
        >
          {outcome.chips.length > 0 && (
            <>
              <p className="text-xs font-bold uppercase tracking-wider text-muted">We heard</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {outcome.chips.map((c, i) => (
                  <span
                    key={c}
                    className="rounded-full bg-green-soft px-3 py-1 text-sm font-bold text-green-dark motion-safe:animate-rise"
                    style={{ animationDelay: `${i * 80}ms`, animationFillMode: 'backwards' }}
                  >
                    {c}
                  </span>
                ))}
              </div>
            </>
          )}
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-muted">
            {outcome.schemes.length ? 'You may qualify for' : 'A few quick questions will tell'}
          </p>
          {outcome.schemes.length > 0 && (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {outcome.schemes.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center gap-2 rounded-2xl bg-cream px-3 py-2 font-bold"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-green-tint text-green">
                    <Icon name={s.icon} size={18} />
                  </span>
                  {s.name}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-sm text-ink-2">
            {outcome.stillToAsk > 0
              ? `${outcome.stillToAsk} more scheme${outcome.stillToAsk > 1 ? 's' : ''} need a quick question or two.`
              : 'Final decision rests with the government office.'}
          </p>
          <button
            type="button"
            onClick={continueInApp}
            data-testid="try-continue"
            className="mt-3 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-green px-6 font-extrabold text-white shadow-soft hover:bg-green-dark"
          >
            Continue in the app <SendIcon size={20} className="rtl:-scale-x-100" />
          </button>
        </div>
      )}
    </div>
  );
}
