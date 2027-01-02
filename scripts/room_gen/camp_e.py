#!/usr/bin/env python3
"""Art holding, batch camp_e: the SAFETYNET operations floor at night. Seeded; nothing is resized.

  python3 scripts/room_gen/camp_e.py     # sprites, sheet, room_hq_ops_art.{json,tmj}

Built from room_hq_ops, which is left alone. Every object, table, item and collision keeps its
id and position. Four pictures change (three desks, one task chair); the rest is new decoration,
all keyed camp_e_* so no scenario object type can claim it. Generated sources (shell, grid picks)
are in art_holding/camp_e/src."""
import json
import sys
import random
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public/break_escape/assets"
ROOMS = ASSETS / "rooms"
OUT = ASSETS / "art_holding/camp_e"
OBJ = OUT / "objects"
NAME = "room_hq_ops_art"
SHEET_KEY = "camp_e_ops_floor"
SHEET_GID, PROP_GID = 5000, 6000


def old(name):
    return Image.open(ASSETS / "objects" / f"{name}.png").convert("RGBA")


def src(name):
    im = Image.open(OUT / "src" / f"{name}.png").convert("RGBA")
    return im.crop(im.getbbox())


def save(im, key):
    im.save(OBJ / f"{key}.png")


def new(w, h):
    im = Image.new("RGBA", (w, h))
    return im, ImageDraw.Draw(im)


# ---------------------------------------------------------------- sprites

def desk(name):
    """The pale zds desk as a dark night-shift desk, same canvas."""
    im = old(name)
    px = im.load()
    rng = random.Random(len(name) + im.width)
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            lum = (r + g + b) // 3
            if lum > 140:                       # the top
                v = rng.choice((0, 0, 0, 3, -3))
                if y % 5 == 4:
                    v -= 4
                px[x, y] = (128 + v, 140 + v, 174 + v, a)
            else:                               # frame, legs, drawers
                px[x, y] = (r * 9 // 10, g * 9 // 10, b, a)
    d = ImageDraw.Draw(im)
    top = max(y for y in range(im.height) if px[im.width // 2, y][:3][2] >= 90 and px[im.width // 2, y][3])
    d.line([0, 0, im.width - 1, 0], fill=(182, 204, 240, 255))
    d.line([0, top, im.width - 1, top], fill=(116, 150, 204, 255))
    d.line([0, top + 1, im.width - 1, top + 1], fill=(26, 28, 40, 255))
    return im


def lit(size, box, seed):
    """Screen contents only, on the PC's own canvas: bars, a trace, a dot map. No letters.
    Placed 1 px below the PC so it draws over it, so `box` is 1 px above the screen."""
    im, d = new(*size)
    x0, y0, x1, y1 = box
    rng = random.Random(seed)
    d.rectangle(box, fill=(38, 82, 140))
    d.line([x0, y0, x1, y0], fill=(150, 210, 255))
    for y in range(y0 + 2, y1, 2):
        a = x0 + 1 + rng.randrange(0, 3)
        d.line([a, y, min(x1 - 1, a + rng.randrange(3, (x1 - x0) - 2)), y], fill=rng.choice(((140, 200, 250), (196, 232, 255))))
    for _ in range((x1 - x0) // 3):
        d.point((rng.randrange(x0 + 1, x1), rng.randrange(y0 + 1, y1)), fill=(224, 244, 255))
    return im


def glass(w, h):
    """A low glass partition: aluminium posts and rails, a faint pane, two glints."""
    im, d = new(w, h)
    d.rectangle([1, 2, w - 2, h - 5], fill=(150, 196, 232, 52))
    d.rectangle([1, h // 2, w - 2, h // 2 + 5], fill=(206, 230, 250, 62))        # frosted band
    for x0 in (7, w - 19):
        d.line([x0, h - 8, x0 + 10, 4], fill=(226, 242, 255, 110))
        d.line([x0 + 4, h - 8, x0 + 14, 4], fill=(226, 242, 255, 60))
    d.line([0, 1, w - 1, 1], fill=(178, 190, 212, 255))
    d.line([0, 2, w - 1, 2], fill=(94, 104, 128, 255))
    d.line([0, h - 5, w - 1, h - 5], fill=(104, 114, 138, 255))
    for x in (0, w // 2 - 1, w - 2):
        d.rectangle([x, 0, x + 1, h - 1], fill=(128, 140, 166, 255))
        d.line([x, 0, x, h - 1], fill=(176, 188, 210, 255))
        d.rectangle([x - 2, h - 2, x + 3, h - 1], fill=(62, 68, 88, 255))
    return im


def doughnuts():
    """An open box, four left out of six."""
    im, d = new(17, 14)
    d.rectangle([1, 0, 15, 5], fill=(198, 206, 222), outline=(40, 40, 56))        # lid
    d.rectangle([0, 5, 16, 13], fill=(226, 230, 240), outline=(40, 40, 56))
    d.line([1, 12, 15, 12], fill=(170, 176, 196))
    for x, y, c in ((2, 6, (232, 122, 150)), (7, 6, (110, 70, 52)), (12, 6, (214, 160, 92)), (7, 9, (232, 122, 150))):
        d.rectangle([x, y, x + 2, y + 2], fill=c)
        d.point((x + 1, y + 1), fill=(96, 72, 66))
    return im


def cup(band, lid=(232, 236, 244)):
    im, d = new(7, 10)
    d.rectangle([0, 1, 6, 2], fill=lid, outline=(36, 36, 52))
    d.rectangle([1, 3, 5, 9], fill=(214, 218, 230), outline=(36, 36, 52))
    d.rectangle([2, 5, 4, 6], fill=band)
    d.line([2, 0, 4, 0], fill=(36, 36, 52))
    return im


def stickies(seed):
    im, d = new(12, 8)
    rng = random.Random(seed)
    for x, y in ((0, 1), (4, 3), (8, 0)):
        c = rng.choice(((246, 214, 96), (246, 214, 96), (240, 132, 158), (130, 208, 190)))
        d.rectangle([x, y, x + 3, y + 4], fill=c)
        d.line([x, y + 4, x + 3, y + 4], fill=tuple(v * 6 // 10 for v in c))
        d.line([x + 1, y + 2, x + 2, y + 2], fill=tuple(v * 5 // 10 for v in c))
    return im


def printout(seed, w=15, h=10):
    """A couple of loose sheets lying flat, lines and a little chart, no letters."""
    im, d = new(w, h)
    rng = random.Random(seed)
    d.polygon([(0, 2), (w - 5, 0), (w - 3, h - 3), (2, h - 1)], fill=(178, 188, 210), outline=(70, 76, 100))
    d.rectangle([3, 1, w - 1, h - 2], fill=(226, 232, 244), outline=(70, 76, 100))
    for y in range(3, h - 3, 2):
        d.line([5, y, 5 + rng.randrange(4, w - 8), y], fill=(130, 140, 170))
    d.rectangle([w - 5, h - 5, w - 3, h - 4], fill=(100, 150, 210))
    return im


def bin_full():
    im, d = new(15, 19)
    d.polygon([(1, 5), (13, 5), (11, 18), (3, 18)], fill=(58, 66, 90), outline=(24, 26, 40))
    for x in (4, 7, 10):
        d.line([x, 7, x, 16], fill=(88, 98, 126))
    d.line([1, 5, 13, 5], fill=(140, 152, 182))
    for x, y in ((2, 2), (6, 0), (9, 2)):                                  # crumpled paper and a can
        d.ellipse([x, y, x + 4, y + 4], fill=(216, 222, 236), outline=(80, 86, 112))
    d.rectangle([11, 1, 13, 5], fill=(206, 70, 70), outline=(30, 30, 46))
    return im


def sprites():
    OBJ.mkdir(parents=True, exist_ok=True)
    save(desk("zds_desk1"), "camp_e_desk_long")
    save(desk("zds_desk3"), "camp_e_desk_short")
    # the pushed-aside task chair with a jacket over its back; same canvas, same feet
    jacket = src("jacket_chair").transpose(Image.FLIP_LEFT_RIGHT)          # back to the east, like the chair it replaces
    chair = Image.new("RGBA", (20, 35))
    chair.alpha_composite(jacket, ((20 - jacket.width) // 2, 35 - jacket.height))
    lift = chair.point([min(255, v * 3 // 2 + 6) for v in range(256)] * 3 + list(range(256)))   # read in the dark
    save(lift, "camp_e_chair_jacket")
    # lit screens laid over the PC sprites, which keep their keys (a scenario pc claims them by name)
    save(lit((34, 22), (4, 1, 16, 9), 4), "camp_e_lit8")
    save(lit((31, 24), (5, 1, 25, 12), 12), "camp_e_lit12")
    for key, name in (("camp_e_screen1", "screen_a"), ("camp_e_screen2", "screen_b")):
        s = src(name)
        save(s.crop((0, 0, s.width, 21)).crop(s.crop((0, 0, s.width, 21)).getbbox()), key)   # monitor and foot, no keyboard
    save(src("balloon").point([min(255, v * 5 // 4 + 8) for v in range(256)] * 3 + list(range(256))), "camp_e_balloon")
    save(glass(44, 32), "camp_e_glass_w")
    save(glass(48, 26), "camp_e_glass_e")
    # save(doughnuts(), "camp_e_doughnuts")  # redrawn by hand: keep the PNG
    save(cup((150, 100, 70)), "camp_e_cup_a")
    save(cup((86, 120, 180), (44, 48, 66)), "camp_e_cup_b")
    save(stickies(3), "camp_e_stickies_a")
    save(stickies(11), "camp_e_stickies_b")
    save(printout(2), "camp_e_printout_a")
    # save(printout(9, 17, 11), "camp_e_printout_b")  # redrawn by hand: keep the PNG
    save(bin_full(), "camp_e_bin")
    for key, name in (("camp_e_headphones", "office-misc-headphones"), ("camp_e_plant", "wilted_plant1"),
                      ("camp_e_cables", "cable_tangle1"), ("camp_e_tray", "m01_paper_tray1")):
        save(old(name), key)
    for key, name in (("camp_e_mug_red", "mug_red"), ("camp_e_mug_white", "mug_white"), ("camp_e_mug_blue", "mug_blue")):
        im = Image.open(ASSETS / "art_holding/common/objects" / f"{name}.png").convert("RGBA")
        save(im.crop(im.getbbox()), key)


# ---------------------------------------------------------------- the sheet

def video_wall(d, rng):
    """A big dark display behind the existing wall panels: an abstract map, no lettering."""
    x0, y0, x1, y1 = 69, 3, 251, 59
    d.rectangle([x0, y0, x1, y1], fill=(10, 13, 24), outline=(96, 108, 140))
    d.rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 2], fill=(14, 30, 58))
    for x in range(x0 + 6, x1 - 2, 12):
        d.line([x, y0 + 2, x, y1 - 2], fill=(22, 42, 76))
    for y in range(y0 + 7, y1 - 2, 8):
        d.line([x0 + 2, y, x1 - 2, y], fill=(22, 42, 76))
    for cx, cy, rx, ry in ((84, 14, 12, 8), (98, 30, 6, 9), (128, 11, 16, 6), (150, 17, 9, 7), (184, 10, 26, 7),
                           (216, 14, 14, 9), (236, 40, 10, 8), (90, 50, 9, 4), (205, 56, 18, 3)):
        for y in range(cy - ry, cy + ry, 2):
            for x in range(cx - rx, cx + rx, 2):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1 + rng.uniform(-0.45, 0.2):
                    if x0 + 2 < x < x1 - 3 and y0 + 2 < y < y1 - 3:
                        d.point((x, y), fill=rng.choice(((66, 130, 200), (82, 156, 220), (50, 104, 170))))
    for a, b, lift in (((86, 14), (150, 17), 9), ((150, 17), (216, 13), 8), ((128, 11), (184, 8), 4), ((216, 14), (238, 40), 2)):
        pts = []
        for i in range(21):
            t = i / 20
            pts.append((a[0] + (b[0] - a[0]) * t, max(y0 + 3, a[1] + (b[1] - a[1]) * t - lift * 4 * t * (1 - t))))
        d.line(pts, fill=(112, 190, 240))
        for px, py in (a, b):
            d.rectangle([px - 1, py - 1, px + 1, py + 1], fill=(198, 240, 255))
    d.line([x0 + 2, y1 + 1, x1 - 2, y1 + 1], fill=(74, 140, 220))          # light spilling under the frame


def cable(d, pts):
    """A floor cable cover with two leads showing where it ends."""
    d.line(pts, fill=(20, 22, 34), width=4, joint="curve")
    d.line([(x, y - 1) for x, y in pts], fill=(66, 72, 94), width=1)
    x, y = pts[-1]
    d.line([x, y, x + 3, y - 3], fill=(58, 118, 190))
    d.line([x, y + 1, x + 4, y + 1], fill=(20, 22, 34))


def sheet():
    out = Image.open(OUT / "src/shell.png").convert("RGB")
    # camp_j: lit, the room must be no darker than the one it replaces; blue lifted most
    out = out.point([min(255, int(v * gain + lift)) for gain, lift in ((1.32, 10), (1.34, 12), (1.36, 18)) for v in range(256)])
    d, rng = ImageDraw.Draw(out), random.Random(8)
    video_wall(d, rng)
    cable(d, [(204, 208), (232, 208), (232, 170), (238, 166)])             # desk pit to the analyst's desk
    cable(d, [(204, 214), (222, 224), (222, 246), (250, 250), (284, 250)]) # out to the east wall
    cable(d, [(129, 206), (122, 214), (122, 250), (100, 258), (84, 274)])  # hot desk, south-west
    cable(d, [(204, 176), (212, 166), (212, 112), (220, 104)])             # up to the copier
    # soft pools of blue screen light on the carpet in front of each desk
    glow = Image.new("L", out.size, 0)
    g = ImageDraw.Draw(glow)
    for box, v in (((126, 204, 208, 230), 34), ((232, 162, 292, 188), 30), ((126, 246, 208, 272), 26),
                   ((76, 2, 244, 92), 0)):
        if v:
            g.ellipse(box, fill=v)
    out = Image.composite(Image.new("RGB", out.size, (108, 170, 240)), out, glow)
    d = ImageDraw.Draw(out)
    for _ in range(70):                                                    # scuffs and crumbs
        x, y = rng.randrange(80, 284), rng.randrange(130, 306)
        d.point((x, y), fill=rng.choice(((30, 34, 56), (96, 104, 134))))
    for x, y in ((214, 188), (100, 262)):                                  # old coffee rings on the carpet
        d.ellipse([x, y, x + 7, y + 4], outline=(46, 40, 52))
    (OUT / "rooms").mkdir(parents=True, exist_ok=True)
    out.save(OUT / "rooms" / f"{NAME}.png")


# ---------------------------------------------------------------- the map

SWAP = {7: "camp_e_desk_long", 12: "camp_e_desk_long", 10: "camp_e_desk_short", 9: "camp_e_chair_jacket"}
T, I = "table_items", "items"
WEST_CHAIR = "chair-grey-2-rotate7"                          # existing art, side view facing east
WEST_CHAIRS = {21: (96, 206), 20: (96, 250)}                 # map object id -> left x, bottom y
ADD = [  # sprite, left x, bottom y, layer
    ("camp_e_lit8", 127, 186, T), ("camp_e_lit8", 149, 186, T), ("camp_e_lit8", 171, 186, T),
    ("camp_e_lit12", 131, 230, T), ("camp_e_lit12", 166, 230, T), ("camp_e_lit12", 239, 146, T),
    # the analyst's desk (east): a second screen on the right, coffee and notes
    ("camp_e_screen2", 262, 137, T),
    ("camp_e_mug_white", 237, 149, T),
    ("camp_e_stickies_a", 252, 149, T),
    ("camp_e_headphones", 271, 149, T),
    # the middle desk
    ("camp_e_mug_red", 140, 189, T),
    ("camp_e_stickies_b", 156, 189, T),
    ("camp_e_printout_a", 172, 190, T),
    ("camp_e_cup_a", 196, 188, T),
    # the stood-down hot desk: somebody's birthday
    ("camp_e_doughnuts", 150, 234, T),
    ("camp_e_printout_b", 128, 233, T),
    ("camp_e_cup_b", 171, 232, T),
    ("camp_e_mug_blue", 180, 232, T),
    ("camp_e_plant", 192, 228, T),
    # on the copier's feed tray and the floor
    ("camp_e_bin", 192, 120, I),
    ("camp_e_printout_a", 208, 122, I),
    ("camp_e_printout_b", 96, 250, I),
    ("camp_e_cables", 262, 254, I),
]
# standing things that get a base box: sprite -> (inset, height)
SOLID = {"camp_e_glass_w": (0, 6), "camp_e_glass_e": (0, 6)}


def build(ext):
    m = json.loads((ROOMS / f"room_hq_ops.{ext}").read_text())
    layers = {l["name"]: l for l in m["layers"]}
    kinds = sorted(set(SWAP.values()) | {a[0] for a in ADD})
    size, tiles = {}, []
    for i, k in enumerate(kinds):
        with Image.open(OBJ / f"{k}.png") as im:
            size[k] = im.size
        tiles.append({"id": i, "image": f"../art_holding/camp_e/objects/{k}.png",
                      "imagewidth": size[k][0], "imageheight": size[k][1]})
    m["tilesets"].append({"columns": 0, "firstgid": PROP_GID, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
                          "margin": 0, "name": "objects/camp_e", "spacing": 0, "tilecount": len(tiles),
                          "tileheight": max(t["imageheight"] for t in tiles), "tiles": tiles,
                          "tilewidth": max(t["imagewidth"] for t in tiles)})
    m["tilesets"].append({"columns": 10, "firstgid": SHEET_GID, "image": f"../art_holding/camp_e/rooms/{NAME}.png",
                          "imageheight": 320, "imagewidth": 320, "margin": 0, "name": SHEET_KEY, "spacing": 0,
                          "tilecount": 100, "tileheight": 32, "tilewidth": 32})
    layers["room"]["data"] = [SHEET_GID + i for i in range(100)]

    # room_hq_ops' office-misc-cup3 (id 8) is left out: every office-misc-cup* in a map is a working drink
    layers[T]["objects"] = [o for o in layers[T]["objects"] if o["id"] != 8]
    by_id = {o["id"]: o for l in m["layers"] for o in l.get("objects", [])}
    for oid, sprite in SWAP.items():
        o = by_id[oid]
        assert (o["width"], o["height"]) == size[sprite], (oid, sprite, size[sprite])
        o["gid"] = PROP_GID + kinds.index(sprite)
    # camp_j: the two big black chairs on the west become small grey office chairs facing east, at
    # their desks. The key is a swivel-chair frame, so they still turn, roll and seat people.
    chair = len(kinds)
    tiles_set = m["tilesets"][-2]
    tiles_set["tiles"].append({"id": chair, "image": f"../objects/{WEST_CHAIR}.png", "imagewidth": 40, "imageheight": 40})
    tiles_set["tilecount"] += 1
    for oid, (x, y) in WEST_CHAIRS.items():
        by_id[oid].update(gid=PROP_GID + chair, x=x, y=y, width=40, height=40)
    nid = max([m.get("nextobjectid", 1)] + [i + 1 for i in by_id])

    def obj(**kw):
        nonlocal nid
        o = {"id": nid, "name": "", "rotation": 0, "type": "", "visible": True, **kw}
        nid += 1
        return o

    for sprite, x, y, layer in ADD:
        w, h = size[sprite]
        layers[layer]["objects"].append(obj(gid=PROP_GID + kinds.index(sprite), x=x, y=y, width=w, height=h))
        if sprite in SOLID:
            inset, depth = SOLID[sprite]
            layers["Object Layer 1"]["objects"].append(
                obj(name="collision", type="collision", x=x + inset, y=y - depth, width=w - 2 * inset, height=depth))
    m["nextobjectid"] = nid
    return m


def refuse_if_base_painted(base, key):
    """The live map {base} now IS this painting (m08 took it under its own map name), so a rerun would lay a second
    painting over the first and overwrite hand edits. Refuse; rebuild the _art map from the saved pre-paint base instead."""
    for ext in ("json", "tmj"):
        p = ROOMS / f"{base}.{ext}"
        if p.exists() and any(t.get("name") == key for t in json.loads(p.read_text()).get("tilesets", [])):
            sys.exit(f"refusing: {p.name} already draws {key} (it is the painted room now); nothing written")


def main():
    refuse_if_base_painted("room_hq_ops", SHEET_KEY)
    sprites()
    sheet()
    for ext in ("json", "tmj"):
        (ROOMS / f"{NAME}.{ext}").write_text(json.dumps(build(ext), indent=1) + "\n")
    print("built", NAME)


if __name__ == "__main__":
    main()
