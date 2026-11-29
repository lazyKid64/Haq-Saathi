import { useEffect } from 'react';
import { InfoNote } from '../../components/InfoNote';
import { ProgressBar } from '../../components/ProgressBar';
import { ReplayButton } from '../../components/ReplayButton';
import { ResultBanner } from '../../components/ResultBanner';
import { SchemeCard } from '../../components/SchemeCard';
import { useVoice } from '../../hooks/voiceContext';
import { ComplaintLink } from '../../components/ComplaintLink';
import { useI18n } from '../../i18n/context';
import type { ProfileField, SchemeInfo } from '../../services/types';

/** Step 3: eligible schemes, gentle notes for undecided ones, disclaimer. */
export function ResultsStep({
  eligible,
  undecided,
  name,
  completed,
  onApply,
  onAsk,
  onComplaint,
}: {
  eligible: SchemeInfo[];
  undecided: Array<{ scheme: SchemeInfo; field: ProfileField }>;
  name: string | null;
  completed: Set<string>;
  onApply: (id: string) => void;
  onAsk: (field: ProfileField) => void;
  onComplaint: () => void;
}) {
  const { t } = useI18n();
  const voice = useVoice();
  const n = eligible.length;
  const spoken =
    n === 0
      ? t('results.none_spoken')
      : n === 1
        ? t('results.spoken_one')
        : t('results.spoken', { n });

  useEffect(() => {
    voice.speak(spoken);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- speak once on entry
  }, [spoken]);

  return (
    <main className="flex flex-1 flex-col">
      <ProgressBar current={3} />
      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 framed:gap-2 framed:pb-3">
        {n > 0 ? (
          <>
            <ResultBanner
              count={n}
              title={t('results.banner_title')}
              sub={name ? t('results.banner_sub', { name }) : t('results.banner_sub_noname')}
            />
            <ReplayButton text={spoken} className="self-start framed:min-h-[36px] framed:py-1" />
            {eligible.map((s) => (
              <SchemeCard
                key={s.id}
                icon={s.icon}
                name={t(s.nameKey)}
                benefit={t(s.benefitKey)}
                note={s.noteKeys.map((k) => t(k)).join(' ')}
                applyLabel={completed.has(s.id) ? t('readback.confirmed') : t('results.apply')}
                onApply={() => onApply(s.id)}
                testId={`apply-${s.id}`}
              />
            ))}
          </>
        ) : (
          <section className="rounded-card bg-white p-5 shadow-soft" data-testid="no-schemes">
            <h2 className="break-words text-xl font-extrabold text-ink">
              {t('results.none_title')}
            </h2>
            <p className="mt-2 break-words text-base text-ink-2">{t('results.none_body')}</p>
            <ReplayButton text={spoken} className="mt-3" />
          </section>
        )}
        {undecided.map(({ scheme, field }) => (
          <InfoNote
            key={scheme.id}
            testId={`undecided-${scheme.id}`}
            action={{ label: t('common.next'), onClick: () => onAsk(field) }}
          >
            {t('results.undecided', {
              scheme: t(scheme.nameKey),
              question: t(`followup.${field}`),
            })}
          </InfoNote>
        ))}
        <InfoNote>{t('common.disclaimer')}</InfoNote>
        <ComplaintLink onClick={onComplaint} />
      </div>
    </main>
  );
}
