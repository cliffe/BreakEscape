#!/usr/bin/env python3
"""m04 (Albion Energy Storage) rooms: angled, overlapping side walls (tmp/handover/art1/SIDE_WALLS.md).

Every room_aes_* map gets the lodge's side-wall band on both sides: a shaded face whose top rises along the
back-wall mitre, the back wall's skirting strip down its inner edge, a cap, a grey line and the sheet's own
outer margin. The band is built from each sheet's own colours (crop, paste and per-pixel shading, nothing
resized, nothing generated); the west band is the east band mirrored. Under the floor's bottom line the band
stops and the sheet's bottom frame runs on underneath it, as in the lodge sheets.

A room with an east neighbour on the same row (WIDEN below) gets one more column: the old east wall column
becomes floor (a copy of one of the sheet's own floor columns, picked so the floor pattern keeps its phase) and
the new last column is the band. The engine (utils/room-stacking.js) then places the room as if it were one
tile narrower, so its last column overlaps the east room's first; the west room paints it, the east room owns
it, and the two east/west doors become one. Room positions, N/S doors and every object stay where they were:
the new column is added at the east end, so nothing in the map moves in world pixels.

Sources are the untouched old sheets (tiles/rooms/room_aes_*.png) and the maps as scripts/generate_rooms.py
writes them. The script writes tiles/rooms/room_aes_<room>_sw.png, one sheet per map laid out exactly as the
map draws it (row-major, so the map's room layer is firstgid + r * width + c), and edits the map in place.
A map already converted (its room layer draws from a *_sw sheet) is skipped, so to rebuild one, rebuild its
old map first. Then each pair in SHARED gets the west room's last column painted into the east room's first
column (hidden in game). Maps are written back in the layout they were read in (dump_map).

  python3 scripts/generate_rooms.py room_aes_ops        # the old 10-wide map (optional)
  python3 scripts/room_gen/aes_side_walls.py            # every m04 map
  python3 scripts/room_gen/aes_side_walls.py --preview DIR   # also write composites of each pair, read only

The game loads the sheets through the m04_side_walls set in public/break_escape/js/systems/art-sets.js.
Run from the repo root. No network, no generation.
"""
import argparse
import json
import os
import re
import sys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ROOMS = os.path.join(ROOT, 'public/break_escape/assets/rooms')
TILES = os.path.join(ROOT, 'public/break_escape/assets/tiles/rooms')
T = 32
FL = 64          # first floor row (check_room_walls.py: every aes sheet has its back-wall base line on rows 62-63)
TOP = 12         # the band's cap starts here, flush under the sheet's top frame line (rows 10-11), as the old wall did
BAND_FIRSTGID_END = 801   # objects/hospital_extras starts here in every aes map; the new sheet ends just before it

# room type -> (new sheet stem, band source column, new floor column or None when the room is not widened; the
# floor column may be (column, [(y0, y1, column for those rows)], [(y0, y1, column) for the old last floor column]).
# The band source column gives the back wall seen above the mitre and the skirting colours; it must be a plain
# column of the back wall. The floor column is copied into the old east wall column; it is an odd column (the
# old east wall is column 9 or 19), so a two-tile floor pattern keeps its phase, and it has no floor markings.
ROOMS_M04 = {
    'room_aes_reception': ('room_aes_reception_sw', 7, None),
    # ops' sheet is now ART1's painted concrete one, built by m04_ops_painted.py: converting the old map again
    # would bring back the carpet sheet, so after a rebuild here run that script too
    # (with --overwrite-hand-edits)
    'room_aes_ops':       ('room_aes_ops_sw', 3, 3),        # kitchenette vinyl patch is in columns 6-8
    'room_aes_control':   ('room_aes_control_sw', 4, None), # east wall faces Hall 1's west wall: not shared (rows differ)
    'room_aes_workshop':  ('room_aes_workshop_sw', 7, None),
    'room_aes_security':  ('room_aes_security_sw', 7, None),
    # 20 wide. Column 10 is plain concrete. The floor rail along the bottom of the east bay ends against the old
    # east wall (its end cap is col 18's last pixel), so the new column takes col 18's rail rows (cap included)
    # and col 18 takes col 17's: the rail still runs up to the wall.
    'room_aes_hall1':     ('room_aes_hall1_sw', 7, (10, [(288, 294, 18)], [(288, 294, 17)])),
    'room_aes_hall2':     ('room_aes_hall2_sw', 7, None),
    'room_aes_plant':     ('room_aes_plant_sw', 1, 1),      # floor markings in columns 2-8
    'room_aes_dock':      ('room_aes_dock_sw', 1, None),
}


# (west type, east type): same world y, so row r of one is row r of the other
SHARED = [('room_aes_ops', 'room_aes_control'), ('room_aes_hall1', 'room_aes_hall2'), ('room_aes_plant', 'room_aes_dock')]


def load_map(rtype):
    return json.load(open(os.path.join(ROOMS, rtype + '.json')))


def paint_shared_column(west_type, east_type):
    """The east room's first sheet column becomes a copy of the west room's last one, over the rows they share."""
    paths = [os.path.join(TILES, ROOMS_M04[t][0] + '.png') for t in (west_type, east_type)]
    west, east = (Image.open(p).convert('RGBA') for p in paths)
    h = min(west.height, east.height)
    column = west.crop((west.width - T, 0, west.width, h))
    if east.crop((0, 0, T, h)).tobytes() != column.tobytes():
        east.paste(column, (0, 0))
        east.save(paths[1])
        print(f'  shared {east_type}: first column painted from {west_type}')


# Map objects that hung on or stood against the old east wall, moved 32 px east onto the new wall (art1 fix, 27 Dec):
# room type -> {object id: x before the move}. Only an object still at that x moves, so a rerun changes nothing.
# Left where they are: the clocks, beacon and breaker panel (on the back wall), ops coat stand (beside the desk),
# hall 1 BMS tower and ladder (against the racks' hazard stripe), plant small desk (against the floor marking).
EAST_WALL_OBJECTS = {
    'room_aes_hall1': {83: 610, 77: 594, 78: 596},   # emergency phone; bollard and its collision box
    'room_aes_plant': {23: 266, 24: 268},            # gas cylinders and their collision box
}


def shift_east_wall_objects(rtype):
    path = os.path.join(ROOMS, rtype + '.json')
    with open(path) as f:
        like = f.read()
    m = json.loads(like)
    moved = []
    for layer in m['layers']:
        for o in layer.get('objects', []):
            old_x = EAST_WALL_OBJECTS[rtype].get(o.get('id'))
            if old_x is not None and round(o['x']) == old_x:
                o['x'] += T
                moved.append(o['id'])
    if moved:
        with open(path, 'w') as f:
            f.write(dump_map(m, like))
        print(f'  moved  {rtype}: objects {moved} 32 px east onto the wall')


# Map objects of an east room that hung on its old west wall, now the shared column (art1, 27 Dec). From the east
# room that column is only the west room's cap, grey line and outer margin, and a sloped (sd2) doorway draws a
# wall-top strip over its x 20-31 above everything in both rooms, so they move off it:
# room type -> {object id: (x before, y before, x after, y after)}. Only an object still at its old place moves.
SHARED_WALL_OBJECTS = {
    'room_aes_control': {15: (14, 150, 72, 48)},        # extinguisher: back wall, between alarm panel and mimic board
    'room_aes_hall2':   {46: (12, 150, 88, 50),         # clipboard: back wall, between vent fan and ACTION board
                         47: (14, 200, 34, 200)},       # extinguisher: stands on the first floor column, at the wall
}


def move_shared_wall_objects(rtype):
    path = os.path.join(ROOMS, rtype + '.json')
    with open(path) as f:
        like = f.read()
    m = json.loads(like)
    moved = []
    for layer in m['layers']:
        for o in layer.get('objects', []):
            mv = SHARED_WALL_OBJECTS[rtype].get(o.get('id'))
            if mv and (round(o['x']), round(o['y'])) == mv[:2]:
                o['x'], o['y'] = mv[2], mv[3]
                moved.append(o['id'])
    if moved:
        with open(path, 'w') as f:
            f.write(dump_map(m, like))
        print(f'  moved  {rtype}: objects {moved} off the shared column')


# ----------------------------------------------------------------------------------- the maps' own JSON layout
def _scalar(v):
    return json.dumps(v, ensure_ascii=False).replace('/', '\\/')


def _obj(d, c, width, seps):
    """One object in Tiled's export layout, its opening brace at column c. Tile data wraps at the map width."""
    width = d.get('width', width)
    out = []
    for k, v in d.items():
        if isinstance(v, dict):
            text = '\n' + ' ' * (c + 4) + _obj(v, c + 4, width, seps)
        elif isinstance(v, list) and v and isinstance(v[0], dict):
            pad = ' ' * (c + 8)
            text = '[\n' + pad
            for i, x in enumerate(v):
                if i:
                    text += seps.get(json.dumps(x), ', \n' + pad)
                text += _obj(x, c + 8, width, seps)
            text += ']'
        elif k == 'data':
            rows = [', '.join(map(str, v[i:i + width])) for i in range(0, len(v), width)]
            text = '[' + (',\n' + ' ' * (c + 4)).join(rows) + ']'
        elif isinstance(v, list):
            text = '[' + ', '.join(map(_scalar, v)) + ']'
        else:
            text = _scalar(v)
        out.append(_scalar(k) + ':' + text)
    return '{\n' + ' ' * (c + 1) + (',\n' + ' ' * (c + 1)).join(out) + '\n' + ' ' * c + '}'


def dump_map(m, like):
    """m as text in the layout of `like`, the file it was read from. A few list items in these maps follow a blank
    line instead of the usual separator; each keeps its own, found by the item that follows it."""
    seps = {}
    for hit in re.finditer(r'(?<=\})(,\n *\n *)(?=\{)', like):
        item = json.JSONDecoder().raw_decode(like, hit.end())[0]
        seps[json.dumps(item)] = hit.group(1)
    return '{ ' + _obj(m, 0, m['width'], seps)[3:]


def tileset_for(m, gid):
    ts = sorted(m['tilesets'], key=lambda s: s['firstgid'])
    return [s for s in ts if s['firstgid'] <= gid][-1]


def room_layer(m):
    return next(l for l in m['layers'] if l['type'] == 'tilelayer' and l['name'] == 'room')


def render_room(m):
    """The map's 'room' tile layer as one image, drawn the way the game picks tiles."""
    img = Image.new('RGBA', (m['width'] * T, m['height'] * T), (0, 0, 0, 0))
    cache = {}
    for i, g in enumerate(room_layer(m)['data']):
        if g & 0xF0000000:
            raise SystemExit('room layer tile is flipped; this script does not handle flips')
        if not g:
            continue
        s = tileset_for(m, g)
        p = os.path.normpath(os.path.join(ROOMS, s['image']))
        sh = cache.setdefault(p, Image.open(p).convert('RGBA'))
        k = g - s['firstgid']; c = s['columns']
        img.alpha_composite(sh.crop((k % c * T, k // c * T, k % c * T + T, k // c * T + T)),
                            (i % m['width'] * T, i // m['width'] * T))
    return img


def room_sheets(m):
    """Names of the tilesets the room layer draws from."""
    return sorted({tileset_for(m, g)['name'] for g in room_layer(m)['data'] if g})


def bottom_line(img, x):
    """Top row of the floor's bottom frame: the first dark row above the bottom white margin, scanning up."""
    H = img.height
    y = H - 1
    while y > H // 2 and sum(img.getpixel((x, y))[:3]) < 330:   # the outer dark edge
        y -= 1
    while y > H // 2 and sum(img.getpixel((x, y))[:3]) >= 600:  # the white margin
        y -= 1
    while y > H // 2 and sum(img.getpixel((x - 0, y - 1))[:3]) < 330:  # up the dark line to its top
        y -= 1
    return y


def east_band(img, band_x):
    """A lodge-shaped east wall column in this sheet's colours: face 16 | cap 4 | grey 2 | outer 10.
    The same layout as tmp/handover/art1/side_walls_work/make_pair.py, plus a tidy bottom. Rows 0-11 (white
    margin and the top frame line) are the old east wall column's own, so the cap sits flush under the frame line,
    and the face is the old wall's flat face colour row by row (owner, 27 Dec: "the wall should just look like
    the wall on the west side room"), not a shaded gradient."""
    H = img.height; W = img.width
    base = img.crop((band_x * T, 0, band_x * T + T, H))
    band = Image.new('RGBA', (T, H))
    band.paste(base, (0, 0))
    row = 200 if H > 220 else H // 2 + 16
    grey = img.getpixel((W - 32, row))
    skirt = [img.getpixel((band_x * T + 16, FL - k)) for k in (6, 4, 2)]
    fb = bottom_line(img, band_x * T + 16)
    # the old wall's face colour on each row: its face is flat from row 54 down, so rows above take row FL's
    face = [img.getpixel((W - 32 + 12, max(y, FL))) for y in range(H)]
    for x in range(T):
        y0 = FL - round(min(x, 16) * (FL - TOP) / 16) if x < 16 else TOP
        for y in range(y0, fb):
            if x < 2: c = grey
            elif x < 5: c = skirt[x - 2]
            elif x < 20: c = face[y]
            elif x < 22: c = grey
            else: c = img.getpixel((W - 32 + x - 2 if x < 24 else W - 32 + x, y))
            band.putpixel((x, y), c)
        if x < 16 and y0 > TOP:
            band.putpixel((x, y0), grey); band.putpixel((x, max(TOP, y0 - 1)), grey)
    for x in range(T):           # the old column's top margin and frame line, right across
        for y in range(0, TOP):
            band.putpixel((x, y), img.getpixel((W - 32 + x, y)))
    # Tidy bottom: under the floor's bottom line the sheet's bottom frame runs on under the wall (as in the lodge
    # sheets) and the outer corner is the sheet's own bottom-right corner.
    for y in range(fb, H):
        for x in range(T):
            if x < 24:
                c = base.getpixel((x, y))
            else:
                c = img.getpixel((W - 32 + x, y))
            band.putpixel((x, y), c)
    return band, fb


def convert(img, band_x, fill_x):
    H = img.height
    band, fb = east_band(img, band_x)
    west = band.transpose(Image.FLIP_LEFT_RIGHT)
    n = img.width // T + (1 if fill_x is not None else 0)
    out = Image.new('RGBA', (n * T, H))
    out.paste(img.crop((T, 0, img.width - T, H)), (T, 0))
    if fill_x is not None:
        col, patches, shift = fill_x if isinstance(fill_x, tuple) else (fill_x, [], [])
        nx = img.width - T                       # the new floor column (the old east wall column)
        out.paste(img.crop((col * T, 0, col * T + T, H)), (nx, 0))
        for y0, y1, src in patches:
            out.paste(img.crop((src * T, y0, src * T + T, y1)), (nx, y0))
        for y0, y1, src in shift:                # rows of the old last floor column taken from another column
            out.paste(img.crop((src * T, y0, src * T + T, y1)), (nx - T, y0))
    out.paste(west, (0, 0)); out.paste(band, (out.width - T, 0))
    return out, fb


def widen_cols(data, w, h):
    """A non-room tile layer one column wider: new col w-1 repeats old col w-2, new col w is old col w-1."""
    out = []
    for r in range(h):
        row = data[r * w:(r + 1) * w]
        out += row[:w - 1] + [row[w - 2], row[w - 1]]
    return out


def used_gids(m):
    g = set()
    for l in m['layers']:
        if l['type'] == 'tilelayer':
            g.update(x & 0x0FFFFFFF for x in l['data'] if x)
        for o in l.get('objects', []):
            if o.get('gid'):
                g.add(o['gid'] & 0x0FFFFFFF)
    return g


def convert_room(rtype, stem, band_x, fill_x, dry=False):
    m = load_map(rtype)
    old = room_sheets(m)
    if any(n.endswith('_sw') for n in old):
        print(f'  skip   {rtype}: already converted ({", ".join(old)})')
        return None
    W, H = m['width'], m['height']
    img = render_room(m)
    new, fb = convert(img, band_x, fill_x)
    nw = new.width // T
    # tilesets the room layer drew from, plus the unused office placeholders room14/room18, make way for the sheet
    room_gids = {g for g in room_layer(m)['data'] if g}
    other = used_gids(m) - room_gids
    drop = set(old)
    for ts in m['tilesets']:
        if ts['name'] in ('room14', 'room18') and ts.get('image'):
            lo, hi = ts['firstgid'], ts['firstgid'] + ts['tilecount']
            if not any(lo <= g < hi for g in other):
                drop.add(ts['name'])
    keep = [ts for ts in m['tilesets'] if ts['name'] not in drop]
    n_tiles = nw * H
    first = BAND_FIRSTGID_END - n_tiles
    for ts in keep:
        lo, hi = ts['firstgid'], ts['firstgid'] + max(1, ts.get('tilecount', 1))
        if lo < BAND_FIRSTGID_END and hi > first:
            raise SystemExit(f'{rtype}: gids {first}-{BAND_FIRSTGID_END - 1} overlap tileset {ts["name"]}')
    if any(first <= g < BAND_FIRSTGID_END for g in other):
        raise SystemExit(f'{rtype}: a non-room layer uses a gid in {first}-{BAND_FIRSTGID_END - 1}')
    keep.append({'columns': nw, 'firstgid': first, 'image': f'../tiles/rooms/{stem}.png',
                 'imageheight': H * T, 'imagewidth': nw * T, 'margin': 0, 'name': stem, 'spacing': 0,
                 'tilecount': n_tiles, 'tileheight': T, 'tilewidth': T})
    m['tilesets'] = sorted(keep, key=lambda s: s['firstgid'])
    for l in m['layers']:
        if l['type'] != 'tilelayer':
            continue
        if l['name'] == 'room':
            l['data'] = [first + r * nw + c for r in range(H) for c in range(nw)]
        elif nw != W:
            l['data'] = widen_cols(l['data'], W, H)
        l['width'] = nw
    m['width'] = nw
    if not dry:
        new.save(os.path.join(TILES, stem + '.png'))
        path = os.path.join(ROOMS, rtype + '.json')
        with open(path) as f:
            like = f.read()
        with open(path, 'w') as f:
            f.write(dump_map(m, like))
    print(f'  {"would" if dry else "wrote"}  {rtype}: {W}x{H} -> {nw}x{H}, sheet {stem}.png (from {", ".join(old)}), '
          f'gids {first}-{BAND_FIRSTGID_END - 1}, bottom line y{fb}')
    return new


# ------------------------------------------------------------------------------------------------- preview
def preview(out_dir):
    """Composite of each m04 east/west pair as the engine places them (west room painted last), the room layer
    only, door cells outlined. Positions from scripts/check_door_alignment.py (the engine's own BFS)."""
    sys.path.insert(0, os.path.join(ROOT, 'scripts'))
    import check_door_alignment as cda
    sc = cda.load_scenario(os.path.join(ROOT, 'scenarios/m04_critical_failure/scenario.json.erb'))
    P, D, _ = cda.layout(sc)
    rooms = sc['rooms']
    os.makedirs(out_dir, exist_ok=True)
    pairs = [(a, v['connections']['east']) for a, v in rooms.items() if isinstance(v.get('connections', {}).get('east'), str)]
    for a, b in pairs:
        ia, ib = render_room(load_map(rooms[a]['type'])), render_room(load_map(rooms[b]['type']))
        (ax, ay), (bx, by) = P[a], P[b]
        x0, y0 = min(ax, bx), min(ay, by)
        wd = max(ax + ia.width, bx + ib.width) - x0; ht = max(ay + ia.height, by + ib.height) - y0
        c = Image.new('RGBA', (wd, ht), (24, 24, 30, 255))
        c.alpha_composite(ib, (bx - x0, by - y0)); c.alpha_composite(ia, (ax - x0, ay - y0))
        d = ImageDraw.Draw(c)
        for rid, dr in ((a, 'east'), (b, 'west')):
            dx, dy = cda.door(rid, dr, P, D)
            d.rectangle((dx - 16 - x0, dy - 16 - y0, dx + 15 - x0, dy + 15 - y0), outline=(255, 220, 0, 255))
        name = f'{a}__{b}'
        c.save(os.path.join(out_dir, name + '.png'))
        c.resize((c.width * 2, c.height * 2), Image.NEAREST).save(os.path.join(out_dir, name + '_2x.png'))
        print(f'  pair {a} {P[a]} {D[a]["wt"]}x{D[a]["ht"]} | {b} {P[b]} {D[b]["wt"]}x{D[b]["ht"]}: '
              f'doors {cda.door(a, "east", P, D)} {cda.door(b, "west", P, D)}')
    for rid, v in rooms.items():
        im = render_room(load_map(v['type']))
        im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(os.path.join(out_dir, f'room_{rid}_2x.png'))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('rooms', nargs='*', help='room types (default: every m04 type)')
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--preview', metavar='DIR', help='write pair composites to DIR (after converting)')
    a = ap.parse_args()
    os.chdir(ROOT)
    for rtype in a.rooms or ROOMS_M04:
        convert_room(rtype, *ROOMS_M04[rtype], dry=a.dry_run)
    if not a.dry_run:
        for pair in SHARED:
            paint_shared_column(*pair)
        for rtype in EAST_WALL_OBJECTS:
            shift_east_wall_objects(rtype)
        for rtype in SHARED_WALL_OBJECTS:
            move_shared_wall_objects(rtype)
    if a.preview:
        preview(a.preview)


if __name__ == '__main__':
    main()
