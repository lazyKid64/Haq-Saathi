import type { ReactNode } from 'react';
import { useI18n } from '../i18n/context';
import { useSpeech } from './useSpeech';
import { VoiceContext } from './voiceContext';

export function VoiceProvider({ children }: { children: ReactNode }) {
  const { language } = useI18n();
  const speech = useSpeech(language.tts);
  return <VoiceContext.Provider value={speech}>{children}</VoiceContext.Provider>;
}
