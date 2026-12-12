# Builds ca13_r3_review.html from tmpl.html + assets.json ({"v169":id,"v916":id,"v11":id}) + ca13_trailer_r3.srt.
# Run: python3 -I build.py   (from this folder). First publish uses placeholder ids; upload assets, fill assets.json, rebuild, republish.
import json,os
H=os.path.dirname(os.path.abspath(__file__))
t=open(H+'/tmpl.html').read()
a=json.load(open(H+'/assets.json'))
for k,p in (('v169','__V169__'),('v916','__V916__'),('v11','__V11__')):
    t=t.replace(p,'/_blob/'+a[k] if a.get(k) else '')
t=t.replace('__SRT__',json.dumps(open(H+'/ca13_trailer_r3.srt').read()).replace('<','\\u003c'))
open(H+'/ca13_r3_review.html','w').write(t)
