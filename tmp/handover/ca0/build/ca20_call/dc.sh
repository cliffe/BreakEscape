#!/bin/bash
# dc.sh 'text' : DOM-click the smallest visible element whose text starts with given text
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-call
tmp/handover/ca0/build/ca20_call/ev.sh "const t=$(python3 -c 'import json,sys;print(json.dumps(sys.argv[1]))' "$1"); const els=[...document.querySelectorAll('button,label,li,div,span,a')].filter(e=>e.offsetParent&&e.innerText&&e.innerText.trim().startsWith(t)); els.sort((a,b)=>a.innerText.length-b.innerText.length); if(!els[0]) return 'nomatch'; els[0].click(); return 'clicked '+els[0].tagName"
sleep ${W:-1}
