#!/bin/bash
# Serial online rebuild (manifest writes aren't safe in parallel). Log per key.
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-anim-qa
L=tmp/handover/anim-qa/rebuild
mkdir -p $L
for k in $(cat tmp/handover/anim-qa/rebuild.keys); do
  [ -f $L/$k.done ] && continue
  if timeout 900 python3 tools/pixellab_pipeline.py import $k --force > $L/$k.log 2>&1; then
    python3 tmp/handover/anim-qa/atlas_diff.py $k > $L/$k.diff 2>&1; echo "$k ok diff_exit=$?" >> $L/summary.txt
  else
    echo "$k IMPORT-FAILED $(tail -2 $L/$k.log | tr '\n' ' ')" >> $L/summary.txt
  fi
  touch $L/$k.done
done
echo ALL-DONE >> $L/summary.txt
