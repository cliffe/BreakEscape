# CA R5 C5 session 4 handover (verification; stopped at the ~150k context guard)

Worktree .claude/worktrees/b-ca-r5-c5, branch fix/ca-r5-c5, port 3452 (server STILL RUNNING, PID in test/dummy/tmp/pids/server-3452.pid; kill by that PID at the end).
HEAD at handover: see `git log -1` (merge of main 9d6fb60a0c, then 5b4d173d6b test commit, then this note's commit).

## Done and green
- Merged main (clean, 9d6fb60a0c).
- bin/test-js: Files: 1345 passed, 0 failed (run before my new test; the new test passes alone, 20/20).
- Added test `replay.noBlame` to test/js/takeover-clock-scene.test.mjs (rendered when set, after heading and before log, absent when not, textContent only, non-string ignored). Commit 5b4d173d6b.
- test_proof5.py OK (3 tests). proof5.py: 0 differences from HEAD (137 files).
- check_mapping_index_drift.rb main: 4 scenarios, 0 failures.
- Validator --no-graph: ca00 0 errors/17 warn, ca08 0/15, ca08_defend 0/12, ca10 0/8, ca10_defend 0/12.
- inklecate compile of darren_price_ambient.ink: output identical to committed .json.
- Live ca00 PROVED: s4/ca00/01_greeting_choices.png, 02_anjali_reply.png (game 16665; both choices show, "worried" pick gives the new Anjali reply). driver s4/drv_ca00.mjs.
- Live ca08 (game 16666, key_caught branch) PROVED: noBlame opener shows above the replay both on the opening replay and after the pick (s4/ca08_caught_part1/01_seat_opening_noblame.png, 02_seat_after_pick_noblame.png; DOM order heading, noblame, prompt, log). Darren chat opens on topic: "My account was being used against me, and you flagged it fast..." (s4/ca08_caught_chat.out, shots in s4/ca08_caught_chat/). NOTE the real id is kit_darren_price.

## NOT done
1. ca08 Darren BARK on screen: on 16666 the first run missed it (poll started after it vanished, and no observer). drv_ca08.mjs now installs a MutationObserver (window.__barkSeen) and records it. Fresh game 16708 (ca08, sprite pinned) is ready: run the full flow
   `cd <worktree>; BRANCH=other BE_SPRITE=female_office_worker_v2 node tmp/handover/be0/ca-r5-c5/s4/drv_ca08.mjs 16708 3452 tmp/handover/be0/ca-r5-c5/s4/ca08_other > s4/ca08_other.out` (run in background, ~6 min; the game takes ~100 s to boot).
   This plays the hour, defend with "Sign-in prompt" = trust (so kit_key_caught stays false), presses "Check the workstation", then records the bark and opens Darren's chat. Expect the other-branch line "My account had someone else in it after a click..." and the bark "My screen's locked me out. If someone's in my account, I'm reporting it now." Note: driver skips the "Say it out loud" beat with "Skip this part". If the Darren chat opener does not follow the key_caught switch, check that trust really left kit_key_caught false (print G()).
2. ca10 live proofs (no driver written yet; fresh game 16667 exists, sprite pinned): (a) the step-away panel after defend shows button "See Darren at his desk" and HUD task see_darren_desk unlocks; go-to cue; talk to kit_darren_price completes it (kit_ca10_done). (b) look-alike flip shows address-only lines (host "orders-fernside.example" in the attack stage's landing-page builder, ca10 attack is the landing-page-builder minigame; flip text strings flipDefenderLineByHost.lookalike in the erb). Use tools/playtest/ca0_proofs/_pl.mjs launch(); look at ca08 drv for the kiosk/triage helpers.
3. node tools/playtest/shell-x-check.mjs --port 3452 --game <gid> (needs --game; see its header for --scenes, e.g. --scenes takeover-clock). Not run yet.
4. Final: re-run `bin/test-js` once (the whole suite ran before the new test was committed), kill server 3452 by PID, commit s4 files with explicit paths (git add tmp/handover/be0/ca-r5-c5/s4 tmp/handover/be0/ca-r5-c5-s4.md; check git diff --cached --stat).

## Gotchas
- Foreground bash dies at ~120-180 s; run drivers with run_in_background and wait for the notification.
- Browsers from other agents (ca1b-f4, ca04 proofs, p-train597) run on this machine; do not kill them.
- No spoken lines changed this session.
