import { useCallback, useEffect, useRef, useState } from 'react';
import { isTtsSupported, pickVoice } from '../lib/speechCapabilities';

export interface SpeechApi {
  /** Speak a line. `interrupt` (default true) cancels anything queued first. */
  speak: (text: string, opts?: { interrupt?: boolean; lang?: string }) => void;
  /** Stop speaking and clear the queue (e.g. when the user starts talking). */
  cancel: () => void;
  /** Repeat the last line spoken in this language. */
  replay: () => void;
  lastText: string | null;
  speaking: boolean;
  /** null = still checking; false = no voice for this language on this device. */
  voiceAvailable: boolean | null;
}

const VOICE_WAIT_MS = 2000;

/**
 * Browser text-to-speech with queueing, replay and honest capability reporting:
 * if the device has no voice for `bcp47`, nothing is spoken (a wrong-language
 * voice reading Tamil as English is worse than silence) and voiceAvailable=false.
 */
export function useSpeech(bcp47: string): SpeechApi {
  const supported = isTtsSupported();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    supported ? window.speechSynthesis.getVoices() : [],
  );
  const [waited, setWaited] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [lastText, setLastText] = useState<string | null>(null);
  const lastRef = useRef<string | null>(null);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const update = () => setVoices(synth.getVoices());
    synth.addEventListener?.('voiceschanged', update);
    const timer = window.setTimeout(() => {
      update();
      setWaited(true);
    }, VOICE_WAIT_MS);
    return () => {
      synth.removeEventListener?.('voiceschanged', update);
      window.clearTimeout(timer);
    };
  }, [supported]);

  const voice = supported ? pickVoice(voices, bcp47) : null;
  const voiceAvailable: boolean | null = !supported
    ? false
    : voice
      ? true
      : waited || voices.length > 0
        ? false
        : null;

  // Language change: forget the previous language's line, stop talking.
  useEffect(() => {
    lastRef.current = null;
    setLastText(null);
    if (supported) window.speechSynthesis.cancel();
  }, [bcp47, supported]);

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string, opts?: { interrupt?: boolean; lang?: string }) => {
      const line = text.trim();
      if (!line) return;
      if (!opts?.lang) {
        lastRef.current = line;
        setLastText(line);
      }
      if (!supported) return;
      const tag = opts?.lang ?? bcp47;
      const v = opts?.lang ? pickVoice(window.speechSynthesis.getVoices(), tag) : voice;
      if (!v) return; // no voice for this language — never speak in the wrong one
      const synth = window.speechSynthesis;
      if (opts?.interrupt !== false) synth.cancel();
      const u = new SpeechSynthesisUtterance(line);
      u.voice = v;
      u.lang = v.lang;
      u.rate = 0.95;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(synth.pending || false);
      u.onerror = () => setSpeaking(false); // 'interrupted'/'canceled' are expected
      // Chrome sometimes stays paused after cancel(); resume() is a no-op otherwise.
      synth.resume();
      synth.speak(u);
    },
    [supported, bcp47, voice],
  );

  const replay = useCallback(() => {
    if (lastRef.current) speak(lastRef.current);
  }, [speak]);

  useEffect(
    () => () => {
      if (supported) window.speechSynthesis.cancel();
    },
    [supported],
  );

  return { speak, cancel, replay, lastText, speaking, voiceAvailable };
}
