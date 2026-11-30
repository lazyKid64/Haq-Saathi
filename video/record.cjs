// Records the demo footage from the running app (live server on :8080 with the AI key).
// Frames come from Chrome's screencast (sharp JPEGs with timestamps), voice is fed in
// as the microphone, and every key moment is written to marks.json for the edit.
//
//   node record.cjs landing   → footage/landing/
//   node record.cjs app       → footage/app/   (app flow + complaint)
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright'));

const BASE = process.env.BASE || 'http://localhost:8080';
const WHICH = process.argv[2];
const OUT = path.join(__dirname, 'footage', WHICH);
const VOICE_DIR = path.join(__dirname, 'intro', 'assets', 'voice');
const ASSETS = path.join(__dirname, 'intro', 'assets');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });

const voiceUrl = (k) =>
  'data:audio/mpeg;base64,' + fs.readFileSync(path.join(VOICE_DIR, `${k}.mp3`)).toString('base64');

const marks = [];
const frames = [];
const now = () => Date.now() / 1000;
const mark = (name, extra = {}) => {
  marks.push({ name, t: now(), ...extra });
  console.log(`[mark] ${name}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Page-side: the "microphone" plays the queued voice clip; device list looks like a real laptop's. */
function micShim() {
  navigator.mediaDevices.enumerateDevices = async () => [
    { kind: 'audioinput', deviceId: 'default', label: 'Default', groupId: 'a' },
    { kind: 'audioinput', deviceId: 'laptop-mic', label: 'Laptop microphone', groupId: 'a' },
    { kind: 'audioinput', deviceId: 'earbuds', label: 'Earbuds (Bluetooth)', groupId: 'b' },
    { kind: 'audioinput', deviceId: 'headset', label: 'USB headset', groupId: 'c' },
  ];
  navigator.mediaDevices.getUserMedia = async () => {
    const ctx = new AudioContext();
    await ctx.resume();
    const dest = ctx.createMediaStreamDestination();
    const url = window.__voice;
    const key = window.__voiceKey;
    window.__voice = null;
    if (url) {
      const el = new Audio(url);
      ctx.createMediaElementSource(el).connect(dest);
      await el.play();
      if (window.__voiceStarted) window.__voiceStarted(key);
    }
    return dest.stream;
  };
}

async function setup(viewport) {
  const browser = await chromium.launch({
    // GPU=hw: draw with the real graphics card (software drawing left half-painted
    // shadow tiles during scrolls, seen as black streaks).
    args: process.env.GPU === 'hw'
      ? ['--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
      : ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1.5,
    acceptDownloads: true,
    locale: 'hi-IN',
  });
  const page = await context.newPage();
  await page.addInitScript(micShim);
  await page.exposeFunction('__voiceStarted', (key) => mark(`voice:${key}`, { voice: key }));
  // The headless browser has no Hindi voice; hide the "no voice on this phone" note.
  await page.addInitScript(() => {
    const css = '[data-testid="tts-unavailable"]{display:none!important}';
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = css;
      document.head.appendChild(s);
    });
  });
  const cdp = await context.newCDPSession(page);
  let n = 0;
  cdp.on('Page.screencastFrame', async (f) => {
    const file = `f${String(n++).padStart(6, '0')}.jpg`;
    fs.writeFileSync(path.join(OUT, 'frames', file), Buffer.from(f.data, 'base64'));
    frames.push({ file, t: f.metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const startCapture = () =>
    cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  return { browser, context, page, cdp, startCapture };
}

async function speak(page, key, { waitAfter = 0 } = {}) {
  await page.evaluate(([u, k]) => {
    window.__voice = u;
    window.__voiceKey = k;
  }, [voiceUrl(key), key]);
}

async function landing() {
  const { browser, page, cdp, startCapture } = await setup({ width: 1280, height: 720 });
  await page.goto(BASE + '/');
  await page.waitForSelector('[data-testid="living-bg"] canvas', { timeout: 20000 }).catch(() => {});
  await sleep(2500);
  await startCapture();
  mark('start');
  await sleep(3000); // hold on the hero
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  // Slow, steady scroll to the bottom over ~22 s.
  const steps = 22 * 30;
  for (let i = 1; i <= steps; i++) {
    const y = Math.round((total * i) / steps);
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await sleep(33);
  }
  mark('bottom');
  await sleep(1500);
  mark('end');
  await cdp.send('Page.stopScreencast');
  await browser.close();
}

/**
 * Landing, captured frame by frame: scroll one step, wait until the page has fully
 * painted, then screenshot. (Live screencast caught half-painted shadow tiles during
 * the scroll, which showed up as black streaks.) Frames get 30 fps timestamps, and
 * the page's CSS animations are slowed to match the slower capture.
 */
async function landingStepped() {
  const { browser, page, cdp } = await setup({ width: 1280, height: 720 });
  await page.goto(BASE + '/');
  await page.waitForSelector('[data-testid="living-bg"] canvas', { timeout: 20000 }).catch(() => {});
  await sleep(2500);
  const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30)))));
  // Measure how long one captured frame takes, then slow the page's animations to match.
  let n = 0;
  const shot = async () => {
    const file = `f${String(n).padStart(6, '0')}.jpg`;
    await page.screenshot({ path: path.join(OUT, 'frames', file), type: 'jpeg', quality: 90 });
    frames.push({ file, t: n / 30 });
    n++;
  };
  const t0 = Date.now();
  for (let i = 0; i < 10; i++) {
    await settle();
    await shot();
  }
  const perFrame = (Date.now() - t0) / 10 / 1000;
  const rate = Math.min(1, 1 / 30 / perFrame);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: rate });
  console.log(`capture ${(perFrame * 1000).toFixed(0)} ms/frame → animations at ${rate.toFixed(2)}x`);
  marks.push({ name: 'start', t: 0 });
  for (let i = 0; i < 80; i++) {
    await settle();
    await shot(); // hold on the hero (~3 s with the first 10)
  }
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const steps = 32 * 30; // 32 s of steady scroll
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((v) => window.scrollTo(0, v), Math.round((total * i) / steps));
    await settle();
    await shot();
  }
  marks.push({ name: 'bottom', t: n / 30 });
  for (let i = 0; i < 40; i++) {
    await settle();
    await shot();
  }
  marks.push({ name: 'end', t: n / 30 });
  await browser.close();
}

async function app() {
  const { browser, page, cdp, startCapture } = await setup({ width: 1280, height: 720 });
  const tid = (id) => page.getByTestId(id);
  await page.goto(BASE + '/app');
  await tid('lang-hi').waitFor();
  await sleep(1500);
  await startCapture();
  mark('start');
  await sleep(1500);

  // 1. Language
  await tid('lang-hi').click();
  mark('hindi');
  await tid('input-bar').waitFor();
  await sleep(2000);

  // 2. Any microphone: open the picker, choose earbuds, show the level bar.
  await tid('mic-settings-open').click();
  mark('mic-panel');
  await tid('mic-settings').waitFor();
  await sleep(1500);
  await speak(page, 's01_story'); // drives the level bar only (not in the mix)
  await tid('mic-option-earbuds').click();
  await sleep(3500);
  await tid('mic-settings-done').click();
  await sleep(1200);

  // 3. Sunita tells her story.
  await speak(page, 's01_story');
  await tid('mic-button').click();
  mark('speak');
  await tid('followup').waitFor({ timeout: 60000 });
  mark('followup');
  await sleep(1800);

  // 4. Follow-ups: the first by voice, the rest by tap.
  const ans = { is_income_tax_payer: 'no', is_govt_employee: 'no', is_rural: 'yes', house_type: 'choice-kaccha' };
  let first = true;
  for (let i = 0; i < 10; i++) {
    const f = tid('followup');
    const r = tid('result-banner');
    await f.or(r).first().waitFor({ timeout: 30000 });
    if (await r.isVisible()) break;
    const field = await f.getAttribute('data-field');
    if (first && ans[field] === 'no') {
      await speak(page, 's02_no');
      await tid('mic-button').click();
      first = false;
    } else {
      const a = ans[field] ?? 'no';
      await sleep(900);
      if (a === 'yes') await tid('yes-button').click();
      else if (a === 'no') await tid('no-button').click();
      else await tid(a).click();
    }
    await page.locator(`[data-testid="followup"][data-field="${field}"]`).waitFor({ state: 'detached', timeout: 30000 });
  }
  await tid('result-banner').waitFor({ timeout: 30000 });
  mark('results');
  await sleep(7000);

  // 5. Read-back (sped up in the edit).
  await tid('apply-nsap_widow').click();
  mark('readback');
  const spoken = { state: 's04_state', district: 's05_district', village: 's06_village' };
  let firstConfirm = true;
  for (let i = 0; i < 40; i++) {
    const rb = tid('readback');
    const done = tid('done');
    await rb.or(done).first().waitFor({ timeout: 40000 });
    if (await done.isVisible()) break;
    const field = await rb.getAttribute('data-field');
    const status = await rb.getAttribute('data-status');
    await sleep(700);
    if (status === 'confirming') {
      if (firstConfirm) {
        await speak(page, 's03_yes');
        await tid('mic-button').click();
        firstConfirm = false;
      } else {
        await tid('readback-card').getByTestId('yes-button').click();
      }
    } else if (status === 'asking' && spoken[field]) {
      await speak(page, spoken[field]);
      await tid('mic-button').click();
    } else if (status === 'asking') {
      await tid('readback-ask').getByTestId('yes-button').click();
    }
    await page
      .locator(`[data-testid="readback"][data-field="${field}"][data-status="${status}"]`)
      .waitFor({ state: 'detached', timeout: 40000 })
      .catch(() => {});
  }
  await tid('done').waitFor({ timeout: 30000 });
  mark('done');
  await sleep(3500);
  const [dl] = await Promise.all([page.waitForEvent('download'), tid('download-pdf').click()]);
  await dl.saveAs(path.join(ASSETS, 'form.pdf'));
  mark('pdf');
  await sleep(3000);

  // 6. Complaint.
  await tid('complaint-link').click();
  await tid('shikayat').waitFor();
  mark('complaint');
  await sleep(2500);
  await speak(page, 's07_complaint');
  await tid('mic-button').click();
  await page.locator('[data-testid="shikayat"][data-stage="district"]').waitFor({ timeout: 60000 });
  await sleep(1200);
  await speak(page, 's05_district');
  await tid('mic-button').click();
  await page.locator('[data-testid="shikayat"][data-stage="village"]').waitFor({ timeout: 40000 });
  await sleep(1200);
  await speak(page, 's06_village');
  await tid('mic-button').click();
  await page.locator('[data-testid="shikayat"][data-stage="preview"]').waitFor({ timeout: 60000 });
  mark('letter');
  await sleep(2500);
  // Slowly scroll the conversation so the whole letter is seen.
  await page.evaluate(async () => {
    const main = document.querySelector('[data-testid="shikayat"] main');
    if (!main) return;
    const end = main.scrollHeight - main.clientHeight;
    for (let i = 0; i <= 120; i++) {
      main.scrollTop = (end * i) / 120;
      await new Promise((r) => setTimeout(r, 40));
    }
  });
  await sleep(1500);
  const dl2 = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  const btn = page.getByRole('button', { name: /डाउनलोड/ }).first();
  if (await btn.isVisible().catch(() => false)) await btn.click();
  const d2 = await dl2;
  if (d2) await d2.saveAs(path.join(ASSETS, 'complaint.pdf'));
  mark('end');
  await sleep(2000);
  await cdp.send('Page.stopScreencast');
  await browser.close();
}

/** Complaint as its own conversation: the app asks district and village. */
/** Murugan, a farmer, uses the app in Tamil (language diversity). */
async function tamil() {
  const { browser, page, cdp, startCapture } = await setup({ width: 1280, height: 720 });
  const tid = (id) => page.getByTestId(id);
  await page.addInitScript(() => localStorage.setItem('hs.mic', 'earbuds'));
  await page.goto(BASE + '/app');
  await tid('lang-ta').waitFor();
  await sleep(1500);
  await startCapture();
  mark('start');
  await sleep(1200);
  await tid('lang-ta').click();
  mark('tamil');
  await tid('input-bar').waitFor();
  await sleep(1500);
  await speak(page, 't01_story');
  await tid('mic-button').click();
  mark('speak');
  const f = tid('followup');
  const r = tid('result-banner');
  await f.or(r).first().waitFor({ timeout: 60000 });
  mark('followup');
  const ans = { is_income_tax_payer: 'no', is_govt_employee: 'no', is_rural: 'yes', has_bpl_card: 'no', has_ration_card: 'yes', has_lpg_connection: 'yes', has_bank_account: 'yes', has_aadhaar: 'yes' };
  for (let i = 0; i < 12; i++) {
    await f.or(r).first().waitFor({ timeout: 30000 });
    if (await r.isVisible()) break;
    const field = await f.getAttribute('data-field');
    await sleep(1100);
    const yes = page.getByTestId('yes-button');
    if (await yes.isVisible().catch(() => false)) {
      if ((ans[field] ?? 'no') === 'yes') await yes.click();
      else await tid('no-button').click();
    } else {
      await page.locator('[data-testid^="choice-"]').first().click();
    }
    await page.locator(`[data-testid="followup"][data-field="${field}"]`).waitFor({ state: 'detached', timeout: 30000 });
  }
  await r.waitFor({ timeout: 30000 });
  mark('results');
  await sleep(5000);
  mark('end');
  await cdp.send('Page.stopScreencast');
  await browser.close();
}

async function complaint() {
  const { browser, page, cdp, startCapture } = await setup({ width: 1280, height: 720 });
  const tid = (id) => page.getByTestId(id);
  // Same microphone Sunita chose earlier in the film (earbuds).
  await page.addInitScript(() => localStorage.setItem('hs.mic', 'earbuds'));
  await page.goto(BASE + '/app?lang=hi');
  await tid('input-bar').waitFor();
  await sleep(1500);
  await startCapture();
  mark('start');
  await sleep(1200);
  await tid('complaint-button').click();
  await tid('shikayat').waitFor();
  mark('complaint');
  await sleep(2500);
  await speak(page, 's07_complaint');
  await tid('mic-button').click();
  await page.locator('[data-testid="shikayat"][data-stage="district"]').waitFor({ timeout: 60000 });
  mark('ask-district');
  await sleep(1500);
  await speak(page, 's05_district');
  await tid('mic-button').click();
  await page.locator('[data-testid="shikayat"][data-stage="village"]').waitFor({ timeout: 40000 });
  mark('ask-village');
  await sleep(1500);
  await speak(page, 's06_village');
  await tid('mic-button').click();
  await page.locator('[data-testid="shikayat"][data-stage="preview"]').waitFor({ timeout: 60000 });
  mark('letter');
  await sleep(2000);
  // Slowly scroll the conversation so the whole letter (Hindi + English) is seen.
  await page.evaluate(async () => {
    const main = document.querySelector('[data-testid="shikayat"] main');
    if (!main) return;
    const from = main.scrollTop;
    const els = [...main.querySelectorAll('*')].filter((e) => /सेवा में/.test(e.textContent || '') && e.children.length === 0);
    const top = els.length ? els[0].getBoundingClientRect().top - main.getBoundingClientRect().top + from - 20 : 0;
    const end = main.scrollHeight - main.clientHeight;
    const path = [[from, Math.max(0, top)], [Math.max(0, top), end]];
    for (const [a, b] of path) {
      for (let i = 0; i <= 150; i++) {
        main.scrollTop = a + ((b - a) * i) / 150;
        await new Promise((r) => setTimeout(r, 40));
      }
    }
  });
  mark('letter-end');
  await sleep(1500);
  const dl = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  const btn = page.getByRole('button', { name: /डाउनलोड/ }).first();
  if (await btn.isVisible().catch(() => false)) await btn.click();
  const d = await dl;
  if (d) await d.saveAs(path.join(ASSETS, 'complaint.pdf'));
  mark('end');
  await sleep(1500);
  await cdp.send('Page.stopScreencast');
  await browser.close();
}

(async () => {
  try {
    if (WHICH === 'landing') await landing();
    else if (WHICH === 'landing-stepped') await landingStepped();
    else if (WHICH === 'app') await app();
    else if (WHICH === 'complaint') await complaint();
    else if (WHICH === 'tamil') await tamil();
    else throw new Error('usage: node record.cjs landing|app|complaint');
  } finally {
    fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify(frames));
    fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify(marks, null, 1));
    console.log(`${WHICH}: ${frames.length} frames, ${marks.length} marks`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
