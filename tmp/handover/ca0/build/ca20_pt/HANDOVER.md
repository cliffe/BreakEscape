# ca20 persona fixes: handover (worktree b-ca20-pt, branch fix/ca20-pt-priya)

## Done (committed bd705ba0c plus the follow-up commit)
1. "Where it led": facts. ca20_wifi_pick/ca20_call_pick/ca20_laptop_pick default to "" and are set only in the cafe
   (scenario.json.erb ~810-816, 952-960; call_back on an unanswered ring is the SAFE value). No unsafe value is set without
   play. The real bug: episode-model.js montageProps stood in the unsafe line for an unreached world beat, shown without the
   "Your call" tag but worded as the player's act. Fix: strings.flipMontageUnplayed[beatId] (cafe_wifi, cafe_call,
   mind_laptop) says plainly it was not reached, then what the unsafe choice would have led to; engine marks beat
   unplayed:true; flip-view.js tags it "Not reached"; CSS .aw-montage-unplayed (dashed 2px border). Played beats keep
   "Your call". Scoped to beats with world.optionGlobal (only ca20 uses it). Schema: scripts/scenario-schema.json
   gained flipMontageUnplayed. Unit test added in test/js/episode-model-world-beats.test.mjs.
2. Haverbridge: key-card sleeve cue in venueNote, a note on the Guest network, perFlagNote and reportReply updated, in both
   ca20_remote_and_mobile_working and _defend scenario.json.erb. Verdict (phish) unchanged.
5. "exercise": kiosk observations (2) now "Tarrowby's remote-working training"; defend brief/scopeNote "training day";
   strings.finished override in both scenarios (engine default FINISHED_TEXT left alone). Spoken line changed (NOT voiced):
   zainab_hussain.ink line 79: was "Welcome to the Tarrowby exercise. I'm out of the office more than I'm in it, so this one's close to my heart."
   now "Welcome to Tarrowby's remote-working training. I'm out of the office more than I'm in it, so this one's close to my heart."
   ink routes r1/r2/r3 updated ("Welcome to Tarrowby"). Ink compiled.

## Checks already run (on the pre-handover tree)
validator ca20 0 errors, defend 0 errors; mapping drift 0 failures; ink routes 610/0 failed; episode-model tests 7/7.

## Not done
- 3 selected state: code ALREADY has .epr-sbx-picked + checked radio (consequence-sandbox.js ~110, episode-runner.css 218-224).
  Priya's shot 02_choices.png was taken BEFORE picking on choice 2, so the claim may be false. Needs live check with a real
  click; if weak, strengthen (bigger tick/"Chosen" word, 2px borders, no radius) and add a test.
- 4 espresso: dispensers.js already toasts takenMessage (success, 2500 ms) and coffee is a consumable from inventory. Check live
  whether the toast shows in ca20 cafe (qdc_espresso, cafe_espresso id); if not, find why. No code change yet.
- Live proofs (screenshots to tmp/handover/ca0/build/ca20_pt/proof/): kiosk-only run, cafe-reached run, Haverbridge item,
  selected state, espresso. A game 15291 on port 3480 exists (fresh, unused past boot); server 3480 stopped, browser closed.
  Browser lock b was held by another agent; wait for it (flock) before opening. Drive via tools/playtest/session-start.sh +
  cmd.sh (see pt_ca20/s.sh, pick.sh in scratchpad).
- Full bin/test-js, full Rails tests (flock tmp/tests.lock, BE_TEST_WORKERS=8), rubocop (no Ruby touched), merge main again.
- test/fixtures/files/ops_unchanged/core_ca20_*.json contain the old Haverbridge text: a Rails test may need these
  regenerated or may fail; check when the full suite runs.
- Commit defend dungeon_graph.{html,md} (changed by validator, defend is my scenario).

## Update (live proof round, merged main 54763fd82)
- Merged main cleanly. ops_unchanged core_ca20_*.json left UNCHANGED on purpose: each fixture embeds its own scenario snapshot,
  replay passes (4 runs, 0 failures), and a recapture also pulls in unrelated drift (cafe_open etc.), so it is not just the
  Haverbridge text. Never recapture to make a diff pass.
- Live proof (port 3490, lock a, games 15299, 15305 abandoned, 15307 seed-only, 15312), screenshots in proof/:
  a2 kiosk-only "Not reached" x3, no "Your call" on those; b1 laptop beat "Your call" after a real lock-and-walk in the cafe
  (seeded --start-room cafe --set ca20_cafe_open=true --carry-npc zainab_hussain; exercised, not earned);
  c1/c3 Haverbridge key-card cue and Report feedback; d1/d2 selected state (gold 2px border, filled tick, Next choice lit):
  already strong, no change; e1/e2 espresso: toast "You pour a coffee.", Coffee in inventory, drink plays item_interact_1 then
  drink_gulp, toast "You drink the coffee.": works, no change.
- No code changes in this round. No spoken line changed beyond zainab_hussain line 79 (approved, not voiced).

## Update 2 (pre-hash checks)
- Full bin/test-js on first pass found 2 real failures from my Haverbridge edit; fixed in f248b2fc3: E20 fragment
  (planning_notes/.../e20/defend.json) now carries the key-card copy; erb-only allow-list gained flipMontageUnplayed and finished;
  ops-unchanged validator hash for ca20 defend re-recorded (ONLY that scenario). bin/test-js on f248b2fc3: 1227 passed, 0 failed.
- validator ca20 0 errors, defend 0 errors, git status clean after; mapping drift 0 failures; ink routes 610 routes 0 failed; no Ruby touched (rubocop n/a).
- OPEN: full Rails suite on f248b2fc3 is queued behind other agents on tmp/tests.lock. Background job writes
  SCR/r8pt/rails.log and SCR/r8pt/done.txt ("rails exit N"); suite_hash.txt holds the hash. Re-run if the log shows failures:
  flock tmp/tests.lock env BE_TEST_WORKERS=8 bin/rails test (BUNDLE_PATH/RBENV_VERSION set).
  SCR=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad
