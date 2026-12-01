# Ama mouth picks round 3: small_open re-roll only. Patches build_vis2.py. Run: python3 -I build_vis3.py
import os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'build_vis2.py')).read()
def rep(a,b,n=1):
    global src
    assert src.count(a)==n,(a,src.count(a)); src=src.replace(a,b)
a0=src.index("SHAPES=[\n ('teeth'"); a1=src.index("]\n",a0)+2
src=src[:a0]+"""SHAPES=[
 ('small_open','Small open','c4',['c5','c6'],'New prompt: a small but clearly visible dark opening, as in "eh". c4 opens most and shows a hint of teeth; c5 is a slight part; c6 is nearly closed.'),
]
KEPT={'teeth':'c1','round':'c3','medium_open':'c1'}
"""+src[a1:]
rep("restsrc=png(up(rest,6,FACE)); frames['wide_open:keep']=png(up(wide,6,FACE))",
    "restsrc=png(up(rest,6,FACE)); frames['wide_open:keep']=png(up(wide,6,FACE))\nfor k,v in KEPT.items(): frames[k+':kept']=png(up(Image.open(A+f'{k}_{v}.png'),6,FACE))")
rep("sheet=png(Image.open(A+'rawsheet.png').convert('RGBA'))","sheet=png(Image.open(A+'small3_raw.png').convert('RGBA'))")
rep("Ama Owusu: mouth shapes, round 2","Ama Owusu: small open, round 3")
a0=src.index('<p>Your note on round 1:'); a1=src.index('<h2>Talking preview</h2>')
src=src[:a0]+'''<p>Your round 2 picks: teeth c1, round c3, medium open c1, wide open kept from round 1. Small open: none of the three, so it was re-rolled.</p>
<div class="box">
<p><b>How to pick.</b> Three new tries at small open, made with a stronger instruction: "the lips are parted a little, a small but clearly visible dark opening between the upper and lower lip, as when saying the sound eh; smaller than half open". As before, only her lip pixels are used. The preview runs your kept shapes with the small open you pick. Pick "re-roll" if none works.</p>
<p class="d">Cost of this round: 18 PixelLab credits (3 edits at 6 each). After your pick the sheet goes into the game and Ama's ca18 shots are re-recorded.</p>
</div>
'''+src[a1:]
rep("const KEY='ama_visemes_r2', DOC='feedback/ama_visemes_r2';","const KEY='ama_visemes_r3', DOC='feedback/ama_visemes_r3';")
rep("anim.src=n==='rest'?REST:(n==='wide_open'?FR['wide_open:keep']:(FR[n+':'+d[n]]||REST));",
    "anim.src=n==='rest'?REST:(n==='wide_open'?FR['wide_open:keep']:(FR[n+':'+d[n]]||FR[n+':kept']||REST));")
rep("<p class=\"d\">Her talk sheet, headshot and blink will be mirrored, as you picked in round 1.</p>","<p class=\"d\">Her talk sheet, headshot and blink will be mirrored, as you picked in round 1.</p>")
rep("<p class=\"d\">The edits as PixelLab returned them.","<p class=\"d\">The three small open edits as PixelLab returned them.")
exec(compile(src,'build_vis2.py','exec'))
