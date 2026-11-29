import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import type { AppConfig } from './config';
import { healthRouter } from './routes/health';

export function createApp(config: AppConfig): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use('/api', healthRouter(config));

  // Unknown API routes → JSON 404 (never fall through to the SPA).
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // Built frontend + SPA fallback for client-side routes (/app, /metrics, …).
  const indexHtml = path.join(config.staticDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(config.staticDir, { index: false, maxAge: '1h' }));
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
      res.status(status).json({ error: status === 400 ? 'bad_request' : 'server_error' });
    },
  );

  return app;
}
