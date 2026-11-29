import { expect, test, type Page } from '@playwright/test';

/** Collects console errors/warnings and uncaught page errors. */
function trackConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      problems.push(`[${msg.type()}] ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
  return problems;
}

test('health endpoint reports ok', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBe(true);
  const body = await res.json();
  expect(body.ok).toBe(true);
  expect(typeof body.mock).toBe('boolean');
});

for (const route of ['/', '/app', '/metrics']) {
  test(`${route} loads with zero console errors`, async ({ page }) => {
    const problems = trackConsole(page);
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toBeVisible();
    // No horizontal overflow at 390px.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
    expect(problems).toEqual([]);
  });
}

test('/app shows the Demo mode badge when no key is configured', async ({ page, request }) => {
  const { mock } = await (await request.get('/api/health')).json();
  test.skip(!mock, 'server has an LLM key');
  await page.goto('/app');
  await expect(page.getByTestId('demo-badge')).toBeVisible();
});
