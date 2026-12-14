#!/usr/bin/env python3
"""List the shared wall columns of a scenario and flag a door whose two sides disagree (R4 slice S4).

A room on a sheet 11, 16 or 21 tiles wide shares its last wall column with the room to its east. The east
room's art wins in the game, so the west room's last column should be drawn the same. This draws both
columns from the two room maps (walls + room layers, PIL) and compares them pixel by pixel.

  python3 tools/eh_art/check_shared_columns.py scenarios/test_hstack_rooms/scenario.json.erb

Exit 0 when every shared column matches, 1 when one differs. Run from the repo root."""
import json, os, re, subprocess, sys
from PIL import Image, ImageChops

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
ASSETS = os.path.join(ROOT, 'public', 'break_escape', 'assets')
TILE = 32

def render(path):
    prog = ("$PROGRAM_NAME='x';require 'json';require 'erb';require './lib/break_escape/scenario_binding';"
            "puts JSON.generate(JSON.parse(BreakEscape::ScenarioBinding.render(File.read(ARGV[0]), {})))")
    out = subprocess.run(['ruby', '-e', prog, path], cwd=ROOT, capture_output=True, text=True, env={**os.environ, 'LANG': 'C.UTF-8'})
    if out.returncode:
        sys.exit('render failed: ' + out.stderr[:300])
    return json.loads(out.stdout.strip().splitlines()[-1])

def type_files():
    src = open(os.path.join(ROOT, 'public/break_escape/js/core/game.js'), encoding='utf8').read()
    return {m[0]: m[1] for m in re.findall(r"tilemapTiledJSON\(\s*['\"]([^'\"]+)['\"]\s*,\s*['\"]([^'\"]+)['\"]", src)}

_img = {}
def tile_image(path):
    if path not in _img:
        _img[path] = Image.open(path).convert('RGBA')
    return _img[path]

def column(room_map, map_file, col):
    """The 32 x (rows*32) strip of tile column `col`, layers drawn in file order."""
    rows, w = room_map['height'], room_map['width']
    strip = Image.new('RGBA', (TILE, rows * TILE), (0, 0, 0, 0))
    sets = sorted(room_map['tilesets'], key=lambda t: t['firstgid'])
    for layer in room_map['layers']:
        if layer['type'] != 'tilelayer' or layer['name'] == 'doors':
            continue
        for r in range(rows):
            gid = layer['data'][r * w + col]
            if not gid:
                continue
            ts = [t for t in sets if t['firstgid'] <= gid][-1]
            img = tile_image(os.path.normpath(os.path.join(os.path.dirname(map_file), ts['image'])))
            i = gid - ts['firstgid']
            cx, cy = (i % ts['columns']) * TILE, (i // ts['columns']) * TILE
            strip.alpha_composite(img.crop((cx, cy, cx + TILE, cy + TILE)), (0, r * TILE))
    return strip

def main(argv):
    if len(argv) != 2:
        sys.exit(__doc__)
    sc = render(argv[1])
    files = type_files()
    def load(rid):
        f = os.path.join(ASSETS, files[sc['rooms'][rid]['type']])
        return json.load(open(f)), f
    bad = 0
    for rid, room in sc['rooms'].items():
        m, f = load(rid)
        if m['width'] % 5 != 1:
            continue
        east = room.get('connections', {}).get('east')
        for to in ([east] if isinstance(east, str) else east or []):
            m2, f2 = load(to)
            a, b = column(m, f, m['width'] - 1), column(m2, f2, 0)
            doors = [d for d in room.get('doors', []) if d.get('direction') == 'east' and d.get('connectedRoom') == to]
            tag = ' (gated)' if any(d.get('gate') for d in doors) else ''
            diff = ImageChops.difference(a, b).getbbox(alpha_only=False)
            print(f"{rid} | {to}: shared column, door shared{tag}: " + ('both sides match' if not diff else f'SIDES DISAGREE in {diff}'))
            bad += bool(diff)
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv))
