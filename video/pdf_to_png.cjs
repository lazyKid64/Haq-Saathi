// Renders page 1 of each downloaded PDF to a PNG (pdf.js inside Chromium).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { chromium } = require(path.join(ROOT, 'node_modules', 'playwright'));
const PDFJS = path.join(ROOT, 'node_modules', 'pdfjs-dist', 'legacy', 'build');
const A = path.join(__dirname, 'intro', 'assets');

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.route('https://local/**', (r) => {
    const name = r.request().url().replace('https://local/', '');
    if (name === 'index.html') return r.fulfill({ body: '<html><body></body></html>', contentType: 'text/html' });
    const file = name.startsWith('pdf/') ? path.join(A, name.slice(4)) : path.join(PDFJS, name);
    r.fulfill({ path: file, contentType: name.endsWith('.mjs') ? 'text/javascript' : 'application/pdf' });
  });
  await p.goto('https://local/index.html');
  for (const name of ['form', 'complaint']) {
    const png = await p.evaluate(async (n) => {
      const pdfjs = await import('https://local/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://local/pdf.worker.mjs';
      const doc = await pdfjs.getDocument({ url: `https://local/pdf/${n}.pdf` }).promise;
      const page = await doc.getPage(1);
      const vp = page.getViewport({ scale: 2.2 });
      const c = document.createElement('canvas');
      c.width = vp.width;
      c.height = vp.height;
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      return c.toDataURL('image/png');
    }, name);
    fs.writeFileSync(path.join(A, 'img', `${name}-pdf.png`), Buffer.from(png.split(',')[1], 'base64'));
    console.log('wrote', `${name}-pdf.png`);
  }
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
