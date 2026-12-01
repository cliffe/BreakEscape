# One-off: makes tmpl8.html from tmpl7.html by cloning the round 6 block as round 7 (first tab).
# Also fixes the radio restore in the cloned forms (apply() looked for r5_ names). Run once: python3 -I prep8.py
import re
HERE='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tmp/handover/ca0/artifacts/'
h=open(HERE+'tmpl7.html').read()
# fix r6 restore bug
a=h.index('const ASSETS = __R6ASSETS__'); b=h.index('</script>',a)
s6=h[a:b].replace("""'input[name="r5_'+q.key""","""'input[name="r6_'+q.key""")
h=h[:a]+s6+h[b:]
# html block
ha=h.index('<div id="round_r6"'); hb=h.index('<div id="round_r5"')
blk6=h[ha:hb]
blk7=blk6.replace('r6','r7').replace('R6','R7').replace('Round 6','Round 7').replace('round 6','round 7')
blk7=re.sub(r'<div class="box">\n<p>Round 7, 1 Dec.*?</div>\n</header>','<div class="box">\n__R7INTRO__\n</div>\n</header>',blk7,flags=re.S)
assert '__R7INTRO__' in blk7
blk6=blk6.replace('<div id="round_r6" role="tabpanel" aria-labelledby="rtab_r6">','<div id="round_r6" role="tabpanel" aria-labelledby="rtab_r6" hidden>')
h=h[:ha]+blk7+blk6+h[hb:]
# tabs
h=h.replace('<button class="tab" role="tab" type="button" id="rtab_r6" aria-selected="true" aria-controls="round_r6">Round 6, 1 Dec</button>',
 '<button class="tab" role="tab" type="button" id="rtab_r7" aria-selected="true" aria-controls="round_r7">Round 7, 1 Dec</button>\n<button class="tab" role="tab" type="button" id="rtab_r6" aria-selected="false" aria-controls="round_r6">r6, 1 Dec</button>')
h=h.replace("['r6','r5','dz','r4','r3'].forEach","['r7','r6','r5','dz','r4','r3'].forEach")
h=h.replace("$('rtab_r6').addEventListener('click',()=>showRound('r6'));","$('rtab_r7').addEventListener('click',()=>showRound('r7'));\n$('rtab_r6').addEventListener('click',()=>showRound('r6'));")
# script clone
a=h.index('<script>\n(function(){\nconst ASSETS = __R6ASSETS__'); b=h.index('</script>',a)+len('</script>')
s7=h[a:b].replace('r6','r7').replace('R6','R7').replace('round 5','round 6').replace('round 7.','round 8.')
s7=re.sub(r'const EPS = \[.*?\n\];','const EPS = __R7EPS__;',s7,flags=re.S)
assert '__R7EPS__' in s7
h=h[:a]+s7+'\n\n'+h[a:]
open(HERE+'tmpl8.html','w').write(h)
print(sorted(set(re.findall(r'__[A-Z0-9]+__',h))))
