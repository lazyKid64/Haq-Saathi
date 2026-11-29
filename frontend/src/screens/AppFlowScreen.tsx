import { useEffect, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { ChatBubble } from '../components/ChatBubble';
import { InfoNote } from '../components/InfoNote';
import { InputBar } from '../components/InputBar';
import { LanguagePicker } from '../components/LanguagePicker';
import { ProgressBar } from '../components/ProgressBar';
import { PromptCard } from '../components/PromptCard';
import { useHealth } from '../hooks/useHealth';
import { useVoice } from '../hooks/voiceContext';
import { useI18n } from '../i18n/context';
import type { LangCode } from '../i18n/languages';

type Step = 'language' | 'speak';

/**
 * The app flow (single route, shared state). Phase 3: language → speak.
 * Phase 4 adds follow-up → results → read-back → done.
 */
export default function AppFlowScreen() {
  const { t, chosen, setLang, ready } = useI18n();
  const voice = useVoice();
  const health = useHealth();
  const [step, setStep] = useState<Step>(chosen ? 'speak' : 'language');
  const [said, setSaid] = useState<string | null>(null);

  // Speak the step's prompt once the locale has loaded.
  useEffect(() => {
    if (step === 'speak' && ready) voice.speak(t('speak.prompt'));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- speak once per step/language
  }, [step, ready, t]);

  const pickLanguage = (code: LangCode) => {
    setLang(code);
    setStep('speak');
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col bg-cream">
      <AppHeader
        demo={health?.mock}
        onLanguage={step === 'language' ? undefined : () => setStep('language')}
      />

      {voice.voiceAvailable === false && step !== 'language' && (
        <div className="px-4 pt-3">
          <InfoNote testId="tts-unavailable">{t('voice.tts_unavailable')}</InfoNote>
        </div>
      )}

      {step === 'language' && <LanguagePicker onSelect={pickLanguage} />}

      {step === 'speak' && (
        <main className="flex flex-1 flex-col">
          <ProgressBar current={1} />
          <div className="flex flex-1 flex-col gap-5 px-4 pb-6">
            <PromptCard
              title={t('speak.title')}
              subtitle={t('speak.subtitle')}
              speakText={t('speak.prompt')}
            />
            {said && <ChatBubble from="user">{said}</ChatBubble>}
            <InputBar onSubmit={setSaid} />
            <p className="mt-auto text-center text-sm text-muted">{t('common.privacy')}</p>
          </div>
        </main>
      )}
    </div>
  );
}
