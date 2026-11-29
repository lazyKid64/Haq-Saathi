import { Router } from 'express';
import type { AppConfig } from '../config';

export function healthRouter(config: AppConfig): Router {
  const router = Router();
  router.get('/health', (_req, res) => {
    res.json({ ok: true, mock: config.mock });
  });
  return router;
}
