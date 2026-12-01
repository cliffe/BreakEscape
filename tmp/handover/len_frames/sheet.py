import json,sys,re
from PIL import Image,ImageDraw
from collections import defaultdict
atlas=sys.argv[1]; js=sys.argv[2]; out=sys.argv[3]; S=int(sys.argv[4]) if len(sys.argv)>4 else 3
only=sys.argv[5].split(',') if len(sys.argv)>5 else None
d=json.load(open(js)); im=Image.open(atlas).convert('RGBA')
g=defaultdict(lambda: defaultdict(dict))
for k,v in d['frames'].items():
    m=re.match(r'(.+)_(north-east|north-west|south-east|south-west|north|south|east|west)_frame_(\d+)$',k)
    if m: g[m[1]][m[2]][int(m[3])]=v['frame']
dirs=['north','north-east','east','south-east','south','south-west','west','north-west']
for a,dd in g.items():
    if only and a not in only: continue
    nf=max(len(x) for x in dd.values()); 
    fw=max(f['w'] for x in dd.values() for f in x.values())
    W=70+nf*(fw*S+4); H=len(dirs)*(fw*S+4)+16
    sh=Image.new('RGBA',(W,H),(60,60,70,255)); dr=ImageDraw.Draw(sh)
    for r,dn in enumerate(dirs):
        y=16+r*(fw*S+4); dr.text((2,y+fw*S//2),dn,fill='white')
        for i,f in sorted(dd.get(dn,{}).items()):
            c=im.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])).resize((f['w']*S,f['h']*S),Image.NEAREST)
            x=70+i*(fw*S+4); sh.alpha_composite(c,(x,y)); dr.text((x,y),str(i),fill='yellow')
    sh.save(f'{out}_{a}.png'); print(a,sh.size)
