import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getRecognitionCtor,
  isSttSupported,
  type SpeechRecognitionLike,
} from '../lib/speechCapabilities';

export type SttStatus = 'idle' | 'listening' | 'error';
export type SttError =
  'no-speech' | 'audio-capture' | 'not-allowed' | 'network' | 'language-not-supported' | 'unknown';

export interface SttOptions {
  lang: string;
  /** Called once with the final transcript when the user stops. */
  onFinal: (text: string) => void;
  /** Called when listening begins (e.g. to cancel TTS). */
  onStart?: () => void;
  /** Called once per failed attempt (nothing heard, mic blocked, …). */
  onError?: (error: SttError) => void;
  /** Auto-stop after this much silence once speech has been heard. */
  silenceMs?: number;
  /** Give up if nothing is heard for this long. */
  noSpeechMs?: number;
}

export interface SttApi {
  supported: boolean;
  status: SttStatus;
  /** Final text so far + interim text (live transcript). */
  transcript: string;
  interim: string;
  error: SttError | null;
  start: () => void;
  stop: () => void;
  reset: () => void;
}

function mapError(code: string): SttError {
  switch (code) {
    case 'no-speech':
    case 'audio-capture':
    case 'network':
    case 'language-not-supported':
      return code;
    case 'not-allowed':
    case 'service-not-allowed':
      return 'not-allowed';
    default:
      return 'unknown';
  }
}

/**
 * Web Speech API wrapper: interim results, auto-stop on 2.5s silence, 6s
 * no-speech timeout, and every error path returns to a non-listening state.
 */
export function useSpeechRecognition({
  lang,
  onFinal,
  onStart,
  onError,
  silenceMs = 2500,
  noSpeechMs = 6000,
}: SttOptions): SttApi {
  const supported = isSttSupported();
  const [status, setStatus] = useState<SttStatus>('idle');
  const [finalText, setFinalText] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<SttError | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const finalRef = useRef('');
  const interimRef = useRef('');
  const heardRef = useRef(false);
  const errorRef = useRef<SttError | null>(null);
  const onFinalRef = useRef(onFinal);
  const onStartRef = useRef(onStart);
  const onErrorRef = useRef(onError);
  onFinalRef.current = onFinal;
  onStartRef.current = onStart;
  onErrorRef.current = onError;

  const clearTimer = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const stop = useCallback(() => {
    clearTimer();
    try {
      recRef.current?.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  const arm = useCallback(
    (ms: number, reason: 'silence' | 'no-speech') => {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        if (reason === 'no-speech' && !heardRef.current) errorRef.current = 'no-speech';
        stop();
      }, ms);
    },
    [stop],
  );

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setError('unknown');
      setStatus('error');
      return;
    }
    // Detach the previous attempt before cancelling it, so its late "end" event
    // can't reset this new attempt (it used to report "nothing heard" mid-sentence).
    const prev = recRef.current;
    if (prev) {
      prev.onstart = prev.onresult = prev.onerror = prev.onend = null;
      prev.abort();
    }
    finalRef.current = '';
    interimRef.current = '';
    heardRef.current = false;
    errorRef.current = null;
    setFinalText('');
    setInterim('');
    setError(null);

    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      if (recRef.current !== rec) return;
      setStatus('listening');
      onStartRef.current?.();
      arm(noSpeechMs, 'no-speech');
    };
    rec.onresult = (e) => {
      if (recRef.current !== rec) return;
      let fin = '';
      let inter = '';
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) fin += r[0].transcript;
        else inter += r[0].transcript;
      }
      finalRef.current = fin.trim();
      interimRef.current = inter.trim();
      setFinalText(finalRef.current);
      setInterim(interimRef.current);
      if (fin || inter) {
        heardRef.current = true;
        arm(silenceMs, 'silence');
      }
    };
    rec.onerror = (e) => {
      if (recRef.current !== rec) return;
      // 'aborted' happens on our own abort(); not a user-facing error.
      if (e.error === 'aborted') return;
      errorRef.current = mapError(e.error);
    };
    rec.onend = () => {
      if (recRef.current !== rec) return;
      clearTimer();
      recRef.current = null;
      const text = [finalRef.current, interimRef.current].filter(Boolean).join(' ').trim();
      if (text) {
        setStatus('idle');
        setInterim('');
        setFinalText(text);
        onFinalRef.current(text);
        return;
      }
      const err = errorRef.current ?? 'no-speech';
      setError(err);
      setStatus('error');
      onErrorRef.current?.(err);
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      recRef.current = null;
      setError('unknown');
      setStatus('error');
      onErrorRef.current?.('unknown');
    }
  }, [lang, arm, silenceMs, noSpeechMs]);

  const reset = useCallback(() => {
    clearTimer();
    recRef.current?.abort();
    recRef.current = null;
    setStatus('idle');
    setError(null);
    setFinalText('');
    setInterim('');
  }, []);

  // Language change or unmount: stop listening.
  useEffect(
    () => () => {
      clearTimer();
      recRef.current?.abort();
      recRef.current = null;
    },
    [lang],
  );

  return {
    supported,
    status,
    transcript: [finalText, interim].filter(Boolean).join(' '),
    interim,
    error,
    start,
    stop,
    reset,
  };
}
