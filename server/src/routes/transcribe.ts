import express, { Router } from 'express';
import { generateWithRetry, type LlmProvider } from '../llm';
import { LANGS, type Lang } from '../profile';

/** Language names for the transcription prompt (script guidance matters). */
const SPOKEN: Record<Lang, string> = {
  hi: 'Hindi — write in Devanagari script',
  en: 'English (Indian) — write in Latin script',
  hinglish: 'Hinglish (Hindi mixed with English) — write in Roman/Latin script',
  bn: 'Bengali — write in Bengali script',
  mr: 'Marathi — write in Devanagari script',
  te: 'Telugu — write in Telugu script',
  ta: 'Tamil — write in Tamil script',
  gu: 'Gujarati — write in Gujarati script',
  ur: 'Urdu — write in Urdu (Perso-Arabic) script',
  kn: 'Kannada — write in Kannada script',
  or: 'Odia — write in Odia script',
  ml: 'Malayalam — write in Malayalam script',
  pa: 'Punjabi — write in Gurmukhi script',
  as: 'Assamese — write in Assamese (Bengali) script',
};

const SYSTEM = `You are a speech-to-text engine for an Indian welfare-scheme helper.
Transcribe the audio exactly as spoken. Keep code-mixed words as they were said (e.g. English words inside Hindi).
Do not translate, summarise, correct grammar, or add anything. Write numbers the way they were spoken.
If there is no clear speech, output nothing. Output ONLY the transcript text.`;

/** Audio types browsers' MediaRecorder produces. */
const AUDIO_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
];
const MAX_BYTES = 3 * 1024 * 1024; // ~3 MB ≈ several minutes of Opus — far more than one answer

/**
 * POST /api/transcribe?lang=hi  (body: raw audio, Content-Type audio/*)
 * Backup speech engine: the browser records from the microphone the user chose
 * (earbuds, headset, laptop or phone mic) and the configured LLM transcribes it.
 * Nothing is stored. Unavailable in demo mode (no AI key).
 */
export function transcribeRouter(llm: LlmProvider | null): Router {
  const router = Router();

  router.post(
    '/transcribe',
    express.raw({ type: 'audio/*', limit: MAX_BYTES }),
    async (req, res) => {
      if (!llm) {
        res.status(503).json({ error: 'stt_unavailable' });
        return;
      }
      const lang = String(req.query.lang ?? '');
      const type = String(req.headers['content-type'] ?? '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (!(LANGS as readonly string[]).includes(lang) || !AUDIO_TYPES.includes(type)) {
        res.status(400).json({ error: 'invalid_input' });
        return;
      }
      const audio = req.body as Buffer;
      if (!Buffer.isBuffer(audio) || audio.length < 500) {
        res.status(400).json({ error: 'invalid_input' });
        return;
      }
      try {
        const text = await generateWithRetry(llm, {
          system: SYSTEM,
          prompt: `Language: ${SPOKEN[lang as Lang]}. Transcribe this recording.`,
          audio: { data: audio, mimeType: type },
          timeoutMs: 20_000,
        });
        res.json({
          transcript: text
            .trim()
            .replace(/^["“]|["”]$/g, '')
            .slice(0, 4000),
        });
      } catch {
        res.status(503).json({ error: 'stt_failed' });
      }
    },
  );

  return router;
}
