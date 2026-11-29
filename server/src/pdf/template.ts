import fs from 'node:fs';
import path from 'node:path';
import type { Scheme } from '../eligibility/schemes';
import { translate } from '../lib/locales';
import type { Lang, ProfileField } from '../profile';

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const RTL = new Set<string>(['ur']);

/** Noto families installed in the Docker image (fonts-noto-core). */
const FONT_STACK = [
  'Noto Sans',
  'Noto Sans Devanagari',
  'Noto Sans Bengali',
  'Noto Sans Gurmukhi',
  'Noto Sans Gujarati',
  'Noto Sans Oriya',
  'Noto Sans Tamil',
  'Noto Sans Telugu',
  'Noto Sans Kannada',
  'Noto Sans Malayalam',
  'Noto Naskh Arabic',
  'Mukta',
  'sans-serif',
]
  .map((f) => (f.includes(' ') ? `'${f}'` : f))
  .join(', ');

let logoCache: string | null = null;
export function logoSvg(staticDir: string): string {
  if (logoCache === null) {
    for (const p of [
      path.join(staticDir, 'logo.svg'),
      path.resolve(__dirname, '../../../frontend/public/logo.svg'),
    ]) {
      try {
        logoCache = fs.readFileSync(p, 'utf8');
        break;
      } catch {
        /* try next */
      }
    }
    logoCache ??= '';
  }
  return logoCache;
}

function page(lang: Lang, title: string, body: string, staticDir: string): string {
  const dir = RTL.has(lang) ? 'rtl' : 'ltr';
  const htmlLang = lang === 'hinglish' ? 'hi-Latn' : lang;
  const logo = logoSvg(staticDir);
  return `<!doctype html>
<html lang="${htmlLang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 14mm 15mm; }
  * { box-sizing: border-box; }
  body { font-family: ${FONT_STACK}; color: #1C1917; font-size: 11.5pt; line-height: 1.45; margin: 0; }
  header { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #166534; padding-bottom: 10px; }
  header .logo svg { width: 64px; height: auto; display: block; }
  h1 { font-size: 18pt; margin: 0; color: #166534; line-height: 1.25; }
  .sub { color: #57534E; font-size: 10.5pt; margin: 2px 0 0; }
  .warn { background: #FEF3C7; color: #92400E; border-radius: 8px; padding: 6px 12px; margin: 10px 0; font-weight: 600; }
  h2 { font-size: 13pt; margin: 12px 0 4px; color: #14532D; }
  table { width: 100%; border-collapse: collapse; }
  td { border-bottom: 1px solid #E7E5E4; padding: 4px 4px; vertical-align: top; }
  td.k { width: 38%; color: #44403C; font-weight: 600; }
  ul.docs { list-style: none; padding: 0; margin: 0; }
  ul.docs li { padding: 2px 0; }
  ul.docs li { display: flex; align-items: flex-start; gap: 8px; }
  ul.docs li::before { content: ''; flex: 0 0 auto; width: 11px; height: 11px; margin-top: 6px; border: 1.5px solid #44403C; border-radius: 2px; }
  .letter { white-space: pre-wrap; border: 1px solid #E7E5E4; border-radius: 8px; padding: 12px 14px; }
  footer { margin-top: 14px; border-top: 1px solid #E7E5E4; padding-top: 10px; font-size: 9.5pt; color: #57534E; }
  .ltr { direction: ltr; unicode-bidi: embed; }
  a { color: #166534; word-break: break-all; }
  .att { break-before: page; page-break-before: always; }
  .att img { display: block; max-width: 100%; max-height: 235mm; margin: 8px auto 0; object-fit: contain; border: 1px solid #E7E5E4; border-radius: 6px; }
</style>
</head>
<body>
<header>
  <div class="logo">${logo}</div>
  <div><h1>${escapeHtml(title)}</h1><p class="sub">${escapeHtml(translate(lang, 'app.tagline'))}</p></div>
</header>
${body}
</body>
</html>`;
}

export interface ApplicationPdfInput {
  lang: Lang;
  scheme: Scheme;
  /** Confirmed fields in form order; values already formatted for display. */
  fields: Array<{ key: ProfileField; value: string }>;
  /** Validated image data URLs of the user's documents (one page each). */
  attachments?: Array<{ doc: string; dataUrl: string }>;
  date: Date;
  staticDir: string;
}

/** "Application details — pre-filled by Haq Saathi". Not presented as an official form. */
export function renderApplicationHtml(input: ApplicationPdfInput): string {
  const { lang, scheme, fields, date, staticDir, attachments = [] } = input;
  const t = (k: string, p?: Record<string, string | number>) => escapeHtml(translate(lang, k, p));
  const rows = fields
    .map((f) => `<tr><td class="k">${t(`field.${f.key}`)}</td><td>${escapeHtml(f.value)}</td></tr>`)
    .join('\n');
  const docs = scheme.documents.map((d) => `<li>${t(d)}</li>`).join('\n');
  const notes = scheme.noteKeys.map((n) => `<p class="sub">${t(n)}</p>`).join('');
  const sources = scheme.sources
    .map((s) => `<a class="ltr" href="${escapeHtml(s)}">${escapeHtml(s)}</a>`)
    .join('<br/>');

  const body = `
<p class="warn">${t('pdf.not_official')}</p>
<h2>${t(scheme.nameKey)}</h2>
<p class="sub">${t(scheme.benefitKey)}</p>
${notes}
<h2>${t('pdf.details')}</h2>
<table>${rows}</table>
<h2>${t('pdf.documents')}</h2>
<ul class="docs">${docs}</ul>
<footer>
  <p>${t('pdf.disclaimer')}</p>
  <p>${t('pdf.date')}: <span class="ltr">${date.toISOString().slice(0, 10)}</span></p>
  <p>${t('pdf.source')}: ${sources}</p>
</footer>
${attachments
  .map(
    (a, i) => `<section class="att">
<h2>${i === 0 ? `${t('pdf.attachments')} — ` : ''}${t(a.doc)}</h2>
<img src="${escapeHtml(a.dataUrl)}" alt="${t(a.doc)}" />
</section>`,
  )
  .join('\n')}`;
  return page(lang, translate(lang, 'pdf.title'), body, staticDir);
}

export interface ComplaintPdfInput {
  lang: Lang;
  letterLocal: string;
  letterEnglish?: string;
  date: Date;
  staticDir: string;
}

/** Complaint letter in the user's language + English copy. */
export function renderComplaintHtml(input: ComplaintPdfInput): string {
  const { lang, letterLocal, letterEnglish, date, staticDir } = input;
  const t = (k: string) => escapeHtml(translate(lang, k));
  const english =
    letterEnglish && lang !== 'en'
      ? `<h2 class="ltr" dir="ltr">English</h2><div class="letter ltr" dir="ltr" lang="en">${escapeHtml(letterEnglish)}</div>`
      : '';
  const body = `
<div class="letter">${escapeHtml(letterLocal)}</div>
${english}
<footer><p>${t('pdf.date')}: <span class="ltr">${date.toISOString().slice(0, 10)}</span></p></footer>`;
  return page(lang, translate(lang, 'pdf.complaint_title'), body, staticDir);
}
