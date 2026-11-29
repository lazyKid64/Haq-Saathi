import { Router } from 'express';
import { z } from 'zod';
import { getScheme } from '../eligibility/schemes';
import { htmlToPdf as defaultHtmlToPdf } from '../pdf/render';
import { renderApplicationHtml, renderComplaintHtml } from '../pdf/template';
import type { MetricsStore } from '../metrics/store';
import { LangSchema, PROFILE_FIELDS } from '../profile';

/** One base64 image ≤ ~1.4 MB (the app shrinks photos to ~1400 px JPEG first). */
const MAX_IMAGE_CHARS = 1_900_000;
export const MAX_ATTACHMENTS = 6;
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** The bytes must really be the image type claimed (not just the label). */
export function isRealImage(dataUrl: string): boolean {
  const m = DATA_URL.exec(dataUrl);
  if (!m) return false;
  const head = Buffer.from(
    dataUrl.slice(dataUrl.indexOf(',') + 1, dataUrl.indexOf(',') + 25),
    'base64',
  );
  if (m[1] === 'jpeg') return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (m[1] === 'png') return head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  return (
    head.subarray(0, 4).toString('latin1') === 'RIFF' &&
    head.subarray(8, 12).toString('latin1') === 'WEBP'
  );
}

const Body = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('application'),
    lang: LangSchema,
    scheme: z.string().regex(/^[a-z0-9_]+$/),
    fields: z
      .array(z.object({ key: z.enum(PROFILE_FIELDS), value: z.string().trim().min(1).max(300) }))
      .min(1)
      .max(40),
    /** Optional photos of the user's documents — used only to build this PDF, never stored. */
    attachments: z
      .array(
        z.object({
          doc: z.string().regex(/^doc\.[a-z_]+$/),
          dataUrl: z.string().max(MAX_IMAGE_CHARS),
        }),
      )
      .max(MAX_ATTACHMENTS)
      .optional(),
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
      const attachments = body.attachments ?? [];
      if (
        !scheme ||
        new Set(attachments.map((a) => a.doc)).size !== attachments.length ||
        attachments.some((a) => !scheme.documents.includes(a.doc) || !isRealImage(a.dataUrl))
      ) {
        res.status(400).json({ error: 'invalid_input' });
        return;
      }
      html = renderApplicationHtml({
        lang: body.lang,
        scheme,
        fields: body.fields,
        attachments,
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
