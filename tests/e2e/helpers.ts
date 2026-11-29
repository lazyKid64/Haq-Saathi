import type { Page } from '@playwright/test';

/** Collects console errors/warnings and uncaught page errors. */
export function trackConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    // Taking a screenshot reads pixels back from the WebGL background; headless
    // Chromium logs that as a 'GPU stall' performance note. It never happens for
    // real visitors (nothing reads the canvas), so it isn't an app warning.
    if (/GPU stall due to ReadPixels/.test(msg.text())) return;
    if (msg.type() === 'error' || msg.type() === 'warning') {
      problems.push(`[${msg.type()}] ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => problems.push(`[pageerror] ${err.message}`));
  return problems;
}

/**
 * Finds visible elements whose content overflows horizontally (text clipped or
 * pushing the layout), plus page-level horizontal scroll.
 */
export async function findOverflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1) {
      out.push(`page scrollWidth ${doc.scrollWidth} > ${doc.clientWidth}`);
    }
    const vw = doc.clientWidth;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      if (el instanceof SVGElement || el.closest('svg')) continue;
      // Decorative regions (aria-hidden / inert) can't be read or tapped.
      if (el.closest('[aria-hidden="true"], [inert]')) continue;
      const style = getComputedStyle(el);
      if (style.display === 'inline' || style.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      // Skip empty and visually-hidden (sr-only, 1px) elements.
      if (r.width <= 1 || r.height <= 1) continue;
      // Ignore intentionally scrollable regions and truncated pills.
      if (['auto', 'scroll'].includes(style.overflowX) || style.textOverflow === 'ellipsis')
        continue;
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
        out.push(
          `${el.tagName.toLowerCase()}[${el.dataset.testid ?? el.className.toString().slice(0, 40)}] scroll ${el.scrollWidth} > ${el.clientWidth}: "${(el.textContent ?? '').slice(0, 40)}"`,
        );
      }
      if (r.right > vw + 1 || r.left < -1) {
        out.push(
          `${el.tagName.toLowerCase()} outside viewport (${Math.round(r.left)}..${Math.round(r.right)} of ${vw}): "${(el.textContent ?? '').slice(0, 40)}"`,
        );
      }
    }
    return out.slice(0, 15);
  });
}

/** Buttons/links smaller than 44×44 (spec: every button ≥ 44px). */
export async function findSmallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('button, a[href], [role="button"]'))
      .filter((el) => {
        if (el.closest('[inert], [aria-hidden="true"]')) return false;
        const r = el.getBoundingClientRect();
        // Ignore visually-hidden (sr-only, 1px) elements; they get full size when focused.
        return r.width > 1 && r.height > 1 && (r.width < 43.5 || r.height < 43.5);
      })
      .map(
        (el) =>
          `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`,
      ),
  );
}

/** Extracts all text from a PDF file (whitespace removed, for script-safe matching). */
export async function pdfText(file: string): Promise<string> {
  const fs = await import('node:fs');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)) }).promise;
  let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    out += content.items.map((it) => ('str' in it ? it.str : '')).join('');
  }
  return out.replace(/\s+/g, '');
}
