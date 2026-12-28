#!/usr/bin/env python3
"""Build the ship test gallery and the paste-in blocks from the eh03 art-hold gallery.

Writes scenarios/test_art_ship/ (14 ship rooms joined, as scripts/room_gen/eh03i.py on
be0/art-holding joins them) and PASTE_IN.md for whoever puts the rooms into a mission.

The source gallery is scenarios/test_art_hold_eh03i/ (final eh03j lighting). It lives on
the art-holding branch, so it is read from that ref with `git show` unless --gallery
points at a copy. Only test_art_hold_eh03* galleries are accepted.

  python3 scripts/room_gen/eh03_ship.py [--ref be0/art-holding] [--gallery FILE] [--paste DIR]
"""
import argparse, json, math, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import check_door_alignment as doors  # noqa: E402  (the engine's layout, already ported)

TILE = doors.TILE
ASSETS = os.path.join(ROOT, 'public/break_escape/assets/rooms')
SOURCE = 'scenarios/test_art_hold_eh03i/scenario.json.erb'
MISSION = 'scenarios/test_art_hold_eh03a/mission.json'
TITLE = 'Art test: the eh03 ship rooms'


def git(*args):
    return subprocess.run(['git', '-C', ROOT, *args], capture_output=True, text=True, check=True).stdout


def strip_old_lighting(node):
    """Drop the _lightsBeforeEh03j / _glowBeforeEh03j records, at any depth."""
    if isinstance(node, dict):
        return {k: strip_old_lighting(v) for k, v in node.items() if not k.endswith('BeforeEh03j')}
    if isinstance(node, list):
        return [strip_old_lighting(v) for v in node]
    return node


def load_gallery(args):
    if args.gallery:
        if not re.search(r'test_art_hold_eh03\w*/scenario\.json\.erb$', os.path.abspath(args.gallery)):
            sys.exit('--gallery must be a test_art_hold_eh03* gallery')
        text = open(args.gallery).read()
    else:
        text = git('show', f'{args.ref}:{SOURCE}')
    return strip_old_lighting(json.loads(text))


# --- layout ---------------------------------------------------------------------------------

def layout(sc):
    """Room positions in world pixels. check_door_alignment leaves one-to-many connections
    out, so the south-facing row (the cabins) is placed here as core/rooms.js
    positionSouthMultiple places it."""
    rooms = sc['rooms']
    D = {r: doors.dims(v['type']) for r, v in rooms.items()}
    P = {sc['startRoom']: (0, 0)}
    queue = [sc['startRoom']]
    while queue:
        cur = queue.pop(0)
        for d in ('north', 'south', 'east', 'west'):
            con = rooms[cur].get('connections', {}).get(d)
            if not con:
                continue
            group = con if isinstance(con, list) else [con]
            todo = [r for r in group if r not in P]
            if not todo:
                continue
            if len(group) == 1:
                P[todo[0]] = doors.pos_single(d, cur, todo[0], P[cur], D)
            elif d == 'south' and todo == group:
                P.update(south_row(P[cur], D[cur], group, D))
            else:
                sys.exit(f'unsupported connection: {cur}.{d}={group}')
            queue.extend(todo)
    return P, D


def south_row(pos, parent, group, D):
    def snap_x(x):
        return (x // doors.GUW) * doors.GUW

    total = sum(D[r]['sw'] for r in group)
    start = snap_x(pos[0] + (parent['sw'] - total) // 2)
    first, last = D[group[0]]['sw'], D[group[-1]]['sw']
    if min(start + first, pos[0] + parent['sw']) - max(start, pos[0]) < doors.GUW:
        start = snap_x(pos[0] - first + doors.GUW)
    if min(start + total, pos[0] + parent['sw']) - max(start + total - last, pos[0]) < doors.GUW:
        start = snap_x(pos[0] + parent['sw'] - total - last + doors.GUW)
    y = ((pos[1] + parent['stack']) // doors.GUH) * doors.GUH
    out, x = {}, start
    for r in group:
        out[r] = (x, y)
        x += D[r]['sw']
    return out


def row_door_x(parent_pos, parent, index, count):
    """World x of door `index` in a parent's row of south doors (systems/doors.js)."""
    offset = TILE * 1.5 + (parent['sw'] - TILE * 3) / (count - 1) * index
    return parent_pos[0] + (math.floor(offset / TILE) + 0.5) * TILE


def room_doors(sc, rid, P, D):
    """[(side, neighbour, column, top row)] in room-local tiles. North and south doors are
    two tiles tall from that row, side doors one tile. An open outdoor join has no door."""
    rooms = sc['rooms']
    found = []
    for side, con in rooms[rid].get('connections', {}).items():
        group = con if isinstance(con, list) else [con]
        for i, other in enumerate(group):
            if doors.open_join(rooms, rid, side):
                found.append((side, other, None, None))
                continue
            x, y = doors.door(rid, side, P, D, rooms)
            back = rooms[other]['connections'].get(doors.OPP[side])
            if len(group) > 1:
                x = row_door_x(P[rid], D[rid], i, len(group))
            elif isinstance(back, list) and len(back) > 1:
                x = row_door_x(P[other], D[other], back.index(rid), len(back))
            col = int((x - P[rid][0]) // TILE)
            row = {'north': 0, 'south': D[rid]['ht'] - 2}.get(side, int((y - P[rid][1]) // TILE))
            found.append((side, other, col, row))
    return found


def check_layout(sc, P, D):
    """Every door pair meets, and no two rooms overlap beyond the shared cap rows."""
    bad = []
    for rid, room in sc['rooms'].items():
        for side, other, col, _ in room_doors(sc, rid, P, D):
            if col is None or side not in ('north', 'south'):
                continue
            back = [t for t in room_doors(sc, other, P, D) if t[1] == rid]
            if not back or P[rid][0] + col * TILE != P[other][0] + back[0][2] * TILE:
                bad.append(f'{rid}.{side} door does not meet {other}')
    ids = list(sc['rooms'])
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            wide = min(P[a][0] + D[a]['sw'], P[b][0] + D[b]['sw']) - max(P[a][0], P[b][0])
            high = min(P[a][1] + D[a]['stack'], P[b][1] + D[b]['stack']) - max(P[a][1], P[b][1])
            if wide > 0 and high > 0:
                bad.append(f'{a} overlaps {b}')
    return bad


# --- what is in each map --------------------------------------------------------------------

def load_map(rtype):
    path = os.path.join(ASSETS, doors.TMAP[rtype])
    with open(path) as fh:
        return json.load(fh)


def layers(m):
    return {layer['name']: layer for layer in m['layers']}


def props(m):
    """[(name, x, y, w, h)] in map pixels, y = top edge (Tiled stores the bottom)."""
    names = {}
    for ts in m['tilesets']:
        if 'image' in ts:
            names[ts['firstgid']] = ts['image']
        for tile in ts.get('tiles', []):
            if 'image' in tile:
                names[ts['firstgid'] + tile['id']] = tile['image']
    out = []
    for o in layers(m)['items']['objects']:
        image = names.get(o['gid'] & 0x1FFFFFFF, f"gid{o['gid']}")
        name = os.path.splitext(os.path.basename(image))[0]
        out.append((name, o['x'], o['y'] - o['height'], o['width'], o['height']))
    return sorted(out, key=lambda p: (p[2], p[1]))


def covered(rects, col, row):
    """Share of tile (col, row) under the rectangles (overlaps between them count twice)."""
    area = 0
    for x, y, w, h in rects:
        area += max(0, min(x + w, (col + 1) * TILE) - max(x, col * TILE)) * \
                max(0, min(y + h, (row + 1) * TILE) - max(y, row * TILE))
    return area / (TILE * TILE)


def free_tiles(m, door_list):
    """Floor tiles inside the walls with under a quarter blocked by collision, under half
    hidden by a prop, and not the tile just inside a door."""
    solid = [(o['x'], o['y'], o['width'], o['height'])
             for o in layers(m)['Object Layer 1']['objects'] if o['name'] == 'collision']
    drawn = [p[1:] for p in props(m)]
    inside = set()
    for side, _, col, row in door_list:
        if col is None:
            continue
        inside.add({'north': (col, 2), 'south': (col, m['height'] - 3),
                    'east': (m['width'] - 2, row), 'west': (1, row)}[side])
    return [(c, r) for r in range(2, m['height'] - 1) for c in range(1, m['width'] - 1)
            if (c, r) not in inside and covered(solid, c, r) < 0.25 and covered(drawn, c, r) < 0.5]


def runs(tiles):
    """'row 3: x 1-4, 7' lines."""
    rows = {}
    for c, r in tiles:
        rows.setdefault(r, []).append(c)
    lines = []
    for r in sorted(rows):
        spans = []
        for c in rows[r]:
            if spans and c == spans[-1][1] + 1:
                spans[-1][1] = c
            else:
                spans.append([c, c])
        lines.append(f"row {r}: x " + ', '.join(str(a) if a == b else f'{a}-{b}' for a, b in spans))
    return lines


# --- outputs --------------------------------------------------------------------------------

def write_gallery(sc, args):
    out = os.path.join(ROOT, 'scenarios/test_art_ship')
    os.makedirs(out, exist_ok=True)
    sc = dict(sc, scenario_id='test_art_ship', scenario_name=TITLE,
              scenario_brief='Walk the fourteen ship rooms. Built by scripts/room_gen/eh03_ship.py.')
    with open(os.path.join(out, 'scenario.json.erb'), 'w') as fh:
        json.dump(sc, fh, indent=1)
        fh.write('\n')
    mission = json.loads(git('show', f'{args.ref}:{MISSION}'))
    for key in ('display_name', 'name', 'title'):
        if key in mission:
            mission[key] = TITLE
    mission['description'] = 'Art gallery for the eh03 ship rooms, joined as in the mission layout.'
    if 'test_objective' in mission:
        mission['test_objective'] = 'Walk all fourteen rooms and check art, doors and lighting.'
    with open(os.path.join(out, 'mission.json'), 'w') as fh:
        json.dump(mission, fh, indent=2)
        fh.write('\n')


def block(name, value):
    return [f'### {name}', '', '```json', json.dumps(value, indent=1), '```', '']


def paste_in(sc, P, D):
    md = ['# Ship rooms (eh03): paste-in blocks', '',
          'Generated by `scripts/room_gen/eh03_ship.py` (branch art1/eh03-ship-rooms). Do not hand-edit.', '',
          'Tiles are 32px and room-local: x from 0 at the left, y from 0 at the top of the sheet',
          '(rows 0 and 1 are the back wall, the last row and the outer columns are wall or rail).',
          'Props are baked into each room map, so the gallery rooms have `"objects": []`. The',
          '"Already in the map" lists are for placing around: do not paste them as objects.',
          '"Free tiles" come from the map\'s collision boxes and prop rectangles; they have not',
          'been walked in the game.', '',
          'Scenario-level settings the rooms were lit and drawn with:', '']
    top = {k: sc[k] for k in ('doorStyle', 'wallTop', 'colorGrade', 'lighting') if k in sc}
    md += ['```json', json.dumps(top, indent=1), '```', '']
    for rid, room in sc['rooms'].items():
        m = load_map(room['type'])
        door_list = room_doors(sc, rid, P, D)
        md += [f"## {rid}: `{room['type']}`, {m['width']} x {m['height']} tiles", '', 'Doors:']
        for side, other, col, row in door_list:
            if col is None:
                md.append(f'- {side} to {other}: open deck join, no door')
            elif side in ('north', 'south'):
                md.append(f'- {side} to {other}: column {col}, rows {row}-{row + 1}')
            else:
                md.append(f"- {side} to {other}: column {col}, row {row}")
        free = free_tiles(m, door_list)
        md += ['', f'Free tiles for people and mission items ({len(free)}):', '']
        md += [f'- {line}' for line in runs(free)]
        md += ['', 'Already in the map (name, x, y of the top left corner in tiles, width x height in pixels):', '']
        md += [f'- {n}: {x / TILE:.1f}, {y / TILE:.1f}, {w:g} x {h:g}' for n, x, y, w, h in props(m)]
        md += ['']
        md += block(f'{rid} block', {rid: room})
    return '\n'.join(md) + '\n'


def main():
    common = git('rev-parse', '--path-format=absolute', '--git-common-dir').strip()
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--ref', default='be0/art-holding')
    ap.add_argument('--gallery')
    ap.add_argument('--paste', default=os.path.join(os.path.dirname(common), 'tmp/handover/art1/ship_rooms'))
    args = ap.parse_args()

    sc = load_gallery(args)
    P, D = layout(sc)
    bad = check_layout(sc, P, D)
    if bad:
        sys.exit('layout problems:\n  ' + '\n  '.join(bad))
    write_gallery(sc, args)
    os.makedirs(args.paste, exist_ok=True)
    path = os.path.join(args.paste, 'PASTE_IN.md')
    with open(path, 'w') as fh:
        fh.write(paste_in(sc, P, D))
    print(f'{len(sc["rooms"])} rooms; scenarios/test_art_ship/ and {path} written')


if __name__ == '__main__':
    main()
