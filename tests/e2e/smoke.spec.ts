import { expect, test } from '@playwright/test';
import { findOverflow, trackConsole } from './helpers';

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
    await page.waitForLoadState('load');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    expect(await findOverflow(page)).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test('/app shows the Demo mode badge when no key is configured', async ({ page, request }) => {
  const { mock } = await (await request.get('/api/health')).json();
  test.skip(!mock, 'server has an LLM key');
  await page.goto('/app');
  await expect(page.getByTestId('demo-badge')).toBeVisible();
});
