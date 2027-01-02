#!/usr/bin/env python3
"""Build the 11-wide shell room for test_sloped_door (R4 slice S6a): room_eh_layer_c widened by one floor column,
with a shared wall column (same art as column 0 and column 10, the way work/S5/make_preview.py builds it).
Sheets are built by crop and paste, never resized. Run from the repo root."""
import json, copy, sys
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts/room_gen"))
import map_guard  # noqa: E402

ROOMS = 'public/break_escape/assets/rooms/'
TILES = 'public/break_escape/assets/tiles/rooms/'
W, H = 11, 10
FIRSTGID = 691            # 691..800: drops the unused room14 (501-600) and room18 (601-700), keeps hospital_extras at 801

# ---- the sheet: 352x320 -----------------------------------------------------------------------------------
shell = Image.open(TILES + 'room_eh_layer_shell.png').convert('RGBA')
wide = Image.new('RGBA', (352, 320))
wide.paste(shell.crop((0, 0, 64, 320)), (0, 0))      # col 0, col 1
wide.paste(shell.crop((32, 0, 64, 320)), (64, 0))    # col 1 again: the one extra floor column
wide.paste(shell.crop((64, 0, 320, 320)), (96, 0))   # cols 2-9
# Col 0 is the shell's own west wall (frame on its outer edge) and col 10 its east wall (frame on the outer
# edge), exactly as the hstack sheets do. The east room owns the shared column (logic), but the WEST room paints
# on top of it (seamDepthBias), so the shared wall shows this col 10's frame at its east end: grey outline,
# white cap, grey outline. An earlier
# version pasted a frameless crop of the shell (x 310-342, inside the white margin) over both columns, which
# left the shared wall and the outer side walls with no cap and no outline (STACKFRAME diagnosis).

# ---- the map ----------------------------------------------------------------------------------------------
src = json.load(open(ROOMS + 'room_eh_layer_c.json'))
m = copy.deepcopy(src)
m['width'] = W

def widen_walls(old):
    def cell(r, c):
        sc = 0 if c == 0 else 9 if c == W - 1 else 1 + (c - 1) % 8
        return old[r * 10 + sc]
    return [cell(r, c) for r in range(H) for c in range(W)]

for layer in m['layers']:
    if layer['type'] == 'tilelayer':
        if layer['name'] == 'room':
            layer['data'] = [FIRSTGID + r * W + c for r in range(H) for c in range(W)]
        else:
            layer['data'] = widen_walls(layer['data'])
        layer['width'] = W
    else:
        for o in layer.get('objects', []):
            if o['x'] >= 64:
                o['x'] += 32

keep = []
for ts in m['tilesets']:
    if ts['name'] in ('room14', 'room18'):
        continue
    if ts['name'] == 'room_eh_layer_shell':
        ts = dict(ts, name='room_eh_sloped_shell', image='../tiles/rooms/room_eh_sloped_shell.png', imagewidth=352,
                  columns=11, tilecount=110, firstgid=FIRSTGID)
    keep.append(ts)
m['tilesets'] = keep
m['editorsettings'] = {'export': {'format': 'json', 'target': 'room_eh_sloped_c.json'}}
overwrite, _ = map_guard.take_flag(sys.argv[1:])
if not map_guard.write_maps('room_eh_sloped_c', {Path(ROOMS) / 'room_eh_sloped_c.json': json.dumps(m)}, overwrite):
    map_guard.exit_if_left(['room_eh_sloped_c'])    # the kept map keeps its sheet
wide.save(TILES + 'room_eh_sloped_shell.png')
print('wrote room_eh_sloped_c.json and room_eh_sloped_shell.png')
