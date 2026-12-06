import json
R='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tools/video/edits/'
FF="#151c35"  # panel frame fill, sampled from t02n (x 700..1220, y 25..880)
e=json.load(open(R+'ca02_trailer_r4b_narrow.json'))
e['id']='ca02_trailer_r4c_narrow'
e['title']='Cyber Aware ca02 trailer, round 4c (narrow take files; 9:16 only render: build/lands bottom band masked)'
def m(x0,y0,x1,y1,c,a=["9:16"]): return {"x":x0,"y":y0,"w":x1-x0,"h":y1-y0,"color":c,"aspects":a}
for s in e['shots']:
    if s['id'] in ('build_a','build_b','lands'):
        # 9:16 zoom 1.125 window is 540x960 and cy is clamped at y 0..960; the panel is y 20..918, so
        # the window cannot sit inside it. Cover the strip below the panel (y 912..962) and the black bar above (y 0..21).
        s['masks']=s['masks']+[m(686,912,1234,962,FF),m(686,0,1234,21,FF)]
    if s['id']=='lands':
        # Compose button sliver at the right edge (window x to 1230), border line colours kept
        s['masks']=s['masks']+[m(1207,60,1223,118,FF),m(1223,60,1226,118,"#2d394f"),m(1226,60,1230,118,"#04070e")]
json.dump(e,open(R+e['id']+'.json','w'),indent=4,ensure_ascii=False)
