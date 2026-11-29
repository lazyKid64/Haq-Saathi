import type { LangCode } from '../i18n/languages';

/** Anonymous counters only — no text, names or profile values are ever sent. */
export type MetricEvent =
  | { type: 'session_start'; lang: LangCode }
  | { type: 'language_selected'; lang: LangCode }
  | { type: 'followup_asked' }
  | { type: 'field_confirmed' }
  | { type: 'field_corrected' }
  | { type: 'time_to_pdf'; ms: number };

/** Fire-and-forget; failures are silent and never affect the user. */
export function track(event: MetricEvent): void {
  try {
    void fetch('/api/metrics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}
