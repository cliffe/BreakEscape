#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-call
N=${N:-3500} tmp/handover/ca0/build/ca20_call/ev.sh 'const bs=[...document.querySelectorAll("button")].filter(b=>b.offsetParent&&b.textContent.trim()); let best=""; for(const b of bs){let e=b; for(let i=0;i<9&&e.parentElement;i++){e=e.parentElement; if(e.innerText.length>350) break;} if(e.innerText.length>best.length&&e.innerText.length<6000) best=e.innerText;} return best.replace(/\n+/g," | ").slice(0,3300)'
