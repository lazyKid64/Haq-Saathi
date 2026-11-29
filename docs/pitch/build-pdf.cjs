// Builds docs/pitch/HaqSaathi_Pitch.pdf from the deck's slide files (docs/pitch/deck/project)
// and saves a PNG of every page for checking. Usage: node docs/pitch/build-pdf.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const PROJECT = path.join(DIR, 'deck', 'project');
const deck = JSON.parse(fs.readFileSync(path.join(PROJECT, 'deck.json'), 'utf8'));
const css = fs.readFileSync(path.join(PROJECT, 'deck.css'), 'utf8');

// Uploaded asset ids → local files.
const BLOBS = {
  ba59a07df75b50a4642f9e270829a5b8: 'cover.png',
  fcaabe88ec0f6b40ae0f355998ce69dd: 'bg.png',
  '6932810a2dd6d8bfafa0ffccce01a0cc': 'logo.png',
  e3c7050841456a41a21ffa3114540230: 'app-speak.png',
  '7b0d0d35908568b3b031d2de39221de2': 'app-results.png',
  '95415e94d38f49b5d264274372839584': 'app-readback.png',
};

const slides = deck.order
  .map((id) => fs.readFileSync(path.join(PROJECT, 'slides', `${id}.html`), 'utf8'))
  .map((h) => h.replace(/<aside>[\s\S]*?<\/aside>/g, ''))
  .map((h) => h.replace(/\/_blob\/([0-9a-f]{32})/g, (_, id) => `assets/${BLOBS[id]}`))
  .join('\n');

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${deck.title}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mukta:wght@400;600;800&display=swap">
<style>
@page { size: 1920px 1080px; margin: 0; }
html, body { margin: 0; padding: 0; }
* { box-sizing: border-box; }
section { position: relative; width: 1920px; height: 1080px; overflow: hidden; break-after: page; }
section .bg { z-index: 0; }
section > *:not(.bg) { position: relative; z-index: 1; }
section > .foot { position: absolute; }
h1, h2, h3, p { margin: 0; }
th { text-align: left; font-weight: 800; color: #14532d; padding: 10px 14px; border-bottom: 2px solid #dcfce7; }
td { padding: 10px 14px; border-bottom: 1px solid #e7e5e4; vertical-align: top; }
table { border-collapse: collapse; }
/* Print the finished look (no arrival animation). */
.in { animation: none !important; }
${css}
</style></head><body>${slides}</body></html>`;

(async () => {
  const out = path.join(DIR, 'deck-print.html');
  fs.writeFileSync(out, html);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('file:///' + out.replace(/\\/g, '/'));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(800);
  const pdf = path.join(DIR, 'HaqSaathi_Pitch.pdf');
  await p.pdf({ path: pdf, width: '1920px', height: '1080px', printBackground: true });
  // Page images for checking + overflow report.
  fs.mkdirSync(path.join(DIR, 'pages'), { recursive: true });
  const n = await p.locator('section').count();
  const report = [];
  for (let i = 0; i < n; i++) {
    const s = p.locator('section').nth(i);
    const id = await s.getAttribute('id');
    await s.screenshot({ path: path.join(DIR, 'pages', `${String(i + 1).padStart(2, '0')}-${id}.png`) });
    const over = await s.evaluate((sec) => {
      const r = sec.getBoundingClientRect();
      const bad = [];
      for (const el of sec.querySelectorAll('*')) {
        if (el.classList.contains('bg')) continue;
        const e = el.getBoundingClientRect();
        if (e.width === 0) continue;
        if (e.bottom > r.bottom - 120 && !el.closest('.foot')) bad.push(`${el.tagName}.${el.className} bottom=${Math.round(e.bottom - r.top)}`);
        if (e.right > r.right - 100) bad.push(`${el.tagName}.${el.className} right=${Math.round(e.right - r.left)}`);
      }
      return bad.slice(0, 3);
    });
    report.push(`${i + 1} ${id}: ${over.length ? 'TOO BIG → ' + over.join(' | ') : 'ok'}`);
  }
  console.log(report.join('\n'));
  await b.close();
  console.log('PDF:', pdf, fs.statSync(pdf).size, 'bytes');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
