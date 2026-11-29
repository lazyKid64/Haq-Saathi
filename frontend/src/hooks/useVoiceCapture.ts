import { useCallback, useEffect, useRef, useState } from 'react';
import type { LangCode } from '../i18n/languages';
import { canRecord, startRecording, type RecordError, type Recording } from '../lib/recorder';
import { ApiError, getHealthOnce, transcribe } from '../services/api';
import { useSpeechRecognition, type SttError } from './useSpeechRecognition';

export type CaptureError = SttError | 'stt-failed';
export type CaptureStatus = 'idle' | 'listening' | 'transcribing' | 'error';
export type Engine = 'browser' | 'server';

/** Browser-engine errors the server engine can get around. */
const SWITCHABLE: SttError[] = ['network', 'audio-capture', 'language-not-supported'];

/** Once the browser engine has failed this way, stay on the server engine for the visit. */
let browserBroken = false;

interface Options {
  lang: LangCode;
  /** BCP-47 tag for the browser engine. */
  sttLang: string;
  /** Chosen microphone ('' = system default). */
  deviceId: string;
  onFinal: (text: string) => void;
  onStart?: () => void;
  onError?: (err: CaptureError) => void;
  /** The browser engine failed and we moved to the server engine. */
  onSwitched?: () => void;
}

/**
 * Two speech engines behind one interface:
 *  - browser: the Web Speech API (fast, live words) — always uses the system
 *    default microphone and needs Google's speech service;
 *  - server: records from the microphone the user chose (earbuds, headset,
 *    laptop or phone mic) and our server writes it as text.
 * The server engine is used when a specific mic is chosen, when the browser has
 * no speech recognition, or after the browser engine fails in a way it can't
 * recover from (network blocked, language unsupported, mic not reachable).
 * It needs the AI service, so it's off in demo mode.
 */
export function useVoiceCapture(opts: Options) {
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const [serverOk, setServerOk] = useState(false);
  const serverOkRef = useRef(false);
  const [forceServer, setForceServer] = useState(browserBroken);

  useEffect(() => {
    if (!canRecord()) return;
    let alive = true;
    void getHealthOnce().then((h) => {
      if (!alive) return;
      serverOkRef.current = Boolean(h && !h.mock);
      setServerOk(serverOkRef.current);
    });
    return () => {
      alive = false;
    };
  }, []);

  const browser = useSpeechRecognition({
    lang: opts.sttLang,
    onStart: () => optsRef.current.onStart?.(),
    onFinal: (text) => optsRef.current.onFinal(text),
    onError: (err) => {
      if (SWITCHABLE.includes(err) && serverOkRef.current) {
        browserBroken = true;
        setForceServer(true);
        optsRef.current.onSwitched?.();
        return;
      }
      optsRef.current.onError?.(err);
    },
  });

  const engine: Engine =
    serverOk && (opts.deviceId !== '' || !browser.supported || forceServer) ? 'server' : 'browser';

  // ---- server engine state ----
  const [sStatus, setSStatus] = useState<CaptureStatus>('idle');
  const [sText, setSText] = useState('');
  const [sError, setSError] = useState<CaptureError | null>(null);
  const [level, setLevel] = useState(0);
  const recRef = useRef<Recording | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sessionRef = useRef(0);

  const cancelServer = useCallback(() => {
    sessionRef.current += 1;
    recRef.current?.cancel();
    recRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    setLevel(0);
  }, []);

  useEffect(() => cancelServer, [cancelServer]);

  const startServer = useCallback(async () => {
    cancelServer();
    const session = ++sessionRef.current;
    const live = () => session === sessionRef.current;
    const fail = (err: CaptureError) => {
      if (!live()) return;
      recRef.current = null;
      setLevel(0);
      setSError(err);
      setSStatus('error');
      optsRef.current.onError?.(err);
    };
    setSError(null);
    setSText('');
    setSStatus('listening');

    const record = (deviceId: string) =>
      startRecording({
        deviceId: deviceId || undefined,
        // Coarse steps: enough for a meter without re-rendering 60×/s.
        onLevel: (l) => live() && setLevel(Math.round(l * 20) / 20),
      });

    let rec: Recording;
    try {
      rec = await record(optsRef.current.deviceId);
    } catch (e) {
      // The chosen mic may have been unplugged → try the default once.
      if (e === 'audio-capture' && optsRef.current.deviceId) {
        try {
          rec = await record('');
        } catch (e2) {
          return fail(toCaptureError(e2));
        }
      } else return fail(toCaptureError(e));
    }
    if (!live()) {
      rec.cancel();
      return;
    }
    recRef.current = rec;
    optsRef.current.onStart?.();

    let audio: Blob;
    try {
      audio = await rec.done;
    } catch (e) {
      return fail(toCaptureError(e));
    }
    if (!live()) return;
    recRef.current = null;
    setSStatus('transcribing');

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const text = await transcribe(audio, optsRef.current.lang, ctrl.signal);
      if (!live()) return;
      if (!text) return fail('no-speech');
      setSText(text);
      setSStatus('idle');
      optsRef.current.onFinal(text);
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return;
      fail(e instanceof ApiError && e.messageKey === 'error.network' ? 'network' : 'stt-failed');
    }
  }, [cancelServer]);

  // Switching engines mid-way: stop whatever the other one was doing.
  useEffect(() => {
    if (engine === 'server') browser.reset();
    else {
      cancelServer();
      setSStatus('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  if (engine === 'browser') {
    return {
      engine,
      supported: browser.supported,
      serverOk,
      status: browser.status as CaptureStatus,
      transcript: browser.transcript,
      interim: browser.interim,
      error: browser.error as CaptureError | null,
      level: 0,
      start: browser.start,
      stop: browser.stop,
      reset: browser.reset,
    };
  }
  return {
    engine,
    supported: true,
    serverOk,
    status: sStatus,
    transcript: sText,
    interim: '',
    error: sError,
    level,
    start: () => void startServer(),
    stop: () => recRef.current?.stop(),
    reset: () => {
      cancelServer();
      setSStatus('idle');
      setSText('');
      setSError(null);
    },
  };
}

function toCaptureError(e: unknown): CaptureError {
  const r = e as RecordError;
  if (r === 'not-allowed' || r === 'audio-capture' || r === 'no-speech') return r;
  return 'unknown';
}
