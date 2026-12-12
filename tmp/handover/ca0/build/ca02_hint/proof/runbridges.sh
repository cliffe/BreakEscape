#!/bin/bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca02-hint
NODE=/home/cliffe/.cache/ms-playwright-go/1.57.0/node; PORT=3475; PROOF=tmp/handover/ca0/build/ca02_hint/proof
run() { n=$1; g=$2; timeout 900 $NODE .claude/skills/playtest-scenario/scripts/playtest-session.js --url http://127.0.0.1:$PORT/break_escape/games/$g --headless true --log $PROOF/$n.log < tools/playtest/se/bridge-$n.jsonl > $PROOF/$n.out 2> $PROOF/$n.err; $NODE tools/playtest/se/check-bridge.mjs --expect tools/playtest/se/bridge-$n.jsonl $PROOF/$n.log > $PROOF/$n.check; }
run p7-episode 14845
run e2-full 14846
echo finished > $PROOF/bridges.done
