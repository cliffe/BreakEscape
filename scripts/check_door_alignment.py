#!/usr/bin/env python3
"""Check that the two door gaps of every room connection coincide.

Ports the engine's room BFS (core/rooms.js calculateRoomPositions +
position*Single) and door placement (systems/doors.js).

Usage:
  python3 scripts/check_door_alignment.py scenarios/<m>/scenario.json.erb [...]
  python3 scripts/check_door_alignment.py [--json] <scenario.json | scenario.json.erb>

A .json.erb file is rendered here through the one shared binding
(lib/break_escape/scenario_binding.rb, no VM context). Exit status is 1 if any
door pair is misaligned, else 0.
Only single (string) connections are modelled exactly; array connections
(one direction leading to several rooms) are reported as UNMODELLED and do
not affect the exit status. --json prints one machine-readable object per
file (used by validate_scenario.rb).
"""
import json, re, sys, os, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TILE = 32; GUW = 160; GUH = 128; VTOP = 2

# type -> tilemap file, parsed from game.js and art-sets.js
gamejs = open(os.path.join(ROOT, 'public/break_escape/js/core/game.js')).read()
# held art sets register their maps in systems/art-sets.js, the same way (its comments are ignored)
artsets = os.path.join(ROOT, 'public/break_escape/js/systems/art-sets.js')
if os.path.exists(artsets):
    gamejs += '\n' + re.sub(r'(?m)(^|[ \t])//.*$', r'\1', re.sub(r'(?ms)^[ \t]*/\*.*?\*/', '', open(artsets).read()))
TMAP = dict(re.findall(r"tilemapTiledJSON\('([^']+)',\s*'rooms/([^']+)'\)", gamejs))

def dims(rtype):
    d = json.load(open(os.path.join(ROOT, 'public/break_escape/assets/rooms', TMAP[rtype])))
    w, h = d['width'], d['height']
    # sw is the width a room takes up when placed: a sheet 11, 16 or 21 tiles wide (w % 5 == 1) shares its last
    # wall column with its east neighbour, so it steps by one tile less (R4 plan, section 4; core/rooms.js
    # stackingWidthPx). Door positions below use w (full sheet) except N/S right-hand doors, which use sw.
    sw = (w - 1 if w % 5 == 1 else w) * TILE
    return dict(w=w*TILE, sw=sw, h=h*TILE, stack=(h-VTOP)*TILE, wt=w, ht=h)

def grid(x, y): return (x // GUW, y // GUH)
def par(x, y):
    gx, gy = grid(x, y); return ((gx + gy) % 2 + 2) % 2
def align(x, y): return ((x // GUW) * GUW, (y // GUH) * GUH)

def pos_single(d, cur, con, cp, D):
    c, n = D[cur], D[con]
    if d == 'south':
        y = cp[1] + c['stack']
        x = cp[0]
        if c['sw'] != n['sw'] and par(cp[0], cp[1]) == 1:
            x = cp[0] + c['sw'] - n['sw']
    elif d == 'north':
        y = cp[1] - n['stack']
        x = cp[0]
        if c['sw'] != n['sw'] and par(cp[0], cp[1]) == 1:
            x = cp[0] + c['sw'] - n['sw']
    elif d == 'east':
        x, y = cp[0] + c['sw'], cp[1]
    else:
        x, y = cp[0] - n['sw'], cp[1]
    return align(x, y)

def pinned_x(rooms, rid, d, P):
    """World x of a N/S door pinned by `tile` on a doors[] entry of either room (doors.js pinnedDoorX), or None."""
    to = ((rooms.get(rid) or {}).get('connections') or {}).get(d)
    if d not in ('north', 'south') or not isinstance(to, str): return None
    for a, b, side in ((rid, to, d), (to, rid, OPP[d])):
        for e in (rooms.get(a) or {}).get('doors') or []:
            if isinstance(e, dict) and e.get('connectedRoom') == b and e.get('direction') == side:
                if type(e.get('tile')) is int and a in P: return P[a][0] + e['tile'] * TILE + TILE // 2
    return None

def door(rid, d, P, D, rooms=None):
    p, m = P[rid], D[rid]
    px = pinned_x(rooms or {}, rid, d, P)
    if px is not None:
        return (px, p[1] + (TILE if d == 'north' else m['h'] - TILE))
    if d == 'north':
        right = par(p[0], p[1]) == 1
        return (p[0] + m['sw'] - 48 if right else p[0] + 48, p[1] + TILE)
    if d == 'south':
        right = par(p[0], p[1] + m['stack']) == 1
        return (p[0] + m['sw'] - 48 if right else p[0] + 48, p[1] + m['h'] - TILE)
    if d == 'east':
        return (p[0] + m['w'] - 16, p[1] + 80)
    return (p[0] + 16, p[1] + 80)

OPP = dict(north='south', south='north', east='west', west='east')

# Plan step 5: one binding for every renderer. Renders through the server's
# BreakEscape::ScenarioBinding (it loses the old trim_mode: '-'; no template uses -%>).
SCENARIO_BINDING_RB = os.path.join(ROOT, 'lib', 'break_escape', 'scenario_binding.rb')
RENDER_RB = r"print BreakEscape::ScenarioBinding.render(File.read(ARGV[0]), {})"

def open_join(rooms, a, d):
    """The neighbour id when side `d` of room `a` is an outdoor open join (mirrors systems/outdoor-rooms.js
    openJoinPair): both rooms open the facing side, hold each other as the single connection there, and neither
    is locked. A join has no door, so the door checks skip it."""
    ra = rooms.get(a) or {}
    open_a = (ra.get('outdoor') or {}).get('openSides') or []
    to = (ra.get('connections') or {}).get(d)
    if ra.get('locked') or d not in open_a or not isinstance(to, str) or not to: return None
    rb = rooms.get(to) or {}
    open_b = (rb.get('outdoor') or {}).get('openSides') or []
    if rb.get('locked') or OPP[d] not in open_b: return None
    return to if (rb.get('connections') or {}).get(OPP[d]) == a else None

def load_scenario(path):
    if not path.endswith('.erb'):
        return json.load(open(path))
    # Under `bundle exec` RUBYOPT=-rbundler/setup would run after SCENARIO_BINDING_RB has already activated
    # the default json, and bundler then refuses ("already activated json"). The render needs no gems.
    env = {k: v for k, v in os.environ.items()
           if k not in ('RUBYOPT', 'RUBYLIB') and not k.startswith(('BUNDLE_', 'BUNDLER_'))}
    r = subprocess.run(['ruby', '-r', SCENARIO_BINDING_RB, '-e', RENDER_RB, path], capture_output=True, text=True, env=env)
    if r.returncode != 0:
        raise RuntimeError('ERB render failed: ' + r.stderr.strip()[:500])
    return json.loads(r.stdout)

def layout(sc):
    """Room positions P, dimensions D and the UNMODELLED array connections for a scenario."""
    rooms = sc['rooms']
    D = {r: dims(v['type']) for r, v in rooms.items()}
    P = {sc['startRoom']: (0, 0)}; q = [sc['startRoom']]; unmod = []
    while q:
        cur = q.pop(0)
        for d in ('north', 'south', 'east', 'west'):
            con = rooms[cur].get('connections', {}).get(d)
            if not con: continue
            lst = con if isinstance(con, list) else [con]
            un = [r for r in lst if r not in P]
            if not un: continue
            if len(un) > 1:
                unmod.append(f'{cur}.{d}={un}'); continue
            P[un[0]] = pos_single(d, cur, un[0], P[cur], D); q.append(un[0])
    return P, D, unmod

def run(path, as_json=False):
    sc = load_scenario(path)
    result = dict(file=path, bad=[], ok=[], unmodelled=[])
    rooms = sc['rooms']
    P, D, unmod = layout(sc)
    bad = 0
    for a, v in rooms.items():
        for d, con in v.get('connections', {}).items():
            if isinstance(con, list): continue
            b = con
            if open_join(rooms, a, d): continue  # an open outdoor join has no door
            if a not in P or b not in P: continue
            back = rooms[b].get('connections', {}).get(OPP[d])
            if back != a:
                if not as_json: print(f'  ?? {a} {d}->{b}: reverse is {back!r}')
                continue
            if a > b: continue  # each pair once
            da, db = door(a, d, P, D, rooms), door(b, OPP[d], P, D, rooms)
            axis = 0 if d in ('north', 'south') else 1
            ok = da[axis] == db[axis]
            if ok and axis == 1:
                # E/W: the two doors must also meet along x. Rooms that abut put their doors one tile apart
                # (east door at x+w-16, west door at x'+16); when the west room is stacked (11/16/21 wide)
                # the rooms share a wall column and the two doors are one door at the same x.
                west, east = (a, b) if d == 'east' else (b, a)
                want = 0 if D[west]['w'] != D[west]['sw'] else TILE
                ok = abs(da[0] - db[0]) == want
            # A pinned door can miss the wall: it needs a wall tile on each side of it, in both rooms.
            off = ''
            if axis == 0 and pinned_x(rooms, a, d, P) is not None:
                left = max(P[a][0], P[b][0]) + TILE
                right = min(P[a][0] + D[a]['w'], P[b][0] + D[b]['w']) - TILE
                if not left < da[0] < right:
                    ok = False
                    off = ' (the pinned `tile` is not inside the wall both rooms share)'
            if not ok: bad += 1
            line = (f"{a}({D[a]['wt']}x{D[a]['ht']}) {d}->{b}({D[b]['wt']}x{D[b]['ht']}): "
                    f"door {da} vs {db}{off}")
            result['ok' if ok else 'bad'].append(dict(a=a, b=b, dir=d, detail=line))
            if not as_json:
                print(f"  {'OK ' if ok else 'BAD'} {line}")
    result['unmodelled'] = unmod
    if not as_json:
        for u in unmod: print('  UNMODELLED multi:', u)
    return result

if __name__ == '__main__':
    args = sys.argv[1:]
    as_json = '--json' in args
    paths = [a for a in args if a != '--json']
    if not paths:
        print(__doc__); sys.exit(2)
    tot = 0
    for p in paths:
        if not as_json: print(p)
        try:
            res = run(p, as_json)
        except Exception as e:
            print(json.dumps(dict(file=p, error=str(e))) if as_json else f'  ERROR: {e}')
            tot += 1; continue
        tot += len(res['bad'])
        if as_json: print(json.dumps(res))
    sys.exit(1 if tot else 0)
