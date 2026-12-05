# Ama Owusu mouth-shape (viseme) pick page (ca18 revise, round 2). Run: python3 -I build_vis.py
import base64, io, json
from PIL import Image, ImageOps
S='/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/'
W='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/'
TF=W+'tmp/pixellab/ama_owusu/visemes/talk_frames/'
BK=W+'tmp/pixellab/ama_owusu/backup/'
OUT=S+'ama/ama_visemes_picks.html'
BG=(33,36,48,255)
FACE=(40,0,96,48)
def png(im):
    b=io.BytesIO(); im.save(b,'PNG'); return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
def up(im,s,box=None):
    im=im.convert('RGBA')
    if box: im=im.crop(box)
    im=im.resize((im.width*s,im.height*s),Image.NEAREST); bg=Image.new('RGBA',im.size,BG); bg.alpha_composite(im); return bg
rest=Image.open(W+'tmp/pixellab/ama_owusu/bust/b00.png')
old=ImageOps.mirror(Image.open(BK+'ama_owusu_visemes.png').convert('RGBA'))  # mirrored strip reverses cell order
oldcells={}
names=["rest","teeth","round","small_open","medium_open","wide_open","blink"]
for i,n in enumerate(names):
    j=6-i; oldcells[n]=old.crop((j*128,0,j*128+128,128))
SHAPES=[
 ('teeth','Teeth ("f", "v")','round_t02_f2',['round_t02_f1','teeth_t01_f2','teeth_t03_f2'],'Clear row of upper teeth. Her head shifts 1 px; the pick step holds the nose still.'),
 ('round','Round ("oo", "w")','round_t01_f3',['round_t02_f3','round_t03_f1'],'Small rounded opening; the alternative opens wider.'),
 ('small_open','Small open','small_open_t01_f3',['small_open_t03_f3','small_open_t01_f1'],'Lips just parted, a hint of teeth.'),
 ('medium_open','Medium open','medium_open_t02_f1',['medium_open_t01_f2','medium_open_t03_f2'],'Natural mid opening. Avoid t02_f2/f3: they redraw the nose.'),
 ('wide_open','Wide open ("ah")','teeth_t03_f1',['wide_open_t03_f1','wide_open_t02_f2'],'Biggest open mouth with the lips still in shape.'),
]
frames={}
def card(shape,fid,label,src_im,sug=False):
    full=png(up(src_im,2)); face=png(up(src_im,4,FACE)); frames[f'{shape}:{fid}']=png(up(src_im,6,FACE))
    s=' <b class="sug">suggested</b>' if sug else ''
    return (f'<label class="opt"><input type="radio" name="{shape}" value="{fid}" id="{shape}_{fid}">'
            f'<img src="{face}" alt="Ama {label} {fid}, face close-up" width="224" height="192"><span>{fid}{s}</span></label>')
def ref(label,im):
    return f'<div class="opt ref"><img src="{png(up(im,4,FACE))}" alt="{label}" width="224" height="192"><span>{label}</span></div>'
rows=''
for shape,title,rec,alts,why in SHAPES:
    cards=ref('rest (new)',rest)+ref('old (chin moved)',oldcells[shape])
    cards+=card(shape,rec,title,Image.open(TF+rec+'.png'),True)
    for a in alts: cards+=card(shape,a,title,Image.open(TF+a+'.png'))
    rows+=f'<h2>{title}</h2><p class="d">{why}</p><div class="opts">{cards}</div>'
restsrc=png(up(rest,6,FACE))
sheet=png(Image.open(S+'ama_visemes/sheet.png').convert('RGBA'))
blink_old=png(up(oldcells['blink'],4,FACE))
recs={s:r for s,_,r,_,_ in SHAPES}
html=f'''<title>Ama mouth picks</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap" rel="stylesheet">
<style>
:root{{color-scheme:dark;--bg:#14161f;--panel:#212430;--ink:#f1ead8;--mute:#b9b3a4;--gold:#ffcc4d;--edge:#3b4054}}
*{{box-sizing:border-box;min-width:0}}
body{{background:var(--bg);color:var(--ink);font:22px/1.3 VT323,monospace;margin:0;overflow-x:clip}}
.band{{padding:24px max(5vw,16px);max-width:1340px;margin:0 auto}}
h1,h2{{font-family:"Press Start 2P",monospace;font-weight:400;line-height:1.4}}
h1{{font-size:clamp(16px,2.6vw,24px);margin:0 0 12px}}
h2{{font-size:14px;margin:28px 0 6px;color:var(--gold)}}
p{{margin:6px 0;max-width:72ch}}
.box{{background:var(--panel);border:2px solid var(--edge);padding:14px;margin:10px 0}}
.d{{color:var(--mute)}}
.sug{{color:var(--gold);font-weight:400}}
.opts{{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px}}
.opt{{display:flex;flex-direction:column;align-items:center;gap:6px;border:2px solid var(--edge);padding:8px;cursor:pointer;background:var(--panel);position:relative}}
.opt.ref{{cursor:default;opacity:.8;border-style:dashed}}
.opt img{{image-rendering:pixelated;max-width:100%;height:auto}}
.opt input{{position:absolute;opacity:0}}
.opt:has(input:checked){{border-color:var(--gold);outline:2px solid var(--gold)}}
.opt:has(input:focus-visible){{outline:2px dashed var(--gold)}}
.prev{{display:flex;gap:16px;flex-wrap:wrap;align-items:center}}
.prev img{{image-rendering:pixelated;border:2px solid var(--edge)}}
.scroll{{overflow-x:auto}}
.sheet{{image-rendering:pixelated;border:2px solid var(--edge);display:block}}
textarea{{width:100%;min-height:90px;font:20px VT323,monospace;background:var(--bg);color:var(--ink);border:2px solid var(--edge);padding:8px}}
button{{font:12px "Press Start 2P",monospace;background:var(--gold);color:#14161f;border:2px solid #000;padding:10px 14px;cursor:pointer;margin-top:8px}}
#status{{color:var(--mute)}}
</style>
<div class="band">
<h1>Ama Owusu: pick her mouth shapes</h1>
<p>Your pick was "just mirror the init", so her existing portrait is now mirrored to face right, and her mouth shapes were redrawn from it. This time the box covers her lips, not her chin.</p>
<div class="box">
<p><b>How to pick.</b> One frame per mouth shape. Dashed cards are for comparison: her resting face, and the old shape that moved her chin. The suggested frame is ticked; change any you like. The preview cycles through your picks the way a spoken line does.</p>
<p class="d">Cost so far: 15 PixelLab generations. Picking costs nothing. After your picks, the sheet goes into the game and Ama's ca18 shots are re-recorded for round 3.</p>
</div>
<h2>Talking preview</h2>
<div class="prev"><img id="anim" src="{restsrc}" alt="Ama talking preview, cycling your picked mouth shapes" width="336" height="288"><p class="d">Cycles rest, small, medium, wide, round, teeth with your current picks.</p></div>
{rows}
<h2>Her other pictures</h2>
<div class="box">
<p>Her 2x2 talk sheet (the fallback when lip sync is off), her 32 px headshot and her blink frame still face left. Mirroring them is free and matches the new portrait exactly, because the portrait is the same art mirrored.</p>
<div class="opts">
<label class="opt"><input type="radio" name="others" value="mirror" id="others_mirror"><span>Mirror all three <b class="sug">suggested</b></span></label>
<label class="opt"><input type="radio" name="others" value="regen" id="others_regen"><span>Regenerate the blink (about 6 PixelLab generations), mirror the rest</span></label>
<label class="opt"><input type="radio" name="others" value="leave" id="others_leave"><span>Leave them facing left</span></label>
</div>
<p class="d">Old blink, mirrored:</p><img src="{blink_old}" alt="Old blink frame mirrored" width="224" height="192" style="image-rendering:pixelated">
</div>
<h2>All generated frames</h2>
<p class="d">Every frame from the run, 4x, with the head bob visible. Name any of these in the notes to use it instead.</p>
<div class="scroll"><img class="sheet" src="{sheet}" alt="All Ama viseme frames" width="2464" height="828"></div>
<h2>Notes</h2>
<div class="box">
<label for="notes">Notes (optional)</label>
<textarea id="notes"></textarea>
<button id="copy" type="button">Copy picks</button> <span id="status"></span>
<textarea id="out" readonly aria-label="Picks as text"></textarea>
</div>
</div>
<script>
{{
const KEY='ama_visemes_r1', DOC='feedback/ama_visemes_r1';
const SH={json.dumps([s for s,*_ in SHAPES])}, REC={json.dumps(recs)}, FR={json.dumps(frames).replace('<','\\u003c')}, REST={json.dumps(restsrc)};
const st=document.getElementById('status'),out=document.getElementById('out'),notes=document.getElementById('notes');
function collect(){{const d={{notes:notes.value}};for(const n of SH.concat(['others'])){{const c=document.querySelector('input[name="'+n+'"]:checked');d[n]=c?c.value:'';}}return d;}}
function text(d){{return SH.map(n=>n+' (Ama mouth shape): '+(d[n]||'no pick')).join('\\n')+'\\nothers (talk sheet, headshot, blink): '+(d.others||'no pick')+(d.notes?'\\nnotes: '+d.notes:'');}}
function setv(n,v){{const el=document.getElementById(n+'_'+v);if(el)el.checked=true;}}
function restore(d){{if(!d)return;for(const n of SH.concat(['others']))if(d[n])setv(n,d[n]);if(d.notes)notes.value=d.notes;out.value=text(collect());}}
for(const n of SH)setv(n,REC[n]);setv('others','mirror');
let had=false;try{{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d){{restore(d);had=true;}}}}catch(e){{}}
out.value=text(collect());
const anim=document.getElementById('anim');const SEQ=['rest','small_open','medium_open','wide_open','medium_open','round','rest','teeth','small_open','rest'];let i=0;
setInterval(()=>{{const n=SEQ[i++%SEQ.length];const d=collect();anim.src=n==='rest'?REST:(FR[n+':'+d[n]]||REST);}},140);
let db=null,timer=null;
function save(){{const d=collect();out.value=text(d);try{{localStorage.setItem(KEY,JSON.stringify(d));}}catch(e){{}}
 clearTimeout(timer);timer=setTimeout(async()=>{{if(!db){{st.textContent='Saved in this browser.';return;}}try{{await db.doc(DOC).set(Object.assign({{_savedAt:new Date().toISOString()}},d));st.textContent='Saved.';}}catch(e){{st.textContent='Saved in this browser only.';}}}},600);}}
document.addEventListener('change',save);notes.addEventListener('input',save);
document.getElementById('copy').addEventListener('click',async()=>{{out.value=text(collect());out.select();try{{await navigator.clipboard.writeText(out.value);st.textContent='Copied.';}}catch(e){{st.textContent='Select the box below and copy.';}}save();}});
(async()=>{{try{{db=window.claude?await window.claude.use('db'):null;if(!db)return;const s=await db.doc(DOC).get();const d=s&&(s.data?s.data():s);if(d&&d._savedAt&&!had)restore(d);}}catch(e){{}}}})();
}}
</script>'''
open(OUT,'w').write(html); print(OUT,len(html))
