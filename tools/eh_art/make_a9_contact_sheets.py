#!/usr/bin/env python3
"""A9 layout check: a 2x old/new contact sheet for the lodge bar, office and cloakroom.

  BUNDLE_APP_CONFIG=... python3 tools/eh_art/make_a9_contact_sheets.py OUT_DIR

Left: the old map (room_lodge_*), right: the new art map (room_eh_lodge_*). Both are drawn from their Tiled JSON
(every tile layer except doors, then the gid objects of the tables and items layers). On top of both sides, from the
test twin scenario (scenarios/test_eh_lodge_art): each scenario object as a 32x32 box with its id, each NPC or
stand-in with its feet point (position + 26 px, the body centre the walkability test uses) and a 16 px ring, and
the empty item slots as thin outlines. The new side also shows the collision rectangles in red. Output: one PNG per
room in OUT_DIR. Nothing is read from or written to any game."""
import json, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_shared_columns as C

ROOT = C.ROOT
ROOMS = os.path.join(C.ASSETS, 'rooms')
TILE = 32
SCALE = 2
BODY_DY = 26
SLOT_LAYERS = ('conditional_items', 'conditional_table_items')
PROP_LAYERS = ('tables', 'items', 'table_items')

ROOM_SETS = [('t_lodge_bar', 'room_lodge_bar', 'room_eh_lodge_taproom'),
             ('t_lodge_office', 'room_lodge_office', 'room_eh_lodge_office'),
             ('t_lodge_cloakroom', 'room_lodge_cloakroom', 'room_eh_lodge_cloakroom')]


def tileset_for(sets, gid):
    return [t for t in sets if t.get('firstgid', 0) <= gid][-1]


def tile_img(m, path, gid):
    ts = tileset_for(sorted(m['tilesets'], key=lambda t: t['firstgid']), gid)
    i = gid - ts['firstgid']
    base = os.path.dirname(path)
    if 'image' in ts:
        img = C.tile_image(os.path.normpath(os.path.join(base, ts['image'])))
        cx, cy = (i % ts['columns']) * ts['tilewidth'], (i // ts['columns']) * ts['tileheight']
        return img.crop((cx, cy, cx + ts['tilewidth'], cy + ts['tileheight']))
    entry = next((t for t in ts.get('tiles', []) if t.get('id') == i and t.get('image')), None)
    if not entry:
        return None
    return C.tile_image(os.path.normpath(os.path.join(base, entry['image'])))


def render_map(name):
    path = os.path.join(ROOMS, name + '.json')
    m = json.load(open(path))
    w, h = m['width'], m['height']
    out = Image.new('RGBA', (w * TILE, h * TILE), (0, 0, 0, 255))
    for layer in m['layers']:
        if layer['type'] == 'tilelayer' and layer['name'] != 'doors':
            for r in range(h):
                for c in range(w):
                    gid = layer['data'][r * w + c] & C.GID_MASK
                    if gid:
                        t = tile_img(m, path, gid)
                        if t is not None:
                            out.alpha_composite(t, (c * TILE, r * TILE))
        elif layer['type'] == 'objectgroup' and layer['name'] in PROP_LAYERS:
            for o in layer['objects']:
                gid = o.get('gid', 0) & C.GID_MASK
                if not gid or o.get('visible') is False:
                    continue
                t = tile_img(m, path, gid)
                if t is None:
                    continue
                if t.size != (round(o['width']), round(o['height'])):
                    t = t.resize((round(o['width']), round(o['height'])), Image.NEAREST)
                out.alpha_composite(t, (round(o['x']), round(o['y'] - o['height'])))
    return m, out


def overlays(img, m, twin_room, collisions):
    d = ImageDraw.Draw(img, 'RGBA')
    for layer in m['layers']:
        if layer['type'] != 'objectgroup':
            continue
        if layer['name'] in SLOT_LAYERS:
            for o in layer['objects']:
                d.rectangle([o['x'], o['y'] - o['height'], o['x'] + o['width'], o['y']], outline=(255, 255, 0, 110))
        if collisions and layer['name'] == 'Object Layer 1':
            for o in layer['objects']:
                d.rectangle([o['x'], o['y'], o['x'] + o['width'], o['y'] + o['height']], outline=(255, 40, 40, 200))
    for o in twin_room.get('objects', []):
        p = o.get('position')
        if not isinstance(p, dict):
            continue
        x, y = p['x'] * TILE, p['y'] * TILE
        d.rectangle([x, y, x + 31, y + 31], outline=(60, 255, 255, 230))
        d.text((x + 1, y + 1), str(o.get('name') or o.get('id'))[:10], fill=(60, 255, 255, 255))
    for n in twin_room.get('npcs', []):
        p = n.get('position') or {}
        fx, fy = p.get('x', 0) * TILE, p.get('y', 0) * TILE + BODY_DY
        d.ellipse([fx - 16, fy - 16, fx + 16, fy + 16], outline=(255, 120, 255, 230))
        d.ellipse([fx - 2, fy - 2, fx + 2, fy + 2], fill=(255, 120, 255, 255))
        d.text((fx - 14, fy + 4), str(n.get('id'))[-9:], fill=(255, 200, 255, 255))


def rect_dist(px, py, x, y):
    """Distance from a point to the 32x32 object cell whose top-left is (x, y)."""
    dx = max(x - px, 0, px - (x + TILE))
    dy = max(y - py, 0, py - (y + TILE))
    return (dx * dx + dy * dy) ** 0.5


def positions(twin_room, rid):
    """Text lines: every scenario object (px, top-left of its 32x32 cell), every NPC (position and feet point), and every
    object cell within 40 px of an NPC's position point or feet point (what a tap near a stand-in may also hit)."""
    lines = [f'== {rid}']
    objs = []
    for o in twin_room.get('objects', []):
        p = o.get('position')
        if isinstance(p, dict):
            objs.append((o.get('id'), o.get('name'), p['x'] * TILE, p['y'] * TILE))
        else:
            lines.append(f"  slot object (no explicit position): {o.get('id')} / {o.get('name')}")
    for oid, name, x, y in objs:
        lines.append(f'  object {oid} "{name}" cell x {x:.0f}-{x + 31:.0f}, y {y:.0f}-{y + 31:.0f}')
    for n in twin_room.get('npcs', []):
        p = n.get('position') or {}
        px, py = p.get('x', 0) * TILE, p.get('y', 0) * TILE
        lines.append(f"  npc {n.get('id')} position ({px:.0f}, {py:.0f}) feet ({px:.0f}, {py + BODY_DY:.0f})")
        for oid, name, x, y in objs:
            dp, df = rect_dist(px, py, x, y), rect_dist(px, py + BODY_DY, x, y)
            if min(dp, df) <= 40:
                lines.append(f'      near {oid} "{name}": {dp:.0f} px from the position point, {df:.0f} px from the feet point')
    return lines


def main(argv):
    if len(argv) != 2:
        sys.exit(__doc__)
    out_dir = argv[1]
    os.makedirs(out_dir, exist_ok=True)
    sc = C.render(os.path.join(ROOT, 'scenarios', 'test_eh_lodge_art', 'scenario.json.erb'))
    report = []
    for rid, old, new in ROOM_SETS:
        twin = sc['rooms'][rid]
        report += positions(twin, rid)
        panels = []
        for name, coll in ((old, False), (new, True)):
            m, img = render_map(name)
            overlays(img, m, twin, coll)
            panels.append(img.resize((img.width * SCALE, img.height * SCALE), Image.NEAREST))
        gap = 16
        sheet = Image.new('RGBA', (panels[0].width + gap + panels[1].width, max(p.height for p in panels)), (30, 30, 30, 255))
        sheet.alpha_composite(panels[0], (0, 0))
        sheet.alpha_composite(panels[1], (panels[0].width + gap, 0))
        path = os.path.join(out_dir, rid.replace('t_', '') + '_old_new_2x.png')
        sheet.save(path)
        print('wrote', path, sheet.size)
        if rid == 't_lodge_cloakroom':
            # 4x close crops of the new map without overlays: the coat rail (hood-up cloak) and the west-lane floor grate
            _, plain = render_map(new)
            for label, box in (('cloak_rail', (112, 0, 240, 64)), ('west_lane_grate', (0, 56, 128, 128))):
                crop = plain.crop(box)
                crop.resize((crop.width * 4, crop.height * 4), Image.NEAREST).save(os.path.join(out_dir, label + '_4x.png'))
                print('wrote', label + '_4x.png')
    with open(os.path.join(out_dir, 'positions.txt'), 'w') as fh:
        fh.write('\n'.join(report) + '\n')
    print('wrote positions.txt')


if __name__ == '__main__':
    main(sys.argv)
