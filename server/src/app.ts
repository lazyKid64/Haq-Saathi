import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import express, { type Express } from 'express';
import type { AppConfig } from './config';
import type { LlmProvider } from './llm';
import { rateLimit } from './middleware/rateLimit';
import { engineRouter } from './routes/engine';
import { pdfRouter } from './routes/pdf';
import { healthRouter } from './routes/health';
import { shikayatRouter } from './routes/shikayat';
import { transcribeRouter } from './routes/transcribe';
import { MetricsStore } from './metrics/store';

export interface AppDeps {
  /** null = mock / rule-based mode. */
  llm?: LlmProvider | null;
  /** HTML → PDF renderer (injectable for tests). */
  htmlToPdf?: (html: string) => Promise<Buffer>;
  metrics?: MetricsStore;
}

export function createApp(config: AppConfig, deps: AppDeps = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  // gzip text responses (JS, CSS, JSON, SVG): ~3× smaller on slow rural networks.
  // Already-compressed files (fonts, PNGs) and PDFs are left alone by its filter.
  app.use(compression({ threshold: 1024 }));
  // Application PDFs may carry document photos (validated in the route); everything else stays small.
  app.use('/api/pdf', express.json({ limit: '12mb' }));
  app.use(express.json({ limit: '256kb' }));

  const llm = deps.llm ?? null;
  // Report mock when no provider could be built (e.g. unknown LLM_PROVIDER).
  const effective = { ...config, mock: config.mock || !llm };

  app.use('/api', healthRouter(effective));
  // Only expensive endpoints (LLM calls, PDF rendering) are rate-limited per IP;
  // cheap rule checks are not, so many users behind one Wi-Fi/NAT don't get blocked.
  const limiter = rateLimit({ windowMs: 60_000, max: config.rateLimitPerMin });
  app.use(
    ['/api/extract', '/api/normalize-answer', '/api/complaint', '/api/pdf', '/api/transcribe'],
    limiter,
  );
  app.use('/api/metrics/event', rateLimit({ windowMs: 60_000, max: config.rateLimitPerMin * 5 }));
  const metrics = deps.metrics ?? new MetricsStore();
  app.use('/api', engineRouter(llm, metrics));
  app.use('/api', pdfRouter(config.staticDir, deps.htmlToPdf, metrics));
  app.use('/api', shikayatRouter(llm, metrics));
  app.use('/api', transcribeRouter(llm));

  // Unknown API routes → JSON 404 (never fall through to the SPA).
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // Built frontend + SPA fallback for client-side routes (/app, /metrics, …).
  const indexHtml = path.join(config.staticDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(config.staticDir, {
        index: false,
        maxAge: '1h',
        // Vite's hashed assets (JS, CSS, fonts) never change → cache for a year.
        setHeaders: (res, filePath) => {
          if (/[\\/]assets[\\/]/.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    // '/' gets the prerendered landing page (paints before JS on slow phones).
    const landingHtml = path.join(config.staticDir, 'landing.html');
    const hasLanding = fs.existsSync(landingHtml);
    app.get('/', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(hasLanding ? landingHtml : indexHtml);
    });
    app.get('*', (_req, res) => {
      res.sendFile(indexHtml);
    });
  }

  // Last-resort error handler: friendly code, never a stack trace.
  app.use(
    (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      const status =
        typeof err === 'object' && err && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      if (status >= 500) console.error('Unhandled error:', (err as Error)?.message ?? err);
      res.status(status).json({ error: status === 400 ? 'bad_request' : 'server_error' });
    },
  );

  return app;
}
