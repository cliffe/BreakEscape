#!/bin/bash
# Usage: rebuild2.sh <group-number> <key>...  Serial online rebuild + atlas_diff vs sweep-2 base 54763fd82.
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-anim-qa
g=$1; shift; L=tmp/handover/anim-qa/sweep2/rebuild-g$g; mkdir -p $L
for k in "$@"; do
  [ -f $L/$k.done ] && continue
  if timeout 900 python3 tools/pixellab_pipeline.py import $k --force > $L/$k.log 2>&1; then
    python3 tmp/handover/anim-qa/atlas_diff.py $k 54763fd82 > $L/$k.diff 2>&1; echo "$k ok diff_exit=$?" >> $L/summary.txt
  else echo "$k IMPORT-FAILED $(tail -2 $L/$k.log | tr '\n' ' ')" >> $L/summary.txt; fi
  touch $L/$k.done
done
echo DONE >> $L/summary.txt
