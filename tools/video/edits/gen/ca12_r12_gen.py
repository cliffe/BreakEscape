"""ca12 r12: owner note (round 7), "at 0:31 the NPC line 'Nobody checked. A uniform...' cuts off abruptly".
Measured on t23_tailgate_v2 (the _clean take has identical audio): Yusuf speaks 22.00-22.50 and 23.15-24.30,
Jo speaks "Nobody checked." 24.90-25.70 and "A uniform and a held door beat both." 26.30-28.00.
The old window (out 26.834) cut the second sentence after its first 0.5 s. The whole toast cannot play inside
a 6.134 s shot that also keeps Yusuf's line and its lead-in, so the cut moves into the pause between the two
sentences (25.70-26.30, room tone only): out 26.1, in 19.966 (duration unchanged at 6.134). Yusuf's caption
line moves later by the same 0.734 s (start 2.034, end 4.304). Nothing else changes.
Reads ca12_trailer_r11.json and ca12_trailer_r11b_narrow.json, writes ca12_trailer_r12.json and ca12_trailer_r12_narrow.json."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SHIFT = 26.1 - 26.834
def go(src, dst, old_id, new_id):
    t = open(os.path.join(D, src)).read(); e = json.loads(t)
    n = 0
    for s in e['shots']:
        if s['id'] == 'tailgate':
            assert abs(s['duration'] - 6.134) < 1e-9
            assert s['source']['in'] == 20.7 and s['source']['out'] == 26.834
            s['source'].update({'in': 19.966, 'out': 26.1})
            assert len(s['lines']) == 1 and s['lines'][0]['start'] == 1.3 and s['lines'][0]['end'] == 3.57
            s['lines'][0].update({'start': 2.034, 'end': 4.304})
            s['spoiler']['note'] += ' | r12: cut in the pause after Jo\'s "Nobody checked." (take 26.1), no word cut'
            n += 1
    assert n == 1 and abs(e['length'] - 73.609) < 1e-9
    assert old_id in t
    out = json.dumps(e, indent=4 if '\n    "' in t else 2) + '\n'
    out = out.replace(old_id, new_id).replace('round 11 (', 'round 12 (')
    open(os.path.join(D, dst), 'w').write(out)
go('ca12_trailer_r11.json', 'ca12_trailer_r12.json', 'ca12_trailer_r11', 'ca12_trailer_r12')
go('ca12_trailer_r11b_narrow.json', 'ca12_trailer_r12_narrow.json', 'ca12_trailer_r11b_narrow', 'ca12_trailer_r12_narrow')
