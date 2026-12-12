#!/usr/bin/env python3
"""Render casey.json voice sections to loudness-normalised mono 48 kbps MP3 with Kokoro (mlx-audio, Apple silicon).

Setup, outside the repo: uv venv --python 3.12 && uv pip install mlx-audio "misaki[en]" lameenc
Usage: KOKORO_VOICE=af_heart python scripts/content/generate-voice-kokoro.py [--slug=<slug>[,<slug>]] [--status=live,authored] [--force]
"""
import json
import os
import sys
from pathlib import Path

import lameenc
import numpy as np
from mlx_audio.tts.utils import load_model

ROOT = Path(__file__).resolve().parents[2]
AUDIO_DIR = ROOT / "src/assets/casey/voice"
CHAPTERS = ("hook", "concept", "demo", "takeaway")
SPEED = {"junior": 1.08, "mid": 1.0, "staff": 0.92}


TARGET_DB = -20.0
CEILING = 10 ** (-1 / 20)


def loud(x: np.ndarray, rate: int) -> np.ndarray:
    """Normalise to TARGET_DB RMS, then a 5 ms lookahead limiter holds peaks under -1 dBFS."""
    x = x.astype(np.float64)
    x *= 10 ** (TARGET_DB / 20) / max(np.sqrt(np.mean(x**2)), 1e-9)
    w = max(int(rate * 0.005), 1)
    need = np.minimum(1.0, CEILING / np.maximum(np.abs(x), 1e-9))
    held = np.lib.stride_tricks.sliding_window_view(np.pad(need, w, mode="edge"), 2 * w + 1).min(axis=1)
    smooth = np.convolve(held, np.ones(w) / w, mode="same")
    return np.clip(x * np.minimum(smooth, held), -CEILING, CEILING)


def mp3(samples: np.ndarray, rate: int) -> bytes:
    enc = lameenc.Encoder()
    enc.set_bit_rate(48)
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(2)
    pcm = (np.clip(samples, -1, 1) * 32767).astype(np.int16).tobytes()
    return enc.encode(pcm) + enc.flush()


def main() -> None:
    args = dict(a.lstrip("-").split("=", 1) if "=" in a else (a.lstrip("-"), "1") for a in sys.argv[1:])
    statuses = set(args.get("status", "live").split(","))
    voice = os.environ.get("KOKORO_VOICE", "af_heart")
    manifest = json.loads((ROOT / "src/_data/manifest.json").read_text(encoding="utf-8"))
    slugs = [c["slug"] for c in manifest["cases"] if c["status"] in statuses]
    if "slug" in args:
        wanted = args["slug"].split(",")
        slugs = [s for s in slugs if s in wanted]
        if not slugs:
            sys.exit(f"error: {args['slug']} has none of the statuses {sorted(statuses)}")

    model = load_model("mlx-community/Kokoro-82M-bf16")
    made = skipped = 0
    for slug in slugs:
        casey_path = ROOT / "src/cases" / slug / "casey.json"
        if not casey_path.is_file():
            continue
        sections = json.loads(casey_path.read_text(encoding="utf-8")).get("voice", {}).get("sections", [])
        out_dir = AUDIO_DIR / slug
        out_dir.mkdir(parents=True, exist_ok=True)
        for section in sections:
            if section.get("chapter") not in CHAPTERS:
                continue
            for tone, speed in SPEED.items():
                text = (section.get(tone) or "").strip()
                out = out_dir / f"{section['chapter']}-{tone}.mp3"
                if not text or (out.exists() and "force" not in args):
                    skipped += bool(text)
                    continue
                parts = [np.array(r.audio) for r in model.generate(text=text, voice=voice, speed=speed, lang_code=voice[0])]
                out.write_bytes(mp3(loud(np.concatenate(parts), model.sample_rate), model.sample_rate))
                made += 1
        print(f"{slug}: done")
    print(f"\n{made} generated, {skipped} skipped, voice {voice}, {len(slugs)} case(s)")


if __name__ == "__main__":
    main()
