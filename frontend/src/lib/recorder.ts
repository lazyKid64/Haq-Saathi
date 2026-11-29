/**
 * Records one spoken answer from a chosen microphone (laptop mic, earbuds,
 * headset, phone mic…) with live level metering and automatic stop on silence.
 * Used by the backup speech engine (audio is transcribed on our server).
 */
export type RecordError = 'not-allowed' | 'audio-capture' | 'no-speech' | 'unsupported';

export interface RecordOptions {
  deviceId?: string;
  /** 0..1 loudness, ~30 times a second. */
  onLevel?: (level: number) => void;
  /** Called once when speech is first detected. */
  onSpeech?: () => void;
  /** Stop after this much quiet once speech was heard. */
  silenceMs?: number;
  /** Give up if nothing is heard for this long. */
  noSpeechMs?: number;
  /** Hard cap on one answer. */
  maxMs?: number;
}

export interface Recording {
  /** Stop now and keep what was recorded. */
  stop: () => void;
  /** Stop and discard. */
  cancel: () => void;
  /** Resolves with the audio, or rejects with a RecordError. */
  done: Promise<Blob>;
}

const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'];

export function canRecord(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

/** Mic constraints: the chosen device, with voice clean-up on. */
export function micConstraints(deviceId?: string): MediaStreamConstraints {
  return {
    audio: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  };
}

export function mapMediaError(err: unknown): RecordError {
  const name = (err as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'not-allowed';
  return 'audio-capture'; // NotFoundError, OverconstrainedError, NotReadableError (in use)…
}

/** Live loudness meter for a stream; returns a stop function. */
export function meter(stream: MediaStream, onLevel: (level: number) => void): () => void {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return () => undefined;
  const ctx = new Ctx();
  void ctx.resume().catch(() => undefined); // may start suspended outside a tap
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  src.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  let raf = 0;
  const tick = () => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    onLevel(Math.min(1, rms * 6)); // speech ≈ 0.2–0.8 on this scale
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    void ctx.close().catch(() => undefined);
  };
}

const SPEECH_LEVEL = 0.12;

export async function startRecording(opts: RecordOptions = {}): Promise<Recording> {
  const { silenceMs = 2000, noSpeechMs = 7000, maxMs = 30_000 } = opts;
  if (!canRecord()) throw 'unsupported' satisfies RecordError;

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(micConstraints(opts.deviceId));
  } catch (err) {
    throw mapMediaError(err);
  }

  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  let heard = false;
  let quietSince = 0;
  let cancelled = false;
  const started = performance.now();

  const stopMeter = meter(stream, (level) => {
    opts.onLevel?.(level);
    const now = performance.now();
    if (level > SPEECH_LEVEL) {
      if (!heard) opts.onSpeech?.();
      heard = true;
      quietSince = 0;
    } else if (heard) {
      quietSince ||= now;
      if (now - quietSince > silenceMs) finish();
    } else if (now - started > noSpeechMs) finish();
    if (now - started > maxMs) finish();
  });

  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    stopMeter();
    if (rec.state !== 'inactive') rec.stop();
  }

  const done = new Promise<Blob>((resolve, reject) => {
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      opts.onLevel?.(0);
      if (cancelled) return reject('no-speech' satisfies RecordError);
      if (!heard) return reject('no-speech' satisfies RecordError);
      resolve(new Blob(chunks, { type: (mimeType ?? rec.mimeType ?? 'audio/webm').split(';')[0] }));
    };
    rec.onerror = () => {
      stream.getTracks().forEach((t) => t.stop());
      reject('audio-capture' satisfies RecordError);
    };
  });

  rec.start(250);
  return {
    stop: finish,
    cancel: () => {
      cancelled = true;
      finish();
    },
    done,
  };
}
