#!/usr/bin/env python3
"""
Remove baked white/checkerboard backgrounds from Casey PNGs.
Ensures true RGBA transparency for web. Run after install or on src/assets/casey/**/*.png.
"""
from __future__ import annotations

import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
CASEY = ROOT / "src/assets/casey"

# Known AI export background colours (checkerboard + white)
BG_SWATCHES = [
    (255, 255, 255),
    (254, 254, 254),
    (253, 253, 253),
    (252, 252, 252),
    (251, 251, 251),
    (250, 250, 250),
    (247, 247, 247),
    (246, 246, 246),
    (245, 245, 245),
    (240, 240, 240),
    (235, 235, 235),
    (234, 234, 234),
    (232, 232, 232),
    (204, 204, 204),
    (192, 192, 192),
]

# Casey character fills — never flood to transparent (see style-anchor/PALETTE.md)
CHARACTER_SWATCHES = [
    (250, 250, 248),  # fur #FAFAF8
    (237, 232, 223),  # fur shadow #EDE8DF
    (242, 196, 196),  # blush / inner ear #F2C4C4
    (240, 160, 160),  # nose #F0A0A0
    (91, 175, 240),   # eye iris #5BADF0
    (26, 111, 196),   # limbus #1A6FC4
    (26, 26, 46),     # pupil #1A1A2E
    (124, 168, 151),  # collar #7CA897
    (80, 115, 160),   # mid hoodie #5073A0
    (139, 175, 159),  # junior hoodie #8BAF9F
    (212, 197, 176),  # sweater #D4C5B0
    (232, 213, 176),  # tag #E8D5B0
    (94, 143, 114),   # tag text #5E8F72
    (90, 90, 110),    # headphones #5A5A6E
    (139, 115, 85),   # glasses #8B7355
    (200, 191, 181),  # whisker #C8BFB5
    (45, 42, 62),     # outline #2D2A3E
]


def color_close(r: int, g: int, b: int, ref: tuple[int, int, int], tol: int) -> bool:
    return abs(r - ref[0]) <= tol and abs(g - ref[1]) <= tol and abs(b - ref[2]) <= tol


def is_character_pixel(r: int, g: int, b: int, tol: int = 22) -> bool:
    """Protect fur, garments, and face fills from matte removal."""
    # Pure achromatic light greys are checker/studio matte, not fur
    if abs(r - g) <= 2 and abs(g - b) <= 2 and abs(r - b) <= 2 and r >= 220:
        return False
    for ref in CHARACTER_SWATCHES:
        if color_close(r, g, b, ref, tol):
            return True
    # Warm off-white fur (AI export may drift slightly from #FAFAF8)
    if r >= 244 and g >= 244 and b >= 238 and abs(r - g) <= 6 and abs(g - b) <= 10:
        return True
    return False


def is_background_pixel(r: int, g: int, b: int, refs: list[tuple[int, int, int]], tol: int) -> bool:
    if is_character_pixel(r, g, b, tol):
        return False
    for ref in refs:
        if color_close(r, g, b, ref, tol):
            return True
    # Checkerboard neutrals — include pure white cells (not warm fur)
    if abs(r - g) <= 10 and abs(g - b) <= 10 and 190 <= r <= 255:
        return True
    return False


def flood_background_to_alpha(im: Image.Image, tol: int = 20) -> Image.Image:
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()
    refs = list(BG_SWATCHES)
    for corner in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        c = px[corner][:3]
        if is_background_pixel(c[0], c[1], c[2], refs, tol) and c not in refs:
            refs.append(c)

    q: deque[tuple[int, int]] = deque()
    seen: set[tuple[int, int]] = set()

    def seed(x: int, y: int) -> None:
        if 0 <= x < w and 0 <= y < h:
            q.append((x, y))

    # Seeds: corners + thin outer rim only (avoids eating interior via full-edge flood)
    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while q:
        x, y = q.popleft()
        if (x, y) in seen:
            continue
        seen.add((x, y))
        r, g, b, a = px[x, y]
        if not is_background_pixel(r, g, b, refs, tol):
            continue
        px[x, y] = (r, g, b, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                q.append((nx, ny))

    return im


def is_studio_white(r: int, g: int, b: int, a: int) -> bool:
    """Neutral near-white studio stage (not blush, eyes, or hoodie)."""
    if a < 200:
        return False
    if r < 248 or g < 248 or b < 248:
        return False
    if abs(r - g) > 6 or abs(g - b) > 10:
        return False
    # Blush / warm garment pixels
    if g < r - 4 or b < r - 12:
        return False
    if is_character_pixel(r, g, b, tol=14):
        # Allow removal only for achromatic studio greys, not tinted fur fills
        if abs(r - g) <= 3 and abs(g - b) <= 6:
            return True
        return False
    return True


def row_studio_white_ratio(im: Image.Image, y: int) -> float:
    w = im.width
    px = im.load()
    white = 0
    opaque = 0
    for x in range(w):
        r, g, b, a = px[x, y]
        if a < 200:
            continue
        opaque += 1
        if is_studio_white(r, g, b, a):
            white += 1
    return white / opaque if opaque else 0.0


def remove_studio_floor(im: Image.Image) -> Image.Image:
    """Clear baked white studio floor in bottom band only — never touches fur/garments."""
    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    y0 = int(h * 0.75)
    for y in range(y0, h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 200:
                continue
            if is_character_pixel(r, g, b, tol=22):
                continue
            if r >= 248 and g >= 248 and b >= 248:
                px[x, y] = (r, g, b, 0)
    return im


def remove_bottom_stage(im: Image.Image) -> Image.Image:
    """
    Remove wide neutral-white studio stage under the cat.
    AI exports bake the stage as #FAFAF8-like pixels that survive fur guards.
    """
    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    scan_from = int(h * 0.55)
    stage_top = h
    for y in range(h - 1, scan_from - 1, -1):
        if row_studio_white_ratio(im, y) >= 0.34:
            stage_top = y
        elif stage_top < h:
            break
    if stage_top >= h:
        return im
    for y in range(stage_top, h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if is_studio_white(r, g, b, a):
                px[x, y] = (r, g, b, 0)
    return im


def normalize_canvas(im: Image.Image, size: int = 512, fill: float = 0.84) -> Image.Image:
    """Square canvas, consistent scale, feet anchored near bottom (tier/pose swap won't jump)."""
    im = trim_transparent(im, pad=10)
    w, h = im.size
    if w < 1 or h < 1:
        return im
    side = max(w, h)
    scale = (size * fill) / side
    nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - nw) // 2
    y = size - nh - int(size * 0.05)
    canvas.paste(im, (x, y), im)
    return canvas


def should_normalize(path: Path) -> bool:
    parts = path.parts
    if "style-anchor" in parts or "hub" in parts or path.stem == "peek":
        return False
    return any(t in parts for t in ("junior", "mid", "staff")) and path.suffix == ".png"


def trim_transparent(im: Image.Image, pad: int = 8) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(im.width, x1 + pad)
    y1 = min(im.height, y1 + pad)
    return im.crop((x0, y0, x1, y1))


def polish(im: Image.Image) -> Image.Image:
    """Light sharpen after matte removal."""
    return im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=90, threshold=3))


def seal_interior(im: Image.Image, r: int = 3) -> Image.Image:
    # The matte steps key white fur out through outline gaps; refill what the closed outline encloses.
    im = im.convert("RGBA")
    w, h = im.size
    alpha = im.getchannel("A")
    k = 2 * r + 1
    closed = alpha.point(lambda v: 255 if v >= 128 else 0).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))
    pad = Image.new("L", (w + 2, h + 2), 0)
    pad.paste(closed, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    inside = pad.crop((1, 1, w + 1, h + 1)).point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(3))
    holes = ImageChops.multiply(inside, alpha.point(lambda v: 255 if v < 255 else 0))
    fur = CHARACTER_SWATCHES[0] + (255,)
    out = Image.composite(Image.alpha_composite(Image.new("RGBA", im.size, fur), im), im, holes)
    near = ImageChops.multiply(holes.filter(ImageFilter.MaxFilter(5)), inside).load()
    ext = pad.crop((1, 1, w + 1, h + 1)).load()
    px = out.load()
    for y in range(h):
        for x in range(w):
            if near[x, y]:
                cr, cg, cb, _ = px[x, y]
                if max(cr, cg, cb) - min(cr, cg, cb) < 28 and cr + cg + cb >= 480:
                    px[x, y] = fur
            elif ext[x, y] == 128:
                cr, cg, cb, ca = px[x, y]
                # White matte left outside the outline shows as specks on dark themes.
                if ca and cr * 299 + cg * 587 + cb * 114 >= 170000:
                    px[x, y] = (45, 42, 62, ca)
    return out


def restore_keyed_outline(im: Image.Image) -> Image.Image:
    # Some cutout tools key the dark outline with the dark background; its colour survives under alpha 0.
    import numpy as np
    from scipy import ndimage as ndi

    a = np.array(im.convert("RGBA"))
    solid = a[..., 3] > 0
    shape = ndi.binary_fill_holes(ndi.binary_closing(solid, iterations=3))
    added, n = ndi.label(shape & ~solid)
    thick = ndi.maximum(ndi.distance_transform_edt(added > 0), added, index=np.arange(1, n + 1))
    gaps = np.isin(added, 1 + np.flatnonzero(thick <= 10))
    body = solid | gaps
    lum = a[..., :3].astype(int) @ np.array([299, 587, 114]) // 1000
    dark = body & (lum < 90)
    ring = body & (lum > 170) & (ndi.distance_transform_edt(body) <= 4) & ndi.binary_dilation(dark, iterations=4)
    body &= ~ring
    # Where outline and background were both dark the outline is lost; redraw a stroke on bare fur.
    bare = body & (lum > 170) & ~ndi.binary_erosion(body)
    stroke = ~body & (ndi.distance_transform_edt(~bare) <= 5)
    a[..., :3][stroke] = np.median(a[..., :3][dark & ~ndi.binary_erosion(body, iterations=6)], axis=0)
    a[..., 3] = np.where(body | stroke, 255, 0)
    return Image.fromarray(a)


def clean_talk(talk: Image.Image, idle: Image.Image) -> Image.Image:
    # Talk frames are idle with a new mouth; repaint the erased smile's ghost with nearby fur.
    import numpy as np
    from scipy import ndimage as ndi

    t = np.array(talk.convert("RGBA")).astype(int)
    i = np.array(idle.convert("RGBA")).astype(int)
    changed = np.abs(t - i).max(axis=2) > 8
    rgb = t[..., :3]
    mouthy = changed & ((rgb[..., 0] - rgb[..., 1] > 25) | (rgb @ np.array([299, 587, 114]) // 1000 < 110))
    lab, n = ndi.label(mouthy)
    mouth = ndi.binary_fill_holes(lab == 1 + np.argmax(ndi.sum(mouthy, lab, range(1, n + 1))))
    near = ndi.binary_dilation(changed, iterations=8) & ~ndi.binary_dilation(changed, iterations=3)
    fur = np.median(i[..., :3][near & (i[..., :3].min(axis=2) > 230)], axis=0)
    halo = ndi.binary_dilation(changed, iterations=2) & (rgb.min(axis=2) > 235)
    t[..., :3][(changed | halo) & ~ndi.binary_dilation(mouth)] = fur
    return Image.fromarray(t.astype("uint8"))


def install_new(files: list[str]) -> None:
    for f in files:
        tier, pose = Path(f).stem.split("-")[1:3]
        if pose == "talk":
            out = CASEY / tier / "talk.png"
            clean_talk(Image.open(f), Image.open(CASEY / tier / "idle.png")).save(out, "PNG", optimize=True)
            print(f"  installed {out.relative_to(ROOT)}")
            continue
        im = restore_keyed_outline(Image.open(f))
        im.thumbnail((512, 512), Image.Resampling.LANCZOS)
        im = seal_interior(normalize_canvas(remove_studio_floor(im)))
        rgb = polish(im.convert("RGB"))
        out = CASEY / tier / f"{pose}.png"
        Image.merge("RGBA", (*rgb.split(), im.getchannel("A"))).save(out, "PNG", optimize=True)
        print(f"  installed {out.relative_to(ROOT)}")


def process_file(path: Path, tol: int, trim: bool, sharpen: bool, normalize: bool) -> dict:
    before = Image.open(path)
    if path.stem == "peek" and before.mode == "RGBA":
        alpha = before.getchannel("A")
        ext = alpha.getextrema()
        transparent_pct = sum(1 for p in alpha.getdata() if p < 128) / (before.width * before.height) * 100
        if ext[0] == 0 and transparent_pct > 8:
            # Peek poses carry a shared card-edge cut line across tiers; preserve canvas alignment.
            return {
                "path": str(path.relative_to(ROOT)),
                "size": before.size,
                "alpha": ext,
                "transparent_pct": round(transparent_pct, 1),
            }
    im = flood_background_to_alpha(before, tol=tol)
    im = remove_studio_floor(im)
    im = remove_bottom_stage(im)
    im = seal_interior(im)
    if trim:
        im = trim_transparent(im, pad=10)
    if normalize and should_normalize(path):
        # Uniform fill across tiers so circular coach/hub frames don't jump size on tier swap
        fill = 0.84
        im = normalize_canvas(im, fill=fill)
    if sharpen:
        rgb = im.convert("RGB")
        alpha = im.split()[-1]
        rgb = polish(rgb)
        im = Image.merge("RGBA", (*rgb.split(), alpha))
    im.save(path, "PNG", optimize=True)
    alpha = im.split()[-1]
    ext = alpha.getextrema()
    transparent_pct = sum(1 for p in alpha.getdata() if p < 128) / (im.width * im.height) * 100
    return {
        "path": str(path.relative_to(ROOT)),
        "size": im.size,
        "alpha": ext,
        "transparent_pct": round(transparent_pct, 1),
    }


def iter_pngs() -> list[Path]:
    out = []
    for p in CASEY.rglob("*.png"):
        if "lottie" in p.parts and "images" in p.parts:
            continue  # refreshed from tier idle after main pass
        out.append(p)
    return sorted(out)


def seal_existing() -> None:
    paths = [p for t in ("junior", "mid", "staff") for p in sorted((CASEY / t).glob("*.png"))]
    paths += [CASEY / "hub/casey-empty.png", *sorted((CASEY / "style-anchor").rglob("*.png"))]
    for p in paths:
        seal_interior(Image.open(p)).save(p, "PNG", optimize=True)
        print(f"  sealed {p.relative_to(ROOT)}")


def main() -> None:
    if "--install" in sys.argv:
        install_new(sys.argv[sys.argv.index("--install") + 1 :])
    elif "--seal" in sys.argv:
        seal_existing()
    else:
        process_all()
    for tier in ("junior", "mid", "staff"):
        idle = CASEY / tier / "idle.png"
        lottie_img = CASEY / "lottie" / tier / "images" / "idle.png"
        if idle.is_file() and lottie_img.parent.is_dir():
            Image.open(idle).save(lottie_img, "PNG", optimize=True)


def process_all() -> None:
    tol = 20
    do_trim = True
    do_sharpen = True
    if len(sys.argv) > 1 and sys.argv[1] == "--strict":
        tol = 16

    paths = iter_pngs()
    print(f"Processing {len(paths)} PNGs (tol={tol})…")
    bad = []
    for p in paths:
        stats = process_file(p, tol, do_trim, do_sharpen, normalize=True)
        ok = stats["alpha"][0] == 0 and stats["transparent_pct"] > 8
        mark = "OK" if ok else "WARN"
        print(f"  [{mark}] {stats['path']} {stats['size']} α{stats['alpha']} {stats['transparent_pct']}% transparent")
        if not ok:
            bad.append(stats)

    if bad:
        print(f"\n{len(bad)} files may need manual QA or re-generation.")
        sys.exit(1)
    print("\nAll Casey PNGs have true transparency.")


if __name__ == "__main__":
    main()
