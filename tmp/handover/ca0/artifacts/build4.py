# Builds ca_trailers_review.html: round r4 (default) plus the r3 round kept readable.
# Run from this folder: python3 -I build4.py   (reads tmpl4.html and tmpl3.html)
import json,re,os,html as H
HERE='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tmp/handover/ca0/artifacts/'
A='/_blob/'
j=lambda o:json.dumps(o).replace('<','\\u003c')
base=os.path.expanduser('~/video-takes-local/')

# ---- r3 data (unchanged from build3.py) ----
ids_old={'ca03':['4c803d39338885646bc2806738dc7229'],'ca07':['b28cca10e02cdb9859ed3ad6650db97e'],
'ca08':['9f1c86997e51518f0a6ed702bb9c2042'],'ca11':['9439dc9ce504c249c353706a19841209'],'ca17':['28b88cc30d150beb6514ebaa6db9ae57']}
ids3={'ca03':['1f5463e6ba2366cb2ff6697aefdb1cee','65f221816922661f115e1b429a79ecd6','8c270c66e556cf3df33d6b2c9f456416'],
'ca07':['1d11abcfef5cd54cd76340ee7a4786c0','998f59b2b1b55fcb018546b99b97a619','8e7e1cad0a70b21e66da1bacb281dd26'],
'ca11':['8c10b3c5f150bc30d0487f7f302e52f3','4c2da33fc4a14bb95e2466c223589330','73d1c0289bfc5ff851bdfd109391ae32'],
'ca17':['4b680b597426c9e1b6222251fae86de3','6cf19bb299269bccbe7d3d27e0e31332','d46baada1377a8620cc81ac7bf6cbf75']}
prev={k:A+ids_old[k][0] for k in ids3}
assets3={k:{'w':A+v[0],'n9':A+v[1],'n1':A+v[2]} for k,v in ids3.items()}
T3=[('ca03','Help desk resets','Quayholt Insurance',74.986,'-14.0','-1.7'),
('ca07','Cloned voices','Brightwell Foods',74.567,'-14.0','-1.2'),
('ca11','Misdirected data','Carrholme Services',74.112,'-14.0','-1.3'),
('ca17','Acceptable use','Tarrowby Logistics',74.967,'-14.0','-1.2')]
tr3=[dict(id=a,title=b,org=c,len=d,lufs=e,tp=f) for a,b,c,d,e,f in T3]
R3={'ca03':'r3','ca07':'r2','ca11':'r3','ca17':'r3'}
def rd(p): return open(p).read().strip()
def srt_pair(ep,rev):
    w=rd(f'{base}{ep}/renders/{ep}_trailer_{rev}.srt'); n=rd(f'{base}{ep}/renders/{ep}_trailer_{rev}_narrow.srt')
    return {'w':w,'n':None if n==w else n}
srts3={t:srt_pair(t,R3[t]) for t in ids3}

# ---- r4 data ----
ids4={'ca13':['69850c3c5297c2cc95cc671e9d565c4b','d575a38d2d2a6d5464f036fdf098d1eb','caa0f43b1e67a0b33f194a077e95a459'],
'ca16':['df42c5e463a61b3e48174dfa31d0fce8','6d9f743e5a67fb55350e0fd8264c3cbe','622f3175deeb77704046a3bb52d67cfe'],
'ca20':['f86855b97b0425f6b05e0481f1c71f7d','a70adcf5820a6ea6a32cd76b78064b52','1bb14dc93834714da58261da79b65c2c']}
assets4={k:{'w':A+v[0],'n9':A+v[1],'n1':A+v[2]} for k,v in ids4.items()}
T4=[('ca13','The AI assistant','Brightwell Foods',74.533,'-14.0','-1.5','r2'),
('ca16','Insider risk','Quayholt Insurance',75.000,'-14.0','-1.3','r3'),
('ca20','Working away from the office','Tarrowby Logistics',71.70,'-14.0','-1.3','r8')]
tr4=[dict(id=a,title=b,org=c,len=d,lufs=e,tp=f,rev=r) for a,b,c,d,e,f,r in T4]
srts4={t['id']:srt_pair(t['id'],t['rev']) for t in tr4}
HEAD4=("Round r4: 30 Nov. ca13, ca16 and ca20 re-keyed to the office-worker avatar (no owner sprite). "
"The render loudness fix is proven. Checked by CA0 from contact sheets, frames and numbers, not watched in full with sound. "
"More episodes (ca00, ca05, ca09, ca15, ca18, ca19) follow in r5.")

# ---- r3 markup and script, taken from tmpl3.html ----
t3=open(HERE+'tmpl3.html').read()
inner=t3.split('<div class="wrap">\n',1)[1].split('\n</div>\n\n<script>',1)[0]
script3=t3.split('<script>\n',1)[1].rsplit('</script>',1)[0]
inner=inner.replace('<span class="chip">Round r3</span>','<span class="chip">Round r3, shipped 29 Nov</span>')
inner=inner.replace('<h1>Cyber Aware trailers, round 3</h1>','<h1>Round 3 (shipped 29 Nov)</h1>')
inner=re.sub(r'<details class="ep box">.*?</details>\n','<p class="mute small">The per-episode change notes from round 2 are not repeated here.</p>\n',inner,flags=re.S)
assert '__CHANGES__' not in inner
script3=(script3.replace('__ASSETS__',j(assets3)).replace('__TRAILERS__',j(tr3))
         .replace('__SRTS__',j(srts3)).replace('__PREV__',j(prev)))

h=open(HERE+'tmpl4.html').read()
h=(h.replace('__R4HEAD__','<p>'+H.escape(HEAD4)+'</p>').replace('__R4ASSETS__',j(assets4))
    .replace('__R4TRAILERS__',j(tr4)).replace('__R4SRTS__',j(srts4))
    .replace('__R3HTML__',inner).replace('__R3SCRIPT__',script3))
left=re.findall(r'__[A-Z0-9]+__',h); assert not left,left
open(HERE+'ca_trailers_review.html','w').write(h)
print(len(h.encode()))
