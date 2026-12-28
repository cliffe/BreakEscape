#!/usr/bin/env python3
"""Check that every door a scenario uses has a walkable lane into the room.

A room map's collision rectangles (the "Object Layer 1" objects named *collision*, which
core/rooms.js turns into static bodies) can sit in front of a doorway and leave the
player a gap narrower than their own body. The player then stands in the doorway and can
go no further (live runs, 3 Dec: room_aes_dock south, room_pnw_ops south).

The check, per door position:
  * the doorway is the one-tile gap the engine cuts in the wall (systems/doors.js: a N/S
    door is centred at x = 48 (left) or w-48 (right), or spaced along the wall when the
    side has an array connection; an E/W door is centred at y = 80, or spaced down the
    wall). The gap is 32 px (TILE) across.
  * the lane is the strip of the room from the doorway inward for LANE_TILES tiles.
  * the lane is walkable if, across the gap, some free stretch is at least as wide as the
    player's collision box in that direction: 18 px for a N/S door (body width) and 10 px
    for an E/W door (body height) (core/player.js: body.setSize(18, 10)). Free means no
    collision rectangle overlaps it anywhere in the lane.

This is deliberately the straight-lane test the DB-G diagnoses used (SC7_R1.md), not a
path search: it can flag a doorway the player could in theory sidestep (see the report's
"false positives" note).

Usage:
  python3 scripts/check_door_lanes.py [--json] scenarios/<m>/scenario.json.erb [...]
  python3 scripts/check_door_lanes.py --maps [--md]       # per-map report, every room map
Exit status is 1 if any used door is blocked, else 0 (--maps always 0).
"""
import glob, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import check_door_alignment as cda  # noqa: E402

ROOT = cda.ROOT
TILE = 32
BODY_W, BODY_H = 18, 10     # core/player.js: player.body.setSize(18, 10)
LANE_TILES = 2              # the doorway tile and the tile inside it (the "mouth"); see the module note
MAPS = os.path.join(ROOT, 'public/break_escape/assets/rooms')
SIDES = ('north', 'south', 'east', 'west')
LETTER = dict(north='N', south='S', east='E', west='W')

_cache = {}
def load_map(fname):
    if fname not in _cache:
        d = json.load(open(os.path.join(MAPS, fname)))
        rects = []
        for l in d['layers']:
            if l['type'] == 'objectgroup' and l['name'] == 'Object Layer 1':
                for o in l['objects']:
                    if 'collision' in (o.get('name') or '').lower() or o.get('type') == 'collision':
                        rects.append((o['x'], o['y'], o['width'], o['height']))
        _cache[fname] = dict(w=d['width'] * TILE, h=d['height'] * TILE, rects=rects)
    return _cache[fname]

def lane(m, side, c):
    """Return (free, need): the widest free stretch across the doorway, and the body size
    that has to fit. c is the door centre along the wall (x for N/S, y for E/W)."""
    w, h, rects = m['w'], m['h'], m['rects']
    depth = LANE_TILES * TILE
    lo, hi = c - TILE / 2, c + TILE / 2
    if side in ('north', 'south'):
        y0, y1 = (0, 2 * TILE + depth) if side == 'north' else (h - TILE - depth, h)
        blk = [(max(x, lo), min(x + rw, hi)) for x, y, rw, rh in rects
               if y < y1 and y + rh > y0 and x < hi and x + rw > lo]
        need = BODY_W
    else:
        x0, x1 = (w - TILE - depth, w) if side == 'east' else (0, TILE + depth)
        blk = [(max(y, lo), min(y + rh, hi)) for x, y, rw, rh in rects
               if x < x1 and x + rw > x0 and y < hi and y + rh > lo]
        need = BODY_H
    free, cur = 0, lo
    for a, b in sorted(blk):
        free = max(free, a - cur); cur = max(cur, b)
    free = max(free, hi - cur)
    return free, need

def positions(m, side):
    """Every door centre the engine can use on this side of a map: [(label, c)]."""
    w, h = m['w'], m['h']
    if side in ('north', 'south'):
        return [('left', 48), ('right', w - 48)]
    return [('top', 80), ('bottom', h - 80)]

def map_report():
    rows = []
    for tname, fname in sorted(cda.TMAP.items()):
        if not os.path.exists(os.path.join(MAPS, fname)): continue
        m = load_map(fname)
        row = dict(type=tname, file=fname, size=f"{m['w'] // TILE}x{m['h'] // TILE}", sides={})
        for s in SIDES:
            row['sides'][s] = {lab: lane(m, s, c)[0] >= lane(m, s, c)[1] for lab, c in positions(m, s)}
        rows.append(row)
    return rows

def side_state(d):
    ok = [lab for lab, v in d.items() if v]
    if len(ok) == len(d): return 'clear'
    if not ok: return 'BLOCKED'
    return 'blocked at ' + '/'.join(sorted(set(d) - set(ok)))

def door_centres(sc, P, D, rid, side):
    """[(connected room, c)] for each door a scenario room uses on a side."""
    rooms = sc['rooms']
    con = rooms[rid].get('connections', {}).get(side)
    if not con: return []
    if cda.open_join(rooms, rid, side): return []  # an open outdoor join has no door
    lst = con if isinstance(con, list) else [con]
    ns = side in ('north', 'south')
    out = []
    for i, other in enumerate(lst):
        if len(lst) > 1:  # systems/doors.js placeNorth/South/East/WestDoorsMultiple
            if ns:
                inset = TILE * 1.5; avail = D[rid]['w'] - inset * 2
                x = inset + avail / (len(lst) - 1) * i
                c = (int(x // TILE) + 0.5) * TILE
            else:
                top = TILE * 2.5; bot = D[rid]['h'] - TILE * 2.5
                c = top + (bot - top) / (len(lst) - 1) * i
        else:
            opp = rooms.get(other, {}).get('connections', {}).get(cda.OPP[side])
            if isinstance(opp, list) and len(opp) > 1 and rid in opp and other in P and rid in P:
                # aligned with the other room's multi door
                oc = [c2 for o2, c2 in door_centres(sc, P, D, other, cda.OPP[side]) if o2 == rid][0]
                c = oc + (P[other][0] - P[rid][0] if ns else P[other][1] - P[rid][1])
            elif ns:
                if rid not in P: continue
                d = cda.door(rid, side, P, D, rooms)
                c = d[0] - P[rid][0]
            else:
                c = 80
        out.append((other, c))
    return out

def check_scenario(path):
    sc = cda.load_scenario(path)
    P, D, _ = cda.layout(sc)
    res = dict(file=path, blocked=[], ok=[])
    for rid, r in sc['rooms'].items():
        fname = cda.TMAP.get(r['type'])
        if not fname or not os.path.exists(os.path.join(MAPS, fname)): continue
        m = load_map(fname)
        for side in SIDES:
            for other, c in door_centres(sc, P, D, rid, side):
                free, need = lane(m, side, c)
                ent = dict(room=rid, type=r['type'], side=side, to=other, centre=c, free=free, need=need)
                (res['ok'] if free >= need else res['blocked']).append(ent)
    return res

def md_report():
    rows = map_report()
    L = ['# Door lane report: which sides of each room map are blocked', '',
         'Generated by `python3 scripts/check_door_lanes.py --maps --md`. A side is `clear` when every door '
         'position the engine can use on it has a free lane, `BLOCKED` when none has, and `blocked at left/right/top/bottom` '
         'when only some do (N/S doors sit left or right by grid parity; E/W doors sit top, or top and bottom when a side has '
         'several doors). Read the legend in `scripts/check_door_lanes.py` for the rule: a straight lane of at least the '
         f'player body ({BODY_W} px wide for N/S doors, {BODY_H} px for E/W) over {LANE_TILES} tiles from the doorway.', '',
         '## Maps with any blocked side', '', '| type | size | N | S | E | W |', '|---|---|---|---|---|---|']
    bad = [r for r in rows if any(side_state(v) != 'clear' for v in r['sides'].values())]
    for r in bad:
        L.append(f"| {r['type']} | {r['size']} | " + ' | '.join(side_state(r['sides'][s]) for s in SIDES) + ' |')
    L += ['', f'{len(bad)} of {len(rows)} room types have at least one blocked side.', '', '## Clear on all four sides', '']
    L.append(', '.join(r['type'] for r in rows if r not in bad))
    return '\n'.join(L) + '\n'

if __name__ == '__main__':
    args = sys.argv[1:]
    as_json = '--json' in args
    if '--maps' in args:
        if '--md' in args: print(md_report(), end='')
        else:
            for r in map_report():
                print(f"{r['type']:28} {r['size']:6} " + '  '.join(f"{LETTER[s]}:{side_state(r['sides'][s])}" for s in SIDES))
        sys.exit(0)
    paths = [a for a in args if not a.startswith('--')]
    if not paths: print(__doc__); sys.exit(2)
    nbad = 0
    for p in paths:
        try: res = check_scenario(p)
        except Exception as e:
            print(json.dumps(dict(file=p, error=str(e))) if as_json else f'{p}\n  ERROR: {e}'); continue
        nbad += len(res['blocked'])
        if as_json: print(json.dumps(res)); continue
        print(f"{p}  ({len(res['ok'])} doors clear, {len(res['blocked'])} blocked)")
        for b in res['blocked']:
            print(f"  BLOCKED {b['room']} ({b['type']}) {b['side']} door to {b['to']} at {b['centre']:g}: "
                  f"free {b['free']:g} px < {b['need']} px")
    sys.exit(1 if nbad else 0)
