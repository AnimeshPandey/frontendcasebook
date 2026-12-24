#!/usr/bin/env python3
"""Casey raster utilities: WebP hub hero, OG share card, companion pose derivatives."""
from __future__ import annotations

import json
import math
import re
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CASEY = ROOT / "src/assets/casey"
HUB = CASEY / "hub"
BRAND = ROOT.parent / "brand" / "themes"
LOTTIE = CASEY / "lottie"

TIERS = ("junior", "mid", "staff")
COMPANION_POSES = {
    "curious": "think",
    "nod": "perk",
    "focus": "point",
}


def ensure_rgba(img: Image.Image) -> Image.Image:
    if img.mode != "RGBA":
        return img.convert("RGBA")
    return img


def derive_pose(tier: str, pose: str, source_pose: str, *, force: bool = False) -> None:
    src = CASEY / tier / f"{source_pose}.png"
    dest = CASEY / tier / f"{pose}.png"
    if dest.is_file() and not force:
        print(f"  SKIP derive (exists): {dest.relative_to(ROOT)}")
        return
    if not src.is_file():
        print(f"SKIP derive {tier}/{pose}: missing {source_pose}")
        return
    img = ensure_rgba(Image.open(src))
    w, h = img.size

    if pose == "curious":
        rotated = img.rotate(-8, resample=Image.Resampling.BICUBIC, expand=True)
        canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        rw, rh = rotated.size
        canvas.paste(rotated, ((w - rw) // 2, (h - rh) // 2 - 4), rotated)
        out = canvas
    elif pose == "nod":
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        shifted = img.resize((w, int(h * 0.96)), resample=Image.Resampling.LANCZOS)
        out.paste(shifted, (0, 10), shifted)
    elif pose == "focus":
        crop = img.crop((int(w * 0.08), int(h * 0.05), int(w * 0.92), int(h * 0.95)))
        out = crop.resize((w, h), resample=Image.Resampling.LANCZOS)
    else:
        out = img

    out.save(dest, optimize=True)
    print(f"  {dest.relative_to(ROOT)}")


def write_webp_hero() -> None:
    HUB.mkdir(parents=True, exist_ok=True)
    src = CASEY / "junior" / "present.png"
    if not src.is_file():
        src = CASEY / "junior" / "wave.png"
    if not src.is_file():
        print("SKIP webp: no present/wave PNG")
        return
    img = Image.open(src).convert("RGBA")
    for name, width in (("casey-companion-hero.webp", 400), ("casey-companion-hero@2x.webp", 800)):
        scaled = img.copy()
        scaled.thumbnail((width, width * 2), Image.Resampling.LANCZOS)
        out = HUB / name
        scaled.save(out, "WEBP", quality=85, method=6)
        print(f"  {out.relative_to(ROOT)}")


def write_tier_thumbs() -> None:
    """96 px idle heads for the reading-level picker in the Casey menu."""
    out_dir = CASEY / "thumbs"
    out_dir.mkdir(parents=True, exist_ok=True)
    for tier in TIERS:
        img = Image.open(CASEY / tier / "idle.png").convert("RGBA")
        img.thumbnail((96, 96), Image.Resampling.LANCZOS)
        out = out_dir / f"{tier}.webp"
        img.save(out, "WEBP", quality=88, method=6)
        print(f"  {out.relative_to(ROOT)}")


def write_pose_webps() -> None:
    """256 px WebP for every tier pose: the largest slot is 128 CSS px."""
    for tier in TIERS:
        alphas = {}
        for src in sorted((CASEY / tier).glob("*.png")):
            img = Image.open(src).convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
            out = src.with_suffix(".webp")
            img.save(out, "WEBP", quality=82, method=6, alpha_quality=100)
            alphas[src.stem] = Image.open(out).getchannel("A").tobytes()
        if alphas.get("talk") != alphas.get("idle"):
            raise SystemExit(f"{tier}: talk.webp outline differs from idle.webp")
        print(f"  {tier}: {len(alphas)} poses")


def write_og_share() -> None:
    BRAND.mkdir(parents=True, exist_ok=True)
    w, h = 1200, 630
    bg = Image.new("RGB", (w, h), "#0c1210")
    draw = ImageDraw.Draw(bg)
    for y in range(h):
        t = y / h
        r = int(12 + t * 8)
        g = int(18 + t * 28)
        b = int(16 + t * 20)
        draw.line([(0, y), (w, y)], fill=(r, g, b))

    mascot_src = CASEY / "junior" / "present.png"
    if not mascot_src.is_file():
        mascot_src = CASEY / "junior" / "idle.png"
    if mascot_src.is_file():
        mascot = ensure_rgba(Image.open(mascot_src))
        target_h = 420
        ratio = target_h / mascot.height
        mascot = mascot.resize((int(mascot.width * ratio), target_h), Image.Resampling.LANCZOS)
        bg_rgba = bg.convert("RGBA")
        bg_rgba.paste(mascot, (72, (h - target_h) // 2), mascot)
        bg = bg_rgba.convert("RGB")

    draw = ImageDraw.Draw(bg)
    try:
        title_font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 52)
        sub_font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 28)
    except OSError:
        title_font = ImageFont.load_default()
        sub_font = title_font

    draw.text((520, 200), "The Frontend Casebook", fill="#FAFAF8", font=title_font)
    draw.text(
        (520, 280),
        "Scrollable case studies · Junior to Staff · Casey guides you",
        fill="#9BB5A8",
        font=sub_font,
    )
    draw.rectangle([(520, 360), (900, 364)], fill="#5E8F72")

    out = BRAND / "casey-share-premium.png"
    bg.save(out, "PNG", optimize=True)
    print(f"  {out.relative_to(ROOT.parent)}")

    # Default OG fallback used by head-seo
    fallback = BRAND / "share-high-contrast.png"
    if not fallback.is_file():
        shutil.copy(out, fallback)
        print(f"  {fallback.relative_to(ROOT.parent)} (copied from casey-share)")


def lottie_idle_json(tier: str, duration_sec: float, bounce_px: float) -> dict:
    """Minimal Lottie 5.7 — vertical breathe on image layer."""
    fr = 30
    frames = int(duration_sec * fr)
    return {
        "v": "5.7.4",
        "fr": fr,
        "ip": 0,
        "op": frames,
        "w": 512,
        "h": 512,
        "nm": f"casey-idle-{tier}",
        "ddd": 0,
        "assets": [
            {
                "id": "image_0",
                "w": 512,
                "h": 512,
                "u": "images/",
                "p": "idle.png",
                "e": 0,
            }
        ],
        "layers": [
            {
                "ddd": 0,
                "ind": 1,
                "ty": 2,
                "nm": "Casey",
                "refId": "image_0",
                "sr": 1,
                "ks": {
                    "o": {"a": 0, "k": 100},
                    "r": {"a": 0, "k": 0},
                    "p": {
                        "a": 1,
                        "k": [
                            {
                                "i": {"x": 0.42, "y": 1},
                                "o": {"x": 0.58, "y": 0},
                                "t": 0,
                                "s": [256, 256 + bounce_px, 0],
                            },
                            {
                                "i": {"x": 0.42, "y": 1},
                                "o": {"x": 0.58, "y": 0},
                                "t": frames // 2,
                                "s": [256, 256 - bounce_px, 0],
                            },
                            {
                                "t": frames,
                                "s": [256, 256 + bounce_px, 0],
                            },
                        ],
                    },
                    "a": {"a": 0, "k": [256, 256, 0]},
                    "s": {"a": 0, "k": [100, 100, 100]},
                },
                "ao": 0,
                "ip": 0,
                "op": frames,
                "st": 0,
                "bm": 0,
            }
        ],
    }


def write_lottie_idle() -> None:
    tier_motion = {
        "junior": (3.5, 6),
        "mid": (4.0, 4),
        "staff": (5.0, 2),
    }
    for tier in TIERS:
        idle_src = CASEY / tier / "idle.png"
        if not idle_src.is_file():
            print(f"SKIP lottie {tier}: no idle.png")
            continue
        tier_dir = LOTTIE / tier
        img_dir = tier_dir / "images"
        img_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy(idle_src, img_dir / "idle.png")
        dur, bounce = tier_motion[tier]
        data = lottie_idle_json(tier, dur, bounce)
        out = tier_dir / "idle.json"
        out.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
        print(f"  {out.relative_to(ROOT)}")


TRACK_LABEL_OVERRIDES = {"css": "CSS", "ux": "UX", "ai": "AI", "dom": "DOM", "cwv": "CWV", "javascript": "JavaScript"}
OG = {"bg": "#FAF8F4", "ink": "#1C1714", "ink2": "#5C4F47", "accent": "#994828", "sage": "#D3E8DF"}


def _font(path: str, size: int, index: int = 0) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(path, size, index=index)
    except OSError:
        return ImageFont.load_default(size)


def _wrap(draw: ImageDraw.ImageDraw, text: str, font, width: int) -> list[str]:
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=font) <= width or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    return lines + [line]


def write_case_og_images(slugs: list[str] | None = None) -> None:
    """1200x630 share cards at public/brand/cases/{slug}-og.png, in the site's light theme."""
    manifest = json.loads((ROOT / "src/_data/manifest.json").read_text(encoding="utf-8"))
    cases = [c for c in manifest["cases"] if c["status"] in ("live", "authored")]
    if slugs:
        cases = [c for c in cases if c["slug"] in slugs]
    items = []
    for case in cases:
        track = " ".join(TRACK_LABEL_OVERRIDES.get(p, p.capitalize()) for p in case["track"].split("-"))
        meta = f"{track} · Advanced case" if case.get("tier") == "pro" else f"{track} case"
        items.append((case["title"], meta, ROOT / "public/brand/cases" / f"{case['slug']}-og.png"))
    _og_cards(items, "present")


def write_post_og_images() -> None:
    """Share and Substack cover cards for Writing posts at public/brand/writing/{slug}-og.png."""
    items = []
    for md in sorted((ROOT / "src/writing").glob("*/index.md")):
        m = re.search(r"^title:\s*['\"]?(.+?)['\"]?\s*$", md.read_text(encoding="utf-8"), re.M)
        if m:
            items.append((m.group(1), "Write-up", ROOT / "public/brand/writing" / f"{md.parent.name}-og.png"))
    _og_cards(items, "read")


def write_page_og_images() -> None:
    """Cards at public/brand/pages/{path}-og.png for pages without their own, read from a built _site."""
    site = ROOT / "_site"
    items = []
    for html in sorted(site.rglob("index.html")):
        rel = html.parent.relative_to(site).as_posix()
        if rel == ".":
            continue
        if rel.count("/") > 1 or ("/" in rel and rel.split("/")[0] in ("companies", "library", "challenges", "account")):
            continue
        text = html.read_text(encoding="utf-8")
        og = re.search(r'<meta property="og:image" content="([^"]*)"', text)
        if 'content="noindex' in text or not og or not ("casey-share-premium" in og.group(1) or "/brand/pages/" in og.group(1)):
            continue
        title = re.search(r'<meta property="og:image:alt" content="([^"]*)"', text).group(1)
        title = re.sub(r", Casey guide, The Frontend Casebook$", "", title).replace("&amp;", "&").replace("&#39;", "'").replace("&quot;", '"').strip() or "The Frontend Casebook"
        top = rel.split("/")[0]
        chapter = re.match(r"book/(\d+)-", rel)
        if chapter:
            title = re.sub(r"^\d+\s*·\s*", "", title)
        meta = f"Frontend Design Mastery · Chapter {chapter.group(1)}" if chapter else {"book": "From Frontend Design Mastery", "tools": "Free tool · runs in your browser", "quiz": "Practice"}.get(top, "")
        if rel == "tools/predict":
            meta = "Practice · JavaScript"
        key = rel.replace("/", "-")
        items.append((title, meta, ROOT / "public/brand/pages" / f"{key}-og.png"))
    _og_cards(items, "present")


def _og_cards(items: list, pose: str) -> None:
    serif = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
    sans = "/System/Library/Fonts/Avenir Next.ttc"
    kicker_font = _font(sans, 26, index=2)
    meta_font = _font(sans, 26, index=5)
    mascot = ensure_rgba(Image.open(CASEY / "junior" / f"{pose}.png"))
    mascot = mascot.resize((440, 440), Image.Resampling.LANCZOS)

    for title, meta, out in items:
        out.parent.mkdir(parents=True, exist_ok=True)
        w, h, left, text_w = 1200, 630, 80, 580
        img = Image.new("RGB", (w, h), OG["bg"])
        draw = ImageDraw.Draw(img)
        draw.ellipse([(700, 95), (1160, 555)], fill=OG["sage"])
        img.paste(mascot, (710, 150), mascot)

        size = 68
        while True:
            title_font = _font(serif, size)
            lines = _wrap(draw, title, title_font, text_w)
            if len(lines) <= 3 or size <= 44:
                break
            size -= 4
        line_h = int(size * 1.18)
        block_h = 26 + 34 + line_h * len(lines) + 24 + 26
        y = (h - block_h) // 2 - 10

        draw.rectangle([(left, y - 26), (left + 56, y - 20)], fill=OG["accent"])
        draw.text((left, y), "The Frontend Casebook", fill=OG["accent"], font=kicker_font)
        y += 26 + 34
        for line in lines:
            draw.text((left, y), line, fill=OG["ink"], font=title_font)
            y += line_h
        draw.text((left, y + 24), meta, fill=OG["ink2"], font=meta_font)
        draw.text((left, h - 70), "frontendcasebook.com", fill=OG["ink2"], font=meta_font)

        img.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(out, "PNG", optimize=True)
        print(f"  {out.relative_to(ROOT)}")


def main() -> None:
    import sys

    cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
    if cmd in ("all", "poses"):
        force = "--force" in sys.argv
        print("Companion poses (curious, nod, focus)…")
        for tier in TIERS:
            for pose, src in COMPANION_POSES.items():
                derive_pose(tier, pose, src, force=force)
    if cmd in ("all", "webp"):
        print("Hub WebP hero…")
        write_webp_hero()
    if cmd in ("all", "pose-webp"):
        print("Pose WebPs…")
        write_pose_webps()
    if cmd in ("all", "thumbs"):
        print("Tier thumbs…")
        write_tier_thumbs()
    if cmd in ("all", "og"):
        print("OG share image…")
        write_og_share()
    if cmd in ("all", "lottie"):
        print("Lottie idle loops…")
        write_lottie_idle()
    if cmd in ("all", "og-posts"):
        print("Writing post OG images…")
        write_post_og_images()
    if cmd == "og-pages":
        print("Page OG images (needs a built _site)…")
        write_page_og_images()
    if cmd in ("all", "og-cases"):
        print("Per-case OG images…")
        write_case_og_images([a for a in sys.argv[2:] if not a.startswith("--")] or None)


if __name__ == "__main__":
    main()
