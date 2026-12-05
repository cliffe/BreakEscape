# One-off: makes tmpl9.html from tmpl8.html by cloning the round 7 block as round 8 (first tab). Run once: python3 -I prep9.py
import re
HERE='/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next/tmp/handover/ca0/artifacts/'
h=open(HERE+'tmpl8.html').read()
ha=h.index('<div id="round_r7"'); hb=h.index('<div id="round_r6"')
blk7=h[ha:hb]
blk8=blk7.replace('r7','r8').replace('R7','R8').replace('Round 7','Round 8').replace('round 7','round 8')
assert '__R8INTRO__' in blk8
blk7=blk7.replace('<div id="round_r7" role="tabpanel" aria-labelledby="rtab_r7">','<div id="round_r7" role="tabpanel" aria-labelledby="rtab_r7" hidden>',1)
assert ' hidden>' in blk7[:120]
h=h[:ha]+blk8+blk7+h[hb:]
old='<button class="tab" role="tab" type="button" id="rtab_r7" aria-selected="true" aria-controls="round_r7">Round 7, 1 Dec</button>'
assert old in h
h=h.replace(old,'<button class="tab" role="tab" type="button" id="rtab_r8" aria-selected="true" aria-controls="round_r8">Round 8, 1 Dec</button>\n<button class="tab" role="tab" type="button" id="rtab_r7" aria-selected="false" aria-controls="round_r7">r7, 1 Dec</button>')
h=h.replace("['r7','r6','r5','dz','r4','r3'].forEach","['r8','r7','r6','r5','dz','r4','r3'].forEach")
h=h.replace("$('rtab_r7').addEventListener('click',()=>showRound('r7'));","$('rtab_r8').addEventListener('click',()=>showRound('r8'));\n$('rtab_r7').addEventListener('click',()=>showRound('r7'));")
a=h.index('<script>\n(function(){\nconst ASSETS = __R7ASSETS__'); b=h.index('</script>',a)+len('</script>')
s8=h[a:b].replace('r7','r8').replace('R7','R8').replace('round 8.','round 9.')
assert '__R8EPS__' in s8
h=h[:a]+s8+'\n\n'+h[a:]
open(HERE+'tmpl9.html','w').write(h)
print(sorted(set(re.findall(r'__[A-Z0-9]+__',h))))
