import { expect, test } from '@playwright/test';
import { findOverflow, findSmallTargets, trackConsole } from './helpers';

for (const width of [390, 1440]) {
  test.describe(`landing @ ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, isMobile: width < 500, hasTouch: width < 500 });

    test('renders every section with no overflow or console errors', async ({ page }, info) => {
      const problems = trackConsole(page);
      await page.goto('/');
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);

      await expect(page.getByRole('heading', { level: 1 })).toContainText('बोलिए।');
      for (const id of ['how', 'languages', 'schemes'])
        await expect(page.locator(`#${id}`)).toBeVisible();
      await expect(page.locator('#languages li')).toHaveCount(14);
      await expect(page.getByTestId('people').locator('figure')).toHaveCount(13);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');

      expect(await findOverflow(page)).toEqual([]);
      expect(await findSmallTargets(page)).toEqual([]);
      await page.screenshot({ path: info.outputPath(`landing-${width}.png`), fullPage: true });
      expect(problems).toEqual([]);
    });

    if (width === 1440) {
      test('footer people sit in a single row on desktop', async ({ page }) => {
        await page.goto('/');
        const tops = await page
          .getByTestId('people')
          .locator('figure')
          .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
        expect(new Set(tops).size).toBe(1);
      });
    }
  });
}

test('all links work', async ({ page, request }) => {
  await page.goto('/');
  const hrefs = await page
    .locator('a[href]')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
  for (const href of new Set(hrefs)) {
    if (href.startsWith('#')) {
      if (href.length > 1) await expect(page.locator(href)).toHaveCount(1);
    } else if (href.startsWith('/')) {
      expect((await request.get(href)).status(), href).toBe(200);
    } else {
      // The only external links: the code and the demo video.
      expect(['https://github.com/lazyKid64/Haq-Saathi', 'https://youtu.be/5sGNAeSFT1M']).toContain(
        href,
      );
    }
  }
  // Nav anchor scrolls to the section.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: 'Languages' }).click();
  await expect(page).toHaveURL(/#languages$/);
  // Start opens the app, and html lang goes back to the app's language.
  await page.getByTestId('hero-start').click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.locator('html')).not.toHaveAttribute('lang', 'en');
});

test('PWA manifest and icons are served', async ({ request }) => {
  const m = await request.get('/manifest.webmanifest');
  expect(m.ok()).toBe(true);
  const json = await m.json();
  expect(json.start_url).toBe('/app');
  for (const icon of json.icons) expect((await request.get(icon.src)).ok(), icon.src).toBe(true);
  expect((await request.get('/apple-touch-icon.png')).ok()).toBe(true);
});

test.describe('landing — motion', () => {
  test('headline cycles "speak" through languages; phone demo plays the flow', async ({ page }) => {
    const problems = trackConsole(page);
    await page.goto('/');
    const lang = page.getByTestId('speak-lang');
    const first = await lang.textContent();
    await expect(lang).not.toHaveText(first!, { timeout: 5000 });
    const demo = page.getByTestId('phone-demo');
    // The demo pauses while offscreen (on phones it sits below the fold).
    await demo.scrollIntoViewIfNeeded();
    await expect(demo).toHaveAttribute('data-scene', 'language');
    await expect(demo).toHaveAttribute('data-scene', 'speak', { timeout: 6000 });
    await expect(demo).toHaveAttribute('data-scene', 'question', { timeout: 12_000 });
    await expect(demo).toHaveAttribute('data-scene', 'results', { timeout: 6000 });
    // The demo is decorative: hidden from screen readers and not focusable.
    await expect(demo.locator('[inert]')).toHaveCount(1);
    expect(problems).toEqual([]);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('everything stays still', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByTestId('phone-demo')).toHaveAttribute('data-scene', 'results');
      const lang = page.getByTestId('speak-lang');
      await expect(lang).toHaveText('Hindi');
      await page.waitForTimeout(2500);
      await expect(lang).toHaveText('Hindi');
      await expect(page.getByTestId('phone-demo')).toHaveAttribute('data-scene', 'results');
    });
  });
});

test('"Try it right here": one typed sentence → schemes → continue in the app', async ({
  page,
  request,
}) => {
  const { mock } = await (await request.get('/api/health')).json();
  test.skip(!mock, 'needs a demo-mode server for deterministic extraction');
  const problems = trackConsole(page);
  await page.goto('/');
  await page
    .getByTestId('try-input')
    .fill('Main Sunita hoon, vidhwa hoon, umar 45, BPL card hai, gas connection nahi hai');
  await page.getByTestId('try-send').click();
  const result = page.getByTestId('try-result');
  await expect(result).toBeVisible();
  await expect(result).toContainText('Sunita');
  await expect(result).toContainText('विधवा पेंशन');
  await expect(result).toContainText('उज्ज्वला गैस');
  await page.getByTestId('try-continue').click();
  await expect(page).toHaveURL(/\/app$/);
  // The app picks up the same sentence and goes straight to the first follow-up.
  await expect(page.getByTestId('followup')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('bubble-user')).toHaveCount(0);
  expect(problems).toEqual([]);
});

for (const width of [390, 1440]) {
  test(`India map behind the languages band is shown whole, never cropped (${width}px)`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('/');
    const map = page.getByTestId('india-map');
    await map.scrollIntoViewIfNeeded();
    await expect(map).toBeVisible();
    // Loaded, and decorative only.
    expect(
      await map.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
    ).toBe(true);
    await expect(map).toHaveAttribute('aria-hidden', 'true');
    const m = (await map.boundingBox())!;
    const s = (await page.locator('#languages').boundingBox())!;
    // The whole map (incl. J&K at the top, islands at the bottom) sits inside the section.
    expect(m.y).toBeGreaterThanOrEqual(s.y);
    expect(m.y + m.height).toBeLessThanOrEqual(s.y + s.height + 0.5);
    expect(m.x).toBeGreaterThanOrEqual(s.x);
    expect(m.x + m.width).toBeLessThanOrEqual(s.x + s.width + 0.5);
    await ctx.close();
  });
}

test.describe('living background', () => {
  for (const [route, variant] of [
    ['/', 'landing'],
    ['/app?lang=hi', 'app'],
  ] as const) {
    test(`${route}: WebGL gradient renders behind the page`, async ({ page }) => {
      const problems = trackConsole(page);
      await page.goto(route);
      const bg = page.getByTestId('living-bg');
      await expect(bg).toHaveAttribute('data-variant', variant);
      const info = await bg.locator('canvas').evaluate((c: HTMLCanvasElement) => ({
        w: c.width,
        h: c.height,
        cssW: c.clientWidth,
        webgl: Boolean(c.getContext('webgl')),
      }));
      expect(info.webgl).toBe(true);
      // Drawn at reduced resolution (cheap on low-end phones), stretched to fill.
      expect(info.w).toBeGreaterThan(0);
      expect(info.w).toBeLessThan(info.cssW * 2);
      // Behind content and not interactive.
      await expect(bg).toHaveCSS('position', 'fixed');
      await expect(bg).toHaveCSS('pointer-events', 'none');
      await page.waitForTimeout(800);
      expect(problems).toEqual([]);
    });
  }

  test('not on the metrics page', async ({ page }) => {
    await page.goto('/metrics');
    await expect(page.getByTestId('living-bg')).toHaveCount(0);
  });

  test('landing cards float', async ({ page }) => {
    page.on('crash', () => console.log('PAGE CRASHED'));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const card = page.locator('#how ol > li').first();
    await expect(card).toHaveCSS('animation-name', 'floaty');
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('landing cards stay still', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('#how ol > li').first()).toHaveCSS('animation-name', 'none');
    });
  });
});
