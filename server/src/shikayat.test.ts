import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { LlmError, type LlmProvider } from './llm/provider';
import { MetricsStore } from './metrics/store';
import { draftComplaint, templateLetter } from './services/complaint';

const fake = (replies: Array<string | Error>): LlmProvider => {
  const q = [...replies];
  return {
    name: 'fake',
    model: 'f',
    async generate() {
      const r = q.shift() ?? new LlmError('llm_unavailable', 'x');
      if (r instanceof Error) throw r;
      return r;
    },
  };
};

const NOW = new Date('2026-11-29T08:00:00Z');

describe('complaint letter — template (demo mode)', () => {
  it('Hindi: formal letter around the user’s own words, placeholders for unknowns', async () => {
    const r = await draftComplaint(
      { transcript: 'Teen mahine se pension nahi aayi', lang: 'hi' },
      null,
      NOW,
    );
    expect(r.source).toBe('rules');
    expect(r.letterLocal).toContain('सेवा में');
    expect(r.letterLocal).toContain('“Teen mahine se pension nahi aayi”');
    expect(r.letterLocal).toContain('[ज़िला]');
    expect(r.letterLocal).toContain('[गाँव]');
    expect(r.letterLocal).toContain('[नाम]');
    expect(r.letterLocal).toContain('2026-11-29');
    // English copy is honest: the complaint stays in the original words, with a note.
    expect(r.letterEnglish).toContain('Block Development Officer');
    expect(r.letterEnglish).toContain("in the applicant's own words, in हिन्दी");
    expect(r.letterEnglish).toContain('[District]');
    expect(r.summaryLocal).toBe('Teen mahine se pension nahi aayi');
  });

  it('uses given details instead of placeholders', () => {
    const l = templateLetter(
      'hi',
      { transcript: 'x x x', lang: 'hi', name: 'सुनीता', district: 'गया', village: 'रामपुर' },
      '2026-11-29',
    );
    expect(l).toContain('मैं, सुनीता, ग्राम रामपुर, ज़िला गया');
    expect(l).not.toContain('[ज़िला]');
  });

  it('Urdu and Tamil templates are localized', async () => {
    expect(
      (await draftComplaint({ transcript: 'پنشن نہیں آئی', lang: 'ur' }, null, NOW)).letterLocal,
    ).toContain('[ضلع]');
    expect(
      (await draftComplaint({ transcript: 'ஓய்வூதியம் வரவில்லை', lang: 'ta' }, null, NOW)).letterLocal,
    ).toContain('[மாவட்டம்]');
  });
});

describe('complaint letter — LLM', () => {
  const good = JSON.stringify({
    letterLocal: 'सेवा में, खंड विकास अधिकारी… तीन महीने से मेरी पेंशन नहीं आई है। [ज़िला] [गाँव]',
    letterEnglish:
      'To, The Block Development Officer… My pension has not come for three months. [District] [Village]',
    summaryLocal: 'तीन महीने से पेंशन नहीं आई।',
  });

  it('returns the drafted letter', async () => {
    const r = await draftComplaint(
      { transcript: 'Teen mahine se pension nahi aayi', lang: 'hi' },
      fake([good]),
      NOW,
    );
    expect(r).toMatchObject({ source: 'llm', summaryLocal: 'तीन महीने से पेंशन नहीं आई।' });
  });

  it('falls back to the template on bad output or errors', async () => {
    const bad = await draftComplaint(
      { transcript: 'Teen mahine se pension nahi aayi', lang: 'hi' },
      fake(['{"letterLocal":"x"}', 'nope']),
      NOW,
    );
    expect(bad.source).toBe('rules');
    const err = await draftComplaint(
      { transcript: 'Teen mahine se pension nahi aayi', lang: 'hi' },
      fake([new LlmError('llm_timeout', 't'), new LlmError('llm_timeout', 't')]),
      NOW,
    );
    expect(err.source).toBe('rules');
  });
});

describe('POST /api/complaint', () => {
  it('drafts a letter and counts it (no content stored)', async () => {
    const metrics = new MetricsStore();
    const app = createApp({ ...loadConfig({}), staticDir: '/x' }, { metrics });
    const res = await request(app)
      .post('/api/complaint')
      .send({ transcript: 'Teen mahine se pension nahi aayi', lang: 'hinglish', district: 'Gaya' });
    expect(res.status).toBe(200);
    expect(res.body.letterLocal).toContain('zila Gaya');
    expect(res.body.letterLocal).toContain('[Gaon]');
    expect(metrics.snapshot().complaintsDrafted).toBe(1);
    expect(JSON.stringify(metrics.snapshot())).not.toContain('pension');
  });

  it.each([
    [{}],
    [{ transcript: 'ab', lang: 'hi' }],
    [{ transcript: 'x'.repeat(5000), lang: 'hi' }],
  ])('rejects invalid input %#', async (body) => {
    const app = createApp({ ...loadConfig({}), staticDir: '/x' });
    expect((await request(app).post('/api/complaint').send(body)).status).toBe(400);
  });
});

describe('metrics', () => {
  const setup = () => {
    const metrics = new MetricsStore();
    const app = createApp(
      { ...loadConfig({}), staticDir: '/x' },
      { metrics, htmlToPdf: async () => Buffer.from('%PDF') },
    );
    return { app, metrics };
  };

  it('counts events and server-side actions', async () => {
    const { app } = setup();
    const ev = (b: object) => request(app).post('/api/metrics/event').send(b);
    expect((await ev({ type: 'session_start', lang: 'hi' })).status).toBe(204);
    await ev({ type: 'session_start', lang: 'ta' });
    await ev({ type: 'language_selected', lang: 'ta' });
    await ev({ type: 'followup_asked' });
    await ev({ type: 'field_confirmed' });
    await ev({ type: 'field_confirmed' });
    await ev({ type: 'field_confirmed' });
    await ev({ type: 'field_corrected' });
    await ev({ type: 'time_to_pdf', ms: 60_000 });
    await ev({ type: 'time_to_pdf', ms: 120_000 });
    await ev({ type: 'time_to_pdf', ms: 90_000 });
    await request(app)
      .post('/api/extract')
      .send({ transcript: 'Main Sunita hoon, vidhwa hoon, umar 45', lang: 'hinglish' });
    await request(app).post('/api/pdf').send({ type: 'complaint', lang: 'hi', letterLocal: 'x' });

    const m = (await request(app).get('/api/metrics')).body;
    expect(m).toMatchObject({
      sessionsStarted: 2,
      languages: { hi: 1, ta: 2 },
      followupsAsked: 1,
      fieldsConfirmed: 3,
      fieldsCorrected: 1,
      correctionRate: 0.25,
      medianMsFirstUtteranceToPdf: 90_000,
      extractions: 1,
      pdfsGenerated: 1,
    });
    expect(m.fieldsExtracted).toBeGreaterThanOrEqual(4);
  });

  it.each([
    [{ type: 'session_start' }],
    [{ type: 'session_start', lang: 'klingon' }],
    [{ type: 'followup_asked', name: 'Sunita' }], // no personal data accepted
    [{ type: 'field_corrected', value: 'Sunita Devi' }],
    [{ type: 'time_to_pdf', ms: 'fast' }],
    [{ type: 'transcript', text: 'Main Sunita hoon' }],
  ])('rejects unknown shapes / extra data %#', async (body) => {
    const { app, metrics } = setup();
    expect((await request(app).post('/api/metrics/event').send(body)).status).toBe(400);
    expect(metrics.snapshot().sessionsStarted).toBe(0);
  });

  it('extraction metrics never contain profile values', async () => {
    const { app } = setup();
    await request(app)
      .post('/api/extract')
      .send({ transcript: 'Main Sunita hoon, vidhwa hoon', lang: 'hinglish' });
    const text = JSON.stringify((await request(app).get('/api/metrics')).body);
    expect(text).not.toMatch(/Sunita|vidhwa|widow/i);
  });
});
