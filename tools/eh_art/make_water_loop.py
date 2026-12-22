#!/usr/bin/env python3
"""EH lodge water loops for the waterLap effect: a tileable seed still, PixelLab animation, checks.
  python3 tools/eh_art/make_water_loop.py seed  <out_dir> [--size 64]
  python3 tools/eh_art/make_water_loop.py gen   <out_dir> <name> "<action>" [--frames 8] [--seed N] [--reps 2]
  python3 tools/eh_art/make_water_loop.py check <out_dir> <name> [--room <render.png> --rect x,y,w,h]
seed: a periodic 64x64 still in the quay sea palette (dithered base, wrapped pale dashes).
gen: one /animate-with-text-v3 call. The seed is repeated reps x reps so the model sees a periodic
field; first and last frame are both that field, so the clip starts and ends on it. The centre
size x size of each returned frame is cropped at native size (no rescaling) to <name>/fNN.png.
check: seam scores (left-right, top-bottom), loop score (last frame against the first), a contact
sheet, a viewing GIF (nearest, 3x) and a composite tiled into a room render at 1x.
The picked recipe (sea surface, water_sources/sea_surface_64x64x16.png, 22 Dec):
  keys <dir> --rng 5 --layer --balanced --crests 12 --prefix bkey
  chain <dir> c2 "glinting ripple highlights on dark water swell and lap gently and drift slowly to the right, camera still" --frames 4 --seed 71 --layer --prefix bkey
  snap <dir> c2
keys: a closed cycle of 4 keyframes (crests and glints on transparency with --layer); chain: one
PixelLab run per key pair for the in-betweens, pooled and wrapped; snap: nearest SNAP colour.
The token is read by tools/pixellab_pipeline.py and never printed."""
import argparse, math, os, random, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

# quay sea, sampled from room_eh_lodge_quay's painted water (darkest first)
BASE = [(0x09, 0x10, 0x18), (0x0c, 0x14, 0x1d), (0x0e, 0x18, 0x21), (0x11, 0x1c, 0x26), (0x13, 0x20, 0x2a)]
DASH = [(0x2d, 0x4a, 0x5a), (0x3e, 0x62, 0x74), (0x68, 0x92, 0xa6)]
BAYER = [[0, 2], [3, 1]]


def seed_tile(size, rnd, crests=0):
    """Periodic field: sines with whole periods across the tile, 2x2-dithered into the base ramp."""
    im = Image.new("RGB", (size, size))
    px = im.load()
    waves = [(1, 1, 0.0), (2, -1, 1.3), (0, 2, 2.1), (3, 1, 0.7)]
    for y in range(size):
        for x in range(size):
            v = sum(math.sin(2 * math.pi * (kx * x + ky * y) / size + ph) for kx, ky, ph in waves) / len(waves)
            level = (v + 1) / 2 * (len(BASE) - 1) + (BAYER[y % 2][x % 2] - 1.5) / 4
            px[x, y] = BASE[max(0, min(len(BASE) - 1, int(round(level))))]
    for _ in range(crests):  # ripple crests: a pale arc over a dark trough, wrapped at the edges
        x0, y0, n = rnd.randrange(size), rnd.randrange(size), rnd.choice((6, 8, 10, 12))
        for i in range(n):
            lift = 1 if 0 < i < n - 1 else 0
            px[(x0 + i) % size, (y0 - lift) % size] = DASH[1] if n // 3 <= i < n - n // 3 else DASH[0]
            px[(x0 + i) % size, (y0 + 1) % size] = BASE[0]
        if n >= 10:
            px[(x0 + n // 2) % size, (y0 - 1) % size] = DASH[2]
    for _ in range(size // 3):  # short horizontal glints, wrapped at the edges
        x0, y0, n = rnd.randrange(size), rnd.randrange(size), rnd.choice((2, 3, 3, 4, 5))
        col = rnd.choices(DASH, weights=(6, 3, 1))[0]
        for i in range(n):
            px[(x0 + i) % size, y0] = col
    return im


def key_tile(size, rnd_seed, n, keys=4, crests=10, drift=4, base=True, balanced=False):
    """Keyframe n of a closed cycle: the swell's phase advances 1/keys of a period per key and each
    crest steps through grow, full, shrink, gone, drifting `drift` px right per step of its own life
    (so it resets while gone); key `keys` equals key 0."""
    rnd = random.Random(rnd_seed)
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = im.load()
    waves = [(1, 1, 0.0), (2, -1, 1.3), (0, 2, 2.1), (3, 1, 0.7)]
    t = 2 * math.pi * n / keys
    for y in range(0 if base else size, size):  # layer mode (base False): crests and glints only, on transparency
        for x in range(size):
            v = sum(math.sin(2 * math.pi * (kx * x + ky * y) / size + ph - t) for kx, ky, ph in waves) / len(waves)
            level = (v + 1) / 2 * (len(BASE) - 1) + (BAYER[y % 2][x % 2] - 1.5) / 4
            px[x, y] = BASE[max(0, min(len(BASE) - 1, int(round(level))))]
    for c in range(crests):
        x0, y0, full, life = rnd.randrange(size), rnd.randrange(size), rnd.choice((8, 10, 12)), rnd.randrange(keys)
        if balanced:  # round-robin lives: every key shows the same number of crests at each stage
            life, full = c % keys, (8, 10, 12)[(c // keys) % 3]
        stage = (n + life) % keys
        length = {0: full // 2, 1: full, 2: full - 4}.get(stage, 0)
        x0 = (x0 + drift * stage + (full - length) // 2) % size
        for i in range(length):
            lift = 1 if 0 < i < length - 1 else 0
            px[(x0 + i) % size, (y0 - lift) % size] = DASH[1] if stage == 1 and length // 3 <= i < length - length // 3 else DASH[0]
            px[(x0 + i) % size, (y0 + 1) % size] = BASE[0]
        if stage == 1:
            px[(x0 + length // 2) % size, (y0 - 1) % size] = DASH[2]
    for g in range(size // 4):  # glints: each shows on two keys of the cycle, drifting with the crests
        x0, y0, m, life = rnd.randrange(size), rnd.randrange(size), rnd.choice((2, 3, 3, 4)), rnd.randrange(keys)
        if balanced:
            life = g % keys
        if (n + life) % keys < 2:
            col = DASH[0] if (n + life) % keys == 0 else DASH[1]
            for i in range(m):
                px[(x0 + drift * ((n + life) % keys) + i) % size, y0] = col
    return im


def cmd_keys(a):
    out = Path(a.out_dir)
    for n in range(a.keys + 1):
        key_tile(a.size, a.rng, n, a.keys, crests=a.crests, base=not a.layer, balanced=a.balanced).save(out / f"{a.prefix}{n}.png")
    same = list(Image.open(out / f"{a.prefix}{a.keys}.png").getdata()) == list(Image.open(out / f"{a.prefix}0.png").getdata())
    print("wrote keys 0 ..", a.keys, "; last key equals key 0:", same)


def cmd_chain(a):
    """One /animate-with-text-v3 run per key pair (key n -> key n+1), raws pooled into <name>/ in
    play order (each run's own last frame dropped: the next run starts on that key), then wrapped."""
    import pixellab_pipeline as P
    out = Path(a.out_dir)
    d = out / a.name
    d.mkdir(exist_ok=True)
    api = P.PixelLab()
    k = 0
    for n in range(a.keys):
        first = tiled(Image.open(out / f"{a.prefix}{n}.png").convert("RGBA"), a.reps)
        last = tiled(Image.open(out / f"{a.prefix}{n + 1}.png").convert("RGBA"), a.reps)
        body = {"first_frame": P.b64_image(first), "last_frame": P.b64_image(last), "action": a.action,
                "frame_count": a.frames, "no_background": a.layer, "seed": (a.seed or 0) and a.seed + n}
        resp = api.post("/animate-with-text-v3", body)
        last_resp, usage = api.wait_job(resp["background_job_id"], f"{a.name} seg{n}")
        print(f"seg{n} usage:", usage or resp.get("usage"))
        frames = [P.decode_image(x).convert("RGBA") for x in P.find_images(last_resp)]
        for f in frames[:-1]:
            f.save(d / f"raw{k:02d}.png")
            k += 1
    print("raw frames:", k)
    wrap_frames(d, a.size)


def tiled(im, reps):
    out = Image.new(im.mode, (im.width * reps, im.height * reps))
    for j in range(reps):
        for i in range(reps):
            out.paste(im, (i * im.width, j * im.height))
    return out


def diff(a, b):
    return sum(abs(p - q) for pa, pb in zip(a, b) for p, q in zip(pa, pb)) / max(1, len(a))


def seam_scores(im):
    """Mean RGB step across the wrap seam, against the mean step between neighbouring interior columns/rows."""
    w, h = im.size
    px = im.load()
    col = lambda x: [px[x, y][:3] for y in range(h)]
    row = lambda y: [px[x, y][:3] for x in range(w)]
    inner_x = sum(diff(col(x), col(x + 1)) for x in range(w - 1)) / (w - 1)
    inner_y = sum(diff(row(y), row(y + 1)) for y in range(h - 1)) / (h - 1)
    return diff(col(w - 1), col(0)), inner_x, diff(row(h - 1), row(0)), inner_y


def cmd_seed(a):
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    seed_tile(a.size, random.Random(a.rng), a.crests).save(out / a.file)
    print("wrote", out / a.file)


def cmd_gen(a):
    import pixellab_pipeline as P
    out = Path(a.out_dir)
    still = Image.open(out / a.still).convert("RGB")
    field = tiled(still, a.reps)
    body = {"first_frame": P.b64_image(field), "action": a.action,
            "frame_count": a.frames, "no_background": False, "seed": a.seed or 0}
    if a.last:
        body["last_frame"] = P.b64_image(tiled(Image.open(out / a.last).convert("RGB"), a.reps))
    elif not a.open:
        body["last_frame"] = P.b64_image(field)
    api = P.PixelLab()
    resp = api.post("/animate-with-text-v3", body)
    last, usage = api.wait_job(resp["background_job_id"], a.name)
    print("usage:", usage or resp.get("usage"))
    frames = [P.decode_image(x).convert("RGB") for x in P.find_images(last)]
    d = out / a.name
    d.mkdir(exist_ok=True)
    for i, f in enumerate(frames):
        f.save(d / f"raw{i:02d}.png")
    print("frames:", len(frames), frames[0].size if frames else None)
    wrap_frames(d, still.width)


def cut_path(cost, lo, hi):
    """Per-row cut column in [lo, hi] with |step| <= 1 between rows, least summed cost (DP)."""
    h = len(cost)
    acc = [[0.0] * len(cost[0]) for _ in range(h)]
    back = [[0] * len(cost[0]) for _ in range(h)]
    for c in range(lo, hi + 1):
        acc[0][c] = cost[0][c]
    for y in range(1, h):
        for c in range(lo, hi + 1):
            best = min((acc[y - 1][k], k) for k in (c - 1, c, c + 1) if lo <= k <= hi)
            acc[y][c], back[y][c] = best[0] + cost[y][c], best[1]
    c = min(range(lo, hi + 1), key=lambda k: acc[h - 1][k])
    path = [0] * h
    for y in range(h - 1, -1, -1):
        path[y] = c
        c = back[y][c]
    return path


def wrap_frames(d, s, margin=8):
    """Make each 2s x 2s raw frame wrap at period s without resampling: tile pixel (x, y) is taken
    from raw (x + s, .) left of a per-row cut and from raw (x, .) right of it, so the wrap seam
    T(s-1)|T(0) is two raw neighbours; the cut runs where the two periodic copies agree best over
    all frames (the same cut in every frame). Then the same along y. Raw border columns are unused."""
    raws = [Image.open(p).convert("RGBA") for p in sorted(d.glob("raw[0-9][0-9].png"))]
    H = raws[0].height
    px = [r.load() for r in raws]
    dd = lambda p, q: sum(abs(u - v) for u, v in zip(p, q))
    # x: cost of cutting before column c in row y (c in tile coords)
    costx = [[sum(dd(p[c + s, y], p[c, y]) + dd(p[c - 1 + s, y], p[c - 1, y]) for p in px) if margin <= c <= s - margin else 0
              for c in range(s)] for y in range(H)]
    cx = cut_path(costx, margin, s - margin)
    strips = []
    for r in px:
        st = Image.new("RGBA", (s, H))
        sp = st.load()
        for y in range(H):
            for x in range(s):
                sp[x, y] = r[x + s, y] if x < cx[y] else r[x, y]
        strips.append(st)
    spx = [st.load() for st in strips]
    costy = [[sum(dd(p[x, c + s], p[x, c]) + dd(p[x, c - 1 + s], p[x, c - 1]) for p in spx) if margin <= c <= s - margin else 0
              for c in range(s)] for x in range(s)]
    cy = cut_path(costy, margin, s - margin)
    for i, sp in enumerate(spx):
        t = Image.new("RGBA", (s, s))
        tp = t.load()
        for x in range(s):
            for y in range(s):
                tp[x, y] = sp[x, y + s] if y < cy[x] else sp[x, y]
        t.save(d / f"f{i:02d}.png")
    print("wrapped", len(spx), "frames; cut x", min(cx), "-", max(cx), " cut y", min(cy), "-", max(cy))


SNAP = [BASE[0], (0x21, 0x3e, 0x4d)] + DASH  # trough, dim crest, crest, bright crest, glint


def cmd_snap(a):
    """Snap every opaque pixel of the wrapped frames to the nearest SNAP colour (alpha stays 0/255)."""
    d = Path(a.out_dir) / a.name
    for p in sorted(d.glob("f[0-9][0-9].png")):
        im = Image.open(p).convert("RGBA")
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, al = px[x, y]
                if al:
                    px[x, y] = min(SNAP, key=lambda q: (q[0] - r) ** 2 + (q[1] - g) ** 2 + (q[2] - b) ** 2) + (255,)
        im.save(p)
    print("snapped", d)


def cmd_check(a):
    d = Path(a.out_dir) / a.name
    layers = [Image.open(p).convert("RGBA") for p in sorted(d.glob("f[0-9][0-9].png"))]
    # scored and shown over flat quay sea (a layer's transparent pixels would otherwise read as noise)
    frames = [Image.alpha_composite(Image.new("RGBA", f.size, BASE[2] + (255,)), f).convert("RGB") for f in layers]
    for i, f in enumerate(frames):
        sx, ix, sy, iy = seam_scores(f)
        print(f"f{i:02d} seam LR {sx:5.1f} (inner {ix:5.1f})  TB {sy:5.1f} (inner {iy:5.1f})")
    steps = [diff(list(frames[i].getdata()), list(frames[(i + 1) % len(frames)].getdata())) for i in range(len(frames))]
    print("frame steps:", " ".join(f"{x:.1f}" for x in steps), "(last is the loop seam)")
    w, h = frames[0].size
    sheet = Image.new("RGB", (len(frames) * (w + 2) + 2, h * 2 + 6), (255, 0, 255))
    for i, f in enumerate(frames):  # top row: the frame; bottom row: a 2x1 tiling of its left/right halves swapped (seam in the middle)
        sheet.paste(f, (2 + i * (w + 2), 2))
        sw = Image.new("RGB", (w, h))
        sw.paste(f.crop((w // 2, 0, w, h)), (0, 0))
        sw.paste(f.crop((0, 0, w // 2, h)), (w - w // 2, 0))
        sheet.paste(sw, (2 + i * (w + 2), h + 4))
    sheet.save(d / "contact.png")
    big = [tiled(f, 2).resize((w * 6, h * 6), Image.NEAREST) for f in frames]  # viewing only
    big[0].save(d / "loop_x3.gif", save_all=True, append_images=big[1:], duration=int(1000 / a.fps), loop=0)
    if a.room:
        x, y, rw, rh = map(int, a.rect.split(","))
        room = Image.open(a.room).convert("RGBA")
        comp = []
        for f in layers:
            r = room.copy()
            t = tiled(f, max(math.ceil(rw / w), math.ceil(rh / h)) + 1)
            r.alpha_composite(t.crop((0, 0, rw, rh)), (x, y))
            comp.append(r.convert("RGB"))
        comp[0].save(d / "composite_f00.png")
        comp[0].save(d / "composite.gif", save_all=True, append_images=comp[1:], duration=int(1000 / a.fps), loop=0)
    print("wrote", d / "contact.png", d / "loop_x3.gif")


ap = argparse.ArgumentParser()
sub = ap.add_subparsers(dest="cmd", required=True)
p = sub.add_parser("seed"); p.add_argument("out_dir"); p.add_argument("--size", type=int, default=64)
p.add_argument("--rng", type=int, default=7); p.add_argument("--crests", type=int, default=0)
p.add_argument("--file", default="seed.png"); p.set_defaults(func=cmd_seed)
p = sub.add_parser("gen"); p.add_argument("out_dir"); p.add_argument("name"); p.add_argument("action")
p.add_argument("--frames", type=int, default=8); p.add_argument("--seed", type=int, default=None)
p.add_argument("--reps", type=int, default=2); p.add_argument("--open", action="store_true", help="no last frame")
p.add_argument("--still", default="seed.png", help="first frame (and last unless --open), in out_dir")
p.add_argument("--last", default=None, help="a different last frame, in out_dir")
p.set_defaults(func=cmd_gen)
p = sub.add_parser("keys"); p.add_argument("out_dir"); p.add_argument("--size", type=int, default=64)
p.add_argument("--keys", type=int, default=4); p.add_argument("--rng", type=int, default=7)
p.add_argument("--prefix", default="key"); p.add_argument("--layer", action="store_true")
p.add_argument("--balanced", action="store_true"); p.add_argument("--crests", type=int, default=10); p.set_defaults(func=cmd_keys)
p = sub.add_parser("chain"); p.add_argument("out_dir"); p.add_argument("name"); p.add_argument("action")
p.add_argument("--size", type=int, default=64); p.add_argument("--keys", type=int, default=4)
p.add_argument("--frames", type=int, default=4); p.add_argument("--seed", type=int, default=None)
p.add_argument("--reps", type=int, default=2); p.add_argument("--prefix", default="key")
p.add_argument("--layer", action="store_true", help="transparent keys, no_background"); p.set_defaults(func=cmd_chain)
p = sub.add_parser("snap"); p.add_argument("out_dir"); p.add_argument("name"); p.set_defaults(func=cmd_snap)
p = sub.add_parser("wrap"); p.add_argument("out_dir"); p.add_argument("name"); p.add_argument("--size", type=int, default=64)
p.set_defaults(func=lambda a: wrap_frames(Path(a.out_dir) / a.name, a.size))
p = sub.add_parser("check"); p.add_argument("out_dir"); p.add_argument("name")
p.add_argument("--room"); p.add_argument("--rect"); p.add_argument("--fps", type=float, default=6)
p.set_defaults(func=cmd_check)
a = ap.parse_args()
a.func(a)
