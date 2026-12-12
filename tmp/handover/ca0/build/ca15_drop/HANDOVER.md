# ca15 drop payoff: handover (context limit reached)

Worktree: .claude/worktrees/b-ca15-drop, branch fix/ca15-drop-payoff (from main 8f0a9c674c).
Commits: 58a8f88d77 (scenario, ink, generator, tests, ca15 graph), 81c6139057 (2 new Nilesh clips voiced, old one moved to tmp/delete/).

## Done
1. Drop outcomes: ca15_drop_t_found delay 90s to 60s; new timers ca15_drop_t_end_quiet / _found / _kept (start on ca15_drop_done, hint toast + inventory note for quiet/found); nudge timer now also shows a hint toast naming the open-plan office and "Drop here". Debrief concept panel no longer cites the drop test generically; four conditional "Nilesh's USB drop" panels gated on ca15_drop_given (used / found / nobody / never dropped).
2. Signposting: Nilesh red_stick lines now say "open-plan office next door, kettle or water cooler" and "Open your bag, pick the stick and choose Drop here" (2 new voiced clips 0d02e11b..., 9fbc6d97...; old clip retired). Lost property box has a variant while the drop is open; stick observations and the task title say how. The lost property box is in the training room, the drop must be in open_plan (matches "next door").
3. Habit box: shared aw4 rule overridden for ca15 + ca15_defend only (awareness_deploy.py AWARENESS_RULE_OF_THUMB_OVERRIDES; gen_e8_e17_shells.py passes the episode id; test/js/social-awareness-rule-of-thumb.test.mjs has RULE_OVERRIDES). Generator output verified to match the hand erb for ca15_shadow_it_defend. Pinned ca_pre/post/annual shells untouched.
4. Scoring copy: Swap Shop strings.doneMissLine "...Nothing here is marked."; inbox phishCaughtLabel "Caught in time" -> "Stopped safely" (ca15 and defend, plus e15/defend.json).
5. "Straight to the debrief": stick panels gate on kit_ca15_stick_choice values, which stay '' unless the found-stick scene ran, so no unseen citation (static check only, not live).
Checks run on 58a8f88d77: node ca15-drop-aim-routes (11 pass), rule-of-thumb test (2 pass), validator --strict-social ca15 0 errors; defend 0 errors. wasted ca15: clean after retiring the old clip.

## Not done (next agent)
- Live proof (server :3481 stopped, game 16103 made, nothing driven). Use tools/video/takes/ca15/t11_red_drop_run.mjs + _ca15.mjs helpers (toWorldBeatPanel, launchGame via xvfb-run, slot e: flock $SCR/ca0_browser_e.lock). Show: signposting (Lost property box text, nudge toast after 60s), outcome "nobody found it" toast + note, "never dropped" toast, found/used path. Check the give_item timer notes work live (server may need them known; if not, drop the notes, keep the toasts).
- NOTE: trailer take t11_red_drop_run.mjs waits for /Leave it next door/ (video branch); tell CA0 the line text changed.
- Run: merge main; validator both; bin/test-js; Rails suite under flock; check_mapping_index_drift.rb main; ink routes (maxRun 9) for ca15 (ink changed); OPS_UNCHANGED_RECORD=1 OPS_UNCHANGED_ONLY=ca15_shadow_it node test/js/ops-unchanged-validator.test.mjs if it fails; python3 -I planning_notes/phishing_and_social_engineering/awareness/test_proof5.py; restore other scenarios' graphs.
- npc-dialog-review was a self-check only on the 2 new Nilesh lines (plain, attributed, no variables or directions); not run as the skill.
- Open question: hint toasts are brief (4s); the inventory note is the lasting record.
