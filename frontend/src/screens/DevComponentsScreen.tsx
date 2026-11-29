import { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { ChatBubble } from '../components/ChatBubble';
import { DocumentList } from '../components/DocumentList';
import { ErrorBanner } from '../components/ErrorBanner';
import { InfoNote } from '../components/InfoNote';
import { InputBar } from '../components/InputBar';
import { LanguagePicker } from '../components/LanguagePicker';
import { MicButton } from '../components/MicButton';
import { ProgressBar } from '../components/ProgressBar';
import { PromptCard } from '../components/PromptCard';
import { QuestionCard } from '../components/QuestionCard';
import { ReadBackCard } from '../components/ReadBackCard';
import { ResultBanner } from '../components/ResultBanner';
import { SchemeCard } from '../components/SchemeCard';
import { TranscriptCard } from '../components/TranscriptCard';
import { YesNoButtons } from '../components/YesNoButtons';
import { useI18n } from '../i18n/context';

const noop = () => undefined;

/** Every component with sample data, in the current language. Open /dev/components?lang=ta */
export default function DevComponentsScreen() {
  const { t, setLang } = useI18n();
  const [last, setLast] = useState('');
  const scheme = t('scheme.nsap_widow.name');

  return (
    <div className="mx-auto max-w-[480px] bg-cream pb-10" data-testid="gallery">
      <AppHeader demo onLanguage={noop} />
      <ProgressBar current={2} />
      <div className="flex flex-col gap-5 px-4">
        <PromptCard title={t('speak.title')} subtitle={t('speak.subtitle')} />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <MicButton state="idle" onClick={noop} />
          <MicButton state="listening" onClick={noop} size={72} />
          <MicButton state="processing" onClick={noop} size={72} />
        </div>
        <TranscriptCard
          label={t('speak.transcript_label')}
          text={`${t('speak.example')} …`}
          interim="…"
        />
        <InputBar onSubmit={setLast} />
        {last && <ChatBubble from="user">{last}</ChatBubble>}
        <QuestionCard
          icon="flame"
          counter={t('common.question_of', { current: 1, total: 3 })}
          question={t('followup.has_lpg_connection')}
          hint={t('followup.hint')}
        />
        <YesNoButtons onYes={noop} onNo={noop} />
        <ResultBanner
          count={3}
          title={t('results.banner_title')}
          sub={t('results.banner_sub', { name: 'Sunita' })}
        />
        {(['pm_kisan', 'nsap_widow', 'pmuy', 'pmay_g'] as const).map((id, i) => (
          <SchemeCard
            key={id}
            icon={['sprout', 'person', 'flame', 'house'][i]}
            name={t(`scheme.${id}.name`)}
            benefit={t(`scheme.${id}.benefit`)}
            applyLabel={t('results.apply')}
            onApply={noop}
          />
        ))}
        <InfoNote action={{ label: t('common.next'), onClick: noop }}>
          {t('results.undecided', {
            scheme: t('scheme.pmay_g.name'),
            question: t('followup.house_type'),
          })}
        </InfoNote>
        <InfoNote>{t('common.disclaimer')}</InfoNote>
      </div>

      <div className="mt-6">
        <AppHeader
          variant="green"
          title={t('readback.title', { scheme })}
          subtitle={t('readback.subtitle')}
          onBack={noop}
          onLanguage={noop}
        />
        <div className="flex flex-col gap-3 px-4 py-4">
          <ChatBubble from="app">{t('readback.name', { value: 'Sunita' })}</ChatBubble>
          <ChatBubble from="user">{t('common.yes')}</ChatBubble>
          <ReadBackCard
            unsure
            label={t('readback.unsure_label', { field: t('field.age') })}
            sentence={t('readback.unsure', { heard: 'paintaalis' })}
            onYes={noop}
            onNo={noop}
          />
          <DocumentList
            title={t('done.docs_title')}
            items={['doc.aadhaar', 'doc.bpl_card', 'doc.death_certificate', 'doc.land_record'].map(
              (k) => t(k),
            )}
          />
          <ErrorBanner message={t('error.network')} onRetry={noop} onDismiss={noop} />
          <InfoNote tone="warning">{t('voice.mic_denied')}</InfoNote>
        </div>
      </div>

      <div className="mt-6">
        <AppHeader
          variant="shikayat"
          title={t('shikayat.title')}
          subtitle={t('shikayat.subtitle')}
          onBack={noop}
        />
        <div className="flex flex-col gap-3 px-4 py-4">
          <ChatBubble from="app">{t('shikayat.prompt')}</ChatBubble>
          <ChatBubble from="user">{t('shikayat.example')}</ChatBubble>
        </div>
      </div>

      <div className="mt-6 border-t border-border">
        <LanguagePicker onSelect={setLang} />
      </div>
    </div>
  );
}
