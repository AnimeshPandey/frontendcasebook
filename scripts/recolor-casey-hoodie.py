#!/usr/bin/env python3
"""Recolour a Casey hoodie by hue band. Mid art: python3 scripts/recolor-casey-hoodie.py src/assets/casey/mid/*.png

Shifts pixels with hue 100-175 deg (sage), saturation >= 0.07 and value >= 0.3 to denim #5073A0;
fur, eyes, medallion, outline and headphones fall outside that band and are untouched.
"""
import numpy as np, sys
from PIL import Image

def recolor(im, hue, sat_mul, val_mul):
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255
    rgb, al = a[..., :3], a[..., 3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    v = mx; d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(d == 0, 0, np.where(mx == r, ((g - b) / np.maximum(d, 1e-6)) % 6, np.where(mx == g, (b - r) / np.maximum(d, 1e-6) + 2, (r - g) / np.maximum(d, 1e-6) + 4))) * 60
    m = (al > 0) & (h >= 100) & (h <= 175) & (s >= 0.07) & (v >= 0.3)
    h2 = np.where(m, hue, h); s2 = np.where(m, np.clip(s * sat_mul, 0, 1), s); v2 = np.where(m, np.clip(v * val_mul, 0, 1), v)
    c = v2 * s2; x = c * (1 - np.abs((h2 / 60) % 2 - 1)); z = v2 - c
    hi = (h2 // 60).astype(int) % 6
    out = np.zeros_like(rgb)
    for i, (p, q, t) in enumerate([(c, x, 0), (x, c, 0), (0, c, x), (0, x, c), (x, 0, c), (c, 0, x)]):
        sel = hi == i
        for ch, val in enumerate((p, q, t)):
            out[..., ch] = np.where(sel, (val if np.ndim(val) else np.full_like(c, val)) + z, out[..., ch])
    out = np.where(m[..., None], out, rgb)
    return Image.fromarray((np.dstack([out, al]) * 255 + 0.5).astype(np.uint8), 'RGBA'), int(m.sum())

if __name__ == '__main__':
    for p in sys.argv[1:]:
        im, n = recolor(Image.open(p), 214, 1.9, 0.95)
        im.save(p, optimize=True)
        print(p, n, 'px')
