import { useEffect, useState } from 'react';
import { ChoiceButtons } from '../../components/ChoiceButtons';
import { ErrorBanner } from '../../components/ErrorBanner';
import { InputBar } from '../../components/InputBar';
import { ProgressBar } from '../../components/ProgressBar';
import { QuestionCard } from '../../components/QuestionCard';
import { YesNoButtons } from '../../components/YesNoButtons';
import { useVoice } from '../../hooks/voiceContext';
import { useI18n } from '../../i18n/context';
import { FIELD_ICON } from '../../lib/fieldIcons';
import { detectYesNo, isShortAnswer } from '../../lib/yesno';
import { ApiError, normalizeAnswer } from '../../services/api';
import { track } from '../../services/metrics';
import { ENUM_CHOICES, FIELD_KIND, type FieldValue, type Profile } from '../../services/types';
import type { Question } from '../../state/followup';

export interface Answer {
  value: FieldValue;
  confidence: number;
  heard?: string;
  related?: Partial<Profile>;
}

/** Step 2: one question at a time, by voice, tap or typing. */
export function FollowupStep({
  question,
  index,
  total,
  onAnswer,
  onConflictNo,
  onSkip,
  locked,
}: {
  question: Question;
  index: number;
  total: number;
  onAnswer: (a: Answer) => void;
  /** "No" to "Are you a widow?" — ask marital status as a choice instead. */
  onConflictNo: () => void;
  onSkip: () => void;
  /** Parent is still processing the previous answer — block input. */
  locked?: boolean;
}) {
  const { t, lang } = useI18n();
  const voice = useVoice();
  const [working, setBusy] = useState(false);
  const busy = working || Boolean(locked);
  const [error, setError] = useState<string | null>(null);

  const field = question.field;
  const isConflict = question.kind === 'conflict';
  const yesNoMode = isConflict ? field === 'marital_status' : FIELD_KIND[field] === 'boolean';
  const choices = !yesNoMode ? ENUM_CHOICES[field] : undefined;
  const text = isConflict
    ? t(
        field === 'marital_status'
          ? 'followup.conflict.marital_status'
          : 'followup.conflict.generic',
      )
    : t(`followup.${field}`);
  const hint = yesNoMode ? t('followup.hint') : t('followup.hint_value');

  useEffect(() => {
    voice.speak(text);
    track({ type: 'followup_asked' });
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- speak once per question
  }, [text]);

  const yes = () =>
    isConflict
      ? onAnswer({ value: 'widow', confidence: 1 })
      : onAnswer({ value: true, confidence: 1 });
  const no = () => (isConflict ? onConflictNo() : onAnswer({ value: false, confidence: 1 }));

  const onSpoken = async (said: string) => {
    setError(null);
    if (yesNoMode && isShortAnswer(said)) {
      const yn = detectYesNo(said, t('voice.yes_words'), t('voice.no_words'));
      if (yn !== null) return yn ? yes() : no();
    }
    if (isConflict && field === 'marital_status') {
      setError(t('error.invalid_input'));
      return;
    }
    setBusy(true);
    try {
      const r = await normalizeAnswer(field, said, lang);
      if (r.value === null) setError(t('error.invalid_input'));
      else onAnswer({ value: r.value, confidence: r.confidence, heard: said, related: r.related });
    } catch (err) {
      setError(t(err instanceof ApiError ? err.messageKey : 'error.generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main
      className="flex flex-1 flex-col"
      data-testid="followup"
      data-field={field}
      data-kind={question.kind}
    >
      <ProgressBar current={2} />
      <div className="flex flex-1 flex-col gap-5 px-4 pb-6 framed:gap-3 framed:pb-2">
        <QuestionCard
          icon={isConflict ? 'users' : (FIELD_ICON[field] ?? 'info')}
          counter={t('common.question_of', { current: index, total: Math.max(total, index) })}
          question={text}
          hint={hint}
        />
        {yesNoMode && <YesNoButtons onYes={yes} onNo={no} disabled={busy} />}
        {choices && (
          <ChoiceButtons
            disabled={busy}
            options={choices.map((c) => ({ value: c.value, label: t(c.key) }))}
            onChoose={(v) => onAnswer({ value: v, confidence: 1 })}
          />
        )}
        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        <InputBar
          compact
          onSubmit={onSpoken}
          processing={busy}
          placeholder={t('followup.hint_value')}
        />
        <button
          type="button"
          onClick={onSkip}
          disabled={busy}
          data-testid="skip-button"
          className="mx-auto min-h-touch rounded-full px-5 text-base font-semibold text-muted underline underline-offset-4"
        >
          {t('value.unknown')} · {t('common.skip')}
        </button>
      </div>
    </main>
  );
}
