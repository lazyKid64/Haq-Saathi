// Typed client for the Haq Saathi backend. Errors become locale keys, never raw text.
import type { LangCode } from '../i18n/languages';
import type {
  EligibilityResult,
  ExtractResult,
  NormalizeResult,
  Profile,
  ProfileField,
  SchemeInfo,
} from './types';

export interface HealthResponse {
  ok: boolean;
  mock: boolean;
}

/** An API failure carrying a locale key for a friendly message. */
export class ApiError extends Error {
  constructor(public readonly messageKey: string) {
    super(messageKey);
    this.name = 'ApiError';
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError('error.network');
  }
  if (!res.ok) {
    if (res.status === 429) throw new ApiError('error.rate_limited');
    if (res.status === 400) throw new ApiError('error.invalid_input');
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(body.error === 'pdf_failed' ? 'error.pdf_failed' : 'error.generic');
  }
  return res as Response & { json(): Promise<T> };
}

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await call<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  return (await res.json()) as T;
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await call('/api/health', { signal });
  return (await res.json()) as HealthResponse;
}

let healthOnce: Promise<HealthResponse | null> | null = null;
/** /api/health fetched once per page load (null if unreachable). */
export function getHealthOnce(): Promise<HealthResponse | null> {
  healthOnce ??= getHealth().catch(() => {
    healthOnce = null; // retry next time
    return null;
  });
  return healthOnce;
}

/**
 * Backup speech engine: send one recorded answer to the server to be written as
 * text. Not stored. Throws ApiError (error.stt_failed when the AI couldn't do it).
 */
export async function transcribe(
  audio: Blob,
  lang: LangCode,
  signal?: AbortSignal,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`/api/transcribe?lang=${encodeURIComponent(lang)}`, {
      method: 'POST',
      headers: { 'Content-Type': audio.type || 'audio/webm' },
      body: audio,
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError('error.network');
  }
  if (res.status === 429) throw new ApiError('error.rate_limited');
  if (!res.ok) throw new ApiError('voice.stt_failed');
  const body = (await res.json()) as { transcript?: string };
  return (body.transcript ?? '').trim();
}

export function extract(
  transcript: string,
  lang: LangCode,
  existingProfile?: Partial<Profile>,
): Promise<ExtractResult> {
  return postJson('/api/extract', { transcript, lang, existingProfile });
}

export function checkEligibility(profile: Partial<Profile>): Promise<EligibilityResult> {
  return postJson('/api/eligibility', { profile });
}

export function normalizeAnswer(
  field: ProfileField,
  transcript: string,
  lang: LangCode,
  mode: 'value' | 'confirm' = 'value',
): Promise<NormalizeResult> {
  return postJson('/api/normalize-answer', { field, transcript, lang, mode });
}

let schemesCache: Promise<SchemeInfo[]> | null = null;
export function getSchemes(): Promise<SchemeInfo[]> {
  schemesCache ??= call('/api/schemes')
    .then((r) => r.json() as Promise<{ schemes: SchemeInfo[] }>)
    .then((d) => d.schemes)
    .catch((err) => {
      schemesCache = null;
      throw err;
    });
  return schemesCache;
}

export interface PdfField {
  key: ProfileField;
  value: string;
}

/** Requests a PDF and triggers a browser download. Returns the file name. */
export async function downloadPdf(
  body:
    | {
        type: 'application';
        lang: LangCode;
        scheme: string;
        fields: PdfField[];
        /** Optional document photos (JPEG data URLs) — used for this PDF only. */
        attachments?: Array<{ doc: string; dataUrl: string }>;
      }
    | { type: 'complaint'; lang: LangCode; letterLocal: string; letterEnglish?: string },
): Promise<string> {
  const res = await call('/api/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const blob = await res.blob();
  const name =
    /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'HaqSaathi.pdf';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return name;
}

export interface ComplaintResult {
  letterLocal: string;
  letterEnglish: string;
  summaryLocal: string;
  source: 'llm' | 'rules';
}

export function draftComplaint(body: {
  transcript: string;
  lang: LangCode;
  profile?: { name?: string | null };
  district?: string;
  village?: string;
}): Promise<ComplaintResult> {
  return postJson('/api/complaint', body);
}

export interface MetricsSnapshot {
  since: string;
  sessionsStarted: number;
  languages: Record<string, number>;
  extractions: number;
  fieldsExtracted: number;
  followupsAsked: number;
  fieldsConfirmed: number;
  fieldsCorrected: number;
  correctionRate: number | null;
  medianMsFirstUtteranceToPdf: number | null;
  timeToPdfSamples: number;
  pdfsGenerated: number;
  complaintsDrafted: number;
}

export async function getMetrics(): Promise<MetricsSnapshot> {
  const res = await call('/api/metrics', { cache: 'no-store' });
  return (await res.json()) as MetricsSnapshot;
}
