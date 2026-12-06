"""ca18 narrow r3b: 1:1 hook and ama_flip reframed to zoom 2 on Ama's head and shoulders, with the burned caption on.
At 1:1 zoom 1 the game's dialogue strip was wider than the crop (name cut to "usu", Skip half shown) and the
mirrored art put her blazer against the right edge. Reads ca18_trailer_r3_narrow.json, writes ca18_trailer_r3b_narrow.json."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
e = json.load(open(os.path.join(D, 'ca18_trailer_r3_narrow.json')))
n = 0
for s in e['shots']:
    if s['id'] in ('hook', 'ama_flip'):
        s['framing']['1:1'] = {'cx': round(1300 / 1920, 6), 'cy': round(300 / 1080, 6), 'zoom': 2}
        s['caption']['1:1'] = True
        n += 1
assert n == 2
assert e['id'] == 'ca18_trailer_r3_narrow'
e['id'] = 'ca18_trailer_r3b_narrow'
json.dump(e, open(os.path.join(D, 'ca18_trailer_r3b_narrow.json'), 'w'), indent=2)
print('wrote ca18_trailer_r3b_narrow.json')
