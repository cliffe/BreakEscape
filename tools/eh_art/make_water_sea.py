#!/usr/bin/env python3
"""EH lodge open sea (sea_surface.png, 16 frames of 64x64) and shore lap (shore_lap.png, 16 frames of 64x16)
from PixelLab in-betweens of phase-shifted keys, after make_water_flow.py (the culvert recipe).
  python3 tools/eh_art/make_water_sea.py seed  <dir> [--rng N] [--period 32] [--style 2]
  python3 tools/eh_art/make_water_sea.py keys  <dir> [--keys 4] [--period 32] [--life R]
  python3 tools/eh_art/make_water_sea.py shore-keys <dir> [--rng N]
  python3 tools/eh_art/make_water_sea.py chain <dir> <name> "<action>" [--keys 4] [--rx 2] [--ry 2] [--pad-h H] [--seed S] [--prefix key]
  python3 tools/eh_art/make_water_sea.py wrap  <dir> <name> [--h 64] [--ywrap 1]
  python3 tools/eh_art/make_water_sea.py snap  <dir> <name> [--ramp sea|shore]
  python3 tools/eh_art/make_water_sea.py sheet <dir> <name> <out.png> [--h 64] [--roll R]
seed: a transparent 64x64 layer over the painted sea, periodic along x (64) and down y (period rows, one cell repeated): one
swell (a dark trough row ahead of it, a crest line with brighter middles, a short back slope behind it in the sea
steps' painted #152633) and one faint ripple line, no dither. keys: key n is the seed (with --life R, the style 1 seed of rng R at crest life stage n) carried north (up, towards the
kerb) by n * period / keys rows, a roll, so key `keys` equals key 0 and the loop scrolls period rows in 16 frames.
shore-keys: four 64x16 foam keys (row 0 on the kerb, nothing above it): drawn back, washing in, full against the kerb,
drawing back; skey4 equals skey0.
chain: one /animate-with-text-v3 run per key pair on a field of the key tiled rx by ry (padded with transparent rows
to pad-h); only the new frames are kept, so every frame of the loop is PixelLab's drawing (raw00..raw15).
wrap: each raw frame made periodic at 64 px along x (and at h rows down y when the field holds two copies), without
resampling: a per-row (per-column) min-cut between neighbouring copies, the same in every frame.
snap: alpha to 0 or 255 (threshold 128), colours to the nearest of the ramp. sheet: 16 frames into one row; roll R
starts the sheet at raw frame R (sets the shore wash's phase against the sea swell).
The token is read by tools/pixellab_pipeline.py and never printed."""
import argparse, math, os, random, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_water_flow import cut_path, W, FRAMES  # noqa: E402

CLEAR = (0, 0, 0, 0)
# sea layer: trough (quay's darkest), back slope (sea steps' painted #152633), dim crest, crest, bright crest
TROUGH, SLOPE = (0x09, 0x10, 0x18), (0x15, 0x26, 0x33)
CREST = [(0x21, 0x3e, 0x4d), (0x2d, 0x4a, 0x5a), (0x3e, 0x62, 0x74)]
SEA = [TROUGH, SLOPE] + CREST
# shore foam: wet stone line, then the old sheet's foam ramp without its brightest step (#9abcc8)
WET = (0x0a, 0x11, 0x17)
SHORE = [WET, (0x21, 0x3e, 0x4d), (0x2d, 0x4a, 0x5a), (0x3e, 0x62, 0x74), (0x68, 0x92, 0xa6)]


def per(k, x, ph):
    return math.sin(2 * math.pi * k * x / W + ph)


def sea_tile(rnd, period=32, h=64, n=None):
    """Whole crest lines with gaps, a trough row ahead, a back slope behind, a faint ripple half a period behind and
    glints. n (key 0-3) gives the crests a life that moves along x: dim, normal, bright with a foam lip, breaking up."""
    im = Image.new("RGBA", (W, h), CLEAR)
    px = im.load()
    for base in range(0, h, period):
        y0 = base + rnd.randrange(period // 4, period // 2)
        p = [rnd.uniform(0, 6.28) for _ in range(7)]
        for x in range(W):
            st = 1 if n is None else (n + int(x // 16 + 2 * (per(1, x, p[6]) + 1))) % 4
            a = per(2, x, p[0]) + 0.6 * per(3, x, p[1]) + 0.3 * per(5, x, p[2])
            if a < (-0.4 if st == 3 else -0.75):
                continue                                        # gaps in the crest line
            y = y0 + int(round(1.4 * per(1, x, p[3])))
            lvl = (2 if a > 1.1 else 1 if a > 0.2 else 0) + {0: -1, 1: 0, 2: 1, 3: 0}[st]
            px[x, (y - 1) % h] = (CREST[1] if st == 2 and a > 0.6 else TROUGH) + (255,)
            px[x, y % h] = (CREST[min(2, lvl)] if lvl >= 0 else SLOPE) + (255,)
            if a > -0.3:
                px[x, (y + 1) % h] = (CREST[0] if st else SLOPE) + (255,)
                for dy in range(2, 2 + int(round(2.5 + 1.5 * per(3, x, p[4])))):
                    px[x, (y + dy) % h] = SLOPE + (255,)
        y1 = y0 + period // 2                                    # the faint ripple half a period behind
        for x in range(W):
            if per(3, x, p[5]) + 0.5 * per(1, x, p[2]) > 0.55:
                y = y1 + int(round(per(2, x, p[3])))
                px[x, (y - 1) % h] = TROUGH + (255,)
                px[x, y % h] = CREST[0] + (255,)
        for g in range(3):                                       # glints riding the back slope
            gx, m = rnd.randrange(W), rnd.choice((2, 3))
            gy = y0 + rnd.choice((3, 4))
            if n is None or (n + g) % 4 in (1, 2):
                for i in range(m):
                    px[(gx + i) % W, gy % h] = CREST[2] + (255,)
    return im


def sea_tile2(rnd, period=32, h=64):
    """As sea_tile, but each swell is three overlapping crest segments at their own heights and lengths (a broken
    front, so the 64 px repeat reads less), with a smooth back slope and no drips."""
    im = Image.new("RGBA", (W, h), CLEAR)
    px = im.load()
    for base in range(0, h, period):
        y0 = base + rnd.randrange(period // 4, period // 2)
        x0 = rnd.randrange(W)
        for s in range(3):
            n = rnd.randrange(18, 30)
            ys = y0 + rnd.choice((-4, -2, 0, 2, 4)) if s else y0
            ph = rnd.uniform(0, 6.28)
            sl = rnd.uniform(0, 6.28)
            for i in range(n):
                x = (x0 + s * 21 + i) % W
                y = ys + int(round(0.9 * math.sin(math.pi * i / n * 2 + ph)))
                edge = min(i, n - 1 - i)
                px[x, (y - 1) % h] = TROUGH + (255,)
                px[x, y % h] = (CREST[2] if edge >= 7 and (i + s) % 9 < 4 else CREST[1] if edge >= 3 else CREST[0]) + (255,)
                if edge >= 1:
                    px[x, (y + 1) % h] = CREST[0] + (255,)
                    for dy in range(2, 2 + min(edge, int(round(2.5 + per(1, i, sl))))):
                        px[x, (y + dy) % h] = SLOPE + (255,)
        y1 = y0 + period // 2                                    # faint ripples half a period behind
        for _ in range(2):
            rx, n, ry = rnd.randrange(W), rnd.randrange(8, 16), y1 + rnd.choice((-3, 0, 3))
            for i in range(n):
                px[(rx + i) % W, (ry - 1) % h] = TROUGH + (255,)
                px[(rx + i) % W, ry % h] = CREST[0] + (255,)
        for _ in range(3):                                       # glints riding the back slope
            gx, n = rnd.randrange(W), rnd.choice((2, 3))
            gy = y0 + rnd.choice((4, 5, 6))
            for i in range(n):
                px[(gx + i) % W, gy % h] = CREST[1] + (255,)
    return im


def sea_tile3(rnd, period=32, h=32, arcs=8):
    """Scattered swell arcs (8-20 px, trough above, crest, back slope below) at spread heights, kept apart, so
    the 64 x period repeat reads as texture rather than rows; a few glints."""
    im = Image.new("RGBA", (W, h), CLEAR)
    px = im.load()
    taken = set()
    placed = 0
    for _ in range(400):
        if placed == arcs:
            break
        n, x0, y0 = rnd.randrange(8, 21), rnd.randrange(W), rnd.randrange(h)
        cells = {((x0 + i) % W, (y0 + dy) % h) for i in range(-2, n + 2) for dy in range(-3, 6)}
        if cells & taken:
            continue
        taken |= cells
        placed += 1
        sl = rnd.randrange(2, 4)
        for i in range(n):
            edge = min(i, n - 1 - i)
            x, y = (x0 + i) % W, y0 - (1 if edge >= 3 else 0)
            px[x, (y - 1) % h] = TROUGH + (255,)
            px[x, y % h] = (CREST[2] if edge >= 6 and i % 7 < 3 else CREST[1] if edge >= 2 else CREST[0]) + (255,)
            if edge >= 1:
                px[x, (y + 1) % h] = CREST[0] + (255,)
                for dy in range(2, 2 + min(edge, sl)):
                    px[x, (y + dy) % h] = SLOPE + (255,)
    for _ in range(4):
        gx, gy, n = rnd.randrange(W), rnd.randrange(h), rnd.choice((2, 3))
        if all(((gx + i) % W, gy) not in taken for i in range(n)):
            for i in range(n):
                px[(gx + i) % W, gy] = CREST[1] + (255,)
    return im


def roll_y(im, dy):
    out = Image.new(im.mode, im.size)
    out.paste(im, (0, dy))
    out.paste(im, (0, dy - im.height if dy > 0 else dy + im.height))
    return out


def shore_key(rnd_seed, n):
    """Foam over the top rows of a 64x16 strip. n 0: drawn back (thin wet line, a lace line at rows 6-8);
    1: washing in (lace at rows 3-5, a broken foam line at 1); 2: full (foam rows 0-3 against the kerb);
    3: drawing back (foam thinning at rows 0-1, lace at rows 4-6)."""
    rnd = random.Random(rnd_seed)
    p = [rnd.uniform(0, 6.28) for _ in range(6)]
    im = Image.new("RGBA", (W, 16), CLEAR)
    px = im.load()
    for x in range(W):
        u = per(2, x, p[0]) + 0.5 * per(5, x, p[1])           # ragged edge along the kerb
        v = per(3, x, p[2]) + 0.5 * per(4, x, p[3])           # lace breaks
        w = int(round(per(1, x, p[4]) + 0.5 * per(3, x, p[5])))
        put = lambda y, c: px.__setitem__((x, y), c + (255,))
        if n == 0:
            put(0, WET)
            if u > 0.3:
                put(1, WET)
            if v > -0.2:
                put(7 + w, SHORE[1])
                if v > 0.6:
                    put(6 + w, SHORE[2])
        elif n == 1:
            put(0, WET)
            if u > -0.4:
                put(1, SHORE[2] if u > 0.6 else SHORE[1])
            if v > -0.5:
                put(4 + w, SHORE[3] if v > 0.7 else SHORE[2])
                put(5 + w, SHORE[1])
        elif n == 2:
            put(0, SHORE[3])
            put(1, SHORE[4] if u > 0.4 else SHORE[3])
            put(2, SHORE[3] if u > -0.6 else SHORE[2])
            if u > -0.1:
                put(3, SHORE[2])
            if v > 0.2:
                put(4 + max(0, w), SHORE[1])
        else:
            put(0, SHORE[2] if u > -0.2 else WET)
            if u > 0.3:
                put(1, SHORE[1])
            if v > -0.6:
                put(5 + w, SHORE[2] if v > 0.5 else SHORE[1])
                if v > 0.3:
                    put(4 + w, SHORE[1])
    return im


def tiled2(im, rx, ry, pad_h=0):
    out = Image.new("RGBA", (im.width * rx, max(im.height * ry, pad_h)), CLEAR)
    for j in range(ry):
        for i in range(rx):
            out.paste(im, (i * im.width, j * im.height))
    return out


def cmd_seed(a):
    d = Path(a.dir)
    d.mkdir(parents=True, exist_ok=True)
    cell = {1: sea_tile, 2: sea_tile2, 3: sea_tile3}[a.style](random.Random(a.rng), a.period, a.period)
    t = Image.new("RGBA", (W, 64), CLEAR)                # the cell repeated down y, so a roll of period rows closes the loop
    for y in range(0, 64, a.period):
        t.paste(cell, (0, y))
    t.save(d / "seed.png")
    print("wrote", d / "seed.png")


def cmd_keys(a):
    d = Path(a.dir)
    s = Image.open(d / "seed.png").convert("RGBA")
    for n in range(a.keys + 1):
        if a.life is not None:                           # style 1 redrawn with crest life stage n (key 4 = key 0)
            cell = sea_tile(random.Random(a.life), a.period, a.period, n % a.keys)
            s = Image.new("RGBA", (W, 64), CLEAR)
            for y in range(0, 64, a.period):
                s.paste(cell, (0, y))
        roll_y(s, -(n * a.period // a.keys) % s.height).save(d / f"key{n}.png")
    print("keys 0 ..", a.keys, "step", a.period // a.keys, "rows north")


def cmd_shore_keys(a):
    d = Path(a.dir)
    d.mkdir(parents=True, exist_ok=True)
    for n in range(5):
        shore_key(a.rng, n % 4).save(d / f"skey{n}.png")
    print("wrote skey0 .. skey4")


def cmd_chain(a):
    import pixellab_pipeline as P
    d = Path(a.dir)
    o = d / a.name
    o.mkdir(exist_ok=True)
    api = P.PixelLab()
    nper = FRAMES // a.keys
    k = 0
    for n in range(a.keys):
        first = tiled2(Image.open(d / f"{a.prefix}{n}.png").convert("RGBA"), a.rx, a.ry, a.pad_h)
        last = tiled2(Image.open(d / f"{a.prefix}{n + 1}.png").convert("RGBA"), a.rx, a.ry, a.pad_h)
        body = {"first_frame": P.b64_image(first), "last_frame": P.b64_image(last), "action": a.action,
                "frame_count": nper, "no_background": True, "seed": (a.seed or 0) and a.seed + n}
        resp = api.post("/animate-with-text-v3", body)
        res, usage = api.wait_job(resp["background_job_id"], f"{a.name} seg{n}")
        print(f"seg{n} usage:", usage or resp.get("usage"))
        frames = [P.decode_image(x).convert("RGBA") for x in P.find_images(res)]
        print(f"seg{n} images:", len(frames), frames[0].size if frames else None)
        for f in frames[-nper:]:
            f.save(o / f"raw{k:02d}.png")
            k += 1
    print("raw frames:", k)


def wrap_x(raws, w=W, margin=6):
    """Each image periodic at w along x: left of the row's cut take the copy one period on, right of it this copy."""
    px = [r.load() for r in raws]
    H = raws[0].height
    b = (raws[0].width // w // 2 - 1) * w
    dd = lambda p, q: sum(abs(u - v) for u, v in zip(p, q))
    cost = [[sum(dd(p[b + c + w, y], p[b + c, y]) + dd(p[b + c - 1 + w, y], p[b + c - 1, y]) for p in px)
             if margin <= c <= w - margin else 0 for c in range(w)] for y in range(H)]
    cx = cut_path(cost, margin, w - margin)
    out = []
    for p in px:
        t = Image.new("RGBA", (w, H))
        tp = t.load()
        for y in range(H):
            for x in range(w):
                tp[x, y] = p[b + w + x, y] if x < cx[y] else p[b + x, y]
        out.append(t)
    return out, cx


def cmd_wrap(a):
    o = Path(a.dir) / a.name
    raws = [Image.open(p).convert("RGBA") for p in sorted(o.glob("raw[0-9][0-9].png"))]
    tiles, cx = wrap_x(raws)
    note = f"cut x {min(cx)}-{max(cx)}"
    if a.ywrap and tiles[0].height >= 2 * a.h:           # two copies down y: the same cut on the transpose
        tr, cy = wrap_x([t.transpose(Image.TRANSPOSE) for t in tiles], a.h)
        tiles = [t.transpose(Image.TRANSPOSE) for t in tr]
        note += f", cut y {min(cy)}-{max(cy)}"
    else:
        tiles = [t.crop((0, 0, W, a.h)) for t in tiles]
    for i, t in enumerate(tiles):
        t.save(o / f"f{i:02d}.png")
    print("wrapped", len(tiles), "frames;", note)


def cmd_snap(a):
    o = Path(a.dir) / a.name
    ramp = SEA if a.ramp == "sea" else SHORE
    for p in sorted(o.glob("f[0-9][0-9].png")):
        im = Image.open(p).convert("RGBA")
        q = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, al = q[x, y]
                if al < 128:
                    q[x, y] = CLEAR
                else:
                    q[x, y] = min(ramp, key=lambda c: (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2) + (255,)
        im.save(p)
    print("snapped", o)


def cmd_sheet(a):
    o = Path(a.dir) / a.name
    fr = [Image.open(p).convert("RGBA") for p in sorted(o.glob("f[0-9][0-9].png"))]
    assert len(fr) == FRAMES, len(fr)
    out = Image.new("RGBA", (W * FRAMES, a.h), CLEAR)
    for i in range(FRAMES):
        out.paste(fr[(i + a.roll) % FRAMES].crop((0, 0, W, a.h)), (i * W, 0))
    out.save(a.out)
    print("wrote", a.out)


ap = argparse.ArgumentParser()
sub = ap.add_subparsers(dest="cmd", required=True)
p = sub.add_parser("seed"); p.add_argument("dir"); p.add_argument("--rng", type=int, default=7)
p.add_argument("--period", type=int, default=32); p.add_argument("--style", type=int, default=2, help="1 whole crest lines, 2 broken fronts, 3 scattered arcs")
p.set_defaults(func=cmd_seed)
p = sub.add_parser("keys"); p.add_argument("dir"); p.add_argument("--keys", type=int, default=4)
p.add_argument("--life", type=int, default=None, help="rng of a style 1 seed: redraw each key at its crest life stage")
p.add_argument("--period", type=int, default=32); p.set_defaults(func=cmd_keys)
p = sub.add_parser("shore-keys"); p.add_argument("dir"); p.add_argument("--rng", type=int, default=7); p.set_defaults(func=cmd_shore_keys)
p = sub.add_parser("chain"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("action")
p.add_argument("--keys", type=int, default=4); p.add_argument("--rx", type=int, default=2); p.add_argument("--ry", type=int, default=2)
p.add_argument("--pad-h", type=int, default=0); p.add_argument("--prefix", default="key")
p.add_argument("--seed", type=int, default=None); p.set_defaults(func=cmd_chain)
p = sub.add_parser("wrap"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("--h", type=int, default=64)
p.add_argument("--ywrap", type=int, default=1, help="0 for the shore (its field is padded, not two copies)"); p.set_defaults(func=cmd_wrap)
p = sub.add_parser("snap"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("--ramp", default="sea"); p.set_defaults(func=cmd_snap)
p = sub.add_parser("sheet"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("out")
p.add_argument("--h", type=int, default=64); p.add_argument("--roll", type=int, default=0); p.set_defaults(func=cmd_sheet)
if __name__ == "__main__":
    a = ap.parse_args()
    a.func(a)
