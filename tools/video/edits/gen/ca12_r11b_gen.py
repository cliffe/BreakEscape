"""ca12 r11b: door_ask retaken from t24e_studio_door_narrow (tools/video/takes/ca12/t24e_studio_door_narrow.mjs), the t24d action recorded at the 2x pixel scale.
Camila's three-line world bubble is about 300 px wide at 2x (450 px at 3x), so it fits whole in the 360 px 9:16 window and in the 1:1 window.
In t24e the picture spans x 704..1919, y 384..1023 once the camera settles (about 3.9 s), so in = 4.1 s (after Camila's fade-in and the camera scroll; her bubble ends at 7.68 s, out 7.508).
The 9:16 window (360x640) must be exactly the picture's 640 rows: cy 704.
Only door_ask's take, in/out and the 9:16 / 1:1 framing change; the duration stays 3.408. Reads ca12_trailer_r11_narrow.json, writes ca12_trailer_r11b_narrow.json."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
t = open(os.path.join(D, 'ca12_trailer_r11_narrow.json')).read(); e = json.loads(t)
def fr(cx, cy, z): return {'cx': round(cx / 1920, 6), 'cy': round(cy / 1080, 6), 'zoom': z}
n = 0
for s in e['shots']:
    if s['id'] == 'door_ask':
        assert abs(s['duration'] - 3.408) < 1e-9
        s['source'].update({'file': 't24e_studio_door_narrow.trimmed.mkv', 'in': 4.1, 'out': 7.508})
        s['framing']['9:16'] = fr(1255, 704, 1.6875)
        s['framing']['1:1'] = fr(1262, 690, 2)
        s['spoiler']['note'] = 't24e (2x pixel scale): Camila solid with her whole bubble, camera settled, no black band | CA: spoilers not an issue (owner)'
        n += 1
assert n == 1
out = json.dumps(e, indent=4 if '\n    "' in t else 2) + '\n'
out = out.replace('ca12_trailer_r11_narrow', 'ca12_trailer_r11b_narrow')
open(os.path.join(D, 'ca12_trailer_r11b_narrow.json'), 'w').write(out)
