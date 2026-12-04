# ca06 re-gate fixes (branch fix/ca06-regate)
Done: new local tell new_number_claims_known (flagChips/tellStrings/skillNames, chipsOmit on other 5 items) on ca06 + defend twin; step-away cue names the west wall; locked aim parking_notice_aim/task read_parking_notice (unlock on episode_step_away, complete on kit_ca06_done, skip at debrief), mappings appended last on Chidi; conceptPanel gated on kit_key_caught !== true; "no new permit scheme" reworded; "email" -> "message" in ca06 briefs.
Left: 76% vs stored 100, pretext clears permit slot, no QR outcome for Kaylee, "caught 0 of 1" (engine string, debrief-view.js weakestTell template).

## Update (context stop)
Kit-generated shells: ca06 attacker is kit-patched (office_kits/tarrowby_logistics.json set piece ca06_notice now carries the unlockTask/completeTask/skipTask mappings; ledger resynced); the defend twin is generated from awareness/e6/defend.json (edited there and in the shell). test_proof5.py passes (OK). Validator --strict-social: 0 errors on both. Mapping drift: 0 failures.
Final text:
- Tick: "Someone I know is texting from a number I haven't saved" (id new_number_claims_known; only offered on the Dermot text, chipsOmit on the other five).
- Cue: "Go and read the parking notice on the west wall of this training room, by the notice board. Someone may ask you something. Your place on the kiosk is saved."
- Objective: aim "The parking notice" / task "Read the parking notice on the west wall of the training room" (unlocked at step-away, completed when Zainab's beat ends, skipped at debrief).
- Panel: "When a code is trusted" (barrier paragraph) only when kit_key_caught !== true; attacker shell has a separate always-on "What one scan is worth".
- Debrief: "Nobody had asked her to renew anything: the code was a sticker stuck on the depot notice."
- Brief: "write one message to depot staff".
TODO for next agent: (1) re-run bin/test-js (earlier background run b2urvfhte was on an older commit; check output), (2) full rails tests under flock, (3) live proof on a free 34xx port with slot c: Dermot tick scores caught; cue + objective on screen; shots to tmp/handover/ca0/build/ca06_regate/proof/, (4) commit, report hash. No Ruby touched, no ink touched (no TTS, no routes needed). Left by design: 76% vs stored 100, pretext clears permit slot, no QR outcome for Kaylee, "caught 0 of 1" is engine copy (debrief-view.js weakestTell/{counts}).

## Session 2 (pre-hash check run, head 81471b0561)
Stopped on failure, per the brief. No code changed. `git merge main`: already up to date (main is an ancestor of 81471b0561).
- bin/test-js: 1302 passed, 2 failed, 1304 total. Failed: social-awareness-fragment-erb-parity.test.mjs (exit 1), social-awareness-office-kit.test.mjs (exit 1). Log: proof/testjs_78cfix.log.
  - fragment-erb-parity, test 7: `strings.brief differs`. frag (awareness/e6/defend.json) says "write one email to depot staff"; erb (scenarios/ca06_texts_and_qr/scenario.json.erb) says "write one message". The "email" -> "message" edit went into the ERB only, not the fragment.
  - office-kit, test 8: `TypeError: Cannot convert undefined or null to object` at test/js/social-awareness-office-kit.test.mjs:283 (Function.keys).
  - office-kit, test 11: `ca06_texts_and_qr: one step-away mapping, on the host` (AssertionError, expected true, actual false).
  - office-kit, test 50: `ca06_texts_and_qr: stepAway text and its own go verb` (AssertionError, expected true, actual false).
- Rails: NOT RUN (stopped after the JS failure).
- Drift: `MAPDRIFT-CHECK 2 scenarios, 0 failures`. Proof5: OK, 3 tests. Validator --strict-social: ca06_texts_and_qr 0 errors (6 warnings); ca06_texts_and_qr_defend 0 errors (8 warnings). Git tree clean after the validator run.
- Live proof: NOT COMPLETED. Keyless server :3420, game 16228 (fresh ca06_texts_and_qr, BE_SPRITE=female_office_worker_v2), driver proof/ca06_regate_driver.mjs under slot c. The driver reached the kiosk brief and the Start button, then the generic advance loop logged no progress over 260 iterations. Triage was never reached, so items a, b and c are untested. Driver needs the attacker-stage selectors (research, write, flip) before it can run. Server stopped, browser closed.
- Next: fix the two JS drifts (fragment copy of "message" and the office-kit step-away/go-verb expectations), re-run bin/test-js, then Rails under tests.lock, then the live proof for a, b, c.
