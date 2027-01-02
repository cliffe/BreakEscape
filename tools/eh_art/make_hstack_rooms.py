#!/usr/bin/env python3
"""Widen room_reception into test sheets for test_hstack_rooms (R4 slice S3a): 10, 11 and 21 tiles wide,
10 tall, plain floor and wall, no props. Run from the repo root.

Shared column rule: the east room OWNS the shared column (logic), the west room PAINTS on top of it, so the
west sheet's last column is what shows at the seam (seamDepthBias, utils/room-stacking.js)."""
import json, copy, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/room_gen"))
import map_guard  # noqa: E402
overwrite, _ = map_guard.take_flag(sys.argv[1:])
left = []
ROOMS = 'public/break_escape/assets/rooms/'
src = json.load(open(ROOMS + 'room_reception.json'))
H = 10

def widen(layer, w):
    old = layer['data']
    def cell(r, c):
        sc = 0 if c == 0 else 9 if c == w - 1 else 1 + (c - 1) % 8
        return old[r * 10 + sc]
    return [cell(r, c) for r in range(H) for c in range(w)]

for w in (10, 11, 21):
    m = copy.deepcopy(src)
    m['width'] = w
    for layer in m['layers']:
        if layer['type'] == 'tilelayer':
            layer['data'] = widen(layer, w)
            layer['width'] = w
        else:
            layer['objects'] = []
    stem = f'room_hstack_w{w}'
    if map_guard.write_maps(stem, {Path(ROOMS) / f'{stem}.json': json.dumps(m)}, overwrite):
        print('wrote', w)
    else:
        left.append(stem)
map_guard.exit_if_left(left)
