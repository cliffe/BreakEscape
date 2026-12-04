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
