import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { checkEligibility } from '../eligibility/engine';
import { getSchemes } from '../eligibility/schemes';
import type { LlmProvider } from '../llm';
import type { MetricsStore } from '../metrics/store';
import { completeProfile, LangSchema, PartialProfileSchema, PROFILE_FIELDS } from '../profile';
import { extractProfile } from '../services/extract';
import { normalizeAnswer } from '../services/normalizeAnswer';

const MAX_TRANSCRIPT = 4000;

const ExtractBody = z.object({
  transcript: z.string().trim().min(1).max(MAX_TRANSCRIPT),
  lang: LangSchema,
  existingProfile: PartialProfileSchema.optional(),
});

const NormalizeBody = z.object({
  field: z.enum(PROFILE_FIELDS),
  transcript: z.string().trim().min(1).max(1000),
  lang: LangSchema,
  mode: z.enum(['value', 'confirm']).optional(),
});

const EligibilityBody = z.object({ profile: PartialProfileSchema });

function invalid(res: Response) {
  res.status(400).json({ error: 'invalid_input' });
}

/** /api/extract, /api/normalize-answer, /api/eligibility, /api/schemes */
export function engineRouter(llm: LlmProvider | null, metrics?: MetricsStore): Router {
  const router = Router();

  router.post('/extract', async (req: Request, res: Response, next) => {
    const body = ExtractBody.safeParse(req.body);
    if (!body.success) return invalid(res);
    try {
      const result = await extractProfile(body.data, llm);
      // Count only how many fields were found — never which values.
      metrics?.extracted(Object.keys(result.confidence).length);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/normalize-answer', async (req: Request, res: Response, next) => {
    const body = NormalizeBody.safeParse(req.body);
    if (!body.success) return invalid(res);
    try {
      res.json(await normalizeAnswer(body.data, llm));
    } catch (err) {
      next(err);
    }
  });

  router.post('/eligibility', (req: Request, res: Response) => {
    const body = EligibilityBody.safeParse(req.body);
    if (!body.success) return invalid(res);
    res.json(checkEligibility(completeProfile(body.data.profile), getSchemes()));
  });

  /** Public scheme metadata for the UI (no rules). */
  router.get('/schemes', (_req: Request, res: Response) => {
    res.json({
      schemes: getSchemes().map((s) => ({
        id: s.id,
        icon: s.icon,
        nameKey: s.nameKey,
        benefitKey: s.benefitKey,
        en: s.en,
        noteKeys: s.noteKeys,
        formFields: s.formFields,
        documents: s.documents,
        sources: s.sources,
        verified: s.verified,
        lastChecked: s.lastChecked,
      })),
    });
  });

  return router;
}
