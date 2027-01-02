#!/usr/bin/env python3
"""Art holding, batch camp_t: mission 2's three weak hospital rooms (ward hall, ward vestibule, ward
approach) as new room types. Seeded; nothing is resized. The hospital walls, floor and every sign stay.

  python3 scripts/room_gen/camp_t.py            build
  python3 scripts/room_gen/camp_t.py --check    only report props over scenario slots or in door lanes

The sheet is the original room layer plus floor dressing drawn here (wayfinding lines, rugs, a parking
bay, wheel marks). Props are added to the items layer; no original object is moved or removed."""
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance

sys.path.insert(0, str(Path(__file__).resolve().parent))
import map_guard  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public/break_escape/assets"
ROOMS = ASSETS / "rooms"
OUT = ASSETS / "art_holding/camp_t"
SHEET_GID, PROP_GID = 5000, 6000
DIRS = ["objects", "art_holding/camp_t/objects"]

TEAL, AMBER, EDGE = (62, 140, 152), (216, 152, 66), (176, 190, 200)


def find(name):
    for d in DIRS:
        p = ASSETS / d / f"{name}.png"
        if p.exists():
            return p, d
    raise SystemExit("no image for " + name)


def size_of(name):
    with Image.open(find(name)[0]) as im:
        return im.size


def base_sheet(m):
    t = next(t for t in m["tilesets"] if t["name"] == "room_hospital")
    im = Image.open(ROOMS / t["image"]).convert("RGB")
    w, h, c = m["width"], m["height"], t["columns"]
    out = Image.new("RGB", (w * 32, h * 32))
    data = next(l for l in m["layers"] if l["name"] == "room")["data"]
    for i, g in enumerate(data):
        k = g - t["firstgid"]
        if 0 <= k < t["tilecount"]:
            out.paste(im.crop((k % c * 32, k // c * 32, k % c * 32 + 32, k // c * 32 + 32)), (i % w * 32, i // w * 32))
    return out


def is_floor(p):
    r, g, b = p
    return b >= g >= r and r > 150                      # the pale blue vinyl, not the green walls


def floor_paint(sheet, mask_base, box, rgb):
    """Fill a box, but only over bare floor pixels, keeping their speckle."""
    px, base = sheet.load(), mask_base.load()
    x0, y0, x1, y1 = box
    for y in range(max(y0, 66), min(y1, sheet.height - 12)):
        for x in range(max(x0, 0), min(x1, sheet.width)):
            if is_floor(base[x, y]):
                d = sum(base[x, y]) // 3 - 214
                px[x, y] = tuple(max(0, min(255, c + d // 2)) for c in rgb)


def checker(sheet, base):
    """Every other vinyl tile a shade cooler, so the floor reads as laid tiles."""
    px, src = sheet.load(), base.load()
    for y in range(66, sheet.height - 12):
        for x in range(sheet.width):
            if is_floor(src[x, y]) and ((x // 32) + (y // 32)) % 2:
                r, g, b = src[x, y]
                px[x, y] = (r - 6, g - 4, b - 2)


def line(sheet, base, pts, rgb):
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        box = (min(xa, xb), min(ya, yb), max(xa, xb) + 3, max(ya, yb) + 3)
        floor_paint(sheet, base, box, rgb)


def mat(sheet, base, box, rgb):
    x0, y0, x1, y1 = box
    floor_paint(sheet, base, box, tuple(c - 34 for c in rgb))
    floor_paint(sheet, base, (x0 + 2, y0 + 2, x1 - 2, y1 - 2), rgb)
    for y in range(y0 + 4, y1 - 3, 3):
        floor_paint(sheet, base, (x0 + 4, y, x1 - 4, y + 1), tuple(c - 16 for c in rgb))


def bay(sheet, base, box, rgb):
    """Dashed floor tape round a parking bay."""
    x0, y0, x1, y1 = box
    for x in range(x0, x1 - 5, 10):
        floor_paint(sheet, base, (x, y0, x + 6, y0 + 2), rgb)
        floor_paint(sheet, base, (x, y1 - 2, x + 6, y1), rgb)
    for y in range(y0, y1 - 5, 10):
        floor_paint(sheet, base, (x0, y, x0 + 2, y + 6), rgb)
        floor_paint(sheet, base, (x1 - 2, y, x1, y + 6), rgb)


def scuffs(sheet, base, rng, n, x0, x1, y0, y1):
    px, src = sheet.load(), base.load()
    for _ in range(n):
        x, y, L = rng.randrange(x0, x1 - 16), rng.randrange(y0, y1 - 3), rng.randrange(5, 16)
        slope = rng.choice((-1, 0, 0, 1))
        for i in range(L):
            a, b = x + i, y + (slope * i) // 6
            if is_floor(src[a, b]):
                r, g, bl = px[a, b]
                px[a, b] = (r - 16, g - 15, bl - 13)


def soft_shade(sheet, base):
    """Shadow under the back wall and along the side walls, on the floor only."""
    px, src = sheet.load(), base.load()
    for y in range(64, sheet.height - 12):
        for x in range(sheet.width):
            if not is_floor(src[x, y]):
                continue
            k = 1.0
            if y < 74:
                k = 0.86 + 0.014 * (y - 64)
            edge = min(x - 32, sheet.width - 33 - x)
            if 0 <= edge < 5:
                k *= 0.90 + 0.02 * edge
            if k < 1:
                px[x, y] = tuple(int(c * k) for c in px[x, y])


def pool(sheet, cx, cy, rx, ry, k):
    """A wash of light from a ceiling panel."""
    m = Image.new("L", sheet.size)
    d = ImageDraw.Draw(m)
    for i, a in enumerate((70, 140, 200)):
        d.ellipse([cx - rx + i * 9, cy - ry + i * 5, cx + rx - i * 9, cy + ry - i * 5], fill=a)
    m.paste(0, (0, 0, sheet.width, 66))
    sheet.paste(ImageEnhance.Brightness(sheet).enhance(k), (0, 0), m)


# ---------------------------------------------------------------- the three sheets
def dress_ward_hall(s, b):
    rng = random.Random(201)
    checker(s, b)
    # two guide lines: in from the north door (north-east corner, beside the ward door) along the hall
    line(s, b, [(276, 66), (276, 124), (40, 124)], TEAL)
    line(s, b, [(268, 66), (268, 116), (40, 116)], AMBER)
    bay(s, b, (78, 130, 250, 178), AMBER)
    scuffs(s, b, rng, 34, 36, 284, 96, 180)


def dress_vestibule(s, b):
    rng = random.Random(202)
    checker(s, b)
    line(s, b, [(32, 80), (128, 80)], TEAL)
    line(s, b, [(32, 88), (128, 88)], AMBER)
    mat(s, b, (48, 102, 112, 166), (150, 192, 202))                    # rug under the seats
    scuffs(s, b, rng, 10, 34, 126, 160, 180)


def dress_approach(s, b):
    rng = random.Random(203)
    checker(s, b)
    line(s, b, [(32, 116), (268, 116), (268, 66)], TEAL)
    line(s, b, [(32, 124), (276, 124), (276, 66)], AMBER)
    mat(s, b, (86, 100, 178, 178), (150, 192, 202))                    # the waiting area's rug
    scuffs(s, b, rng, 26, 36, 284, 130, 180)


# (sprite, x, feet, solid-base depth or 0)
ROOMS_SPEC = {
    "room_m02_ward_hall_art": {
        "base": "room_hospital_hall_ward", "key": "camp_t_ward_hall", "dress": dress_ward_hall, "lift": 1.14,
        "add": [("wall_clock1", 38, 46, 0), ("fire_extinguisher1", 128, 50, 0),
                ("sharps_bin1", 12, 124, 0), ("gloves_box1", 12, 96, 0),
                ("camp_t_screen", 34, 172, 10), ("camp_t_linen_skip", 79, 175, 12),
                ("oxygen_cylinder1", 116, 175, 10), ("camp_t_blanket_stool", 141, 175, 10),
                ("camp_t_linen_parked", 174, 172, 12), ("camp_t_plant", 258, 175, 10)],
    },
    "room_m02_ward_vestibule_art": {
        "base": "room_hospital_waiting_1x1gu", "key": "camp_t_vestibule", "dress": dress_vestibule, "lift": 1.145,
        "add": [("health_poster1", 12, 172, 0), ("health_poster3", 132, 172, 0)],
    },
    "room_m02_ward_approach_art": {
        "base": "room_hospital_hall_waiting", "key": "camp_t_approach", "dress": dress_approach, "lift": 1.19,
        "add": [("camp_t_coat", 280, 134, 0), ("camp_t_cups", 292, 90, 0),
                ("hospital_chair_north", 100, 178, 8), ("hospital_chair_north", 116, 178, 8),
                ("hospital_chair_north", 132, 178, 8), ("hospital_chair_north", 148, 178, 8),
                ("camp_t_table", 112, 146, 12), ("camp_t_balloon", 66, 162, 0),
                ("toy_box1", 176, 175, 10), ("camp_t_bead_table", 210, 172, 12)],
    },
}


def build(name, spec, ext):
    m = json.loads((ROOMS / f"{spec['base']}.{ext}").read_text())
    layers = {l["name"]: l for l in m["layers"]}
    kinds = sorted({a[0] for a in spec["add"]})
    tiles = []
    for i, k in enumerate(kinds):
        w, h = size_of(k)
        tiles.append({"id": i, "image": f"../{find(k)[1]}/{k}.png", "imagewidth": w, "imageheight": h})
    W, H = m["width"], m["height"]
    m["tilesets"].append({"columns": 0, "firstgid": PROP_GID, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
                          "margin": 0, "name": "objects/camp_t", "spacing": 0, "tilecount": len(tiles),
                          "tileheight": max(t["imageheight"] for t in tiles), "tiles": tiles,
                          "tilewidth": max(t["imagewidth"] for t in tiles)})
    m["tilesets"].append({"columns": W, "firstgid": SHEET_GID, "image": f"../art_holding/camp_t/{name}.png",
                          "imageheight": H * 32, "imagewidth": W * 32, "margin": 0, "name": spec["key"],
                          "spacing": 0, "tilecount": W * H, "tileheight": 32, "tilewidth": 32})
    layers["room"]["data"] = [SHEET_GID + i for i in range(W * H)]
    nid = max([m.get("nextobjectid", 1)] + [o["id"] + 1 for l in m["layers"] for o in l.get("objects", [])])
    for sprite, x, feet, depth in spec["add"]:
        w, h = size_of(sprite)
        layers["items"]["objects"].append({"id": nid, "name": "", "rotation": 0, "type": "", "visible": True,
                                           "gid": PROP_GID + kinds.index(sprite), "x": x, "y": feet, "width": w, "height": h})
        nid += 1
        if depth:
            layers["Object Layer 1"]["objects"].append(
                {"id": nid, "name": "collision", "rotation": 0, "type": "collision", "visible": True,
                 "x": x + 2, "y": feet - depth, "width": w - 4, "height": depth})
            nid += 1
    m["nextobjectid"] = nid
    return m


def hit(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def check(name, spec):
    m = json.loads((ROOMS / f"{spec['base']}.json").read_text())
    other = [(l["name"], o) for l in m["layers"] if l["name"] in ("items", "conditional_items")
             for o in l.get("objects", [])]
    for sprite, x, y, depth in spec["add"]:
        w, h = size_of(sprite)
        for layer, o in other:
            if hit((x, y - h, x + w, y), (o["x"], o["y"] - o["height"], o["x"] + o["width"], o["y"])):
                print(f"  {name}: {sprite}@{x},{y} overlaps {layer} id {o['id']} at {round(o['x'])},{round(o['y'])}")


def check_own(name, spec):
    boxes = [(s, x, y - size_of(s)[1], x + size_of(s)[0], y) for s, x, y, _ in spec["add"] if not s.startswith("hospital_chair")]
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            if hit(a[1:], b[1:]):
                print(f"  {name}: {a[0]}@{a[1]} overlaps {b[0]}@{b[1]}")


def main():
    overwrite, _ = map_guard.take_flag(sys.argv[1:])
    OUT.mkdir(parents=True, exist_ok=True)
    for name, spec in ROOMS_SPEC.items():
        check(name, spec)
        check_own(name, spec)
    if "--check" in sys.argv:
        return
    for spec in ROOMS_SPEC.values():
        for ext in ("json", "tmj"):
            map_guard.refuse_painted(ROOMS / f"{spec['base']}.{ext}", "objects/camp_t", spec["key"])
    left = []
    for name, spec in ROOMS_SPEC.items():
        m = json.loads((ROOMS / f"{spec['base']}.json").read_text())
        base = base_sheet(m)
        sheet = base.copy()
        spec["dress"](sheet, base)
        soft_shade(sheet, base)
        for x in range(96, sheet.width - 32, 128) if sheet.width > 160 else (80,):
            pool(sheet, x, 120, 54, 34, 1.06)
        sheet = ImageEnhance.Brightness(sheet).enhance(spec["lift"])     # pays back what the props darken
        maps = {ROOMS / f"{name}.{ext}": json.dumps(build(name, spec, ext), indent=1) + "\n" for ext in ("json", "tmj")}
        if map_guard.write_maps(name, maps, overwrite):
            sheet.save(OUT / f"{name}.png")                              # a kept map keeps its sheet
            print("built", name)
        else:
            left.append(name)
    map_guard.exit_if_left(left)


if __name__ == "__main__":
    main()
