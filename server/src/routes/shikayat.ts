import { Router } from 'express';
import { z } from 'zod';
import type { LlmProvider } from '../llm';
import { EventSchema, type MetricsStore } from '../metrics/store';
import { LangSchema } from '../profile';
import { draftComplaint } from '../services/complaint';

const ComplaintBody = z.object({
  transcript: z.string().trim().min(3).max(4000),
  lang: LangSchema,
  profile: z
    .object({ name: z.string().max(120).nullable().optional() })
    .passthrough()
    .optional(),
  district: z.string().trim().max(120).optional(),
  village: z.string().trim().max(120).optional(),
});

/** /api/complaint, /api/metrics/event, /api/metrics */
export function shikayatRouter(llm: LlmProvider | null, metrics: MetricsStore): Router {
  const router = Router();

  router.post('/complaint', async (req, res, next) => {
    const body = ComplaintBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: 'invalid_input' });
      return;
    }
    try {
      const { transcript, lang, profile, district, village } = body.data;
      const name = typeof profile?.name === 'string' ? profile.name : null;
      const result = await draftComplaint({ transcript, lang, name, district, village }, llm);
      metrics.complaintsDrafted++;
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/metrics/event', (req, res) => {
    // Strict schemas: only known event shapes, no extra keys, no free text.
    const parsed = EventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid_input' });
      return;
    }
    metrics.record(parsed.data);
    res.status(204).end();
  });

  router.get('/metrics', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(metrics.snapshot());
  });

  return router;
}
