#!/usr/bin/env python3
"""The run deck (eh04k) with its sea cut away, for the night fight: room_eh04k_run_deck_hull.png.

Same size and position as room_eh04k_run_deck.png. Only the ship is kept (deck, rail, bow, hull edge and what lies
on the deck); water, mist, sky, the waterline and the hull's reflection are fully transparent. Alpha is 0 or 255.
The fight draws its own sea, then room_eh04k_run_deck_wake.png, then this sheet.

How the ship is found:
  1. run_deck_calm.masks() on the shipped original (run_deck_calm.BASE) gives the ship body.
  2. Pixels come from the current room_eh04k_run_deck.png. Where a later pass (the surround's mist) has changed a
     ship pixel since the calm sheet (CALM), the calm sheet's pixel is used, so no mist lies on the rail.
  3. Rail pixels of the original that the calm pass painted over as sea (the bow's top rail) are put back.
  4. Water seen between the rail posts is flooded in from outside: the original's dark sea between the rails
     and any sea-tinted colour (G and B above R) that the deck itself never uses, above GAP_ROWS only.
  5. The bow's top rail and centre post above row SKY (cut from the calm sheet) are drawn back from the original.

  python3 tools/eh_art/run_deck_hull.py [--preview DIR]
"""
import io, os, subprocess, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run_deck_calm as calm  # noqa: E402

ROOT = calm.ROOT
ART = calm.ART
RUN = calm.RUN
WAKE = calm.WAKE
HULL = f'{ART}/room_eh04k_run_deck_hull.png'
CALM = '470d785e57'                  # the calm sheet before the surround passes touched it
DARK_SEA = [(37, 49, 50), (33, 42, 44)]   # the original's water between the rail bars
SEA_BG = (0x1E, 0x2E, 0x2D)
GAP_ROWS = 80      # the sea shows between the rail bars only on the upper bow; below, the bulwark's walkway
                   # uses the same grey-green (71, 79, 77) as the sea's shadows and must stay


def git_png(rev, path):
    data = subprocess.run(['git', '-C', ROOT, 'show', f'{rev}:{path}'], check=True, capture_output=True).stdout
    return np.array(Image.open(io.BytesIO(data)).convert('RGBA')).astype(int)


def dil(m, n=1):
    m = m.copy()
    for _ in range(n):
        p = np.pad(m, 1)
        m = (p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
             | p[:-2, :-2] | p[2:, 2:] | p[:-2, 2:] | p[2:, :-2])
    return m


def ero(m, n=1):
    return ~dil(~m, n)


def colour_is(img, colours):
    out = np.zeros(img.shape[:2], bool)
    for c in colours:
        out |= (img[..., :3] == c).all(2)
    return out


def build():
    base_img = calm.sheet(RUN)
    ship, _sea, _spray = calm.masks(base_img)
    m = np.array(ship)
    base = np.array(base_img).astype(int)
    cur = np.array(Image.open(os.path.join(ROOT, RUN)).convert('RGBA')).astype(int)
    old = git_png(CALM, RUN)
    H, W = m.shape

    img = cur.copy()
    moved = m & (np.abs(old - cur).sum(2) > 0)
    img[moved] = old[moved]

    rail = colour_is(base, sorted(calm.RAIL)) & dil(m, 2) & ~m
    rail[:calm.SKY] = False
    img[rail] = base[rail]
    m = m | rail

    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    deck = {tuple(c) for c in img[ero(m, 14)][:, :3].tolist()}
    tint = (g - r >= 7) & (b - r >= 5) & ~colour_is(img, deck)
    rows = np.arange(H)[:, None]
    waterlike = m & (tint | colour_is(img, DARK_SEA)) & (rows < GAP_ROWS)

    water = ~m
    while True:
        grow = dil(water) & waterlike & ~water
        if not grow.any():
            break
        water |= grow
    for _ in range(3):      # specks of water boxed in by rail bars: most of their neighbours are water
        p = np.pad(water, 1).astype(int)
        n = sum(np.roll(np.roll(p, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx)[1:-1, 1:-1]
        add = waterlike & ~water & (n >= 4)
        if not add.any():
            break
        water |= add
    keep = ~water
    keep[:calm.SKY] = False

    # the bow's peak: the top rail and centre post rise to about row 21, above the cut mist rows. This sheet only
    # (the calm sheet stays cut) draws them in full from the original: its neutral grey pixels above SKY, which are
    # rail and post (the mist there is sea-tinted), joined to the ship below
    r0, g0, b0 = base[..., 0], base[..., 1], base[..., 2]
    neutral = (np.abs(g0 - r0) <= 4) & (np.abs(b0 - r0) <= 5)
    neutral[calm.SKY:] = False
    peak = np.zeros_like(keep)
    peak[calm.SKY:] = keep[calm.SKY:]
    while True:
        grow = dil(peak) & neutral & ~peak
        if not grow.any():
            break
        peak |= grow
    peak[calm.SKY:] = False
    img[peak] = base[peak]
    keep |= peak

    out = img.astype(np.uint8)
    out[..., 3] = np.where(keep, 255, 0)
    out[~keep] = 0
    return Image.fromarray(out, 'RGBA')


def over(bg, *layers):
    im = Image.new('RGBA', layers[0].size, bg + (255,))
    for layer in layers:
        im.alpha_composite(layer)
    return im


def main():
    hull = build()
    a = np.asarray(hull)[..., 3]
    assert hull.size == (512, 320) and set(np.unique(a)) <= {0, 255}
    hull.save(os.path.join(ROOT, HULL))
    if '--preview' in sys.argv:
        out = sys.argv[sys.argv.index('--preview') + 1]
        os.makedirs(out, exist_ok=True)
        wake = Image.open(os.path.join(ROOT, WAKE)).convert('RGBA')
        for name, bg in (('black', (0, 0, 0)), ('magenta', (255, 0, 255)), ('sea', SEA_BG)):
            over(bg, hull).resize((1024, 640), Image.NEAREST).save(os.path.join(out, f'hull_{name}.png'))
        over(SEA_BG, wake, hull).resize((1024, 640), Image.NEAREST).save(os.path.join(out, 'sea_wake_hull.png'))


if __name__ == '__main__':
    main()
