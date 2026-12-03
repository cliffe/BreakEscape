"""Draw the hand cells for Samira's visemes onto the installed rest cell (run from the repo root)."""
from PIL import Image
R='public/break_escape/assets/characters/'
rest=Image.open(R+'samira_nawaz_talk_init.png').convert('RGBA')
def h(c): return tuple(int(c[i:i+2],16) for i in (0,2,4))+(255,)
PINK,LIP2,DARK,DARK2,TOOTH=h('95465a'),h('804142'),h('0a0807'),h('22160f'),h('ece2cc')
import os
def cell(edits,name):
    out=f'tools/pixellab_overrides/samira_nawaz/visemes/cells/{name}.png'
    if os.path.exists(out) and name!='small_open': return  # v3: existing cells are kept (medium/wide were reassigned)
    im=rest.copy()
    for (x,y),c in edits.items(): im.putpixel((x,y),c)
    im.save(f'tools/pixellab_overrides/samira_nawaz/visemes/cells/{name}.png')
def row(y,xs,c): return {(x,y):c for x in xs}
# teeth: upper lip, cream tooth row, lower lip, jaw closed
t={}; t.update(row(30,[65,66,67],PINK)); t.update(row(31,[65,66,67],TOOTH)); t.update(row(32,[65,66,67],LIP2))
cell(t,'teeth')
# round: pursed ring, dark centre
r={}; r.update(row(30,[65,66,67],PINK)); r[(65,31)]=PINK; r.update(row(31,[66,67],DARK2)); r[(68,31)]=LIP2
r.update(row(32,[65],PINK)); r.update(row(32,[66,67],LIP2))
cell(r,'round')
# 3 Dec v3 (owner option b): new wide_open = the old medium_open cell, new medium_open = the old small_open talk frame
# (both now stored as cells/*.png, so the blocks below that draw them are history and are not re-run).
# medium_open (old, now wide_open): a small dark opening, upper lip above, lower lip below
m={}; m.update(row(30,[65,66,67],PINK)); m.update(row(31,[65,66,67,68],DARK)); m.update(row(32,[65,66,67],DARK2)); m.update(row(33,[65,66],PINK))
cell(m,'medium_open')
# wide_open: taller and wider dark opening with a tooth row under the upper lip and a dropped lower lip
w={}; w.update(row(30,[65,66,67],PINK)); w.update(row(31,[64,65,66,67],TOOTH)); w.update(row(31,[68],DARK))
w.update(row(32,[64,65,66,67,68,69],DARK)); w.update(row(33,[64,65,66,67,68],DARK2)); w.update(row(34,[65,66,67],PINK)); w[(64,34)]=LIP2; w[(68,34)]=LIP2
w.update(row(35,[65,66],LIP2))
cell(w,'wide_open')
# small_open (v3, new): between round and the old small_open. Pink ring kept at the top, a two-pixel dark opening,
# lower lip row below.
sm={}; sm.update(row(30,[65,66,67],PINK)); sm[(65,31)]=PINK; sm.update(row(31,[66,67],DARK)); sm[(68,31)]=LIP2
sm.update(row(32,[65,66],LIP2))
cell(sm,'small_open')
