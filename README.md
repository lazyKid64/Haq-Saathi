<p align="center">
  <img src="frontend/public/logo.svg" alt="Haq Saathi — हक़ साथी" width="220" />
</p>

<h1 align="center">Haq Saathi · हक़ साथी</h1>
<p align="center"><b>हर भाषा, हर आवाज़, हर हक़</b> — Every language, every voice, every right.</p>
<p align="center">A voice-first, 14-language helper that finds the welfare schemes you qualify for, fills the form <i>with</i> you, and reads every detail back before you download it.</p>

<p align="center">
  🌐 <b><a href="https://haq-saathi-8xzs.onrender.com/">Live app</a></b> ·
  ▶️ <b><a href="https://youtu.be/5sGNAeSFT1M">Demo video (2:58)</a></b> ·
  📑 <b><a href="docs/pitch/HaqSaathi_Pitch.pdf">Pitch deck (PDF)</a></b>
</p>

---

## The problem

- India runs **800+** central welfare schemes, but eligible people — widows, the elderly, small farmers, migrants — often never claim them.
- Forms are long, text-heavy and often in English. People pay cyber cafés **₹100–150** to upload a form priced at ₹20, and small mistakes in names or numbers get applications rejected.
- **1 in 2** offline rural households say they don't know how to use the internet.

<sub>Sources as named in the project brief: CEGA (UC Berkeley); Star of Mysore; CEDA, Ashoka University (CMS-T 2025). Scheme-reach figures with dated sources are in the <a href="docs/pitch/HaqSaathi_Pitch.pdf">pitch deck</a>.</sub>

## Demo

- **Try it live:** **https://haq-saathi-8xzs.onrender.com/** — landing page; tap **शुरू करें / Start** for the app. Allow the microphone when asked.
  <br/><sub>Hosted on Render's free plan: after ~15 minutes without visitors it sleeps, so the first visit can take about a minute to wake up, and PDF downloads take ~30–40 s.</sub>
- **Watch the demo video (2:58):** **https://youtu.be/5sGNAeSFT1M** — Sunita (Hindi) from one spoken sentence to a checked form and PDF, a spoken complaint that becomes a formal letter, and Murugan using the same app in Tamil.
- **Try this sentence:** “Main Sunita hoon, vidhwa hoon, umar 45, do bachche hain, do bigha zameen hai, BPL card hai, gas connection nahi hai.” → 4 schemes.

## What it does

|                                       |                                                                                                                                                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🗣️ **Speak (or type)**                | Tell it about yourself in any of 14 languages — code-mixed speech like Hinglish is fine. Typing works too (including voice keyboards such as Wispr Flow).                                                           |
| ❓ **Only the questions that matter** | It asks one question at a time, only for facts needed to decide a scheme — by voice, with big Yes/No buttons.                                                                                                       |
| ✅ **Eligibility for 4 schemes**      | PM-KISAN, Widow Pension (NSAP-IGNWPS), PM Ujjwala (LPG), PMAY-Gramin. Rules live in one JSON file.                                                                                                                  |
| 🔁 **Read-back**                      | Every pre-filled field is read aloud and confirmed. Anything the app isn't sure about is read back as “I heard ‘…’ — is that right?”. Say “no” and only that field is re-recorded; after two tries you can type it. |
| 📄 **PDF + papers to carry**          | A pre-filled _application details_ PDF (clearly **not** an official form) in your language, plus the list of documents to take to the office.                                                                       |
| 📷 **Document photos**                | Optionally snap each paper (Aadhaar, passbook, certificate…); photos are shrunk on the phone and added as pages in the PDF — never stored.                                                                          |
| 🎧 **Any microphone**                 | Laptop mic, phone, earbuds or headset: pick one and check it with a live level bar. If the browser's speech service fails, a backup engine records and the server writes it down.                                   |
| 📣 **Shikayat**                       | Speak a complaint — the app asks only for your district and village, then writes a formal letter in your language **and** English, with placeholders (never invented details) for anything you didn't say.          |
| 📊 **/metrics**                       | Anonymous counters for the research angle (see below).                                                                                                                                                              |

### Languages (14)

हिन्दी · English · Hinglish · বাংলা · मराठी · తెలుగు · தமிழ் · ગુજરાતી · اردو (right-to-left) · ಕನ್ನಡ · ଓଡ଼ିଆ · മലയാളം · ਪੰਜਾਬੀ · অসমীয়া

Every on-screen and spoken line comes from template files (`frontend/src/i18n/locales/*.json`) — the AI never writes the UI or read-back sentences.

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Browser (Android Chrome)"]
    STT["Web Speech API<br/>speech → text"]
    REC["Backup engine<br/>record chosen mic"]
    TTS["speechSynthesis<br/>text → speech"]
    UI["React app<br/>14 locales · read-back"]
  end
  subgraph Server["Docker: Node 20 + Express"]
    API["/api/extract · normalize-answer · transcribe<br/>eligibility · complaint · pdf"]
    RULES["Rules: normalizers ·<br/>eligibility engine · demo extractor"]
    PDF["Puppeteer + Chromium<br/>+ Noto fonts → PDF"]
  end
  LLM["LLM provider<br/>(Gemini)"]
  STT --> UI --> API
  REC --> API
  API --> RULES
  API --> LLM
  API --> PDF --> UI
  UI --> TTS
```

- **Frontend:** React 18 · TypeScript · Vite · Tailwind · self-hosted Mukta + Noto fonts (per-script subsets). **Backend:** Express · TypeScript · zod validation. One Docker service serves both.
- **LLM** is used only to (a) extract the profile as JSON, (b) normalize one spoken answer when the rules can't, (c) draft the complaint letter, (d) write down recorded audio when the backup voice engine is in use. Deterministic code goes first: Hindi/Hinglish number words (“saade teen” → 3.5, “dedh lakh” → 150000), dialect words (“bewa” → widow, “mitti ka ghar” → kaccha), digits in every Indic script.
- **Eligibility** is a pure function over `server/data/schemes.json`. _Adding a scheme is a data change, not a code change._

## Run it

```bash
git clone https://github.com/lazyKid64/Haq-Saathi.git
cd Haq-Saathi
cp .env.example .env        # optional — add an LLM key for full AI mode
docker compose up --build
```

Open **http://localhost:8080** (landing page) or **http://localhost:8080/app** (the app).

### With or without an API key

|                                                                                            | What works                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No key (demo mode)** — `LLM_API_KEY` empty or `MOCK_LLM=true`                            | Everything runs. A rule-based extractor handles the scripted demo sentences in **Hindi, Hinglish and English**; complaint letters use templates around your own words. A “Demo mode” badge is shown. |
| **With a key** — `LLM_PROVIDER=gemini`, `LLM_MODEL=gemini-3.5-flash-lite`, `LLM_API_KEY=…` | Full multilingual understanding in all 14 languages and AI-drafted complaint letters. If the AI is slow or fails, the app falls back to the rules automatically.                                     |

> Free Gemini keys have small **daily request limits** per model. For a live event, use a paid key or keep a spare.

### Microphone on a phone

Browsers only allow the microphone on **HTTPS or `localhost`**. The [live app](https://haq-saathi-8xzs.onrender.com/) is HTTPS, so it works on any phone. To test on an Android phone with your laptop's server instead: connect by USB, open `chrome://inspect/#devices` on the laptop, add port forwarding `8080 → localhost:8080`, then open `http://localhost:8080/app` on the phone. (Or use an HTTPS deployment/tunnel.) See [`docs/MANUAL_VOICE_TEST.md`](docs/MANUAL_VOICE_TEST.md).

### Microphones: laptop, phone, earbuds, headset

Tap **Microphone** under the mic button to see every microphone the browser can use, pick one, and check it with a live level bar. Chrome's built-in speech engine always uses the system **default** mic, so when you pick a specific one the app records from it directly and Gemini writes down what you said (needs an AI key). On a phone, connected Bluetooth earbuds usually become the default mic automatically.

On laptops the app is shown inside a portrait phone frame; on phones it is full-screen.

### Deploy on Render (free, no card)

The live app runs as a free Render **Web Service** built from this repo's Dockerfile.

1. Render dashboard → **New → Web Service** → this repository, branch `main`. Runtime **Docker**, region **Singapore**, instance type **Free**.
2. Environment variables:

   | Name                 | Value                                     |
   | -------------------- | ----------------------------------------- |
   | `PORT`               | `8080`                                    |
   | `LLM_PROVIDER`       | `gemini`                                  |
   | `LLM_MODEL`          | `gemini-3.5-flash-lite`                   |
   | `LLM_API_KEY`        | your Gemini key (leave out for demo mode) |
   | `TRUST_PROXY`        | `true` — rate limits apply per visitor    |
   | `RATE_LIMIT_PER_MIN` | `60`                                      |
   | `PDF_WARMUP`         | `true` — starts Chrome at boot            |
   | `PDF_TIMEOUT_MS`     | `90000` — small instances are slow        |

3. **Advanced → Health Check Path:** `/api/health`. Deploy; the logs end with `PDF renderer ready`.

Tested at the free plan's limits (512 MB, ~0.1 CPU): ~200 MB used; PDFs take ~30–40 s. [`render.yaml`](render.yaml) holds the same settings as a Blueprint (Render asks for a card on file for Blueprints); change `plan` to `starter`/`standard` for faster PDFs. Every push to `main` redeploys.

### Development

```bash
npm install
npm run dev:server        # API on :8080
npm run dev:frontend      # Vite on :5173 (proxies /api)
npm test                  # unit + API tests (server + frontend)
npm run build && npx playwright install chromium && npx playwright test   # end-to-end (2 workers; E2E_WORKERS=n to change)
```

## Privacy & data flow — stated honestly

- **No login. No database.** Your answers live only in your browser tab's memory and disappear when you close it. Only your chosen _language code_ (and, if you pick one, your _microphone's device id_) is saved on your device.
- **Our server stores nothing** about you. `/metrics` keeps only anonymous counts (e.g. “3 fields corrected”) in memory; it rejects any event containing names or text.
- **But your words do leave your phone:**
  - **Speech recognition** is done by your browser. In Chrome, audio is sent to **Google's speech service** to be turned into text.
  - **Backup voice engine:** if you choose a specific microphone (earbuds, headset…), or the browser's speech service fails or doesn't support your language, the app records your answer and sends the **audio** to our server, which passes it to **Gemini** to write it as text. It isn't stored. (Off in demo mode.)
  - **Document photos** you add are shrunk on your phone (location data removed) and sent to our server **only to build your PDF**. They are not saved.
  - **Text you speak or type** is sent to our server and, when an AI key is configured, to the **LLM provider (Google Gemini)** to understand it and to draft complaint letters. Google's free tier may use prompts to improve its products.
  - **Text-to-speech** uses voices installed on your phone.
  - **Fonts are served by our own server** (no Google Fonts or other third-party requests just to display text).
- That is why the app says _“We don't save your information”_ — and never _“your data stays on your phone”_.

## Scheme sources

Every scheme fact carries a source and a verification flag in [`server/data/schemes.json`](server/data/schemes.json). Last checked 2026-11-29.

| Scheme                      | Source                                          | Eligibility                                               | Benefit       | Documents     |
| --------------------------- | ----------------------------------------------- | --------------------------------------------------------- | ------------- | ------------- |
| PM-KISAN                    | [pmkisan.gov.in](https://pmkisan.gov.in/)       | ⚠️ unverified (site unreachable)                          | ⚠️ unverified | ⚠️ unverified |
| Widow Pension (NSAP-IGNWPS) | [nsap.nic.in](https://nsap.nic.in/)             | ⚠️ unverified (site unreachable)                          | ⚠️ unverified | ⚠️ unverified |
| PM Ujjwala Yojana           | [pmuy.gov.in](https://www.pmuy.gov.in/)         | ✅ verified (proxy: BPL/ration card for “poor household”) | ✅ verified   | ✅ verified   |
| PMAY-Gramin                 | [pmayg.dord.gov.in](https://pmayg.dord.gov.in/) | ✅ verified (partial)                                     | ⚠️ unverified | ⚠️ unverified |

Eligibility shown in the app is **indicative**; the final decision is always made by the government office.

## Limitations

- **Voices vary by phone.** Many phones lack speech voices for some languages (often Odia, Assamese). The app shows a note and keeps working with text.
- **Translations are machine-generated** (except Hindi/English) and await native-speaker review — see [`docs/translation-review/`](docs/translation-review/).
- **Demo mode** understands only Hindi, Hinglish and English demo-style sentences, and has no backup voice engine (it needs the AI key).
- **Free hosting is slow for PDFs.** On Render's free plan a PDF takes ~30–40 s and the site sleeps after ~15 minutes idle; a paid instance fixes both.
- **Land units** (bigha differs by state) are converted only for display, never for eligibility.
- **Four schemes** only, with simplified rules (e.g. PM-KISAN's full exclusion list is longer — the app says so).

## Research angle

Does reading every field back aloud catch errors before they reach the office? `/metrics` records — anonymously — how many fields people **confirmed** versus **corrected** during read-back (the correction rate is the error rate _before_ read-back), how many follow-up questions were needed, and the median time from first utterance to PDF.

## Tests

**412 automated tests:** 212 server, 136 frontend, 64 end-to-end.

- **Unit & API:** normalizers, eligibility engine (age 39/40/79/80, exclusions, the “Sunita” demo persona), extraction fallbacks, read-back rules, PDF templates and document photos (real image bytes only, size and count limits), audio transcription, complaint letters, rate limits behind a proxy, metrics privacy.
- **Accessibility:** Lighthouse accessibility score 100 on `/` and `/app`.
- **End-to-end (Playwright, 390×844):** language picker and every component in all 14 languages (no overflow, ≥ 44 px targets, zero console errors), Urdu RTL, landing page at 360, 390 and 1440 px with every link checked, the full Sunita flow in Hindi and Hinglish to a downloaded PDF with a document photo, read-back corrections, Shikayat, metrics, choosing a microphone and the backup voice engine, and the laptop phone frame with no scrolling inside it.

## Project map

| Folder        | What's there                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------- |
| `frontend/`   | React app and landing page; `src/i18n/locales/` holds all 14 languages                       |
| `server/`     | Express API, eligibility engine, prompts, PDF templates; `data/schemes.json` holds the rules |
| `tests/e2e/`  | Playwright end-to-end tests                                                                  |
| `docs/pitch/` | Pitch deck (PDF and slide sources)                                                           |
| `video/`      | How the demo video was made: HyperFrames scenes and scripts that record the real app         |
| `render.yaml` | Render deployment settings                                                                   |

---

### Credits

- Map of India (landing page background): official boundary as per the Survey of India, from [DataMeet’s india-composite.geojson](https://github.com/datameet/maps/blob/master/Country/india-composite.geojson) (CC-0), simplified for display; tiny islands such as Lakshadweep are shown as dots.
- Fonts: Mukta and Noto (SIL Open Font License), self-hosted via Fontsource.
- Demo video: made with [HyperFrames](https://github.com/heygen-com/hyperframes) from recordings of the real app; narration and the voices of Sunita and Murugan are AI voices (Microsoft neural voices via edge-tts).

Built for **Scaler × Wispr Flow — “India Runs on Voice”** (theme: public infrastructure and civic services).


