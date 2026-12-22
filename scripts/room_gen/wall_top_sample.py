"""Owner sample for wall-top patterns: runs the JS module on a room sheet, writes before/after PNGs at native size,
x4 nearest-neighbour copies for viewing only, and a side-by-side x4 corner crop. Never writes into assets.

Usage: python3 scripts/room_gen/wall_top_sample.py <sheet.png> <outdir> [material] [seed]
"""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
if len(sys.argv) < 3:
    sys.exit(__doc__)
sheet, outdir = Path(sys.argv[1]), Path(sys.argv[2])
material = sys.argv[3] if len(sys.argv) > 3 else "stone"
seed = sys.argv[4] if len(sys.argv) > 4 else "1"
if ROOT in outdir.resolve().parents or outdir.resolve() == ROOT / "public":
    sys.exit("refusing to write inside the worktree")
outdir.mkdir(parents=True, exist_ok=True)

src = Image.open(sheet).convert("RGBA")
w, h = src.size
res = subprocess.run(
    ["node", "--no-warnings", str(ROOT / "scripts/room_gen/wall_top_sample.mjs"), str(w), str(h), material, seed],
    input=src.tobytes(), capture_output=True, check=True)
meta = json.loads(res.stderr.decode().strip().splitlines()[-1])  # node may print module warnings first
after = Image.frombytes("RGBA", (w, h), res.stdout)

name = sheet.stem.replace("room_eh_lodge_", "")
before_p, after_p = outdir / f"{name}_before.png", outdir / f"{name}_{material}.png"
src.save(before_p)
after.save(after_p)
for p, im in ((before_p, src), (after_p, after)):
    im.resize((w * 4, h * 4), Image.NEAREST).save(p.with_name(p.stem + "_x4.png"))

# Corner crop (top-left, 96x64 native) before | after, x4, with a 16 px gap.
cw, ch = 96, 64
pair = Image.new("RGBA", (cw * 2 + 4, ch), (255, 0, 255, 255))
pair.paste(src.crop((0, 0, cw, ch)), (0, 0))
pair.paste(after.crop((0, 0, cw, ch)), (cw + 4, 0))
pair.resize((pair.width * 4, pair.height * 4), Image.NEAREST).save(outdir / f"{name}_{material}_corner_x4.png")
print(json.dumps(meta))
