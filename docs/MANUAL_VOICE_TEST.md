# Manual voice test checklist

Speech recognition and speech synthesis can't run in headless tests, so check these by hand.
Tick each box; note the phone model, Android version and Chrome version.

## Setup

- **Laptop:** `docker compose up --build`, open **http://localhost:8080/app** in Chrome. The microphone works on `localhost`.
- **Android phone (Chrome):** the mic needs HTTPS or `localhost`. The easiest way is USB port-forwarding:
  1. Turn on USB debugging on the phone and connect it with a cable.
  2. Laptop Chrome → `chrome://inspect/#devices` → **Port forwarding** → add `8080` → `localhost:8080`.
  3. On the phone, open **http://localhost:8080/app**.
  (Alternatives: the deployed HTTPS link, or a tunnel such as `cloudflared tunnel --url http://localhost:8080`.)

## A. Language step

- [ ] A1. Tap **தமிழ்** → the phone says "தமிழ்" (if it has a Tamil voice) and the UI switches to Tamil.
- [ ] A2. Tap the mic in the language screen and say **"Bangla"** → Bengali is selected.
- [ ] A3. Say something that isn't a language ("hello") → "Didn't catch that…" note; tap the mic again (now listens in Hindi) and say **"मराठी"** → Marathi.
- [ ] A4. Pick **اردو** → the whole layout mirrors right-to-left.

## B. Speak step (Hindi)

- [ ] B1. On entry the app speaks "नमस्ते! अपने बारे में बोलिए…". **दोबारा सुनें** repeats it.
- [ ] B2. Tap the mic: the halo pulses and the label reads "बोलिए — मैं सुन रही हूँ". If the app was still talking, it stops at once.
- [ ] B3. Say the demo line: *"मैं सुनीता हूँ, विधवा हूँ, उम्र पैंतालीस साल, दो बच्चे हैं, दो बीघा ज़मीन है, बीपीएल कार्ड है, गैस कनेक्शन नहीं है"*. Words appear live while you speak.
- [ ] B4. Stop talking: after about 2.5 s it stops by itself and moves on (spinner → question).
- [ ] B5. Tap the mic and say nothing for 6 s → "आवाज़ साफ़ नहीं आई…" + "फ़ोन को मुँह के पास रखें". Do it twice → it switches to keyboard with a note.
- [ ] B6. Block the mic (site settings → Microphone → Block) and tap the mic → localized explanation + keyboard. Unblock afterwards.
- [ ] B7. Turn on aeroplane mode, then tap the mic → friendly message, no endless "listening".
- [ ] B8. Keyboard mode: dictate into the text box with **Wispr Flow / Gboard voice typing** → text appears normally and Send works.

## C. Follow-up questions

- [ ] C1. Each question is spoken aloud, one at a time ("सवाल 1 / 4").
- [ ] C2. Answer by voice with **"नहीं"**, **"ji haan"**, **"हाँ जी"** → accepted without tapping.
- [ ] C3. Say **"पता नहीं"** → treated as "don't know" (not "no"). Or tap "पता नहीं · छोड़ें".
- [ ] C4. House type: say **"मिट्टी का घर"** → recognised as kaccha.

## D. Results

- [ ] D1. Spoken: "आप 4 योजनाओं के लिए योग्य हैं।" The green banner shows 4.
- [ ] D2. The disclaimer "अंतिम फ़ैसला सरकारी दफ़्तर करेगा" is visible.

## E. Read-back

- [ ] E1. Each field is read aloud ("आपका नाम सुनीता है। सही है?"). Say **"हाँ"** → it moves to the next field.
- [ ] E2. Say **"नहीं"** → "फिर से बोलिए"; say a new name → it reads back "मैंने सुना '…', सही है?" in the highlighted card.
- [ ] E3. Say "नहीं" two more times → a text box appears for that field only.
- [ ] E4. Missing fields (state, district, village) are asked by voice. Say **"उत्तर प्रदेश"**, then confirm.

## F. Done + PDF

- [ ] F1. "आपका फ़ॉर्म तैयार है!" and the documents list are read aloud.
- [ ] F2. **फ़ॉर्म डाउनलोड करें (PDF)** downloads `HaqSaathi_nsap_widow_<date>.pdf`. Open it: Hindi renders correctly, it is titled "आवेदन की जानकारी — हक़ साथी द्वारा भरी गई", and it says it is not an official form.
- [ ] F3. **अगली योजना** starts the next scheme without re-asking fields already confirmed.

## G. Other languages (repeat B–F briefly)

- [ ] G1. **Hinglish:** speak in Roman Hindi; prompts are in Hinglish.
- [ ] G2. **Tamil** (needs the Gemini key; demo mode only understands Hindi/Hinglish/English): *"என் பெயர் லட்சுமி, நான் விதவை, ஐம்பது வயது, கிராமத்தில் குடிசை வீட்டில் வசிக்கிறேன்"*.
- [ ] G3. A language the phone has **no TTS voice** for (often Odia or Assamese) → the note "voice not available…" appears and nothing crashes.

Record anything odd (misheard words, wrong voice, layout issues) with a screenshot.
