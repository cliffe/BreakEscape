#!/usr/bin/env python3
"""Measure where the hand holding the phone light is, in every walk and idle frame, for the player's phone torch.

  python3 tools/torch_anchors.py                measure and write torch_anchors.json
  python3 tools/torch_anchors.py sheet          contact sheets (one a direction) to check by eye
  python3 tools/torch_anchors.py sheet --looks male_spy_v2 --scale 4

Which hand: the right one facing N, NE, E, SE and S (as npc-los.js holds an NPC's torch), the left
(near) one facing W, SW and NW, where the right hand is behind the body.
The measure finds skin (the face's colours and the hand colours of the look's use pose) below the
chest and takes the hand end of the arm. It is noisy, so:
  - idle frames all take one point (the median of the idle frames): the hand barely moves;
  - walk frames are cleaned round the 6-frame cycle: a gap or an outlier takes its neighbours' middle,
    and the height is held steady (facing south or north at most 1 px from one frame to the next and
    2 px over the cycle; elsewhere 1 px and 3 px), so the light never jumps.
Then check the sheet by eye and put fixes in tools/torch_anchor_corrections.json:
  {look: {frameName: [x, y] | "hidden"}}   applied last, after the cleaning; "hidden" draws no light
                                            in that frame (the beam still shows)
  {look: {"walk_<compass>": {"offset": [dx, dy]}}}   the whole walk: the shared path, moved
  {look: {"walk_<compass>" | "breathing-idle_<compass>": [x, y] | "hidden"}}   every frame of it
Corrections are applied on every run, so never edit torch_anchors.json itself.
Output: {look: {frameName: [x, y] | "hidden"}} on the look's 80 x 80 frames. Sprites are only read.
The standing pose (the phone held out in the use pose) reads gun_anchors.json at run time instead.
"""
import argparse
import json
import math
import re
import statistics as st
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CHARS = ROOT / "public/break_escape/assets/characters"
OUT = CHARS / "torch_anchors.json"
GUN = CHARS / "gun_anchors.json"
CORRECTIONS = ROOT / "tools/torch_anchor_corrections.json"
PREFERENCES = ROOT / "app/models/break_escape/player_preference.rb"
SHEETS = ROOT / "tmp/torch-anchors"

DIRS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]
FACING = {"east": 0, "south-east": 45, "south": 90, "south-west": 135,
          "west": 180, "north-west": 225, "north": 270, "north-east": 315}
LEFT_HAND = {"west", "south-west", "north-west"}
# Height steadiness per direction: (largest step between frames, largest spread over the cycle)
STEADY = {"north": (1, 2), "south": (1, 2)}
STEADY_OTHER = (1, 3)
WALK_FRAMES = 6
ARM_TOP, ARM_BOTTOM = 38, 64   # rows searched for hands: below the chest, above the feet


def starter_looks():
    block = re.search(r"AVAILABLE_SPRITES = %w\[(.*?)\]", PREFERENCES.read_text(), re.S)
    return block.group(1).split()


class Look:
    def __init__(self, chars, look):
        self.name = look
        self.frames = json.loads((chars / f"{look}.json").read_text())["frames"]
        self.sheet = Image.open(chars / f"{look}.png").convert("RGBA")

    def frame(self, name):
        f = self.frames[name]["frame"]
        return self.sheet.crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))

    def names(self, d):
        walk = [f"walk_{d}_frame_{i:03d}" for i in range(WALK_FRAMES) if f"walk_{d}_frame_{i:03d}" in self.frames]
        idle = sorted(k for k in self.frames if k.startswith(f"breathing-idle_{d}_frame_"))
        return walk, idle


def colours(img, box):
    x0, y0, x1, y1 = box
    px, out = img.load(), {}
    for y in range(y0, y1):
        for x in range(x0, x1):
            p = px[x, y]
            if p[3] > 127:
                out[p[:3]] = out.get(p[:3], 0) + 1
    return out


def skinlike(c):
    r, g, b = c
    return r >= g >= b - 4 and r - b >= 25 and sum(c) >= 200


def palette(look, gun):
    """The look's skin colours: the face's (rare below the neck) and the use pose's hand."""
    idle = look.frame("breathing-idle_south_frame_000")
    face, low = colours(idle, (33, 18, 47, 34)), colours(idle, (0, 52, 80, 72))
    pal = {c for c in face if skinlike(c) and low.get(c, 0) < 6}
    cand, freq = {}, {}
    for d in DIRS:
        a = gun.get(look.name, {}).get(d)
        if isinstance(a, dict) and not a.get("atlas"):
            a = a.get("hand") if a.get("pose", d) == d else None
        name = f"pose_use_{d}_frame_000"
        if isinstance(a, list) and name in look.frames:
            px = look.frame(name).load()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    p = px[a[0] + dx, a[1] + dy]
                    if p[3] > 127 and sum(p[:3]) > 120:
                        cand[p[:3]] = cand.get(p[:3], 0) + 1
        for k, v in colours(look.frame(f"breathing-idle_{d}_frame_000"), (0, 38, 80, 66)).items():
            freq[k] = freq.get(k, 0) + v
    return pal | {c for c in cand if cand[c] >= 2 and freq.get(c, 0) <= 60}


def blobs(points):
    left, out = set(points), []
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
        out.append(blob)
    return out


def centre(b):
    return sum(p[0] for p in b) / len(b), sum(p[1] for p in b) / len(b)


def hand_end(b):
    """The hand end of an arm blob: the middle of its lowest three rows, on a pixel of the blob."""
    low = max(p[1] for p in b)
    end = [p for p in b if p[1] >= low - 2]
    cx, cy = centre(end)
    return list(min(end, key=lambda p: ((p[0] - cx) ** 2 + (p[1] - cy) ** 2, p)))


def measure(img, d, pal):
    """The point of the hand that holds the light, or None."""
    px = img.load()
    box = img.getchannel("A").getbbox()
    if not box:
        return None
    axis = (box[0] + box[2]) / 2
    pts = [(x, y) for y in range(ARM_TOP, ARM_BOTTOM) for x in range(img.width)
           if px[x, y][3] > 127 and px[x, y][:3] in pal]
    bs = [b for b in blobs(pts) if len(b) >= 2]
    if not bs:
        return None
    if d in ("east", "west"):   # side on: the near hand is the bigger patch of skin
        return hand_end(max(bs, key=lambda b: (len(b), centre(b)[1])))
    # the holding hand's side on screen: right of the body facing north, left facing south
    side = math.cos(math.radians(FACING[d] + 90)) * (-1 if d in LEFT_HAND else 1)
    own = [b for b in bs if (centre(b)[0] - axis) * side > 1]
    return hand_end(max(own, key=lambda b: (centre(b)[0] - axis) * side)) if own else None


def ring_median(vals, i):
    n = len(vals)
    return sorted([vals[(i - 1) % n], vals[i], vals[(i + 1) % n]])[1]


def clean_walk(points, d):
    """Fill gaps, drop outliers and hold the height steady round the walk cycle."""
    n = len(points)
    known = [i for i, p in enumerate(points) if p]
    if not known:
        return None
    pts = [list(p) if p else None for p in points]
    for i in range(n):   # a gap takes the nearest known frames' mean (round the cycle)
        if pts[i] is None:
            a = next(points[(i - k) % n] for k in range(1, n + 1) if points[(i - k) % n])
            b = next(points[(i + k) % n] for k in range(1, n + 1) if points[(i + k) % n])
            pts[i] = [round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2)]
    xs = [ring_median([p[0] for p in pts], i) for i in range(n)]
    ys = [ring_median([p[1] for p in pts], i) for i in range(n)]
    step, spread = STEADY.get(d, STEADY_OTHER)
    ys = steady(ys, step, spread)
    return [[x, y] for x, y in zip(xs, ys)]


def steady(ys, step, spread):
    """Clamp a cycle of heights into a band `spread` wide round their median, `step` apart at most."""
    m = st.median_low(ys)
    lo = m - spread // 2
    hi = lo + spread
    ys = [min(hi, max(lo, y)) for y in ys]
    n = len(ys)
    for _ in range(4 * n):
        bad = [i for i in range(n) if abs(ys[i] - ys[(i + 1) % n]) > step]
        if not bad:
            break
        for i in bad:
            j = (i + 1) % n
            far = i if abs(ys[i] - m) > abs(ys[j] - m) else j
            ys[far] += 1 if ys[far] < m else -1
    return ys


def build(chars, gun_path, corrections, looks):
    gun = json.loads(gun_path.read_text()) if gun_path.exists() else {}
    fixes = json.loads(corrections.read_text()) if corrections.exists() else {}
    loaded = {n: Look(chars, n) for n in looks if (chars / f"{n}.json").exists()}
    raw = {}   # {look: {d: (walk names, walk points, idle names, idle points)}}
    for name, look in loaded.items():
        pal = palette(look, gun)
        raw[name] = {}
        for d in DIRS:
            walk, idle = look.names(d)
            raw[name][d] = (walk, [measure(look.frame(n), d, pal) for n in walk],
                            idle, [measure(look.frame(n), d, pal) for n in idle])
    out = {}
    for name, look in loaded.items():
        res = {}
        for d in DIRS:
            walk, wp, idle, ip = raw[name][d]
            wp = fit_to_shared(wp, d, raw, "walk")
            got = [p for p in fit_to_shared(ip, d, raw, "idle") if p]
            walk_pts = clean_walk(wp, d) if walk else None
            still = [round(st.median(p[0] for p in got)), round(st.median(p[1] for p in got))] if got else None
            if walk_pts is None and still:
                walk_pts = [list(still) for _ in walk]
            if still is None and walk_pts:
                still = sorted(walk_pts, key=lambda p: p[1])[len(walk_pts) // 2]
            res.update(zip(walk, walk_pts or []))
            for n in idle:
                if still:
                    res[n] = list(still)
        for key, v in fixes.get(name, {}).items():
            whole = re.fullmatch(r"(walk|breathing-idle)_([a-z-]+)", key)
            if not whole:
                if key in look.frames:
                    res[key] = v
                continue
            kind, d = whole.groups()
            names = look.names(d)[0 if kind == "walk" else 1]
            if isinstance(v, dict) and kind == "walk":   # the shared path, moved by "offset"
                path, (ox, oy) = shared_path(d, raw, "walk"), v.get("offset", [0, 0])
                pts = clean_walk([[round(path[i][0] + ox), round(path[i][1] + oy)] for i in range(len(names))], d)
                res.update(zip(names, pts))
            else:
                res.update((n, v) for n in names)
        out[name] = dict(sorted(res.items()))
    return out


def shared_path(d, raw, kind):
    """The walk (or idle) hand path every look shares (one PixelLab template): per frame, the median over looks."""
    key = (d, kind)
    if key in _SHARED:
        return _SHARED[key]
    i_pts = 1 if kind == "walk" else 3
    cols = {}
    for by_dir in raw.values():
        pts = by_dir[d][i_pts]
        for i, p in enumerate(pts if kind == "walk" else pts[:1] * 0 + [q for q in pts if q][:1]):
            if p:
                cols.setdefault(i, []).append(p)
    path = {}
    for i, pts in cols.items():
        mx, my = st.median(p[0] for p in pts), st.median(p[1] for p in pts)
        near = [p for p in pts if abs(p[0] - mx) <= 6 and abs(p[1] - my) <= 6] or pts
        path[i] = (st.median(p[0] for p in near), st.median(p[1] for p in near))
    _SHARED[key] = path
    return path


_SHARED = {}
TRUST = 3   # a measured point further than this from the look's own copy of the shared path is a mistake


def fit_to_shared(points, d, raw, kind):
    """Keep the points that follow the shared path (shifted to this look); put the shifted path in for the rest."""
    path = shared_path(d, raw, kind)
    ref = (lambda i: path.get(i)) if kind == "walk" else (lambda i: path.get(0))
    offs = [(p[0] - ref(i)[0], p[1] - ref(i)[1]) for i, p in enumerate(points) if p and ref(i)]
    if not offs:
        return [[round(ref(i)[0]), round(ref(i)[1])] if ref(i) else None for i in range(len(points))]
    ox, oy = st.median(o[0] for o in offs), st.median(o[1] for o in offs)
    out = []
    for i, p in enumerate(points):
        r = ref(i)
        if r is None:
            out.append(p)
            continue
        model = [round(r[0] + ox), round(r[1] + oy)]
        out.append(p if p and abs(p[0] - model[0]) <= TRUST and abs(p[1] - model[1]) <= TRUST else model)
    return out


def write(anchors, out):
    rows = [f"  {json.dumps(look)}: {json.dumps(by_frame)}" for look, by_frame in anchors.items()]
    out.write_text("{\n" + ",\n".join(rows) + "\n}\n")


def sheets(chars, anchors, looks, out_dir, scale):
    """One page a direction: a row a look, the 6 walk frames then the first idle, the light point in magenta."""
    out_dir.mkdir(parents=True, exist_ok=True)
    x0, y0, w, h = 18, 28, 44, 40
    cell, label = (w * scale, h * scale), 150
    paths = []
    for d in DIRS:
        page = Image.new("RGB", (label + 7 * cell[0], 16 + len(looks) * cell[1]), (40, 44, 52))
        dr = ImageDraw.Draw(page)
        dr.text((4, 2), f"{d}: walk 0-5, idle 0", fill="white")
        for r, name in enumerate(looks):
            look = Look(chars, name)
            walk, idle = look.names(d)
            dr.text((4, 16 + r * cell[1] + cell[1] // 2), name.replace("_v2", ""), fill="white")
            for c, n in enumerate(walk + idle[:1]):
                img = look.frame(n).crop((x0, y0, x0 + w, y0 + h)).resize(cell, Image.NEAREST)
                x, y = label + c * cell[0], 16 + r * cell[1]
                page.paste(img, (x, y), img)
                dr.rectangle([x, y, x + cell[0] - 1, y + cell[1] - 1], outline=(90, 94, 104))
                dr.text((x + 2, y + 2), str(c), fill=(150, 150, 150))
                p = anchors.get(name, {}).get(n)
                if isinstance(p, list):
                    px, py = x + (p[0] - x0) * scale, y + (p[1] - y0) * scale
                    dr.rectangle([px, py, px + scale - 1, py + scale - 1], fill=(255, 0, 220))
                    dr.rectangle([px - 2, py - 2, px + scale + 1, py + scale + 1], outline=(0, 255, 255))
                    dr.text((x + cell[0] - 40, y + cell[1] - 12), f"{p[0]},{p[1]}", fill=(200, 200, 120))
                elif p:
                    dr.text((x + 4, y + cell[1] - 14), str(p), fill=(255, 120, 120))
        path = out_dir / f"{d}.png"
        page.save(path)
        paths.append(path)
    return paths


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", nargs="?", default="measure", choices=["measure", "sheet"])
    ap.add_argument("--chars", type=Path, default=CHARS)
    ap.add_argument("--out", type=Path, default=OUT)
    ap.add_argument("--corrections", type=Path, default=CORRECTIONS)
    ap.add_argument("--looks", help="comma-separated looks (default: the starters in player_preference.rb)")
    ap.add_argument("--sheet-dir", type=Path, default=SHEETS)
    ap.add_argument("--scale", type=int, default=3)
    args = ap.parse_args()
    looks = args.looks.split(",") if args.looks else starter_looks()
    anchors = build(args.chars, GUN, args.corrections, looks)
    if args.command == "sheet":
        for path in sheets(args.chars, anchors, looks, args.sheet_dir, args.scale):
            print(path)
    else:
        if args.looks:
            raise SystemExit("measure writes every starter look; --looks is for the sheet")
        write(anchors, args.out)
        print(f"{len(anchors)} looks -> {args.out}")


if __name__ == "__main__":
    main()
