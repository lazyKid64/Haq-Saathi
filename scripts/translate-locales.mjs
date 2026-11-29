#!/usr/bin/env node
/**
 * Machine-translates frontend/src/i18n/locales/en.json (with hi.json as a second
 * reference) into the other UI languages using the configured Gemini key.
 *
 *   node scripts/translate-locales.mjs            # all missing languages
 *   node scripts/translate-locales.mjs ta bn      # only these (overwrites)
 *
 * Every output is validated: identical keys, no empty values, identical
 * {placeholders}. Yes/no word lists come from server/data/yes-no.json, not the
 * model. Results are marked "machine-translated, needs native review".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCALES = path.join(root, 'frontend/src/i18n/locales');

const TARGETS = {
  bn: 'Bengali (বাংলা, Bengali script)',
  mr: 'Marathi (मराठी, Devanagari script)',
  te: 'Telugu (తెలుగు, Telugu script)',
  ta: 'Tamil (தமிழ், Tamil script)',
  gu: 'Gujarati (ગુજરાતી, Gujarati script)',
  ur: 'Urdu (اردو, Perso-Arabic Nastaliq/Naskh script)',
  kn: 'Kannada (ಕನ್ನಡ, Kannada script)',
  or: 'Odia (ଓଡ଼ିଆ, Odia script)',
  ml: 'Malayalam (മലയാളം, Malayalam script)',
  pa: 'Punjabi (ਪੰਜਾਬੀ, Gurmukhi script)',
  as: 'Assamese (অসমীয়া, Assamese/Bengali script)',
};

function readEnv() {
  const env = {};
  const file = path.join(root, '.env');
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2];
    }
  }
  return { ...env, ...process.env };
}

const env = readEnv();
const KEY = env.LLM_API_KEY;
const MODEL = env.LLM_MODEL || 'gemini-3.5-flash-lite';
if (!KEY) {
  console.error('LLM_API_KEY missing (.env). Aborting.');
  process.exit(1);
}

const en = JSON.parse(fs.readFileSync(path.join(LOCALES, 'en.json'), 'utf8'));
const hi = JSON.parse(fs.readFileSync(path.join(LOCALES, 'hi.json'), 'utf8'));
const yesNo = JSON.parse(fs.readFileSync(path.join(root, 'server/data/yes-no.json'), 'utf8'));
const keys = Object.keys(en).filter((k) => k !== '_meta');
const NO_TRANSLATE = new Set(['voice.yes_words', 'voice.no_words']);

const placeholders = (s) => (s.match(/\{[a-z_]+\}/g) ?? []).sort().join(',');

const SYSTEM = `You translate the user-interface strings of "Haq Saathi", a voice-first app that helps poor, often low-literacy rural people in India find and apply for government welfare schemes.
Rules:
- Translate the VALUES only. Keep every key exactly. Return ONE JSON object with exactly the same keys.
- Use simple, everyday, spoken words a village elder would understand; avoid formal/Sanskritised or legal vocabulary. Short sentences.
- Be respectful (use the polite "you" form). The app speaks as a female helper (e.g. "I am listening" uses feminine forms where the language has them).
- Keep placeholders like {name}, {n}, {value}, {scheme}, {current}, {total}, {field}, {heard}, {question}, {language} EXACTLY as they are.
- Keep ₹ amounts, digits, "PDF", "CSC", "KYC", "BPL", "MGNREGA", "PM-KISAN", "+ English" and quotation marks as in the source.
- Scheme names: use the name people in that region commonly use (transliterate "PM-Kisan", "Ujjwala", "PM Awaas"; translate "Widow Pension").
- "app.name" = the brand "Haq Saathi" transliterated into the target script. "app.tagline" = translation of "Every language, every voice, every right".
- "lang.voice_hint" must keep the three example language names exactly as in the source.
- Document names like khatauni / 7-12 / patta: keep these words, adding the local equivalent if one is common.
- Output ONLY the JSON object.`;

async function translate(code, label) {
  const source = Object.fromEntries(
    keys.filter((k) => !NO_TRANSLATE.has(k)).map((k) => [k, en[k]]),
  );
  const hindiRef = Object.fromEntries(
    keys.filter((k) => !NO_TRANSLATE.has(k)).map((k) => [k, hi[k]]),
  );
  const prompt = `Target language: ${label}\n\nEnglish source (translate this):\n${JSON.stringify(source, null, 1)}\n\nHindi version (reference for tone and meaning only):\n${JSON.stringify(hindiRef, null, 1)}`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM }] },
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          signal: AbortSignal.timeout(180_000),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${data.error?.message ?? ''}`);
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '';
      const out = JSON.parse(text);

      const problems = [];
      for (const k of Object.keys(source)) {
        const v = out[k];
        if (typeof v !== 'string' || !v.trim()) problems.push(`missing/empty ${k}`);
        else if (placeholders(v) !== placeholders(en[k])) problems.push(`placeholders ${k}: ${v}`);
      }
      if (problems.length) throw new Error(problems.slice(0, 5).join('; '));

      const words = yesNo[code] ?? { yes: [], no: [] };
      const result = {
        _meta: {
          status: 'machine-translated, needs native review',
          model: MODEL,
          generated: new Date().toISOString().slice(0, 10),
        },
      };
      for (const k of keys) {
        if (k === 'voice.yes_words')
          result[k] = [...words.yes, ...yesNo.en.yes.slice(0, 3)].join('|');
        else if (k === 'voice.no_words')
          result[k] = [...words.no, ...yesNo.en.no.slice(0, 2)].join('|');
        else result[k] = out[k].trim();
      }
      fs.writeFileSync(path.join(LOCALES, `${code}.json`), JSON.stringify(result, null, 2) + '\n');
      console.log(`✓ ${code} (attempt ${attempt})`);
      return true;
    } catch (err) {
      console.warn(`… ${code} attempt ${attempt} failed: ${String(err.message).slice(0, 200)}`);
    }
  }
  console.error(`✗ ${code} failed after 3 attempts`);
  return false;
}

const requested = process.argv.slice(2);
const todo = (requested.length ? requested : Object.keys(TARGETS)).filter(
  (c) => requested.length || !fs.existsSync(path.join(LOCALES, `${c}.json`)),
);

let ok = true;
const queue = [...todo];
const workers = Array.from({ length: 3 }, async () => {
  while (queue.length) {
    const code = queue.shift();
    ok = (await translate(code, TARGETS[code])) && ok;
  }
});
await Promise.all(workers);
process.exit(ok ? 0 : 1);
