import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { findOverflow, findSmallTargets, pdfText, trackConsole } from './helpers';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test.describe('Shikayat (complaint) — keyboard path', () => {
  test.beforeEach(async ({ request }) => {
    const { mock } = await (await request.get('/api/health')).json();
    test.skip(!mock, 'needs a demo-mode server for a deterministic letter');
  });

  test('Hindi: complaint → district → skip village → letter → copy → PDF', async ({
    page,
  }, info) => {
    test.setTimeout(60_000);
    const problems = trackConsole(page);
    await page.goto('/app?lang=hi');
    await page.getByTestId('complaint-button').click();

    const sk = page.getByTestId('shikayat');
    await expect(sk).toHaveAttribute('data-stage', 'listen');
    await expect(page.getByTestId('bubble-app').first()).toContainText('क्या परेशानी है');
    await page.getByTestId('mode-keyboard').click();
    await page.getByTestId('text-input').fill('तीन महीने से पेंशन नहीं आई');
    await page.getByTestId('send-button').click();

    await expect(sk).toHaveAttribute('data-stage', 'district');
    await page.getByTestId('text-input').fill('गया');
    await page.getByTestId('send-button').click();
    await expect(sk).toHaveAttribute('data-stage', 'village');
    await page.getByTestId('shikayat-skip').click();

    await expect(sk).toHaveAttribute('data-stage', 'preview');
    const local = page.getByTestId('letter-local');
    await expect(local).toContainText('सेवा में');
    await expect(local).toContainText('तीन महीने से पेंशन नहीं आई');
    await expect(local).toContainText('ज़िला गया');
    await expect(local).toContainText('[गाँव]'); // unknown → placeholder, never invented
    await expect(page.getByTestId('letter-preview')).toContainText('शिकायत पत्र · हिन्दी + English');
    expect(await findOverflow(page)).toEqual([]);
    expect(await findSmallTargets(page)).toEqual([]);
    await page.screenshot({ path: info.outputPath('shikayat-hi.png'), fullPage: true });

    await page.getByTestId('complaint-copy').click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('सेवा में');
    expect(copied).toContain('Block Development Officer');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('complaint-download').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^HaqSaathi_complaint_\d{4}-\d{2}-\d{2}\.pdf$/);
    const file = info.outputPath(download.suggestedFilename());
    await download.saveAs(file);
    expect(fs.readFileSync(file).subarray(0, 5).toString()).toBe('%PDF-');
    const text = await pdfText(file);
    expect(text).toContain('BlockDevelopmentOfficer');
    // pdf.js drops some Devanagari vowel signs when extracting; match a phrase it keeps.
    expect(text).toContain('तीनमहीनेसे');
    expect(problems).toEqual([]);
  });

  test('Urdu complaint letter is right-to-left; back returns to the flow', async ({ page }) => {
    await page.goto('/app?lang=ur');
    await page.getByTestId('complaint-button').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByTestId('mode-keyboard').click();
    await page.getByTestId('text-input').fill('تین مہینے سے پنشن نہیں آئی');
    await page.getByTestId('send-button').click();
    await page.getByTestId('shikayat-skip').click(); // district
    await page.getByTestId('shikayat-skip').click(); // village
    await expect(page.getByTestId('letter-local')).toContainText('[ضلع]');
    await page.getByRole('button', { name: /پیچھے/ }).click();
    await expect(page.getByTestId('input-bar')).toBeVisible();
  });
});

test('metrics page: counters increase, no personal data', async ({ page, request }) => {
  const problems = trackConsole(page);
  const before = await (await request.get('/api/metrics')).json();
  await page.goto('/app?lang=hinglish');
  await page.getByTestId('mode-keyboard').click();
  await page.getByTestId('text-input').fill('Main Kamla hoon, vidhwa hoon, umar 61, BPL card hai');
  await page.getByTestId('send-button').click();
  await expect(page.getByTestId('followup')).toBeVisible();

  await expect
    .poll(async () => (await (await request.get('/api/metrics')).json()).followupsAsked)
    .toBeGreaterThan(before.followupsAsked);
  const after = await (await request.get('/api/metrics')).json();
  expect(after.sessionsStarted).toBeGreaterThan(before.sessionsStarted);
  expect(after.extractions).toBeGreaterThan(before.extractions);
  expect(after.languages.hinglish ?? 0).toBeGreaterThan(before.languages.hinglish ?? 0);
  // Names and words never appear (numbers like timings legitimately may).
  expect(JSON.stringify(after)).not.toMatch(/Kamla|vidhwa|widow/i);

  await page.goto('/metrics');
  await expect(page.getByTestId('metrics')).toContainText('Sessions started');
  await expect(page.getByTestId('metrics')).toContainText('Hinglish');
  await expect(page.getByTestId('metrics')).not.toContainText('Kamla');
  expect(problems).toEqual([]);
});

test('metrics endpoint rejects anything but known anonymous events', async ({ request }) => {
  const bad = await request.post('/api/metrics/event', {
    data: { type: 'followup_asked', name: 'Kamla' },
  });
  expect(bad.status()).toBe(400);
  const ok = await request.post('/api/metrics/event', { data: { type: 'followup_asked' } });
  expect(ok.status()).toBe(204);
});
