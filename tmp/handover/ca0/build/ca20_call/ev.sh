#!/bin/bash
# ev.sh '<js expression body returning value>'
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca20-call
python3 - "$1" <<'PY'
import sys,json,subprocess
fn="() => { "+sys.argv[1]+" }"
o=subprocess.run(['tools/playtest/cmd.sh','1',json.dumps({'cmd':'eval','fn':fn}),'60'],capture_output=True,text=True).stdout
print(o[:int(__import__('os').environ.get('N','1500'))])
PY
