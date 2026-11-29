import { createContext, useContext } from 'react';
import type { SpeechApi } from './useSpeech';

/** One shared TTS instance for the app (so replay and cancel work across components). */
export const VoiceContext = createContext<SpeechApi | null>(null);

export function useVoice(): SpeechApi {
  const v = useContext(VoiceContext);
  if (!v) throw new Error('useVoice must be used inside <VoiceProvider>');
  return v;
}
