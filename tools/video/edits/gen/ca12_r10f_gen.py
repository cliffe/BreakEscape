"""ca12 trailer r10f: patches the r10e generator source (r10e stays intact) and writes ca12_trailer_r10f.json and ca12_trailer_r10f_narrow.json.
r10f fixes the watch -> tailgate cut. v1 watch ends with the courier at the door beside Jun and the game camera already panned toward the left room;
the r10e tailgate (v2 in 18.40) opened on the courier back at the brochure rack. v2 frames 20.65-20.8 match v1 21.75 best (courier beside the
badge-door sign, same camera pan, Jun and Yusuf at the door; before 20.5 the camera and courier are still earlier in their walk). Tailgate in is
now 20.70 (out 26.834, duration 6.134 unchanged). Yusuf's voice sits at v2 22.00 s (v1 - 4.50 s, audio cross-correlation), so the burned line moves
by -2.30 s with the in-point: start 3.6 -> 1.3, end 5.87 -> 3.57. The v2 dialogue boxes slide in from 21.75 s, inside the v2 clean plate's patched
window (21.75-26.0), so the narrow edit stays clean for every box frame."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ca12_r10e_gen.py')).read()
def rep(a, b):
    global src
    assert src.count(a) == 1, a
    src = src.replace(a, b)
rep("else T23V2),18.40,", "else T23V2),20.70,")
rep("'\"id\":\"ca12_trailer_r10e\"+'", "'\"id\":\"ca12_trailer_r10f\"+'")
rep("'round 10e (\"'", "'round 10f (\"'")
rep("'render from ca12_trailer_r10e_narrow.json)'", "'render from ca12_trailer_r10f_narrow.json)'")
rep("INNER = [\n", "INNER = [\n    ('\"lines\":[{\"start\":3.6,\"end\":5.87,', '\"lines\":[{\"start\":1.3,\"end\":3.57,'),\n")
exec(compile(src, 'ca12_r10e_gen.py', 'exec'))
# r10f: Yusuf's line now starts 1.3 s into the tailgate (28.56 s), so v23 moves 6 beats earlier
# (26.41 s, after v22 ends 26.14, ends 28.26) to stop the narrator talking over him.
import json as _j, os as _o
_d = _o.path.join(_o.path.dirname(_o.path.abspath(__file__)), '..')
for _f in ('ca12_trailer_r10f.json', 'ca12_trailer_r10f_narrow.json'):
    _p = _o.path.join(_d, _f); _t = open(_p).read()
    _e = _j.loads(_t); _n = 0
    for _v in _e['vo']:
        if _v['id'] == 'v23':
            _v['end'] = round(26.41 + (_v['end'] - _v['start']), 3); _v['start'] = 26.41; _n += 1
    assert _n == 1, _f
    open(_p, 'w').write(_j.dumps(_e, indent=4 if '\n    "' in _t else 2) + '\n')
