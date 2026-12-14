"""Widen a lodge shell sheet by one 32 px floor column, by crop and paste (never resized).

A 10-wide shell sheet (320 x H) becomes 11 wide (352 x H): columns 0..W-2 are kept, column W-2 (the last floor
column) is repeated once, and the east wall column (W-1) stays last. This is the sheet side of lodge_rooms._widen,
which does the same to the map's tile layers, so a tile at (col, row) keeps showing the same art. The widened
sheet must come out exactly (W+1)*32 wide, each output column must be pixel-identical to its source column, and the
median colour of every 32 px column must match its source (the grid-median check catches a shifted paste).

    python3 tools/eh_art/make_lodge_shell.py <in.png> <out.png> [--cols 10]
"""
import argparse
import sys

from PIL import Image

TILE = 32


def column_map(old_w):
    """Source column for each output column of the widened sheet."""
    return list(range(old_w - 1)) + [old_w - 2, old_w - 1]


def widen_shell(img, old_w):
    """Return the sheet widened by one floor column. Sizes and per-column content are asserted."""
    img = img.convert("RGBA")
    assert img.width == old_w * TILE, f"sheet is {img.width} px wide, expected {old_w * TILE} for {old_w} columns"
    assert img.height % TILE == 0, f"sheet height {img.height} is not a multiple of {TILE}"
    h = img.height
    out = Image.new("RGBA", ((old_w + 1) * TILE, h), (0, 0, 0, 0))
    out.paste(img.crop((0, 0, (old_w - 1) * TILE, h)), (0, 0))                                   # cols 0..W-2
    out.paste(img.crop(((old_w - 2) * TILE, 0, (old_w - 1) * TILE, h)), ((old_w - 1) * TILE, 0))  # the extra floor column
    out.paste(img.crop(((old_w - 1) * TILE, 0, old_w * TILE, h)), (old_w * TILE, 0))              # the east wall column
    assert out.size == ((old_w + 1) * TILE, h), out.size
    for c, s in enumerate(column_map(old_w)):
        got = out.crop((c * TILE, 0, (c + 1) * TILE, h))
        want = img.crop((s * TILE, 0, (s + 1) * TILE, h))
        assert got.tobytes() == want.tobytes(), f"output column {c} differs from source column {s}"
        assert _median(got) == _median(want), f"grid median of output column {c} differs from source column {s}"
    return out


def _median(im):
    """Per-channel median over the opaque pixels of a column (a coarse fingerprint of its content)."""
    px = [p for p in im.getdata() if p[3]]
    if not px:
        return (0, 0, 0, 0)
    return tuple(sorted(p[i] for p in px)[len(px) // 2] for i in range(4))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--cols", type=int, default=10, help="tile columns in the source sheet")
    a = ap.parse_args(argv)
    out = widen_shell(Image.open(a.src), a.cols)
    out.save(a.dst)
    print(f"wrote {a.dst} {out.size[0]}x{out.size[1]}")


if __name__ == "__main__":
    sys.exit(main())
