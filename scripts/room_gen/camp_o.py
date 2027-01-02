#!/usr/bin/env python3
"""Art holding, batch camp_o: mission 6's security checkpoint and mission 5's server hallway. Seeded; nothing is resized or bought.

  python3 scripts/room_gen/camp_o.py [--preview DIR] [--overwrite-hand-edits]

room_hce_hall_art and room_qdc_server_hall_art are built from the untouched originals. Original
objects keep their ids and pictures; the checkpoint's guard desk and water cooler move. Bottom 64 px is hidden by a room to the south.

Hand edits: the committed maps of the rooms in HAND_EDITED hold changes (made with room_edit.py) that this
script does not reproduce, so an existing map of theirs is left alone unless --overwrite-hand-edits is given."""
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public/break_escape/assets"
ROOMS = ASSETS / "rooms"
OUT = ASSETS / "art_holding/camp_o"
OBJ = OUT / "objects"
SHEET_GID, PROP_GID = 5000, 6000
OVERWRITE_FLAG = "--overwrite-hand-edits"
HAND_EDITED = ("room_qdc_server_hall_art",)

GOLD = (214, 150, 52)
EDGE = (30, 30, 38)


def obj_image(name):
    return Image.open(ASSETS / f"{name}.png").convert("RGBA")


def wash(out, box, colour, strength, blur):
    """A soft additive pool of colour."""
    m = Image.new("L", out.size)
    ImageDraw.Draw(m).ellipse(box, fill=int(255 * strength))
    m = m.filter(ImageFilter.GaussianBlur(blur))
    out.paste(Image.composite(ImageChops.screen(out, Image.new("RGB", out.size, colour)), out, m))


# ---------------------------------------------------------------- checkpoint

def sheet_check():
    out = Image.open(ASSETS / "tiles/rooms/room_hce_hall.png").convert("RGB").crop((0, 0, 320, 192))
    rng = random.Random(61)
    d = ImageDraw.Draw(out)
    # wall panelling: seams and a lower dado in a darker navy
    d.rectangle([32, 46, 287, 54], fill=(30, 40, 72))
    d.line([32, 45, 287, 45], fill=(120, 92, 52))
    for x in range(72, 280, 32):
        d.line([x, 12, x, 44], fill=(28, 36, 68))
        d.line([x + 1, 12, x + 1, 44], fill=(48, 60, 106))
    for cx in (94, 152, 216):                                             # downlights
        d.rectangle([cx - 4, 9, cx + 3, 10], fill=(255, 232, 180))
        wash(out, [cx - 18, 4, cx + 18, 44], (120, 96, 52), 0.7, 6)
    d = ImageDraw.Draw(out)
    # brighter floor under the checkpoint lamps, to make up for the furniture standing on it
    floor = out.crop((32, 64, 288, 128)).point(lambda v: min(255, v + 10))
    out.paste(floor, (32, 64))
    d = ImageDraw.Draw(out)
    # screening lane through the arch: dark rubber mat with a gold edge
    d.rectangle([108, 76, 150, 127], fill=(166, 172, 188))
    for y in range(80, 118, 5):
        for x in range(112, 148, 5):
            d.point((x, y), fill=(146, 152, 170))
    d.rectangle([108, 76, 150, 127], outline=(176, 126, 50))
    for x in range(108, 150, 6):                                          # wait-here line
        d.rectangle([x, 120, x + 3, 122], fill=(232, 184, 56))
    # belt-side kick plate and the shadow the machine throws
    wash(out, [150, 112, 220, 132], (0, 0, 0), 0.0, 4)
    m = Image.new("L", out.size)
    ImageDraw.Draw(m).ellipse([152, 116, 216, 131], fill=90)
    out.paste((60, 58, 68), (0, 0), m.filter(ImageFilter.GaussianBlur(3)))
    d = ImageDraw.Draw(out)
    # traffic: scuffs thickest in front of the desk and the doors
    for _ in range(260):
        x = int(rng.gauss(190, 46)) if rng.random() < 0.6 else rng.randrange(36, 284)
        y = int(rng.gauss(96, 9))
        if 34 < x < 285 and 68 < y < 128 and not 106 < x < 152:
            r, g, b = out.getpixel((x, y))
            d.line([x, y, x + rng.choice((0, 1, 1, 2)), y], fill=(r - 22, g - 22, b - 18))
    # a dropped visitor pass and two torn ticket stubs
    d.rectangle([96, 98, 102, 101], fill=(196, 62, 66))
    d.line([97, 99, 100, 99], fill=(236, 236, 240))
    for x, y in ((236, 104), (245, 101)):
        d.polygon([(x, y), (x + 4, y + 1), (x + 3, y + 3), (x - 1, y + 2)], fill=(226, 214, 176))
    return out


def arch():
    """hq_detector_arch1 widened by repeating a plain middle column."""
    src = obj_image("objects/hq_detector_arch1")
    cut, extra = 12, 14
    im = Image.new("RGBA", (src.width + extra, src.height))
    im.paste(src.crop((0, 0, cut, src.height)), (0, 0))
    col = src.crop((cut, 0, cut + 1, src.height))
    for i in range(extra):
        im.paste(col, (cut + i, 0))
    im.paste(src.crop((cut, 0, src.width, src.height)), (cut + extra, 0))
    return im


def tray(d, x, y):
    d.rectangle([x, y, x + 13, y + 9], fill=(168, 174, 184), outline=EDGE)
    d.rectangle([x + 2, y + 2, x + 11, y + 7], fill=(112, 118, 130))


def xray():
    """The x-ray machine with a loaded tray on each end of its belt."""
    im = obj_image("objects/hq_xray1")
    d = ImageDraw.Draw(im)
    tray(d, 1, 19)
    d.ellipse([3, 21, 6, 24], outline=(226, 184, 64))                     # keys
    d.line([6, 24, 10, 25], fill=(226, 184, 64))
    d.rectangle([8, 20, 11, 23], fill=(60, 44, 36))                       # wallet
    tray(d, 46, 19)
    d.rectangle([48, 20, 51, 27], fill=(24, 24, 30))                      # phone
    d.point((49, 22), fill=(120, 190, 230))
    d.rectangle([53, 21, 58, 26], fill=(150, 56, 60), outline=EDGE)       # pouch
    return im


def desk_clutter():
    """Passes, mug, phone and lanyard, laid on the guard desk's own surface (drawn just in front of it)."""
    im = Image.new("RGBA", (61, 55))
    d = ImageDraw.Draw(im)
    im.alpha_composite(obj_image("objects/m01_mug1"), (4, 17))
    for x, y, c in ((27, 27, (196, 62, 66)), (33, 28, (52, 120, 170))):   # visitor passes
        d.rectangle([x, y - 3, x + 5, y], fill=(238, 238, 242), outline=EDGE)
        d.line([x + 1, y - 2, x + 4, y - 2], fill=c)
    d.line([16, 27, 21, 25, 25, 28], fill=(196, 62, 66))                  # lanyard
    d.rectangle([51, 17, 57, 21], fill=(44, 46, 56), outline=EDGE)        # desk phone
    d.line([52, 16, 56, 16], fill=(92, 96, 108))
    d.point((55, 19), fill=(120, 220, 140))
    im.putpixel((0, 54), (0, 0, 0, 1))
    return im


def advert():
    """A glossy coin advert: no lettering."""
    im = Image.new("RGBA", (22, 24))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 21, 23], fill=EDGE)
    d.rectangle([1, 1, 20, 22], fill=(188, 192, 204))
    for y in range(3, 21):
        d.line([3, y, 18, y], fill=(58 + y * 3, 34 + y, 108 + y * 2))
    d.ellipse([5, 7, 15, 17], fill=(236, 184, 60), outline=(150, 100, 30))
    d.ellipse([8, 10, 12, 14], outline=(150, 100, 30))
    d.line([4, 19, 9, 16, 12, 18, 17, 4], fill=(128, 232, 176))
    d.line([17, 4, 14, 5], fill=(128, 232, 176))
    d.line([17, 4, 17, 7], fill=(128, 232, 176))
    d.line([4, 3, 8, 3], fill=(255, 255, 255))
    return im


def crate():
    """Lost property: an open plastic crate with an umbrella and a bag in it. No lettering."""
    im = Image.new("RGBA", (24, 30))
    umb = obj_image("objects/lodge_gb_umbrella1")
    umb = umb.crop(umb.getbbox())
    umb = umb.crop((0, 0, umb.width, min(umb.height, 22)))
    im.alpha_composite(umb, (1, 1))
    d = ImageDraw.Draw(im)
    d.ellipse([9, 11, 20, 21], fill=(92, 84, 112), outline=EDGE)          # soft bag
    d.arc([12, 8, 18, 15], 180, 360, fill=EDGE)
    d.rectangle([6, 14, 10, 19], fill=(214, 196, 80), outline=EDGE)       # a glove box
    d.rectangle([0, 17, 23, 29], fill=(58, 96, 150), outline=EDGE)
    d.rectangle([0, 17, 23, 19], fill=(92, 134, 186), outline=EDGE)
    for x in (4, 9, 14, 19):
        d.line([x, 22, x, 26], fill=(38, 64, 104))
    return im


# ---------------------------------------------------------------- server hallway

def sheet_servers():
    out = Image.open(ASSETS / "tiles/rooms/room_qdc_server_hall.png").convert("RGB").crop((0, 0, 320, 192))
    rng = random.Random(62)
    d = ImageDraw.Draw(out)
    for x in range(72, 280, 32):                                          # wall panel seams
        d.line([x, 10, x, 54], fill=(34, 38, 70))
        d.line([x + 1, 10, x + 1, 54], fill=(56, 62, 108))
    # raised floor: tile joints, and vented tiles in front of the rack and UPS
    for y in (80, 100, 120):
        d.line([32, y, 287, y], fill=(146, 152, 164))
    for x0 in (96, 128):
        d.rectangle([x0 + 2, 90, x0 + 29, 99], fill=(120, 126, 140))
        for x in range(x0 + 5, x0 + 29, 4):
            for y in (92, 95):
                d.rectangle([x, y, x + 1, y + 1], fill=(62, 68, 86))
    # anti-static mat in front of the equipment
    d.rectangle([98, 81, 167, 89], fill=(64, 104, 104), outline=(44, 72, 76))
    for x in range(102, 165, 4):
        d.point((x, 85), fill=(96, 140, 138))
    # coolant pipe along the wall foot, with clamps and frost
    for y, c in ((58, (40, 44, 58)), (59, (196, 212, 226)), (60, (156, 178, 200)), (61, (156, 178, 200)),
                 (62, (108, 128, 156)), (63, (40, 44, 58))):
        d.line([64, y, 255, y], fill=c)
    for x in range(76, 256, 36):
        d.rectangle([x, 57, x + 3, 64], fill=(72, 76, 92))
    for _ in range(150):
        x = int(rng.choice((rng.gauss(84, 10), rng.gauss(212, 16))))
        if 64 < x < 255:
            d.point((x, rng.choice((57, 58, 59, 59, 60))), fill=(236, 246, 252))
    # floor channel carrying cables, replacing the plain strip
    d.rectangle([32, 112, 287, 118], fill=(58, 62, 76))
    for y, c in ((114, (216, 176, 60)), (116, (84, 150, 210))):
        d.line([32, y, 287, y], fill=c)
    for x in range(34, 288, 8):
        d.rectangle([x, 112, x + 2, 118], fill=(118, 124, 138))
    for x in range(98, 168, 8):                                           # hazard edge before the racks
        d.polygon([(x, 103), (x + 4, 103), (x + 2, 106), (x - 2, 106)], fill=(226, 184, 56))
    for _ in range(200):                                                  # scuffs
        x, y = rng.randrange(36, 284), rng.choice((rng.randrange(68, 80), rng.randrange(104, 128)))
        if not 112 <= y <= 118:
            r, g, b = out.getpixel((x, y))
            d.line([x, y, x + rng.choice((0, 1, 1, 2)), y], fill=(r - 20, g - 20, b - 18))
    wash(out, [88, 2, 180, 46], (70, 100, 140), 0.6, 10)
    wash(out, [190, 0, 256, 40], (110, 70, 130), 0.5, 10)
    # the white wall top along the bottom edge, as on the base sheet (its last 11 rows)
    base = Image.open(ASSETS / "tiles/rooms/room_qdc_server_hall.png").convert("RGB")
    out.paste(base.crop((0, 309, 320, 320)), (0, 181))
    return out


def coats():
    """Two white lab coats with sleeves and lapels, on a peg rail."""
    im = Image.new("RGBA", (34, 40))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 1, 33, 3], fill=(150, 156, 170), outline=EDGE)
    white, shade, line = (232, 236, 242, 255), (186, 194, 210, 255), EDGE
    for x, drop, badge in ((0, 0, (52, 120, 170)), (18, 1, (196, 62, 66))):
        y = 5 + drop
        d.line([x + 7, 3, x + 7, y], fill=(96, 100, 112))                  # hanger loop
        d.polygon([(x + 3, y), (x + 12, y), (x + 13, y + 32), (x + 2, y + 32)], fill=white, outline=line)
        for sx in (x, x + 12):                                             # sleeves
            d.polygon([(sx + 1, y + 2), (sx + 3, y + 1), (sx + 3, y + 22), (sx, y + 22), (sx, y + 7)], fill=shade, outline=line)
        d.polygon([(x + 5, y), (x + 7, y + 9), (x + 10, y)], fill=(70, 80, 112))          # open neck
        d.line([x + 4, y + 1, x + 7, y + 10], fill=shade)
        d.line([x + 11, y + 1, x + 8, y + 10], fill=shade)
        d.line([x + 7, y + 10, x + 7, y + 31], fill=(130, 138, 156))       # front opening
        for by in (14, 19, 24):
            d.point((x + 9, y + by), fill=(96, 100, 112))
        d.line([x + 3, y + 22, x + 5, y + 22], fill=(150, 158, 176))       # pocket
        d.rectangle([x + 9, y + 11, x + 11, y + 13], fill=badge)
    return im


def straps():
    """Anti-static wrist straps on two hooks."""
    im = Image.new("RGBA", (20, 20))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 19, 3], fill=(196, 200, 210), outline=EDGE)
    for x, c in ((2, (56, 120, 200)), (11, (60, 60, 72))):
        d.line([x + 3, 3, x + 3, 6], fill=(150, 156, 170))
        d.ellipse([x, 6, x + 6, 12], outline=c, width=2)
        d.line([x + 3, 12, x + 1, 15, x + 4, 17, x + 2, 19], fill=(232, 196, 60))
    return im


# ---------------------------------------------------------------- maps

# add: (sprite, x, feet, [collision boxes as (dx, dy_from_feet, w, h)]). moves: id -> (x, feet).
ROOMS_SPEC = {
    "room_hce_hall_art": {
        "base": "room_hce_hall", "key": "camp_o_hall", "sheet": sheet_check,
        "moves": {8: (163, 83), 2: (234, 126)},
        "collision_moves": {9: (165, 73), 3: (236, 116)},
        "add": [
            ("camp_o_advert", 139, 49, []),
            ("camp_o_desk_clutter", 163, 84, []),
            ("camp_o_arch", 106, 114, [(0, -8, 6, 8), (40, -8, 6, 8)]),    # posts only
            ("camp_o_xray", 154, 126, [(2, -12, 56, 12)]),
            ("stanchions1", 64, 126, [(2, -8, 37, 8)]),
            ("camp_o_crate", 214, 127, [(2, -9, 20, 9)]),
        ],
    },
    "room_qdc_server_hall_art": {
        "base": "room_qdc_server_hall", "key": "camp_o_servers", "sheet": sheet_servers,
        "moves": {}, "collision_moves": {},
        "add": [
            ("camp_o_coats", 64, 64, []),
            ("camp_o_straps", 172, 46, []),
            ("aes_clipboard1", 207, 56, []),
            ("qdc_dewar1", 66, 127, [(3, -10, 28, 10)]),
            ("aes_cable_drum1", 136, 127, [(2, -9, 23, 9)]),
            ("m10_kit_crate1", 172, 127, [(1, -10, 30, 10)]),
            ("m09_box_taped1", 180, 110, []),
            ("aes_toolbox1", 208, 127, [(1, -9, 21, 9)]),
        ],
    },
}

SPRITES = {"camp_o_arch": arch, "camp_o_xray": xray, "camp_o_desk_clutter": desk_clutter,
           "camp_o_advert": advert, "camp_o_crate": crate,
           "camp_o_coats": coats, "camp_o_straps": straps}


def find(name):
    for d in ("art_holding/camp_o/objects", "objects"):
        p = ASSETS / d / f"{name}.png"
        if p.exists():
            return p, d
    raise SystemExit("no image for " + name)


def build(name, spec, ext):
    m = json.loads((ROOMS / f"{spec['base']}.{ext}").read_text())
    layers = {l["name"]: l for l in m["layers"]}
    kinds = sorted({a[0] for a in spec["add"]})
    size, tiles = {}, []
    for i, k in enumerate(kinds):
        p, d = find(k)
        with Image.open(p) as im:
            size[k] = im.size
        tiles.append({"id": i, "image": f"../{d}/{k}.png", "imagewidth": size[k][0], "imageheight": size[k][1]})
    m["tilesets"].append({"columns": 0, "firstgid": PROP_GID, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
                          "margin": 0, "name": "objects/camp_o", "spacing": 0, "tilecount": len(tiles),
                          "tileheight": max(t["imageheight"] for t in tiles), "tiles": tiles,
                          "tilewidth": max(t["imagewidth"] for t in tiles)})
    m["tilesets"].append({"columns": 10, "firstgid": SHEET_GID, "image": f"../art_holding/camp_o/{name}.png",
                          "imageheight": 192, "imagewidth": 320, "margin": 0, "name": spec["key"], "spacing": 0,
                          "tilecount": 60, "tileheight": 32, "tilewidth": 32})
    layers["room"]["data"] = [SHEET_GID + i for i in range(60)]

    by_id = {o["id"]: o for l in m["layers"] for o in l.get("objects", [])}
    for oid, (x, feet) in spec["moves"].items():
        by_id[oid]["x"], by_id[oid]["y"] = x, feet
    for oid, (x, y) in spec["collision_moves"].items():
        by_id[oid]["x"], by_id[oid]["y"] = x, y
    nid = max([m.get("nextobjectid", 1)] + [i + 1 for i in by_id])

    def obj(**kw):
        nonlocal nid
        o = {"id": nid, "name": "", "rotation": 0, "type": "", "visible": True, **kw}
        nid += 1
        return o

    for sprite, x, feet, boxes in spec["add"]:
        w, h = size[sprite]
        layers["items"]["objects"].append(obj(gid=PROP_GID + kinds.index(sprite), x=x, y=feet, width=w, height=h))
        for dx, dy, bw, bh in boxes:
            layers["Object Layer 1"]["objects"].append(
                obj(name="collision", type="collision", x=x + dx, y=feet + dy, width=bw, height=bh))
    m["nextobjectid"] = nid
    return m


def preview(spec, m, path):
    """Sheet plus the map's object layers, in depth order, at 3x. Only for looking at the layout."""
    out = spec["sheet"]().convert("RGBA")
    ts = sorted(m["tilesets"], key=lambda t: t["firstgid"])
    items = []
    for l in m["layers"]:
        for o in l.get("objects", []):
            if "gid" in o:
                t = [t for t in ts if t["firstgid"] <= o["gid"]][-1]
                tile = next(x for x in t["tiles"] if x["id"] == o["gid"] - t["firstgid"])
                items.append((o["y"], o["x"], obj_image(tile["image"].replace("../", "")[:-4])))
    for y, x, im in sorted(items, key=lambda i: i[0]):
        out.alpha_composite(im, (round(x), round(y - im.height)))
    out.crop((0, 0, 320, 136)).resize((960, 408), Image.NEAREST).save(path)


def main():
    OBJ.mkdir(parents=True, exist_ok=True)
    for name, make in SPRITES.items():
        make().save(OBJ / f"{name}.png")
    for name, spec in ROOMS_SPEC.items():
        spec["sheet"]().save(OUT / f"{name}.png")
        for ext in ("json", "tmj"):
            m = build(name, spec, ext)
            path = ROOMS / f"{name}.{ext}"
            if name in HAND_EDITED and path.exists() and OVERWRITE_FLAG not in sys.argv:
                print(f"Skipping {path.name}: it has hand edits. Edit it with room_edit.py, or pass "
                      f"{OVERWRITE_FLAG} to rebuild it and lose them.")
                continue
            path.write_text(json.dumps(m, indent=1) + "\n")
        if "--preview" in sys.argv:
            preview(spec, m, Path(sys.argv[sys.argv.index("--preview") + 1]) / f"{name}.png")
        print("built", name)


if __name__ == "__main__":
    main()
