#!/usr/bin/env python3
"""EH lodge font pool (font_lap.png, 16 frames of 100x32, 6 fps): ripple rings from PixelLab in-betweens of keys.
  python3 tools/eh_art/make_water_font.py field <dir> [--room ROOM.png]
  python3 tools/eh_art/make_water_font.py keys  <dir> [--style 2]
  python3 tools/eh_art/make_water_font.py chain <dir> <name> "<action>" [--seed S]
  python3 tools/eh_art/make_water_font.py snap  <dir> <name>
  python3 tools/eh_art/make_water_font.py sheet <dir> <name> <out.png>
  python3 tools/eh_art/make_water_font.py view  <dir> <name> <out.png>
field: a 128x48 crop of the undercroft render round the font (rect 268,180 100x32 at field 14,8), the painted
water's dashes taken out (base.png), and the water mask (mask.png): inside the engine's ellipse and painted as water,
so the rim stone and its dark outline stay transparent in the sheet and the painted stone shows.
keys: keys 0..3 are the loop at frames 0, 4, 8, 12 drawn on base.png in the painted (tinted) tones; key 4 equals
key 0. Style 3 (shipped): still water, a ring of x radius 14, one of 33, the ring lapping the rim. Styles 1 and 2
(rounds 1 and 2) put the drop or the old ring at key 0, and PixelLab answered with extra splashes.
chain: one /animate-with-text-v3 run per key pair (frame_count 4); only the 4 new frames of each run are kept
(the last is PixelLab's redraw of the next key), so all 16 frames are PixelLab's drawing (raw00..raw15).
snap: per water pixel, PixelLab's luma against base.png picks a tone: much lighter -> a ripple tone (RIP),
much darker -> the trough tone, otherwise the base pixel, so the still water never flickers (f00..f15, 100x32).
sheet: the frames in sheet colours, each the smallest value the engine's tint 5c9484 (c * t // 255) turns back
into the shown tone; alpha only on the mask.
The token is read by tools/pixellab_pipeline.py and never printed.

Recipe of the shipped sheet (sources in tools/eh_art/water_sources/font: base, mask, keys, b/raw00..15):
  T=tools/eh_art/make_water_font.py; S=tools/eh_art/water_sources/font
  python3 $T field $S --room <atmo-water renders>/room_eh_lodge_undercroft.png
  python3 $T keys $S --style 3
  A="a single drop falls into the middle of still dark water in a stone font and one thin ripple ring forms|\
one thin ripple ring spreads slowly outward across still dark water, nothing else falls|\
the thin ripple ring reaches the stone rim and laps gently against it, nothing else falls|\
the ripple fades and the dark water goes still, nothing falls, no current"
  python3 $T chain $S b "$A" --seed 901 --segs 1 2     (seed + segment: 902, 903)
  python3 $T chain $S b "$A" --seed 950 --segs 0       (seed 950)
  python3 $T chain $S b "$A" --seed 928 --segs 3       (seed 931)
  python3 $T snap $S b --mix 3       (PixelLab's redraw of key 1 lost the ring: frame 3 shows rings 2 and 4)
  python3 $T sheet $S b public/break_escape/assets/atmosphere/water/font_lap.png
Run from the stored raws, snap and sheet rebuild the shipped sheet byte for byte; a new chain gives new frames."""
import argparse, math, os, sys
from pathlib import Path
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, ".."))
from make_water_flow import FRAMES, tiled  # noqa: E402  (16-frame loop; tiled(im, 1) is a plain copy)

ROOM = "tmp/handover/eh-art/work/atmo-water/renders/room_eh_lodge_undercroft.png"
FX, FY, FW, FH = 254, 172, 128, 48         # field crop in room pixels
RX, RY, RW, RH = 268, 180, 100, 32         # the font's ellipse rect (water-lap.js clips to its ellipseSpan)
OX, OY = RX - FX, RY - FY
TINT = (0x5c, 0x94, 0x84)                  # the undercroft's water tint
# shown tones (after the tint): ripple steps up to one above the painted dash #346e64, and a trough
RIP = [(0x1a, 0x40, 0x40), (0x24, 0x52, 0x4e), (0x34, 0x6e, 0x64), (0x4a, 0x8a, 0x7e)]
TROUGH = (0x0b, 0x21, 0x23)
luma = lambda p: 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]


def in_ellipse(x, y):
    """(x, y) in rect pixels inside the ellipse span, as ellipseSpan in water-lap.js."""
    dy = (y + 0.5 - RH / 2) / (RH / 2)
    if abs(dy) >= 1:
        return False
    half = RW / 2 * math.sqrt(1 - dy * dy)
    return round(RW / 2 - half) <= x < round(RW / 2 + half)


def is_water(p):
    return 22 <= luma(p) < 48 or (p[1] - p[0] > 30 and luma(p) < 120)


def cmd_field(a):
    d = Path(a.dir)
    d.mkdir(parents=True, exist_ok=True)
    room = Image.open(a.room).convert("RGB")
    f = room.crop((FX, FY, FX + FW, FY + FH))
    mask = Image.new("L", (FW, FH), 0)
    for y in range(RH):
        for x in range(RW):
            if in_ellipse(x, y) and is_water(f.getpixel((OX + x, OY + y))):
                mask.putpixel((OX + x, OY + y), 255)
    base = f.copy()
    px = base.load()
    for y in range(FH):                    # dashes out: each light run takes the mean of its row neighbours
        x = 0
        while x < FW:
            if mask.getpixel((x, y)) and luma(px[x, y]) >= 48:
                e = x
                while e < FW and mask.getpixel((e, y)) and luma(px[e, y]) >= 48:
                    e += 1
                nb = [px[i, y] for i in (x - 1, e) if 0 <= i < FW and mask.getpixel((i, y)) and luma(px[i, y]) < 48]
                if not nb:
                    nb = [px[x, y - 1]]
                c = tuple(sum(c[k] for c in nb) // len(nb) for k in range(3))
                for i in range(x, e):
                    px[i, y] = c
                x = e
            else:
                x += 1
    base.save(d / "base.png")
    mask.save(d / "mask.png")
    print("field", FW, "x", FH, "water pixels", sum(1 for v in mask.getdata() if v))


def ring(px, mask, cx, cy, rx, tones, aspect=0.32, gap=None):
    """A 1 px ring of x radius rx about (cx, cy) on water pixels; tones = (far side, sides, near side)."""
    ry = rx * aspect
    n = max(24, int(rx * 8))
    for k in range(n):
        t = 2 * math.pi * k / n
        if gap and gap[0] <= t < gap[1]:
            continue
        x, y = int(round(cx + rx * math.cos(t))), int(round(cy + ry * math.sin(t)))
        if 0 <= x < FW and 0 <= y < FH and mask.getpixel((x, y)):
            s = math.sin(t)
            px[x, y] = tones[0] if s < -0.5 else tones[2] if s > 0.5 else tones[1]


def lap(px, mask, phase, faint=False):
    """Water pixels touching the rim brighten where the arriving ring meets them (phase 0..1 round the rim)."""
    for y in range(FH):
        for x in range(FW):
            if not mask.getpixel((x, y)):
                continue
            edge = any(not mask.getpixel((x + dx, y + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                       if 0 <= x + dx < FW and 0 <= y + dy < FH)
            if edge:
                t = math.atan2((y - FH / 2) / 0.32, x - FW / 2)
                if math.cos(2 * t + phase * 2 * math.pi) > 0.1:
                    px[x, y] = RIP[1 if faint else 2] if math.sin(t) < 0 else RIP[0 if faint else 1]


def cmd_keys(a):
    d = Path(a.dir)
    base = Image.open(d / "base.png").convert("RGB")
    mask = Image.open(d / "mask.png")
    cx, cy = OX + RW / 2 - 0.5, OY + RH / 2 - 0.5
    far = (RIP[3], RIP[2], RIP[1])         # outer ring: lit on the far side
    faint = (RIP[1], RIP[1], RIP[0])       # the ring behind it
    plans = {1: {0: dict(splash=True, lap=True, inner=46), 1: dict(outer=15, inner=6), 2: dict(outer=28, inner=18),
                 3: dict(outer=41, inner=31)},
             # style 2: key 0 is still water with the old ring dying on the rim; PixelLab lets the drop fall
             2: {0: dict(lap=True, lapfaint=True), 1: dict(outer=12), 2: dict(outer=26), 3: dict(outer=40)},
             # style 3: drop and ring (0-4), ring widens (4-8), ring laps the rim (8-12), water settles (12-16)
             3: {0: dict(), 1: dict(outer=14), 2: dict(outer=33), 3: dict(lap=True)}}
    plan = plans[a.style]
    for n in range(5):
        k = plan[n % 4]
        im = base.copy()
        px = im.load()
        if k.get("lap"):
            lap(px, mask, 0.0, faint=k.get("lapfaint", False))
        if k.get("inner"):
            ring(px, mask, cx, cy, k["inner"], faint)
        if k.get("outer"):
            ring(px, mask, cx, cy, k["outer"], far)
        if k.get("splash"):
            for x, y, c in ((0, 0, RIP[3]), (-1, 0, RIP[2]), (1, 0, RIP[2]), (0, -1, RIP[1]), (0, 1, RIP[1])):
                px[int(cx) + x, int(cy) + y] = c
        im.save(d / f"key{n}.png")
    print("keys 0 .. 4 (key 4 = key 0)")


def cmd_chain(a):
    import pixellab_pipeline as P
    d = Path(a.dir)
    o = d / a.name
    o.mkdir(exist_ok=True)
    api = P.PixelLab()
    per = FRAMES // 4
    for n in a.segs:                       # a rerun of some segments overwrites only their raw frames
        k = n * per
        first = tiled(Image.open(d / f"key{n}.png").convert("RGB"), 1)
        last = tiled(Image.open(d / f"key{n + 1}.png").convert("RGB"), 1)
        acts = a.action.split("|")         # one action for every segment, or four separated by |
        body = {"first_frame": P.b64_image(first), "last_frame": P.b64_image(last), "action": acts[n % len(acts)],
                "frame_count": FRAMES // 4, "no_background": False, "seed": (a.seed or 0) and a.seed + n}
        resp = api.post("/animate-with-text-v3", body)
        res, usage = api.wait_job(resp["background_job_id"], f"{a.name} seg{n}")
        print(f"seg{n} usage:", usage or resp.get("usage"))
        frames = [P.decode_image(x).convert("RGB") for x in P.find_images(res)]
        print(f"seg{n} images:", len(frames), frames[0].size if frames else None)
        for f in frames[-(FRAMES // 4):]:
            f.save(o / f"raw{k:02d}.png")
            k += 1
    print("segments run:", a.segs)


def cmd_snap(a):
    d = Path(a.dir)
    o = d / a.name
    base = Image.open(d / "base.png").convert("RGB")
    mask = Image.open(d / "mask.png")
    for i, p in enumerate(sorted(o.glob("raw[0-9][0-9].png"))):
        raw = Image.open(p).convert("RGB")
        out = Image.new("RGB", (RW, RH))
        for y in range(RH):
            for x in range(RW):
                b = base.getpixel((OX + x, OY + y))
                if not mask.getpixel((OX + x, OY + y)):
                    out.putpixel((x, y), b)
                    continue
                dl = luma(raw.getpixel((OX + x, OY + y))) - luma(b)
                c = b
                for th, tone in zip(a.steps, RIP):
                    if dl >= th:
                        c = tone
                if dl <= -a.dark:
                    c = TROUGH
                out.putpixel((x, y), c)
        out.save(o / f"f{i:02d}.png")
    for n in a.mix:                        # loop repair: a frame PixelLab left nearly blank takes the lighter
        prev, nxt = (Image.open(o / f"f{(n + s) % FRAMES:02d}.png").convert("RGB") for s in (-1, 1))
        out = Image.new("RGB", (RW, RH))   # pixel of its two neighbours (both rings show for one frame)
        for y in range(RH):
            for x in range(RW):
                p, q = prev.getpixel((x, y)), nxt.getpixel((x, y))
                out.putpixel((x, y), p if luma(p) >= luma(q) else q)
        out.save(o / f"f{n:02d}.png")
    print("snapped", o, "mixed", a.mix)


def untint(c):
    """Smallest sheet value v with v * t // 255 == c per channel (nearest reachable if none)."""
    out = []
    for ch, t in zip(c, TINT):
        v = next((v for v in range(256) if v * t // 255 >= ch), 255)
        out.append(v)
    return tuple(out)


def cmd_sheet(a):
    d = Path(a.dir)
    o = d / a.name
    mask = Image.open(d / "mask.png").crop((OX, OY, OX + RW, OY + RH))
    fr = [Image.open(p).convert("RGB") for p in sorted(o.glob("f[0-9][0-9].png"))]
    assert len(fr) == FRAMES, len(fr)
    out = Image.new("RGBA", (RW * FRAMES, RH), (0, 0, 0, 0))
    cache = {}
    for i, f in enumerate(fr):
        for y in range(RH):
            for x in range(RW):
                if mask.getpixel((x, y)):
                    c = f.getpixel((x, y))
                    if c not in cache:
                        cache[c] = untint(c)
                    out.putpixel((i * RW + x, y), cache[c] + (255,))
    out.save(a.out)
    print("wrote", a.out, len(cache), "colours")


def cmd_view(a):
    """Keys or frames 4 a row at x4 for looking at."""
    d = Path(a.dir)
    names = sorted((d / a.name).glob("f[0-9][0-9].png")) if a.name != "keys" else sorted(d.glob("key[0-9].png"))
    ims = [Image.open(p).convert("RGB") for p in names]
    w, h = ims[0].size
    out = Image.new("RGB", (4 * (w + 2), ((len(ims) + 3) // 4) * (h + 2)), (60, 0, 60))
    for i, im in enumerate(ims):
        out.paste(im, ((i % 4) * (w + 2), (i // 4) * (h + 2)))
    out.resize((out.width * 4, out.height * 4), Image.NEAREST).save(a.out)
    print("wrote", a.out)


ap = argparse.ArgumentParser()
sub = ap.add_subparsers(dest="cmd", required=True)
p = sub.add_parser("field"); p.add_argument("dir"); p.add_argument("--room", default=ROOM); p.set_defaults(func=cmd_field)
p = sub.add_parser("keys"); p.add_argument("dir"); p.add_argument("--style", type=int, default=2)
p.set_defaults(func=cmd_keys)
p = sub.add_parser("chain"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("action")
p.add_argument("--seed", type=int, default=None)
p.add_argument("--segs", type=int, nargs="+", default=[0, 1, 2, 3], help="segments to run (key n to key n+1)")
p.set_defaults(func=cmd_chain)
p = sub.add_parser("snap"); p.add_argument("dir"); p.add_argument("name")
p.add_argument("--steps", type=float, nargs=4, default=(8, 18, 32, 52), help="luma rise for each RIP tone")
p.add_argument("--dark", type=float, default=18, help="luma fall for the trough tone")
p.add_argument("--mix", type=int, nargs="*", default=[], help="frames to replace with their neighbours' lighter pixels")
p.set_defaults(func=cmd_snap)
p = sub.add_parser("sheet"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("out"); p.set_defaults(func=cmd_sheet)
p = sub.add_parser("view"); p.add_argument("dir"); p.add_argument("name"); p.add_argument("out"); p.set_defaults(func=cmd_view)
if __name__ == "__main__":
    a = ap.parse_args()
    a.func(a)
