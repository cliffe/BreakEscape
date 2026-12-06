import json,sys,re,collections,os
# Usage (from the repo root): python3 tools/reading_count/walk.py [rendered.json] [out_dir]
# Default input is tmp/reading_count/sis01.json, the rendered scenario (see README.md for the render command).
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT=sys.argv[2] if len(sys.argv)>2 else os.path.join(ROOT,'tmp/reading_count')
os.makedirs(OUT,exist_ok=True)
d=json.load(open(sys.argv[1] if len(sys.argv)>1 else os.path.join(OUT,'sis01.json')))
SKIP={'style','voice','spriteSheet','eventPattern','condition','type','id','key','storyPath','chatBackground','sprite','texture','music','playlist','src','image','targetKnot','currentKnot','setGlobal','taskId','aimId','language','name_id'}
# Hidden dungeon-graph labels (puzzle_graph_actions labels, puzzle_graph_and_with) are never shown to the player.
def hidden(k): return k.startswith('puzzle_graph')
rows=[]
def walk(o,path,owner):
    if isinstance(o,dict):
        own=owner
        if 'id' in o and isinstance(o['id'],str): own=o['id']
        for k,v in o.items():
            if k in SKIP or hidden(k): continue
            walk(v,path+[k],own)
    elif isinstance(o,list):
        for i,v in enumerate(o): walk(v,path+[str(i)],owner)
    elif isinstance(o,str):
        w=len(o.split())
        if w>=3 and not re.match(r'^[\w./-]+$',o):
            rows.append((owner,'.'.join(path),w,o))
walk(d['rooms'],['rooms'],None)
walk(d.get('timers'),['timers'],None)
agg=collections.Counter()
for r in rows: agg[r[0]]+=r[2]
tot=sum(agg.values()); print('TOTAL',tot)
for k,v in agg.most_common(): print(v,k)
# Disjoint categories by the key the string sits under, so nothing is counted in two rows:
# observations (every observation and variant, document objects included), barks, document text, everything else (minigame screens, names, labels).
cat=collections.Counter()
for o,p,w,t in rows:
    ks=[x for x in p.split('.') if not x.isdigit()]
    c='observations' if any('observ' in k for k in ks) else 'barks' if 'bark' in ks or 'barks' in ks else 'document text' if ks[-1]=='text' else 'minigame and other'
    cat[c]+=w
print('CATEGORIES',dict(cat),'sum',sum(cat.values()))
json.dump(rows,open(os.path.join(OUT,'rows.json'),'w'),indent=0)
