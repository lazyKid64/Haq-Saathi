import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from './app';
import { loadConfig, parseTrustProxy } from './config';
import { GeminiProvider } from './llm/gemini';
import { LlmError, type LlmProvider } from './llm/provider';
import { ConflictSchema, PROFILE_FIELDS, ProfileSchema } from './profile';

const SUNITA =
  'Main Sunita hoon, vidhwa hoon, umar 45, do bachche hain, do bigha zameen hai, BPL card hai, gas connection nahi hai';

/** Response contracts (§7). */
const ExtractResponse = z.object({
  profile: ProfileSchema,
  confidence: z.record(z.enum(PROFILE_FIELDS), z.number().min(0).max(1)),
  conflicts: z.array(ConflictSchema),
  originalTerms: z.record(z.enum(PROFILE_FIELDS), z.string()),
  source: z.enum(['llm', 'rules']),
});
const NormalizeResponse = z.object({
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  confidence: z.number().min(0).max(1),
  intent: z.enum(['yes', 'no', 'value', 'unclear']).optional(),
  related: z.record(z.unknown()).optional(),
  source: z.enum(['llm', 'rules']),
});
const EligibilityResponse = z.object({
  eligible: z.array(z.string()),
  ineligible: z.array(z.object({ id: z.string(), reason: z.string() })),
  undecided: z.array(z.object({ id: z.string(), missingFields: z.array(z.enum(PROFILE_FIELDS)) })),
  nextQuestion: z.enum(PROFILE_FIELDS).optional(),
});

function fakeLlm(replies: Array<string | Error>): LlmProvider & { calls: number } {
  const q = [...replies];
  const llm = {
    name: 'fake',
    model: 'fake-1',
    calls: 0,
    async generate() {
      llm.calls++;
      const r = q.shift() ?? new LlmError('llm_unavailable', 'no more replies');
      if (r instanceof Error) throw r;
      return r;
    },
  };
  return llm;
}

const mockApp = () => createApp({ ...loadConfig({}), staticDir: '/nonexistent' });
const llmApp = (llm: LlmProvider) =>
  createApp({ ...loadConfig({ LLM_API_KEY: 'test' }), staticDir: '/nonexistent' }, { llm });

describe('POST /api/extract', () => {
  it('mock mode extracts the Sunita persona (no key)', async () => {
    const res = await request(mockApp())
      .post('/api/extract')
      .send({ transcript: SUNITA, lang: 'hinglish' });
    expect(res.status).toBe(200);
    const body = ExtractResponse.parse(res.body);
    expect(body.source).toBe('rules');
    expect(body.profile).toMatchObject({
      name: 'Sunita',
      age: 45,
      marital_status: 'widow',
      land_unit: 'bigha',
    });
    expect(body.profile.land_acres).toBe(1.24);
  });

  it('uses the LLM when available and computes land_acres in code', async () => {
    const reply = JSON.stringify({
      profile: {
        name: 'Sunita',
        age: '45',
        marital_status: 'bewa',
        land_value: 2,
        land_unit: 'बीघा',
        land_acres: 999,
      },
      confidence: { name: 0.95, age: 0.9, marital_status: 0.8, land_value: 0.9, land_unit: 0.9 },
      originalTerms: { name: 'Sunita', age: 'umar 45', marital_status: 'vidhwa' },
      conflicts: [],
    });
    const res = await request(llmApp(fakeLlm([reply])))
      .post('/api/extract')
      .send({ transcript: SUNITA, lang: 'hinglish' });
    const body = ExtractResponse.parse(res.body);
    expect(body.source).toBe('llm');
    expect(body.profile).toMatchObject({
      age: 45,
      marital_status: 'widow',
      land_unit: 'bigha',
      land_acres: 1.24,
    });
    expect(body.confidence.has_bpl_card).toBeUndefined();
  });

  it('retries once on invalid JSON, then succeeds', async () => {
    const llm = fakeLlm([
      'not json',
      JSON.stringify({ profile: { name: 'Sunita' }, confidence: { name: 0.9 } }),
    ]);
    const res = await request(llmApp(llm))
      .post('/api/extract')
      .send({ transcript: SUNITA, lang: 'hi' });
    expect(res.body.source).toBe('llm');
    expect(llm.calls).toBe(2);
  });

  it('falls back to rules after two bad replies', async () => {
    const llm = fakeLlm(['nope', '{"profile": 5}']);
    const res = await request(llmApp(llm))
      .post('/api/extract')
      .send({ transcript: SUNITA, lang: 'hi' });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('rules');
    expect(res.body.profile.age).toBe(45);
  });

  it('falls back to rules on LLM timeout', async () => {
    const llm = fakeLlm([new LlmError('llm_timeout', 't'), new LlmError('llm_timeout', 't')]);
    const res = await request(llmApp(llm))
      .post('/api/extract')
      .send({ transcript: SUNITA, lang: 'hi' });
    expect(res.status).toBe(200);
    expect(res.body.source).toBe('rules');
  });

  it('drops values of the wrong type instead of failing', async () => {
    const reply = JSON.stringify({
      profile: { age: 'not a number', gender: 'robot', has_bpl_card: 'maybe', name: 'Asha' },
      confidence: {},
    });
    const res = await request(llmApp(fakeLlm([reply])))
      .post('/api/extract')
      .send({ transcript: 'x', lang: 'hi' });
    const body = ExtractResponse.parse(res.body);
    expect(body.profile).toMatchObject({
      age: null,
      gender: null,
      has_bpl_card: null,
      name: 'Asha',
    });
    expect(body.confidence.name).toBe(0.7);
  });

  it('merges into existingProfile and records a conflict on disagreement', async () => {
    const res = await request(mockApp())
      .post('/api/extract')
      .send({
        transcript: 'meri umar pachaas saal hai',
        lang: 'hinglish',
        existingProfile: { name: 'Sunita', age: 45 },
      });
    const body = ExtractResponse.parse(res.body);
    expect(body.profile.name).toBe('Sunita');
    expect(body.profile.age).toBe(50);
    expect(body.conflicts).toContainEqual({ field: 'age', values: [45, 50] });
  });

  it.each([
    [{}],
    [{ transcript: '', lang: 'hi' }],
    [{ transcript: 'x', lang: 'klingon' }],
    [{ transcript: 'x'.repeat(5000), lang: 'hi' }],
  ])('rejects invalid input %#', async (body) => {
    const res = await request(mockApp()).post('/api/extract').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_input' });
  });
});

describe('POST /api/normalize-answer', () => {
  const post = (app: ReturnType<typeof mockApp>, body: object) =>
    request(app).post('/api/normalize-answer').send(body);

  it.each([
    [{ field: 'has_lpg_connection', transcript: 'haan', lang: 'hinglish' }, true],
    [{ field: 'has_lpg_connection', transcript: 'இல்லை', lang: 'ta' }, false],
    [{ field: 'age', transcript: 'pachees saal', lang: 'hinglish' }, 25],
    [{ field: 'age', transcript: 'saade paintalis', lang: 'hinglish' }, 45],
    [{ field: 'annual_income', transcript: 'dedh lakh', lang: 'hinglish' }, 150000],
    [{ field: 'marital_status', transcript: 'bewa', lang: 'hinglish' }, 'widow'],
    [{ field: 'house_type', transcript: 'mitti ka ghar', lang: 'hinglish' }, 'kaccha'],
  ])('%o → %s', async (body, value) => {
    const res = await post(mockApp(), body);
    const r = NormalizeResponse.parse(res.body);
    expect(r.value).toBe(value);
    expect(r.confidence).toBeGreaterThanOrEqual(0.8);
  });

  it('land_value also returns the unit', async () => {
    const r = NormalizeResponse.parse(
      (
        await post(mockApp(), {
          field: 'land_value',
          transcript: 'saade teen bigha',
          lang: 'hinglish',
        })
      ).body,
    );
    expect(r).toMatchObject({ value: 3.5, related: { land_unit: 'bigha' } });
  });

  it("names keep the user's words with confidence < 0.8 (forces read-back)", async () => {
    const r = NormalizeResponse.parse(
      (
        await post(mockApp(), {
          field: 'name',
          transcript: 'mera naam sunita devi hai',
          lang: 'hinglish',
        })
      ).body,
    );
    expect(r.value).toBe('Sunita Devi');
    expect(r.confidence).toBeLessThan(0.8);
  });

  it('confirm mode: yes / no / corrected value', async () => {
    const app = mockApp();
    const yes = (
      await post(app, { field: 'name', transcript: 'haan ji', lang: 'hinglish', mode: 'confirm' })
    ).body;
    const no = (
      await post(app, { field: 'name', transcript: 'nahi', lang: 'hinglish', mode: 'confirm' })
    ).body;
    const fix = (
      await post(app, { field: 'age', transcript: 'chhiyalis', lang: 'hinglish', mode: 'confirm' })
    ).body;
    expect(yes.intent).toBe('yes');
    expect(no.intent).toBe('no');
    expect(fix).toMatchObject({ intent: 'value', value: 46 });
  });

  it('confirm mode on a boolean field returns the answer as the value', async () => {
    const r = (
      await post(mockApp(), {
        field: 'has_bpl_card',
        transcript: 'nahi hai',
        lang: 'hinglish',
        mode: 'confirm',
      })
    ).body;
    expect(r).toMatchObject({ intent: 'value', value: false });
  });

  it('"pata nahi" (don\'t know) → null value, not "no"', async () => {
    const r = NormalizeResponse.parse(
      (await post(mockApp(), { field: 'has_bpl_card', transcript: 'pata nahi', lang: 'hinglish' }))
        .body,
    );
    expect(r).toMatchObject({ value: null, confidence: 0 });
  });

  it('uses the LLM only when rules fail', async () => {
    const llm = fakeLlm([JSON.stringify({ value: true, confidence: 0.8 })]);
    const r = (
      await post(llmApp(llm), {
        field: 'has_bpl_card',
        transcript: 'card toh bana hua hai',
        lang: 'hinglish',
      })
    ).body;
    expect(r).toMatchObject({ value: true, source: 'llm' });
    const llm2 = fakeLlm([]);
    await post(llmApp(llm2), { field: 'age', transcript: '45', lang: 'hi' });
    expect(llm2.calls).toBe(0);
  });

  it('rejects unknown fields', async () => {
    const res = await post(mockApp(), { field: 'password', transcript: 'x', lang: 'hi' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/eligibility', () => {
  it('Sunita → widow pension + PMUY, asks income tax next', async () => {
    const extracted = (
      await request(mockApp()).post('/api/extract').send({ transcript: SUNITA, lang: 'hinglish' })
    ).body;
    const res = await request(mockApp())
      .post('/api/eligibility')
      .send({ profile: extracted.profile });
    const r = EligibilityResponse.parse(res.body);
    expect(r.eligible).toEqual(['nsap_widow', 'pmuy']);
    expect(r.nextQuestion).toBe('is_income_tax_payer');
  });

  it('accepts a partial profile', async () => {
    const res = await request(mockApp())
      .post('/api/eligibility')
      .send({ profile: { age: 30 } });
    const r = EligibilityResponse.parse(res.body);
    expect(r.undecided).toHaveLength(3);
    expect(r.ineligible).toEqual([{ id: 'nsap_widow', reason: 'reason.not_met.age' }]);
  });

  it('rejects a bad profile', async () => {
    const res = await request(mockApp())
      .post('/api/eligibility')
      .send({ profile: { age: 'old' } });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/schemes', () => {
  it('lists public scheme metadata without rules', async () => {
    const res = await request(mockApp()).get('/api/schemes');
    expect(res.body.schemes).toHaveLength(4);
    expect(res.body.schemes[0]).not.toHaveProperty('eligibility');
    expect(res.body.schemes[0].formFields.length).toBeGreaterThan(0);
  });
});

describe('health + rate limit', () => {
  it('health reports mock=false only with a working provider', async () => {
    expect((await request(mockApp()).get('/api/health')).body).toEqual({ ok: true, mock: true });
    expect((await request(llmApp(fakeLlm([]))).get('/api/health')).body).toEqual({
      ok: true,
      mock: false,
    });
    const keyNoProvider = createApp({ ...loadConfig({ LLM_API_KEY: 'k' }), staticDir: '/x' });
    expect((await request(keyNoProvider).get('/api/health')).body.mock).toBe(true);
  });

  it('returns 429 after the per-minute limit', async () => {
    const app = createApp({ ...loadConfig({ RATE_LIMIT_PER_MIN: '3' }), staticDir: '/x' });
    const post = () =>
      request(app)
        .post('/api/normalize-answer')
        .send({ field: 'age', transcript: '45', lang: 'hi' });
    for (let i = 0; i < 3; i++) expect((await post()).status).toBe(200);
    // Cheap endpoints are never limited.
    for (let i = 0; i < 5; i++) expect((await request(app).get('/api/schemes')).status).toBe(200);
    const res = await post();
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: 'rate_limited' });
  });

  it('behind a proxy (TRUST_PROXY=true), each visitor gets their own limit', async () => {
    const app = createApp({
      ...loadConfig({ RATE_LIMIT_PER_MIN: '2', TRUST_PROXY: 'true' }),
      staticDir: '/x',
    });
    const post = (ip: string) =>
      request(app)
        .post('/api/normalize-answer')
        .set('X-Forwarded-For', ip)
        .send({ field: 'age', transcript: '45', lang: 'hi' });
    expect((await post('203.0.113.1')).status).toBe(200);
    expect((await post('203.0.113.1')).status).toBe(200);
    expect((await post('203.0.113.1')).status).toBe(429);
    // A different visitor through the same proxy is not blocked.
    expect((await post('203.0.113.2')).status).toBe(200);
  });

  it('TRUST_PROXY=false ignores X-Forwarded-For (no spoofing a fresh limit)', async () => {
    const app = createApp({
      ...loadConfig({ RATE_LIMIT_PER_MIN: '1', TRUST_PROXY: 'false' }),
      staticDir: '/x',
    });
    const post = (ip: string) =>
      request(app)
        .post('/api/normalize-answer')
        .set('X-Forwarded-For', ip)
        .send({ field: 'age', transcript: '45', lang: 'hi' });
    expect((await post('203.0.113.1')).status).toBe(200);
    expect((await post('203.0.113.9')).status).toBe(429);
  });

  it('parses TRUST_PROXY', () => {
    expect(parseTrustProxy(undefined)).toBe('loopback');
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy('false')).toBe(false);
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy('loopback, 10.0.0.0/8')).toBe('loopback, 10.0.0.0/8');
  });
});

describe('GeminiProvider', () => {
  it('sends the key in a header, never in the URL', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"a":1}' }] } }] }),
          { status: 200 },
        ),
    );
    const g = new GeminiProvider(
      'SECRET',
      'gemini-3.5-flash',
      fetchMock as unknown as typeof fetch,
    );
    expect(await g.generate({ system: 's', prompt: 'p', json: true })).toBe('{"a":1}');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('SECRET');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('SECRET');
    expect(JSON.parse(init.body as string).generationConfig.responseMimeType).toBe(
      'application/json',
    );
  });

  it('maps HTTP errors to LlmError without leaking the key', async () => {
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ error: { message: 'denied' } }), { status: 403 }),
    );
    const g = new GeminiProvider('SECRET', 'm', fetchMock as unknown as typeof fetch);
    const err = await g.generate({ system: 's', prompt: 'p' }).catch((e) => e);
    expect(err).toBeInstanceOf(LlmError);
    expect(err.code).toBe('llm_unavailable');
    expect(String(err.message)).not.toContain('SECRET');
  });

  it('disables thinking, and retries without it if the model rejects that', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'thinkingBudget is not supported' } }), {
          status: 400,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }), {
          status: 200,
        }),
      );
    const g = new GeminiProvider('k', 'm', fetchMock as unknown as typeof fetch);
    expect(await g.generate({ system: 's', prompt: 'p' })).toBe('ok');
    const first = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    const second = JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string);
    expect(first.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(second.generationConfig.thinkingConfig).toBeUndefined();
  });

  it('maps timeouts to llm_timeout', async () => {
    const fetchMock = vi.fn(async () => {
      throw Object.assign(new Error('t'), { name: 'TimeoutError' });
    });
    const g = new GeminiProvider('k', 'm', fetchMock as unknown as typeof fetch);
    await expect(g.generate({ system: 's', prompt: 'p' })).rejects.toMatchObject({
      code: 'llm_timeout',
    });
  });
});

describe('POST /api/transcribe (backup speech engine)', () => {
  const audio = Buffer.alloc(4000, 1);
  it('demo mode → 503 stt_unavailable', async () => {
    const res = await request(mockApp())
      .post('/api/transcribe?lang=hi')
      .set('Content-Type', 'audio/webm')
      .send(audio);
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: 'stt_unavailable' });
  });

  it('sends the audio to the LLM and returns the transcript', async () => {
    let seen: { mime?: string; bytes?: number; prompt?: string } = {};
    const llm: LlmProvider = {
      name: 'fake',
      model: 'f',
      async generate(req) {
        seen = { mime: req.audio?.mimeType, bytes: req.audio?.data.length, prompt: req.prompt };
        return '“मैं सुनीता हूँ”';
      },
    };
    const res = await request(llmApp(llm))
      .post('/api/transcribe?lang=hi')
      .set('Content-Type', 'audio/webm;codecs=opus')
      .send(audio);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ transcript: 'मैं सुनीता हूँ' });
    expect(seen).toMatchObject({ mime: 'audio/webm', bytes: 4000 });
    expect(seen.prompt).toContain('Devanagari');
  });

  it.each([
    ['?lang=klingon', 'audio/webm', audio],
    ['?lang=hi', 'text/plain', audio],
    ['?lang=hi', 'audio/webm', Buffer.alloc(10)],
  ])('rejects bad input %s %s', async (q, type, body) => {
    const res = await request(llmApp(fakeLlm([])))
      .post(`/api/transcribe${q}`)
      .set('Content-Type', type)
      .send(body);
    expect(res.status).toBe(400);
  });

  it('LLM failure → friendly 503', async () => {
    const res = await request(
      llmApp(fakeLlm([new LlmError('llm_timeout', 't'), new LlmError('llm_timeout', 't')])),
    )
      .post('/api/transcribe?lang=ta')
      .set('Content-Type', 'audio/ogg')
      .send(audio);
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: 'stt_failed' });
  });
});
