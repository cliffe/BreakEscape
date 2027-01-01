#!/usr/bin/env python3
"""Paint the scenery round R'lyeh's outdoor rooms: sea and mist, half-sunk ruins, the far city, and the Orme's
flank, funnel and mast where the rooms leave space for them.

Layers for `outdoor.surround` (tmp/handover/be0-surround/CONTRACT.md). Each outdoor room's fixed sea layer covers
everything a player standing in that room can see (its rect grown by REACH_X, REACH_Y; the open deck's also the
bridge's, which has none of its own), so nothing depends on another room having loaded or been revealed: an
unrevealed neighbour's footprint shows sea under it, never the lighting's dark fill. All the sea layers are cut from
one world field, so where two overlap they are pixel-identical and draw order does not matter; the Door's top and the
Orme's flank, funnel and mast are painted into that field. Moving layers keep their old owners:
  door_steps  everything west of x -448 and north of y 0 (world px)
  basin       west of the basin (y 0..256)
  square      west and south of the square (x < -448, y >= 256)
  run_deck    north of the bow (x >= -448, y < -256)
  open_deck   east and south of the ship
Per room, back to front (the engine's limit: one fixed layer, at most two drifting): <room>_sea (parallax 0), <room>_city
(0.25, door_steps and run_deck only, both the v8 city image (city_v8, city_door_steps): one horizon, to the north, at HORIZON_Y; a hole round the Door's top keeps the
Door in front), <room>_ruins (0.12, where a room has any). Moving layers keep 48 px clear on every side.

World layout (px, top-left origin, from the gallery capture tmp/handover/art1/surround/layout/rooms.json):
basin (-960,0) 512x320, door_steps (-960,-384) 512x448, square (-960,256) 512x320, open_deck (-480,0) 512x320,
run_deck (-480,-256) 512x320, bridge (0,0) 320x320, lab_hut (-480,256) 320x192.

  python3 tools/eh_art/rlyeh_surround.py     writes the PNGs, v5/layers.json and handoff/<room>.json, and prints
                                             each layer's x, y (tiles), parallax and size
"""
import glob, json, os, random
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART = os.path.join(ROOT, 'public/break_escape/assets/art_holding')
OUT = os.path.join(ART, 'eh04_surround')
MAIN = os.path.normpath(os.path.join(ROOT, '..', '..', '..'))          # the main checkout (worktree lives in it)
PIECES = os.path.join(MAIN, 'tmp/handover/art1/surround/pixellab')

ROOMS = {  # id: (x, y, w, h, sheet or None), drawn north to south (a south room covers the bottom of the one above)
    'door_steps': (-960, -384, 512, 448, 'eh04e/rooms/room_eh04g_door_steps.png'),
    'run_deck': (-480, -256, 512, 320, 'eh04k/room_eh04k_run_deck.png'),
    'basin': (-960, 0, 512, 320, 'eh04g/room_eh04g_basin.png'),
    'open_deck': (-480, 0, 512, 320, 'eh04c/room_eh04g_open_deck.png'),
    'bridge': (0, 0, 320, 320, 'eh04j/room_eh04j_bridge.png'),
    'square': (-960, 256, 512, 320, 'eh04j/room_eh04j_square.png'),
    'lab_hut': (-480, 256, 320, 192, 'eh04/rooms/room_eh04_lab_hut.png'),
}
OUTDOOR = ('door_steps', 'basin', 'square', 'run_deck', 'open_deck')
# The engine lights the rooms but draws the surround unlit, so the surround is matched to the rooms as they render:
# render = a * sheet + b per channel, measured from the gallery capture (lab_hut's blue differs).
LIGHT = {'door_steps': (1.02, -7), 'run_deck': (1.02, -8), 'basin': (0.90, -3.5), 'open_deck': (0.77, 14),
         'bridge': (0.88, -3), 'square': (1.02, -8), 'lab_hut': (0.69, -4)}
EDGE_BLEND = 36                                    # px over which the sea takes on a room's own edge colour
RUN_BLEND = 360                                    # the run deck keeps its sea (the fight needs it): beside it the
                                                   # surround carries its rows on so far that no band shows

REACH_X, REACH_Y = 512, 320                        # a room's sea reaches this far past its rect (half a 1920x1080
                                                   # view at 2x is 480 x 270, plus a margin)
COVER = {'open_deck': ('open_deck', 'bridge')}     # rooms whose reach a room's sea carries (default: its own)
SEAM = 32                                          # stacked rooms: the east room's first 32 px column is hidden in
                                                   # the rows the west room spans (utils/room-stacking.js)

X0, Y0, X1, Y1 = -1600, -864, 992, 1024          # world area painted (wider than a 1920 view from any room edge)
W, H = X1 - X0, Y1 - Y0
HORIZON_Y = -210                                   # world y of the northern horizon's mist band
MARGIN = 48                                        # clear edge on moving layers (parallax shift cap)

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=float)

# Sea levels: 0 is the shared morning grey-green the room sheets' water renders at beside the rooms (36,54,56),
# then lifting a little with distance and on up through the mist to the pale sky over the northern horizon.
SEA = np.array([(36, 54, 56), (41, 60, 61), (47, 66, 66), (55, 74, 73), (66, 85, 82), (80, 98, 94), (97, 114, 109),
                (116, 132, 126), (138, 153, 147), (156, 170, 163), (170, 183, 176)], dtype=float)
STONE = np.array([(24, 36, 30), (33, 48, 42), (44, 60, 53), (56, 74, 66), (69, 88, 79), (84, 103, 93),
                  (100, 118, 108)], dtype=float)

# The Orme's plating, as job A painted her on the basin's back wall (room_eh04g_basin.png x 336-504, y 0-64)
HULL = dict(cap=(176, 182, 174), rail=(52, 56, 54), rail_dk=(34, 37, 36), topside=(116, 112, 104),
            topside_dk=(96, 98, 92), line=(20, 23, 23), plate=(38, 43, 43), plate2=(36, 41, 41), plate3=(40, 45, 45),
            seam=(26, 30, 30), seam_hi=(58, 63, 62), rust=(98, 81, 69), rust2=(122, 104, 78), stain=(45, 50, 41),
            stain2=(43, 49, 40), red=(74, 42, 34), red2=(66, 39, 32), port_rim=(70, 74, 70), port=(14, 20, 22),
            port_lit=(150, 128, 82), weed=(47, 66, 40))
FUNNEL = dict(cream=(168, 160, 138), cream_dk=(136, 130, 114), cream_sh=(104, 101, 90), band=(30, 32, 32),
              band_hi=(58, 60, 58), mouth=(12, 14, 14), smoke=(150, 160, 155), smoke2=(124, 136, 132))


def bayer(shape, ox=0, oy=0):
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w]
    return BAYER[(yy + oy) % 4, (xx + ox) % 4]


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def value_noise(rng, shape, cx, cy):
    """Smooth value noise with cells cx by cy px (long flat cells give flat banks)."""
    h, w = shape
    gw, gh = w // cx + 3, h // cy + 3
    g = rng.random((gh, gw))
    yy, xx = np.mgrid[0:h, 0:w]
    fx, fy = xx / cx, yy / cy
    i, j = fx.astype(int), fy.astype(int)
    tx, ty = (1 - np.cos((fx - i) * np.pi)) / 2, (1 - np.cos((fy - j) * np.pi)) / 2
    a = g[j, i] * (1 - tx) + g[j, i + 1] * tx
    b = g[j + 1, i] * (1 - tx) + g[j + 1, i + 1] * tx
    return a * (1 - ty) + b * ty


# ---------------------------------------------------------------- world geometry

def rect_distance():
    """Distance from each world pixel to the nearest room, that room's index in ROOMS, and the nearest room pixel."""
    yy, xx = np.mgrid[Y0:Y1, X0:X1]
    best = np.full((H, W), 1e9)
    nid = np.zeros((H, W), int)
    nx, ny = np.zeros((H, W), int), np.zeros((H, W), int)
    for i, (rid, (rx, ry, rw, rh, _)) in enumerate(ROOMS.items()):
        cx, cy = np.clip(xx, rx, rx + rw - 1), np.clip(yy, ry, ry + rh - 1)
        d = np.hypot(xx - cx, yy - cy)
        m = d < best
        best[m], nid[m], nx[m], ny[m] = d[m], i, cx[m], cy[m]
    return best, nid, nx, ny


def inside_distance(step=4):
    """Inside the rooms (their union), each pixel's distance to the nearest pixel outside every room; 0 outside.
    Coarse (step px cells, brute force from the union's edge cells): it only shapes the sea's slow lift, sheen and
    mist under rooms that are not revealed yet, so they look like the open sea round them."""
    h, w = -(-H // step), -(-W // step)
    yy, xx = np.mgrid[0:h, 0:w]
    wx, wy = X0 + xx * step + step / 2, Y0 + yy * step + step / 2
    ins = np.zeros((h, w), bool)
    for rx, ry, rw, rh, _ in ROOMS.values():
        ins |= (wx >= rx) & (wx < rx + rw) & (wy >= ry) & (wy < ry + rh)
    out_edge = ~ins & (np.pad(ins, 1)[:-2, 1:-1] | np.pad(ins, 1)[2:, 1:-1] | np.pad(ins, 1)[1:-1, :-2]
                       | np.pad(ins, 1)[1:-1, 2:])
    ey, ex = np.where(out_edge)
    iy, ix = np.where(ins)
    dist = np.zeros((h, w))
    for k in range(0, len(iy), 4096):
        a, b = iy[k:k + 4096, None], ix[k:k + 4096, None]
        dist[iy[k:k + 4096], ix[k:k + 4096]] = np.sqrt(((a - ey[None]) ** 2 + (b - ex[None]) ** 2).min(1)) * step
    return np.repeat(np.repeat(dist, step, 0), step, 1)[:H, :W]


def hidden_seam_rows(rid):
    """World rows in which the engine hides this room's first SEAM px column (utils/room-stacking.js: a room whose
    west neighbour's rect overlaps it by SEAM px; only the rows the west room spans)."""
    rx, ry, rw, rh, _ = ROOMS[rid]
    rows = np.zeros(rh, bool)
    for other, (ox, oy, ow, oh, _) in ROOMS.items():
        if other != rid and ox + ow - SEAM == rx:
            rows[max(0, oy - ry):max(0, min(rh, oy + oh - ry))] = True
    return rows


# rlyeh_joins.py square_cap: the square's cap rows over its drowned top-left are sea painted opaque (to undo the
# lighting cap); here they count as water, so no edge, lip or shore is drawn from them.
SQUARE_CAP = (0, 0, 30, 12)


def sheet_rgba(rid, path):
    img = Image.open(os.path.join(ART, path)).convert('RGBA')
    if rid == 'square':
        a = np.array(img)
        x0, y0, x1, y1 = SQUARE_CAP
        a[y0:y1, x0:x1, 3] = 0
        img = Image.fromarray(a, 'RGBA')
    return img


def own_alpha(rid):
    """Where this room's own sheet is reliably opaque, in world pixels (W x H bool): its hidden seam column, in the
    rows where the engine hides it, does not count."""
    rx, ry, rw, rh, path = ROOMS[rid]
    a = np.asarray(sheet_rgba(rid, path))[..., 3] > 127
    a[hidden_seam_rows(rid), :SEAM] = False
    out = np.zeros((H, W), bool)
    out[ry - Y0:ry - Y0 + rh, rx - X0:rx - X0 + rw] = a
    return out


def lit_sheet(rid, path):
    """A room sheet as the engine renders it (LIGHT fit), alpha kept."""
    a = np.asarray(sheet_rgba(rid, path), dtype=float).copy()
    k, b = LIGHT[rid]
    a[..., :3] = a[..., :3] * k + b
    if rid == 'lab_hut':
        a[..., 2] = np.asarray(Image.open(os.path.join(ART, path)).convert('RGBA'), dtype=float)[..., 2] * 0.64 + 9
    return Image.fromarray(a.clip(0, 255).astype('uint8'))


def room_canvas(lit=True):
    """The room sheets laid out in the world, as the engine stacks them (lit, as they render, by default)."""
    can = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for rid, (rx, ry, rw, rh, path) in ROOMS.items():
        im = lit_sheet(rid, path) if lit else sheet_rgba(rid, path)
        can.alpha_composite(im, (rx - X0, ry - Y0))
    return can


def run_median(a, win=15):
    """Median along axis 0 over a window, NaNs ignored (a: n x 3)."""
    from numpy.lib.stride_tricks import sliding_window_view
    pad = np.pad(a, ((win // 2, win // 2), (0, 0)), mode='edge')
    v = sliding_window_view(pad, win, axis=0)                          # n x 3 x win
    out = np.nanmedian(v, axis=-1)
    return np.where(np.isnan(out), np.nanmedian(a, axis=0), out)


def edge_field(can, d, nid, nx, ny):
    """Each outdoor room's own edge colour, carried out to the world pixels nearest it: the outermost 3 px strip of
    the lit, stacked rooms (so a covered edge shows the room on top), median across the strip, then a running median
    along the edge (window 15), so a lone prop or highlight on the edge does not bleed out as a halo.
    Returns colours and the weight to blend them in (0 beside the bridge and lab hut, which have walls)."""
    a = np.asarray(can, dtype=float)
    rgb = np.where(a[..., 3:4] > 127, a[..., :3], np.nan)
    yy, xx = np.mgrid[Y0:Y1, X0:X1]
    E = np.zeros((H, W, 3))
    wgt = np.zeros((H, W))
    import warnings
    for i, (rid, (rx, ry, rw, rh, _)) in enumerate(ROOMS.items()):
        if rid not in OUTDOOR:
            continue
        X, Y = rx - X0, ry - Y0
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', RuntimeWarning)
            sides = {'L': run_median(np.nanmedian(rgb[Y:Y + rh, X:X + 3], axis=1)),
                     'R': run_median(np.nanmedian(rgb[Y:Y + rh, X + rw - 3:X + rw], axis=1)),
                     'T': run_median(np.nanmedian(rgb[Y:Y + 3, X:X + rw], axis=0)),
                     'B': run_median(np.nanmedian(rgb[Y + rh - 3:Y + rh, X:X + rw], axis=0))}
        m = (nid == i) & (d > 0) & (a[ny - Y0, nx - X0, 3] > 127)   # a cut (transparent) edge blends nothing
        dx, dy = xx - nx, yy - ny
        horiz = abs(dx) >= abs(dy)
        for key, sel, along in (('L', m & horiz & (dx < 0), ny - ry), ('R', m & horiz & (dx > 0), ny - ry),
                                ('T', m & ~horiz & (dy < 0), nx - rx), ('B', m & ~horiz & (dy > 0), nx - rx)):
            E[sel] = sides[key][along[sel]]
            # no blend at the run deck's sides (run_rows carries its water) nor on the west edge of the west column
            # of rooms (x -960): there a ground or stone edge's short shore drew a thin line down the sea at x -964
            # whenever the basin or square was not revealed; those edges end on their own cut stone lip instead
            off = (rid == 'run_deck' and key in 'LR') or (key == 'L' and rx == -960)
            wgt[sel] = 0 if off else (1 - smooth(d[sel], 0, EDGE_BLEND)) ** 1.2
    return np.nan_to_num(E), wgt


def owner(x, y):
    """Which outdoor room carries the scenery at world (x, y)."""
    if x < -448:
        if y < 0:
            return 'door_steps'
        return 'basin' if (x < -896 and y < 256) else 'square'   # -896: the basin's cut west water too
    return 'run_deck' if y < -256 or (y < -224 and x < 32) else 'open_deck'   # its cut mist rows (sheet 0-23)


# ---------------------------------------------------------------- sea (parallax 0)

def basin_distance():
    rx, ry, rw, rh, _ = ROOMS['basin']
    yy, xx = np.mgrid[Y0:Y1, X0:X1]
    return np.hypot(xx - np.clip(xx, rx, rx + rw - 1), yy - np.clip(yy, ry, ry + rh - 1))


def mist_bands(rng, col, v, d, n=320):
    """Mist lying flat on the water: thin long bands (2-5 px, 120-600 px), tapered at both ends, each with a faint
    broken 1 px reflection a few px below. More of them, and paler, further from the rooms."""
    out = col.copy()
    placed = 0
    while placed < n:
        x, y = int(rng.integers(0, W)), int(rng.integers(4, H - 12))
        if d[y, x] < 30 or rng.random() > 0.25 + 0.75 * float(smooth(np.array(d[y, x]), 40, 500)):
            continue
        ln, th = int(rng.integers(120, 601)), int(rng.integers(2, 6))
        lift = 2.5 + 1.5 * float(smooth(np.array(d[y, x]), 60, 700))
        lvl = min(len(SEA) - 1, int(v[y, x] + lift))
        fog = SEA[lvl]
        amt = 0.3 + 0.25 * rng.random()
        ph, fr = rng.uniform(0, 6.3), rng.uniform(0.01, 0.04)
        drift = rng.uniform(-0.012, 0.012)                               # almost level, never a slope you notice
        refl = int(rng.integers(3, 7))
        xs = np.arange(max(0, x - ln // 2), min(W, x + ln // 2))
        for xx in xs:
            s = (xx - (x - ln // 2)) / ln
            taper = np.sin(np.pi * s) ** 1.2 * (0.55 + 0.45 * np.sin(ph + xx * fr))
            cy = int(round(y + drift * (xx - x)))
            half = th * taper / 2
            for yy in range(int(np.floor(cy - half)), int(np.ceil(cy + half)) + 1):
                if 0 <= yy < H:
                    a = amt * taper * max(0.0, min(1.0, half + 0.5 - abs(yy - cy)))
                    out[yy, xx] = out[yy, xx] * (1 - a) + fog * a
            ry = cy + int(np.ceil(half)) + refl
            if 0 <= ry < H and (xx * 7 + y) % 5 > 1 and taper > 0.3:
                a = amt * 0.28 * taper
                out[ry, xx] = out[ry, xx] * (1 - a) + fog * a
        placed += 1
    return out


def horizon(yy):
    """The northern horizon by world row: the sea's lift towards it, the sky's level, and the mist's share m (1 above
    HORIZON_Y - 60, 0 below HORIZON_Y + 60). The run deck sheet's top is painted to the same field (rlyeh_joins
    run_horizon), so the room's water and the scenery meet in one band."""
    lift = 4.2 * (1 - smooth(yy, HORIZON_Y + 30, HORIZON_Y + 380))
    sky = 9.8 - 1.8 * smooth(HORIZON_Y - yy, 30, 560)
    m = 1 - smooth(yy, HORIZON_Y - 60, HORIZON_Y + 60)
    return lift, sky, m


def sea_field(rng, d, df, nid, nx, ny, rooms):
    """Glass-flat sea. Level 0 is the basin's own water as it renders, dark beside the basin and lifting to the run
    deck's sea (level 3) over ~250 px; further out it lifts only ~2 levels (d 200..900), so it stays water. North of
    the run deck, whose sheet fades to pale fog at its top, a fog bank meets that edge. Mist in explicit thin bands.
    d is the distance outside the rooms (edge blends); df adds the distance inside them, so the sea under a room that
    is not revealed yet has the same sheen and mist as the open sea round it."""
    yy, xx = np.mgrid[Y0:Y1, X0:X1]
    # one sea colour beside every room (the rooms' own water renders the same), a little paler with distance
    v = 1.6 * smooth(df, 160, 1000)
    # the one horizon, to the north: the sea lifts towards it, then a level band of dithered mist, then pale sky
    # (no curve, no wavering front). The run deck's sheet fades to pale fog at its top, just under the band.
    lift, sky, m = horizon(yy)
    v = (v + lift) * (1 - m) + sky * m
    v = np.clip(v, 0, len(SEA) - 1.001)
    lo = np.floor(v).astype(int)
    pick = lo + (bayer(v.shape) < (v - lo) * 16)
    col = SEA[np.clip(pick, 0, len(SEA) - 1)]
    base = SEA[lo] + (SEA[np.minimum(lo + 1, len(SEA) - 1)] - SEA[lo]) * (v - lo)[..., None]   # undithered
    # faint short sheen lines on the flat calm, one level up
    for _ in range(500):
        x, y = rng.integers(0, W - 40), rng.integers(0, H)
        if df[y, x] < 24:
            continue
        ln = int(rng.integers(6, 30))
        lv = min(len(SEA) - 1, int(v[y, x]) + 1)
        col[y, x:x + ln] = col[y, x:x + ln] * 0.5 + SEA[lv] * 0.5
    col = mist_bands(rng, col, v, df)
    # meet each room's own (rendered) edge colour, blended in over EDGE_BLEND px
    can = np.asarray(rooms, dtype=float)
    edge, w = edge_field(rooms, d, nid, nx, ny)
    # water edges melt in over EDGE_BLEND px; ground or stone meeting the water keeps a short shore (~6 px)
    diff = np.abs(edge - col).sum(-1)
    reach = EDGE_BLEND - (EDGE_BLEND - 6) * smooth(diff, 15, 50)
    w = np.where(w > 0, (1 - np.clip(d / reach, 0, 1)) ** 1.5, 0)
    col = col * (1 - w[..., None]) + edge * w[..., None]
    col = run_rows(col, base, xx, yy)
    return col, v


def run_rows(col, base, xx, yy):
    """Either side of the run deck (which keeps its own sea for the fight) the surround takes on the sheet's water
    row by row (its side strips, lit, median along the edge), fading out only over RUN_BLEND px, so the sheet's
    sides show no band or edge. Under the run deck's own rect (seen while it is not revealed, and in its first SEAM
    px column, which the engine hides beside the door steps) the rows run straight across from one side's colour to
    the other's. The field's dither, sheen and mist are kept: only its base colour moves (col - base is kept)."""
    rx, ry, rw, rh, path = ROOMS['run_deck']
    top = 24                                               # the sheet's horizon row; its mist above is cut
    sheet = np.asarray(lit_sheet('run_deck', path), dtype=float)
    lx = SEAM                                              # first sheet column always shown
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter('ignore', RuntimeWarning)
        rgb = np.where(sheet[..., 3:4] > 127, sheet[..., :3], np.nan)
        L = run_median(np.nanmedian(rgb[top:rh, lx:lx + 3], axis=1), 9)
        R = run_median(np.nanmedian(rgb[top:rh, rw - 3:rw], axis=1), 9)
    out = col.copy()
    rows = slice(ry - Y0 + top, ry - Y0 + rh)
    x = xx[rows].astype(float)
    t = np.clip((x - (rx + lx)) / (rw - 1 - lx), 0, 1)[..., None]
    side = np.where(x[..., None] < rx + lx, L[:, None, :], np.where(x[..., None] > rx + rw - 1, R[:, None, :],
                                                                    L[:, None, :] * (1 - t) + R[:, None, :] * t))
    dx = np.maximum(rx + lx - x, x - (rx + rw - 1))            # px beside the rect's shown part; <= 0 under it
    wgt = np.where(dx > 0, (1 - smooth(np.maximum(dx, 0), 0, RUN_BLEND)) ** 1.2, 1.0)
    # The sheet's water is flat with sparse short streaks; the field's ordered dither beside it read as a hard
    # vertical edge at the sheet's sides. Beside the sheet, in its hidden seam column and under it (open sea until it
    # is revealed) the surround takes the sheet's own texture from its outer TEX_W columns (ping-pong, shifted per row
    # so no mirror shows), fading back to the field's dither with the same weight. Pixels that are not plain water (|tex - row colour| >= 16) are skipped.
    TEX_W = 32
    # The east columns' water is sparser than the west's: under the rect each row changes from one to the other at its
    # own point, or the west's texture ran to x 32 and ended in a straight vertical edge.
    turn = rx + lx + np.random.default_rng(5).random(x.shape[0])[:, None] * (rw - 1 - lx)
    eastern = x > turn
    k = np.where(eastern, x - (rx + rw), rx + lx - 1 - x).astype(int)
    k = k + (np.arange(k.shape[0]) * 37 % (2 * TEX_W))[:, None]
    pp = k % (2 * TEX_W)
    pp = np.where(pp < TEX_W, pp, 2 * TEX_W - 1 - pp)
    cx = np.where(eastern, rw - 1 - pp, lx + pp)
    tex = sheet[top:rh][np.arange(rh - top)[:, None], np.clip(cx, 0, rw - 1)]
    ok = (tex[..., 3] > 127) & (np.abs(tex[..., :3] - side).max(-1) < 16)
    a = np.where(ok, wgt, 0.0)[..., None]
    detail = (col[rows] - base[rows]) * (1 - a) + (np.where(ok[..., None], tex[..., :3], side) - side) * a
    out[rows] = base[rows] + (side - base[rows]) * wgt[..., None] + detail
    # Live lighting is not the LIGHT fit at the run deck's sides: the room fills its rect, and beside it the surround
    # takes the door steps' / basin's fill (west) or the run deck's lit extension (east). Measured live (art1
    # live5 ds_east.png, bow.png at 1280x720: surround beside the edge / sheet just inside, per sheet row), the west
    # surround rendered at ~0.80-0.89x the sheet, the east the same: a straight tone seam at x -448 and 32.
    # Divide those out beside each edge, with the same fade as the side colour, so the two meet at one tone.
    sr = np.arange(top, rh, dtype=float)
    def ratio(anchors):
        ys = [a[0] for a in anchors]
        return np.stack([np.interp(sr, ys, [a[1][c] for a in anchors]) for c in range(3)], -1)
    r_w = ratio(RUN_LIVE_WEST)
    r_e = ratio(RUN_LIVE_EAST)
    west = (x < rx + lx)[..., None]
    east = (x > rx + rw - 1)[..., None]
    # Under the run deck's rect (all sheet once it is revealed) the ratio runs across from one side's to the other's:
    # until then it is open sea there, and a ratio of 1 made a hard tone step in the sea at x -448 and 32.
    r = np.where(west, r_w[:, None, :], np.where(east, r_e[:, None, :],
                                                 r_w[:, None, :] * (1 - t) + r_e[:, None, :] * t))
    f = 1 + (1 / r - 1) * wgt[..., None]
    out[rows] = out[rows] * f
    return out


# Live surround / sheet tone beside the run deck's sides, per sheet row (anchors, interpolated; see run_rows).
RUN_LIVE_WEST = [(24, (1.0, 1.0, 1.0)), (40, (0.89, 0.90, 0.91)), (64, (0.85, 0.88, 0.89)),
                 (96, (0.80, 0.88, 0.89)), (320, (0.80, 0.88, 0.89))]
RUN_LIVE_EAST = [(24, (0.98, 0.98, 0.98)), (40, (0.96, 0.96, 0.96)), (56, (0.87, 0.89, 0.89)),
                 (88, (0.80, 0.88, 0.88)), (320, (0.80, 0.88, 0.88))]


DOOR_COLS = (66, 472)                              # the Door's stone across the door steps sheet's top rows


def door_top(rooms, v):
    """The giant Door goes on up into the mist: the door steps sheet's top 40 rows, mirrored and repeated, only over
    the stone (the sheet's own sky either side is left out), greying into the mist and ending on a broken top edge
    (each column its own height, in short flat runs) from 60 to 150 px up. Drawn into the door steps' fixed layer;
    the cities have a hole round it (city_hole), so it stands in front of them without a layer of its own."""
    can = np.asarray(rooms, dtype=float)
    rx, ry, rw, rh, _ = ROOMS['door_steps']
    hgt = 150
    yy, xx = np.mgrid[ry - hgt:ry, rx:rx + rw]
    k = (ry - 1 - yy) % 80
    src_row = np.where(k < 40, 39 - k, k - 40)                          # 39..0 then 0..39, no seam
    steps = can[ry - Y0 + src_row, xx - X0][..., :3]
    lum = steps[..., 0] * 0.3 + steps[..., 1] * 0.55 + steps[..., 2] * 0.15
    stone = lum < 145                                                   # not the sheet's pale sky
    rng = random.Random(41)
    top = np.zeros(rw)
    x, cur = 0, 120.0
    while x < rw:                                                       # broken top: flat runs, now and then a notch
        run = rng.randint(3, 11)
        cur = min(150, max(60, cur + rng.choice((-26, -14, -8, -4, 0, 4, 8, 14, 22))))
        notch = rng.random() < 0.18
        top[x:x + run] = cur - (rng.randint(10, 24) if notch else 0)
        x += run
    edge = 1 - np.abs(np.arange(rw) - (DOOR_COLS[0] + DOOR_COLS[1]) / 2) / ((DOOR_COLS[1] - DOOR_COLS[0]) / 2)
    top = top * (0.55 + 0.45 * np.clip(edge * 4, 0, 1))                 # lower at the outer corners
    up = (ry - yy).astype(float)
    hcol = top[None, :]
    fog_amt = 0.9 * smooth(up, 0, hcol)                                  # greys into the mist as it rises, no step at the sheet
    fog = SEA[np.floor(np.clip(v[yy - Y0, xx - X0], 0, len(SEA) - 1.001)).astype(int)]
    mix = steps * (1 - fog_amt[..., None]) + fog * fog_amt[..., None]
    thin = smooth(up, hcol - 8, hcol)                                    # only the last few rows dither away
    inside = (xx - rx >= DOOR_COLS[0]) & (xx - rx < DOOR_COLS[1])
    use = inside & stone & (up <= hcol) & (bayer(up.shape, 2, 0) >= thin * 16)
    out = np.zeros((hgt, rw, 4))
    out[..., :3], out[..., 3] = mix, np.where(use, 255, 0)
    return Image.fromarray(out.clip(0, 255).astype('uint8')), rx, ry - hgt


def city_hole(img, wx, wy, door):
    """Clear the city round the Door's top, so a city drifting up to MAX_SHIFT px never lands on it: everything
    within MARGIN px of the Door's stone goes, thinning out (dithered) over a further 20 px."""
    dimg, dx, dy = door
    da = np.asarray(dimg)[..., 3] > 0
    pad = MARGIN + 20
    zone = np.zeros((da.shape[0] + 2 * pad, da.shape[1] + 2 * pad))
    zone[pad:-pad, pad:-pad] = da
    dist = np.where(zone > 0, 0.0, 1e9)
    for r in range(1, pad + 1):                                          # chessboard distance, by growing a step
        grown = np.zeros_like(zone, bool)
        hit = dist < 1e9
        grown[1:] |= hit[:-1]; grown[:-1] |= hit[1:]
        grown[:, 1:] |= hit[:, :-1]; grown[:, :-1] |= hit[:, 1:]
        new = grown & ~hit
        dist[new] = r
    a = np.asarray(img).copy()
    h, w = a.shape[:2]
    ox, oy = dx - pad - wx, dy - pad - wy                                # zone's top-left in the city image
    x0, y0 = max(0, ox), max(0, oy)
    x1, y1 = min(w, ox + zone.shape[1]), min(h, oy + zone.shape[0])
    if x0 >= x1 or y0 >= y1:
        return img
    dsub = dist[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    gone = 1 - smooth(dsub, MARGIN, pad)
    keep = bayer(dsub.shape, x0, y0) >= gone * 16
    sub = a[y0:y1, x0:x1]
    sub[..., 3] = np.where(keep, sub[..., 3], 0)
    return Image.fromarray(a)


# ---------------------------------------------------------------- pieces (PixelLab, recoloured to the room stone)

def load_piece(name):
    for p in (os.path.join(PIECES, 'v3', name + '.png'), os.path.join(PIECES, name + '.png')):
        if os.path.exists(p):
            return Image.open(p).convert('RGBA')
    raise FileNotFoundError(name)


def key_out(img, bg, tol=10, below=None):
    """Make the flat generated sky transparent (and everything from row `below` down: its painted sea)."""
    a = np.asarray(img, dtype=int).copy()
    m = (abs(a[..., :3] - np.array(bg)).max(-1) <= tol)
    a[m, 3] = 0
    if below is not None:
        a[below:, :, 3] = 0
    return Image.fromarray(a.astype('uint8'))


def city_pieces():
    c1 = key_out(load_piece('q_city1'), (212, 224, 201), 6, below=318)
    c2 = key_out(load_piece('q_city2'), (195, 220, 188), 8)
    a = np.asarray(c2).copy()
    a[300:, 340:, 3] = 0                                                # the generator's mark in the corner
    c2 = Image.fromarray(a)
    return {'city1': c1.crop(c1.getbbox()), 'city2': c2.crop(c2.getbbox())}


def recolour(img, ramp_lo, ramp_hi, fog, fog_amt, courses=0, rng=None, sink=0.3, sink_fog=0.9, thin=True):
    """Map a piece's light to a short stone ramp, then pull it into the fog: paler and flatter with distance.
    The lowest `sink` of its height fades into the water/fog (half sunk, no hard foot)."""
    a = np.asarray(img, dtype=float).copy()
    alpha = a[..., 3] > 40
    lum = a[..., 0] * 0.3 + a[..., 1] * 0.55 + a[..., 2] * 0.15
    if alpha.any():
        lo, hi = np.percentile(lum[alpha], 3), np.percentile(lum[alpha], 97)
    else:
        lo, hi = 0, 255
    t = np.clip((lum - lo) / max(1, hi - lo), 0, 1)
    idx = ramp_lo + t * (ramp_hi - ramp_lo)
    i0 = np.floor(idx).astype(int)
    i1 = np.minimum(i0 + 1, len(STONE) - 1)
    pick = np.where(bayer(t.shape) < (idx - i0) * 16, i1, i0)
    rgb = STONE[pick]
    h = a.shape[0]
    rows = np.where(alpha.any(1))[0]
    top, bot = (rows.min(), rows.max()) if len(rows) else (0, h - 1)
    yy = np.mgrid[0:h, 0:a.shape[1]][0]
    if courses:                                                         # far city: faint block courses, so it is built
        course = ((yy - top) % courses == 0) & alpha
        rgb = np.where(course[..., None], rgb * 0.86, rgb)
    rel = (yy - top) / max(1, bot - top)
    f = fog_amt + (sink_fog - fog_amt) * smooth(rel, 1 - sink, 1.0)
    fogged = rgb * (1 - f[..., None]) + np.array(fog) * f[..., None]
    gone = smooth(rel, 1 - sink * 0.45, 1.0) if thin else np.zeros_like(rel)  # foot thins away (or not)
    keep = alpha & (bayer(t.shape, 3, 1) >= gone * 16)
    out = np.zeros_like(a)
    out[..., :3], out[..., 3] = fogged, np.where(keep, 255, 0)
    return Image.fromarray(out.clip(0, 255).astype('uint8'))


def mist_over(img, rng, strength, fog):
    """One or two flat mist bands across a piece."""
    a = np.asarray(img).copy()
    h, w = a.shape[:2]
    for _ in range(int(rng.integers(1, 3))):
        cy, ry = int(rng.integers(h // 3, h - 4)), int(rng.integers(3, 8))
        for y in range(max(0, cy - ry), min(h, cy + ry)):
            p = strength * (1 - abs(y - cy) / ry)
            for x in range(w):
                if a[y, x, 3] and BAYER[y % 4, (x + 1) % 4] < p * 16:
                    a[y, x, :3] = fog
    return Image.fromarray(a)


# Ruins in groups of two or three, each piece sunk to a different depth so the sizes differ: (piece, flip, world x
# of the foot's centre, world y of the waterline, fraction of the piece below the water). Still water: no foam.
RUINS = [
    ('p02_monolith', False, -1150, -110, 0.06), ('q_column', True, -1080, -76, 0.58), ('p05_stump', False, -1215, -64, 0.55),
    ('q_steps', False, -1235, 170, 0.12), ('p06_block', True, -1130, 206, 0.55),
    ('q_slabs', False, -1190, 500, 0.5), ('q_column', False, -1100, 462, 0.12),
    ('p06_block', False, -770, 770, 0.35), ('p05_stump', True, -690, 728, 0.6), ('p02_monolith', True, -840, 735, 0.1),
    ('q_column', True, 480, 130, 0.08), ('p06_block', True, 420, 176, 0.62),
    ('q_slabs', True, 170, 630, 0.15), ('p05_stump', False, 255, 596, 0.62),
]
WATERLINE = (20, 31, 33)                               # the dark line where a ruin meets the still water


def ruin(img, sink, fog, amt):
    """Crop the piece at its waterline (`sink` of it under water), recolour to the room stone pulled into the haze,
    then: a dark 1 px waterline a little wider than the foot, a short broken reflection (3-6 rows, darkened, every
    other row gone), and a thin dithered mist at the foot. Returns the image and the waterline row."""
    img = img.crop(img.getbbox())
    cut = max(8, int(round(img.height * (1 - sink))))
    img = img.crop((0, 0, img.width, cut))
    img = recolour(img, 0.5, 5.5, fog, amt, sink=0.25, sink_fog=min(0.8, amt + 0.12), thin=False)
    a = np.asarray(img).copy()
    h, w = a.shape[:2]
    pad, below = 8, 8
    out = np.zeros((h + below, w + 2 * pad, 4), dtype=float)
    out[:h, pad:pad + w] = a
    cols = np.where(a[h - 3:, :, 3].any(0))[0]                         # columns standing in the water
    if len(cols):
        x0, x1 = cols.min() + pad, cols.max() + pad
        for x in range(x0 - 2, x1 + 3):                                 # waterline, a touch wider than the foot
            if (x0 <= x <= x1) or (x * 5) % 3:
                out[h - 1, x, :3], out[h - 1, x, 3] = WATERLINE, 255
        sea = np.array(SEA[0])
        for x in range(x0, x1 + 1):
            src = a[:h - 1, x - pad]
            ys = np.where(src[:, 3])[0]
            if not len(ys):
                continue
            depth = 3 + (x * 7 + 3) % 4
            for k in range(1, depth + 1):
                sy = h - 1 - k
                if sy < 0 or not src[sy, 3] or (k > 1 and k % 2 == 0) or (x + k) % 4 == 0:
                    continue
                c = src[sy, :3].astype(float) * 0.5 + np.array(WATERLINE) * 0.3 + sea * 0.2
                out[h - 1 + k, x, :3], out[h - 1 + k, x, 3] = c, 255
        for y in range(max(0, h - 5), h - 1):                         # a little mist at the foot
            p_ = 0.35 * (1 - (h - 2 - y) / 4)
            for x in range(x0 - 4, x1 + 5):
                if BAYER[y % 4, (x + 2) % 4] < p_ * 16 and (out[y, x, 3] or abs(y - (h - 3)) <= 1):
                    out[y, x, :3], out[y, x, 3] = fog, 255
    return Image.fromarray(out.clip(0, 255).astype('uint8')), pad, h - 1


# Far city, to the north only: two wide groups of the two generated pieces (one per room side, feet on the horizon).
# Each part: (piece, flip, x offset from the group's left, rise). A back row stands raised behind the front one, its
# foot lost in a mist bank across the front row's middle, so the city towers far over anything human.
CITY_GROUPS = [
    # back rows: two pieces each, not three, and each shape once facing each way, so no twin spires repeat
    ('door_steps', -960, [('city2', True, 150, 200), ('city1', True, 760, 230),
                          ('city2', True, 0, 0), ('city1', False, 330, 0), ('city2', False, 640, 0),
                          ('city1', True, 980, 0)]),
    ('run_deck', 250, [('city1', False, 140, 220), ('city2', False, 780, 190),
                       ('city1', True, 0, 0), ('city2', True, 300, 0), ('city1', False, 690, 0),
                       ('city2', False, 960, 0)]),
]
CITY_DARK, CITY_LIGHT, CITY_MIST = (70, 88, 84), (128, 145, 138), (160, 174, 167)


def city_north(rng, parts):
    """One group, flat pale tones (far off in morning haze), the back row paler. Feet dissolve into mist over an
    uneven height, so there is no straight base line; the sea's level mist band lies across them."""
    ims = [(CITYP[n].transpose(Image.FLIP_LEFT_RIGHT) if f else CITYP[n], dx, rise) for n, f, dx, rise in parts]
    pad_x = 40
    gw = max(dx + im.width for im, dx, _ in ims) + 2 * pad_x
    top_all = max(im.height + rise for im, _, rise in ims)
    below = 24                                                          # transparent rows under the feet
    H_ = top_all + below
    foot = top_all                                                      # the row the front feet stand on
    a = np.zeros((H_, gw, 4), dtype=float)
    noise = value_noise(rng, (1, gw + 8), 37, 1)[0, :gw]                # uneven depth of the foot mist
    noise2 = value_noise(rng, (1, gw + 8), 11, 1)[0, :gw]
    xs = np.arange(gw)
    for i, (im, dx, rise) in enumerate(sorted(ims, key=lambda t: -t[2])):  # back row first
        p = np.asarray(im, dtype=float)
        al = p[..., 3] > 40
        lum = p[..., 0] * 0.3 + p[..., 1] * 0.55 + p[..., 2] * 0.15
        lo, hi = np.percentile(lum[al], 3), np.percentile(lum[al], 97)
        t = np.clip((lum - lo) / max(1, hi - lo), 0, 1)
        q = np.floor(t * 4 + bayer(t.shape, i, 0) / 16) / 4            # few tones, dithered: far, flat
        rgb = np.array(CITY_DARK) + (np.array(CITY_LIGHT) - CITY_DARK) * q[..., None]
        ph, pw = p.shape[:2]
        yy = np.mgrid[0:ph, 0:pw][0]
        top = np.where(al.any(1))[0].min()
        course = ((yy - top) % 13 == 0) & al                            # faint block courses: built, not rock
        rgb = np.where(course[..., None], rgb * 0.93, rgb)
        y0 = foot - rise - ph
        x0 = pad_x + dx
        cx = xs[x0:x0 + pw]
        up = (foot - rise) - (yy + y0)                                  # px above this piece's own foot
        depth = (70 if rise else 46) + 46 * noise[cx][None, :] + 14 * noise2[cx][None, :]
        base_fog = 0.42 if rise else 0.16
        f = base_fog + (0.95 - base_fog) * (1 - smooth(up, 0, depth * 1.6))
        rgb = rgb * (1 - f[..., None]) + np.array(CITY_MIST) * f[..., None]
        keep = al & (bayer(t.shape, 3, 1) >= (1 - smooth(up, 0, depth * 0.8)) * 16)
        sl = a[y0:y0 + ph, x0:x0 + pw]
        sl[keep, :3], sl[keep, 3] = rgb[keep], 255
    # a mist bank across the front row where the back row's feet stand, and thin flat wisps lower down
    for cy, th, amt in ((foot - 205, 34, 0.55), (foot - 120, 9, 0.35), (foot - 70, 6, 0.3)):
        for y in range(cy - th, cy + th):
            for x in range(gw):
                p_ = amt * (1 - abs(y - cy) / th) * (0.6 + 0.4 * noise[x])
                if a[y, x, 3] and BAYER[y % 4, (x + 1) % 4] < p_ * 16:
                    a[y, x, :3] = CITY_MIST
    return Image.fromarray(a.clip(0, 255).astype('uint8')), pad_x, foot


# v8 city (handover 21): two PixelLab edits of the run deck group (leaning towers with doorways, giant steps, a broken
# arch; two pale far towers), pasted back over the band the bow sees. (tile, layer x, layer y) in the finished run
# deck city image (after its Door hole). The tiles live with the other generated pieces, in the main checkout's tmp.
V8_GEN = os.path.join(MAIN, 'tmp/handover/art1/surround/v8/gen')
V8_TILES = [('t1_pick.png', 120, 312), ('t2_pick.png', 380, 312)]
V8_MIST = (176, 214)       # tile rows: edit above, the group's own dithered mist below, Bayer crossfade between
V8_EDGE = 14               # tile columns crossfaded at each side
V8_TOP = (60, 100)         # tile rows: the old spires show through transparent edit pixels above 60, dithered out by 100
# The door steps take the same v8 image, not a group of their own, DS_DX px west of the run deck's: the two pale far
# towers (tile 2) stand west of the Door, the four leaning towers (tile 1) further west, where no view that shows the
# run deck's own four reaches, and east of the Door the right group's east end (which no run deck view shows) stands
# behind the run deck's towers, as v5's door steps crags did. The Door's hole clears the rest.
DS_DX = -1110


def city_v8(img):
    """The run deck city with the v8 tiles pasted in; alpha stays 0/255 and every colour stays one of the group's."""
    src = np.asarray(img.convert('RGBA')).copy()
    pal = np.unique(src[src[..., 3] > 0][:, :3], axis=0).astype(int)
    out = src.copy()
    for f, x0, y0 in V8_TILES:
        e = np.asarray(Image.open(os.path.join(V8_GEN, f)).convert('RGBA')).astype(int)
        h, w = e.shape[:2]
        o = src[y0:y0 + h, x0:x0 + w].astype(int)
        b = np.tile(BAYER / 16 + 1 / 32, (h // 4 + 1, w // 4 + 1))[:h, :w]
        yy, xx = np.mgrid[0:h, 0:w]
        wv = np.clip((V8_MIST[1] - yy) / (V8_MIST[1] - V8_MIST[0]), 0, 1)
        wh = np.clip(np.minimum(xx + 1, w - xx) / V8_EDGE, 0, 1)
        use = (wv * wh) > b
        wt = np.clip((V8_TOP[1] - yy) / (V8_TOP[1] - V8_TOP[0]), 0, 1)
        use &= ~((wt > b) & (e[..., 3] == 0) & (o[..., 3] > 0))
        t = np.where(use[..., None], e, o)
        t[..., 3] = np.where(t[..., 3] > 127, 255, 0)
        vis = t[..., 3] > 0
        c = t[vis][:, :3]
        t[vis, :3] = pal[np.argmin(((c[:, None] - pal[None]) ** 2).sum(-1), 1)]
        t[~vis] = 0
        out[y0:y0 + h, x0:x0 + w] = t
    return Image.fromarray(out.astype('uint8'))


def city_door_steps(run_img, run_x, run_y, door):
    """The door steps' city: the v8 run deck image DS_DX px west, holed round the Door, then trimmed to its towers
    plus MARGIN on every side. Same pixels, no scaling. The v8 image is tall over the Door (v5's own group left a gap
    there), and the hole only reaches MARGIN px above the Door's broken top, so over the Door's columns the city goes
    from the top down to the hole's reach above the sheet (dithered at the sides and bottom): no tower tops float over
    the Door. Lower rows stay the hole's, so the crags the run deck sees beside the Door (drifted) stay as in v5."""
    x, y = run_x + DS_DX, run_y
    img = city_hole(run_img, x, y, door)
    a = np.asarray(img).copy()
    h, w = a.shape[:2]
    dimg, dx, _ = door
    cols = np.where((np.asarray(dimg)[..., 3] > 0).any(0))[0] + dx - x  # the Door's stone columns, layer x
    xs = np.arange(w)
    dist = np.maximum(0, np.maximum(cols.min() - xs, xs - cols.max()))
    gone = 1 - smooth(dist.astype(float), MARGIN, MARGIN + 20)
    top = ROOMS['door_steps'][1] - MARGIN - 20 - y                       # layer row: the sheet's top, less the hole pad
    up = 1 - smooth(np.arange(h, dtype=float), top - 20, top)            # rows from there down are the hole's
    gone = gone[None, :] * up[:, None]
    a[..., 3] = np.where(bayer((h, w)) >= gone * 16, a[..., 3], 0)
    img = Image.fromarray(a)
    x0, y0, x1, y1 = img.getbbox()
    x0, y0 = max(0, x0 - MARGIN), max(0, y0 - MARGIN)
    x1, y1 = min(w, x1 + MARGIN), min(h, y1 + MARGIN)
    return img.crop((x0, y0, x1, y1)), x + x0, y + y0


def place(layers, piece, flip, wx, wy, sink, d, v):
    img = load_piece(piece)
    if flip:
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    yi, xi = np.clip(wy - Y0, 0, H - 1), np.clip(wx - X0, 0, W - 1)
    dist, fogl = float(d[yi, xi]), float(v[yi, xi])
    fog = tuple(int(c) for c in SEA[min(len(SEA) - 1, int(round(fogl)) + 2)])
    amt = 0.12 + 0.45 * float(smooth(np.array(dist), 40, 520))
    img, pad, foot = ruin(img, sink, fog, amt)
    layers.setdefault((owner(wx, wy), 'ruins'), []).append((img, wx - img.width // 2, wy - foot))


# ---------------------------------------------------------------- the Orme: flank, funnel and mast (parallax 0)

# The hull recipe from rlyeh_joins.orme_hull (the side painted on the basin's back wall), in that sheet's colours
J_HULL, J_SEAM, J_HI = (38, 43, 43), (20, 23, 23), (58, 63, 62)
J_RUST, J_RUST2, J_ANTIFOUL, J_STAIN = (104, 58, 34), (78, 46, 30), (74, 42, 34), (50, 56, 40)
J_TOPSIDE, J_DECK_RUST, J_DECK_RUST2 = (126, 132, 126), (121, 106, 92), (108, 92, 76)
# the open deck's topside (rlyeh_joins.deck_topside, y 289-319) as it renders: the band under the bridge matches it
LIT_TOP, LIT_GUNWALE, LIT_JOINT, LIT_UNDER, LIT_SHEER = (93, 100, 95), (121, 129, 123), (73, 77, 72), (80, 84, 80), (63, 63, 64)
WEST_LIPS = (                                    # (room, world y from, to, sheet columns to skip, kind): open west
    ('door_steps', -110, 64, 0, 'mirror'),       # edges whose ground runs to the sheet's x 0 in a ruler line;
    ('square', 302, 576, 1, 'block'),            # the square's x 0 is its own dark outline (skip it as a source)
)


def west_lips(rooms, rng):
    """A broken stone lip west of x -960 along the WEST_LIPS rows: chunks 4-15 px tall, 0-9 px out, each row's
    width jittered by a pixel, ends rounded, a dark outer pixel, a south face and a waterline on the water.
    'mirror' continues the edge's own (lit) pixels outward row by row, so plain ground has no seam; 'block' fills a
    chunk with one stone colour (the median of the edge it sits on, dithered), so the square's coping courses do not
    run out as thin dashes. It is in the one world field: a room not revealed yet shows it as rubble in the water."""
    can = np.asarray(rooms, dtype=float)
    out = np.zeros((H, W, 4))
    ex = -960 - X0                                                     # field column of the sheets' x 0
    dark = np.array(STONE[0], float)
    wl = np.array(WATERLINE, float)
    for room, y0, y1, skip, kind in WEST_LIPS:
        y = y0
        while y < y1:
            h = int(rng.integers(4, 16) if kind == 'mirror' else rng.integers(6, 18))
            gap = 0.18 if kind == 'mirror' else 0.08
            w = 0 if rng.random() < gap else int(rng.integers(2, 10) if kind == 'mirror' else rng.integers(3, 9))
            rows = list(range(y, min(y + h, y1)))
            # Rows where the sheet's edge is cut to water (the square's drowned top-left, sheet y < 56) get no lip:
            # its stone would come from transparent pixels and show as a black notch. Same rng draws either way.
            solid = [r for r in rows if can[r - Y0, ex + skip, 3] > 127]
            px = can[[r - Y0 for r in solid], ex + skip + 1:ex + skip + 9, :3].reshape(-1, 3)
            flat = np.median(px, 0) if len(px) else np.zeros(3)
            for j, yy in enumerate(rows):
                ww = w + int(rng.integers(-1, 2)) if w > 2 else w
                if j == 0 or j == len(rows) - 1:                      # rounded ends
                    ww = max(0, ww - 1 - int(rng.random() < 0.5))
                if yy not in solid:
                    continue
                src = can[yy - Y0, ex + skip:ex + skip + 12, :3]
                for k in range(ww):
                    fx = ex - 1 - k
                    if kind == 'mirror':
                        c = src[min(k, len(src) - 1)]
                    else:
                        c = flat * (1.22 if bayer((1, 1), fx, yy)[0, 0] < 5 else 1.14)   # stone, a shade over the sea
                    if k == ww - 1:
                        c = c * 0.45 + dark * 0.55                     # the lip's outer edge
                    elif j == len(rows) - 1:
                        c = c * 0.6 + dark * 0.4                       # its south face
                    out[yy - Y0, fx, :3], out[yy - Y0, fx, 3] = c, 255
                out[yy - Y0, ex - 1 - ww, :3], out[yy - Y0, ex - 1 - ww, 3] = wl, 140   # meets the still water
            y += h
    return Image.fromarray(out.clip(0, 255).astype('uint8')), X0, Y0


CORNER = 32                                      # world x where the open deck's topside ends and the bridge shows


def jblend(c, d, t):
    return tuple(a + (b - a) * t for a, b in zip(c, d))


def flank(rng):
    """Her side below the open deck and the bridge (world y 320 down), drawn with the basin hull's recipe: plates
    31 px long in two strakes split at row 24, seams and rivet rows, stain from row 35, antifouling from row 41,
    portholes, rust runs, draught ticks at the stern. The deck sheet already has her rail, topside and sheer line
    (y 289-319); under the bridge, which has none, a short pale band takes the topside on, sloping in from the
    corner so the sheer does not step. Lit with the open deck's fit. Aground: water aft to the stain, mud banked
    forward. The stern end rounds under at x 320. She runs on west to x -480 under the lab hut (which hides it once
    revealed; before that a cut at the hut's east edge read as a hard end) and under the square's east edge."""
    x0, x1, y0 = -480, 320, 320
    w, h = x1 - x0, 70
    a = np.zeros((h, w, 4), dtype=float)
    hull = np.zeros((h, w), bool)
    rnd = random.Random(1912)
    k_lit, b_lit = LIGHT['open_deck']

    def stern(r):                                  # last hull column at row r: the counter rounds under
        return x1 - 1 - int(round(18 * (max(0, r) / 52) ** 2.2))

    plate = {}
    for r in range(0, 52):
        for x in range(w):
            wx = x0 + x
            if wx > stern(r):
                continue
            row = 0 if r < 24 else 1
            off = 15 if row else 0
            u = wx - 330
            key = (row, (u + off) // 31)
            if key not in plate:
                plate[key] = rnd.randint(-4, 4)
            c = tuple(v + plate[key] for v in J_HULL)
            if r == 24 or (u + off) % 31 == 0:
                c = J_SEAM
            elif r in (1, 25) or (u + off) % 31 == 1:
                c = J_HI if (wx + r) % 3 else c
            if r >= 35:
                c = jblend(c, J_STAIN, 0.55) if r < 41 else jblend(J_ANTIFOUL, (60, 52, 44), (r - 41) / 12)
            a[r, x, :3], a[r, x, 3] = c, 255
            hull[r, x] = True
    # ragged stain top with weed, rust runs from the top rivets and the portholes
    holes = [-404, -322, -236, -120, -40, 52, 118, 196, 262]
    for x in range(w):
        if x0 + x > stern(35):
            continue
        for r in range(35 - rnd.choice((0, 0, 1, 2)), 35):
            a[r, x, :3] = jblend(a[r, x, :3], J_STAIN, 0.6)
        if rnd.random() < 0.08:
            for r in range(35, 35 + rnd.randint(2, 7)):
                a[r, x, :3] = (47, 66, 40) if r % 3 else (36, 54, 32)
    starts = [(x, 2) for x in range(3, w, 7) if rnd.random() < 0.45] + [(hx - x0 + 2, 15) for hx in holes]
    for x, r0 in starts:
        n = rnd.randint(5, 22)
        for r in range(r0, min(48, r0 + n)):
            if 0 <= x < w and hull[r, x]:
                a[r, x, :3] = jblend(a[r, x, :3], J_RUST if r - r0 < n // 2 else J_RUST2, 0.7 - 0.5 * (r - r0) / n)
    for i, hx in enumerate(holes):                 # portholes: rim, dark glass, two faintly lit (morning, lamps on)
        lit = i in (1, 4)
        for dy in range(6):
            for dx in range(6):
                if (dx, dy) in ((0, 0), (5, 0), (0, 5), (5, 5)):
                    continue
                rim = dx in (0, 5) or dy in (0, 5)
                if rim:
                    c = (110, 112, 104) if dx + dy < 5 else (60, 62, 58)
                elif lit:
                    c = (150, 132, 84) if (dx, dy) in ((2, 2), (3, 2)) else (104, 92, 62)
                else:
                    c = (18, 24, 28) if dx + dy > 4 else (44, 56, 60)
                a[9 + dy, hx - x0 + dx, :3] = c
    for ty in range(14, 50, 6):                    # draught ticks near the stern, no numerals
        tx = stern(ty) - x0 - 8
        for k in range(3 if ty % 12 == 2 else 2):
            a[ty, tx + k, :3] = (164, 160, 146)
    # the stern turns away: darker towards the end, a dark edge where she rounds under
    for r in range(52):
        e = stern(r) - x0
        for k in range(30):
            if 0 <= e - k < w and hull[r, e - k]:
                a[r, e - k, :3] = a[r, e - k, :3] * (0.45 + 0.55 * (k / 30) ** 0.7)
        a[r, e, :3] = (14, 16, 16)
    # light: as the open deck renders
    a[..., :3] = np.where(hull[..., None], a[..., :3] * k_lit + b_lit, a[..., :3])
    # under the bridge her topside goes on as a pale band (the bridge sheet stops at its floor), sloping in from the
    # open deck's corner, where the deck sheet's own sheer line is at y 319
    for x in range(w):
        wx = x0 + x
        if wx < CORNER or wx > stern(0):
            continue
        band = int(round(7 * float(smooth(np.array(float(wx)), CORNER, CORNER + 44))))
        for r in range(band + 2 if band else 0):
            if r < band - 1:
                c = LIT_GUNWALE if r == 0 else (LIT_UNDER if r >= band - 2 else LIT_TOP)
                if (wx - 6) % 48 == 0:
                    c = LIT_JOINT
            elif r == band - 1:
                c = LIT_SHEER
            else:
                c = (12, 15, 17) if r == band else tuple(v * k_lit + b_lit for v in J_SEAM)
            a[r, x, :3] = c
        if band and rnd.random() < 0.3:            # rust from the band, as on the deck's topside
            for r in range(1, min(band - 1, 1 + rnd.randint(2, 5))):
                a[r, x, :3] = J_DECK_RUST
    # aground: aft (under the bridge) she stands in still water to the stain; forward, mud is banked against her
    for x in range(w):
        wx = x0 + x
        wet = float(smooth(np.array(float(wx)), 30, 150))
        lvl = int(round(37 + (1 - wet) * 14))
        if wet > 0.05:
            for r in range(lvl, h):
                a[r, x, :3], a[r, x, 3] = (SEA[1] if r == lvl else SEA[0]), 255
            for k in range(1, 9):                  # broken reflection of the stain and plates
                src = lvl - k
                if (x + k) % 2 == 0 and lvl + k < h and a[src, x, 3]:
                    a[lvl + k, x, :3] = a[src, x, :3] * 0.4 + SEA[0] * 0.6
        mud_top = 47 + int(3 * np.sin(x / 13.0)) + rnd.choice((0, 1))
        if wet < 0.95:
            for r in range(mud_top, h):
                if rnd.random() > wet * 1.1:
                    c = (52, 54, 50) if r <= mud_top + 1 else ((66, 68, 62) if (x + r) % 7 else (58, 60, 55))
                    a[r, x, :3], a[r, x, 3] = c, 255
    for r in range(h - 12, h):                     # the foot dithers away into the sea layer
        for x in range(w):
            if BAYER[r % 4, x % 4] < (r - (h - 12)) / 12 * 16:
                a[r, x, 3] = 0
    return Image.fromarray(a.clip(0, 255).astype('uint8')), x0, y0


def funnel_and_mast(rng):
    """Rising from behind the bridge's back wall: her funnel with a thin plume going straight up (no wind), and the
    mast with its crosstree, a radar bar and a faint masthead light. Bases hidden by the bridge wall."""
    x0, y0, w, h = 32, -256, 288, 256                 # world; the run deck ends at x 32
    a = np.zeros((h, w, 4), dtype=float)

    def px(x, y, c):
        if 0 <= x < w and 0 <= y < h:
            a[y, x, :3], a[y, x, 3] = c, 255
    # a strip of deckhouse roof with its rail, so the funnel and mast stand on her and not in the sea
    for y in range(h - 9, h):
        for x in range(40, 280):
            px(x, y, (98, 104, 99) if y > h - 7 else (122, 128, 122))
    for x in range(40, 280):
        px(x, h - 10, HULL['line'])
        if x % 8 == 0:
            for y in range(h - 16, h - 10):
                px(x, y, HULL['rail'])
        px(x, h - 16, HULL['cap'] if x % 3 else HULL['rail'])
    # funnel: oval section, light from the mist on the left
    fx, fw, ftop, fbot = 172, 46, h - 118, h - 8
    for y in range(ftop, fbot):
        for x in range(fx - fw // 2, fx + fw // 2):
            t = (x - (fx - fw // 2)) / fw
            c = FUNNEL['cream'] if t < 0.45 else (FUNNEL['cream_dk'] if t < 0.8 else FUNNEL['cream_sh'])
            if y < ftop + 16:
                c = FUNNEL['band'] if t > 0.12 else FUNNEL['band_hi']
            elif y == ftop + 16:
                c = HULL['line']
            px(x, y, c)
    for x in range(fx - fw // 2, fx + fw // 2):         # oval mouth on top
        dx = (x - fx) / (fw / 2)
        dy = int(round(5 * np.sqrt(max(0, 1 - dx * dx))))
        for y in range(ftop - dy, ftop + dy + 1):
            px(x, y, FUNNEL['mouth'] if abs(y - ftop) < dy - 1 else FUNNEL['band_hi'])
    rnd = random.Random(5)
    for _ in range(14):                                 # rust runs from the band
        x = rnd.randrange(fx - fw // 2 + 2, fx + fw // 2 - 2)
        for y in range(ftop + 17, ftop + 17 + rnd.randrange(6, 40)):
            if rnd.random() < 0.85:
                px(x, y, HULL['rust'])
    for y in range(ftop + 30, fbot, 22):                # hoop seams
        for x in range(fx - fw // 2, fx + fw // 2):
            if a[y, x - x0 * 0, 3]:
                px(x, y, FUNNEL['cream_sh'])
    for y in range(ftop - 6, fbot):                     # steam pipe up its aft side
        px(fx + fw // 2 + 2, y, HULL['rail']); px(fx + fw // 2 + 3, y, HULL['rail_dk'])
    # smoke: straight up, thin, widening a little, thinning out
    for y in range(0, ftop - 2):
        rise = (ftop - 2 - y) / (ftop - 2)
        half = 3 + rise * 9
        dens = 0.85 * (1 - rise) ** 0.7
        wob = int(round(np.sin(y / 17.0) * 1.5))
        for x in range(int(fx - half) + wob, int(fx + half) + wob + 1):
            edge = 1 - abs(x - fx - wob) / (half + 1)
            if BAYER[y % 4, x % 4] < 16 * dens * edge:
                px(x, y, FUNNEL['smoke'] if (x + y) % 5 else FUNNEL['smoke2'])
    # mast: pole, crosstree, radar bar, masthead light, a stay down to the roof
    mx, mtop = 86, 40
    for y in range(mtop, h - 9):
        px(mx, y, (92, 98, 94)); px(mx + 1, y, (70, 74, 71)); px(mx + 2, y, HULL['rail_dk'])
    for x in range(mx - 20, mx + 23):                   # crosstree
        px(x, mtop + 42, (92, 98, 94)); px(x, mtop + 43, HULL['rail_dk'])
    for x in (mx - 20, mx + 22):                        # lamps at the yard ends, unlit
        px(x, mtop + 41, (60, 64, 62))
    for x in range(mx - 15, mx + 18):                   # radar scanner on a small platform
        px(x, mtop + 76, (40, 44, 44)); px(x, mtop + 77, (60, 64, 62))
    for x in range(mx - 5, mx + 8):
        px(x, mtop + 84, (98, 104, 99)); px(x, mtop + 85, HULL['line'])
    px(mx, mtop - 2, (200, 186, 140)); px(mx + 1, mtop - 2, (220, 204, 150)); px(mx, mtop - 1, (150, 128, 82))
    px(mx + 1, mtop - 1, (92, 98, 94))
    for k in range(0, 160):                             # forestay and backstay, dotted, to the roof ends
        for sx, ex in ((mx, 44), (mx + 1, 150)):
            t = k / 160
            x, y = int(round(sx + (ex - sx) * t)), int(round(mtop + 4 + (h - 16 - mtop - 4) * t))
            if k % 2 == 0 and not a[y, x, 3]:
                px(x, y, (60, 66, 64))
    return Image.fromarray(a.clip(0, 255).astype('uint8')), x0, y0


# ---------------------------------------------------------------- assemble per room

CITYP = {}


def coverage(room):
    """Where a room's fixed sea is drawn: its reach (COVER rooms' rects grown by REACH_X, REACH_Y, inside the painted
    area) minus its own sheet's reliably opaque pixels. Other rooms' footprints are kept: they may not be revealed."""
    cov = np.zeros((H, W), bool)
    for rid in COVER.get(room, (room,)):
        rx, ry, rw, rh, _ = ROOMS[rid]
        x0, y0 = max(X0, rx - REACH_X) - X0, max(Y0, ry - REACH_Y) - Y0
        x1, y1 = min(X1, rx + rw + REACH_X) - X0, min(Y1, ry + rh + REACH_Y) - Y0
        cov[y0:y1, x0:x1] = True
    return cov & ~own_alpha(room)


def crop_room_sea(col, room):
    """The fixed sea for one room: the world field over its coverage, cut to the bounding box."""
    own = coverage(room)
    ys, xs = np.where(own)
    bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    a = np.zeros((by1 - by0, bx1 - bx0, 4), dtype='uint8')
    sub = own[by0:by1, bx0:bx1]
    a[..., :3] = col[by0:by1, bx0:bx1].clip(0, 255).astype('uint8')
    a[..., 3] = np.where(sub, 255, 0)
    return Image.fromarray(a), bx0 + X0, by0 + Y0


def moving_layer(items):
    """Pieces in one image, 48 px clear on every side; returns image and world top-left."""
    x0 = min(x for _, x, _ in items) - MARGIN
    y0 = min(y for _, _, y in items) - MARGIN
    x1 = max(x + im.width for im, x, _ in items) + MARGIN
    y1 = max(y + im.height for im, _, y in items) + MARGIN
    can = Image.new('RGBA', (x1 - x0, y1 - y0), (0, 0, 0, 0))
    for im, x, y in items:
        can.alpha_composite(im, (x - x0, y - y0))
    return can, x0, y0


def build():
    rng = np.random.default_rng(11)
    prng = np.random.default_rng(23)
    d, nid, nx, ny = rect_distance()
    df = d + inside_distance()
    rooms = room_canvas()
    col, v = sea_field(rng, d, df, nid, nx, ny, rooms)
    CITYP.update(city_pieces())
    moving = {}
    for room, wx, parts in CITY_GROUPS:
        img, px, foot = city_north(prng, parts)
        gw = img.width - 2 * px
        moving.setdefault((room, 'city'), []).append((img, wx - gw // 2 - px, HORIZON_Y + 14 - foot))
    for piece, flip, wx, wy, sink in RUINS:
        place(moving, piece, flip, wx, wy, sink, d, v)
    out = []                                            # (room, name, image, world x, world y, parallax)
    # The engine allows one fixed layer and two drifting ones per room: the ship pieces and the Door's top are drawn
    # into the world field (so every sea layer that reaches them carries them, identically), and the cities get a
    # hole round the Door instead of a fixed layer in front of them.
    door = door_top(rooms, v)
    fl = flank(rng)
    img, x, y = funnel_and_mast(rng)
    fa = np.asarray(img, dtype=float).copy()                            # she stands on the bridge: lit as it renders
    k, b = LIGHT['bridge']
    fa[..., :3] = fa[..., :3] * k + b
    fun = (Image.fromarray(fa.clip(0, 255).astype('uint8')), x, y)
    field = Image.fromarray(np.dstack([col.clip(0, 255), np.full((H, W), 255)]).astype('uint8'))
    lips = west_lips(rooms, np.random.default_rng(37))                 # own rng: the other pieces stay as they were
    for pimg, px_, py_ in (lips, door, fl, fun):
        field.alpha_composite(pimg, (px_ - X0, py_ - Y0))
    field = np.asarray(field)[..., :3].astype(float)
    # cities: the run deck's group with the v8 edits; the door steps' old group is still drawn above (it keeps prng's
    # sequence, so the run deck group is unchanged) but replaced by the v8 image moved west (city_door_steps)
    img, x, y = moving_layer(moving[('run_deck', 'city')])
    run = (city_v8(city_hole(img, x, y, door)), x, y)
    cities = {'run_deck': run, 'door_steps': city_door_steps(*run, door)}
    for room in OUTDOOR:
        img, x, y = crop_room_sea(field, room)
        out.append((room, f'eh04_surround_{room}_sea', img, x, y, 0))
        for kind, par in (('city', 0.25), ('ruins', 0.12)):
            if kind == 'city' and room in cities:
                img, x, y = cities[room]
                out.append((room, f'eh04_surround_{room}_{kind}', img, x, y, par))
            elif kind == 'ruins' and (room, kind) in moving:
                img, x, y = moving_layer(moving[(room, kind)])
                out.append((room, f'eh04_surround_{room}_{kind}', img, x, y, par))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    out = build()
    rows = []
    for room, name, img, x, y, par in out:
        img.save(os.path.join(OUT, name + '.png'))
        rx, ry = ROOMS[room][:2]
        x, y = int(x), int(y)
        tx, ty = (x - rx) / 32, (y - ry) / 32
        rows.append(dict(room=room, image=name, x=tx, y=ty, parallax=par, w=img.width, h=img.height, wx=x, wy=y))
        print(f'{room:10s} {name:34s} {img.width}x{img.height}  x {tx:g} y {ty:g}  parallax {par}')
    os.makedirs(os.path.join(MAIN, 'tmp/handover/art1/surround/v5'), exist_ok=True)
    with open(os.path.join(MAIN, 'tmp/handover/art1/surround/v5/layers.json'), 'w') as f:
        json.dump(rows, f, indent=1)
    hand = os.path.join(MAIN, 'tmp/handover/art1/surround/handoff')       # what the live driver injects per room
    os.makedirs(hand, exist_ok=True)
    for room in OUTDOOR:
        with open(os.path.join(hand, room + '.json'), 'w') as f:
            json.dump([dict(image=r['image'], x=r['x'], y=r['y'], parallax=r['parallax'])
                       for r in rows if r['room'] == room], f, indent=1)
    sea = sum(r['w'] * r['h'] for r in rows if r['parallax'] == 0)
    print(f'pixels: sea {sea:,}, all layers {sum(r["w"] * r["h"] for r in rows):,}')


if __name__ == '__main__':
    main()
