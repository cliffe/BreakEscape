#!/usr/bin/env python3
"""List the shared wall columns of a scenario and flag a door whose two sides disagree (R4 slice S4).

A room on a sheet 11, 16 or 21 tiles wide shares its last wall column with the room to its east. The east
room OWNS the column (logic: the doorway sprite, who is in the room, light), but the WEST room PAINTS it: the
engine hides the east room's first column (every tile layer: floor, collision, walls, props, other) in every
row the west room's last column covers in the world, whatever the two rooms' y (core/rooms.js applySeamHiding,
utils/room-stacking.js seamHideRows). So at a shared column the player sees the west room's last column in
every shared row. This draws both columns from the two room maps (every tile layer except doors, PIL) and
compares them pixel by pixel over the rows the two rooms share in the world. The rows come from the engine's
own placement (tools/eh_art/room_layout.mjs runs rooms.js), so rooms of different heights line up by world y,
not by their top rows.

  python3 tools/eh_art/check_shared_columns.py scenarios/test_hstack_rooms/scenario.json.erb [--strict]

Three kinds of WARNING:
 - the two columns differ: the engine draws the west room's, so redraw the east room's first column to match
   it (it is hidden in game, but the sheet then reads the same), or accept the difference.
 - the west room's last column is empty in a shared row where the east room's first column has art: the east
   tile is hidden, so the seam shows a hole there. Draw the west column.
 - the east room's first column holds a prop or other tile (any layer that is not floor, walls, collision or
   doors) in a shared row: it is now HIDDEN in game. The author may have expected it to show; move it one
   column in, or put it in the west room.
Exit 0 unless --strict, which exits 1 when any column differs or hides a tile. Exit 2 when the scenario cannot
be read (unknown room type, unreadable map). Room types are matched case-insensitively. A tile from a
collection tileset is drawn when its tile entry carries an image, and skipped (with a count) otherwise; flip
bits on a gid are ignored. Run from the repo root.

The generated plain sheets of scenarios/test_hstack_rooms differ at the seam on purpose (their left and right
wall tiles are different art), so that fixture warns. Use --strict on real mission sheets."""
import json, os, re, subprocess, sys
from PIL import Image, ImageChops

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
ASSETS = os.path.join(ROOT, 'public', 'break_escape', 'assets')
TILE = 32
GID_MASK = 0x0FFFFFFF
skipped_tiles = 0

def fail(msg):
    print('ERROR: ' + msg, file=sys.stderr)
    sys.exit(2)

def render(path):
    prog = ("$PROGRAM_NAME='x';require 'json';require 'erb';require './lib/break_escape/scenario_binding';"
            "puts JSON.generate(JSON.parse(BreakEscape::ScenarioBinding.render(File.read(ARGV[0]), {})))")
    out = subprocess.run(['ruby', '-e', prog, path], cwd=ROOT, capture_output=True, text=True, env={**os.environ, 'LANG': 'C.UTF-8'})
    if out.returncode:
        fail('could not render the scenario: ' + out.stderr[:300])
    return json.loads(out.stdout.strip().splitlines()[-1])

def type_files():
    src = open(os.path.join(ROOT, 'public/break_escape/js/core/game.js'), encoding='utf8').read()
    return {m[0].lower(): m[1] for m in re.findall(r"tilemapTiledJSON\(\s*['\"]([^'\"]+)['\"]\s*,\s*['\"]([^'\"]+)['\"]", src)}

_img = {}
def tile_image(path):
    if path not in _img:
        _img[path] = Image.open(path).convert('RGBA')
    return _img[path]

BASE_LAYERS = ('floor', 'walls', 'collision', 'doors')   # exact layer names (case-insensitive) the engine paints as sheet art

def shared_rows(y1, h1, y2, h2):
    """World-space row range two rooms share, as (first row in room 1, first row in room 2, count), or None.
    Same rule as seamHideRows in utils/room-stacking.js: whole tiles inside both rooms' world rows."""
    top, bottom = max(y1, y2), min(y1 + h1 * TILE, y2 + h2 * TILE)
    if bottom <= top:
        return None
    return (top - y1) // TILE, (top - y2) // TILE, (bottom - top) // TILE

def hidden_extras(room_map, row0, n):
    """(layer name, row) of every prop/other tile in column 0 of rows row0..row0+n-1 of the east map: the tiles the
    engine now hides at a shared column. Floor, walls, collision and doors layers are expected to be covered, and so is a layer whose column 0 is full from top to bottom (a one-layer sheet)."""
    w = room_map['width']
    out = []
    for layer in room_map['layers']:
        name = layer['name'].lower()
        if layer['type'] != 'tilelayer' or name in BASE_LAYERS:
            continue
        h = len(layer['data']) // w
        if all(layer['data'][r * w] & GID_MASK for r in range(h)):
            continue    # a layer that fills the whole column is the sheet's wall art (e.g. a single "room" layer), not a prop
        for r in range(row0, row0 + n):
            if layer['data'][r * w] & GID_MASK:
                out.append((layer['name'], r))
    return out

def painted(room_map, col, row):
    """True when any drawn tile layer (not doors) has a tile at (col, row)."""
    w = room_map['width']
    return any(l['type'] == 'tilelayer' and l['name'].lower() != 'doors' and l['data'][row * w + col] & GID_MASK
               for l in room_map['layers'])

def holes(west_map, west_row0, east_map, east_row0, n):
    """Offsets 0..n-1 of the shared rows where the west map's last column is empty but the east map's column 0 has art.
    The engine hides the east tile there, so the seam shows nothing (a hole)."""
    return [i for i in range(n)
            if not painted(west_map, west_map['width'] - 1, west_row0 + i) and painted(east_map, 0, east_row0 + i)]

def column(room_map, map_file, col, row0, row1):
    """The 32 x ((row1-row0)*32) strip of tile column `col`, rows row0..row1-1 of this map, layers in file order."""
    global skipped_tiles
    w = room_map['width']
    strip = Image.new('RGBA', (TILE, (row1 - row0) * TILE), (0, 0, 0, 0))
    sets = sorted(room_map['tilesets'], key=lambda t: t.get('firstgid', 0))
    for layer in room_map['layers']:
        if layer['type'] != 'tilelayer' or layer['name'] == 'doors':
            continue
        for r in range(row0, row1):
            gid = layer['data'][r * w + col] & GID_MASK
            if not gid:
                continue
            ts = [t for t in sets if t.get('firstgid', 0) <= gid][-1]
            i = gid - ts['firstgid']
            if 'image' in ts:
                img = tile_image(os.path.normpath(os.path.join(os.path.dirname(map_file), ts['image'])))
                cx, cy = (i % ts['columns']) * TILE, (i // ts['columns']) * TILE
                tile = img.crop((cx, cy, cx + TILE, cy + TILE))
            else:
                entry = next((t for t in ts.get('tiles', []) if t.get('id') == i and t.get('image')), None)
                if not entry:
                    skipped_tiles += 1       # external or collection tileset with no image for this tile
                    continue
                src = tile_image(os.path.normpath(os.path.join(os.path.dirname(map_file), entry['image'])))
                tile = Image.new('RGBA', (TILE, TILE), (0, 0, 0, 0))
                tile.paste(src, (0, TILE - src.height))     # a Tiled collection tile sits on the cell's bottom edge
            strip.alpha_composite(tile, (0, (r - row0) * TILE))
    return strip

def main(argv):
    strict = '--strict' in argv
    args = [a for a in argv[1:] if a != '--strict']
    if len(args) != 1:
        sys.exit(__doc__)
    sc = render(args[0])
    files = type_files()
    def load(rid):
        if rid not in sc['rooms']:
            fail(f"room '{rid}' is connected to but is not in the scenario")
        t = sc['rooms'][rid].get('type')
        f = files.get(str(t).lower())
        if not f:
            fail(f"room '{rid}' has type '{t}', which game.js does not register as a tilemap "
                 f"(known types are matched case-insensitively): {', '.join(sorted(files)[:6])} ...")
        path = os.path.join(ASSETS, f)
        if not os.path.exists(path):
            fail(f"room '{rid}': map file {f} does not exist")
        return json.load(open(path)), path
    maps = {rid: load(rid) for rid in sc['rooms']}
    # the engine's placement, so mixed heights line up by world y
    spec = {'startRoom': sc.get('startRoom'), 'sizes': {},
            'rooms': {rid: {'type': files[str(r['type']).lower()], 'connections': r.get('connections', {})} for rid, r in sc['rooms'].items()}}
    for rid, (m, _) in maps.items():
        spec['sizes'][spec['rooms'][rid]['type']] = [m['width'], m['height']]
    out = subprocess.run(['node', os.path.join(ROOT, 'tools', 'eh_art', 'room_layout.mjs')], cwd=ROOT, input=json.dumps(spec),
                         capture_output=True, text=True)
    if out.returncode:
        fail('could not compute the room layout: ' + (out.stderr or out.stdout)[-300:])
    pos = json.loads(out.stdout.strip().splitlines()[-1])['positions']
    differ = 0
    found = 0
    for rid, room in sc['rooms'].items():
        m, f = maps[rid]
        if m['width'] % 5 != 1:
            continue
        east = room.get('connections', {}).get('east')
        for to in ([east] if isinstance(east, str) else east or []):
            m2, f2 = maps[to]
            found += 1
            y1, y2 = pos[rid]['y'], pos[to]['y']
            rows = shared_rows(y1, m['height'], y2, m2['height'])
            if rows is None:
                print(f"{rid} | {to}: shared column, but the rooms share no rows in the world; nothing to compare")
                continue
            r1, r2, n = rows
            a, b = column(m, f, m['width'] - 1, r1, r1 + n), column(m2, f2, 0, r2, r2 + n)
            doors = [d for d in room.get('doors', []) if d.get('direction') == 'east' and d.get('connectedRoom') == to]
            doors += [d for d in sc['rooms'][to].get('doors', []) if d.get('direction') == 'west' and d.get('connectedRoom') == rid]
            tag = ' (gated)' if any(d.get('gate') for d in doors) else ''
            diff = ImageChops.difference(a, b).getbbox(alpha_only=False)
            head = f"{rid} | {to}: shared column over {n} rows{'' if n == min(m['height'], m2['height']) else ' (rows aligned by world y)'}, door shared{tag}: "
            if not diff:
                print(head + 'both sides match')
            else:
                differ += 1
                print(head + f"WARNING sides differ in {diff} (x, y within the column, from its first shared row). "
                      f"The engine shows {rid}'s last column in every shared row ({to}'s first column is hidden there; {to} still owns the doorway); redraw {to}'s first column to match it, or accept the difference.")
            gaps = holes(m, r1, m2, r2, n)
            if gaps:
                differ += 1
                print(f"{rid} | {to}: WARNING {rid}'s last column is empty in {len(gaps)} shared row(s) where {to}'s first column has art "
                      f"(rows {', '.join(str(r2 + i) for i in gaps[:6])} of {to}); the engine hides {to}'s tile, so the seam shows a hole. "
                      f"Draw {rid}'s last column there.")
            extras = hidden_extras(m2, r2, n)
            if extras:
                differ += 1
                print(f"{rid} | {to}: WARNING {to}'s first column holds {len(extras)} prop/other tile(s) that are hidden in game "
                      f"because {rid}'s last column covers them: " + ', '.join(f"{l} row {r}" for l, r in extras[:6]) +
                      (' ...' if len(extras) > 6 else '') + f". Move them one column in or into {rid}.")
    if skipped_tiles:
        print(f"note: {skipped_tiles} tile(s) from tilesets with no image for that tile were skipped")
    if not found:
        print('no shared wall columns in this scenario')
    return 1 if (strict and differ) else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv))
