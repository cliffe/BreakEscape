#!/usr/bin/env python3
"""Art holding, batch camp_d: the grid control room (room_pnw_scada), repainted with clutter.
Seeded; nothing is resized.

  python3 scripts/room_gen/camp_d.py     # sheet, sprites, room_m07_scada_art.{json,tmj}

room_pnw_scada now holds the painting and was hand-edited afterwards, and build() reads it as its
base, so a rerun is refused. --overwrite-hand-edits runs anyway: it rewrites the pictures and stacks
a second painting into room_m07_scada_art.

The new type sits beside room_pnw_scada, which stays untouched. Every existing object, table,
collision and door keeps its id and position. Only the floor and walls, the master desk and its
return change picture; the things a scenario can claim by name keep theirs."""
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public/break_escape/assets"
ROOMS = ASSETS / "rooms"
OUT = ASSETS / "art_holding/camp_d"
OBJ = OUT / "objects"
SRC = OUT / "src"
NAME = "room_m07_scada_art"
SHEET_KEY = "camp_d_scada_floor"
SHEET_GID, PROP_GID = 5000, 6000
OVERWRITE_FLAG = "--overwrite-hand-edits"

EDGE = (20, 24, 34, 255)
STEEL = [(44, 50, 64, 255), (58, 66, 82, 255), (78, 88, 106, 255), (104, 116, 134, 255)]
GREEN, AMBER, RED, DEAD = (96, 232, 140, 255), (255, 178, 64, 255), (232, 80, 72, 255), (56, 60, 72, 255)


# ---------------------------------------------------------------- sheet
def screen(d, rng, x, y, w, h, kind, col):
    """A small process screen: abstract shapes only, no lettering."""
    d.rectangle([x, y, x + w - 1, y + h - 1], fill=STEEL[2], outline=EDGE)
    d.rectangle([x + 2, y + 2, x + w - 3, y + h - 3], fill=(12, 20, 26, 255))
    x0, x1, y0, y1 = x + 3, x + w - 4, y + 3, y + h - 4
    dim = tuple(int(c * 0.55) for c in col[:3]) + (255,)
    if kind == 0:                                    # trend line
        py = rng.randrange(y0 + 1, y1)
        for px in range(x0, x1 + 1, 2):
            ny = max(y0, min(y1, py + rng.choice((-2, -1, 0, 1, 2))))
            d.line([px, py, min(px + 2, x1), ny], fill=col)
            py = ny
        d.line([x0, y1, x1, y1], fill=dim)
    elif kind == 1:                                  # bars
        for px in range(x0, x1, 3):
            d.rectangle([px, rng.randrange(y0, y1), px + 1, y1], fill=col if px % 9 else dim)
    else:                                            # one-line diagram
        mid = (y0 + y1) // 2
        d.line([x0, mid, x1, mid], fill=dim)
        for px in range(x0 + 2, x1 - 1, 5):
            up = rng.choice((y0, y1))
            d.line([px, mid, px, up], fill=dim)
            d.rectangle([px - 1, up - 1, px + 1, up + 1], fill=col)


def lamps(d, rng, x, y, n, step=4):
    d.rectangle([x - 2, y - 2, x + (n - 1) * step + 3, y + 3], fill=STEEL[0], outline=EDGE)
    for i in range(n):
        c = rng.choice((GREEN, GREEN, GREEN, AMBER, AMBER, DEAD, RED))
        d.rectangle([x + i * step, y, x + i * step + 1, y + 1], fill=c)


def sheet():
    out, rng = Image.open(SRC / "shell_g1.png").convert("RGBA"), random.Random(31)
    # camp_j: lit, the room must be no darker than the one it replaces
    out = out.point([min(255, int(v * g + 8)) for g in (1.25, 1.25, 1.27) for v in range(256)] + list(range(256)))
    d = ImageDraw.Draw(out)
    # a row of process screens under the countdown and mimic boards
    for i, x in enumerate(range(68, 204, 23)):
        screen(d, rng, x, 47, 21, 14, (0, 2, 1, 0, 2, 1)[i], (GREEN, AMBER, GREEN, AMBER, GREEN, AMBER)[i])
    lamps(d, rng, 38, 53, 6)
    lamps(d, rng, 258, 53, 6)
    # switch plate, one switch taped over
    d.rectangle([246, 44, 254, 57], fill=STEEL[3], outline=EDGE)
    for y in (46, 51):
        d.rectangle([248, y, 252, y + 3], fill=STEEL[0])
        d.point((250, y + 1), fill=(220, 224, 232, 255))
    d.polygon([(245, 52), (254, 49), (255, 52), (246, 55)], fill=(212, 190, 130, 255))
    d.line([246, 55, 255, 52], fill=(160, 138, 88, 255))
    (OUT / "room").mkdir(parents=True, exist_ok=True)
    out.save(OUT / "room" / f"{NAME}.png")


# ---------------------------------------------------------------- desks
def desk(w, legs, drawers=False):
    """Gunmetal operator desk on the old desk's canvas (w x 39), so collision is unchanged.
    The top stays plain: the scenario puts its monitor and notes there."""
    im = Image.new("RGBA", (w, 39))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w - 1, 20], fill=STEEL[1], outline=EDGE)
    d.line([1, 1, w - 2, 1], fill=STEEL[3])
    d.line([1, 2, w - 2, 2], fill=STEEL[2])
    d.rectangle([0, 17, w - 1, 25], fill=STEEL[0], outline=EDGE)
    d.line([1, 18, w - 2, 18], fill=STEEL[2])
    for i, x in enumerate(range(5, w - 6, 5)):
        d.rectangle([x, 21, x + 2, 22], fill=(GREEN, DEAD, AMBER, GREEN, DEAD, GREEN, AMBER)[i % 7])
    for x in legs:
        d.rectangle([x, 25, x + 8, 38], fill=STEEL[0], outline=EDGE)
        d.line([x + 1, 26, x + 1, 37], fill=STEEL[2])
    if drawers:
        x = legs[-1] - 16
        d.rectangle([x, 25, x + 17, 36], fill=STEEL[1], outline=EDGE)
        for y in (30,):
            d.line([x + 1, y, x + 16, y], fill=EDGE)
        for y in (27, 33):
            d.line([x + 6, y, x + 11, y], fill=STEEL[3])
    return im


def sprites():
    OBJ.mkdir(parents=True, exist_ok=True)
    desk(78, (1, 69), drawers=True).save(OBJ / "camp_d_master_desk.png")
    ret = desk(18, (8,))
    ret.save(OBJ / "pnw_desk_return9.png")        # same base type as pnw_desk_return1
    mimic_cabinet().save(OBJ / "camp_d_pipe_cabinet.png")


def mimic_cabinet():
    """The generated pipe-and-valve cabinet with two radios charging on top of it."""
    cab = Image.open(SRC / "cab_1.png").convert("RGBA")
    cab = cab.crop(cab.getbbox())
    radio = Image.open(OBJ / "camp_d_radio.png").convert("RGBA")
    mug = Image.open(OBJ / "camp_d_thermos.png").convert("RGBA")
    im = Image.new("RGBA", (cab.width, cab.height + 11))
    im.alpha_composite(cab, (0, 11))
    d = ImageDraw.Draw(im)
    d.rectangle([6, 11, 26, 15], fill=STEEL[0], outline=EDGE)          # charger base
    d.point((24, 13), fill=GREEN)
    for x in (8, 17):
        im.alpha_composite(radio, (x, 0))
    im.alpha_composite(mug, (cab.width - 15, 0))
    return im


# ---------------------------------------------------------------- map
# old object id -> new picture (position unchanged)
SWAP = {5: "camp_d_master_desk", 7: "pnw_desk_return9"}
I, T = "items", "table_items"
ADD = [                                        # sprite, x, bottom y, layer
    ("aes_hivis_hook1", 213, 62, I),
    # long shift, on the floor: the walking band stays y 104-134
    # camp_j: the small grey task chair (as at the operations floor east desk), back view, at the console.
    # The camp bed and takeaway stack are gone: the room has no place for them off the way through.
    ("hq_task_chair_n1", 62, 128, I),
    ("cable_tangle1", 100, 112, I),
    ("camp_d_pipe_cabinet", 196, 148, I),
    # on the operator's console
    ("camp_d_clipboard", 42, 88, T),
    ("camp_d_mug", 54, 88, T),
    ("aw_hard_hat1", 84, 88, T),
    ("camp_d_can", 97, 86, T),
    # on the master desk and its return, clear of the monitor and the notes
    ("camp_d_noodles", 164, 82, T),
    ("camp_d_foil", 174, 90, T),
]
# floor things that are not flat get a base box: sprite -> box height
SOLID = {"hq_task_chair_n1": 8, "camp_d_pipe_cabinet": 12}


def png_path(name):
    own = OBJ / f"{name}.png"
    return own if own.exists() else ASSETS / "objects" / f"{name}.png"


def build(ext):
    m = json.loads((ROOMS / f"room_pnw_scada.{ext}").read_text())
    layers = {l["name"]: l for l in m["layers"]}
    kinds = sorted(set(SWAP.values()) | {a[0] for a in ADD})
    size, tiles = {}, []
    for i, k in enumerate(kinds):
        with Image.open(png_path(k)) as im:
            size[k] = im.size
        rel = f"../art_holding/camp_d/objects/{k}.png" if png_path(k).parent == OBJ else f"../objects/{k}.png"
        tiles.append({"id": i, "image": rel, "imagewidth": size[k][0], "imageheight": size[k][1]})
    m["tilesets"].append({"columns": 0, "firstgid": PROP_GID, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
                          "margin": 0, "name": "objects/camp_d", "spacing": 0, "tilecount": len(tiles),
                          "tileheight": max(t["imageheight"] for t in tiles), "tiles": tiles,
                          "tilewidth": max(t["imagewidth"] for t in tiles)})
    m["tilesets"].append({"columns": 10, "firstgid": SHEET_GID, "image": f"../art_holding/camp_d/room/{NAME}.png",
                          "imageheight": 192, "imagewidth": 320, "margin": 0, "name": SHEET_KEY, "spacing": 0,
                          "tilecount": 60, "tileheight": 32, "tilewidth": 32})
    layers["room"]["data"] = [SHEET_GID + i for i in range(60)]

    by_id = {o["id"]: o for l in m["layers"] for o in l.get("objects", [])}
    for oid, sprite in SWAP.items():
        o = by_id[oid]
        assert (o["width"], o["height"]) == size[sprite], (oid, sprite, size[sprite])
        o["gid"] = PROP_GID + kinds.index(sprite)
    nid = max([m.get("nextobjectid", 1)] + [i + 1 for i in by_id])
    if T not in layers:
        layers[T] = {"draworder": "topdown", "id": 90, "name": T, "objects": [], "opacity": 1,
                     "type": "objectgroup", "visible": True, "x": 0, "y": 0}
        m["layers"].append(layers[T])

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


def guard_hand_edits(argv):
    """Exit, before anything is written, if the base map already holds the painting."""
    if OVERWRITE_FLAG in argv:
        return
    for ext in ("json", "tmj"):
        base = json.loads((ROOMS / f"room_pnw_scada.{ext}").read_text())
        if any(t.get("name") == SHEET_KEY for t in base["tilesets"]):
            sys.exit(f"camp_d: room_pnw_scada.{ext} already holds the painting and hand edits; "
                     f"nothing written. Pass {OVERWRITE_FLAG} to run anyway.")


def main(argv=None):
    guard_hand_edits(sys.argv[1:] if argv is None else argv)
    sprites()
    sheet()
    for ext in ("json", "tmj"):
        (ROOMS / f"{NAME}.{ext}").write_text(json.dumps(build(ext), indent=1) + "\n")
    print("built", NAME)


if __name__ == "__main__":
    main()
