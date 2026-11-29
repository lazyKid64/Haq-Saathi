import { Router } from 'express';
import { z } from 'zod';
import { getScheme } from '../eligibility/schemes';
import { htmlToPdf as defaultHtmlToPdf } from '../pdf/render';
import { renderApplicationHtml, renderComplaintHtml } from '../pdf/template';
import type { MetricsStore } from '../metrics/store';
import { LangSchema, PROFILE_FIELDS } from '../profile';

const Body = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('application'),
    lang: LangSchema,
    scheme: z.string().regex(/^[a-z0-9_]+$/),
    fields: z
      .array(z.object({ key: z.enum(PROFILE_FIELDS), value: z.string().trim().min(1).max(300) }))
      .min(1)
      .max(40),
  }),
  z.object({
    type: z.literal('complaint'),
    lang: LangSchema,
    letterLocal: z.string().trim().min(1).max(8000),
    letterEnglish: z.string().trim().max(8000).optional(),
  }),
]);

export function pdfRouter(
  staticDir: string,
  htmlToPdf: (html: string) => Promise<Buffer> = defaultHtmlToPdf,
  metrics?: MetricsStore,
): Router {
  const router = Router();

  router.post('/pdf', async (req, res) => {
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid_input' });
      return;
    }
    const body = parsed.data;
    const date = new Date();
    let html: string;
    let name: string;

    if (body.type === 'application') {
      const scheme = getScheme(body.scheme);
      if (!scheme) {
        res.status(400).json({ error: 'invalid_input' });
        return;
      }
      html = renderApplicationHtml({
        lang: body.lang,
        scheme,
        fields: body.fields,
        date,
        staticDir,
      });
      name = `HaqSaathi_${scheme.id}_${date.toISOString().slice(0, 10)}.pdf`;
    } else {
      html = renderComplaintHtml({ ...body, date, staticDir });
      name = `HaqSaathi_complaint_${date.toISOString().slice(0, 10)}.pdf`;
    }

    try {
      const pdf = await htmlToPdf(html);
      if (metrics) metrics.pdfsGenerated++;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(pdf);
    } catch (err) {
      console.error('PDF generation failed:', (err as Error)?.message);
      res.status(503).json({ error: 'pdf_failed' });
    }
  });

  return router;
}
