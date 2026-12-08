#!/usr/bin/env python3
"""Build responsive WebP variants for every photograph and mark in public/images.

Writes:
  public/images/opt/<stem>-<width>.avif   one file per width (never upscaled), served first
  public/images/opt/<stem>-<width>.webp   same widths, fallback for browsers without AVIF
  public/images/opt/<stem>-<width>.png    PNG sources only: small PNG fallbacks
  src/data/image-manifest.json            intrinsic size + widths, read by <Img>

Run after adding or replacing an image:
  python3 scripts/optimise-images.py           # (re)build
  python3 scripts/optimise-images.py --check   # exit 1 if anything is stale

Requires Pillow 11.3+ with WebP and AVIF support (pip install Pillow).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "public" / "images"
OUT_DIR = SRC_DIR / "opt"
MANIFEST = ROOT / "src" / "data" / "image-manifest.json"

# Candidate widths. Each source gets the ones below its own width, plus its own width.
# 2560 covers full-bleed stills on 2x screens (1280 css px and up).
WIDTHS = [240, 480, 768, 1080, 1440, 1920, 2560]
# Small marks get a PNG fallback at these widths (for the intro mask and email-safe use).
PNG_FALLBACK_WIDTHS = [240, 480]
# Sources are already JPEG-compressed, so a second lossy pass has to stay high or it
# compounds into mush on dark cloth. AVIF holds more detail per byte than WebP.
WEBP_QUALITY = 86
AVIF_QUALITY = 78
# Garment plates (-hq, -4k, -gan): fabric texture and the ball buttons need the headroom.
PLATE_SUFFIXES = ("-hq", "-4k", "-gan")
PLATE_WEBP_QUALITY = 92
PLATE_AVIF_QUALITY = 84
AVIF_SPEED = 4  # 0 slowest/best .. 10 fastest
# Light unsharp mask after a Lanczos downscale brings back weave and stitch detail.
SHARPEN = ImageFilter.UnsharpMask(radius=0.6, percent=45, threshold=2)
SKIP = {"og.jpg"}  # Social card: crawlers want the original JPEG at a fixed size.


def widths_for(width: int) -> list[int]:
    out = [w for w in WIDTHS if w < width]
    out.append(width)
    return out


def build(check: bool) -> int:
    manifest: dict[str, dict] = {}
    expected: set[Path] = set()
    stale: list[str] = []

    sources = sorted(
        p for p in SRC_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png"} and p.name not in SKIP
    )
    for src in sources:
        with Image.open(src) as im:
            im.load()
            w, h = im.size
            is_png = src.suffix.lower() == ".png"
            entry: dict = {"width": w, "height": h, "avif": [], "webp": [], "png": []}

            plate = src.stem.endswith(PLATE_SUFFIXES)
            for tw in widths_for(w):
                th = round(h * tw / w)
                entry["webp"].append(tw)
                entry["avif"].append(tw)
                img = None
                for ext in ("webp", "avif"):
                    out = OUT_DIR / f"{src.stem}-{tw}.{ext}"
                    expected.add(out)
                    if out.exists() and (check or out.stat().st_mtime >= src.stat().st_mtime):
                        continue
                    if check:
                        stale.append(str(out.relative_to(ROOT)))
                        continue
                    if img is None:
                        img = im if tw == w else im.resize((tw, th), Image.LANCZOS)
                        if not is_png and img.mode != "RGB":
                            img = img.convert("RGB")
                        if tw != w and not is_png:
                            img = img.filter(SHARPEN)
                    if ext == "webp":
                        q = PLATE_WEBP_QUALITY if plate else WEBP_QUALITY
                        img.save(out, "WEBP", quality=q, method=6)
                    else:
                        q = PLATE_AVIF_QUALITY if plate else AVIF_QUALITY
                        img.save(out, "AVIF", quality=q, speed=AVIF_SPEED)

            if is_png:
                for tw in [x for x in PNG_FALLBACK_WIDTHS if x < w]:
                    th = round(h * tw / w)
                    out = OUT_DIR / f"{src.stem}-{tw}.png"
                    expected.add(out)
                    entry["png"].append(tw)
                    if out.exists() and (check or out.stat().st_mtime >= src.stat().st_mtime):
                        continue
                    if check:
                        stale.append(str(out.relative_to(ROOT)))
                        continue
                    im.resize((tw, th), Image.LANCZOS).save(out, "PNG", optimize=True)

            manifest[f"/images/{src.name}"] = entry

    body = json.dumps(manifest, indent=2, sort_keys=True) + "\n"
    orphans = [p for p in OUT_DIR.glob("*") if p not in expected] if OUT_DIR.exists() else []

    if check:
        current = MANIFEST.read_text() if MANIFEST.exists() else ""
        if current != body:
            stale.append(str(MANIFEST.relative_to(ROOT)))
        stale += [str(p.relative_to(ROOT)) for p in orphans]
        if stale:
            print("Image variants are stale. Run: python3 scripts/optimise-images.py")
            for s in stale:
                print("  " + s)
            return 1
        print(f"Image variants up to date ({len(manifest)} sources).")
        return 0

    for p in orphans:
        p.unlink()
    MANIFEST.write_text(body)
    print(f"Wrote {len(manifest)} sources to {MANIFEST.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sys.exit(build("--check" in sys.argv))
