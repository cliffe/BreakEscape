#!/usr/bin/env python3
"""Art holding, batch camp_m: mission 3's main hallway (door on every side). Seeded; nothing resized, nothing bought.

  python3 scripts/room_gen/camp_m.py

room_zds_hall_art, built from room_zds_hall (left untouched). The sheet starts from art_holding/camp_m/src/shell_g1.png. Map decor ids 2 to 5 keep their ids, names and
images, and only move; the threat map (id 1) is left out, so nothing hangs over the window. The bottom 64 px is hidden by a room to the south, so everything sits in y <= 128.
North doors are x 32-64 and 256-288, east and west doors rows y 64-96, so props stay in x 66-254 (back wall)
and x 96-224 (front row)."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageStat

sys.path.insert(0, str(Path(__file__).resolve().parent))
import map_guard  # noqa: E402

ASSETS = Path(__file__).resolve().parents[2] / "public/break_escape/assets"
ROOMS = ASSETS / "rooms"
OUT = ASSETS / "art_holding/camp_m"
OBJ = OUT / "objects"
NAME = "room_zds_hall_art"
KEY = "camp_m_zds_hall"
PROP_GID = 6000


def sheet():
    """The PixelLab shell (one edit_image of the earlier scripted sheet, seed 1) at its own darker tones, with
    contact shadows under the furniture."""
    shell = Image.open(OUT / "src/shell_g1.png").convert("RGB")
    out = Image.open(ASSETS / "tiles/rooms/room_zds_hall.png").convert("RGBA")
    out.paste(shell, (0, 0))

    shade = Image.new("RGBA", out.size)
    d = ImageDraw.Draw(shade)
    feet_boxes = [(x, feet, size_and_dir(k)[0][0]) for k, x, feet, *depth in ADD if depth]
    for x, feet, w in feet_boxes + [(COOLER[0], COOLER[1], 24), (FIG[0] + 6, FIG[1], 20)]:
        d.ellipse([x - 1, feet - 5, x + w + 1, feet + 3], fill=(24, 36, 60, 55))
    d.rectangle([32, 64, 287, 66], fill=(30, 44, 70, 60))      # where the floor meets the back wall
    out.alpha_composite(shade.filter(ImageFilter.GaussianBlur(1.2)))
    d = ImageDraw.Draw(out)
    d.line([66, 59, 253, 59], fill=(30, 110, 140, 255))        # LED strip under the glazing
    d.line([66, 60, 253, 60], fill=(96, 240, 250, 255))
    d.line([66, 61, 253, 61], fill=(96, 240, 250, 255))
    return out


MADE = {}   # composites() pictures, saved only once the map is known not to be kept


def size_and_dir(name):
    if name in MADE:
        return MADE[name].size, "art_holding/camp_m/objects"
    p, d = find(name)
    with Image.open(p) as im:
        return im.size, d


def obj(name):
    return Image.open(ASSETS / f"objects/{name}.png").convert("RGBA")


def composites():
    """Small things stood on their surfaces, so nothing floats. Fills MADE; writes nothing."""

    def on_top(base, items, name, lift):
        b = obj(base)
        im = Image.new("RGBA", (b.width, b.height + lift))
        im.alpha_composite(b, (0, lift))
        for n, x, feet in items:                                           # feet: rows down from the base's top
            i = obj(n)
            box = i.getbbox()
            i = i.crop(box)
            im.alpha_composite(i, (x, lift + feet - i.height))
        MADE[name] = im

    # visitor table after a late one: pizza boxes, cans, cups
    on_top("glass_coffee_table1", [("pizza_boxes1", 2, 17), ("energy_cans1", 33, 13), ("coffee_cups1", 22, 14)],
           "camp_m_table", 8)
    # field kit: a hard hat left on the crate
    on_top("m10_kit_crate1", [("aw_hard_hat1", 14, 6)], "camp_m_crate_hat", 6)


DIRS = ["objects", "art_holding/camp_m/objects"]


def find(name):
    for d in DIRS:
        p = ASSETS / d / f"{name}.png"
        if p.exists():
            return p, d
    raise SystemExit("no image for " + name)


# original decor: id -> (x, bottom). Sign, fire alarm point, water cooler, fig.
COOLER, FIG = (231, 75), (200, 75)
MOVE = {2: (134, 28), 3: (116, 42), 4: COOLER, 5: FIG}
# (sprite, x, bottom[, solid depth])
ADD = [
    ("aes_cctv1", 294, 35),              # right-hand corner
    ("camp_m_crate_hat", 68, 75, 10),
    ("bag9", 98, 76, 6),
    ("shredder1", 116, 74, 8),
    ("camp_m_table", 140, 75, 10),
    ("beanbag_teal1", 98, 122, 9),
    ("energy_cans1", 126, 123),
    ("scope_cart1", 176, 126, 10),     # x 176-224: two tiles clear in front of the water cooler (x 231-255)
    ("cable_tangle1", 72, 124),
]


def build(ext):
    m = json.loads((ROOMS / f"room_zds_hall.{ext}").read_text())
    layers = {l["name"]: l for l in m["layers"]}
    kinds = sorted({a[0] for a in ADD})
    size, tiles = {}, []
    for i, k in enumerate(kinds):
        size[k], d = size_and_dir(k)
        tiles.append({"id": i, "image": f"../{d}/{k}.png", "imagewidth": size[k][0], "imageheight": size[k][1]})
    m["tilesets"].append({"columns": 0, "firstgid": PROP_GID, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
                          "margin": 0, "name": "objects/camp_m", "spacing": 0, "tilecount": len(tiles),
                          "tileheight": max(t["imageheight"] for t in tiles), "tiles": tiles,
                          "tilewidth": max(t["imagewidth"] for t in tiles)})
    floor = next(t for t in m["tilesets"] if t["name"] == "room_zds_hall")
    floor.update(name=KEY, image=f"../art_holding/camp_m/{NAME}.png")

    items = layers["items"]["objects"]
    items[:] = [o for o in items if o["id"] != 1]                          # no threat map
    by_id = {o["id"]: o for l in m["layers"] for o in l.get("objects", [])}
    if 5 not in by_id:                                  # the plain hall has no planter; this one keeps id 5
        ts = next(t for t in m["tilesets"] if any(Path(i.get("image", "")).stem == "planter_fig1" for i in t.get("tiles", [])))
        t = next(i for i in ts["tiles"] if Path(i.get("image", "")).stem == "planter_fig1")
        by_id[5] = {"gid": ts["firstgid"] + t["id"], "height": t["imageheight"], "id": 5, "name": "", "rotation": 0,
                    "type": "", "visible": True, "width": t["imagewidth"], "x": 0, "y": 0}
        items.insert(next(i for i, o in enumerate(items) if o["id"] == 4) + 1, by_id[5])
    for oid, (x, y) in MOVE.items():
        by_id[oid].update(x=x, y=y)
    nid = max([m.get("nextobjectid", 1)] + [i + 1 for i in by_id])

    def new(**kw):
        nonlocal nid
        o = {"id": nid, "name": "", "rotation": 0, "type": "", "visible": True, **kw}
        nid += 1
        return o

    def solid(x, feet, w, depth):
        layers["Object Layer 1"]["objects"].append(
            new(name="collision", type="collision", x=x + 2, y=feet - depth, width=w - 4, height=depth))

    for sprite, x, feet, *depth in ADD:
        w, h = size[sprite]
        layers["items"]["objects"].append(new(gid=PROP_GID + kinds.index(sprite), x=x, y=feet, width=w, height=h))
        if depth:
            solid(x, feet, w, depth[0])
    for oid in (4, 5):                                                     # cooler and fig now stand on the floor
        o = by_id[oid]
        solid(int(o["x"]), int(o["y"]), int(o["width"]), 10)
    m["nextobjectid"] = nid
    return m


def main():
    overwrite, _ = map_guard.take_flag(sys.argv[1:])
    for ext in ("json", "tmj"):
        map_guard.refuse_painted(ROOMS / f"room_zds_hall.{ext}", "objects/camp_m", KEY)
    composites()
    out = sheet()
    maps = {ROOMS / f"{NAME}.{ext}": json.dumps(build(ext), indent=1) + "\n" for ext in ("json", "tmj")}
    left = [] if map_guard.write_maps(NAME, maps, overwrite) else [NAME]
    if not left:                                                           # a kept map keeps its art
        OBJ.mkdir(parents=True, exist_ok=True)
        for name, im in MADE.items():
            im.save(OBJ / f"{name}.png")
        out.save(OUT / f"{NAME}.png")
    old = Image.open(ASSETS / "tiles/rooms/room_zds_hall.png").convert("L")
    for label, box in (("floor", (32, 64, 288, 128)), ("wall", (64, 8, 256, 58))):
        print(label, "mean old", round(ImageStat.Stat(old.crop(box)).mean[0]),
              "new", round(ImageStat.Stat(out.convert("L").crop(box)).mean[0]))
    map_guard.exit_if_left(left)


if __name__ == "__main__":
    main()
