#!/usr/bin/env python3
"""Two small fixes for eddie_tarrant: the yellow cross at the belt in idle west frames 0 and 3,
and the pale blue far eye in walk south-west. Safe to run again. Then
`pixellab_pipeline.py import eddie_tarrant --offline --force`.
"""
import shutil
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
EXPORT = HERE.parents[2] / "tmp/pixellab/_export/eddie_tarrant/Idle/animations"


def put(path, pixels):
    im = Image.open(path).convert("RGBA")
    for xy, colour in pixels.items():
        im.putpixel(xy, tuple(bytes.fromhex(colour)) + (255,))
    im.save(path)


idle = HERE / "breathing-idle/west"
if not idle.exists():
    idle.mkdir(parents=True)
    for f in sorted((EXPORT / "breathing-idle/west").glob("frame_*.png")):
        shutil.copy(f, idle / f.name)
put(idle / "frame_000.png", {(28, 36): "020205", (27, 37): "020205", (28, 37): "020205",
                             (29, 37): "17221a"})
put(idle / "frame_003.png", {(27, 36): "10130e", (26, 37): "0a0201", (27, 37): "020205",
                             (28, 37): "050201", (27, 38): "020205"})

for i in (0, 2, 5):  # white and pupil as in the near eye
    put(HERE / f"walk/south-west/frame_{i:03d}.png", {(24, 13): "e1d3bf", (25, 13): "27180e"})
