#!/usr/bin/env python3
"""Art holding, batch camp_g: the intelligence analysis room. Seeded; nothing is resized.

  python3 scripts/room_gen/camp_g.py     # sprites, sheet, room_m08_intel_art.{json,tmj}

Built from room_hq_intel. Every map object keeps its id, position and collision; some only
change picture, and the new picture keeps the old base name (trailing digit changed) so
a scenario object still finds its slot. All new decoration is named camp_g_*, so no
scenario object can take one as its slot. Generated sources are in art_holding/camp_g/src."""
import json
import sys
import random
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public/break_escape/assets"
ROOMS = ASSETS / "rooms"
OUT = ASSETS / "art_holding/camp_g"
OBJ = OUT / "objects"
SRC = OUT / "src"
NAME = "room_m08_intel_art"
SHEET_KEY = "camp_g_intel_floor"
SHEET_GID, PROP_GID = 5000, 6000

INK = (22, 18, 20, 255)
GREEN = [(20, 40, 30), (34, 66, 48), (52, 92, 66), (80, 122, 88), (120, 156, 116)]
WALNUT = [(34, 20, 16), (58, 34, 24), (86, 50, 32), (116, 70, 42), (150, 96, 58)]
OXBLOOD = [(36, 14, 16), (66, 26, 28), (96, 38, 38), (128, 56, 50), (160, 82, 68)]


def rgba(c):
    return tuple(c) + (255,) if len(c) == 3 else tuple(c)


def load(path):
    return Image.open(path).convert("RGBA")


def obj_png(name):
    return load(ASSETS / "objects" / f"{name}.png")


def ramp(im, colours, pick, top=0):
    """Recolour the pixels `pick` accepts, by their brightness, onto a ramp."""
    out = im.copy()
    px = out.load()
    for y in range(top, out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            lum = (r * 3 + g * 6 + b) // 10
            if a and lum > 28 and pick(r, g, b):
                px[x, y] = colours[min(len(colours) - 1, (lum - 28) * len(colours) // 200)] + (a,)
    return out


def grey(r, g, b):
    return max(r, g, b) - min(r, g, b) < 34


# ---------------------------------------------------------------- repainted pictures

def sign():
    """A brass plate with an eye in a ring: the old sign spelt out a word."""
    im = Image.new("RGBA", (55, 11))
    d = ImageDraw.Draw(im)
    d.rectangle((9, 0, 45, 10), fill=rgba((60, 42, 22)))
    d.rectangle((10, 1, 44, 9), fill=rgba((170, 128, 62)))
    d.line((10, 1, 44, 1), fill=rgba((214, 176, 102)))
    d.line((10, 9, 44, 9), fill=rgba((122, 88, 42)))
    d.polygon([(21, 5), (24, 3), (30, 3), (33, 5), (30, 7), (24, 7)], outline=rgba((60, 42, 22)))
    d.rectangle((26, 4, 28, 6), fill=rgba((34, 66, 48)))
    for x in (13, 41):
        d.point((x, 5), fill=rgba((236, 208, 140)))
    return im


def whiteboard():
    """Diagrams only: boxes joined by lines, a ring of dots, a curve."""
    im = Image.new("RGBA", (62, 32))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 61, 31), fill=rgba((112, 92, 70)))
    d.rectangle((2, 2, 59, 27), fill=rgba((216, 214, 200)))
    d.line((2, 2, 59, 2), fill=rgba((188, 186, 174)))
    blue, red, black, green = (rgba(c) for c in ((52, 86, 150), (158, 62, 52), (52, 50, 54), (58, 116, 76)))
    for box, col in (((6, 6, 14, 11), blue), ((5, 18, 13, 23), blue), ((21, 12, 30, 18), black)):
        d.rectangle(box, outline=col)
    for a, b in (((15, 9), (20, 13)), ((14, 20), (20, 17)), ((31, 15), (37, 12))):
        d.line((a, b), fill=black)
    d.ellipse((37, 5, 49, 15), outline=green)
    for p in ((41, 9), (45, 11), (43, 7)):
        d.rectangle((p, (p[0] + 1, p[1] + 1)), fill=red)
    d.line((34, 17, 34, 24, 55, 24), fill=black)
    d.line((35, 23, 40, 22, 44, 19, 49, 20, 54, 17), fill=blue)
    d.line((52, 7, 56, 7), fill=black)
    d.line((52, 10, 55, 10), fill=black)
    d.rectangle((0, 28, 61, 29), fill=rgba((150, 126, 96)))
    for x, col in ((10, red), (16, blue), (22, green)):
        d.line((x, 28, x + 3, 28), fill=col)
    return im


def wall_map():
    """The old screen map as a paper one in a wooden frame."""
    old = obj_png("threat_map1")
    out = old.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            if x < 3 or y < 3 or x >= out.width - 3 or y >= out.height - 3:
                lum = (r + g + b) // 3
                px[x, y] = WALNUT[1 if lum < 40 else 3] + (a,)
            elif r > 120 and r > g + 40:
                px[x, y] = (150, 52, 44, a)          # string
            elif g > 70 and g >= r + 20 and b < 140:
                px[x, y] = (150, 138, 88, a)         # land
            else:
                px[x, y] = (214, 196, 154, a) if (x + y * 3) % 7 else (206, 188, 146, a)
    d = ImageDraw.Draw(out)
    for x, y, c in ((12, 12, (44, 92, 140)), (24, 9, (176, 54, 46)), (34, 15, (196, 150, 50))):
        d.rectangle((x, y, x + 1, y + 1), fill=rgba(c))
    return out


def console():
    """Same console on a walnut bench, its grey casing warmed."""
    old = obj_png("hq_console1")
    warm = ramp(old, [(36, 30, 28), (56, 48, 42), (84, 72, 60), (118, 102, 84), (168, 150, 122)], grey)
    bench = ramp(old, WALNUT, grey)
    warm.paste(bench.crop((0, 24, warm.width, warm.height)), (0, 24))
    return warm


def cabinet():
    """Green steel, with the middle drawer pulled open."""
    im = ramp(obj_png("qdc_filing_steel1"), GREEN, grey)
    w = im.width
    front = im.crop((2, 16, w - 2, 30))
    d = ImageDraw.Draw(im)
    d.rectangle((3, 16, w - 4, 24), fill=rgba((14, 22, 18)))
    for x, col in ((5, (196, 164, 104)), (10, (214, 196, 154)), (15, (178, 142, 90)), (20, (206, 184, 138))):
        d.rectangle((x, 19, min(x + 3, w - 5), 23), fill=rgba(col))
        d.line((x, 18, x + 1, 18), fill=rgba(col))
    im.alpha_composite(front, (2, 23))
    d = ImageDraw.Draw(im)
    d.rectangle((1, 23, w - 2, 36), outline=INK)
    d.line((2, 37, w - 3, 37), fill=rgba((14, 22, 18)))
    return im


def desk():
    """Walnut with a green leather top; same 50 x 41 canvas as the old desk."""
    old = load(ASSETS / "tables/smalldesk1.png")
    im = ramp(old, WALNUT, lambda r, g, b: True)
    d = ImageDraw.Draw(im)
    d.rectangle((5, 5, 44, 22), fill=rgba(GREEN[1]))
    d.rectangle((6, 6, 43, 21), fill=rgba(GREEN[2]))
    d.rectangle((4, 4, 45, 23), outline=rgba((168, 128, 62)))
    im.alpha_composite(green_lamp(), (30, 11))    # front right, clear of the laptop slot
    return im


def chair():
    return ramp(obj_png("hq_intel_chair_n1"), OXBLOOD, lambda r, g, b: True)


# ---------------------------------------------------------------- new pieces

def green_lamp():
    im = Image.new("RGBA", (13, 14))
    d = ImageDraw.Draw(im)
    d.rectangle((2, 0, 10, 0), fill=INK)
    d.rectangle((1, 1, 11, 4), fill=rgba((46, 122, 78)), outline=INK)
    d.line((3, 2, 6, 2), fill=rgba((132, 200, 140)))
    d.line((2, 5, 10, 5), fill=rgba((255, 224, 150)))
    d.line((6, 6, 6, 10), fill=rgba((176, 134, 60)))
    d.line((7, 6, 7, 10), fill=rgba((108, 78, 36)))
    d.rectangle((3, 11, 9, 13), fill=rgba((168, 126, 56)), outline=INK)
    return im


def tea():
    """A cup of tea gone cold: skin on top, no steam."""
    im = Image.new("RGBA", (8, 7))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 1, 5, 6), fill=rgba((214, 208, 192)), outline=INK)
    d.line((1, 1, 4, 1), fill=rgba((134, 96, 60)))
    d.line((1, 4, 4, 4), fill=rgba((70, 104, 140)))
    d.line((6, 2, 7, 3), fill=INK)
    d.line((6, 5, 7, 4), fill=INK)
    return im


def cactus():
    """Small enough for one hand."""
    im = Image.new("RGBA", (9, 12))
    d = ImageDraw.Draw(im)
    d.rectangle((2, 0, 5, 7), fill=rgba((72, 128, 74)), outline=INK)
    d.line((3, 1, 3, 6), fill=rgba((126, 176, 108)))
    d.point([(1, 3), (6, 2), (6, 5), (1, 5)], fill=rgba((214, 214, 180)))
    d.rectangle((0, 7, 7, 8), fill=rgba((186, 104, 66)), outline=INK)
    d.rectangle((1, 9, 6, 11), fill=rgba((150, 78, 48)), outline=INK)
    return im


def photo_string():
    """Five pinned snapshots of places, joined with red string."""
    im = Image.new("RGBA", (62, 13))
    d = ImageDraw.Draw(im)
    skies = [(128, 150, 170), (168, 140, 112), (108, 126, 120), (146, 148, 160), (172, 156, 128)]
    lands = [(70, 86, 62), (96, 72, 56), (50, 74, 82), (82, 78, 88), (108, 96, 60)]
    pins = []
    for i, (x, y) in enumerate(((0, 1), (13, 3), (26, 0), (39, 2), (51, 1))):
        d.rectangle((x, y, x + 10, y + 9), fill=rgba((226, 220, 204)), outline=INK)
        d.rectangle((x + 1, y + 1, x + 9, y + 7), fill=rgba(skies[i]))
        hill = [(x + 1, y + 7), (x + 1, y + 5 + i % 2), (x + 4 + i % 3, y + 3 + i % 2), (x + 9, y + 6), (x + 9, y + 7)]
        d.polygon(hill, fill=rgba(lands[i]))
        pins.append((x + 5, y + 1))
    d.line(pins, fill=rgba((164, 46, 40)))
    for x, y in pins:
        d.rectangle((x - 1, y - 1, x, y), fill=rgba((204, 162, 62)))
    return im


def src(name):
    im = load(SRC / f"{name}.png")
    return im.crop(im.getbbox())


def put(canvas, im, x, feet):
    canvas.alpha_composite(im, (x, feet - im.height))


def chart_table():
    table = src("table9")
    out = Image.new("RGBA", (table.width, table.height + 4))
    put(out, table, 0, out.height)
    put(out, green_lamp(), 7, 18)
    put(out, tea(), 44, 27)
    return out


def sprites():
    OBJ.mkdir(parents=True, exist_ok=True)
    made = {
        "hq_console9": console(), "qdc_filing_steel9": cabinet(), "smalldesk9": desk(),
        "hq_intel_chair_n9": chair(), "camp_g_photo_string": photo_string(),
        "camp_g_chart_table": chart_table(),    # no "lamp" in the key: that emitter washed the maps out
    }
    for name, source in FROM_SRC.items():
        im = src(source)
        if name in TOPPED:
            what, x, feet = TOPPED[name]
            extra = {"tea": tea, "cactus": cactus}[what]()
            rise = max(0, extra.height - feet)
            canvas = Image.new("RGBA", (im.width, im.height + rise))
            put(canvas, im, 0, canvas.height)
            put(canvas, extra, x, feet + rise)
            im = canvas
        made[name] = im
    for name, im in made.items():
        im.save(OBJ / f"{name}.png")


# generated floor pieces: sprite name -> source file; TOPPED bakes a small thing on top
FROM_SRC = {"camp_g_cardigan_seat": "cardigan", "camp_g_box_stack": "boxes_tall", "camp_g_map_rolls": "maps",
            "camp_g_projector": "projector", "camp_g_boxes_low": "boxes_low"}
# sprite -> (small thing, x in the sprite, feet y in the sprite; negative stands proud of the top)
TOPPED = {"camp_g_box_stack": ("tea", 11, 9), "camp_g_boxes_low": ("cactus", 7, 8)}


def sheet():
    """The repainted shell laid back into the 320 x 320 sheet, with a rug and shade."""
    shell = load(SRC / "shell_g1.png")
    # camp_j: lit, the room must be no darker than the one it replaces
    shell = Image.merge("RGBA", [c.point(lambda v: min(255, int(v * 1.28 + 9))) if i < 3 else c
                                 for i, c in enumerate(shell.split())])
    rng = random.Random(8)
    over = Image.new("RGBA", shell.size)
    d = ImageDraw.Draw(over)
    x0, y0, x1, y1 = 106, 112, 214, 172
    d.rectangle((x0, y0, x1, y1), fill=rgba((92, 34, 34)))
    d.rectangle((x0 + 2, y0 + 2, x1 - 2, y1 - 2), outline=rgba((176, 138, 78)))
    d.rectangle((x0 + 6, y0 + 6, x1 - 6, y1 - 6), outline=rgba((38, 66, 52)))
    for x in range(x0 + 14, x1 - 12, 16):
        cy = (y0 + y1) // 2
        d.polygon([(x, cy - 6), (x + 6, cy), (x, cy + 6), (x - 6, cy)], fill=rgba((118, 52, 44)),
                  outline=rgba((150, 112, 66)))
    for _ in range(420):
        x, y = rng.randrange(x0 + 1, x1), rng.randrange(y0 + 1, y1)
        d.point((x, y), fill=(0, 0, 0, 50) if rng.random() < 0.6 else (255, 220, 180, 30))
    for y in range(y0 + 1, y1, 3):
        d.point((x0 - 1, y), fill=rgba((176, 138, 78)))
        d.point((x1 + 1, y), fill=rgba((176, 138, 78)))
    # quieten the parquet towards the walls
    for k, a in enumerate((70, 52, 36, 22, 10)):
        d.line((14 + k, 64, 14 + k, 185), fill=(10, 6, 8, a))
        d.line((305 - k, 64, 305 - k, 185), fill=(10, 6, 8, a))
        d.line((19, 64 + k, 300, 64 + k), fill=(10, 6, 8, a))
    shell.alpha_composite(over)
    out = Image.new("RGBA", (320, 320))
    out.paste(shell.crop((0, 0, 320, 160)), (0, 0))
    out.paste(shell.crop((0, 160, 320, 192)), (0, 288))
    (OUT / "intel").mkdir(parents=True, exist_ok=True)
    out.save(OUT / "intel" / f"{NAME}.png")


# map object id -> repainted sprite (position, size fields and collision stay as they are)
# camp_j: the sign (1), tactical board (7) and threat map (8) keep their original pictures: what they
# say or show may be a clue in the mission.
SWAP = {4: "hq_console9", 6: "hq_intel_chair_n9", 9: "smalldesk9", 12: "qdc_filing_steel9"}
T, I = "table_items", "items"
# sprite, x, feet y, layer
ADD = [
    ("camp_g_photo_string", 138, 23, I),
    ("camp_g_chart_table", 138, 108, I),
    ("camp_g_cardigan_seat", 112, 179, I),     # x 96 up: clear of a south door on the left
    ("camp_g_box_stack", 122, 142, I),     # right of the console chair
    ("camp_g_map_rolls", 186, 142, I),
    ("camp_g_boxes_low", 215, 142, I),         # x below 256: clear of a south door on the right
    ("camp_g_projector", 160, 178, I),
]
# floor things get a base box: sprite -> box height
SOLID = {"camp_g_chart_table": 14, "camp_g_cardigan_seat": 8, "camp_g_box_stack": 12, "camp_g_map_rolls": 10,
         "camp_g_projector": 10, "camp_g_boxes_low": 12}


def build(ext):
    m = json.loads((ROOMS / f"room_hq_intel.{ext}").read_text())
    layers = {l["name"]: l for l in m["layers"]}
    kinds = sorted(set(SWAP.values()) | {a[0] for a in ADD})
    size, tiles = {}, []
    for i, k in enumerate(kinds):
        with Image.open(OBJ / f"{k}.png") as im:
            size[k] = im.size
        tiles.append({"id": i, "image": f"../art_holding/camp_g/objects/{k}.png",
                      "imagewidth": size[k][0], "imageheight": size[k][1]})
    m["tilesets"].append({"columns": 0, "firstgid": PROP_GID, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
                          "margin": 0, "name": "objects/camp_g", "spacing": 0, "tilecount": len(tiles),
                          "tileheight": max(t["imageheight"] for t in tiles), "tiles": tiles,
                          "tilewidth": max(t["imagewidth"] for t in tiles)})
    m["tilesets"].append({"columns": 10, "firstgid": SHEET_GID, "image": f"../art_holding/camp_g/intel/{NAME}.png",
                          "imageheight": 320, "imagewidth": 320, "margin": 0, "name": SHEET_KEY, "spacing": 0,
                          "tilecount": 100, "tileheight": 32, "tilewidth": 32})
    # same cells as before: rows 0-4 and row 9 of the sheet
    old_first = next(t["firstgid"] for t in m["tilesets"] if t.get("name") == "room_hq_intel")
    layers["room"]["data"] = [SHEET_GID + (g - old_first) if g else 0 for g in layers["room"]["data"]]

    by_id = {o["id"]: o for l in m["layers"] for o in l.get("objects", [])}
    for oid, sprite in SWAP.items():
        by_id[oid]["gid"] = PROP_GID + kinds.index(sprite)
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
            d = SOLID[sprite]
            layers["Object Layer 1"]["objects"].append(
                obj(name="collision", type="collision", x=x + 2, y=y - d, width=w - 4, height=d))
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
    refuse_if_base_painted("room_hq_intel", SHEET_KEY)
    sprites()
    sheet()
    for ext in ("json", "tmj"):
        if (ROOMS / f"room_hq_intel.{ext}").exists():
            (ROOMS / f"{NAME}.{ext}").write_text(json.dumps(build(ext), indent=1) + "\n")
    print("built", NAME)


if __name__ == "__main__":
    main()
