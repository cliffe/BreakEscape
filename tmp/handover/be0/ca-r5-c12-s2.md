# CA R5 C12 handover (session 2)

Worktree .claude/worktrees/b-ca-r5-c12, branch fix/ca-r5-c12, port 3467 (server stopped by PID). Merged main (4a1953ebd8).

## Checks (GREEN)
- bin/test-js first run: 1343 passed, 2 failed. Both fixed: ca20-attacker-morning-routes (test assumed the last 5 Zainab mappings; now index 31 + new bark last, length 37) and ops-unchanged-validator (re-recorded ca20 fixture, lint count +1 from the new Lorna line). Both now pass individually (10/10 and 17/17). Re-run bin/test-js once more for a clean total.
- test_proof5.py OK (3 tests), ca20 ink routes r1-r12 all met, validator attack 0 errors/23 warns, defend 0/10, mapping drift 0 failures, social-awareness-office-kit.test.mjs 90 pass 0 fail.

## Live proof (tmp/handover/be0/ca-r5-c12/, fresh games 16772, 16780, 16797)
- DONE: plant-hide bark on device_hidden (p1_03, part1_result.json barkInDom true); sticky Start row (position sticky, in view at 800px and 560px high, p1_05/p1_06); café accent ("Mission Updated: The café day", "Work the café day", p4_objectives_accent, part4_result.json); trap_reasoning question line shown with 3 choices (p2_03 / part2_result.json bodyAfter; it waits until the rogue-AP console is closed).
- NOT DONE: hotspot "Joined" mark and both M1 call paths. Blockers: interact('player_laptop') returned still-out-of-range (distance 155, aim shared with cafe_hospital_chai...; try moveToNear/ walking by hand, or wifiPanel.open() via window.__test.wifiPanel.open then click li[data-extra-id]); Lorna's ring (ca20_call_due written true in 16797 but the onceOnly ring was consumed with no browser answer, owed=false, pick=''). Use a fresh game: seed trap_done, go to café via kiosk, then write ca20_call_due true and answer the ringer (window.phoneRinger), or open phone > Lorna Easton after the ring.
- Drivers: tools/playtest/ca0_proofs/ca20-c12-part1..5.mjs (part1 fresh game; part2 fresh; part3/4/5 continue game 16797).
