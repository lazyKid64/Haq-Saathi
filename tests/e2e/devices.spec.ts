import { expect, test, type Page } from '@playwright/test';
import { findOverflow, trackConsole } from './helpers';

/**
 * Microphones (laptop mic, earbuds, headset…), the backup voice engine, and the
 * phone frame. Speech can't really run headless, so the browser engine is faked
 * and the "microphone" is a tone from an oscillator (a real MediaStream, so the
 * real MediaRecorder + level meter code runs).
 */

/** Pretend the server has its AI key (the backup engine is off in demo mode). */
async function liveServer(page: Page, transcript = 'मैं सुनीता हूँ') {
  await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, mock: false } }));
  await page.route('**/api/transcribe**', async (r) => {
    const req = r.request();
    (globalThis as { lastTranscribe?: unknown }).lastTranscribe = {
      url: req.url(),
      type: req.headers()['content-type'],
      size: req.postDataBuffer()?.length ?? 0,
    };
    await r.fulfill({ json: { transcript } });
  });
}

/** Fake microphones + getUserMedia that returns an audible tone. */
async function fakeMics(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __gum: unknown[] };
    w.__gum = [];
    const md = navigator.mediaDevices;
    md.enumerateDevices = async () =>
      [
        { kind: 'audioinput', deviceId: 'default', label: 'Default', groupId: 'a' },
        { kind: 'audioinput', deviceId: 'laptop-mic', label: 'Laptop microphone', groupId: 'a' },
        { kind: 'audioinput', deviceId: 'earbuds', label: 'Earbuds (Bluetooth)', groupId: 'b' },
        { kind: 'audiooutput', deviceId: 'spk', label: 'Speakers', groupId: 'a' },
      ] as MediaDeviceInfo[];
    md.getUserMedia = async (c?: MediaStreamConstraints) => {
      w.__gum.push(JSON.parse(JSON.stringify(c ?? {})));
      const ctx = new AudioContext();
      await ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.6;
      const dest = ctx.createMediaStreamDestination();
      osc.connect(gain).connect(dest);
      osc.start();
      return dest.stream;
    };
  });
}

/** Browser speech engine that fails with the given error (e.g. 'network'). */
async function failingBrowserEngine(page: Page, error: string) {
  await page.addInitScript((err) => {
    const w = window as unknown as { __recs: number };
    w.__recs = 0;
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
        w.__recs++;
        setTimeout(() => {
          this.onerror?.({ error: err });
          this.onend?.();
        }, 10);
      }
      stop() {}
      abort() {}
    }
    // @ts-expect-error test-only
    window.SpeechRecognition = FakeRec;
    // @ts-expect-error test-only
    window.webkitSpeechRecognition = FakeRec;
  }, error);
}

test.describe('microphone choice and backup voice engine', () => {
  test('browser speech blocked → switches to backup engine, records and submits', async ({
    page,
  }) => {
    await liveServer(page);
    await fakeMics(page);
    await failingBrowserEngine(page, 'network');
    const problems = trackConsole(page);
    await page.goto('/app?lang=hi');

    await page.getByTestId('mic-button').click();
    await expect(page.getByTestId('input-note')).toContainText('बैकअप');
    // Backup engine is recording: live level meter moves.
    await expect(page.getByTestId('mic-level')).toBeVisible({ timeout: 10_000 });
    await expect
      .poll(async () => Number(await page.getByTestId('mic-level').getAttribute('aria-valuenow')))
      .toBeGreaterThan(10);
    await page.waitForTimeout(400);
    await page.getByTestId('mic-button').click(); // stop → transcribe → submit
    await expect(page.getByTestId('bubble-user')).toHaveText('मैं सुनीता हूँ');
    const sent = (globalThis as { lastTranscribe?: { url: string; type: string; size: number } })
      .lastTranscribe!;
    expect(sent.url).toContain('lang=hi');
    expect(sent.type).toMatch(/^audio\//);
    expect(sent.size).toBeGreaterThan(500);
    // Still in voice mode (not pushed to the keyboard).
    await expect(page.getByTestId('input-bar')).toHaveAttribute('data-mode', 'mic');
    expect(problems).toEqual([]);
  });

  test('pick earbuds in the mic panel → that device is recorded from', async ({ page }) => {
    await liveServer(page);
    await fakeMics(page);
    await failingBrowserEngine(page, 'network');
    const problems = trackConsole(page);
    await page.goto('/app?lang=en');

    await page.getByTestId('mic-settings-open').click();
    const panel = page.getByTestId('mic-settings');
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('radio')).toHaveCount(3); // default + laptop + earbuds
    await expect(page.getByTestId('mic-option-earbuds')).toContainText('Earbuds');
    await page.getByTestId('mic-option-earbuds').click();
    await expect(page.getByTestId('mic-option-earbuds')).toHaveAttribute('aria-checked', 'true');
    await expect
      .poll(async () =>
        Number(await page.getByTestId('mic-test-level').getAttribute('aria-valuenow')),
      )
      .toBeGreaterThan(10);
    expect(await findOverflow(page)).toEqual([]);
    await page.getByTestId('mic-settings-done').click();
    await expect(panel).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('hs.mic'))).toBe('earbuds');

    await page.getByTestId('mic-button').click();
    await expect(page.getByTestId('mic-level')).toBeVisible({ timeout: 10_000 });
    // Stop only once the recorder has actually heard the "voice" (busy machines lag).
    await expect
      .poll(async () => Number(await page.getByTestId('mic-level').getAttribute('aria-valuenow')), {
        timeout: 10_000,
      })
      .toBeGreaterThan(10);
    await page.waitForTimeout(300);
    await page.getByTestId('mic-button').click();
    await expect(page.getByTestId('bubble-user')).toBeVisible({ timeout: 15_000 });
    // With a chosen mic the browser engine (system default mic only) isn't used at all.
    expect(await page.evaluate(() => (window as unknown as { __recs: number }).__recs)).toBe(0);
    const gum = await page.evaluate(
      () =>
        (window as unknown as { __gum: Array<{ audio: { deviceId?: { exact: string } } }> }).__gum,
    );
    expect(gum.at(-1)?.audio.deviceId).toEqual({ exact: 'earbuds' });
    expect(problems).toEqual([]);
  });

  test('demo mode: mic panel explains the default mic is used', async ({ page }) => {
    await page.route('**/api/health', (r) => r.fulfill({ json: { ok: true, mock: true } }));
    await fakeMics(page);
    const problems = trackConsole(page);
    await page.goto('/app?lang=hi');
    await page.getByTestId('mic-settings-open').click();
    await expect(page.getByTestId('mic-default-only')).toBeVisible();
    await expect(page.getByTestId('mic-test-level')).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe('phone frame', () => {
  test('laptop screen: the app sits inside a portrait phone', async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      isMobile: false,
      hasTouch: false,
    });
    const page = await ctx.newPage();
    const problems = trackConsole(page);
    await page.goto('/app?lang=hi');
    await expect(page.getByTestId('input-bar')).toBeVisible();
    const box = (await page.getByTestId('phone-device').boundingBox())!;
    expect(box.width).toBeGreaterThan(380);
    expect(box.width).toBeLessThan(440);
    expect(box.height).toBeGreaterThan(box.width * 1.6); // portrait
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(900);
    // Centered on the page.
    expect(Math.abs(box.x + box.width / 2 - 720)).toBeLessThan(4);
    // The app content is laid out at phone width and scrolls inside the phone.
    const bar = (await page.getByTestId('input-bar').boundingBox())!;
    expect(bar.x).toBeGreaterThanOrEqual(box.x);
    expect(bar.x + bar.width).toBeLessThanOrEqual(box.x + box.width);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      900,
    );
    // Each step fits the phone screen: no scrolling inside the phone either.
    const noScroll = async () =>
      page.getByTestId('phone-scroll').evaluate((s) => s.scrollHeight <= s.clientHeight + 1);
    await expect.poll(noScroll).toBe(true);
    await page.goto('/app'); // language list
    await expect(page.getByTestId('lang-hi')).toBeVisible();
    await expect.poll(noScroll).toBe(true);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('real phone: no frame, full screen', async ({ page }) => {
    await page.goto('/app?lang=hi');
    await expect(page.getByTestId('input-bar')).toBeVisible();
    // display: contents → the frame has no box of its own.
    expect(await page.getByTestId('phone-device').boundingBox()).toBeNull();
    expect(await findOverflow(page)).toEqual([]);
  });

  test('phone held sideways: still full screen, no overflow', async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    await page.goto('/app?lang=hi');
    await expect(page.getByTestId('input-bar')).toBeVisible();
    expect(await page.getByTestId('phone-device').boundingBox()).toBeNull();
    expect(await findOverflow(page)).toEqual([]);
    await ctx.close();
  });
});

test.describe('landing page voice + buttons', () => {
  test('try-it: browser speech fails → backup engine records and fills the result', async ({
    page,
  }) => {
    await liveServer(page, 'Main Sunita hoon, vidhwa hoon, umar 45, BPL card hai');
    await fakeMics(page);
    await failingBrowserEngine(page, 'network');
    const problems = trackConsole(page);
    await page.goto('/');
    await page.getByTestId('try-mic').click();
    await expect(page.getByTestId('try-note')).toContainText('backup');
    await expect(page.getByTestId('try-level')).toBeVisible();
    // Stop only once the recorder has actually heard the "voice" (busy machines lag).
    await expect
      .poll(async () => Number(await page.getByTestId('try-level').getAttribute('aria-valuenow')), {
        timeout: 10_000,
      })
      .toBeGreaterThan(10);
    await page.waitForTimeout(400);
    await page.getByTestId('try-mic').click(); // stop → transcribe → extract
    await expect(page.getByTestId('try-result')).toBeVisible({ timeout: 15_000 });
    expect(problems).toEqual([]);
  });

  test('try-it: microphone picker is offered', async ({ page }) => {
    await liveServer(page);
    await fakeMics(page);
    await page.goto('/');
    await page.getByTestId('try-mic-settings').click();
    await expect(page.getByTestId('mic-option-earbuds')).toBeVisible();
    await page.getByTestId('mic-option-earbuds').click();
    await page.getByTestId('mic-settings-done').click();
    await expect(page.getByTestId('try-mic-settings')).toContainText('Earbuds');
  });

  for (const [w, h] of [
    [360, 780],
    [1440, 900],
  ] as const) {
    test(`hero Start and Demo buttons are side by side at ${w}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage();
      await page.goto('/');
      const a = (await page.getByTestId('hero-start').boundingBox())!;
      const b = (await page.getByTestId('demo-link').boundingBox())!;
      expect(Math.abs(a.y - b.y)).toBeLessThan(2);
      expect(b.x).toBeGreaterThan(a.x + a.width - 1);
      expect(await findOverflow(page)).toEqual([]);
      await ctx.close();
    });
  }
});
