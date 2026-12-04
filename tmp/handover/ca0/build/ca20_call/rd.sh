#!/bin/bash
# rd.sh : print text of the awareness modal (container around the Next/primary button)
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-call
N=${N:-2500} tmp/handover/ca0/build/ca20_call/ev.sh 'const bs=[...document.querySelectorAll("button")]; const c=bs.find(b=>/Next|Continue|Start|Finish|Open|Make|Done|Close/.test(b.textContent)&&b.offsetParent); if(!c) return "nobtn"; let e=c; for(let i=0;i<8&&e.parentElement;i++){e=e.parentElement; if(e.innerText.length>400) break;} return e.innerText.replace(/\n+/g," | ").slice(0,2400)'
