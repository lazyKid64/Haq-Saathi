import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';

describe('config', () => {
  it('is in mock mode when no key is set', () => {
    expect(loadConfig({}).mock).toBe(true);
  });
  it('is not mock when a key is set', () => {
    expect(loadConfig({ LLM_API_KEY: 'x' }).mock).toBe(false);
  });
  it('MOCK_LLM=true forces mock even with a key', () => {
    expect(loadConfig({ LLM_API_KEY: 'x', MOCK_LLM: 'true' }).mock).toBe(true);
  });
  it('defaults to port 8080', () => {
    expect(loadConfig({}).port).toBe(8080);
  });
});

describe('app', () => {
  const staticDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-static-'));
  fs.writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><title>t</title>');
  const app = createApp({ ...loadConfig({}), staticDir });

  it('GET /api/health → ok + mock flag', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, mock: true });
  });

  it('unknown /api route → JSON 404, not the SPA', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not_found' });
  });

  it('client routes fall back to index.html', async () => {
    const res = await request(app).get('/app');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>t</title>');
  });

  it('malformed JSON → friendly 400 without stack trace', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'bad_request' });
  });
});
