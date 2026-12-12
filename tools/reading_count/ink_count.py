import re,sys,glob,os,collections,json
# Usage (from the repo root): python3 tools/reading_count/ink_count.py [ink_dir] [out_dir]
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
base=(sys.argv[1] if len(sys.argv)>1 else os.path.join(ROOT,'scenarios/sis01_healthcare/ink')).rstrip('/')+'/'
OUT=sys.argv[2] if len(sys.argv)>2 else os.path.join(ROOT,'tmp/reading_count')
os.makedirs(OUT,exist_ok=True)
out={}
grand=collections.Counter()
for f in sorted(glob.glob(base+'*.ink')):
    name=os.path.basename(f)[:-4]
    knot='(top)'; counts=collections.OrderedDict(); lines=collections.defaultdict(int)
    starts={}
    for i,l in enumerate(open(f),1):
        s=l.strip()
        m=re.match(r'^===\s*(\w+)',s)
        if m: knot=m.group(1); starts[knot]=i; continue
        if not s or s.startswith(('//','~','#','VAR','->','CONST','INCLUDE','EXTERNAL','}')): continue
        if re.match(r'^=\s*\w+',s): continue
        if re.match(r'^-\s*[^:]*:\s*$',s) or s in ('- else:','-'): continue
        s=re.sub(r'//.*','',s)
        s=re.sub(r'#\S+','',s)
        s=re.sub(r'->\s*\w+(\.\w+)?','',s)
        s=re.sub(r'~.*','',s)
        npc=0; ch=0
        m=re.match(r'^[\*\+\s]+(\{[^}]*\}\s*)*(.*)$',s)
        if re.match(r'^[\*\+]',s):
            body=m.group(2)
            ch=len(re.sub(r'[\[\]{}|]',' ',body).split())
        else:
            s=re.sub(r'^-\s*\w[^:]*:\s*','',s) if re.match(r'^-\s',s) else s
            s=re.sub(r'^\{[^}:]*:\s*','',s)
            m2=re.match(r'^([A-Z][\w .\'-]*?)(\[[^\]]*\])?:\s*(.*)$',s)
            txt=m2.group(3) if m2 else s
            if m2 and m2.group(1).startswith('Background'): continue
            npc=len(re.sub(r'[{}|]',' ',txt).split())
        c=counts.setdefault(knot,[0,0]); c[0]+=npc; c[1]+=ch
    out[name]={k:v for k,v in counts.items()}
    tn=sum(v[0] for v in counts.values()); tc=sum(v[1] for v in counts.values())
    grand['npc']+=tn; grand['choice']+=tc
    print(f'\n## {name}: npc={tn} choice={tc}')
    for k,v in sorted(counts.items(),key=lambda x:-(x[1][0]+x[1][1])):
        if v[0]+v[1]>0: print(f'  {v[0]+v[1]:5d} ({v[0]}+{v[1]}) {k} L{starts.get(k,1)}')
print(grand)
json.dump(out,open(os.path.join(OUT,'ink_counts.json'),'w'))
