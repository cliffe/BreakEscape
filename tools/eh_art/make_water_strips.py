#!/usr/bin/env python3
"""EH lodge water loops 2 and 3 for the waterLap effect: strips that tile along x only.
  shore   64x16 foam layer that rides up to the kerb line (row 0) and draws back (loop 2)
  channel 64x24 current layer, dashes that grow, travel east and fade (loop 3)
  font    100x32 still pool in an ellipse: slow drip rings and a slosh along the rim (loop 4)
The channel and font in use are drawn frame by frame here with no PixelLab step (`draw`):
  python3 tools/eh_art/make_water_strips.py draw  <dir> <name> --loop channel|font
then `sheet` writes the 16-frame row. The shore loop below still comes from PixelLab in-betweens.
Shore method (and the first channel): the same as make_water_loop.py (loop 1): as make_water_loop.py (loop 1): my own procedural keyframes (a closed cycle of 4,
key 4 == key 0, transparent layers with binary alpha), PixelLab /animate-with-text-v3 draws the
in-betweens of each key pair, a per-row min-cut makes each frame wrap at 64 px without resampling,
then a nearest-colour snap to the loop's palette.
  python3 tools/eh_art/make_water_strips.py keys  <dir> --loop shore [--rng N] [--prefix k]
  python3 tools/eh_art/make_water_strips.py chain <dir> <name> "<action>" --loop shore --seed S [--prefix k]
  python3 tools/eh_art/make_water_strips.py wrap  <dir> <name> --loop shore [--band B]
  python3 tools/eh_art/make_water_strips.py snap  <dir> <name> --loop shore
  python3 tools/eh_art/make_water_strips.py fix   <dir> <name> --loop shore   (hand fixes in FIXES)
  python3 tools/eh_art/make_water_strips.py check <dir> <name> --loop shore [--room r.png --rect x,y,w,h] [--fps 8]
  python3 tools/eh_art/make_water_strips.py sheet <dir> <name> <out.png>
PixelLab sees a 128x128 field: the strip tiled twice along x and stacked in bands down the canvas
(shore 8 bands of 16 rows; channel 5 bands of 24 rows under a 4-row clear top). One fixed band is
cut out of every returned frame (no rescaling). The token is read by tools/pixellab_pipeline.py and
never printed."""
import argparse, math, os, random, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

W = 64
FIELD = 128
TROUGH = (0x0a, 0x11, 0x17)      # quay waterline trough, sampled at y 248
DIM = (0x21, 0x3e, 0x4d)
DASH = [(0x2d, 0x4a, 0x5a), (0x3e, 0x62, 0x74), (0x68, 0x92, 0xa6)]
FOAM = (0x9a, 0xbc, 0xc8)
# culvert current, sampled from room_eh_lodge_culvert's painted dashes
CUR = [(0x27, 0x44, 0x4d), (0x35, 0x56, 0x5f), (0x4a, 0x69, 0x73), (0x6f, 0x93, 0x9c)]
CTROUGH = (0x07, 0x14, 0x1c)
# brighter steps above CUR for the drawn channel and font: the culvert's light map keeps about 0.4 of them
LIT = [(0x6a, 0x8e, 0x98), (0x8c, 0xb0, 0xba), (0xb6, 0xd2, 0xd8)]
LOOPS = {
    "shore": {"h": 16, "bands": 8, "top": 0, "band": 3, "snap": [TROUGH, DIM] + DASH + [FOAM]},
    "channel": {"h": 24, "bands": 5, "top": 4, "band": 2, "snap": [CTROUGH] + CUR},
    "font": {"h": 32, "w": 100},
}


def ramp(age, life, top=4):
    """Brightness step 1..top of a feature `age` frames into a `life`-frame life (one step a frame in and out),
    or -1 when it is not alive."""
    return min(age + 1, life - age, top) if 0 <= age < life else -1


# channel streak colours by step: (tail, body, head, tip); the tip pixel leads the head
STREAK_STEPS = {1: (CUR[1], CUR[2], LIT[0], None), 2: (CUR[2], LIT[0], LIT[1], None),
                3: (CUR[2], LIT[0], LIT[1], LIT[2]), 4: (LIT[0], LIT[1], LIT[1], LIT[2])}
# sheen patches: (centre row, x0, birth, life); an 18 x 3 checker of CUR[2] carried 2 px a frame
SHEENS = [(12, 6, 0, 12), (5, 40, 6, 12), (18, 24, 11, 12)]
# dark trough ripples between the streaks, same fields as STREAKS: they show on pale water (the crypt) and all but
# vanish on the culvert's dark water
TROUGHS = [(8, 10, 4, 13, 10, 3), (12, 46, 12, 13, 9, 3), (16, 30, 1, 13, 10, 3), (5, 16, 13, 12, 8, 2),
           (18, 56, 6, 12, 8, 2), (7, 52, 9, 13, 9, 3), (14, 4, 7, 13, 10, 3), (10, 34, 15, 12, 8, 3),
           (17, 44, 11, 12, 8, 2)]


# channel streaks: (row, x0, birth frame, life, full length, px per frame). Rows 9-14 hold three (the undercroft
# crops the loop to them), rows 4-19 hold five more (the crypt crops to those); births are spread so every frame
# shows four or five. Mid-channel streaks move 2 px a frame, the slower ones near the banks 1.
STREAKS = [
    (10, 3, 0, 10, 12, 2), (13, 37, 5, 10, 10, 2), (11, 22, 11, 10, 13, 2),
    (6, 48, 2, 10, 9, 2), (17, 12, 8, 10, 11, 2), (15, 52, 14, 9, 8, 2),
    (4, 28, 9, 9, 7, 1), (19, 40, 3, 9, 7, 1),
]


def channel_frame(f):
    """Frame f (0-15) of the drawn channel, everything carried east with the flow: sheen patches (a 2-step
    checker that thickens and thins), a lap band along each bank (rows 0-2 and 21-23) whose crests travel 2 px
    a frame (period 32 px, so the strip wraps at 64 and the loop closes at 16 frames), and streaks that
    brighten, travel and fade, each with a dark shadow under its middle."""
    h = LOOPS["channel"]["h"]
    im = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    px = im.load()
    for y0, x0, birth, life in SHEENS:
        age = (f - birth) % 16
        st = ramp(age, life, 3)
        if st < 0:
            continue
        left = x0 + 2 * age
        for dy, half in ((-1, 6), (0, 9), (1, 6)):
            for i in range(9 - half, 9 + half):
                keep = (i + dy) % 2 == 0 if st >= 2 else (i + dy) % 4 == 0
                if keep and (st == 3 or dy == 0 or i % 3):
                    put(px, left + i, y0 + dy, CUR[2], h)
    for row0, row1, row2, shift in ((0, 1, 2, 0), (h - 1, h - 2, h - 3, 11)):
        for x in range(W):
            s = math.sin(2 * math.pi * (x - 2 * f + shift) / 32)
            if s > 0.55:                    # a crest riding up the bank
                put(px, x, row0, LIT[1] if s > 0.85 else LIT[0], h)
                put(px, x, row1, LIT[0] if s > 0.85 else CUR[2], h)
                if s > 0.85 and x % 2:
                    put(px, x, row2, CUR[2], h)
            elif s > -0.35:
                put(px, x, row0, CUR[2], h)
                if s > 0.2 and x % 2 == 0:
                    put(px, x, row1, CUR[1], h)
    for y, x0, birth, life, full, v in STREAKS:
        age = (f - birth) % 16
        st = ramp(age, life)
        if st < 0:
            continue
        head = x0 + v * age
        length = min(full, 2 + 3 * age, 2 + 3 * (life - 1 - age))
        tail, body, hd, tip = STREAK_STEPS[st]
        for i in range(length):           # tail (i = 0) to head (i = length - 1)
            near = length - 1 - i
            put(px, head - length + 1 + i, y, hd if near <= 2 else (body if i >= length // 4 else tail), h)
        if tip:
            put(px, head + 1, y, tip, h)
        if st >= 2:
            for i in range(1, length - 1):
                put(px, head - length + 1 + i, y + 1, CTROUGH, h)   # shadow under the body, tail + 1 to head - 1
                if length // 3 <= i < length - 3:
                    put(px, head - length + 1 + i, y + 2, CUR[0], h)  # a second, paler row under its middle
    for y, x0, birth, life, full, v in TROUGHS:
        age = (f - birth) % 16
        if ramp(age, life) < 0:
            continue
        head = x0 + v * age
        length = min(full, 2 + 2 * age, 2 + 2 * (life - 1 - age))
        for i in range(length):
            put(px, head - i, y, CTROUGH if 0 < i < length - 1 else CUR[0], h)
    return im


def ellipse_span(w, h, row):
    """[start, end) columns of `row` inside a w x h ellipse, as ellipseSpan in water-lap.js."""
    dy = (row + 0.5 - h / 2) / (h / 2)
    if abs(dy) >= 1:
        return 0, 0
    half = (w / 2) * math.sqrt(1 - dy * dy)
    return round(w / 2 - half), round(w / 2 + half)


# font drips, all from one point: (birth frame, turn of the arc pattern in radians); each ring lives 12 of the 16 frames
DRIP_X, DRIP_Y = 46, 15
DRIPS = [(0, 0.0), (8, 0.45)]
FONT_ASPECT = 0.34          # ring height / width, about the font's own 32 / 100
# ripple arcs: (angle of the arc centre, length in px); y grows downward, so angles 0..pi are the near half
FONT_ARCS = [(1.75, 8), (-1.45, 6), (2.6, 5), (0.95, 5), (-2.4, 4), (-0.6, 3)]
# the two ripple tones before the room tint; under the undercroft tint #5c9484 they land on #2e665c (about the
# painted font's light dash #346e64) and #4a8a7e (one step above it, the most the brief allows)
FONT_ARC = [(0x80, 0xb0, 0xb2), (0xce, 0xee, 0xf4)]


def font_frame(f):
    """Frame f (0-15) of the font loop, drawn for a 100 x 32 ellipse rect (the engine clips to the same span).
    Two drips a loop from one point, each a splash and then a ring of short broken arcs (two tones) that widens
    slowly and fades out well inside the rim, and a slosh along the rim: the left and right ends take turns
    catching the light and riding one pixel up the stone."""
    w, h = LOOPS["font"]["w"], LOOPS["font"]["h"]
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    spans = [ellipse_span(w, h, r) for r in range(h)]
    inside = lambda x, y, m: 0 <= y < h and spans[y][0] + m <= x < spans[y][1] - m and m <= y < h - m

    def dot(x, y, col, m=1):
        if inside(x, y, m):
            px[x, y] = col + (255,)

    cx, cy, rx, ry = w / 2, h / 2, w / 2, h / 2
    for y in range(h):          # the rim: the first and last pixel of each row inside the ellipse
        a, b = spans[y]
        if b <= a:
            continue
        for x, side in ((a, -1), (b - 1, 1)):
            s = side * math.sin(2 * math.pi * f / 16) + 0.25 * ((y - cy) / ry)
            if s > 0.45:
                px[x, y] = (DASH[2] if s > 0.8 else DASH[1]) + (255,)
                dot(x - side, y, DASH[0], 0)        # the lap riding one pixel up the inner face
    for birth, turn in DRIPS:
        age = (f - birth) % 16
        if age >= 12:
            continue
        if age == 0:                                  # the drop lands: a 3 px splash
            for x in range(DRIP_X - 1, DRIP_X + 2):
                put_in(px, inside, x, DRIP_Y, FONT_ARC[1])
            continue
        r = 2.5 + 2.3 * age
        for x, y, near in ring_arcs(r, turn, age):
            col = FONT_ARC[1] if near and age <= 6 else FONT_ARC[0]
            put_in(px, inside, x, y, col)
    return im


def put_in(px, inside, x, y, col):
    """A ripple pixel; the rings are sized to stay 3 px inside the rim, so one outside is a drawing error."""
    if not inside(x, y, 3):
        raise ValueError(f"font ripple pixel {x},{y} reaches the rim")
    px[x, y] = col + (255,)


def ring_arcs(r, turn, age):
    """Pixels (x, y, near) of the broken arcs of a ring of x radius r about the drip point. Each arc keeps a fixed
    length in px (FONT_ARCS) about a fixed angle, so the arcs ride outward as the ring widens and the gaps grow;
    arcs are taken in order only while they cover under 0.55 of the ring, so no frame shows a whole ellipse. In its
    last two frames a ring keeps only every other arc, a px shorter."""
    b = FONT_ASPECT * r
    steps = 720
    pts = [(r * math.cos(2 * math.pi * k / steps), b * math.sin(2 * math.pi * k / steps)) for k in range(steps)]
    s = [0.0]
    for k in range(1, steps + 1):
        (x0, y0), (x1, y1) = pts[k - 1], pts[k % steps]
        s.append(s[-1] + math.hypot(x1 - x0, y1 - y0))
    per = s[-1]
    out, used, drawn = [], 0.0, 0
    for i, (theta, length) in enumerate(FONT_ARCS):
        if age >= 10:
            if i % 2:
                continue
            length -= 1
        if b < 3 and math.sin(theta + turn) <= 0:
            continue                      # a small ring shows its near half only (two close rows read as "=")
        if used + length > 0.4 * per or drawn == 5:
            break
        used += length
        drawn += 1
        k0 = int(((theta + turn) % (2 * math.pi)) / (2 * math.pi) * steps)
        run, seen = [], set()
        for k in range(steps):            # walk both ways from the arc centre until half its length is covered
            kk = (k0 + (k // 2 + 1) * (1 if k % 2 else -1)) % steps if k else k0
            ds = abs(s[kk] - s[k0])
            ds = min(ds, per - ds)
            if ds > length / 2:
                continue
            p = (int(round(DRIP_X + pts[kk][0])), int(round(DRIP_Y + pts[kk][1])))
            if p not in seen:
                seen.add(p)
                run.append(p + (pts[kk][1] > 0,))
        out += run
    return out


def cmd_draw(a):
    d = Path(a.out_dir) / a.name
    d.mkdir(parents=True, exist_ok=True)
    fn = channel_frame if a.loop == "channel" else font_frame
    ims = [fn(i) for i in range(16)]
    for i, im in enumerate(ims):
        im.save(d / f"f{i:02d}.png")
    print("drew", len(ims), "frames", ims[0].size, "into", d)


def put(px, x, y, col, h):
    if 0 <= y < h:
        px[x % W, y] = col + (255,)


def shore_key(n, rng, keys=4, dense=False):
    """Key n of the lap cycle. 0: foam up on the kerb line; 1: draining back as lace; 2: low water,
    a wet sheen and loose bubbles; 3: the next swell's crest coming in. Every curve uses whole
    periods across 64 px, so the strip wraps."""
    h = LOOPS["shore"]["h"]
    rnd = random.Random(rng)
    ph = [rnd.random() * 2 * math.pi for _ in range(3)]
    bub = [(rnd.randrange(W), rnd.randrange(h), rnd.randrange(keys)) for _ in range(28)]
    n %= keys
    im = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    px = im.load()

    def scallop(x, amp):
        return amp * (0.9 * math.sin(2 * math.pi * x / W + ph[0]) + 0.6 * math.sin(4 * math.pi * x / W + ph[1])
                      + 0.4 * math.sin(8 * math.pi * x / W + ph[2]))

    for x in range(W):
        s = scallop(x, 1.0)
        if n == 0:      # foam up against the kerb: a solid top, a broken lower edge
            depth = 2 + int(round(1.2 + s))
            for y in range(0, depth):
                put(px, x, y, FOAM if y == 0 or (y == 1 and (x + y) % 3) else DASH[2], h)
            put(px, x, depth, DASH[1] if x % 2 else DASH[0], h)
            put(px, x, depth + 1, TROUGH, h)
        elif n == 1:    # draining back: lace two to six rows out, a thin wet line at the kerb
            front = 3 + int(round(1.0 + s))
            if (x + 1) % 3:
                put(px, x, 0, DASH[0], h)
            put(px, x, front, DASH[2] if (x // 2) % 3 == 0 else DASH[1], h)
            if (x * 7 + 3) % 5 < 2:
                put(px, x, front + 1, DASH[1], h)
            if (x * 5 + 1) % 7 == 0:
                put(px, x, front - 2, DASH[0], h)
            put(px, x, front + 2, TROUGH, h)
        elif n == 2:    # low water: wet sheen only at the kerb, the backwash crest far out
            if x % 4 == 0 or x % 4 == 1 and s > 0:
                put(px, x, 0, DIM, h)
            far = 9 + int(round(0.8 * s))
            if (x // 3) % 4 != 3:
                put(px, x, far, DASH[0], h)
            put(px, x, far + 1, TROUGH, h)
            if dense and (x * 5 + 2) % 6 < 2:   # lace left over from the drain
                put(px, x, 4 + int(round(0.6 * s)), DASH[0], h)
        else:           # the next swell comes in: a crest out from the kerb with a trough below
            mid = (3 if dense else 5) + int(round(0.8 * s))
            put(px, x, mid, DASH[1] if (x // 3) % 3 else DASH[2], h)
            if (x // 2) % 4 == 0 or dense and (x // 2) % 4 == 2:
                put(px, x, mid - 1, FOAM if dense and (x // 2) % 8 == 0 else DASH[0], h)
            put(px, x, mid + 1, TROUGH, h)
    for bx, by, life in bub:   # loose bubbles: each shows on two keys, drifting out with the drain
        st = (n + life) % keys
        if st < 2 and 2 <= by + 2 * st < h - 1:
            put(px, bx + st, by + 2 * st, DASH[1] if st == 0 else DASH[0], h)
    return im


def channel_key(n, rng, keys=4, dashes=16, drift=8):
    """Key n of the current: each dash steps through grow, full, shrink, gone, moving `drift` px east
    a step (it resets while gone); lives are dealt round-robin so every key shows the same number of
    dashes at each stage. Rows 2 and 21 stay clear of the banks."""
    h = LOOPS["channel"]["h"]
    rnd = random.Random(rng)
    im = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    px = im.load()
    n %= keys
    rows = list(range(3, h - 3))
    for c in range(dashes):
        x0, y0 = rnd.randrange(W), rnd.choice(rows)
        life, full = c % keys, (6, 8, 10)[(c // keys) % 3]
        stage = (n + life) % keys
        length = {0: full // 2, 1: full, 2: full - 3}.get(stage, 0)
        x0 = x0 + drift * stage + (full - length)
        for i in range(length):
            col = CUR[2] if stage == 1 and i >= length - 3 else (CUR[1] if i >= length // 3 else CUR[0])
            put(px, x0 + i, y0, col, h)
        if stage == 1:
            put(px, x0 + length, y0, CUR[3], h)          # bright head
            put(px, x0 + length // 2, y0 + 1, CTROUGH, h)  # dark under-shadow
    for g in range(10):  # glints: one pixel, two keys each, carried with the flow
        x0, y0, life = rnd.randrange(W), rnd.choice(rows), g % keys
        st = (n + life) % keys
        if st < 2:
            put(px, x0 + drift * st, y0, CUR[3] if st == 0 else CUR[2], h)
    return im


def key_image(loop, n, rng, dense=False):
    return shore_key(n, rng, dense=dense) if loop == "shore" else channel_key(n, rng)


def field(strip, loop):
    """128x128 transparent canvas: the strip twice along x, stacked in bands down the canvas."""
    L = LOOPS[loop]
    out = Image.new("RGBA", (FIELD, FIELD), (0, 0, 0, 0))
    for b in range(L["bands"]):
        for i in range(FIELD // W):
            out.paste(strip, (i * W, L["top"] + b * L["h"]))
    return out


def view(im, bg, scale=4):
    """Viewing copy only: the layer over flat water, enlarged with nearest."""
    base = Image.new("RGBA", im.size, bg + (255,))
    base.alpha_composite(im)
    return base.convert("RGB").resize((im.width * scale, im.height * scale), Image.NEAREST)


def bg_of(loop):
    return (0x11, 0x1c, 0x26) if loop == "shore" else (0x0b, 0x1d, 0x27)


def cmd_keys(a):
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    ims = [key_image(a.loop, n, a.rng, a.dense) for n in range(5)]
    for n, im in enumerate(ims):
        im.save(out / f"{a.prefix}{n}.png")
    print("last key equals key 0:", list(ims[4].getdata()) == list(ims[0].getdata()))
    h = ims[0].height
    sheet = Image.new("RGB", (W * 2 * 4 + 8, (h * 4 + 4) * 5), (255, 0, 255))
    for n, im in enumerate(ims):
        two = Image.new("RGBA", (W * 2, h))
        two.paste(im, (0, 0)); two.paste(im, (W, 0))
        sheet.paste(view(two, bg_of(a.loop)), (4, n * (h * 4 + 4)))
    sheet.save(out / f"{a.prefix}_view.png")


def cmd_chain(a):
    """One /animate-with-text-v3 run per key pair; raws pooled in play order (each run's own last
    frame dropped: the next run starts on that key), then wrapped and snapped."""
    import pixellab_pipeline as P
    out = Path(a.out_dir)
    d = out / a.name
    d.mkdir(exist_ok=True)
    api = P.PixelLab()
    k = 0
    for n in range(4):
        first = field(Image.open(out / f"{a.prefix}{n}.png").convert("RGBA"), a.loop)
        last = field(Image.open(out / f"{a.prefix}{n + 1}.png").convert("RGBA"), a.loop)
        body = {"first_frame": P.b64_image(first), "last_frame": P.b64_image(last), "action": a.action,
                "frame_count": a.frames, "no_background": True, "seed": a.seed + n}
        resp = api.post("/animate-with-text-v3", body)
        last_resp, usage = api.wait_job(resp["background_job_id"], f"{a.name} seg{n}")
        print(f"seg{n} usage:", usage or resp.get("usage"))
        frames = [P.decode_image(x).convert("RGBA") for x in P.find_images(last_resp)]
        for f in frames[:-1]:
            f.save(d / f"raw{k:02d}.png")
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
            best = min((acc[y - 1][k], k) for k in (c - 1, c, c + 1) if lo <= k <= hi)
            acc[y][c], back[y][c] = best[0] + cost[y][c], best[1]
    c = min(range(lo, hi + 1), key=lambda k: acc[h - 1][k])
    path = [0] * h
    for y in range(h - 1, -1, -1):
        path[y] = c
        c = back[y][c]
    return path


def cmd_wrap(a, margin=8):
    """Cut band B (128 x h) out of each raw, then make it wrap at 64: tile pixel (x, y) comes from raw
    (x + 64, y) left of a per-row cut and from raw (x, y) right of it, so the wrap seam is two raw
    neighbours; one cut for every frame, where the two copies agree best. No resampling."""
    L = LOOPS[a.loop]
    d = Path(a.out_dir) / a.name
    band = L["band"] if a.band is None else a.band
    y0 = L["top"] + band * L["h"]
    raws = [Image.open(p).convert("RGBA").crop((0, y0, FIELD, y0 + L["h"])) for p in sorted(d.glob("raw[0-9][0-9].png"))]
    px = [r.load() for r in raws]
    dd = lambda p, q: sum(abs(u - v) for u, v in zip(p, q))
    cost = [[sum(dd(p[c + W, y], p[c, y]) + dd(p[c - 1 + W, y], p[c - 1, y]) for p in px) if margin <= c <= W - margin else 0
             for c in range(W)] for y in range(L["h"])]
    cx = cut_path(cost, margin, W - margin)
    for i, p in enumerate(px):
        t = Image.new("RGBA", (W, L["h"]))
        tp = t.load()
        for y in range(L["h"]):
            for x in range(W):
                tp[x, y] = p[x + W, y] if x < cx[y] else p[x, y]
        t.save(d / f"f{i:02d}.png")
    print("wrapped", len(px), "frames from band", band, "; cut x", min(cx), "-", max(cx))


def grey_fill(r, g, b):
    """The flat mid-grey PixelLab paints behind sparse layers (about 124-131 on every channel)."""
    return max(r, g, b) - min(r, g, b) < 14 and 95 <= (r + g + b) / 3 <= 170


def cmd_snap(a):
    """Alpha to 0 or 255 (at 128); PixelLab's grey fill to clear; opaque pixels to the nearest palette
    colour. The darkest colour (trough) is kept only within two rows under a lighter pixel, so filled
    dark blobs drop out and the trough stays a shadow line under a crest."""
    pal = LOOPS[a.loop]["snap"]
    dark = pal[0]
    d = Path(a.out_dir) / a.name
    for p in sorted(d.glob("f[0-9][0-9].png")):
        im = Image.open(p).convert("RGBA")
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, al = px[x, y]
                if al < 128 or grey_fill(r, g, b):
                    px[x, y] = (0, 0, 0, 0)
                else:
                    px[x, y] = min(pal, key=lambda q: (q[0] - r) ** 2 + (q[1] - g) ** 2 + (q[2] - b) ** 2) + (255,)
        lit = lambda x, y: y >= 0 and px[x, y][3] and px[x, y][:3] != dark
        drop = [(x, y) for y in range(im.height) for x in range(im.width)
                if px[x, y][3] and px[x, y][:3] == dark and not (lit(x, y - 1) or lit(x, y - 2))]
        for x, y in drop:
            px[x, y] = (0, 0, 0, 0)
        im.save(p)
    print("snapped", d)


# Hand fixes per candidate, applied after snap in this order (each op is idempotent):
#   ("clear_rows", y0, y1)        clear rows y0..y1 in every frame (stray PixelLab rows)
#   ("mix", t, a, b)              frame t = 2-step checker dither of frames a and b (replaces a hold)
#   ("over", t, a, b)             frame t = frame a laid over frame b (replaces a hold)
#   ("add_shifted", t, s, dy)     add frame s, moved dy rows down, under frame t's own pixels
# Run wrap and snap again before fix: fix reads frames it may already have changed.
FIXES = {
    ("shore", "b"): [("mix", 1, 0, 2), ("add_shifted", 10, 11, 3), ("clear_rows", 14, 15)],
    ("channel", "b"): [("clear_rows", 21, 23)],   # rows 21-23 lie against the bank: keep them clear
}


def cmd_fix(a):
    d = Path(a.out_dir) / a.name
    paths = sorted(d.glob("f[0-9][0-9].png"))
    fr = [Image.open(p).convert("RGBA") for p in paths]
    for op in FIXES.get((a.loop, a.name), []):
        if op[0] == "clear_rows":
            for f in fr:
                px = f.load()
                for y in range(op[1], min(op[2] + 1, f.height)):
                    for x in range(f.width):
                        px[x, y] = (0, 0, 0, 0)
        elif op[0] == "mix":
            t, pa, pb = fr[op[1]].load(), fr[op[2]].load(), fr[op[3]].load()
            for y in range(fr[op[1]].height):
                for x in range(W):
                    t[x, y] = pa[x, y] if (x + y) % 2 == 0 else pb[x, y]
        elif op[0] == "over":
            t, pa, pb = fr[op[1]].load(), fr[op[2]].load(), fr[op[3]].load()
            for y in range(fr[op[1]].height):
                for x in range(W):
                    t[x, y] = pa[x, y] if pa[x, y][3] else pb[x, y]
        elif op[0] == "add_shifted":
            t, s, dy = fr[op[1]].load(), fr[op[2]].load(), op[3]
            h = fr[op[1]].height
            for y in range(h - dy):
                for x in range(W):
                    if s[x, y][3] and not t[x, y + dy][3]:
                        t[x, y + dy] = s[x, y]
    for p, f in zip(paths, fr):
        f.save(p)
    print("fixed", d, FIXES.get((a.loop, a.name), "(no fixes)"))


def diff(a, b):
    return sum(abs(p - q) for pa, pb in zip(a, b) for p, q in zip(pa, pb)) / max(1, len(a))


def tile_along(f, w, offset=0):
    out = Image.new("RGBA", (w, f.height), (0, 0, 0, 0))
    x = -offset
    while x < w:
        out.paste(f, (x, 0))
        x += f.width
    return out


def cmd_check(a):
    d = Path(a.out_dir) / a.name
    layers = [Image.open(p).convert("RGBA") for p in sorted(d.glob("f[0-9][0-9].png"))]
    bg = bg_of(a.loop)
    flat = []
    for f in layers:
        base = Image.new("RGBA", f.size, bg + (255,))
        base.alpha_composite(f)
        flat.append(base.convert("RGB"))
    for i, f in enumerate(flat):
        px = f.load()
        col = lambda x: [px[x, y] for y in range(f.height)]
        inner = sum(diff(col(x), col(x + 1)) for x in range(W - 1)) / (W - 1)
        print(f"f{i:02d} seam {diff(col(W - 1), col(0)):5.1f} (inner {inner:5.1f})  opaque {sum(1 for p in layers[i].getdata() if p[3])}")
    steps = [diff(list(flat[i].getdata()), list(flat[(i + 1) % len(flat)].getdata())) for i in range(len(flat))]
    print("frame steps:", " ".join(f"{x:.1f}" for x in steps), "(last is the loop seam)")
    h = layers[0].height
    sheet = Image.new("RGB", ((W * 3) * 4 + 8, (h * 4 + 4) * len(layers)), (255, 0, 255))
    for i, f in enumerate(layers):
        sheet.paste(view(tile_along(f, W * 3), bg), (4, i * (h * 4 + 4)))
    sheet.save(d / "contact.png")
    big = [view(tile_along(f, W * 3), bg) for f in layers]
    big[0].save(d / "loop_x4.gif", save_all=True, append_images=big[1:], duration=int(1000 / a.fps), loop=0)
    if a.room:
        x, y, rw, rh = map(int, a.rect.split(","))
        room = Image.open(a.room).convert("RGBA")
        comp = []
        for i in range(len(layers)):
            r = room.copy()
            strip = Image.new("RGBA", (rw, h), (0, 0, 0, 0))
            for c in range(0, rw, W):  # tile k runs `stagger` frames behind tile k-1, as the engine does
                strip.paste(layers[(i - c // W * a.stagger) % len(layers)], (c, 0))
            r.alpha_composite(strip.crop((0, 0, rw, min(rh, h))), (x, y))
            comp.append(r.convert("RGB"))
        comp[0].save(d / "composite_f00.png")
        comp[0].save(d / "composite.gif", save_all=True, append_images=comp[1:], duration=int(1000 / a.fps), loop=0)
    print("wrote", d / "contact.png")


def cmd_sheet(a):
    d = Path(a.out_dir) / a.name
    frames = [Image.open(p).convert("RGBA") for p in sorted(d.glob("f[0-9][0-9].png"))]
    out = Image.new("RGBA", (frames[0].width * len(frames), frames[0].height), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        out.paste(f, (i * f.width, 0))
    out.save(a.out)
    print("wrote", a.out, out.size)


ap = argparse.ArgumentParser()
sub = ap.add_subparsers(dest="cmd", required=True)
for name, fn in (("draw", cmd_draw), ("keys", cmd_keys), ("chain", cmd_chain), ("wrap", cmd_wrap), ("snap", cmd_snap), ("fix", cmd_fix), ("check", cmd_check), ("sheet", cmd_sheet)):
    p = sub.add_parser(name)
    p.add_argument("out_dir")
    if name != "keys":
        p.add_argument("name")
    if name == "chain":
        p.add_argument("action")
        p.add_argument("--seed", type=int, required=True)
        p.add_argument("--frames", type=int, default=4)
    if name == "sheet":
        p.add_argument("out")
    else:
        p.add_argument("--loop", choices=sorted(LOOPS), required=True)
    p.add_argument("--prefix", default="k")
    p.add_argument("--rng", type=int, default=7)
    p.add_argument("--band", type=int, default=None)
    p.add_argument("--dense", action="store_true", help="shore keys 2 and 3 carry more lace and foam")
    p.add_argument("--room"); p.add_argument("--rect"); p.add_argument("--fps", type=float, default=8)
    p.add_argument("--stagger", type=int, default=1, help="frames between neighbouring 64 px tiles")
    p.set_defaults(func=fn)
a = ap.parse_args()
a.func(a)
