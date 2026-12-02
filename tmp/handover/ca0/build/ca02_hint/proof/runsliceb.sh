#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca02-hint
for p in "slipdebrief 14847" "maintdebrief 14848" "bothdebrief 14849"; do set -- $p
  /home/cliffe/.cache/ms-playwright-go/1.57.0/node tools/playtest/ca0_proofs/ca08-wiring-proof.mjs $1 $2 3475 tmp/handover/ca0/build/ca02_hint/proof/sliceb_$1 > tmp/handover/ca0/build/ca02_hint/proof/$1.out 2>&1
done
echo finished > tmp/handover/ca0/build/ca02_hint/proof/sliceb.done
