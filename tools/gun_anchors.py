#!/usr/bin/env python3
"""Measure where the hand is in each look's reach pose (`pose_use`), for the revolver overlay.

  python3 tools/gun_anchors.py                measure and write gun_anchors.json
  python3 tools/gun_anchors.py sheet          contact sheets for the 14 starter looks
  python3 tools/gun_anchors.py sheet --looks male_spy_v2,female_telecom_v2
  python3 tools/gun_anchors.py pack           gun-only pose atlases from tools/gun_pose_frames/

The measure sometimes picks a leg or the body, so check the sheet by eye and put
fixes in tools/gun_anchor_corrections.json ({look: {compass: anchor}}). An anchor is
  [x, y]                     the hand point on this direction's use pose
  "unsuitable"               no pose: the idle and the flash only
  {"hand": [x, y], "pose": compass, "gun": compass, "atlas": key}
                             a free pose: the use pose (or, with "atlas", that gun-only
                             atlas's frame) of direction "pose", the revolver frame "gun"
                             (both default to the facing); the facing itself never changes
Corrections are applied on every run, so never edit gun_anchors.json itself.
Gun-only poses: tools/gun_pose_frames/<look>/<compass>.png (80 x 80, the look's own frames
cleaned for the shot) pack into characters/gun_pose_<look>.png/.json, a separate atlas so a
re-import of the look's atlas never touches them. List each look in GUN_POSE_LOOKS
(systems/character-textures.js), which loads only the player's, only in a mission with the gun.
Sprites are only read; nothing is resized on disk.
"""
import argparse
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CHARS = ROOT / "public/break_escape/assets/characters"
OUT = CHARS / "gun_anchors.json"
CORRECTIONS = ROOT / "tools/gun_anchor_corrections.json"
PREFERENCES = ROOT / "app/models/break_escape/player_preference.rb"
SHEETS = ROOT / "tmp/gun-anchors"
POSE_FRAMES = ROOT / "tools/gun_pose_frames"

DIRS = ["north", "north-east", "east", "south-east",
        "south", "south-west", "west", "north-west"]
# Which way "furthest along the reach" is, on screen (y down).
REACH = {"north": (0.3, -1), "north-east": (1, -0.5), "east": (1, 0), "south-east": (1, 0.4),
         "south": (-1, 0.4), "south-west": (-1, 0.4), "west": (-1, 0), "north-west": (-1, -0.5)}
# Median hand point over the 80 x 80 atlases; used when the pose adds no pixels.
MEDIAN = {"north": (53, 30), "north-east": (58, 33), "east": (58, 38), "south-east": (60, 44),
          "south": (26, 42), "south-west": (19, 44), "west": (21, 38), "north-west": (21, 33)}
ARM_CEILING, ARM_FLOOR = 22, 56  # above is hair moving, below is legs
SOUTH_HAND = (22, 32, 40, 52)    # south: the arm crosses the torso, so look for skin here


def frame(atlas, sheet, name):
    f = atlas["frames"][name]["frame"]
    return sheet.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))


def poses(chars, look):
    """{compass: (idle, use)} frames, or None if the look lacks any of them."""
    path = chars / f"{look}.json"
    atlas = json.loads(path.read_text())
    names = {d: (f"breathing-idle_{d}_frame_000", f"pose_use_{d}_frame_000") for d in DIRS}
    if not all(n in atlas.get("frames", {}) for pair in names.values() for n in pair):
        return None
    sheet = Image.open(chars / f"{look}.png").convert("RGBA")
    return {d: (frame(atlas, sheet, i), frame(atlas, sheet, u)) for d, (i, u) in names.items()}


def opaque(img):
    a = img.getchannel("A").load()
    return {(x, y) for y in range(img.height) for x in range(img.width) if a[x, y] > 127}


def largest_blob(points):
    left, best = set(points), set()
    while left:
        blob, todo = set(), [left.pop()]
        while todo:
            x, y = todo.pop()
            blob.add((x, y))
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    n = (x + dx, y + dy)
                    if n in left:
                        left.remove(n)
                        todo.append(n)
        if (len(blob), sorted(blob)) > (len(best), sorted(best)):
            best = blob
    return best


def skin(img):
    px = img.load()
    return {(x, y) for x, y in opaque(img)
            if px[x, y][0] > 110 and px[x, y][0] > px[x, y][1] > px[x, y][2] and px[x, y][0] - px[x, y][2] > 40}


def measure(idle, use, compass):
    if compass == "south":
        x0, y0, x1, y1 = SOUTH_HAND
        hand = largest_blob(p for p in skin(use) - skin(idle) if x0 <= p[0] <= x1 and y0 <= p[1] <= y1)
        if len(hand) < 3:
            return list(MEDIAN[compass])
        cx = sum(p[0] for p in hand) / len(hand)
        cy = sum(p[1] for p in hand) / len(hand)
        return list(min(hand, key=lambda p: ((p[0] - cx) ** 2 + (p[1] - cy) ** 2, p)))
    near_idle = {(x + dx, y + dy) for x, y in opaque(idle) for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    blob = largest_blob(p for p in opaque(use) - near_idle if ARM_CEILING <= p[1] <= ARM_FLOOR)
    if len(blob) < 3:
        return list(MEDIAN[compass])
    vx, vy = REACH[compass]
    tip = max(x * vx + y * vy for x, y in blob)
    end = [(x, y) for x, y in blob if x * vx + y * vy >= tip - 1.5]
    cx = sum(p[0] for p in end) / len(end)
    cy = sum(p[1] for p in end) / len(end)
    return list(min(end, key=lambda p: ((p[0] - cx) ** 2 + (p[1] - cy) ** 2, p)))


def spec(anchor, compass):
    """(hand, pose, gun, atlas) for an anchor, or None when it shows no gun."""
    if isinstance(anchor, list):
        return anchor, compass, compass, None
    if isinstance(anchor, dict) and isinstance(anchor.get("hand"), list):
        return anchor["hand"], anchor.get("pose", compass), anchor.get("gun", compass), anchor.get("atlas")
    return None


def atlas_name(look):
    return f"gun_pose_{look}"


def pack(src_dir, chars):
    """Each tools/gun_pose_frames/<look>/ -> characters/gun_pose_<look>.png/.json (one 80 x 80 cell a frame)."""
    written = []
    for look_dir in sorted(p for p in src_dir.iterdir() if p.is_dir()):
        names = [d for d in DIRS if (look_dir / f"{d}.png").exists()]
        sheet = Image.new("RGBA", (80 * len(names), 80), (0, 0, 0, 0))
        frames = {}
        for i, d in enumerate(names):
            img = Image.open(look_dir / f"{d}.png").convert("RGBA")
            if img.size != (80, 80):
                raise SystemExit(f"{look_dir / d}.png is {img.size}, not 80 x 80")
            sheet.paste(img, (80 * i, 0))
            box = {"x": 80 * i, "y": 0, "w": 80, "h": 80}
            frames[d] = {"frame": box, "rotated": False, "trimmed": False,
                         "spriteSourceSize": {"x": 0, "y": 0, "w": 80, "h": 80}, "sourceSize": {"w": 80, "h": 80}}
        name = atlas_name(look_dir.name)
        sheet.save(chars / f"{name}.png")
        meta = {"image": f"{name}.png", "format": "RGBA8888", "size": {"w": sheet.width, "h": 80}, "scale": "1"}
        (chars / f"{name}.json").write_text(json.dumps({"frames": frames, "meta": meta}, indent=2) + "\n")
        written.append(chars / f"{name}.json")
    return written


def build(chars, corrections):
    fixes = json.loads(corrections.read_text()) if corrections.exists() else {}
    anchors = {}
    for path in sorted(chars.glob("*.json")):
        if path.name == OUT.name or path.name.endswith("_visemes.json") or path.stem.startswith("gun_pose_"):
            continue
        frames = poses(chars, path.stem)
        if frames:
            anchors[path.stem] = {d: measure(*frames[d], d) for d in DIRS}
            anchors[path.stem].update(fixes.get(path.stem, {}))
    return anchors


def write(anchors, out):
    rows = []
    for look, by_dir in anchors.items():
        rows.append(f"  {json.dumps(look)}: {json.dumps(by_dir)}")
    out.write_text("{\n" + ",\n".join(rows) + "\n}\n")


def starter_looks():
    block = re.search(r"AVAILABLE_SPRITES = %w\[(.*?)\]", PREFERENCES.read_text(), re.S)
    return block.group(1).split()


# Placeholder revolver: offsets from the grip pixel, facing east or away from the
# viewer. Flat magenta so nobody mistakes it for art. West-side views are mirrors.
SIDE = ["..#########",
        "..#####....",
        ".###.#.....",
        ".##........",
        "##........."]  # grip pixel at (1, 3)
SHAPES = {
    "east": (SIDE, (1, 3)),
    "north-east": ([".......##",
                    ".....###.",
                    "...####..",
                    "..####...",
                    ".##......",
                    "##......."], (1, 4)),
    "south-east": (["##.......",
                    ".####....",
                    ".######..",
                    ".##.####.",
                    "##....###",
                    ".......##"], (1, 3)),
    "north": ([".#.",
               ".#.",
               ".#.",
               "###",
               "###",
               ".##",
               ".##"], (1, 5)),
    "south": ([".###.",
               "##.##",
               "#...#",
               "##.##",
               ".###.",
               "..##.",
               "..##."], (2, 5)),
}
MIRRORS = {"west": "east", "north-west": "north-east", "south-west": "south-east"}


def draw_gun(img, compass, anchor):
    shape, (gx, gy) = SHAPES[MIRRORS.get(compass, compass)]
    flip = -1 if compass in MIRRORS else 1
    for y, row in enumerate(shape):
        for x, c in enumerate(row):
            p = (anchor[0] + flip * (x - gx), anchor[1] + y - gy)
            if c == "#" and 0 <= p[0] < img.width and 0 <= p[1] < img.height:
                img.putpixel(p, (255, 0, 220, 255))


def sheets(chars, anchors, looks, out_dir, scale, per_image):
    out_dir.mkdir(parents=True, exist_ok=True)
    cell, label_w, head = 80 * scale, 200, 24
    paths = []
    for n in range(0, len(looks), per_image):
        rows = looks[n:n + per_image]
        page = Image.new("RGB", (label_w + 8 * cell, head + len(rows) * cell), (58, 62, 70))
        text = ImageDraw.Draw(page)
        for col, d in enumerate(DIRS):
            text.text((label_w + col * cell + 6, 6), d, fill="white")
        for row, look in enumerate(rows):
            y = head + row * cell
            text.text((6, y + cell // 2), look, fill="white")
            frames = poses(chars, look)
            for col, d in enumerate(DIRS):
                x = label_w + col * cell
                anchor = anchors.get(look, {}).get(d)
                free = spec(anchor, d)
                if frames:
                    img = frames[d][1].copy()
                    if free:
                        hand, pose, gun, atlas = free
                        if atlas:
                            img = Image.open(chars / f"{atlas}.png").convert("RGBA")
                            box = json.loads((chars / f"{atlas}.json").read_text())["frames"][pose]["frame"]
                            img = img.crop((box["x"], box["y"], box["x"] + box["w"], box["y"] + box["h"]))
                        else:
                            img = frames[pose][1].copy()
                        draw_gun(img, gun, hand)
                        img.putpixel(tuple(hand), (255, 255, 0, 255))
                    big = img.resize((cell, cell), Image.NEAREST)
                    page.paste(big, (x, y), big)
                text.rectangle([x, y, x + cell - 1, y + cell - 1], outline=(110, 116, 128))
                note = f"{d} {free[0]}" if free else f"{d} {anchor or 'no pose'}"
                if free and (free[1] != d or free[3]):
                    note += f" {free[1]}{' gun-only' if free[3] else ''}"
                text.text((x + 4, y + 4), note, fill="white")
        path = out_dir / f"contact_{n // per_image + 1}.png"
        page.save(path)
        paths.append(path)
    return paths


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", nargs="?", default="measure", choices=["measure", "sheet", "pack"])
    ap.add_argument("--chars", type=Path, default=CHARS)
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--corrections", type=Path, default=CORRECTIONS)
    ap.add_argument("--looks", help="comma-separated looks for the sheet (default: starters)")
    ap.add_argument("--sheet-dir", type=Path, default=SHEETS)
    ap.add_argument("--scale", type=int, default=4)
    ap.add_argument("--per-image", type=int, default=5)
    args = ap.parse_args()

    if args.command == "pack":
        for path in pack(POSE_FRAMES, args.chars):
            print(path)
        return
    anchors = build(args.chars, args.corrections)
    if args.command == "sheet":
        looks = args.looks.split(",") if args.looks else starter_looks()
        for path in sheets(args.chars, anchors, looks, args.sheet_dir, args.scale, args.per_image):
            print(path)
    else:
        write(anchors, args.out)
        print(f"{len(anchors)} looks -> {args.out}")


if __name__ == "__main__":
    main()
