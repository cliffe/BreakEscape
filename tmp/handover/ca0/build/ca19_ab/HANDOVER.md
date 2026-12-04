# ca19 A+B build: handover (stopped at the context limit, train A engine and content in, untested beyond node spot checks)

Worktree b-ca-ca19d, branch design/ca19-attacker. Scratch content script: SCR/ca19ab/content.py (beats, montage, strings; rerunnable pieces already applied).

## Done (committed in the WIP commit)
- Engine: `consequence-sandbox.js` reveal mode (Check, chip, why, Better via `{label}` token, tally, finished on last Check, test state phase/mark/better); `episode-model.js` (mark/why in mistakeBeats, revealOn, sandboxMarksOf, sandboxTallyOf, sandboxRecap.right = approved); `debrief-view.js` tally line (reads strings.sandboxTallyLine else strings.sandbox.tally: one source for m1); `episode-runner-minigame.js` passes sandboxTally; CSS chip block.
- Validator (`awareness.rb` mistake_checks reveal rules), schema (reveal, mark, why, sandbox keys, sandboxTallyLine), parity allow-list.
- Content: five beats + montage (M1 fixed: move_to_drive "copied every night, whatever happened to a laptop"; m5 fixed: "the next morning"), strings.sandbox, brief x3 (FULL scenario_brief, FULL strings.brief, defend.json strings.brief), flipHeading "Where they led", defendIntro, chips, teamBadge, concept panel P2 and cost sentence, stepAway copy (names the button; says "Someone may want a word", NOT Darren: the office-kit test forbids ambient first names in social). Edited in FULL, defend.json, full_only.json, and TWIN (chips, teamBadge, flipHeading, cost sentence only; TWIN brief is the defendOnly one, untouched).
- Validator strict-social on FULL: 0 errors. Node: sandbox, dark-skin css, parity, rule-of-thumb, step-away-copy, office-kit tests pass.

## Not done
Train A: new node tests (reveal sandbox cases in social-episode-sandbox.test.mjs; model marks/tally; debrief tally; new test/js/validator-social-sandbox-reveal.test.mjs; css chip case); validator on TWIN; Rails tests; bin/test-js full; docs/video/takes_ca19.md + t03 scripts (Check/Next); live proof 1-5 incl. restart_now+move_to_drive mixed run; commit regenerated ca19 graphs (FULL graph .md changed; restore others).
Train B entire: kit set piece (quayholt_insurance.json, ledger), timers (t_there 12000, t_tail, done/done_out), mappings appended in order bark twin FIRST then asked (m8: drop "copy of ca05" claim), retire index 2 per merrin_sallow shape, PC variants use {condition, value}; ink darren_price_ambient + anjali_rao (lines 8 `tonight` reword: "You got Darren's restart sorted today. That's one more laptop that won't have the hole by tomorrow."; line 10: "...and that delay is what cost claims work that afternoon."); scripts/ink_runtime_check/missions.json Darren entry (m7); step-away: Niamh walk timing + live proof 4 assertion (m4), note that reload mid-walk loses her bark; office-kit test pins at :1045, :1071, :1140, :1145; npc-dialog-review then TTS (ca19 only, tts:wasted, prune to tmp/delete); merge main; full suite list in brief.

## Gotchas
- I ran a path-less `git reset -q` once after a `git add` (unstaged only, nothing lost). Don't repeat.
- Full-suite proof hash not yet recorded; no live proofs run; no server started.

## Update 2 (agent 2, 4 Dec): train A tests and takes done, live proof and suites NOT done

Commit 2b9f159920 on design/ca19-attacker (on top of 3c73696779).

Done:
- Node tests added and green: reveal cases (8) plus model (marks, tally, recap, post-flip tally) plus debrief tally line in `test/js/social-episode-sandbox.test.mjs` (30 pass); new `test/js/validator-social-sandbox-reveal.test.mjs` (14 pass, uses clean_mistake.json mutated into a reveal episode); chip case in `test/js/sandbox-dark-skin-css.test.mjs` (13 pass). No new JS imports, so no harness copy list changes.
- Engine tweak: `getTestState().sandbox.better` is now the approved LABEL (plan wording), the panel line is built from the `better` string separately.
- Validator `--strict-social` on TWIN (_defend) and FULL: 0 errors, 10 warnings each (all pre-existing kit ink warnings). Working tree stayed clean (graphs unchanged by the run).
- `docs/video/takes_ca19.md` t03 row rewritten for five beats, Check/Next, "Where they led"; `t03_choices_reveal.mjs` and `t03c_choices_narrow.mjs` edited (helpers check()/pass(); fake_update card hidden; new trim sentence). t03b imports t03. NOT re-run (VID2 re-shoots); the "Better:" line now shows the answer in filmed frames.

Not done (next agent):
1. Live proofs (plan 3.6 items 1-5 plus a restart_now + move_to_drive mixed run). Design: keyless server on a free port 3470-3479 via `tools/playtest/start-keyless-server.sh <port>`; fresh games with `BE_SPRITE=female_office_worker_v2 tools/playtest/new-game.sh ca19_malware_and_updates` (twin: ca19_malware_and_updates_defend); driver pattern from `tools/playtest/ca0_proofs/ca16-full-x-proof.mjs` + `_pl.mjs` `launch()`; kiosk id `training_kiosk`; sandbox selectors `.epr-sbx-radio`, `.epr-sbx-check`, `.epr-sbx-next`, `.epr-sbx-chip`, `.epr-sbx-better`, `.epr-sbx-tally`, `window.MinigameFramework.currentMinigame.getTestState().sandbox` (phase/mark/better). Plan: G1 mixed run + mid-reveal close/reopen (back to beat 1) + reload after flip + inbox + debrief count matches; G2 all-safe with restart_tonight (5/0/0, absent from recap) and a real Esc after the last Check (flip next); G3 restart_now+leave_on_desktop; G4 postpone+move_to_drive; G5 restart_now+move_to_drive with others unsafe (read the montage lines for truth); G6 twin (no count line). Wrap in `flock $SCR/ca0_browser_d.lock`, session close, stop own server by PID. Evidence to `tmp/handover/ca0/build/ca19_ab/proof_a/`.
2. Commit ca19 graphs (none changed by validator now; the WIP commit already holds the FULL graph .md).
3. Merge main, then bin/test-js, Rails full suite (flock tests.lock, BE_TEST_WORKERS=8), `ruby tools/check_mapping_index_drift.rb main`, rubocop on scripts/validate_social/awareness.rb, `python3 -I planning_notes/phishing_and_social_engineering/awareness/test_proof5.py`. Record the hash the suites ran on.

## Update 3 (agent 3, 4 Dec): train B built (steps 0-5 done), review/TTS/proof/suites pending
- 0: restart_now montage line now "Yours had restarted, so that hole was shut." (FULL erb and e19/full_only.json; twin has no montage). Commit 2d4d3eb2e7.
- 1: kit set piece in quayholt_insurance.json (t_there, t_tail, t_done; bark twin first, then asked; retired index 2; PC variants), merged into FULL + ledger via apply_training_room.py --kit (no --rebuild-ledger needed). Shell timers reordered by hand to match the export (the tool keeps shell order; the kit test compares order).
- 2: ink in darren_price_ambient.ink and anjali_rao.ink (lines 8 and 10 reworded per R4). Twin Anjali untouched.
- 3: scripts/ink_runtime_check/ca19_routes (route.js copied from ca16, r1-r9) and a Darren stub in missions.json. tools/run-ink-routes.sh: all pass.
- 5: office-kit test pins updated (W3 shape test, notice-states test, allowed globals). Fixture pins file untouched.
- Left: Niamh walk-timing check (item 4) in the live proof, dialog review, TTS, live proof, merge main + suites.

## Update 3, stop note (context limit ~165k)
Commits on design/ca19-attacker: 2d4d3eb2e7 (item 0), kit set piece commit, 51a45cbba8 (ink, routes, missions.json stub), da4aa1ffcc (test pins + this note). Head after note commit is the latest.
Verified: tools/run-ink-routes.sh 628 routes 0 failed (incl. new ca19_routes r1-r9); social-awareness-office-kit.test.mjs 90 pass; step-away-copy 2 pass; AW test_office_kit/test_kit_ledger/test_office_kit_caught_verdicts exit 0; check_mapping_index_drift.rb main 0 failures (re-run at the end); dialoguelint ca19 and _office_kit: no findings; loopcheck Darren clean.
Item 6 (npc-dialog-review): skill loaded, lint/loopcheck clean, judgement pass NOT written up. My own read of the 10 lines: dialect question stands. Darren is Bristol/West Country: "Champion" is Northern, suggest "Lovely. Monday it is." (keep #delivery: relieved); "I've the quarterly claims open" suggest "I've got the quarterly claims open" (changes bark text in the kit JSON AND the ink ask line; keep them identical, re-run apply_training_room.py --kit into scratch, copy scenario + ledger back, reorder shell timers if the tool reorders, rerun kit test). No P-pattern strong finding otherwise. Anjali line 9 "what they look for": "they" has no antecedent in-room; consider "exactly what the crew looks for".
Not done: apply review fixes; TTS (ca19 only; tts:wasted clean; orphans to tmp/delete/); live proof (item 7, incl. Niamh bark before Darren ask assertion; note a reload mid-walk loses her bark, once-only patrolOverride); step 8 (merge main, validator --strict-social ca19 + twin, bin/test-js, Rails full suite, drift check, ink routes, rubocop on touched Ruby (none touched so far), test_proof5.py, commit ca19 graphs / restore others).
Gotcha: _kitKey is stripped in the shell; tests identify ca19 records by content/index (twin 4, asked 5, conv-closed 6, choice->done 7, done->silent 8, rearm 9-11). Shell timers order must equal export order (t_there, t_tail, t_done, t_done_out).

## Update 4 (agent 4, 4 Dec): dialogue review applied, ca19 voiced
- Review: DIALOG_REVIEW.md. Fixes: "Champion" -> "Lovely. Monday it is."; "I've the quarterly claims open" -> "I've got the quarterly claims open" (kit JSON, kit ink, FULL scenario via apply_training_room.py --kit into scratch, ledger hashes copied back, ca19_routes r4 pin); Anjali 9 -> "A laptop left waiting is exactly what attackers look for, so I'll have a word." Shell timer order was unchanged by the tool.
- Tests after fixes: social-awareness-office-kit 90 pass; run-ink-routes 628 routes 0 failed; AW test_office_kit and test_kit_ledger exit 0; dialoguelint ca19 + _office_kit only pre-existing exit-no-reply warnings.
- TTS: ca19_malware_and_updates 10 new clips (durations 2.4-8.8 s), twin ca19_malware_and_updates_defend 7 new clips (Darren's lines). tts:wasted 0 unrequested on both. Two superseded clips moved to tmp/delete/ca19_tts_orphans/ (removal staged).
- Still open: live proof (item 7 incl. Niamh walk timing), step 8 (merge main, validator --strict-social, bin/test-js, Rails full suite, drift check, rubocop, test_proof5.py, graphs). Re-run old stale tests at that point; no suites run here beyond the above.

## Update 5 (agent 5, 4 Dec): main merged, proof_b done, item 8 suites NOT run
- Merged main clean: 752154f4dd (no ca19 file conflicts). Server :3471 started and stopped by PID (cmdline/cwd/parent checked); sessions closed.
- Proof B: `proof_b/ca19-proofb.mjs <gid> 3471 <out> monday|now|ignore`, run through `flock ca0_browser_d.lock`, fresh games 16217 / 16221 / 16223, BE_SPRITE=female_office_worker_v2. Evidence `proof_b/{monday,now,ignore}_result.json` plus shots. First monday run (gid 16216, script assertion bug on "Better" for marks that are 'shut') kept out of the tree.
- Per-beat reveal (all three runs): chip, why, "Better: {label}" only when mark is partly/open (better line matches `sandbox.better`), none when mark is shut; tally only after the 5th Check ("Your afternoon..."). PASS x5 per run.
- Niamh walk (item 4): no change needed. Out -> bark ("IT have taken mine offline...") +0.2 to 0.3 s after the out flag is seen; npc_arrived sets kit_ca19_there within ~0.5 s (she walks about 12-20 px to her post; 12 s t_there is only the fallback). Darren's bark lands 4.5 s later (6.2-6.3 s), asked flag at 6.3-6.7 s. Niamh bark is before Darren's bark in all three runs. Kit/scenario untouched, so no kit re-apply was needed.
- Routes: monday -> choice monday at +17.1 s (my talk), done same instant ("Lovely. Monday it is." voiced); now -> "Fair enough. Saving now." voiced, choice now, done; ignore -> t_tail silent at +51.7 s (45 s after asked), done +55.8 s (4 s after choice), before t_done 65 s. Darren after: "Still says restart pending..." (monday, silent) and "Restarted, and the updates are in..." (now).
- Anjali follow-up: monday/ignore "Darren's still waiting on his restart. A laptop left waiting is exactly what attackers look for, so I'll have a word."; now "You got Darren's restart sorted today..."; each once, then the closing line.
- Montage (flip, "Where they led", restart beat): postpone_again "Friday morning came before your restart did...Yours was one of them."; restart_now "Yours had restarted, so that hole was shut."; restart_tonight "Your laptop restarted that evening and the update went in...yours didn't have it." Text in `montageText` of each result, shots `*_flip.png`, `*_flip_bottom.png`.
- TTS: every POST /tts 200 (9, 9, 7 in the three runs; 34 incl. the dropped first run); keyless log has 34 `Started POST .../tts`, 8938 Completed all 200, none 4xx/5xx; no generation lines (only the boot warning). Pairing is by request count: Rails log has no request id, so I could not pair strictly one by one, and Started/Completed totals differ by 1 (the unfinished GET at kill time).
- Not applicable: debrief does not auto-open after the set piece (ca19 has no resumeOnDone, unlike ca16), so the debrief is reopened from the kiosk; the script records this as INFO.
- Item 8 status: `ruby tools/check_mapping_index_drift.rb main` 0 failures (2 scenarios); `tools/run-ink-routes.sh` 628 routes, 0 failed. Both on 752154f4dd + untracked proof files. STILL TO RUN on one commit (the commit holding this note): validator --strict-social on ca19 and ca19_malware_and_updates_defend; bin/test-js; full Rails suite under tests.lock (BE_TEST_WORKERS=8); test_proof5.py; rubocop (no Ruby touched on this branch since main); tts:wasted 0 on both; commit ca19 graphs, restore others. The next agent should record the hash these ran on.

## Update 6 (CA0 check agent, 4 Dec): proof C passed, suites stopped at ask-cue

Code commit the checks ran on: 67ca0912ec (main already an ancestor, `git merge main` said "Already up to date"). No code or graph changes; the validator regenerated both ca19 dungeon graphs byte-identical, so nothing to commit for them.

Proof C ("Check the two workstations", route `now`): PASS. Server :3472 (keyless, started and stopped by PID 2374586, cwd checked), fresh game 16224, BE_SPRITE=female_office_worker_v2, throttleFps(20), run under `flock ca0_browser_d.lock`. Script `proof_c/ca19-proofc.mjs` is proof_b's script copied unchanged.
- Step-away button "Check the two workstations" clicked; the panel reached and the text read "Step away from the kiosk... Press \"Check the two workstations\"".
- Niamh's bark at 2.5 s, Darren's ask at 7.2 s, choice `now` at 21.5 s, `kit_ca19_done` true; Anjali follow-up and the closing line seen; Darren "Restarted, and the updates are in."
- Server log: 2234 `Completed 200 OK`, 0 4xx/5xx; 9 POST /tts, all 200. Page errors: none.
- Shots in proof_c/: now_step_away_panel, now_ask_cue, now_flip, now_flip_bottom, now_debrief_1, now_debrief_end, now_after_done, now_darren_choices, now_darren_reply, now_anjali_line1, 2, 3, 5, 6, now_walk_2, now_walk_10, now_beat1_checked, now_beat5_checked. Result: now_result.json. Log: run_now.log.
- The debrief did not auto-open (ca19 has no resumeOnDone); the script records this as INFO.

Suites on 67ca0912ec, run in order:
- validate_scenario.rb --strict-social, ca19_malware_and_updates: exit 0, "Result: 0 errors (0 known), 10 warnings".
- validate_scenario.rb --strict-social, ca19_malware_and_updates_defend: exit 0, "Result: 0 errors (0 known), 12 warnings".
- bin/test-js: FAILED. "Files: 1304 passed, 1 failed, 1305 total. Failed: ask-cue.test.mjs". Three subtests fail, all with the same cause: `test/js/ask-cue.test.mjs` pins 12 scenarios with a step-away reply timer (lines 155, 366, 431, `assert.equal(n, 12)`), and this branch finds 13. The 13th is ca19_malware_and_updates. Main's copy of that scenario has no `_asked` timer, so this branch adds one (kit_ca19_t_tail, kit_ca19_t_done). The pin is stale. Failing subtests: "every shell with a step-away reply timer" ("found 13 step-away reply timers"), "every step-away shell: backstop from out..." ("checked 13 shells"), and "backstop: an ask held for 100+ s..." (13 !== 12, line 431). Full log: proof_c/suites/test-js.log; solo rerun: proof_c/suites/ask-cue.solo.log.
- bin/rails test: NOT RUN (stopped on the test-js failure, as the brief says).
- ruby tools/check_mapping_index_drift.rb main: NOT RUN.
- tools/run-ink-routes.sh: NOT RUN.
- test_proof5.py: NOT RUN.
- tts:wasted for ca19_malware_and_updates and _defend: NOT RUN.

To clear the failure, either update the pin in test/js/ask-cue.test.mjs from 12 to 13 (after checking that the new ca19 step-away ask is meant to be a shell) or give ca19 a different shape. That is a code change, so it goes to the owner or the next agent, not this check. After it is fixed, rerun bin/test-js, then the rest of the list on the new commit.

The tmp/ proof files and this note were committed afterwards as a tmp-only commit (no code change).

## Update 7 (CA0 check agent, 4 Dec): suites on 0769a52b19 FAILED (rails, drift); no code changed

Merge: `git merge main` on 65d37be069 created merge commit 0769a52b19 (main brought in many other scenarios; no ca19 scenario file changed in the merge). The suites ran on 0769a52b19. Logs: tmp/handover/ca0/build/ca19_ab/proof_c/suites2/.

- bin/test-js: PASS. "Files: 1309 passed, 0 failed, 1309 total". The ask-cue pin now passes.
- bin/rails test (BE_TEST_WORKERS=8, under tests.lock): FAIL. "7291 runs, 231207 assertions, 2 failures, 0 errors, 6 skips". The failures are `OpsCrackScenarioTest#test_mapping_indexes_have_not_drifted` and `DemoOpsPasswordsScenarioTest#test_mapping_indexes_have_not_drifted`, both reporting the same three lines:
  MAPDRIFT scenarios/ca08_after_the_click/scenario.json.erb anjali_rao base[13]=global_variable_changed:kit_ca08_reported head[13]=(missing)
  MAPDRIFT scenarios/ca16_insider_risk/scenario.json.erb anjali_rao base[83]=global_variable_changed:ca16_w1_done head[83]=(missing)
  MAPDRIFT scenarios/ca16_insider_risk/scenario.json.erb anjali_rao base[84]=global_variable_changed:ca16_w2_done head[84]=(missing)
  MAPDRIFT-CHECK 7 scenarios, 3 failures
- ruby tools/check_mapping_index_drift.rb main: FAIL, exit 1, same three MAPDRIFT lines.
- tools/run-ink-routes.sh: PASS. "ink-routes exit 0: 634 routes, 0 failed".
- test_proof5.py: PASS (OK, exit 0).
- tts:wasted ca19_malware_and_updates: PASS. "Total: 0 unrequested of 74 current-model clips. Nothing was deleted."
- tts:wasted ca19_malware_and_updates_defend: PASS. "Total: 0 unrequested of 67 current-model clips. Nothing was deleted."
- validate_scenario.rb --strict-social --no-graph, ca19_malware_and_updates: PASS. "Result: 0 errors (0 known), 10 warnings".
- validate_scenario.rb --strict-social --no-graph, ca19_malware_and_updates_defend: PASS. "Result: 0 errors (0 known), 12 warnings".

Not done: the brief says to stop on a failed check, so no fix was attempted. Cause not traced. The branch does not edit ca08 or ca16 (the pre-merge branch diff touches neither file). The drift tool reads the three anjali_rao mappings as present in the base and missing at head. Whether main's ca08/ca16 content or the merge itself dropped them is for the owner or the next agent to decide. The fix would be a code change, so it is not made here.

Next step for whoever picks this up: resolve the ca08/ca16 mapping drift, then rerun the rails suite and the drift check on the new commit, plus the rest of the list.
