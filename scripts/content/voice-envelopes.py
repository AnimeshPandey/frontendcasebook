#!/usr/bin/env python3
"""Write Talking Casey mouth envelopes to src/assets/casey/talk/<slug>.json.

One hex char per 1/20 s of each clip (loudness 0-15, per-clip normalised).
Run after generate-voice-kokoro.py. Needs macOS afconvert and numpy.
Usage: python3 scripts/content/voice-envelopes.py [--slug=<slug>[,<slug>]]
"""
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
VOICE = ROOT / "src/assets/casey/voice"
OUT = ROOT / "src/assets/casey/talk"
FPS = 20


def envelope(mp3: Path) -> str:
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@24000", "-c", "1", str(mp3), tmp.name], check=True)
        with wave.open(tmp.name) as w:
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
            step = w.getframerate() // FPS
    n = len(x) // step
    rms = np.sqrt((x[: n * step].reshape(n, step) ** 2).mean(axis=1))
    peak = np.percentile(rms, 95) or 1.0
    return "".join("%x" % v for v in np.clip(np.round(rms / peak * 15), 0, 15).astype(int))


def main() -> None:
    only = next((a.split("=", 1)[1].split(",") for a in sys.argv[1:] if a.startswith("--slug=")), None)
    OUT.mkdir(parents=True, exist_ok=True)
    for d in sorted(p for p in VOICE.iterdir() if p.is_dir()):
        if only and d.name not in only:
            continue
        data = {m.stem: envelope(m) for m in sorted(d.glob("*.mp3"))}
        (OUT / f"{d.name}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")
        print(d.name, len(data))


if __name__ == "__main__":
    main()
