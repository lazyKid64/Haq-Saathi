import { z } from 'zod';
import { LANGS } from '../profile';

/**
 * Anonymous, aggregate, in-memory counters (reset on restart). Never stores
 * transcripts, names, profile values or anything that identifies a person.
 */
export const EventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('session_start'), lang: z.enum(LANGS) }).strict(),
  z.object({ type: z.literal('language_selected'), lang: z.enum(LANGS) }).strict(),
  z.object({ type: z.literal('followup_asked') }).strict(),
  z.object({ type: z.literal('field_confirmed') }).strict(),
  z.object({ type: z.literal('field_corrected') }).strict(),
  // Milliseconds from first utterance to PDF download (one number, no identity).
  z
    .object({
      type: z.literal('time_to_pdf'),
      ms: z
        .number()
        .int()
        .min(0)
        .max(24 * 3600 * 1000),
    })
    .strict(),
]);
export type MetricEvent = z.infer<typeof EventSchema>;

const MAX_SAMPLES = 1000;

export class MetricsStore {
  readonly startedAt = new Date();
  sessionsStarted = 0;
  languages: Record<string, number> = {};
  fieldsExtracted = 0;
  extractions = 0;
  followupsAsked = 0;
  fieldsConfirmed = 0;
  fieldsCorrected = 0;
  pdfsGenerated = 0;
  complaintsDrafted = 0;
  private timeToPdf: number[] = [];

  record(e: MetricEvent): void {
    switch (e.type) {
      case 'session_start':
        this.sessionsStarted++;
        this.languages[e.lang] = (this.languages[e.lang] ?? 0) + 1;
        break;
      case 'language_selected':
        this.languages[e.lang] = (this.languages[e.lang] ?? 0) + 1;
        break;
      case 'followup_asked':
        this.followupsAsked++;
        break;
      case 'field_confirmed':
        this.fieldsConfirmed++;
        break;
      case 'field_corrected':
        this.fieldsCorrected++;
        break;
      case 'time_to_pdf':
        this.timeToPdf.push(e.ms);
        if (this.timeToPdf.length > MAX_SAMPLES) this.timeToPdf.shift();
        break;
    }
  }

  extracted(fieldCount: number): void {
    this.extractions++;
    this.fieldsExtracted += fieldCount;
  }

  snapshot() {
    const sorted = [...this.timeToPdf].sort((a, b) => a - b);
    const median =
      sorted.length === 0
        ? null
        : sorted.length % 2
          ? sorted[(sorted.length - 1) / 2]
          : Math.round((sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2);
    const reviewed = this.fieldsConfirmed + this.fieldsCorrected;
    return {
      since: this.startedAt.toISOString(),
      sessionsStarted: this.sessionsStarted,
      languages: { ...this.languages },
      extractions: this.extractions,
      fieldsExtracted: this.fieldsExtracted,
      followupsAsked: this.followupsAsked,
      fieldsConfirmed: this.fieldsConfirmed,
      fieldsCorrected: this.fieldsCorrected,
      /** Share of read-back fields the user had to correct (accuracy before read-back). */
      correctionRate: reviewed ? Math.round((this.fieldsCorrected / reviewed) * 1000) / 1000 : null,
      medianMsFirstUtteranceToPdf: median,
      timeToPdfSamples: sorted.length,
      pdfsGenerated: this.pdfsGenerated,
      complaintsDrafted: this.complaintsDrafted,
    };
  }
}
