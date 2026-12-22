#!/usr/bin/env python3
"""EH lodge channel flow (channel_flow.png, 16 frames of 64x24) from PixelLab in-betweens of phase-shifted keys.
  python3 tools/eh_art/make_water_flow.py seed   <dir> [--rng N] [--h 32] [--style 1|2|3]
  python3 tools/eh_art/make_water_flow.py keys   <dir> [--keys 4]
  python3 tools/eh_art/make_water_flow.py chain  <dir> <name> "<action>" [--keys 4] [--reps 4] [--seed S]
  python3 tools/eh_art/make_water_flow.py pack   <dir> <name> <raw.png>   /   unpack <raw.png> <dir> <name>
  python3 tools/eh_art/make_water_flow.py wrap   <dir> <name>
  python3 tools/eh_art/make_water_flow.py fix    <dir> <name> <frame:dx> ...
  python3 tools/eh_art/make_water_flow.py snap   <dir> <name> [--pal tone|r1] [--lift N | --map a,b,...]
  python3 tools/eh_art/make_water_flow.py tame   <dir> <name> [--tone 8] [--max 45] [--one-row]
  python3 tools/eh_art/make_water_flow.py sheet  <dir> <name> <out.png> [--top T] [--clear s,t,...]
The shipped sheet (public/break_escape/assets/atmosphere/water/channel_flow.png, also
tools/eh_art/water_sources/channel_flow_64x24x16.png) is candidate r3/a: seed water_sources/flow/r3_seed.png
(style 3), keys --keys 4, chain at 4 gens (its action text was not recorded); the 16 kept PixelLab frames are
water_sources/flow/r3a_raw_256x32x16.png. From them, exactly (D any work dir, F=tools/eh_art/make_water_flow.py):
  python3 $F unpack tools/eh_art/water_sources/flow/r3a_raw_256x32x16.png D a
  python3 $F wrap D a
  python3 $F fix D a 5:-4 13:-2                  # loop repair: f05 held f06 after a +8 jump, f13 came +7
  python3 $F snap D a --map 0,2,2,2,5,7,8,9      # troughs dark, body and bank bands one tone, streaks up to TONE[9]
  python3 $F tame D a --max 44 --one-row         # frames 4-6 drew a 2-row bright blob and twice the bright pixels
  python3 $F tame D a --tone 7 --max 70
  python3 $F sheet D a channel_flow.png --clear 2   # the body is see-through: the painted channel (or the crypt's
                                                  # pale water) shows, PixelLab's streaks and troughs move over it
Every step is then 3 to 5 px east (rows 4-27, best whole-pixel roll). Lit in the culvert: max luma 77 (the old sheet's).
seed: a 64 px periodic (along x) still of the culvert's dark current, h rows, opaque, in the painted palette.
keys: key n is the seed carried east by n * 64 / keys px (a roll, so it stays periodic); key `keys` equals key 0.
chain: one /animate-with-text-v3 run per key pair, the keys tiled `reps` times along x. Each run returns its first
frame unchanged and then 16 / keys new frames, the last of them PixelLab's redraw of the next key. Only the new
frames are kept, so every frame of the loop is PixelLab's drawing (raw00..raw15).
wrap: each raw frame is made periodic at 64 px without resampling: a per-row min-cut (the same in every frame)
between two neighbouring 64 px copies in the middle of the field.
fix: rolls the named wrapped frames east by dx px (loop repair of holds and jumps; the tile is periodic).
snap: every pixel to the nearest source colour (TONE[:8], or PAL with --pal r1), written as TONE[source + lift] or
TONE[map[source]]. tame: drops bright pixels one step to even out per-frame brightness (see cmd_tame).
sheet: crops rows top..top+23 into the 1024x24 row; --clear makes the listed TONE steps transparent so the painted
water shows there (binary alpha).
The flow is a scroll of 4 px a frame (64 px over the 16 frames), so the loop entry runs unstaggered: every 64 px
tile of a strip shows the same frame and the field is continuous across tile joins.
The token is read by tools/pixellab_pipeline.py and never printed."""
import argparse, math, os, random, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

W = 64
FRAMES = 16
# culvert water, sampled from room_eh_lodge_culvert's painted channel (darkest first), then its painted dashes
BASE = [(0x09, 0x19, 0x22), (0x0d, 0x1f, 0x29), (0x12, 0x27, 0x31)]
CUR = [(0x1c, 0x35, 0x3e), (0x27, 0x44, 0x4d), (0x35, 0x56, 0x5f), (0x4a, 0x69, 0x73), (0x6f, 0x93, 0x9c)]
PAL = BASE + CUR
# the painted channel's own ramp (luma 24, 29, 37, 47, 60, 77, 97, 135) and one lit step (LIT[1] of make_water_strips.py);
# the culvert's light map keeps about 0.42, so --lift moves every step up the ramp (the top step only by --lift)
TONE = [(0x0b, 0x1c, 0x25), (0x0f, 0x22, 0x2c), (0x15, 0x2a, 0x34), (0x1c, 0x35, 0x3e),
        (0x27, 0x44, 0x4d), (0x35, 0x56, 0x5f), (0x4a, 0x69, 0x73), (0x6f, 0x93, 0x9c), (0x8c, 0xb0, 0xba),
        (0xb6, 0xd2, 0xd8)]   # the last: the old sheet's top glint (lit luma 77 in the culvert)
BAYER = [[0, 2], [3, 1]]


def seed_tile(h, rnd):
    """Periodic dark water: low swells stretched along x, current lines that bend with the swell, a few bright heads."""
    im = Image.new("RGB", (W, h))
    px = im.load()
    waves = [(1, 0.9, 0.0), (2, 1.7, 1.3), (3, 2.9, 2.2), (1, 4.3, 4.0)]   # (cycles along x, cycles down h, phase)
    for y in range(h):
        for x in range(W):
            v = sum(math.sin(2 * math.pi * (k * x / W + m * y / h) + ph) for k, m, ph in waves) / len(waves)
            edge = min(y, h - 1 - y)
            lvl = (v + 1) / 2 * 2.2 + (BAYER[y % 2][x % 2] - 1.5) / 4 - (0.8 if edge < 3 else 0)
            px[x, y] = BASE[max(0, min(2, int(round(lvl))))]
    for _ in range(h // 2 + 4):          # current lines: long, thin, brighter in their middle, a trough under them
        x0, y0, n = rnd.randrange(W), rnd.randrange(3, h - 3), rnd.choice((7, 9, 12, 15, 18))
        top = rnd.choices((1, 2, 3), weights=(5, 4, 2))[0]
        for i in range(n):
            mid = min(i, n - 1 - i)
            c = CUR[min(top, mid // 2)]
            yy = y0 + (1 if i > n * 2 // 3 and n > 10 else 0)
            px[(x0 + i) % W, yy % h] = c
            if 0 < i < n - 1:
                px[(x0 + i) % W, (yy + 1) % h] = BASE[0]
        if top == 3 and rnd.random() < 0.5:
            px[(x0 + n - 1) % W, (y0 - 1) % h] = CUR[4]
    return im


def seed_tile2(h, rnd, dashes=22, chevrons=3):
    """Periodic water drawn like the painted culvert channel, in TONE: lighter bands along both banks, a darker
    middle with long swells (2-step dither), pale dashes with a mid-tone tail, a few chevrons pointing east and
    single glints. Rows 4 .. h-5 are the 24 the sheet keeps."""
    im = Image.new("RGB", (W, h))
    px = im.load()
    waves = [(2, 0.6, 0.0), (3, 1.3, 1.9), (4, 0.4, 4.1)]
    for y in range(h):
        c = y - 4
        bank = 2.2 if c <= 1 or c >= 22 else 1.4 if c <= 4 or c >= 19 else 0.6 if c <= 7 or c >= 16 else 0.0
        for x in range(W):
            v = sum(math.sin(2 * math.pi * (k * x / W + m * y / h) + ph) for k, m, ph in waves) / len(waves)
            lvl = 1.2 + bank + 0.7 * v + (BAYER[y % 2][x % 2] - 1.5) / 3
            px[x, y] = TONE[max(0, min(4, int(round(lvl))))]
    for _ in range(dashes):              # pale dashes, tail behind (west of) a brighter head
        x0, y0, n = rnd.randrange(W), rnd.randrange(6, h - 6), rnd.choice((4, 5, 6, 8, 10))
        for i in range(n):
            px[(x0 + i) % W, y0] = TONE[6] if i >= n // 2 else TONE[5]
        px[(x0 - 1) % W, y0] = TONE[4]
    for _ in range(chevrons):            # '>' marks: three pixels, the point east
        x0, y0 = rnd.randrange(W), rnd.randrange(8, h - 8)
        for dx, dy in ((0, -1), (1, 0), (0, 1)):
            px[(x0 + dx) % W, y0 + dy] = TONE[6]
    for _ in range(3):
        px[rnd.randrange(W), rnd.randrange(7, h - 7)] = TONE[7]
    return im


def seed_tile3(h, rnd, lines=20):
    """As seed_tile2 without dither (PixelLab tracks flat shapes, not checkers): bank bands and long flat swells
    in solid tones, long current lines (style 1) with a darker trough under them, a few bright heads."""
    im = Image.new("RGB", (W, h))
    px = im.load()
    waves = [(2, 0.6, 0.0), (3, 1.3, 1.9), (1, 0.3, 4.1)]
    for y in range(h):
        c = y - 4
        bank = 2.0 if c <= 1 or c >= 22 else 1.0 if c <= 4 or c >= 19 else 0.0
        for x in range(W):
            v = sum(math.sin(2 * math.pi * k * x / W + ph) * math.cos(2 * math.pi * m * y / 8 + ph * 2) for k, m, ph in waves) / 2
            px[x, y] = TONE[max(0, min(4, int(round(1.3 + bank + 0.8 * v))))]
    for _ in range(lines):
        x0, y0, n = rnd.randrange(W), rnd.randrange(6, h - 6), rnd.choice((6, 8, 10, 13, 16))
        top = rnd.choices((5, 6, 7), weights=(5, 4, 1))[0]
        for i in range(n):
            mid = min(i, n - 1 - i)
            px[(x0 + i) % W, y0] = TONE[max(4, top - (0 if mid >= 2 else 1))]
            if 0 < i < n - 1:
                px[(x0 + i) % W, y0 + 1] = TONE[0]
    return im


def roll(im, dx):
    out = Image.new(im.mode, im.size)
    out.paste(im, (dx, 0))
    out.paste(im, (dx - im.width, 0))
    return out


def tiled(im, reps):
    out = Image.new(im.mode, (im.width * reps, im.height))
    for i in range(reps):
        out.paste(im, (i * im.width, 0))
    return out


def cmd_seed(a):
    d = Path(a.dir)
    d.mkdir(parents=True, exist_ok=True)
    {1: seed_tile, 2: seed_tile2, 3: seed_tile3}[a.style](a.h, random.Random(a.rng)).save(d / "seed.png")
    print("wrote", d / "seed.png")


def cmd_keys(a):
    d = Path(a.dir)
    s = Image.open(d / "seed.png").convert("RGB")
    for n in range(a.keys + 1):
        roll(s, (n * W // a.keys) % W).save(d / f"key{n}.png")
    print("keys 0 ..", a.keys, "step", W // a.keys, "px east")


def cmd_chain(a):
    import pixellab_pipeline as P
    d = Path(a.dir)
    o = d / a.name
    o.mkdir(exist_ok=True)
    api = P.PixelLab()
    per = FRAMES // a.keys
    k = 0
    for n in range(a.keys):
        first = tiled(Image.open(d / f"key{n}.png").convert("RGB"), a.reps)
        last = tiled(Image.open(d / f"key{n + 1}.png").convert("RGB"), a.reps)
        body = {"first_frame": P.b64_image(first), "last_frame": P.b64_image(last), "action": a.action,
                "frame_count": per, "no_background": False, "seed": (a.seed or 0) and a.seed + n}
        resp = api.post("/animate-with-text-v3", body)
        res, usage = api.wait_job(resp["background_job_id"], f"{a.name} seg{n}")
        print(f"seg{n} usage:", usage or resp.get("usage"))
        frames = [P.decode_image(x).convert("RGB") for x in P.find_images(res)]
        print(f"seg{n} images:", len(frames), frames[0].size if frames else None)
        for f in frames[-per:]:
            f.save(o / f"raw{k:02d}.png")
            k += 1
    print("raw frames:", k)


def cut_path(cost, lo, hi):
    """Per-row cut column in [lo, hi] with |step| <= 1 between rows, least summed cost (DP)."""
    h = len(cost)
    acc = [[0.0] * len(cost[0]) for _ in range(h)]
    back = [[0] * len(cost[0]) for _ in range(h)]
    for c in range(lo, hi + 1):
        acc[0][c] = cost[0][c]
    for y in range(1, h):
        for c in range(lo, hi + 1):
            best = min((acc[y - 1][j], j) for j in (c - 1, c, c + 1) if lo <= j <= hi)
            acc[y][c], back[y][c] = best[0] + cost[y][c], best[1]
    c = min(range(lo, hi + 1), key=lambda j: acc[h - 1][j])
    path = [0] * h
    for y in range(h - 1, -1, -1):
        path[y] = c
        c = back[y][c]
    return path


def cmd_wrap(a, margin=6):
    """Tile pixel (x, y) = raw (b + W + x) left of the row's cut, raw (b + x) right of it (b = the copy before the
    middle), so the wrap seam T(63)|T(0) is two raw neighbours."""
    o = Path(a.dir) / a.name
    raws = [Image.open(p).convert("RGB") for p in sorted(o.glob("raw[0-9][0-9].png"))]
    px = [r.load() for r in raws]
    H = raws[0].height
    b = (raws[0].width // W // 2 - 1) * W
    dd = lambda p, q: sum(abs(u - v) for u, v in zip(p, q))
    cost = [[sum(dd(p[b + c + W, y], p[b + c, y]) + dd(p[b + c - 1 + W, y], p[b + c - 1, y]) for p in px)
             if margin <= c <= W - margin else 0 for c in range(W)] for y in range(H)]
    cx = cut_path(cost, margin, W - margin)
    for i, p in enumerate(px):
        t = Image.new("RGB", (W, H))
        tp = t.load()
        for y in range(H):
            for x in range(W):
                tp[x, y] = p[b + W + x, y] if x < cx[y] else p[b + x, y]
        t.save(o / f"f{i:02d}.png")
    print("wrapped", len(px), "frames; cut x", min(cx), "-", max(cx))


def cmd_pack(a):
    """raw00..raw15 of <dir>/<name> stacked down one PNG (the kept PixelLab frames, for water_sources)."""
    o = Path(a.dir) / a.name
    raws = [Image.open(p).convert("RGB") for p in sorted(o.glob("raw[0-9][0-9].png"))]
    out = Image.new("RGB", (raws[0].width, raws[0].height * len(raws)))
    for i, r in enumerate(raws):
        out.paste(r, (0, i * r.height))
    out.save(a.png)
    print("packed", len(raws), "into", a.png)


def cmd_unpack(a):
    """The reverse of pack: a stacked PNG of FRAMES raw frames back to <dir>/<name>/raw00..raw15."""
    o = Path(a.dir) / a.name
    o.mkdir(parents=True, exist_ok=True)
    im = Image.open(a.png).convert("RGB")
    h = im.height // FRAMES
    for i in range(FRAMES):
        im.crop((0, i * h, im.width, (i + 1) * h)).save(o / f"raw{i:02d}.png")
    print("unpacked", FRAMES, "frames of", im.width, "x", h)


def cmd_fix(a):
    """Loop repair: roll each named frame east by dx px (frame:dx, dx may be negative); the tile is periodic."""
    o = Path(a.dir) / a.name
    for spec in a.rolls:
        i, dx = (int(v) for v in spec.split(":"))
        p = o / f"f{i:02d}.png"
        roll(Image.open(p).convert("RGB"), dx % W).save(p)
        print(f"f{i:02d} rolled {dx:+d}")


def cmd_tame(a):
    """Even out a brightness pulse: in any frame with more than --max pixels of TONE step --tone (rows top..top+23),
    the west (tail) pixel of a bright run steps down one TONE step, repeated until the count is --max."""
    o = Path(a.dir) / a.name
    hi = TONE[a.tone]
    for p in sorted(o.glob("f[0-9][0-9].png")):
        im = Image.open(p).convert("RGB")
        q = im.load()
        rows = range(a.top, a.top + 24)
        cut = 0
        if a.one_row:            # streaks are one row tall: a bright pixel under another bright one drops to TONE[5]
            bright = set(TONE[7:])
            for y in reversed(rows[1:]):
                for x in range(W):
                    if q[x, y] in bright and q[x, y - 1] in bright:
                        q[x, y] = TONE[5]
                        cut += 1
        n = sum(q[x, y] == hi for y in rows for x in range(W))
        while n > a.max:
            tails = [(x, y) for y in rows for x in range(W) if q[x, y] == hi and q[(x - 1) % W, y] not in (hi, TONE[-1])]
            if not tails:
                break
            for x, y in tails[::max(1, len(tails) // (n - a.max))][:n - a.max]:   # spread over the rows
                q[x, y] = TONE[a.tone - 1]
                n -= 1
                cut += 1
        if cut:
            im.save(p)
            print(p.name, "stepped down", cut)


def cmd_snap(a):
    o = Path(a.dir) / a.name
    src = PAL if a.pal == "r1" else TONE[:8]
    out = [int(v) for v in a.map.split(",")] if a.map else [min(len(TONE) - 1, i + a.lift) for i in range(len(src))]
    for p in sorted(o.glob("f[0-9][0-9].png")):
        im = Image.open(p).convert("RGB")
        q = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, bl = q[x, y]
                i = min(range(len(src)), key=lambda j: (src[j][0] - r) ** 2 + (src[j][1] - g) ** 2 + (src[j][2] - bl) ** 2)
                q[x, y] = TONE[out[i]]
        im.save(p)
    print("snapped", o, "source steps to TONE", out)


def cmd_sheet(a):
    o = Path(a.dir) / a.name
    fr = [Image.open(p).convert("RGBA") for p in sorted(o.glob("f[0-9][0-9].png"))]
    assert len(fr) == FRAMES, len(fr)
    out = Image.new("RGBA", (W * FRAMES, 24), (0, 0, 0, 0))
    for i, f in enumerate(fr):
        c = f.crop((0, a.top, W, a.top + 24))
        if a.clear:
            clear = [TONE[int(v)] for v in a.clear.split(",")]
            c.putdata([(0, 0, 0, 0) if p[:3] in clear else p for p in c.getdata()])
        out.paste(c, (i * W, 0))
    out.save(a.out)
    print("wrote", a.out)


ap = argparse.ArgumentParser()
sub = ap.add_subparsers(dest="cmd", required=True)
p = sub.add_parser("seed"); p.add_argument("dir"); p.add_argument("--rng", type=int, default=7)
p.add_argument("--h", type=int, default=32); p.add_argument("--style", type=int, default=2, help="1 dark lines (r1), 2 painted look, 3 painted look without dither")
p.set_defaults(func=cmd_seed)
p = sub.add_parser("keys"); p.add_argument("dir"); p.add_argument("--keys", type=int, default=4); p.set_defaults(func=cmd_keys)
p = sub.add_parser("chain"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("action")
p.add_argument("--keys", type=int, default=4); p.add_argument("--reps", type=int, default=4)
p.add_argument("--seed", type=int, default=None); p.set_defaults(func=cmd_chain)
p = sub.add_parser("wrap"); p.add_argument("dir"); p.add_argument("name"); p.set_defaults(func=cmd_wrap)
p = sub.add_parser("snap"); p.add_argument("dir"); p.add_argument("name")
p.add_argument("--pal", default="tone", help="tone: nearest TONE; r1: nearest PAL (the style-1 seed), written as TONE")
p.add_argument("--lift", type=int, default=0, help="steps up TONE")
p.add_argument("--map", default="", help="TONE step written for each source step, comma list (overrides --lift)")
p.set_defaults(func=cmd_snap)
p = sub.add_parser("pack"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("png"); p.set_defaults(func=cmd_pack)
p = sub.add_parser("unpack"); p.add_argument("png"); p.add_argument("dir"); p.add_argument("name"); p.set_defaults(func=cmd_unpack)
p = sub.add_parser("fix");p.add_argument("dir"); p.add_argument("name"); p.add_argument("rolls", nargs="+")
p.set_defaults(func=cmd_fix)
p = sub.add_parser("tame"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("--tone", type=int, default=8)
p.add_argument("--max", type=int, default=45); p.add_argument("--top", type=int, default=4)
p.add_argument("--one-row", action="store_true", help="also drop bright pixels stacked under bright ones"); p.set_defaults(func=cmd_tame)
p = sub.add_parser("sheet"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("out")
p.add_argument("--top", type=int, default=4)
p.add_argument("--clear", default="", help="TONE steps made transparent, comma list (the painted water shows there)")
p.set_defaults(func=cmd_sheet)
if __name__ == "__main__":
    a = ap.parse_args()
    a.func(a)
