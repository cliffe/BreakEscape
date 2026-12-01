"""ca12 r11: door_ask, door_walk and door_sign retaken from t24d (tools/video/takes/ca12/t24d_studio_door.mjs).
Owner note at 0:47: the visitor (Camila) must not visibly appear or spawn, and the player must not walk into a wall in the end walking shots.
t24d keeps Camila solid with her bubble up from 1 s, the learner stops short of the gate, and Camila walks through the gate to the desk.
In t24d the picture starts at about x 552 / y 297 (settled camera, 16:9 source 1920x1080) and later pans to x 141, so every crop sits inside it.
Shot durations are unchanged (3.408 / 1.363 / 3.408), so music and VO do not move. The door_ask pushin (1 -> 1 zoom, focus pan) is dropped: it only panned the old crop.
Reads ca12_trailer_r10g.json (16:9) and ca12_trailer_r10h_narrow.json (9:16, 1:1); writes ca12_trailer_r11.json / ca12_trailer_r11_narrow.json."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NEW = 't24d_studio_door.trimmed.mkv'
SRC = {'door_ask': (3.0, 6.408), 'door_walk': (20.6, 21.963), 'door_sign': (26.8, 30.208)}
def fr(cx, cy, z): return {'cx': round(cx, 6), 'cy': round(cy, 6), 'zoom': z}
# centres in source px / 1920, 1080
FR = {
  'door_ask':  {'16:9': fr(1180/1920, 600/1080, 2), '9:16': fr(1300/1920, 620/1080, 1.6875), '1:1': fr(1360/1920, 600/1080, 2)},
  'door_walk': {'16:9': fr(1080/1920, 570/1080, 2), '9:16': fr(1030/1920, 620/1080, 1.6875), '1:1': fr(1030/1920, 570/1080, 2)},
  'door_sign': {'16:9': fr(1360/1920, 700/1080, 2), '9:16': fr(1510/1920, 760/1080, 1.6875), '1:1': fr(1530/1920, 810/1080, 2)},
}
NOTE = 't24d: Camila solid with her bubble from the first frame (no pop-in), the learner stops short of the gate, Camila walks through the gate to the reception desk and stands there | CA: spoilers not an issue (owner)'
for name, ids in (('ca12_trailer_r10g.json', ('ca12_trailer_r10g', 'ca12_trailer_r11', ('16:9',))),
                  ('ca12_trailer_r10h_narrow.json', ('ca12_trailer_r10h_narrow', 'ca12_trailer_r11_narrow', ('9:16', '1:1')))):
    t = open(os.path.join(D, name)).read(); e = json.loads(t); n = 0
    for s in e['shots']:
        if s['id'] in SRC:
            a, b = SRC[s['id']]
            assert abs((b - a) - s['duration']) < 0.002, s['id']
            s['source'].update({'file': NEW, 'in': a, 'out': b})
            for asp in ids[2]: s['framing'][asp] = FR[s['id']][asp]
            s.pop('pushin', None)
            s['spoiler']['note'] = NOTE
            n += 1
    assert n == 3, name
    out = json.dumps(e, indent=4 if '\n    "' in t else 2) + '\n'
    out = out.replace('ca12_trailer_r10g_narrow', 'ca12_trailer_r11_narrow').replace(ids[0], ids[1]).replace('round 10g', 'round 11')
    assert 'ca12_trailer_r10' not in out
    open(os.path.join(D, ids[1] + '.json'), 'w').write(out)
