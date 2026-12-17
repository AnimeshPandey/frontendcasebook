# Casey style anchors

| File | Purpose |
|------|---------|
| `casey-{junior,mid,staff}-front.png` | Approved AI style anchors (512px web) |
| `preview-ai/` | Source anchors, the references for new poses |
| `casey-{tier}-front.svg` | Legacy vector fallback |

Install AI pose batch (after generating `casey-{tier}-{pose}.png` into Cursor assets):

```bash
./scripts/install-casey-pngs.sh
```

Guide poses (5×3): follow [REGENERATION.md](../REGENERATION.md), then re-run install script.

Legacy SVG regen:

```bash
node scripts/generate-casey-svgs.mjs
```

Palette: [PALETTE.md](PALETTE.md)
