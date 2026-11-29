"""AI voices for the demo video (Microsoft neural voices via edge-tts).

Narrator: en-IN Neerja (expressive). Sunita: hi-IN Swara.
Writes video/intro/assets/voice/<id>.mp3 and prints each clip's length.
"""
import asyncio
import json
import pathlib
import subprocess

import edge_tts

OUT = pathlib.Path(__file__).parent / "intro" / "assets" / "voice"
OUT.mkdir(parents=True, exist_ok=True)

NARRATOR = "en-IN-NeerjaExpressiveNeural"
SUNITA = "hi-IN-SwaraNeural"

LINES = {
    # --- narration ---
    "n01_intro": (NARRATOR, "Across India, crores of families qualify for government help, but never receive it. Meet Haq Saathi."),
    "n02_landing": (NARRATOR, "Haq Saathi is a voice-first helper. You just speak, in your own language. It works on any Android phone, with no app to install and no login."),
    "n03_landing2": (NARRATOR, "Fourteen Indian languages. Four major welfare schemes, every rule linked to its official source. And a form that is read back to you before anything is final."),
    "n04_app": (NARRATOR, "Let's meet Sunita, a widow from a village in Bihar. She picks Hindi. Laptop mic, phone or earbuds: Haq Saathi listens through any microphone."),
    "n05_speak": (NARRATOR, "She taps the mic, and simply tells her story."),
    "n06_caught": (NARRATOR, "Every word caught, and understood: her name, age, family, land and BPL card."),
    "n07_followup": (NARRATOR, "It only asks what's missing, one simple question at a time."),
    "n08_results": (NARRATOR, "Sunita qualifies for four schemes: PM-KISAN, widow pension, Ujjwala gas, and a pucca house under PM Awas."),
    "n09_readback": (NARRATOR, "Before anything is final, every detail is read back, and Sunita confirms it with her voice."),
    "n10_done": (NARRATOR, "Her form is ready, with the list of documents to carry. One tap, and the PDF is downloaded."),
    "n11_complaint": (NARRATOR, "And when something goes wrong, there's Shikayat. Sunita's pension has stopped. She just says so."),
    "n12_letter": (NARRATOR, "Haq Saathi writes a formal complaint letter, in Hindi and in English, ready to submit."),
    "n13_outro": (NARRATOR, "Haq Saathi. Bolo, apna haq paao. Speak, and claim what is yours. Thank you."),
    # --- Sunita (spoken into the app's microphone) ---
    "s01_story": (SUNITA, "मेरा नाम सुनीता है। मैं विधवा हूँ, मेरी उम्र पैंतालीस साल है। मेरे दो बच्चे हैं, दो बीघा ज़मीन है, और बीपीएल कार्ड भी है। गैस कनेक्शन नहीं है।"),
    "s02_no": (SUNITA, "नहीं।"),
    "s03_yes": (SUNITA, "हाँ, सही है।"),
    "s04_state": (SUNITA, "बिहार।"),
    "s05_district": (SUNITA, "गया।"),
    "s06_village": (SUNITA, "रामपुर।"),
    "s07_complaint": (SUNITA, "मेरा नाम सुनीता है। तीन महीने से मेरी विधवा पेंशन नहीं आई है। ब्लॉक ऑफिस वाले कहते हैं कि पैसे दो, तभी काम होगा।"),
}


def duration(path: pathlib.Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    return float(json.loads(out)["format"]["duration"])


async def main() -> None:
    lengths = {}
    for key, (voice, text) in LINES.items():
        path = OUT / f"{key}.mp3"
        rate = "-8%" if voice == SUNITA else "+0%"
        for attempt in range(4):  # the service sometimes drops a connection
            try:
                await edge_tts.Communicate(text, voice, rate=rate).save(str(path))
                break
            except Exception:
                if attempt == 3:
                    raise
                await asyncio.sleep(2)
        lengths[key] = round(duration(path), 2)
        print(f"{key:16s} {lengths[key]:5.2f}s")
    (OUT / "lengths.json").write_text(json.dumps(lengths, indent=2))
    print("total narration:", round(sum(v for k, v in lengths.items() if k.startswith("n")), 1), "s")


asyncio.run(main())
