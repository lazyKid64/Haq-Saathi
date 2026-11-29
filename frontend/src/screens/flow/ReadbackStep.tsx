import { useEffect, useMemo, useRef, useState } from 'react';
import { AppHeader } from '../../components/AppHeader';
import { ChatBubble } from '../../components/ChatBubble';
import { ChoiceButtons } from '../../components/ChoiceButtons';
import { ErrorBanner } from '../../components/ErrorBanner';
import { InputBar } from '../../components/InputBar';
import { ReadBackCard } from '../../components/ReadBackCard';
import { ReplayButton } from '../../components/ReplayButton';
import { YesNoButtons } from '../../components/YesNoButtons';
import { useVoice } from '../../hooks/voiceContext';
import { useI18n } from '../../i18n/context';
import { formatValue, readbackSentence } from '../../lib/formatValue';
import { detectYesNo, isShortAnswer } from '../../lib/yesno';
import { ApiError, normalizeAnswer } from '../../services/api';
import { track } from '../../services/metrics';
import {
  ENUM_CHOICES,
  FIELD_KIND,
  type FieldValue,
  type Profile,
  type SchemeInfo,
} from '../../services/types';
import {
  confirmedCount,
  currentIndex,
  isUnsure,
  onNewValue,
  onNo,
  onYes,
  type ReadbackField,
} from '../../state/readback';

interface LogLine {
  id: number;
  from: 'app' | 'user';
  text: string;
}

/**
 * Step 4: every pre-filled field is read back aloud and confirmed one at a time
 * (chat style). Missing fields are asked here. "No" → re-record only that field.
 */
export function ReadbackStep({
  scheme,
  initial,
  profile,
  onDone,
  onBack,
  onLanguage,
  onComplaint,
  demo,
}: {
  scheme: SchemeInfo;
  initial: ReadbackField[];
  profile: Profile;
  onDone: (fields: ReadbackField[]) => void;
  onBack: () => void;
  onLanguage: () => void;
  onComplaint: () => void;
  demo?: boolean;
}) {
  const { t, lang } = useI18n();
  const voice = useVoice();
  const [fields, setFields] = useState(initial);
  const [log, setLog] = useState<LogLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const lastPrompt = useRef('');
  const seq = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);

  const idx = currentIndex(fields);
  const cur = idx >= 0 ? fields[idx] : null;
  const total = fields.length;
  const done = confirmedCount(fields);
  // Profile view including corrections made here (for "2 bigha" etc.).
  const liveProfile = useMemo(() => {
    const p: Profile = { ...profile };
    for (const f of fields) (p as Record<string, FieldValue>)[f.key] = f.value;
    return p;
  }, [profile, fields]);

  const push = (from: LogLine['from'], text: string) =>
    setLog((l) => [...l, { id: ++seq.current, from, text }]);

  const update = (next: ReadbackField) =>
    setFields((fs) => fs.map((f, i) => (i === idx ? next : f)));

  const promptFor = (f: ReadbackField): string => {
    switch (f.status) {
      case 'confirming':
        return readbackSentence(f.key, f.value, t, {
          unsure: isUnsure(f),
          heard: f.heard,
          profile: liveProfile,
        });
      case 'asking':
        return t(`followup.${f.key}`);
      case 'rerecord':
        return `${t('readback.say_again')} ${t(`followup.${f.key}`)}`;
      case 'editing':
        return t('readback.type_it');
      default:
        return '';
    }
  };
  const prompt = cur ? promptFor(cur) : '';

  // Say each new prompt once and add it to the chat.
  useEffect(() => {
    if (!cur) {
      onDone(fields);
      return;
    }
    const key = `${idx}|${cur.status}|${String(cur.value)}|${cur.noCount}`;
    if (lastPrompt.current === key) return;
    lastPrompt.current = key;
    if (cur.status !== 'confirming') push('app', prompt);
    voice.speak(prompt);
    setError(null);
    setEditText(cur.status === 'editing' && cur.value !== null ? String(cur.value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the prompt identity
  }, [idx, cur?.status, cur?.value, cur?.noCount]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [log.length, idx]);

  if (!cur) return null;
  const kind = FIELD_KIND[cur.key];
  const choices = ENUM_CHOICES[cur.key];

  const confirmYes = () => {
    push('app', prompt);
    push('user', t('common.yes'));
    track({ type: 'field_confirmed' });
    update(onYes(cur));
  };
  const confirmNo = () => {
    push('app', prompt);
    push('user', t('common.no'));
    track({ type: 'field_corrected' });
    update(onNo(cur));
  };
  const setValue = (
    value: FieldValue,
    confidence: number,
    heard?: string,
    related?: Partial<Profile>,
  ) => {
    push('user', heard ?? formatValue(cur.key, value, t, liveProfile));
    setFields((fs) =>
      fs.map((f, i) => {
        if (i === idx) return onNewValue(f, value, confidence, heard);
        // e.g. "saade teen bigha" also fills land_unit if it's on this form and not yet confirmed.
        const rel = related?.[f.key];
        if (rel !== undefined && rel !== null && f.status !== 'confirmed')
          return onNewValue(f, rel, confidence);
        return f;
      }),
    );
  };

  const onSpoken = async (said: string) => {
    setError(null);
    const yn = isShortAnswer(said)
      ? detectYesNo(said, t('voice.yes_words'), t('voice.no_words'))
      : null;
    if (cur.status === 'confirming' && yn !== null) return yn ? confirmYes() : confirmNo();
    if (
      (cur.status === 'asking' || cur.status === 'rerecord') &&
      kind === 'boolean' &&
      yn !== null
    ) {
      return setValue(yn, 1, said);
    }
    setBusy(true);
    try {
      const r = await normalizeAnswer(cur.key, said, lang);
      if (r.value === null) setError(t('error.invalid_input'));
      else setValue(r.value, r.confidence, said, r.related);
    } catch (err) {
      setError(t(err instanceof ApiError ? err.messageKey : 'error.generic'));
    } finally {
      setBusy(false);
    }
  };

  const submitEdit = async () => {
    const v = editText.trim();
    if (!v) return;
    if (kind === 'string') {
      push('user', v);
      update({ ...onNewValue(cur, v, 1, v), status: 'confirmed' });
      return;
    }
    setBusy(true);
    try {
      const r = await normalizeAnswer(cur.key, v, lang);
      if (r.value === null) setError(t('error.invalid_input'));
      else {
        push('user', v);
        update({ ...onNewValue(cur, r.value, 1, v), status: 'confirmed' });
      }
    } catch (err) {
      setError(t(err instanceof ApiError ? err.messageKey : 'error.generic'));
    } finally {
      setBusy(false);
    }
  };

  const fieldLabel = t(`field.${cur.key}`);
  const asking = cur.status === 'asking' || cur.status === 'rerecord';

  return (
    <div className="flex min-h-[var(--app-h)] flex-col framed:h-[var(--app-h)] framed:min-h-0">
      <AppHeader
        variant="green"
        title={t('readback.title', { scheme: t(scheme.nameKey) })}
        subtitle={t('readback.subtitle')}
        onBack={onBack}
        onLanguage={onLanguage}
        onComplaint={onComplaint}
        demo={demo}
      >
        <div className="flex items-center gap-3 px-4 pb-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-saffron transition-all"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
          <span className="text-sm font-bold tabular-nums" data-testid="readback-counter">
            {t('readback.counter', { current: Math.min(done + 1, total), total })}
          </span>
        </div>
      </AppHeader>

      <main
        className="flex flex-1 flex-col gap-3 px-4 py-4 framed:min-h-0 framed:overflow-y-auto"
        data-testid="readback"
        data-field={cur.key}
        data-status={cur.status}
      >
        {log.map((l) => (
          <ChatBubble key={l.id} from={l.from}>
            {l.text}
          </ChatBubble>
        ))}

        {cur.status === 'confirming' && (
          <ReadBackCard
            unsure={isUnsure(cur)}
            label={isUnsure(cur) ? t('readback.unsure_label', { field: fieldLabel }) : fieldLabel}
            sentence={prompt}
            onYes={confirmYes}
            onNo={confirmNo}
            disabled={busy}
          />
        )}

        {asking && (
          <section
            className="flex flex-col gap-3 rounded-card border-[2.5px] border-saffron/60 bg-white p-4 shadow-soft"
            data-testid="readback-ask"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-muted">{fieldLabel}</p>
            <p className="break-words text-xl font-bold leading-snug text-ink">{prompt}</p>
            <ReplayButton text={prompt} className="self-start" />
            {kind === 'boolean' && (
              <YesNoButtons
                size="md"
                disabled={busy}
                onYes={() => setValue(true, 1)}
                onNo={() => setValue(false, 1)}
              />
            )}
            {choices && (
              <ChoiceButtons
                disabled={busy}
                options={choices.map((c) => ({ value: c.value, label: t(c.key) }))}
                onChoose={(v) => setValue(v, 1)}
              />
            )}
          </section>
        )}

        {cur.status === 'editing' && (
          <section className="flex flex-col gap-3 rounded-card border-[2.5px] border-saffron bg-white p-4 shadow-soft">
            <label
              htmlFor="edit-input"
              className="text-xs font-bold uppercase tracking-wider text-saffron-text"
            >
              {fieldLabel}
            </label>
            <input
              id="edit-input"
              data-testid="edit-input"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitEdit()}
              className="min-h-[56px] w-full rounded-2xl border-2 border-green/60 bg-cream px-4 text-lg text-ink focus:border-green focus:outline-none"
            />
            <button
              type="button"
              onClick={submitEdit}
              disabled={busy || !editText.trim()}
              data-testid="edit-confirm"
              className="min-h-[56px] rounded-full bg-green px-6 text-lg font-extrabold text-white shadow-soft disabled:opacity-50"
            >
              {t('common.confirm')}
            </button>
          </section>
        )}

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        <div ref={endRef} />
      </main>

      {cur.status !== 'editing' && (
        <div className="sticky bottom-0 border-t border-border bg-white/95 px-3 py-2 backdrop-blur">
          <InputBar
            compact
            dense
            onSubmit={onSpoken}
            processing={busy}
            idleLabel={t('readback.answer_by_voice')}
          />
        </div>
      )}
    </div>
  );
}
