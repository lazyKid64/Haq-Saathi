"""Extra voices for the Tamil scene + a shorter landing line (edge-tts neural voices).

Adds to video/intro/assets/voice/ and updates lengths.json.
"""
import asyncio
import json
import pathlib
import subprocess

import edge_tts

OUT = pathlib.Path(__file__).parent / "intro" / "assets" / "voice"
NARRATOR = "en-IN-NeerjaExpressiveNeural"
MURUGAN = "ta-IN-ValluvarNeural"

LINES = {
    # shorter second landing line, to make room for the Tamil scene
    "n03_landing2": (NARRATOR, "Fourteen Indian languages. Four welfare schemes, every rule linked to its official source.", "+0%"),
    "n14_tamil": (NARRATOR, "Not just Hindi. Here is Murugan, a farmer, in Tamil.", "+0%"),
    "n11_complaint": (NARRATOR, "When something goes wrong, there's Shikayat.", "+0%"),
    # Murugan, spoken into the app's microphone
    "t01_story": (MURUGAN, "என் பெயர் முருகன். நான் ஒரு விவசாயி, வயது ஐம்பது. எனக்கு இரண்டு ஏக்கர் நிலம் இருக்கிறது.", "-5%"),
}


def duration(path: pathlib.Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    return float(json.loads(out)["format"]["duration"])


async def main() -> None:
    lengths_file = OUT / "lengths.json"
    lengths = json.loads(lengths_file.read_text())
    for key, (voice, text, rate) in LINES.items():
        path = OUT / f"{key}.mp3"
        for attempt in range(4):
            try:
                await edge_tts.Communicate(text, voice, rate=rate).save(str(path))
                break
            except Exception:
                if attempt == 3:
                    raise
                await asyncio.sleep(2)
        lengths[key] = round(duration(path), 2)
        print(f"{key:16s} {lengths[key]:5.2f}s")
    lengths_file.write_text(json.dumps(lengths, indent=2))


asyncio.run(main())
