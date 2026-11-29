import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { findOverflow, pdfText, trackConsole } from './helpers';

/**
 * Core flow end to end via the KEYBOARD path (speech can't run headless).
 * Runs against a server in demo/mock mode for deterministic extraction:
 *   docker run -d -p 8081:8080 -e MOCK_LLM=true -e RATE_LIMIT_PER_MIN=1000 hs-app
 *   (the whole suite makes more than 60 expensive calls a minute from one IP)
 *   E2E_BASE_URL=http://localhost:8081 npx playwright test flow
 */

const PNG_1PX =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const SUNITA = {
  hi: 'मैं सुनीता हूँ, विधवा हूँ, उम्र 45 साल, दो बच्चे हैं, दो बीघा ज़मीन है, बीपीएल कार्ड है, गैस कनेक्शन नहीं है',
  hinglish:
    'Main Sunita hoon, vidhwa hoon, umar 45, do bachche hain, do bigha zameen hai, BPL card hai, gas connection nahi hai',
};

/** Answers for the follow-up questions the Sunita persona gets. */
const FOLLOWUP: Record<string, 'yes' | 'no' | `choice-${string}`> = {
  is_income_tax_payer: 'no',
  is_govt_employee: 'no',
  is_rural: 'yes',
  house_type: 'choice-kaccha',
};

/** Typed answers for form fields the persona didn't mention. */
const TYPED: Record<string, string> = {
  state: 'Uttar Pradesh',
  district: 'Gaya',
  village: 'Rampur',
};

async function typeAnswer(page: Page, text: string) {
  await page.getByTestId('text-input').fill(text);
  await page.getByTestId('send-button').click();
}

async function speakStep(page: Page, lang: 'hi' | 'hinglish') {
  await page.goto('/app');
  await page.getByTestId(`lang-${lang}`).click();
  await page.getByTestId('mode-keyboard').click();
  await typeAnswer(page, SUNITA[lang]);
}

async function answerFollowups(page: Page): Promise<string[]> {
  const asked: string[] = [];
  for (let i = 0; i < 10; i++) {
    const followup = page.getByTestId('followup');
    const results = page.getByTestId('result-banner');
    await expect(followup.or(results)).toBeVisible({ timeout: 15_000 });
    if (await results.isVisible()) break;
    const field = (await followup.getAttribute('data-field'))!;
    asked.push(field);
    const a = FOLLOWUP[field];
    expect(a, `unexpected question ${field}`).toBeTruthy();
    if (a === 'yes') await page.getByTestId('yes-button').click();
    else if (a === 'no') await page.getByTestId('no-button').click();
    else await page.getByTestId(a).click();
    await expect(followup.and(page.locator(`[data-field="${field}"]`))).toHaveCount(0);
  }
  return asked;
}

async function confirmAll(page: Page) {
  for (let i = 0; i < 40; i++) {
    const rb = page.getByTestId('readback');
    const done = page.getByTestId('done');
    await expect(rb.or(done)).toBeVisible({ timeout: 15_000 });
    if (await done.isVisible()) return;
    const field = (await rb.getAttribute('data-field'))!;
    const status = (await rb.getAttribute('data-status'))!;
    if (status === 'confirming') {
      await page.getByTestId('readback-card').getByTestId('yes-button').click();
    } else if (status === 'asking') {
      if (TYPED[field]) await typeAnswer(page, TYPED[field]);
      else await page.getByTestId('readback-ask').getByTestId('yes-button').click();
    } else {
      throw new Error(`unexpected status ${status} for ${field}`);
    }
    await expect(rb.and(page.locator(`[data-field="${field}"][data-status="${status}"]`)))
      .toHaveCount(0, {
        timeout: 10_000,
      })
      .catch(() => undefined);
  }
  throw new Error('read-back did not finish');
}

test.beforeEach(async ({ request }) => {
  const { mock } = await (await request.get('/api/health')).json();
  test.skip(!mock, 'flow e2e needs a demo-mode server (MOCK_LLM=true)');
});

for (const lang of ['hi', 'hinglish'] as const) {
  test(`Sunita (${lang}): language → speak → follow-up → results → read-back → PDF`, async ({
    page,
  }, info) => {
    test.setTimeout(90_000);
    const problems = trackConsole(page);
    await speakStep(page, lang);

    const asked = await answerFollowups(page);
    expect(asked).toEqual(['is_income_tax_payer', 'is_govt_employee', 'is_rural', 'house_type']);

    // Results: all four schemes.
    await expect(page.getByTestId('result-banner')).toContainText('4');
    await expect(page.getByTestId('scheme-card')).toHaveCount(4);
    expect(await findOverflow(page)).toEqual([]);
    await page.screenshot({ path: info.outputPath(`results-${lang}.png`), fullPage: true });

    // Widow pension: read back every field, ask the missing ones.
    await page.getByTestId('apply-nsap_widow').click();
    await expect(page.getByTestId('readback-counter')).toHaveText(/^1 \/ 9$/);
    await confirmAll(page);

    // Done: documents + PDF download.
    await expect(page.getByTestId('done')).toContainText('9/9');
    await expect(page.getByTestId('document-list').locator('li')).toHaveCount(6);
    await page.screenshot({ path: info.outputPath(`done-${lang}.png`), fullPage: true });

    // Optional photo of a document goes into the PDF (Hindi run only).
    await expect(page.getByTestId('photo-note')).toBeVisible();
    if (lang === 'hi') {
      await page.getByTestId('photo-input-doc-death_certificate').setInputFiles({
        name: 'certificate.png',
        mimeType: 'image/png',
        buffer: Buffer.from(PNG_1PX, 'base64'),
      });
      await expect(page.getByTestId('photo-added-doc-death_certificate')).toBeAttached();
      await expect(page.getByTestId('photo-remove-doc-death_certificate')).toBeVisible();
      expect(await findOverflow(page)).toEqual([]);
    }
    const pdfReq = page.waitForRequest('**/api/pdf');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('download-pdf').click(),
    ]);
    const sent = (await pdfReq).postDataJSON() as {
      attachments?: Array<{ doc: string; dataUrl: string }>;
    };
    if (lang === 'hi') {
      expect(sent.attachments).toHaveLength(1);
      expect(sent.attachments![0].doc).toBe('doc.death_certificate');
      expect(sent.attachments![0].dataUrl).toMatch(/^data:image\/jpeg;base64,/);
    } else {
      expect(sent.attachments).toBeUndefined();
    }
    expect(download.suggestedFilename()).toMatch(/^HaqSaathi_nsap_widow_\d{4}-\d{2}-\d{2}\.pdf$/);
    const file = info.outputPath(download.suggestedFilename());
    await download.saveAs(file);
    const bytes = fs.readFileSync(file);
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(10_000);
    // Real localized text, not locale keys (regression: locales missing in Docker).
    const text = await pdfText(file);
    expect(text).not.toMatch(/pdf.title|field.name|doc./);
    if (lang === 'hi') {
      // pdf.js drops some Devanagari vowel signs on extraction; match words it keeps intact.
      expect(text).toContain('राज्यइसरकम');
      expect(text).toContain('मृत्युप्रमाणपत्र');
      expect(text).toContain('सुनीता');
    } else {
      expect(text).toContain('Yehsarkariformnahihai');
    }
    expect(text).toContain('nsap.nic.in');

    // Next scheme is offered and skips fields already confirmed.
    await expect(page.getByTestId('next-scheme')).toBeVisible();
    expect(problems).toEqual([]);
  });
}

test('read-back: "No" re-records twice, then offers a text box (Hinglish)', async ({ page }) => {
  test.setTimeout(60_000);
  const problems = trackConsole(page);
  await speakStep(page, 'hinglish');
  await answerFollowups(page);
  await page.getByTestId('apply-nsap_widow').click();

  const rb = page.getByTestId('readback');
  await expect(rb).toHaveAttribute('data-field', 'name');
  await expect(page.getByTestId('readback-card')).toContainText('Sunita');

  // 1st "No" → say again.
  await page.getByTestId('readback-card').getByTestId('no-button').click();
  await expect(rb).toHaveAttribute('data-status', 'rerecord');
  await typeAnswer(page, 'mera naam sunita devi hai');
  // Free-text names come back with confidence < 0.8 → "I heard …" template.
  await expect(rb).toHaveAttribute('data-status', 'confirming');
  await expect(page.getByTestId('readback-card')).toContainText('Maine suna');
  await expect(page.getByTestId('readback-card')).toContainText('pakka nahi');

  // 2nd "No" → say again.
  await page.getByTestId('readback-card').getByTestId('no-button').click();
  await typeAnswer(page, 'sunita devii');
  // 3rd "No" → text box.
  await page.getByTestId('readback-card').getByTestId('no-button').click();
  await expect(rb).toHaveAttribute('data-status', 'editing');
  await page.getByTestId('edit-input').fill('Sunita Devi');
  await page.getByTestId('edit-confirm').click();
  await expect(rb).toHaveAttribute('data-field', 'age');
  await expect(page.getByTestId('bubble-user').last()).toHaveText('Sunita Devi');
  expect(problems).toEqual([]);
});

test('contradiction asks ONE clarifying question first', async ({ page }) => {
  await page.goto('/app?lang=hinglish');
  await page.getByTestId('mode-keyboard').click();
  await typeAnswer(page, 'pati kisan hain, main vidhwa hoon, umar 50, BPL card hai');
  await expect(page.getByTestId('followup')).toHaveAttribute('data-kind', 'conflict');
  await expect(page.getByTestId('question-card')).toContainText('vidhwa');
  await page.getByTestId('yes-button').click();
  await expect(page.getByTestId('followup')).not.toHaveAttribute('data-kind', 'conflict');
});

test('"don\'t know" skips a question and the scheme shows a gentle note', async ({ page }) => {
  test.setTimeout(60_000);
  await speakStep(page, 'hinglish');
  await expect(page.getByTestId('followup')).toHaveAttribute('data-field', 'is_income_tax_payer');
  await page.getByTestId('skip-button').click(); // income tax → skip
  await expect(page.getByTestId('followup')).toHaveAttribute('data-field', 'is_govt_employee');
  await page.getByTestId('no-button').click();
  await expect(page.getByTestId('followup')).toHaveAttribute('data-field', 'is_rural');
  await page.getByTestId('yes-button').click(); // rural
  await expect(page.getByTestId('followup')).toHaveAttribute('data-field', 'house_type');
  await page.getByTestId('choice-pucca').click(); // pucca → PMAY-G ineligible
  await expect(page.getByTestId('result-banner')).toContainText('2');
  await expect(page.getByTestId('undecided-pm_kisan')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/not eligible|अयोग्य|ayogya/i);
});

test('a fast double tap answers only the current question', async ({ page }) => {
  await speakStep(page, 'hinglish');
  const followup = page.getByTestId('followup');
  await expect(followup).toHaveAttribute('data-field', 'is_income_tax_payer');
  // Two "No" taps in quick succession (elderly users often double-tap).
  await page.getByTestId('no-button').dblclick();
  await expect(followup).toHaveAttribute('data-field', 'is_govt_employee');
  // The second tap must not have answered "govt employee" too.
  await page.waitForTimeout(500);
  await expect(followup).toHaveAttribute('data-field', 'is_govt_employee');
});
