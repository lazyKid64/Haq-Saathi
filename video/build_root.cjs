// Writes intro/index.html (the film's root timeline), compositions/captions.html and the two
// PDF reveal scenes. All timings live here so the cut can be re-tuned in one place.
const fs = require('fs');
const path = require('path');
const P = path.join(__dirname, 'intro');

// ---- picture: [id, src, filmStart, sourceStart, sourceEnd, rate] ----
const CLIPS = [
  ['v_landing', 'landing', 9.5, 0, 33.0, 1.6],
  ['v_app1', 'app', null, 0, 11.5, 0.9], // language + any microphone
  ['v_app2', 'app', null, 11.5, 33.4, 1], // Sunita speaks
  ['v_app3', 'app', null, 33.4, 43.74, 1], // follow-ups
  ['v_app4', 'app', null, 43.74, 50.83, 0.8], // results
  ['v_app5', 'app', null, 50.83, 55.2, 1], // read-back, first answer by voice
  ['v_app6', 'app', null, 55.2, 82.65, 4.5], // read-back, 4.5x
  ['v_app7', 'app', null, 82.65, 93.2, 1], // form ready + PDF
  ['v_cmp1', 'complaint', null, 0, 3.9, 1], // complaint opens
  ['v_cmp2', 'complaint', null, 3.9, 17.6, 1], // Sunita describes the problem
  ['v_cmp3', 'complaint', null, 20.0, 31.4, 1], // district + village
  ['v_cmp4', 'complaint', null, 35.6, 47.0, 1], // letter
  ['v_ta1', 'tamil', null, 0, 3.5, 0.56], // Murugan picks Tamil
  ['v_ta2', 'tamil', null, 3.5, 12.4, 1], // he speaks Tamil
  ['v_ta3', 'tamil', null, 17.2, 18.9, 1], // written down in Tamil
  ['v_ta4', 'tamil', null, 18.9, 24.08, 2.6], // questions in Tamil (2.6x)
  ['v_ta5', 'tamil', null, 24.08, 26.9, 1], // his schemes, in Tamil
];
let t = 0;
const placed = CLIPS.map(([id, src, start, a, b, rate]) => {
  const s = start ?? t;
  const dur = +((b - a) / rate).toFixed(3);
  t = +(s + dur).toFixed(3);
  return { id, src, start: s, a, b, rate, dur, end: t };
});
const byId = Object.fromEntries(placed.map((c) => [c.id, c]));
/** Film time of a moment in a clip's source. */
const at = (id, src) => +(byId[id].start + (src - byId[id].a) / byId[id].rate).toFixed(3);

const OUTRO_DUR = 11.5;
const OUTRO_START = byId.v_ta5.end;
const TOTAL = +(OUTRO_START + OUTRO_DUR).toFixed(2);

// ---- sound: [id, file, filmStart, volume] ----
const L = JSON.parse(fs.readFileSync(path.join(P, 'assets', 'voice', 'lengths.json'), 'utf8'));
const AUDIO = [
  ['n01_intro', 0.5],
  ['n02_landing', 10.0],
  ['n03_landing2', 22.55],
  ['n04_app', byId.v_app1.start + 0.2],
  ['s01_story', at('v_app2', 11.57)],
  ['n06_caught', at('v_app2', 28.6)],
  ['s02_no', at('v_app3', 35.81)],
  ['n07_followup', at('v_app3', 35.81) + 2.1],
  ['n08_results', byId.v_app4.start + 0.2],
  ['s03_yes', at('v_app5', 51.63)],
  ['n09_readback', at('v_app5', 51.63) + 2.7],
  ['n10_done', byId.v_app7.start + 0.3],
  ['n11_complaint', byId.v_cmp1.start + 0.15],
  ['s07_complaint', at('v_cmp2', 3.97)],
  ['s05_district', at('v_cmp3', 22.4)],
  ['s06_village', at('v_cmp3', 28.48)],
  ['n12_letter', at('v_cmp4', 36.44) + 0.4],
  ['n14_tamil', byId.v_ta1.start + 0.1],
  ['t01_story', at('v_ta2', 3.5)],
  ['n13_outro', OUTRO_START + 0.6],
].map(([k, s]) => ({ k, s: +s.toFixed(3), dur: L[k], vol: /^[st]/.test(k) ? 0.95 : 1 }));

// Overlap check: no two voices at once.
const sorted = [...AUDIO].sort((a, b) => a.s - b.s);
for (let i = 1; i < sorted.length; i++) {
  const prev = sorted[i - 1];
  if (prev.s + prev.dur > sorted[i].s + 0.05)
    console.warn(`OVERLAP ${prev.k} (${(prev.s + prev.dur).toFixed(2)}) → ${sorted[i].k} (${sorted[i].s})`);
}

// ---- captions beside the phone (film times) ----
const CAP0 = byId.v_app1.start;
// PDF reveals (full-screen); step cards step aside while they show.
const PDF1 = { start: +(byId.v_app7.start + 7.7).toFixed(3), dur: 4.6 };
const PDF2 = { start: +(byId.v_cmp4.start + 6.7).toFixed(3), dur: +(byId.v_cmp4.end - byId.v_cmp4.start - 6.7).toFixed(2) };
const STEPS = [
  ['v_app1', 'Step 1', 'Pick a language — and any microphone', 'Laptop mic, phone, earbuds or headset'],
  ['v_app2', 'Step 2', 'Speak once', 'Sunita tells her story in Hindi'],
  ['v_app3', 'Step 3', 'Only what’s missing', 'One yes / no question at a time'],
  ['v_app4', 'Step 4', 'Her schemes', 'Eligible for 4 government schemes'],
  ['v_app5', 'Step 5', 'Every detail read back', 'Confirmed by her own voice', 'v_app6'],
  ['v_app7', 'Step 6', 'Form ready', 'Papers to carry + a PDF to download'],
  ['v_cmp1', 'Shikayat', 'Something went wrong?', 'Just say it — no forms', 'v_cmp2'],
  ['v_cmp3', 'Shikayat', 'A short conversation', 'It asks only what the letter needs'],
  ['v_cmp4', 'Shikayat', 'Complaint letter ready', 'Hindi + English, ready to submit'],
  ['v_ta1', 'Every language', 'Murugan speaks Tamil', 'Same app — Tamil screens, Tamil questions', 'v_ta5'],
].map(([from, k, h, s, to]) => ({ k, h, s, start: byId[from].start, end: byId[to ?? from].end }))
  .map((st) => {
    for (const p of [PDF1, PDF2]) {
      const pe = p.start + p.dur;
      if (st.start < p.start && st.end > p.start) st.end = p.start; // ends when the PDF appears
      else if (st.start >= p.start && st.start < pe) st.start = pe; // starts after it goes
    }
    return st;
  });

const SUBS = [
  ['s01_story', 'मेरा नाम सुनीता है। मैं विधवा हूँ, मेरी उम्र पैंतालीस साल है। मेरे दो बच्चे हैं, दो बीघा ज़मीन है, और बीपीएल कार्ड भी है। गैस कनेक्शन नहीं है।', 'My name is Sunita. I’m a widow, 45 years old. I have two children, two bigha of land and a BPL card. No gas connection.'],
  ['s02_no', 'नहीं।', 'No.'],
  ['s03_yes', 'हाँ, सही है।', 'Yes, that’s right.'],
  ['s07_complaint', 'मेरा नाम सुनीता है। तीन महीने से मेरी विधवा पेंशन नहीं आई है। ब्लॉक ऑफिस वाले कहते हैं कि पैसे दो, तभी काम होगा।', 'My name is Sunita. My widow pension hasn’t come for three months. The block office says: pay money, then the work will be done.'],
  ['s05_district', 'गया।', 'Gaya (her district)'],
  ['s06_village', 'रामपुर।', 'Rampur (her village)'],
  ['t01_story', 'என் பெயர் முருகன். நான் ஒரு விவசாயி, வயது ஐம்பது. எனக்கு இரண்டு ஏக்கர் நிலம் இருக்கிறது.', 'My name is Murugan. I’m a farmer, 50 years old. I have two acres of land.', 'Murugan · speaking Tamil', 'ta'],
].map(([k, hi, en, who = 'Sunita · speaking Hindi', lang = 'hi']) => {
  const a = AUDIO.find((x) => x.k === k);
  return { hi, en, who, lang, start: a.s, end: a.s + Math.max(a.dur + 0.6, 2.6) };
});

const rel = (x) => +(x - CAP0).toFixed(3);
const capDur = +(OUTRO_START - CAP0).toFixed(3);
const speedStart = byId.v_app6.start;
const speedEnd = byId.v_app6.end;

const FONTS = `
  @font-face { font-family: 'Mukta'; font-weight: 800; src: url('assets/fonts/mukta-latin-800-normal.woff2') format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
  @font-face { font-family: 'Mukta'; font-weight: 800; src: url('assets/fonts/mukta-devanagari-800-normal.woff2') format('woff2'); unicode-range: U+0900-097F, U+200C-200D, U+20B9, U+25CC; }
  @font-face { font-family: 'Mukta'; font-weight: 600; src: url('assets/fonts/mukta-latin-600-normal.woff2') format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
  @font-face { font-family: 'Mukta'; font-weight: 600; src: url('assets/fonts/mukta-devanagari-600-normal.woff2') format('woff2'); unicode-range: U+0900-097F, U+200C-200D, U+20B9, U+25CC; }
  @font-face { font-family: 'NS Tamil'; font-weight: 700; src: url('assets/fonts/noto-sans-tamil-tamil-700-normal.woff2') format('woff2'); unicode-range: U+0B80-0BFF; }`;

const stepHtml = STEPS.map(
  (s, i) => `<div id="st${i}" class="clip step" data-start="${rel(s.start)}" data-duration="${(s.end - s.start).toFixed(3)}" data-track-index="1">
      <div class="in"><div class="k">${s.k}</div><div class="h">${s.h}</div><div class="s">${s.s}</div></div></div>`,
).join('\n    ');
const subHtml = SUBS.map(
  (s, i) => `<div id="sb${i}" class="clip sub" data-start="${rel(s.start)}" data-duration="${(s.end - s.start).toFixed(3)}" data-track-index="2">
      <div class="in"><div class="who">${s.who}</div><div class="hi" lang="${s.lang}">${s.hi}</div><div class="en">${s.en}</div></div></div>`,
).join('\n    ');

const captions = `<template>
<style>${FONTS}
  #root { width: 1920px; height: 1080px; position: relative; font-family: 'Mukta', 'Inter', sans-serif; }
  .step { position: absolute; left: 90px; top: 360px; width: 520px; }
  .step .in, .sub .in { background: rgba(255,253,248,0.94); border-radius: 28px; padding: 30px 34px; box-shadow: 0 18px 40px -18px rgba(20,60,35,0.35); }
  .step .k { font-size: 26px; font-weight: 800; letter-spacing: 3px; text-transform: uppercase; color: #92400e; }
  .step .h { margin-top: 8px; font-size: 50px; font-weight: 800; line-height: 1.08; color: #14532d; }
  .step .s { margin-top: 12px; font-size: 30px; font-weight: 600; line-height: 1.3; color: #44403c; }
  .sub { position: absolute; left: 1320px; top: 330px; width: 520px; }
  .sub .who { font-size: 24px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; color: #166534; }
  .sub .hi[lang="ta"] { font-family: 'NS Tamil', 'Mukta', sans-serif; font-size: 29px; }
  .sub .hi { margin-top: 10px; font-size: 32px; font-weight: 600; line-height: 1.4; color: #1c1917; }
  .sub .en { margin-top: 12px; font-size: 27px; font-weight: 600; line-height: 1.35; color: #57534e; }
  #speed { position: absolute; left: 90px; top: 700px; }
  #speed .in { display: inline-block; background: #166534; color: #fbf7ef; border-radius: 999px; padding: 10px 26px; font-size: 30px; font-weight: 800; }
</style>
<div id="root" data-composition-id="captions" data-start="0" data-duration="${capDur}" data-width="1920" data-height="1080" data-layout-allow-overlap>
    ${stepHtml}
    ${subHtml}
    <div id="speed" class="clip" data-start="${rel(speedStart)}" data-duration="${(speedEnd - speedStart).toFixed(3)}" data-track-index="3"><div class="in">⏩ 4.5× speed · all 9 details</div></div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  ${STEPS.map((s, i) => `tl.fromTo('#st${i} .in', { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.45, ease: 'power3.out' }, ${rel(s.start)});`).join('\n  ')}
  ${SUBS.map((s, i) => `tl.fromTo('#sb${i} .in', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' }, ${rel(s.start)});`).join('\n  ')}
  tl.fromTo('#speed .in', { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }, ${rel(speedStart)});
  window.__timelines = window.__timelines || {};
  window.__timelines['captions'] = tl;
</script>
</template>
`;
fs.writeFileSync(path.join(P, 'compositions', 'captions.html'), captions);

// ---- PDF reveal scenes ----
const pdfScene = (id, img, label, dur) => `<template>
<style>${FONTS}
  #root { width: 1920px; height: 1080px; position: relative; font-family: 'Mukta', 'Inter', sans-serif; }
  #veil { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; background: rgba(251,247,239,0.82); opacity: 0; }
  #page { position: absolute; left: 1060px; top: 60px; width: 672px; height: 960px; object-fit: cover; object-position: top; border-radius: 14px; box-shadow: 0 30px 80px -20px rgba(20,60,35,0.5); opacity: 0; }
  #label { position: absolute; left: 150px; top: 420px; width: 820px; opacity: 0; }
  #label .k { font-size: 28px; font-weight: 800; letter-spacing: 3px; color: #92400e; text-transform: uppercase; }
  #label .h { margin-top: 10px; font-size: 64px; font-weight: 800; line-height: 1.08; color: #14532d; }
</style>
<div id="root" data-composition-id="${id}" data-start="0" data-duration="${dur}" data-width="1920" data-height="1080">
  <div id="veil"></div>
  <img id="page" src="assets/img/${img}" alt="${label}">
  <div id="label"><div class="k">The PDF</div><div class="h">${label}</div></div>
</div>
<script>
  const tl = gsap.timeline({ paused: true });
  tl.to('#veil', { opacity: 1, duration: 0.4 }, 0)
    .fromTo('#page', { opacity: 0, y: 80, rotation: 3 }, { opacity: 1, y: 0, rotation: 0, duration: 0.7, ease: 'power3.out' }, 0.15)
    .fromTo('#label', { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power2.out' }, 0.4)
    .to('#page', { y: -260, duration: ${dur - 1.6}, ease: 'sine.inOut' }, 1.0)
    .to(['#veil', '#page', '#label'], { opacity: 0, duration: 0.4 }, ${dur - 0.45});
  window.__timelines = window.__timelines || {};
  window.__timelines['${id}'] = tl;
</script>
</template>
`;

fs.writeFileSync(path.join(P, 'compositions', 'pdf-form.html'), pdfScene('pdfform', 'form-pdf.png', 'Her application details, ready to carry', PDF1.dur));
fs.writeFileSync(path.join(P, 'compositions', 'pdf-letter.html'), pdfScene('pdfletter', 'complaint-pdf.png', 'A formal complaint letter — Hindi + English', PDF2.dur));

// ---- root ----
let z = 0;
const videoTags = placed
  .map(
    (c) => `<video id="${c.id}" class="clip" src="assets/${c.src}.mp4" muted playsinline data-start="${c.start}" data-duration="${c.dur}" data-media-start="${c.a}" data-playback-rate="${c.rate}" data-track-index="1" style="position:absolute;left:0;top:0;width:1920px;height:1080px;object-fit:contain;z-index:${++z}"></video>`,
  )
  .join('\n    ');
const audioTags = AUDIO.map(
  (a) => `<audio id="a_${a.k}" class="clip" src="assets/voice/${a.k}.mp3" data-start="${a.s}" data-duration="${a.dur}" data-volume="${a.vol}" data-track-index="${a.k.startsWith('s') ? 6 : 5}"></audio>`,
).join('\n    ');

const COMP_ID = { intro: 'intro', captions: 'captions', 'pdf-form': 'pdfform', 'pdf-letter': 'pdfletter', outro: 'outro' };
const host = (id, src, start, dur, track) =>
  `<div id="${id}" class="clip" data-composition-id="${COMP_ID[src]}" data-composition-src="compositions/${src}.html" data-start="${start}" data-duration="${dur}" data-track-index="${track}" data-track-kind="graphics" style="z-index:${++z}"></div>`;

const index = `<!doctype html>
<html lang="en" data-resolution="landscape">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>Haq Saathi — demo</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #fbf7ef; }
      #root { position: relative; width: 1920px; height: 1080px; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
    ${host('s_intro', 'intro', 0, 9.5, 0)}
    ${videoTags}
    ${host('s_captions', 'captions', CAP0, capDur, 2)}
    ${host('s_pdfform', 'pdf-form', +PDF1.start.toFixed(3), PDF1.dur, 3)}
    ${host('s_pdfletter', 'pdf-letter', +PDF2.start.toFixed(3), PDF2.dur, 3)}
    ${host('s_outro', 'outro', OUTRO_START, OUTRO_DUR, 0)}
    ${audioTags}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      window.__timelines = window.__timelines || {};
      window.__timelines['main'] = tl;
    </script>
  </body>
</html>
`;
fs.writeFileSync(path.join(P, 'index.html'), index);
console.log('total', TOTAL, 's');
console.table(placed.map(({ id, start, dur, end, rate }) => ({ id, start, dur, end, rate })));
console.table(AUDIO.map(({ k, s, dur }) => ({ k, start: s, end: +(s + dur).toFixed(2) })));
