// Writes dist/landing.html: the built index.html with the landing page's markup
// already inside #root. Served only for "/" (other routes keep the empty shell).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const ssrEntry = path.join(root, 'dist-ssr', 'prerender.js');

// React Router uses useLayoutEffect, which React warns about during server renders.
// Harmless here: the client doesn't hydrate this markup, it re-renders it (createRoot),
// so nothing can mismatch. Only that one known warning is filtered.
const origError = console.error;
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect does nothing on the server')) return;
  origError(...args);
};

const { render } = await import(pathToFileURL(ssrEntry).href);
const html = render();

const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const marker = '<div id="root"></div>';
if (!shell.includes(marker)) throw new Error('prerender: #root marker not found in dist/index.html');

const page = shell
  .replace(marker, `<div id="root">${html}</div>`)
  // The landing page is English-first (the app sets its own language).
  .replace('<html lang="hi" dir="ltr">', '<html lang="en" dir="ltr">')
  .replace(
    /<title>[^<]*<\/title>/,
    '<title>Haq Saathi · हक़ साथी — speak, and claim your rights</title>',
  );

fs.writeFileSync(path.join(dist, 'landing.html'), page);
fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
console.log(`prerender: wrote dist/landing.html (${Math.round(page.length / 1024)} KB)`);
