"""ca18 r4 (owner round 7): v12r "Attackers try one password firm-wide." becomes v12s
"Attackers often run password attacks at scale." (CA0's pick). Start stays 9.50; end = start + clip length.
Reads ca18_trailer_r3.json and ca18_trailer_r3b_narrow.json, writes ca18_trailer_r4.json and ca18_trailer_r4_narrow.json."""
import json, os, subprocess
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FILE = os.path.expanduser('~/video-takes-local/ca18/vo/Sulafat_v2/trim/v12s.mp3')
LEN = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', FILE]))
for src, dst in (('ca18_trailer_r3', 'ca18_trailer_r4'), ('ca18_trailer_r3b_narrow', 'ca18_trailer_r4_narrow')):
    e = json.load(open(os.path.join(D, src + '.json')))
    assert e['id'] == src
    hits = [v for v in e['vo'] if v['id'] == 'v12r']
    assert len(hits) == 1
    v = hits[0]
    assert v['start'] == 9.5
    v.update(id='v12s', text='Attackers often run password attacks at scale.',
             caption='Attackers often run\npassword attacks at scale.', file=FILE, end=round(v['start'] + LEN, 3))
    e['id'] = dst
    json.dump(e, open(os.path.join(D, dst + '.json'), 'w'), indent=2)
    print('wrote', dst + '.json', 'v12s end', v['end'])
