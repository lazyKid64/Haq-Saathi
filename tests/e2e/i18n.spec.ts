import { expect, test } from '@playwright/test';
import { findOverflow, findSmallTargets, trackConsole } from './helpers';

const ALL = [
  'hi',
  'en',
  'hinglish',
  'bn',
  'mr',
  'te',
  'ta',
  'gu',
  'ur',
  'kn',
  'or',
  'ml',
  'pa',
  'as',
];

test.describe('LanguagePicker (§14 Phase 3)', () => {
  for (const lang of ['hi', 'ta', 'ur', 'bn']) {
    test(`renders in ${lang} without overflow`, async ({ page }, info) => {
      const problems = trackConsole(page);
      await page.addInitScript((l) => localStorage.setItem('hs.lang', l), lang);
      await page.goto('/app');
      await page.getByTestId('language-switcher').click();
      await expect(page.getByTestId('language-grid')).toBeVisible();
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => document.fonts.ready);

      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ur' ? 'rtl' : 'ltr');
      await expect(page.getByTestId(`lang-${lang}`)).toHaveAttribute('aria-current', 'true');
      await expect(page.getByTestId('language-grid').locator('button')).toHaveCount(14);

      expect(await findOverflow(page)).toEqual([]);
      expect(await findSmallTargets(page)).toEqual([]);
      await page.screenshot({ path: info.outputPath(`picker-${lang}.png`), fullPage: true });
      expect(problems).toEqual([]);
    });
  }

  test('tapping a tile switches the whole UI and remembers it', async ({ page }) => {
    await page.goto('/app');
    await page.getByTestId('lang-ta').click();
    await expect(page.locator('h2')).toContainText('வணக்கம்');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta-IN');
    expect(await page.evaluate(() => localStorage.getItem('hs.lang'))).toBe('ta');
    await page.reload();
    await expect(page.locator('h2')).toContainText('வணக்கம்');
  });

  test('Urdu mirrors the layout (RTL)', async ({ page }) => {
    await page.goto('/app?lang=ur');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const header = page.locator('header');
    const logo = await header.locator('img').boundingBox();
    const switcher = await page.getByTestId('language-switcher').boundingBox();
    // In RTL the logo sits on the right, the language pill on the left.
    expect(logo!.x).toBeGreaterThan(switcher!.x);
  });
});

test.describe('component gallery in all 14 languages', () => {
  for (const lang of ALL) {
    test(`${lang}: no overflow, no console errors, 44px targets`, async ({ page }, info) => {
      const problems = trackConsole(page);
      await page.goto(`/dev/components?lang=${lang}`);
      await expect(page.getByTestId('gallery')).toBeVisible();
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => document.fonts.ready);
      // Locale loaded (not the English fallback) — except for English itself.
      if (lang !== 'en')
        await expect(page.getByTestId('yes-button').first()).not.toHaveText(/^Yes$/);

      expect(await findOverflow(page)).toEqual([]);
      expect(await findSmallTargets(page)).toEqual([]);
      await page.screenshot({ path: info.outputPath(`gallery-${lang}.png`), fullPage: true });
      expect(problems).toEqual([]);
    });
  }
});

test.describe('voice capability fallbacks', () => {
  test('no speech recognition → keyboard mode with a note, typing works', async ({ page }) => {
    await page.addInitScript(() => {
      // Simulate a browser without the Web Speech API.
      // @ts-expect-error test-only
      delete window.SpeechRecognition;
      // @ts-expect-error test-only
      delete window.webkitSpeechRecognition;
    });
    const problems = trackConsole(page);
    await page.goto('/app?lang=hi');
    await expect(page.getByTestId('input-bar')).toHaveAttribute('data-mode', 'keyboard');
    await expect(page.getByTestId('stt-unavailable')).toBeVisible();
    await page.getByTestId('text-input').fill('मैं सुनीता हूँ');
    await page.getByTestId('send-button').click();
    await expect(page.getByTestId('bubble-user')).toHaveText('मैं सुनीता हूँ');
    expect(problems).toEqual([]);
  });

  test('no TTS voice for the language → note shown, nothing crashes', async ({ page }) => {
    const problems = trackConsole(page);
    await page.goto('/app?lang=or');
    // Headless Chromium has no Odia voice.
    await expect(page.getByTestId('tts-unavailable')).toBeVisible({ timeout: 5000 });
    expect(problems).toEqual([]);
  });

  test('mic permission denied → keyboard + localized explanation', async ({ page }) => {
    await page.addInitScript(() => {
      class FakeRec {
        lang = '';
        continuous = false;
        interimResults = false;
        maxAlternatives = 1;
        onstart: (() => void) | null = null;
        onerror: ((e: { error: string }) => void) | null = null;
        onend: (() => void) | null = null;
        onresult = null;
        onspeechstart = null;
        start() {
          setTimeout(() => {
            this.onerror?.({ error: 'not-allowed' });
            this.onend?.();
          }, 10);
        }
        stop() {}
        abort() {}
      }
      // @ts-expect-error test-only
      window.SpeechRecognition = FakeRec;
    });
    const problems = trackConsole(page);
    await page.goto('/app?lang=hi');
    await page.getByTestId('mic-button').click();
    await expect(page.getByTestId('input-bar')).toHaveAttribute('data-mode', 'keyboard');
    await expect(page.getByTestId('input-note')).toContainText('माइक बंद है');
    expect(problems).toEqual([]);
  });

  test('speech is shown live and submitted when the user stops', async ({ page }) => {
    await page.addInitScript(() => {
      class FakeRec {
        lang = '';
        continuous = false;
        interimResults = false;
        maxAlternatives = 1;
        onstart: (() => void) | null = null;
        onresult: ((e: unknown) => void) | null = null;
        onerror = null;
        onend: (() => void) | null = null;
        onspeechstart = null;
        start() {
          setTimeout(() => this.onstart?.(), 5);
          const res = (t: string, isFinal: boolean) =>
            Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal });
          setTimeout(
            () => this.onresult?.({ resultIndex: 0, results: [res('Main Sunita', false)] }),
            50,
          );
          setTimeout(
            () => this.onresult?.({ resultIndex: 0, results: [res('Main Sunita hoon', true)] }),
            120,
          );
        }
        stop() {
          setTimeout(() => this.onend?.(), 5);
        }
        abort() {}
      }
      // @ts-expect-error test-only
      window.SpeechRecognition = FakeRec;
    });
    const problems = trackConsole(page);
    await page.goto('/app?lang=hinglish');
    await page.getByTestId('mic-button').click();
    await expect(page.getByTestId('transcript')).toContainText('Main Sunita hoon');
    // Auto-stops after 2.5s of silence, submits, and the flow moves on to a follow-up question.
    await expect(page.getByTestId('followup')).toBeVisible({ timeout: 8000 });
    expect(problems).toEqual([]);
  });
});
