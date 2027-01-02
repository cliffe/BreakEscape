#!/usr/bin/env python3
"""
eh04k holding art: the run deck (16x10, outdoor, open N/E/W). The ship's foredeck under way: the bow points north
into sea and a strip of sky, the sea runs down both sides, the deck stays still. One south door at x 416-447,
y 288-319, to open_deck (the bottom two rows sit under open_deck's back wall).

  python3 scripts/room_gen/eh04k.py plain     # code-drawn input for the one edit_image shell
  python3 scripts/room_gen/eh04k.py sheet     # shell (src/run_deck_g1.png) -> shipped sheet, scripted fixes
  python3 scripts/room_gen/eh04k.py map       # room_eh04k_run_deck.json, props and collisions
  python3 scripts/room_gen/eh04k.py sea       # a sea strip that tiles vertically, for a moving overlay

Nothing is resized. Props are existing sprites (eh03, eh04h) plus any cut from art_holding/eh04k/src.
"""
import json
import math
import os
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from base_sheet import plate, shade  # noqa: E402
import eh03b  # noqa: E402
import map_guard  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
ASSETS = os.path.join(ROOT, "public", "break_escape", "assets")
ROOMS = os.path.join(ASSETS, "rooms")
HOLD = os.path.join(ASSETS, "art_holding", "eh04k")
SRC = os.path.join(HOLD, "src")
OBJ = os.path.join(HOLD, "objects")
NAME = "room_eh04k_run_deck"
W, H = 512, 320

DECK = (84, 92, 88)
SEA = (30, 46, 46)
FOAM = (120, 140, 134)
SKY_TOP, SKY_LOW = (168, 182, 174), (128, 146, 140)
HORIZON = 24
# deck outline: a pointed bow to the north, straight sides to the south edge
SIDE_L, SIDE_R = 60, 452
BOW = [(SIDE_L, 320), (SIDE_L, 150), (74, 118), (110, 86), (160, 62), (208, 46), (256, 38), (304, 46), (352, 62),
       (402, 86), (438, 118), (SIDE_R, 150), (SIDE_R, 320)]


def deck_mask():
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon(BOW, fill=255)
    return m


def plain():
    rng = random.Random(4471)
    im = Image.new("RGB", (W, H), SEA)
    d = ImageDraw.Draw(im)
    eh03b.SEA, eh03b.FOAM = SEA, FOAM
    eh03b.sea(d, (0, HORIZON, W - 1, H - 1), rng, 900)
    for y in range(HORIZON):                                         # overcast sky, lighter up high
        t = y / max(1, HORIZON - 1)
        c = tuple(round(a + (b - a) * t) for a, b in zip(SKY_TOP, SKY_LOW))
        d.line([0, y, W - 1, y], fill=c)
    d.line([0, HORIZON, W - 1, HORIZON], fill=(70, 88, 86))
    # wake: foam thrown off the bow and running aft along both sides, thicker further aft
    near = deck_mask().filter(ImageFilter.MaxFilter(29)).load()
    for _ in range(2600):
        x, y = rng.randrange(W), rng.randrange(HORIZON + 6, H)
        if near[x, y] and not (SIDE_L <= x <= SIDE_R and y > 150):
            d.line([x, y, x + rng.randint(1, 4), y], fill=shade(FOAM, rng.choice((0, 14, -16))))
    deck = Image.new("RGB", (W, H), DECK)
    plate(ImageDraw.Draw(deck), (0, 0, W - 1, H - 1), DECK, rng)
    # hull flare: a dark band just outside the deck edge
    hull = Image.new("L", (W, H), 0)
    ImageDraw.Draw(hull).polygon([(x + (-5 if x < 256 else 5 if x > 256 else 0), y - (5 if y < 300 else 0))
                                  for x, y in BOW], fill=255)
    im.paste((40, 46, 46), (0, 0), hull)
    im.paste(deck, (0, 0), deck_mask())
    d = ImageDraw.Draw(im)
    inner = [(x + (9 if x < 256 else -9 if x > 256 else 0), y + 9) for x, y in BOW[1:-1]]
    d.line(inner, fill=eh03b.YELLOW, width=3, joint="curve")
    d.line([BOW[0][0] + 9, 160, BOW[0][0] + 9, 319], fill=eh03b.YELLOW, width=3)
    d.line([BOW[-1][0] - 9, 160, BOW[-1][0] - 9, 319], fill=eh03b.YELLOW, width=3)
    # a hawse pipe each side of the stem, a breakwater plate across the bow
    for x in (220, 292):
        d.ellipse([x - 7, 64, x + 7, 74], fill=(20, 22, 24), outline=(128, 132, 130))
    for _ in range(70):                                              # rust weeping from plate seams
        x, y = rng.randrange(SIDE_L + 14, SIDE_R - 14), rng.randrange(90, 316)
        if deck_mask().getpixel((x, y)):
            d.point((x, y), fill=rng.choice((eh03b.RUST, shade(eh03b.RUST, 18))))
    eh03b.rail(d, BOW[1:-1])
    eh03b.side_rail(d, SIDE_L, 150, 319)
    eh03b.side_rail(d, SIDE_R, 150, 319)
    return im


OPEN_DECK = os.path.join(ASSETS, "art_holding", "eh04c", "room_eh04c_open_deck.png")
# (box on the eh04c open deck sheet, left-top here): puddles once copied from it, now only pacing the rng
PUDDLES = [((123, 168, 174, 191), (150, 186)), ((43, 232, 99, 258), (318, 214)), ((187, 230, 238, 253), (96, 238)),
           ((403, 220, 468, 239), (300, 112))]
WEED = ((34, 54, 34), (48, 72, 40), (66, 88, 46), (28, 42, 30))


def sheet():
    rng = random.Random(4472)
    im = Image.open(os.path.join(SRC, "run_deck_g1.png")).convert("RGB")
    mask = deck_mask().filter(ImageFilter.MinFilter(9))          # inside the rails
    px, mk = im.load(), mask.load()
    for y in range(H):                                            # the eh04 grey-green cast on the deck
        for x in range(W):
            if mk[x, y]:
                r, g, b = px[x, y]
                px[x, y] = (max(0, r - 4), min(255, g + 2), b)
    src = Image.open(OPEN_DECK).convert("RGB")
    for box, (ax, ay) in PUDDLES:
        crop = src.crop(box)
        cp = crop.load()
        for y in range(crop.height):
            for x in range(crop.width):
                r, g, b = cp[x, y]
                wet = b - r > 4 and r + g + b < 270
                # the puddles are no longer painted (they read as smudges behind the finale); the draw stays so
                # the slime specks and weed below land where they did
                if not wet and b - r > 0 and r + g + b < 300:
                    rng.random()
    d = ImageDraw.Draw(im)
    for _ in range(900):                                          # slime specks, thicker by the rails
        x, y = rng.randrange(W), rng.randrange(60, H)
        edge = min(abs(x - SIDE_L), abs(x - SIDE_R))
        if mk[x, y] and (edge < 40 or rng.random() < 0.25):
            d.point((x, y), fill=rng.choice(WEED))
    for (ax, ay), (bx, by) in zip(BOW[1:-1], BOW[2:-1]):          # weed hanging off the rails
        for t in (0.3, 0.75):
            if rng.random() < 0.7:
                x, y = round(ax + (bx - ax) * t), round(ay + (by - ay) * t)
                hang(d, rng, x, y - 9, rng.randint(6, 12))
    for x in (SIDE_L, SIDE_R):
        for y in range(170, 300, 37):
            hang(d, rng, x, y + rng.randint(-6, 6), rng.randint(7, 14))
    im.save(os.path.join(HOLD, NAME + ".png"))


def hang(d, rng, x, y, length):
    for _ in range(rng.randint(3, 5)):
        sx = x + rng.randint(-3, 3)
        c = rng.choice(WEED)
        for i in range(rng.randint(length // 2, length)):
            if rng.random() < 0.3:
                sx += rng.choice((-1, 1))
            d.point((sx, y + i), fill=c)


AH = os.path.join(ASSETS, "art_holding")
# the five posts and the wheel: key -> (source sprite, centre x, bottom y, collision px under it). Room-local px.
POSTS = {
    "lookout": (os.path.join(SRC, "lookout.png"), 256, 112, 8),
    "sonar": (os.path.join(SRC, "sonar.png"), 120, 170, 10),
    "radio": (os.path.join(SRC, "radio.png"), 392, 170, 8),
    "engine": (os.path.join(SRC, "telegraph.png"), 120, 244, 8),
    "wheel": (os.path.join(AH, "eh03", "eh03_helm.png"), 256, 244, 8),
}


def inner_rows():
    """(y0, y1, x_left, x_right) per 8 px band of the walkable deck, from the rails inward."""
    m = deck_mask().filter(ImageFilter.MinFilter(17)).load()
    out = []
    for y0 in range(64, 288, 8):
        xs = [x for x in range(W) if all(m[x, y] for y in range(y0, y0 + 8))]
        out.append((y0, y0 + 8, min(xs), max(xs) + 1))
    return out


MAP = Path(ROOMS) / (NAME + ".json")


def build_map():
    """(the map's text, the prop pictures, the deck rows); writes nothing."""
    base = Path(ROOMS) / "room_eh04g_run_deck.json"
    map_guard.refuse_painted(base, "objects/eh04k_props", NAME)
    m = json.load(open(base))
    t = next(t for t in m["tilesets"] if t["name"].startswith("room_"))
    t.update(name=NAME, image=f"../art_holding/eh04k/{NAME}.png")
    for l in m["layers"]:
        if l["type"] == "objectgroup":
            l["objects"] = []
    first = max(t["firstgid"] + max(t.get("tilecount", 0), 1 + max((i["id"] for i in t.get("tiles", [])), default=-1))
                for t in m["tilesets"])
    keys = list(POSTS)
    pics = {k: Image.open(POSTS[k][0]).convert("RGBA") for k in keys}
    m["tilesets"].append({
        "columns": 0, "firstgid": first, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
        "margin": 0, "name": "objects/eh04k_props", "spacing": 0, "tilecount": len(keys),
        "tileheight": max(p.height for p in pics.values()), "tilewidth": max(p.width for p in pics.values()),
        "tiles": [{"id": i, "image": f"../objects/../art_holding/eh04k/objects/eh04k_{k}.png",
                   "imageheight": pics[k].height, "imagewidth": pics[k].width} for i, k in enumerate(keys)]})
    items = next(l for l in m["layers"] if l["name"] == "items")
    rects = []
    for n, k in enumerate(keys):
        _, cx, bottom, foot = POSTS[k]
        im = pics[k]
        x = cx - im.width // 2
        items["objects"].append({"gid": first + n, "height": im.height, "id": 1200 + n, "name": "", "rotation": 0,
                                 "type": "", "visible": True, "width": im.width, "x": float(x), "y": float(bottom)})
        rects.append((x + 4, bottom - foot, im.width - 8, foot))
    # the sea and the rails: everything outside the walkable deck, band by band
    rows = inner_rows()
    for y0, y1, xl, xr in rows:
        rects.append((0, y0, xl, y1 - y0))
        rects.append((xr, y0, W - xr, y1 - y0))
    rects.append((0, 0, W, 64))
    ol = next(l for l in m["layers"] if l["name"] == "Object Layer 1")
    ol["objects"] = [{"id": 900 + i, "name": "collision", "type": "", "rotation": 0, "visible": True,
                      "x": float(x), "y": float(y), "width": float(w), "height": float(h)}
                     for i, (x, y, w, h) in enumerate(rects)]
    m["nextobjectid"] = 1400
    return json.dumps(m, separators=(",", ":")), pics, rows


def main(argv):
    overwrite, argv = map_guard.take_flag(argv)
    os.makedirs(SRC, exist_ok=True)
    os.makedirs(OBJ, exist_ok=True)
    if "plain" in argv:
        plain().save(os.path.join(SRC, "run_deck_plain.png"))
    # Check the map before painting anything: a kept map keeps its sheet and props, on a sheet-only run too
    built = None
    if "map" in argv or ("sheet" in argv and MAP.exists()):
        built = build_map()
        if map_guard.kept(NAME, {MAP: built[0]}, overwrite):
            map_guard.exit_if_left([NAME])
    if "sheet" in argv:
        sheet()
    if "map" in argv:
        text, pics, rows = built
        for k, im in pics.items():
            im.save(os.path.join(OBJ, f"eh04k_{k}.png"))
        MAP.write_text(text)
        for r in rows:
            print(r)


if __name__ == "__main__":
    main(sys.argv[1:])
