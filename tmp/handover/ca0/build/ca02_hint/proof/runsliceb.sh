#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca02-hint
W=tools/playtest/ca0_proofs/ca08-wiring-proof.mjs
for p in "slipdebrief 14847" "maintdebrief 14848" "bothdebrief 14849"; do set -- $p
  for s in play rest defend $1; do
    echo "== $s" >> tmp/handover/ca0/build/ca02_hint/proof/$1.chain
    /home/cliffe/.cache/ms-playwright-go/1.57.0/node $W $s $2 3475 tmp/handover/ca0/build/ca02_hint/proof/sliceb_$1/$s > tmp/handover/ca0/build/ca02_hint/proof/$1.$s.out 2>&1
  done
done
echo finished > tmp/handover/ca0/build/ca02_hint/proof/sliceb.done
