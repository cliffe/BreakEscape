"""ca12 r10h (narrow only): door_sign 9:16 and 1:1 reframed. In t24c the picture starts ~300 px down the
1080 px frame, so 9:16 at 1.125 (window 960 tall) and 1:1 at zoom 1 (1080 tall) always showed a black band.
9:16 -> 1.6875 (window 360x640, centre x 1550 so Delphine stays in), 1:1 -> zoom 2 (540x540, centre x 1440); y 720.
16:9 stays ca12_trailer_r10g.json. Reads ca12_trailer_r10g_narrow.json, writes ca12_trailer_r10h_narrow.json."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
t = open(os.path.join(D, 'ca12_trailer_r10g_narrow.json')).read(); e = json.loads(t); n = 0
for s in e['shots']:
    if s['id'] == 'door_sign':
        s['framing']['9:16'] = {'cx': 0.807292, 'cy': 0.666667, 'zoom': 1.6875}
        s['framing']['1:1'] = {'cx': 0.75, 'cy': 0.666667, 'zoom': 2}
        n += 1
assert n == 1
out = json.dumps(e, indent=4 if '\n    "' in t else 2) + '\n'
assert out.count('ca12_trailer_r10g_narrow') == 1
out = out.replace('ca12_trailer_r10g_narrow', 'ca12_trailer_r10h_narrow')
open(os.path.join(D, 'ca12_trailer_r10h_narrow.json'), 'w').write(out)
