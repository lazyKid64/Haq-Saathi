import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { loadConfig } from '../config';
import { getScheme } from '../eligibility/schemes';
import { findBrowser, htmlToPdf } from './render';
import { escapeHtml, renderApplicationHtml, renderComplaintHtml } from './template';

const widow = getScheme('nsap_widow')!;
const base = { scheme: widow, date: new Date('2026-11-29T10:00:00Z'), staticDir: '/nonexistent' };

describe('application PDF template', () => {
  it('is titled honestly and localized (Hindi)', () => {
    const html = renderApplicationHtml({
      ...base,
      lang: 'hi',
      fields: [{ key: 'name', value: 'सुनीता' }],
    });
    expect(html).toContain('आवेदन की जानकारी — हक़ साथी द्वारा भरी गई');
    expect(html).toContain('यह सरकारी फ़ॉर्म नहीं है');
    expect(html).toContain('<td class="k">नाम</td><td>सुनीता</td>');
    expect(html).toContain('पति का मृत्यु प्रमाण पत्र'); // documents checklist
    expect(html).toContain('अंतिम फ़ैसला सरकारी दफ़्तर करेगा');
    expect(html).toContain('https://nsap.nic.in/'); // official source
    expect(html).toContain('2026-11-29');
    expect(html).toContain('dir="ltr"');
  });

  it('is right-to-left for Urdu', () => {
    const html = renderApplicationHtml({
      ...base,
      lang: 'ur',
      fields: [{ key: 'age', value: '45' }],
    });
    expect(html).toContain('<html lang="ur" dir="rtl">');
    expect(html).toContain('عمر');
  });

  it('escapes user values (no HTML injection)', () => {
    const html = renderApplicationHtml({
      ...base,
      lang: 'en',
      fields: [{ key: 'name', value: '<img src=x onerror=alert(1)>' }],
    });
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('complaint has local letter + English copy', () => {
    const html = renderComplaintHtml({
      lang: 'hi',
      letterLocal: 'सेवा में…',
      letterEnglish: 'To…',
      date: base.date,
      staticDir: '/x',
    });
    expect(html).toContain('शिकायत पत्र');
    expect(html).toContain('सेवा में…');
    expect(html).toContain('To…');
  });

  it('escapeHtml', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });
});

describe('POST /api/pdf', () => {
  const fakePdf = async () => Buffer.from('%PDF-1.4 fake');
  const app = createApp({ ...loadConfig({}), staticDir: '/nonexistent' }, { htmlToPdf: fakePdf });

  it('returns a PDF download with the right filename', async () => {
    const res = await request(app)
      .post('/api/pdf')
      .send({
        type: 'application',
        lang: 'hi',
        scheme: 'nsap_widow',
        fields: [{ key: 'name', value: 'Sunita' }],
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="HaqSaathi_nsap_widow_\d{4}-\d{2}-\d{2}\.pdf"$/,
    );
  });

  it.each([
    [{ type: 'application', lang: 'hi', scheme: 'nope', fields: [{ key: 'name', value: 'x' }] }],
    [{ type: 'application', lang: 'hi', scheme: 'pmuy', fields: [] }],
    [
      {
        type: 'application',
        lang: 'hi',
        scheme: 'pmuy',
        fields: [{ key: 'password', value: 'x' }],
      },
    ],
    [{ type: 'complaint', lang: 'hi' }],
    [{ type: 'other' }],
  ])('rejects invalid input %#', async (body) => {
    const res = await request(app).post('/api/pdf').send(body);
    expect(res.status).toBe(400);
  });

  // 1×1 PNG
  const PNG =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const appBody = (attachments: unknown) => ({
    type: 'application',
    lang: 'en',
    scheme: 'nsap_widow',
    fields: [{ key: 'name', value: 'Sunita' }],
    attachments,
  });

  it('puts document photos on their own pages', async () => {
    let html = '';
    const spy = createApp(
      { ...loadConfig({}), staticDir: '/x' },
      {
        htmlToPdf: async (h) => {
          html = h;
          return Buffer.from('%PDF-1.4 fake');
        },
      },
    );
    const res = await request(spy)
      .post('/api/pdf')
      .send(appBody([{ doc: 'doc.death_certificate', dataUrl: PNG }]));
    expect(res.status).toBe(200);
    expect(html).toContain('<section class="att">');
    expect(html).toContain('Attached documents');
    expect(html).toContain(`<img src="${PNG}"`);
  });

  it('accepts a realistic photo (bigger than the normal 256 kB JSON limit)', async () => {
    const big = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(600_000);
    const res = await request(app)
      .post('/api/pdf')
      .send(appBody([{ doc: 'doc.aadhaar', dataUrl: big }]));
    expect(res.status).toBe(200);
  });

  it.each([
    [
      'not an image (label says jpeg)',
      [
        {
          doc: 'doc.aadhaar',
          dataUrl: 'data:image/jpeg;base64,' + Buffer.from('<script>x</script>').toString('base64'),
        },
      ],
    ],
    [
      'svg (could carry script)',
      [{ doc: 'doc.aadhaar', dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }],
    ],
    ['document not needed for this scheme', [{ doc: 'doc.job_card', dataUrl: PNG }]],
    ['too many photos', Array.from({ length: 7 }, () => ({ doc: 'doc.aadhaar', dataUrl: PNG }))],
    [
      'photo too large',
      [{ doc: 'doc.aadhaar', dataUrl: 'data:image/jpeg;base64,/9j/' + 'A'.repeat(2_000_000) }],
    ],
  ])('rejects attachments: %s', async (_label, attachments) => {
    const res = await request(app).post('/api/pdf').send(appBody(attachments));
    expect(res.status).toBe(400);
  });

  it('keeps the small JSON limit on other routes', async () => {
    const res = await request(app)
      .post('/api/extract')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ transcript: 'x'.repeat(300_000), lang: 'en' }));
    expect(res.status).toBe(413);
  });

  it('renderer failure → friendly 503', async () => {
    const broken = createApp(
      { ...loadConfig({}), staticDir: '/x' },
      {
        htmlToPdf: async () => {
          throw new Error('boom');
        },
      },
    );
    const res = await request(broken)
      .post('/api/pdf')
      .send({ type: 'complaint', lang: 'hi', letterLocal: 'x' });
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: 'pdf_failed' });
  });
});

// Real rendering — runs only where a Chromium-based browser exists (Docker, dev machines).
describe.skipIf(!findBrowser())('real PDF rendering', () => {
  it('renders Hindi, Tamil, Bengali and Urdu into a valid PDF with embedded fonts', async () => {
    const fields = [
      { key: 'name' as const, value: 'सुनीता' },
      { key: 'village' as const, value: 'திருவள்ளூர்' },
      { key: 'district' as const, value: 'বর্ধমান' },
      { key: 'state' as const, value: 'لکھنؤ' },
    ];
    const pdf = await htmlToPdf(renderApplicationHtml({ ...base, lang: 'hi', fields }));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(10_000);
  }, 60_000);
});
