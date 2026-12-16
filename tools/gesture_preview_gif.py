#!/usr/bin/env python3
"""Preview GIF of a dialogue portrait talking while it plays a gesture.

Composites the way person-chat-portraits.js draws it: the gesture cell, then the current
viseme column clipped to the sheet's faceRect, mirrored for an NPC, over a chat background.

  python3 tools/gesture_preview_gif.py KEY GESTURE OUT.gif [--bg assets/backgrounds/rooms/x.png] [--scale 2]
"""
import argparse
import json
import random
from pathlib import Path

from PIL import Image, ImageOps

REPO = Path(__file__).resolve().parent.parent
PUB = REPO / "public/break_escape"
CHARS = PUB / "assets/characters"
TICK = 60  # ms per GIF frame; gesture frames advance every 2 ticks (about 8 fps)
SPEECH = ["small_open", "medium_open", "teeth", "round", "wide_open", "small_open", "rest",
          "medium_open", "teeth", "small_open", "round", "rest"]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("key")
    p.add_argument("gesture")
    p.add_argument("out")
    p.add_argument("--bg")
    p.add_argument("--scale", type=int, default=2)
    p.add_argument("--portrait-scale", type=int, default=3)
    a = p.parse_args()

    vis = Image.open(CHARS / f"{a.key}_visemes.png").convert("RGBA")
    vmeta = json.loads((CHARS / f"{a.key}_visemes.json").read_text())
    ges = Image.open(CHARS / f"{a.key}_gestures.png").convert("RGBA")
    gmeta = json.loads((CHARS / f"{a.key}_gestures.json").read_text())
    fs = gmeta["frameSize"]
    x, y, w, h = gmeta["faceRect"]
    g = gmeta["gestures"][a.gesture]
    frames, hold = g["frames"], g.get("hold", len(g["frames"]) - 1)
    vcol = {n: i for i, n in enumerate(vmeta["visemes"])}

    # (gesture column, viseme name) per tick: talk at rest, play in, hold while talking, play out, settle.
    rnd = random.Random(7)
    speech = (SPEECH * 20)
    plan = [(0, None)] * 6
    plan += [(frames[i], None) for i in range(hold) for _ in range(2)]
    plan += [(frames[hold], None)] * 26
    plan += [(frames[i], None) for i in range(hold + 1, len(frames)) for _ in range(2)]
    plan += [(0, None)] * 6
    talk_end = len(plan) - 8
    blink_at = 6 + hold * 2 + 12
    seq = []
    for t, (col, _) in enumerate(plan):
        v = speech[t] if t < talk_end else "rest"
        if rnd.random() < 0.25 and t < talk_end:
            v = speech[t + 1]
        if blink_at <= t < blink_at + 2:
            v = "blink"
        seq.append((col, v))
    seq += [(0, "rest")] * 8  # pause before the loop

    bg = Image.open(PUB / a.bg).convert("RGBA") if a.bg else Image.new("RGBA", (400, 400), (40, 40, 48, 255))
    ps = a.portrait_scale
    out = []
    for col, v in seq:
        cell = ges.crop((col * fs, 0, col * fs + fs, fs))
        face = vis.crop((vcol[v] * fs + x, y, vcol[v] * fs + x + w, y + h))
        cell.alpha_composite(face, (x, y))
        cell = ImageOps.mirror(cell)  # NPCs face the player
        frame = bg.copy()
        big = cell.resize((fs * ps, fs * ps), Image.NEAREST)
        frame.alpha_composite(big, ((bg.width - big.width) // 2, bg.height - big.height))
        frame = frame.resize((bg.width * a.scale, bg.height * a.scale), Image.NEAREST)
        out.append(frame.convert("RGB").quantize(colors=255, method=Image.MEDIANCUT, dither=Image.NONE))
    out[0].save(a.out, save_all=True, append_images=out[1:], duration=TICK, loop=0, optimize=False)
    print(f"wrote {a.out}: {len(out)} frames, {len(out) * TICK / 1000:.1f}s")


if __name__ == "__main__":
    main()
