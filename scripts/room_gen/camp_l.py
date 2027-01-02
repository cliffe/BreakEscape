#!/usr/bin/env python3
"""Art holding, batch camp_l: mission 10's security office and mission 8's interrogation room.
Seeded; nothing is resized.

  python3 scripts/room_gen/camp_l.py security   # sprites, sheet, map for one room
  python3 scripts/room_gen/camp_l.py interview

Builds room_m10_security_art from room_m10_security and room_hq_interview_art from
room_hq_interview. Every original map object keeps its picture and name; a few are moved
(MOVE) to clear a door or the bottom 64 px. Shells (one edit_image each) are in
art_holding/camp_l/src."""
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageStat

ASSETS = Path(__file__).resolve().parents[2] / "public/break_escape/assets"
ROOMS = ASSETS / "rooms"
OUT = ASSETS / "art_holding/camp_l"
OBJ = OUT / "objects"
SHEET_GID, PROP_GID = 5000, 6000
INK = (22, 24, 30, 255)


def find(name):
    for p in (OBJ / f"{name}.png", ASSETS / "objects" / f"{name}.png", ASSETS / "tables" / f"{name}.png",
              *ASSETS.glob(f"art_holding/*/objects/{name}.png")):
        if p.exists():
            return p
    raise FileNotFoundError(name)


def old(name):
    return Image.open(find(name)).convert("RGBA")


def save(im, name):
    OBJ.mkdir(parents=True, exist_ok=True)
    im.save(OBJ / f"{name}.png")


# ---------------------------------------------------------------- sprites: guard room
def mug(d, x, y, body, steam=False):
    d.rectangle([x, y, x + 5, y + 6], fill=body, outline=INK)
    d.line([x + 1, y + 1, x + 4, y + 1], fill=(58, 36, 22, 255))
    d.line([x + 6, y + 2, x + 7, y + 3, x + 6, y + 5], fill=INK)
    if steam:
        d.point([(x + 2, y - 2), (x + 3, y - 3)], fill=(225, 230, 236, 190))


def card(d, x, y, face=None):
    d.rectangle([x, y, x + 5, y + 7], fill=(232, 230, 220, 255) if face else (150, 44, 52, 255), outline=INK)
    if face:
        d.rectangle([x + 2, y + 3, x + 3, y + 4], fill=face)
    else:
        d.rectangle([x + 2, y + 2, x + 3, y + 5], outline=(214, 170, 150, 255))


def card_table():
    """The green baize table: a game left mid-hand."""
    im = old("lodge_gb_long_table1")
    d = ImageDraw.Draw(im)
    red, black = (190, 40, 48, 255), (30, 32, 40, 255)
    for i in range(4):                               # two hands face down, two fanned
        card(d, 10 + i * 3, 4 + (i == 3))
        card(d, 76 + i * 3, 21 - (i == 2))
    for i in range(3):
        card(d, 72 + i * 4, 3)
        card(d, 13 + i * 4, 21)
    card(d, 40, 12, red)                             # the run on the table
    card(d, 47, 12, black)
    card(d, 54, 13, red)
    card(d, 64, 10)                                  # the stock
    card(d, 65, 9)
    for x, y, c, n in ((33, 8, (224, 186, 70), 4), (36, 20, (70, 130, 220), 3), (62, 22, (206, 72, 72), 5),
                       (30, 17, (232, 232, 228), 2)):  # chips in stacks
        for k in range(n):
            d.ellipse([x, y - k, x + 4, y + 2 - k], fill=c + (255,), outline=INK)
    mug(d, 2, 11, (214, 214, 208, 255))
    mug(d, 89, 12, (70, 120, 160, 255), steam=True)
    save(im, "camp_l_card_table")


def counter():
    im = old("camp_b_counter_kettle")
    d = ImageDraw.Draw(im)
    mug(d, 2, 16, (196, 80, 60, 255))
    d.rectangle([11, 19, 18, 23], fill=(176, 134, 88, 255), outline=INK)     # tea tin
    d.line([12, 20, 17, 20], fill=(222, 196, 140, 255))
    save(im, "camp_l_brew_counter")


def radio_bench():
    bench = old("m10_steel_bench1")
    im = Image.new("RGBA", (bench.width, bench.height + 10))
    im.alpha_composite(bench, (0, 10))
    rack, one = old("radio_charger1"), old("aes_radio_charger1")
    im.alpha_composite(rack, (2, 2))
    im.alpha_composite(one, (33, 1))
    d = ImageDraw.Draw(im)
    d.line([6, 24, 10, 34, 16, 44], fill=(32, 34, 42, 255))                  # mains lead to the floor
    for x in range(8, 40, 8):                                               # spare battery packs
        d.rectangle([x, 39, x + 6, 43], fill=(46, 50, 60, 255), outline=INK)
        d.point((x + 5, 41), fill=(90, 230, 140, 255) if x != 24 else (230, 176, 60, 255))
    save(im, "camp_l_radio_bench")


def boot(d, x, y, flip=False, shade=0):
    leather, light = (40 + shade, 36 + shade, 34 + shade, 255), (96 + shade, 84 + shade, 72 + shade, 255)
    d.rectangle([x + (3 if flip else 0), y, x + (7 if flip else 4), y + 10], fill=leather, outline=INK)
    d.rectangle([x, y + 7, x + 7, y + 11], fill=leather, outline=INK)
    d.line([x + (4 if flip else 1), y + 1, x + (6 if flip else 3), y + 1], fill=light)
    d.line([x + 1, y + 11, x + 6, y + 11], fill=(120, 108, 92, 255))


def boot_rack():
    """Steel rack, two shelves, three pairs and a gap."""
    im = Image.new("RGBA", (50, 30))
    d = ImageDraw.Draw(im)
    steel, light = (112, 118, 132, 255), (182, 188, 200, 255)
    for x in (0, 47):
        d.rectangle([x, 2, x + 2, 29], fill=steel, outline=INK)
    for y in (13, 27):
        d.rectangle([1, y, 48, y + 2], fill=light, outline=INK)
    for i, x in enumerate((4, 13, 27, 36)):
        boot(d, x, 1, flip=i % 2 == 1, shade=6 if i > 1 else 0)
    for i, x in enumerate((8, 17, 36)):
        boot(d, x, 15, flip=i % 2 == 1, shade=14)
    save(im, "camp_l_boot_rack")


def wall_stretcher():
    """Folding stretcher hung upright on two hooks: two poles, orange canvas, straps."""
    im = Image.new("RGBA", (18, 62))
    d = ImageDraw.Draw(im)
    d.rectangle([4, 7, 13, 54], fill=(204, 102, 44, 255), outline=INK)
    d.line([6, 9, 6, 52], fill=(236, 146, 82, 255))
    for x in (1, 14):
        d.rectangle([x, 1, x + 2, 60], fill=(168, 176, 188, 255), outline=INK)
        d.rectangle([x, 0, x + 2, 5], fill=(34, 36, 44, 255))
        d.rectangle([x, 56, x + 2, 61], fill=(34, 36, 44, 255))
    for y in (17, 42):
        d.rectangle([1, y, 16, y + 3], fill=(44, 48, 58, 255))
        d.point((9, y + 1), fill=(200, 204, 210, 255))
    for y in (11, 49):                                # wall hooks
        d.rectangle([0, y, 17, y + 1], fill=(72, 78, 90, 255))
    save(im, "camp_l_wall_stretcher")


def locker_row():
    base = old("aes_lockers_grey1")
    im = Image.new("RGBA", (base.width, base.height + 10))
    im.alpha_composite(base, (0, 10))
    im.alpha_composite(old("aw_hard_hat1"), (5, 3))
    im.alpha_composite(old("aw_hard_hat1"), (21, 4))
    d = ImageDraw.Draw(im)
    d.rectangle([39, 5, 53, 13], fill=(60, 86, 70, 255), outline=INK)         # a holdall
    d.line([43, 4, 49, 4], fill=INK)
    d.line([41, 8, 51, 8], fill=(150, 170, 140, 255))
    save(im, "camp_l_locker_row")


def guard_sprites():
    card_table()
    counter()
    radio_bench()
    boot_rack()
    wall_stretcher()
    locker_row()


# ---------------------------------------------------------------- sheets
def mean_grey(im, box=(0, 0, 320, 320)):
    return ImageStat.Stat(im.convert("L").crop(box)).mean[0]


def speckle(out, rng, box, n, steps):
    x0, y0, x1, y1 = box
    for _ in range(n):
        x, y = rng.randrange(x0, x1), rng.randrange(y0, y1)
        v = rng.choice(steps)
        out.putpixel((x, y), tuple(max(0, min(255, c + v)) for c in out.getpixel((x, y))))


def patch(out, rng, cx, cy, rx, ry, mul, density=1.0, box=(35, 64, 285, 320)):
    """A soft dithered stain or worn spot."""
    for _ in range(int(rx * ry * 4 * density)):
        x, y = cx + int(rng.gauss(0, rx / 2)), cy + int(rng.gauss(0, ry / 2))
        if box[0] <= x < box[2] and box[1] <= y < box[3]:
            out.putpixel((x, y), tuple(max(0, min(255, int(c * m))) for c, m in zip(out.getpixel((x, y)), mul)))


def sheet_security():
    """PixelLab walls, lifted; a pale worn studded rubber floor laid over its flat one."""
    shell = Image.open(OUT / "src/sec_g1.png").convert("RGB")
    out = shell.point(lambda v: min(255, int(255 * (v / 255) ** 0.6)))
    rng = random.Random(51)
    d = ImageDraw.Draw(out)
    X0, X1, Y0 = 35, 285, 64
    for j, y in enumerate(range(Y0, 320, 64)):
        for i, x in enumerate(range(X0, X1, 50)):
            v = rng.randrange(-3, 4) + (3 if (i + j) % 2 else -3)
            d.rectangle([x, y, min(x + 50, X1) - 1, min(y + 64, 320) - 1], fill=(175 + v, 182 + v, 180 + v))
            d.line([x, y, min(x + 50, X1) - 1, y], fill=(128, 135, 136))
            d.line([x, y, x, min(y + 64, 320) - 1], fill=(128, 135, 136))
    for y in range(Y0 + 6, 318, 8):                                    # round studs
        for x in range(X0 + 5, X1 - 3, 8):
            d.rectangle([x, y, x + 1, y + 1], fill=(198, 205, 203))
            d.line([x, y + 2, x + 2, y + 2], fill=(148, 154, 153))
    # worn smooth: the walk from each corner door to the table, and round the chairs
    for a, b in (((48, 92), (112, 190)), ((268, 96), (206, 180)), ((50, 232), (100, 196)),
                 ((268, 228), (206, 186)), ((150, 110), (150, 140))):
        for k in range(12):
            t = k / 11
            patch(out, rng, int(a[0] + (b[0] - a[0]) * t), int(a[1] + (b[1] - a[1]) * t), 15, 10,
                  (0.96, 0.955, 0.95), 0.2)
    for cx, cy in ((122, 196), (172, 196), (150, 130), (192, 134)):     # chair scuffs
        for _ in range(9):
            x, y = cx + rng.randrange(-12, 13), cy + rng.randrange(-7, 8)
            d.line([x, y, x + rng.randrange(-7, 8), y + rng.randrange(-2, 3)], fill=(122, 124, 126))
    patch(out, rng, 114, 110, 7, 4, (0.72, 0.62, 0.5))                  # tea by the counter
    patch(out, rng, 236, 150, 9, 5, (0.82, 0.82, 0.84))
    speckle(out, rng, (X0, Y0, X1, 320), 3200, (-11, -7, 8))
    for i in range(8):                                                 # shadow under the back wall
        box = (X0, Y0 + i, X1, Y0 + i + 1)
        out.paste(ImageEnhance.Brightness(out.crop(box)).enhance(0.66 + 0.043 * i), box[:2])
    return out


# ---------------------------------------------------------------- sprites: interview room
def paper_cup(d, x, y):
    d.polygon([(x, y), (x + 6, y), (x + 5, y + 8), (x + 1, y + 8)], fill=(226, 222, 212, 255), outline=INK)
    d.line([x + 1, y + 1, x + 5, y + 1], fill=(92, 62, 40, 255))
    d.line([x + 2, y + 4, x + 4, y + 4], fill=(190, 184, 170, 255))


def interview_sprites():
    im = Image.new("RGBA", (7, 9))
    paper_cup(ImageDraw.Draw(im), 0, 0)
    save(im, "camp_l_paper_cup")

    im = Image.new("RGBA", (12, 8))                                          # the same, knocked over
    d = ImageDraw.Draw(im)
    d.polygon([(0, 2), (8, 0), (8, 7), (0, 5)], fill=(226, 222, 212, 255), outline=INK)
    d.ellipse([7, 0, 11, 7], fill=(120, 96, 76, 255), outline=INK)
    save(im, "camp_l_paper_cup_tipped")

    im = Image.new("RGBA", (10, 8))                                          # crumpled tissue
    d = ImageDraw.Draw(im)
    d.polygon([(1, 3), (4, 0), (7, 2), (9, 5), (6, 7), (2, 6), (0, 5)], fill=(218, 220, 224, 255), outline=(96, 98, 108, 255))
    d.line([3, 2, 5, 5], fill=(166, 170, 180, 255))
    d.line([6, 3, 4, 6], fill=(182, 186, 194, 255))
    save(im, "camp_l_tissue")

    im = Image.new("RGBA", (15, 12))                                         # spare recording tapes
    d = ImageDraw.Draw(im)
    for i, x in enumerate((0, 2, 1)):
        y = 8 - i * 4
        d.rectangle([x, y, x + 12, y + 3], fill=(58, 60, 70, 255), outline=INK)
        d.line([x + 3, y + 1, x + 9, y + 1], fill=(204, 204, 196, 255))
    save(im, "camp_l_tapes")

    # a steel bench bolted under the back wall, one grey blanket folded at its end
    im = Image.new("RGBA", (62, 24))
    d = ImageDraw.Draw(im)
    for x in (4, 54):
        d.rectangle([x, 14, x + 3, 23], fill=(52, 56, 66, 255), outline=INK)
        d.rectangle([x - 1, 22, x + 4, 23], fill=INK)
    d.rectangle([0, 6, 61, 14], fill=(150, 156, 168, 255), outline=INK)     # seat
    d.line([2, 8, 59, 8], fill=(196, 202, 212, 255))
    d.rectangle([0, 14, 61, 17], fill=(84, 90, 102, 255), outline=INK)
    d.rectangle([38, 1, 58, 11], fill=(116, 108, 94, 255), outline=INK)     # blanket
    d.line([39, 5, 57, 5], fill=(80, 74, 66, 255))
    d.line([39, 6, 57, 6], fill=(150, 142, 126, 255))
    d.line([39, 9, 57, 9], fill=(146, 64, 58, 255))
    save(im, "camp_l_bench_blanket")


def sheet_interview():
    """PixelLab's padded cell, wall cut down to the usual height by moving rows (no scaling),
    its dark floor lifted and given slabs, wear and stains."""
    shell = Image.open(OUT / "src/int_g1.png").convert("RGB")
    out = shell.copy()
    rng = random.Random(83)
    X0, X1, Y0 = 32, 288, 63
    # back wall: 20 rows of concrete, one row of padded panels, the red rail
    out.paste(shell.crop((X0, 59, X1, 84)), (X0, 32))
    out.paste(shell.crop((X0, 109, X1, 115)), (X0, 57))
    # side walls below the corners
    for x0, x1 in ((10, X0), (X1, 310)):
        strip = shell.crop((x0, 115, x1, 308))
        out.paste(strip, (x0, 115))
        out.paste(strip.crop((0, 0, x1 - x0, 58)).transpose(Image.FLIP_TOP_BOTTOM), (x0, 57))
    # floor: the shell's concrete, lifted
    floor = shell.crop((X0, 115, X1, 308)).point(lambda v: min(255, int(255 * (v / 255) ** 0.58)))
    out.paste(floor, (X0, 117))
    out.paste(floor.crop((0, 0, X1 - X0, 117 - Y0)).transpose(Image.FLIP_TOP_BOTTOM), (X0, Y0))
    d = ImageDraw.Draw(out)

    def shade(x0, y0, x1, y1, k):
        for y in range(y0, y1):
            for x in range(x0, x1):
                out.putpixel((x, y), tuple(max(0, min(255, c + k)) for c in out.getpixel((x, y))))

    for y in (128, 192, 256):                                         # poured slab joints
        shade(X0, y, X1, y + 1, -22)
        shade(X0, y + 1, X1, y + 2, 10)
    for x, y0, y1 in ((96, 63, 128), (224, 63, 128), (160, 128, 192), (96, 192, 256), (224, 192, 256), (160, 256, 308)):
        shade(x, y0, x + 1, y1, -18)
        shade(x + 1, y0, x + 2, y1, 8)
    patch(out, rng, 160, 196, 46, 30, (1.08, 1.08, 1.07), 0.5)          # trodden pale round the table
    for cx, cy, rx, ry in ((74, 108, 13, 7), (250, 214, 10, 7), (118, 268, 16, 8), (206, 120, 8, 5)):
        patch(out, rng, cx, cy, rx, ry, (0.965, 0.96, 0.955), 1.6)
    patch(out, rng, 122, 236, 7, 4, (0.66, 0.54, 0.42), 1.4)            # spill from the tipped cup
    for dx in (0, 11):                                                 # the chair dragged back
        d.line([(153 + dx, 222), (157 + dx, 229), (164 + dx, 238)], fill=(96, 94, 90))
    for x, y, a, b in ((140, 222, 9, 2), (176, 214, -7, 3), (148, 158, 6, -1), (188, 236, 5, 4)):
        d.line([x, y, x + a, y + b], fill=(104, 102, 98))
    d.line([(248, 168), (252, 150), (268, 140), (284, 138), (287, 136)], fill=(34, 34, 40), width=2)  # camera lead
    speckle(out, rng, (X0, Y0, X1, 308), 2600, (-10, -6, 8))
    for i in range(8):                                                # shadow under the back wall
        box = (X0, Y0 + i, X1, Y0 + i + 1)
        out.paste(ImageEnhance.Brightness(out.crop(box)).enhance(0.66 + 0.043 * i), box[:2])
    return out


# ---------------------------------------------------------------- rooms
I, TI, TB = "items", "table_items", "tables"
ROOM_SPECS = {
    "security": {
        "name": "room_m10_security_art", "base": "room_m10_security", "key": "camp_l_security_floor",
        "sheet": sheet_security, "sprites": guard_sprites,
        # object id -> (x, bottom y). desk 7, monitors 8, cabinet 10 (+collision 11), buckets 14,
        # locker 17 (+18), bin 21 (+22)
        "move": {7: (168, 104), 8: (188, 79.38), 10: (137, 118), 11: (139, 88), 14: (36, 194),
                 17: (158, 256), 18: (160, 244), 21: (202, 176), 22: (204, 166)},
        "add": [
            ("camp_l_brew_counter", 88, 106, I, 14),
            ("hq_task_chair_n1", 200, 134, I, 0),
            ("camp_l_chair_s", 112, 146, I, 0),
            ("camp_l_chair_s", 164, 146, I, 0),
            ("camp_l_card_table", 96, 172, I, 22),
            ("camp_l_chair_n", 120, 187, I, 6),
            ("camp_l_chair_n", 160, 185, I, 6),
            ("camp_l_radio_bench", 234, 188, I, 18),
            ("camp_l_wall_stretcher", 291, 248, I, 0),
            ("camp_l_locker_row", 97, 256, I, 14),
            ("camp_l_boot_rack", 182, 256, I, 10),
            ("camp_l_mug", 173, 82, TI, 0),
            ("flask_green", 236, 84, TI, 0),
        ],
    },
    "interview": {
        "name": "room_hq_interview_art", "base": "room_hq_interview", "key": "camp_l_interview_floor",
        "sheet": sheet_interview, "sprites": interview_sprites,
        # object id -> (x, bottom y). interviewee chair 8 (pushed back), side desk 12 with laptop 13
        # and box 14, boxes 15, bin 17 (+16): the last six were in the bottom 64 px
        "move": {8: (158, 243), 12: (212, 252), 13: (218, 223), 14: (245, 223),
                 15: (34, 206), 17: (66, 202), 16: (36, 190)},
        "add": [
            ("camp_l_bench_blanket", 154, 90, I, 12),
            ("camp_l_bucket", 108, 92, I, 10),
            ("camp_l_paper_cup", 172, 176, TI, 0),
            ("water_glass1", 138, 174, TI, 0),
            ("camp_l_paper_cup_tipped", 116, 236, I, 0),
            ("camp_l_tissue", 134, 214, I, 0),
            ("camp_l_tissue", 250, 140, I, 0),
            ("camp_l_tapes", 240, 240, TI, 0),
        ],
    },
}


def build(spec, short, ext):
    m = json.loads((ROOMS / f"{spec['base']}.{ext}").read_text())
    layers = {l["name"]: l for l in m["layers"]}
    add = spec["add"]
    kinds = sorted({a[0] for a in add})
    size, tiles = {}, []
    for i, k in enumerate(kinds):
        p = find(k)
        with Image.open(p) as im:
            size[k] = im.size
        tiles.append({"id": i, "image": "../" + p.relative_to(ASSETS).as_posix(),
                      "imagewidth": size[k][0], "imageheight": size[k][1]})
    m["tilesets"].append({"columns": 0, "firstgid": PROP_GID, "grid": {"height": 1, "orientation": "orthogonal", "width": 1},
                          "margin": 0, "name": "objects/camp_l", "spacing": 0, "tilecount": len(tiles),
                          "tileheight": max(t["imageheight"] for t in tiles), "tiles": tiles,
                          "tilewidth": max(t["imagewidth"] for t in tiles)})
    m["tilesets"].append({"columns": 10, "firstgid": SHEET_GID,
                          "image": f"../art_holding/camp_l/{short}/{spec['name']}.png",
                          "imageheight": 320, "imagewidth": 320, "margin": 0, "name": spec["key"], "spacing": 0,
                          "tilecount": 100, "tileheight": 32, "tilewidth": 32})
    layers["room"]["data"] = [SHEET_GID + i for i in range(100)]
    by_id = {o["id"]: o for l in m["layers"] for o in l.get("objects", [])}
    for oid, (x, y) in spec["move"].items():
        by_id[oid]["x"], by_id[oid]["y"] = x, y
    nid = max([m.get("nextobjectid", 1)] + [i + 1 for i in by_id])

    def obj(**kw):
        nonlocal nid
        o = {"id": nid, "name": "", "rotation": 0, "type": "", "visible": True, **kw}
        nid += 1
        return o

    for sprite, x, y, layer, solid in add:
        w, h = size[sprite]
        layers[layer]["objects"].append(obj(gid=PROP_GID + kinds.index(sprite), x=x, y=y, width=w, height=h))
        if solid:
            layers["Object Layer 1"]["objects"].append(
                obj(name="collision", type="collision", x=x + 2, y=y - solid, width=w - 4, height=solid))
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
    short = sys.argv[1]
    spec = ROOM_SPECS[short]
    refuse_if_base_painted(spec["base"], spec["key"])
    spec["sprites"]()
    (OUT / short).mkdir(parents=True, exist_ok=True)
    sheet = spec["sheet"]()
    sheet.save(OUT / short / f"{spec['name']}.png")
    before = Image.open(ASSETS / f"tiles/rooms/{spec['base']}.png")
    print("sheet mean grey: before %.0f after %.0f" % (mean_grey(before), mean_grey(sheet)))
    for ext in ("json", "tmj"):
        (ROOMS / f"{spec['name']}.{ext}").write_text(json.dumps(build(spec, short, ext), indent=1) + "\n")
    print("built", spec["name"])


if __name__ == "__main__":
    main()
