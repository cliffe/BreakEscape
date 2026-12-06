#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-call
SUB="$1" python3 - <<'PY'
import os,json,subprocess
sub=os.environ['SUB']
o=subprocess.run(['tools/playtest/cmd.sh','1','{"cmd":"mg","action":"getState"}'],capture_output=True,text=True).stdout
r=json.loads(o)['result']
print('CONTROLS',[c['label'].replace('\n',' ')[:50] for c in r['controls']][:14])
for c in r['controls']:
    L=c['label'].replace('\n',' ')
    if sub in L:
        o=subprocess.run(['tools/playtest/cmd.sh','1',json.dumps({'cmd':'mg','action':'clickControl','args':[c['label']]})],capture_output=True,text=True).stdout; print('CLICK',o[:120]); break
else: print('NOMATCH')
PY
sleep ${W:-2}
