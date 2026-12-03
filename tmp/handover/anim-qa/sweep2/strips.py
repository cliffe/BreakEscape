"""strips.py out.png key:strip [key:strip ...] -> each strip from the current atlas as a 3x-scaled row."""
import json, sys
from PIL import Image, ImageDraw
rows=[]
for spec in sys.argv[2:]:
    k,s=spec.split(':'); j=json.load(open(f'public/break_escape/assets/characters/{k}.json'))['frames']
    im=Image.open(f'public/break_escape/assets/characters/{k}.png').convert('RGBA')
    names=sorted(n for n in j if n.startswith(s+'_frame_'))
    row=Image.new('RGBA',(80*len(names),92),(90,90,90,255)); d=ImageDraw.Draw(row); d.text((2,0),spec,fill='white')
    for i,n in enumerate(names):
        f=j[n]['frame']; c=im.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])); row.alpha_composite(c,(i*80,12))
    rows.append(row)
W=max(r.width for r in rows); out=Image.new('RGBA',(W,92*len(rows)),(60,60,60,255))
for i,r in enumerate(rows): out.alpha_composite(r,(0,92*i))
out.resize((out.width*3,out.height*3),Image.NEAREST).save(sys.argv[1])
