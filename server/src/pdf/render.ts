import fs from 'node:fs';
import type { Browser } from 'puppeteer-core';

/** Where to find a Chromium-based browser: env, Docker (Debian), then common desktop installs. */
const CANDIDATES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

export function findBrowser(): string | null {
  for (const p of CANDIDATES) if (p && fs.existsSync(p)) return p;
  return null;
}

export class PdfError extends Error {}

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null);
    if (b?.connected) return b;
    browserPromise = null;
  }
  const executablePath = findBrowser();
  if (!executablePath) throw new PdfError('No Chromium/Chrome found for PDF rendering');
  const { default: puppeteer } = await import('puppeteer-core');
  browserPromise = puppeteer.launch({
    executablePath,
    headless: true,
    // Small hosting plans (e.g. 0.1 CPU) can take well over the 30 s default to start Chrome.
    timeout: 120_000,
    // Container runs as non-root without user namespaces → no sandbox.
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--font-render-hinting=none',
    ],
  });
  const b = await browserPromise;
  b.on('disconnected', () => {
    browserPromise = null;
  });
  return b;
}

/** Renders self-contained HTML (no network) to an A4 PDF. */
/** Per-step PDF timeout. Small hosting plans are slow: PDF_TIMEOUT_MS overrides (default 60 s). */
const PDF_TIMEOUT_MS = Number(process.env.PDF_TIMEOUT_MS) || 60_000;

export async function htmlToPdf(html: string, timeoutMs = PDF_TIMEOUT_MS): Promise<Buffer> {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    // Block every network request: the template is fully inline.
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith('data:') ? r.continue() : r.abort()));
    await page.setContent(html, { waitUntil: 'load', timeout: timeoutMs });
    await page.evaluate('document.fonts.ready');
    const pdf = await page.pdf({ format: 'A4', printBackground: true, timeout: timeoutMs });
    return Buffer.from(pdf);
  } finally {
    await page.close().catch(() => undefined);
  }
}

/**
 * Start Chrome and render one tiny page in the background, so the first person to
 * download a PDF doesn't wait for Chrome to boot (about 2 minutes on a 0.1-CPU plan).
 * Never throws.
 */
export async function warmUpPdf(): Promise<void> {
  try {
    await htmlToPdf('<!doctype html><html><body><p>warm-up</p></body></html>');
    console.log('PDF renderer ready');
  } catch (err) {
    console.warn('PDF warm-up skipped:', (err as Error)?.message);
  }
}

export async function closeBrowser(): Promise<void> {
  const b = await browserPromise?.catch(() => null);
  browserPromise = null;
  await b?.close().catch(() => undefined);
}
