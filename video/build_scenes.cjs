// Writes the HyperFrames scene files that need the India map path inlined
// (so its outline can be drawn on screen): compositions/intro.html, compositions/outro.html.
const fs = require('fs');
const path = require('path');
const P = path.join(__dirname, 'intro');
fs.mkdirSync(path.join(P, 'compositions'), { recursive: true });
fs.copyFileSync(path.join(__dirname, '..', 'frontend', 'public', 'logo-mark.svg'), path.join(P, 'assets', 'img', 'logo-mark.svg'));

const svg = fs.readFileSync(path.join(P, 'assets', 'img', 'india-map.svg'), 'utf8');
const d = /\sd="([^"]+)"/.exec(svg)[1];

const FONTS = `
  @font-face { font-family: 'Mukta'; font-weight: 800; src: url('assets/fonts/mukta-latin-800-normal.woff2') format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
  @font-face { font-family: 'Mukta'; font-weight: 800; src: url('assets/fonts/mukta-devanagari-800-normal.woff2') format('woff2'); unicode-range: U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF; }
  @font-face { font-family: 'Mukta'; font-weight: 600; src: url('assets/fonts/mukta-latin-600-normal.woff2') format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
  @font-face { font-family: 'Mukta'; font-weight: 600; src: url('assets/fonts/mukta-devanagari-600-normal.woff2') format('woff2'); unicode-range: U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF; }`;

const SCRIPT_FONTS = `
  @font-face { font-family: 'NS Bengali'; font-weight: 700; src: url('assets/fonts/noto-sans-bengali-bengali-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Tamil'; font-weight: 700; src: url('assets/fonts/noto-sans-tamil-tamil-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Telugu'; font-weight: 700; src: url('assets/fonts/noto-sans-telugu-telugu-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Kannada'; font-weight: 700; src: url('assets/fonts/noto-sans-kannada-kannada-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Malayalam'; font-weight: 700; src: url('assets/fonts/noto-sans-malayalam-malayalam-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Gujarati'; font-weight: 700; src: url('assets/fonts/noto-sans-gujarati-gujarati-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Gurmukhi'; font-weight: 700; src: url('assets/fonts/noto-sans-gurmukhi-gurmukhi-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Oriya'; font-weight: 700; src: url('assets/fonts/noto-sans-oriya-oriya-700-normal.woff2') format('woff2'); }
  @font-face { font-family: 'NS Naskh'; font-weight: 700; src: url('assets/fonts/noto-naskh-arabic-arabic-700-normal.woff2') format('woff2'); }`;

const map = (id, cls) =>
  `<svg id="${id}" class="${cls}" viewBox="0 0 1000 1120" aria-hidden="true"><path class="mp" pathLength="1" d="${d}"/></svg>`;

// ---------------- intro (9.5 s) ----------------
const intro = `<template>
<style>${FONTS}
  #root { width: 1920px; height: 1080px; position: relative; overflow: hidden; background: #fbf7ef; font-family: 'Mukta', 'Inter', sans-serif; }
  #bg { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; }
  #map { position: absolute; left: 1000px; top: 30px; width: 912px; height: 1021px; }
  #map .mp { fill: #166534; fill-opacity: 0; stroke: #166534; stroke-opacity: 0.55; stroke-width: 2.6; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; }
  #glow { position: absolute; left: 1180px; top: 300px; width: 520px; height: 520px; border-radius: 50%; background: radial-gradient(circle, rgba(245,158,11,0.28) 0%, rgba(245,158,11,0) 70%); opacity: 0; }
  #brand { position: absolute; left: 150px; top: 250px; width: 900px; }
  #mark { width: 228px; height: 150px; display: block; opacity: 0; }
  #name { margin-top: 28px; font-size: 150px; font-weight: 800; line-height: 1; color: #14532d; letter-spacing: -2px; opacity: 0; }
  #hindi { margin-top: 18px; font-size: 92px; font-weight: 800; line-height: 1.15; color: #166534; opacity: 0; }
  #tag { margin-top: 34px; font-size: 40px; font-weight: 600; color: #44403c; opacity: 0; }
  #tag b { color: #92400e; }
</style>
<div id="root" data-composition-id="intro" data-start="0" data-duration="9.5" data-width="1920" data-height="1080">
  <img id="bg" src="assets/img/bg.png" alt="">
  <div id="glow"></div>
  ${map('map', 'map')}
  <div id="brand">
    <img id="mark" src="assets/img/logo-mark.svg" alt="Haq Saathi logo">
    <div id="name">Haq Saathi</div>
    <div id="hindi">हक़ साथी</div>
    <div id="tag">Speak in your language. <b>Claim what is yours.</b></div>
  </div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  tl.to('#map .mp', { strokeDashoffset: 0, duration: 2.6, ease: 'power2.inOut' }, 0.2)
    .to('#map .mp', { fillOpacity: 0.09, duration: 1.2, ease: 'power1.out' }, 2.2)
    .to('#glow', { opacity: 1, duration: 1.4, ease: 'sine.out' }, 2.0)
    .fromTo('#mark', { opacity: 0, y: 40, scale: 0.85 }, { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: 'back.out(1.6)' }, 2.3)
    .fromTo('#name', { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }, 2.8)
    .fromTo('#hindi', { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }, 3.3)
    .fromTo('#tag', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 4.2)
    // Slow drift while the narrator speaks, so the frame never sits still.
    .fromTo('#map', { scale: 1 }, { scale: 1.06, duration: 6.5, ease: 'sine.inOut' }, 2.6)
    .fromTo('#brand', { x: 0 }, { x: 18, duration: 4.0, ease: 'sine.inOut' }, 5.0)
    .to('#brand', { opacity: 0, y: -20, duration: 0.45, ease: 'power1.in' }, 9.0)
    .to('#map', { opacity: 0, duration: 0.45 }, 9.0);
  window.__timelines = window.__timelines || {};
  window.__timelines['intro'] = tl;
</script>
</template>
`;
fs.writeFileSync(path.join(P, 'compositions', 'intro.html'), intro);

// ---------------- outro (12.5 s) ----------------
const THANKS = [
  ['धन्यवाद', 'Hindi', 'Mukta'],
  ['Thank you', 'English', 'Mukta'],
  ['Shukriya', 'Hinglish', 'Mukta'],
  ['ধন্যবাদ', 'Bengali', 'NS Bengali'],
  ['धन्यवाद', 'Marathi', 'Mukta'],
  ['ధన్యవాదాలు', 'Telugu', 'NS Telugu'],
  ['நன்றி', 'Tamil', 'NS Tamil'],
  ['આભાર', 'Gujarati', 'NS Gujarati'],
  ['شکریہ', 'Urdu', 'NS Naskh'],
  ['ಧನ್ಯವಾದಗಳು', 'Kannada', 'NS Kannada'],
  ['ଧନ୍ୟବାଦ', 'Odia', 'NS Oriya'],
  ['നന്ദി', 'Malayalam', 'NS Malayalam'],
  ['ਧੰਨਵਾਦ', 'Punjabi', 'NS Gurmukhi'],
  ['ধন্যবাদ', 'Assamese', 'NS Bengali'],
];
const cards = THANKS.map(
  ([w, l, f], i) =>
    `<div class="ty" id="ty${i}"><div class="w" style="font-family:'${f}','Mukta',sans-serif"${l === 'Urdu' ? ' dir="rtl"' : ''}>${w}</div><div class="l">${l}</div></div>`,
).join('\n    ');

const outro = `<template>
<style>${FONTS}${SCRIPT_FONTS}
  #root { width: 1920px; height: 1080px; position: relative; overflow: hidden; background: #fbf7ef; font-family: 'Mukta', 'Inter', sans-serif; }
  #bg { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; }
  #omap { position: absolute; left: 660px; top: 20px; width: 930px; height: 1040px; }
  #omap .mp { fill: #166534; fill-opacity: 0.06; stroke: #166534; stroke-opacity: 0.25; stroke-width: 2.4; stroke-dasharray: 1; stroke-dashoffset: 0; }
  #slogan { position: absolute; left: 0; top: 150px; width: 1920px; text-align: center; font-size: 112px; font-weight: 800; color: #14532d; line-height: 1.1; opacity: 0; }
  #sub { position: absolute; left: 0; top: 290px; width: 1920px; text-align: center; font-size: 44px; font-weight: 600; color: #92400e; opacity: 0; }
  #grid { position: absolute; left: 170px; top: 430px; width: 1580px; display: grid; grid-template-columns: repeat(7, 1fr); gap: 22px; }
  .ty { background: rgba(255,253,248,0.92); border-radius: 26px; padding: 22px 10px 16px; text-align: center; box-shadow: 0 18px 40px -18px rgba(20,60,35,0.35); opacity: 0; }
  .ty .w { font-size: 36px; font-weight: 700; color: #166534; line-height: 1.25; white-space: nowrap; }
  .ty .l { margin-top: 6px; font-size: 28px; font-weight: 600; color: #57534e; }
  #link { position: absolute; left: 0; top: 960px; width: 1920px; text-align: center; font-size: 34px; font-weight: 600; color: #44403c; opacity: 0; }
</style>
<div id="root" data-composition-id="outro" data-start="0" data-duration="12.5" data-width="1920" data-height="1080">
  <img id="bg" src="assets/img/bg.png" alt="">
  ${map('omap', 'map')}
  <div id="slogan">बोलिए। अपना हक़ पाइए।</div>
  <div id="sub">Speak. Claim what is yours.</div>
  <div id="grid">
    ${cards}
  </div>
  <div id="link">Haq Saathi · github.com/lazyKid64/Haq-Saathi</div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  tl.fromTo('#omap', { opacity: 0 }, { opacity: 1, duration: 1.0 }, 0)
    .fromTo('#slogan', { opacity: 0, y: 40, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: 'power3.out' }, 0.3)
    .fromTo('#sub', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 1.1)
    .fromTo('.ty', { opacity: 0, y: 30, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'back.out(1.5)', stagger: 0.22 }, 3.6)
    .fromTo('#link', { opacity: 0 }, { opacity: 1, duration: 0.8 }, 7.4)
    .to(['#slogan', '#sub', '#grid', '#link', '#omap'], { opacity: 0, duration: 0.6, ease: 'power1.in' }, 11.9);
  window.__timelines = window.__timelines || {};
  window.__timelines['outro'] = tl;
</script>
</template>
`;
fs.writeFileSync(path.join(P, 'compositions', 'outro.html'), outro);
console.log('scenes written');
