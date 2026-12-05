# Ama Owusu talk-init pick page (ca18 revise). Run: python3 -I build.py
import base64, io
from PIL import Image
S='/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/'
T=S+'ama_talk/'
C='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/public/break_escape/assets/characters/'
OUT=S+'ama/ama_talk_picks.html'
BG=(33,36,48,255)
def png(im):
    b=io.BytesIO(); im.save(b,'PNG'); return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
def up(im,s,box=None):
    im=im.convert('RGBA')
    if box: im=im.crop(box)
    im=im.resize((im.width*s,im.height*s),Image.NEAREST); bg=Image.new('RGBA',im.size,BG); bg.alpha_composite(im); return bg
FACE=(40,0,96,48)
opts=[('current','Current (faces left)',Image.open(C+'ama_owusu_talk_init.png'))]+[(k,l,Image.open(T+f)) for k,l,f in
 [('A','A: slight smile','option_A_b01.png'),('B','B: darker lips','option_B_b02.png'),('C','C: neutral, faint mouth','option_C_b03.png'),('D','D: neutral, faint mouth','option_D_b04.png')]]
def card(k,l,im,pick=True):
    full=png(up(im,2)); face=png(up(im,4,FACE))
    inp=f'<input type="radio" name="init" value="{k}" id="init_{k}">' if pick else ''
    tag='label' if pick else 'div'
    return f'<{tag} class="opt">{inp}<img src="{full}" alt="Ama {l}, full" width="256" height="256"><img src="{face}" alt="Ama {l}, face close-up" width="224" height="192"><span>{l}</span></{tag}>'
cards=''.join(card(k,l,im,k!='current') for k,l,im in opts)
vis=png(up(Image.open(C+'ama_owusu_visemes.png'),2))
cmp=png(Image.open(T+'cmp_busts.png').convert('RGBA'))
html=f'''<title>Ama talk picks</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap" rel="stylesheet">
<style>
:root{{color-scheme:dark;--bg:#14161f;--panel:#212430;--ink:#f1ead8;--mute:#b9b3a4;--gold:#ffcc4d;--edge:#3b4054}}
*{{box-sizing:border-box;min-width:0}}
body{{background:var(--bg);color:var(--ink);font:22px/1.3 VT323,monospace;margin:0;overflow-x:clip}}
.band{{padding:24px max(5vw,16px);max-width:1340px;margin:0 auto}}
h1,h2{{font-family:"Press Start 2P",monospace;font-weight:400;line-height:1.4}}
h1{{font-size:clamp(16px,2.6vw,24px);margin:0 0 12px}}
h2{{font-size:14px;margin:28px 0 10px;color:var(--gold)}}
p{{margin:6px 0;max-width:72ch}}
.box{{background:var(--panel);border:2px solid var(--edge);padding:14px;margin:10px 0}}
.d{{color:var(--mute)}}
.opts{{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px}}
.opt{{display:flex;flex-direction:column;align-items:center;gap:6px;border:2px solid var(--edge);padding:8px;cursor:pointer;background:var(--panel);position:relative}}
div.opt{{cursor:default;opacity:.85}}
.opt img{{image-rendering:pixelated;max-width:100%;height:auto}}
.opt input{{position:absolute;opacity:0}}
.opt:has(input:checked){{border-color:var(--gold);outline:2px solid var(--gold)}}
.opt:has(input:focus-visible){{outline:2px dashed var(--gold)}}
.scroll{{overflow-x:auto}}
.sheet{{image-rendering:pixelated;border:2px solid var(--edge);display:block}}
textarea{{width:100%;min-height:90px;font:20px VT323,monospace;background:var(--bg);color:var(--ink);border:2px solid var(--edge);padding:8px}}
button{{font:12px "Press Start 2P",monospace;background:var(--gold);color:#14161f;border:2px solid #000;padding:10px 14px;cursor:pointer;margin-top:8px}}
#status{{color:var(--mute)}}
</style>
<div class="band">
<h1>Ama Owusu: pick a talk portrait</h1>
<p>Your ca18 note: "Re-do Ama's visemes (her mouth doesn't move, her chin does). Also make her face the right direction."</p>
<div class="box">
<p><b>What went wrong.</b> Her current portrait faces left, the only one in the cast that does (the engine flips portraits per speaker, so all art faces right). Her old mouth shapes were drawn into a small box with a "move the chin" step, which is why the jaw moves and the lips hardly change.</p>
<p><b>What happens next.</b> Pick one of the four new portraits below. Each is the same character mirrored to face right. Her mouth shapes are then drawn from the one you pick, from her talk animation, as the other cast's are. You will see the mouth sheet before it goes in, then the ca18 shots with Ama are re-recorded for round 3, which also gets your line "Not one from the website."</p>
</div>
<h2>Pick one</h2>
<p class="d">Top: whole portrait at 2x. Below: her face at 4x, where the mouth is. Current is shown for comparison and cannot be picked.</p>
<div class="opts">{cards}</div>
<h2>For reference</h2>
<p class="d">Current mouth sheet (2x): rest, teeth, round, small open, medium open, wide open, blink. The lips barely change between cells.</p>
<div class="scroll"><img class="sheet" src="{vis}" alt="Current Ama mouth sheet" width="1792" height="256"></div>
<p class="d">Current Ama beside Lorna and Delphine, who face the house way.</p>
<div class="scroll"><img class="sheet" src="{cmp}" alt="Ama, Lorna and Delphine compared" width="1152" height="384"></div>
<p class="d">Cost so far: 4 PixelLab generations. The mouth sheet that follows costs more; it is drawn only from your pick.</p>
<h2>Notes</h2>
<div class="box">
<label for="notes">Notes (optional: for example "B, but less dark")</label>
<textarea id="notes"></textarea>
<button id="copy" type="button">Copy picks</button> <span id="status"></span>
<textarea id="out" readonly aria-label="Picks as text"></textarea>
</div>
</div>
<script>
{{
const KEY='ama_talk_r1', DOC='feedback/ama_talk_r1';
const st=document.getElementById('status'),out=document.getElementById('out'),notes=document.getElementById('notes');
function collect(){{const c=document.querySelector('input[name="init"]:checked');return {{init:c?c.value:'',notes:notes.value}};}}
function text(d){{return 'init (Ama talk portrait): '+(d.init||'no pick')+(d.notes?'\\nnotes: '+d.notes:'');}}
function restore(d){{if(!d)return;if(d.init){{const el=document.getElementById('init_'+d.init);if(el)el.checked=true;}}if(d.notes)notes.value=d.notes;out.value=text(collect());}}
try{{restore(JSON.parse(localStorage.getItem(KEY)||'null'));}}catch(e){{}}
out.value=text(collect());
let db=null,timer=null;
function save(){{const d=collect();out.value=text(d);try{{localStorage.setItem(KEY,JSON.stringify(d));}}catch(e){{}}
 clearTimeout(timer);timer=setTimeout(async()=>{{if(!db){{st.textContent='Saved in this browser.';return;}}try{{await db.doc(DOC).set(Object.assign({{_savedAt:new Date().toISOString()}},d));st.textContent='Saved.';}}catch(e){{st.textContent='Saved in this browser only.';}}}},600);}}
document.addEventListener('change',save);notes.addEventListener('input',save);
document.getElementById('copy').addEventListener('click',async()=>{{out.value=text(collect());out.select();try{{await navigator.clipboard.writeText(out.value);st.textContent='Copied.';}}catch(e){{st.textContent='Select the box below and copy.';}}}});
(async()=>{{try{{db=window.claude?await window.claude.use('db'):null;if(!db)return;const s=await db.doc(DOC).get();const d=s&&(s.data?s.data():s);if(d&&(d.init||d.notes)&&!collect().init)restore(d);}}catch(e){{}}}})();
}}
</script>'''
import os; os.makedirs(S+'ama',exist_ok=True)
open(OUT,'w').write(html); print(OUT,len(html))
