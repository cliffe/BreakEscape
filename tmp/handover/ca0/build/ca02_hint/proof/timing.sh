#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca02-hint
PROOF=tmp/handover/ca0/build/ca02_hint/proof
echo "== suite $1 $(git rev-parse --short HEAD) $(date -Is)" >> $PROOF/test-js-timing.txt
/usr/bin/time -a -o $PROOF/test-js-timing.txt -f 'suite %e s' env MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j 8 > $PROOF/suite-$1.out 2>&1
echo "== per-file $1" >> $PROOF/test-js-timing.txt
for f in social-d227-trims social-engine-r5 social-fun-engine social-engine-ux1 social-genuine-feedback social-role-swap social-triage-starter social-triage-weakest social-triage-choice social-privacy-panel; do
  /usr/bin/time -a -o $PROOF/test-js-timing.txt -f "$f %e s" node test/js/$f.test.mjs > /dev/null 2>&1
done
echo done >> $PROOF/test-js-timing.txt
