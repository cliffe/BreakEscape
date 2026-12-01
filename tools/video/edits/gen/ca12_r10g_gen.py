"""ca12 trailer r10g: the visitor-escort beat from t24c (no pop-out). In t24b the scenario's npc_arrived mapping hid Camila at the studio door
and the cut-away to reception showed an empty desk. t24c (tools/video/takes/ca12/t24c_studio_door.mjs) keeps her visible and walks her through
the gate to the lobby desk, where she stands. door_ask and door_reply stay on t24b (the same game state; in t24c the chat opens at 2.8 s, too early for the 3.4 s ask shot). door_walk and door_sign come from t24c. Shot durations and the beat grid are unchanged
(door_walk 1.363 + door_sign 3.408; that cut sits on a beat). Reads the r10f edits and writes ca12_trailer_r10g.json / _narrow.json."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OLD, NEW = 't24b_studio_door.trimmed.mkv', 't24c_studio_door.trimmed.mkv'
# source windows in the t24c clock (chat-closed 12.453 s; Camila reaches the desk about 16.7 s)
SRC = {'door_walk': (12.441, 13.804), 'door_sign': (14.9, 18.308)}
def fr(cx, cy, z): return {'cx': round(cx, 6), 'cy': round(cy, 6), 'zoom': z}
FR = {'door_walk': {'9:16': fr(.5, .5556, 1.125)},
      'door_sign': {'16:9': fr(.66, .62, 2), '9:16': fr(.75, .5556, 1.125), '1:1': fr(.7, .5, 1)}}
for name in ('ca12_trailer_r10f.json', 'ca12_trailer_r10f_narrow.json'):
    t = open(os.path.join(D, name)).read(); e = json.loads(t); n = 0
    for s in e['shots']:
        if s['id'] in SRC:
            assert s['source']['file'] == OLD, s['id']
            s['source'].update({'file': NEW, 'in': SRC[s['id']][0], 'out': SRC[s['id']][1]})
            assert abs((SRC[s['id']][1] - SRC[s['id']][0]) - s['duration']) < 0.002, s['id']
            for asp, f in FR.get(s['id'], {}).items(): s['framing'][asp] = f
            if s['id'] in ('door_walk', 'door_sign'):
                s['spoiler']['note'] = 't24c: Camila walks through the gate to the reception desk and stands there; no despawn (hide skipped by the take) | CA: spoilers not an issue (owner)'
            n += 1
    assert n == 2, name
    out = json.dumps(e, indent=4 if '\n    "' in t else 2) + '\n'
    for a, b in (('r10f_narrow', 'r10g_narrow'), ('round 10f', 'round 10g')):
        if a in out: assert out.count(a) == 1, a; out = out.replace(a, b)
    if 'ca12_trailer_r10f"' in out: out = out.replace('ca12_trailer_r10f"', 'ca12_trailer_r10g"')
    out = out.replace('r10f_narrow.json)', 'r10g_narrow.json)')
    open(os.path.join(D, name.replace('r10f', 'r10g')), 'w').write(out)
