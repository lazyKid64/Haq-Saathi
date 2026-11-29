import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ChatBubble } from '../components/ChatBubble';
import { ErrorBanner } from '../components/ErrorBanner';
import { InfoNote } from '../components/InfoNote';
import { InputBar } from '../components/InputBar';
import { LanguagePicker } from '../components/LanguagePicker';
import { ProgressBar } from '../components/ProgressBar';
import { PromptCard } from '../components/PromptCard';
import { useHealth } from '../hooks/useHealth';
import { useVoice } from '../hooks/voiceContext';
import { useI18n } from '../i18n/context';
import { isLangCode, type LangCode } from '../i18n/languages';
import { formatValue } from '../lib/formatValue';
import { ApiError, checkEligibility, extract, getSchemes, type PdfField } from '../services/api';
import {
  emptyProfile,
  type Confidence,
  type Conflict,
  type EligibilityResult,
  type FieldValue,
  type Profile,
  type ProfileField,
  type SchemeInfo,
  type Terms,
} from '../services/types';
import {
  nextQuestion,
  remainingQuestions,
  skippedUndecided,
  type Question,
} from '../state/followup';
import { buildReadback, type ReadbackField } from '../state/readback';
import { FollowupStep, type Answer } from './flow/FollowupStep';
import { ReadbackStep } from './flow/ReadbackStep';
import { ResultsStep } from './flow/ResultsStep';
import { DoneStep } from './flow/DoneStep';
import { ShikayatStep } from './flow/ShikayatStep';
import { track } from '../services/metrics';

type Step = 'language' | 'speak' | 'followup' | 'results' | 'readback' | 'done' | 'shikayat';

/**
 * The whole app flow on one route (shared state):
 * language → speak → follow-up → results → read-back → done.
 * Nothing is stored beyond this page's memory.
 */
export default function AppFlowScreen() {
  const { t, chosen, setLang, ready, lang } = useI18n();
  const voice = useVoice();
  const health = useHealth();

  const [step, setStep] = useState<Step>(chosen ? 'speak' : 'language');
  const [returnTo, setReturnTo] = useState<Step>('speak');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);

  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [confidence, setConfidence] = useState<Confidence>({});
  const [terms, setTerms] = useState<Terms>({});
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [elig, setElig] = useState<EligibilityResult | null>(null);
  const [skipped, setSkipped] = useState<Set<ProfileField>>(new Set());
  const [forced, setForced] = useState<ProfileField | null>(null);
  const [asked, setAsked] = useState(0);

  const [schemes, setSchemes] = useState<SchemeInfo[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Map<ProfileField, FieldValue>>(new Map());
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [doneFields, setDoneFields] = useState<PdfField[]>([]);
  const advanceSeq = useRef(0);
  /** Synchronous guard: state updates are async, so two taps in one tick both see busy=false. */
  const answering = useRef(false);
  const [shikayatFrom, setShikayatFrom] = useState<Step>('speak');
  const firstUtteranceAt = useRef(0);
  const location = useLocation();
  const navigate = useNavigate();
  const handoff = useRef(false);
  const sessionTracked = useRef(false);

  // Anonymous counters: one session per page load, once a language is known.
  useEffect(() => {
    if (chosen && !sessionTracked.current) {
      sessionTracked.current = true;
      track({ type: 'session_start', lang });
    }
  }, [chosen, lang]);

  useEffect(() => {
    getSchemes()
      .then(setSchemes)
      .catch(() => setError('error.network'));
  }, []);

  // Speak step prompt once the locale has loaded.
  useEffect(() => {
    if (step === 'speak' && ready) voice.speak(t('speak.prompt'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per step/language
  }, [step, ready, lang]);

  const question: Question | null = useMemo(() => {
    if (forced) return { kind: 'field', field: forced };
    return nextQuestion(elig, conflicts, skipped);
  }, [forced, elig, conflicts, skipped]);

  /** Re-check eligibility and go to the next question or the results. */
  const advance = async (p: Profile, c: Conflict[], sk: Set<ProfileField>) => {
    const my = ++advanceSeq.current;
    setBusy(true);
    setError(null);
    try {
      const e = await checkEligibility(p);
      if (my !== advanceSeq.current) return;
      setElig(e);
      setStep(nextQuestion(e, c, sk) ? 'followup' : 'results');
    } catch (err) {
      setError(err instanceof ApiError ? err.messageKey : 'error.generic');
    } finally {
      if (my === advanceSeq.current) {
        setBusy(false);
        answering.current = false;
      }
    }
  };

  const onSpeak = (text: string) => speakIn(text, lang);

  /** Extract from one utterance in a given language, then move on. */
  const speakIn = async (text: string, inLang: LangCode) => {
    if (!firstUtteranceAt.current) firstUtteranceAt.current = Date.now();
    setSaid(text);
    setBusy(true);
    setError(null);
    try {
      const r = await extract(text, inLang, hasAny(profile) ? profile : undefined);
      setProfile(r.profile);
      setConfidence((c) => ({ ...c, ...r.confidence }));
      setTerms((tm) => ({ ...tm, ...r.originalTerms }));
      setConflicts(r.conflicts);
      await advance(r.profile, r.conflicts, skipped);
    } catch (err) {
      setError(err instanceof ApiError ? err.messageKey : 'error.generic');
      setBusy(false);
    }
  };

  // Arrived from the landing page's "Try it" card: continue with that sentence.
  // (Router state lives in memory only; it's cleared so a refresh doesn't resend.)
  useEffect(() => {
    const st = location.state as { transcript?: string; lang?: string } | null;
    if (handoff.current || !st?.transcript) return;
    handoff.current = true;
    const l = isLangCode(st.lang) ? st.lang : lang;
    if (l !== lang) setLang(l);
    navigate(location.pathname, { replace: true, state: null });
    setStep('speak');
    void speakIn(st.transcript, l);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on arrival
  }, []);

  const applyAnswer = (field: ProfileField, a: Answer) => {
    // Ignore double taps while the previous answer is still being processed.
    if (busy || answering.current) return;
    answering.current = true;
    const p: Profile = { ...profile, [field]: a.value };
    const conf: Confidence = { ...confidence, [field]: a.confidence };
    for (const [k, v] of Object.entries(a.related ?? {})) {
      if (v !== null && v !== undefined) {
        (p as Record<string, FieldValue>)[k] = v as FieldValue;
        conf[k as ProfileField] = a.confidence;
      }
    }
    const tm = a.heard ? { ...terms, [field]: a.heard } : terms;
    const c = conflicts.filter((x) => x.field !== field);
    setProfile(p);
    setConfidence(conf);
    setTerms(tm);
    setConflicts(c);
    setForced(null);
    setAsked((n) => n + 1);
    void advance(p, c, skipped);
  };

  const skip = (field: ProfileField) => {
    if (busy || answering.current) return;
    answering.current = true;
    const sk = new Set(skipped).add(field);
    const c = conflicts.filter((x) => x.field !== field);
    setSkipped(sk);
    setConflicts(c);
    setForced(null);
    setAsked((n) => n + 1);
    void advance(profile, c, sk);
  };

  const startReadback = (id: string) => {
    setActive(id);
    setStep('readback');
  };

  const activeScheme = schemes.find((s) => s.id === active) ?? null;
  const readbackInitial = useMemo(() => {
    if (!activeScheme) return [];
    return buildReadback(activeScheme.formFields, profile, confidence, terms).map((f) =>
      // Already confirmed for an earlier scheme with the same value → don't ask again.
      confirmed.has(f.key) && confirmed.get(f.key) === f.value
        ? { ...f, status: 'confirmed' as const }
        : f,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snapshot when a scheme starts
  }, [activeScheme?.id]);

  const finishReadback = (fields: ReadbackField[]) => {
    if (!activeScheme) return;
    const p = { ...profile };
    const m = new Map(confirmed);
    for (const f of fields) {
      (p as Record<string, FieldValue>)[f.key] = f.value;
      m.set(f.key, f.value);
    }
    setProfile(p);
    setConfirmed(m);
    setCompleted((s) => new Set(s).add(activeScheme.id));
    setDoneFields(fields.map((f) => ({ key: f.key, value: formatValue(f.key, f.value, t, p) })));
    setStep('done');
  };

  const eligibleSchemes = (elig?.eligible ?? [])
    .map((id) => schemes.find((s) => s.id === id))
    .filter((s): s is SchemeInfo => Boolean(s));
  const undecided = skippedUndecided(elig, skipped)
    .map((u) => ({ scheme: schemes.find((s) => s.id === u.id)!, field: u.field }))
    .filter((u) => u.scheme);
  const nextScheme = eligibleSchemes.find((s) => !completed.has(s.id) && s.id !== active) ?? null;

  const openLanguage = () => {
    setReturnTo(step === 'language' ? 'speak' : step);
    setStep('language');
  };
  const pickLanguage = (code: LangCode) => {
    track({ type: 'language_selected', lang: code });
    setLang(code);
    setStep(returnTo);
  };
  const openShikayat = () => {
    setShikayatFrom(step === 'shikayat' || step === 'language' ? 'speak' : step);
    setStep('shikayat');
  };
  const complaintEntry = step === 'language' ? undefined : openShikayat;

  const startOver = () => {
    firstUtteranceAt.current = 0;
    setProfile(emptyProfile());
    setConfidence({});
    setTerms({});
    setConflicts([]);
    setElig(null);
    setSkipped(new Set());
    setAsked(0);
    setConfirmed(new Map());
    setCompleted(new Set());
    setSaid(null);
    setActive(null);
    setStep('speak');
  };

  if (step === 'shikayat') {
    return (
      <div className="mx-auto max-w-[480px]">
        <ShikayatStep
          name={typeof profile.name === 'string' ? profile.name : null}
          district={typeof profile.district === 'string' ? profile.district : null}
          village={typeof profile.village === 'string' ? profile.village : null}
          onBack={() => setStep(shikayatFrom)}
          onLanguage={openLanguage}
          demo={health?.mock}
        />
      </div>
    );
  }

  if (step === 'readback' && activeScheme) {
    return (
      <div className="mx-auto max-w-[480px]">
        <ReadbackStep
          key={activeScheme.id}
          scheme={activeScheme}
          initial={readbackInitial}
          profile={profile}
          onDone={finishReadback}
          onBack={() => setStep('results')}
          onLanguage={openLanguage}
          onComplaint={openShikayat}
          demo={health?.mock}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[var(--app-h)] max-w-[480px] flex-col">
      <AppHeader
        demo={health?.mock}
        onLanguage={step === 'language' ? undefined : openLanguage}
        onComplaint={complaintEntry}
      />

      {voice.voiceAvailable === false && step !== 'language' && (
        <div className="px-4 pt-3">
          <InfoNote testId="tts-unavailable">{t('voice.tts_unavailable')}</InfoNote>
        </div>
      )}
      {error && (
        <div className="px-4 pt-3">
          <ErrorBanner message={t(error)} onDismiss={() => setError(null)} />
        </div>
      )}

      {step === 'language' && <LanguagePicker onSelect={pickLanguage} />}

      {step === 'speak' && (
        <main className="flex flex-1 flex-col">
          <ProgressBar current={1} />
          <div className="flex flex-1 flex-col gap-5 px-4 pb-6 framed:gap-3 framed:pb-3">
            <PromptCard
              title={t('speak.title')}
              subtitle={t('speak.subtitle')}
              speakText={t('speak.prompt')}
            />
            {said && <ChatBubble from="user">{said}</ChatBubble>}
            <InputBar onSubmit={onSpeak} processing={busy} />
            <p className="mt-auto text-center text-sm text-muted framed:text-xs">
              {t('common.privacy')}
            </p>
          </div>
        </main>
      )}

      {step === 'followup' && question && (
        <FollowupStep
          key={`${question.kind}-${question.field}-${asked}`}
          question={question}
          index={asked + 1}
          total={asked + remainingQuestions(elig, conflicts, skipped)}
          onAnswer={(a) => applyAnswer(question.field, a)}
          onConflictNo={() => {
            setConflicts((c) => c.filter((x) => x.field !== question.field));
            setForced(question.field);
          }}
          onSkip={() => skip(question.field)}
          locked={busy}
        />
      )}

      {step === 'results' && (
        <ResultsStep
          eligible={eligibleSchemes}
          undecided={undecided}
          name={typeof profile.name === 'string' ? profile.name : null}
          completed={completed}
          onComplaint={openShikayat}
          onApply={startReadback}
          onAsk={(field) => {
            setSkipped((s) => {
              const n = new Set(s);
              n.delete(field);
              return n;
            });
            setForced(field);
            setStep('followup');
          }}
        />
      )}

      {step === 'done' && activeScheme && (
        <DoneStep
          scheme={activeScheme}
          fields={doneFields}
          nextScheme={nextScheme}
          onNext={() => nextScheme && startReadback(nextScheme.id)}
          onStartOver={startOver}
          onComplaint={openShikayat}
          onDownloaded={() => {
            if (firstUtteranceAt.current) {
              track({ type: 'time_to_pdf', ms: Date.now() - firstUtteranceAt.current });
            }
          }}
        />
      )}
    </div>
  );
}

function hasAny(p: Profile): boolean {
  return Object.values(p).some((v) => v !== null);
}
