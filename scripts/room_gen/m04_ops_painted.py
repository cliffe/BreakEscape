#!/usr/bin/env python3
"""m04 operations office (room_aes_ops): ART1's painted concrete sheet and clutter, at the 11-wide geometry.

The painted sheet (art_holding/camp_k/room_camp_k_aes_ops.png) is 10 columns wide; room_aes_ops is 11, because its
last column is shared with the control room (aes_side_walls.py SHARED). The new tiles/rooms/room_aes_ops_sw.png is
built by copying whole 32 px columns, nothing resized or repainted (the floor vent is then covered and the strip light
moved, see FLOOR_PATCH and LIGHT):
  new columns 0-8  = painted columns 0-8 (west band, floor, back wall with its strip light and vent)
  new column 9     = painted column 5 (plain back wall and floor; no vent, crack or light)
  new column 10    = painted column 9 (the east band; same outline as the generated band it replaces)
Then the control room's hidden first column is repainted from ops' new last column (paint_shared_column).
The map's room layer already draws gids 691.. row-major from a sheet named room_aes_ops_sw, so no tile data changes.

The map gains the objects/camp_k tileset (firstgid 6000) and the clutter below; doors, the mission's objects and
every existing piece keep their places. The finished sheet and map are in the repo and the map has since been edited by hand, so the script refuses to
run without --overwrite-hand-edits. With the flag, from the repo root:
  python3 scripts/room_gen/m04_ops_painted.py --overwrite-hand-edits
It rewrites the sheet and the control room's shared column, and dresses the map only if it isn't dressed yet.
The game loads the extra images through the m04_side_walls set (public/break_escape/js/systems/art-sets.js).
"""
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from aes_side_walls import T, TILES, paint_shared_column  # noqa: E402
from room_edit import Room, gid_map  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
PAINTED = os.path.join(ROOT, 'public/break_escape/assets/art_holding/camp_k/room_camp_k_aes_ops.png')
SHEET = os.path.join(TILES, 'room_aes_ops_sw.png')
COLUMNS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 5, 9]   # painted column for each new column
# The painted floor vent lands just in front of the kitchen counter and reads as a floating panel: cover its two floor
# tiles with the two clean ones below (same columns, so the tile joints line up). (source box, destination corner).
FLOOR_PATCH = ((192, 128, 256, 160), (192, 96))
# The painted strip light sits half behind filing cabinet 1, with no room between it and the door: move it to the
# bare wall right of the clock. (painted box, new corner, bare wall of the same size to cover the old place).
LIGHT = ((56, 16, 91, 21), (296, 16), (112, 16, 147, 21))

FIRSTGID = 6000
TILESET = [  # (image, width, height)
    ('../art_holding/camp_d/objects/camp_d_thermos.png', 8, 15),
    ('../art_holding/camp_k/objects/camp_k_hivis_rack.png', 24, 41),
    ('../art_holding/camp_k/objects/camp_k_boots.png', 33, 15),
    ('../art_holding/camp_k/objects/camp_k_mug_blue.png', 10, 11),
    ('../art_holding/camp_k/objects/camp_k_mug_red.png', 10, 11),
    ('../art_holding/camp_k/objects/camp_k_planter_tall.png', 22, 40),
]

# (layer, sprite stem, x = left, y = feet). Five of m04.md's seven pieces (the hard hats and the cabinet binders are
# left out: on top of a filing cabinet they rise over the wall's top edge), then three new ones on its free spots.
# Nothing here is a clue or looks usable; the mugs and thermos are on tops the player already sees as furniture.
CLUTTER = [
    ('table_items', 'camp_k_mug_blue', 232, 68),    # in the kitchenette sink
    ('table_items', 'camp_k_mug_red', 98, 150),     # desk 3, right end
    ('table_items', 'camp_d_thermos', 197, 152),    # desk 1, left end
    ('items', 'camp_k_hivis_rack', 293, 250),  # east bottom corner
    ('items', 'camp_k_boots', 284, 150),       # east of the coat stand
    ('items', 'fire_extinguisher1', 180, 73),  # against the back wall, right of cabinet 2, out of the door lane
    ('items', 'camp_k_planter_tall', 294, 200),
]
COLLISION = [(295, 242, 20, 8), (297, 192, 16, 8)]   # rack, planter: x, y, w, h


def build_sheet():
    painted = Image.open(PAINTED).convert('RGBA')
    assert painted.size == (10 * T, 10 * T), painted.size
    sheet = Image.new('RGBA', (len(COLUMNS) * T, painted.height))
    for new, old in enumerate(COLUMNS):
        sheet.paste(painted.crop((old * T, 0, old * T + T, painted.height)), (new * T, 0))
    sheet.paste(sheet.crop(FLOOR_PATCH[0]), FLOOR_PATCH[1])
    box, to, bare = LIGHT
    light = sheet.crop(box)
    sheet.paste(sheet.crop(bare), box[:2])
    sheet.paste(light, to)
    if not os.path.exists(SHEET) or Image.open(SHEET).convert('RGBA').tobytes() != sheet.tobytes():
        sheet.save(SHEET)
        print('  wrote', os.path.relpath(SHEET, ROOT))
    paint_shared_column('room_aes_ops', 'room_aes_control')


def tileset():
    return {
        'columns': 0, 'firstgid': FIRSTGID, 'grid': {'height': 1, 'orientation': 'orthogonal', 'width': 1},
        'margin': 0, 'name': 'objects/camp_k', 'spacing': 0, 'tilecount': len(TILESET),
        'tileheight': max(h for _, _, h in TILESET),
        'tiles': [{'id': i, 'image': img, 'imageheight': h, 'imagewidth': w} for i, (img, w, h) in enumerate(TILESET)],
        'tilewidth': max(w for _, w, _ in TILESET),
    }


def dress():
    r = Room('room_aes_ops')
    if 'camp_k_hivis_rack' in gid_map(r.docs[0].m):
        print('  room_aes_ops already dressed')
        return
    for d in r.docs:
        d.put_tileset(tileset())
    sizes = {os.path.splitext(os.path.basename(img))[0]: (w, h) for img, w, h in TILESET}
    oid = max(d.m['nextobjectid'] for d in r.docs)
    for layer, name, x, y in CLUTTER:
        for d in r.docs:
            gids = gid_map(d.m)
            w, h = sizes.get(name) or next((t['imagewidth'], t['imageheight']) for ts in d.m['tilesets']
                                           for t in ts.get('tiles', []) if FIRSTGID > ts['firstgid'] and
                                           ts['firstgid'] + t['id'] == gids[name])
            d.append_obj(layer, {'gid': gids[name], 'height': h, 'id': oid, 'name': '', 'rotation': 0, 'type': '',
                                 'visible': True, 'width': w, 'x': x, 'y': y})
        oid += 1
    for x, y, w, h in COLLISION:
        for d in r.docs:
            d.append_obj('Object Layer 1', {'height': h, 'id': oid, 'name': 'collision', 'rotation': 0, 'type': '',
                                            'visible': True, 'width': w, 'x': x, 'y': y})
        oid += 1
    for d in r.docs:
        d.set_next_id(oid)
    r.save()
    print('  dressed room_aes_ops')


if __name__ == '__main__':
    if '--overwrite-hand-edits' not in sys.argv[1:]:
        sys.exit('m04_ops_painted.py: room_aes_ops is finished and hand-edited; nothing written. '
                 'To overwrite it, pass --overwrite-hand-edits.')
    os.chdir(ROOT)
    build_sheet()
    dress()
