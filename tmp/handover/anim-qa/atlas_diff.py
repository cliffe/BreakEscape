#!/usr/bin/env python3
"""Diff a rebuilt atlas against HEAD's. Usage: atlas_diff.py <key> [base_rev]
Prints changed strips, marking each EXPECTED (override files for it changed since base_rev)
or UNEXPECTED. Exit 1 if any UNEXPECTED change."""
import io, json, subprocess, sys
from PIL import Image, ImageChops
key = sys.argv[1]; base = sys.argv[2] if len(sys.argv) > 2 else '4439ffcd2'
P = f'public/break_escape/assets/characters/{key}'
def git(path): return subprocess.run(['git','show',f'HEAD:{path}'],capture_output=True).stdout
oj = json.loads(git(P+'.json') or b'{"frames":{}}')['frames']
oa = Image.open(io.BytesIO(git(P+'.png'))).convert('RGBA') if oj else None
nj = json.load(open(P+'.json'))['frames']; na = Image.open(P+'.png').convert('RGBA')
ch = subprocess.run(['git','diff','--name-only',base,'--','tools/pixellab_overrides/'+key],capture_output=True,text=True).stdout.split()
ch += subprocess.run(['git','ls-files','--others','--exclude-standard','tools/pixellab_overrides/'+key],capture_output=True,text=True).stdout.split()
expected = {'_'.join(p.split('/')[3:5]) for p in ch}
def crop(a, f): f = f['frame']; return a.crop((f['x'], f['y'], f['x']+f['w'], f['y']+f['h']))
strips = {}
for n in sorted(set(oj) | set(nj)):
    s = n.rsplit('_frame_', 1)[0]
    if n not in oj: strips.setdefault(s, set()).add('added'); continue
    if n not in nj: strips.setdefault(s, set()).add('removed'); continue
    if ImageChops.difference(crop(oa, oj[n]), crop(na, nj[n])).getbbox(): strips.setdefault(s, set()).add('changed')
bad = 0
for s, k in sorted(strips.items()):
    tag = 'EXPECTED' if s in expected else 'UNEXPECTED'; bad += tag == 'UNEXPECTED'
    print(f'{key}\t{s}\t{",".join(sorted(k))}\t{tag}')
missing = sorted(expected - set(strips))
for s in missing: print(f'{key}\t{s}\tno change in atlas\tFIX-NOT-APPLIED')
print(f'# {key}: {len(strips)} strips differ, {bad} unexpected, {len(missing)} fixes not visible')
sys.exit(1 if bad or missing else 0)
