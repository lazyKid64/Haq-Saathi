// Renders PNG app icons from frontend/public/icon.svg (Chromium via puppeteer-core).
// Usage: node scripts/make-icons.cjs
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { findBrowser } = require('../server/dist/pdf/render.js');

(async () => {
  const pub = path.resolve(__dirname, '../frontend/public');
  const svg = fs.readFileSync(path.join(pub, 'icon.svg'), 'utf8');
  const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true });
  const page = await browser.newPage();
  for (const [name, size, pad] of [
    ['icon-192.png', 192, 0],
    ['icon-512.png', 512, 0],
    ['icon-maskable-512.png', 512, 0.1],
    ['apple-touch-icon.png', 180, 0],
  ]) {
    await page.setViewport({ width: size, height: size });
    const inner = Math.round(size * (1 - pad * 2));
    await page.setContent(
      `<html><body style="margin:0;background:${pad ? '#FBF7EF' : 'transparent'};display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px">` +
        svg.replace('<svg ', `<svg style="width:${inner}px;height:${inner}px" `) +
        '</body></html>',
    );
    await page.screenshot({ path: path.join(pub, name), omitBackground: !pad });
    console.log('wrote', name);
  }
  await browser.close();
})();
