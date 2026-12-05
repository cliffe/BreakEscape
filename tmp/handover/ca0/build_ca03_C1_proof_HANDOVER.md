# ca03 C1 fixture + live proof: handover 1 (27 Nov). Steps 1-2 done; steps 3-4 not done.

## Done
- Step 1 PASS. scenarios/test_open_book/ (scenario.json.erb, mission.json, ink/ob_desk.ink + .json), commit 4a9030f03. Validator: 0 errors (2 warnings: generic-npc var, mondayCard slot note); inklecate compiles; dialoguelint no findings; test/js validator-* 1732/1732 pass.
  - Episode id test_open_book (globals episode_test_open_book_*), callId ob_parcel_desk, kiosk id ep_kiosk, phone NPC ob_desk (Orla Finch, voiced false), host ep_host, room ep_room.
  - attack: siteIds [ob_site (right facts), ob_social (out of date: old team Billing, old manager Edgar Voss)], callMode openBook. who prefilled (Tomas Reid, tomas_full). Right: team Dispatch (ob_staff_dispatch), manager Mara Quill (ob_manager). Decoys: ob_old_team, ob_old_manager.
  - Ink: open_menu -> say_open -> ask_team -> team_menu (One second... -> hold_team; choice gated on pretext_team_value) -> say_team -> ask_manager -> manager_menu -> say_manager -> ask_reset -> reset_menu -> say_reset (pretext_ask reset_password). Wrong answers loop back to ask_X; band>=3 ends (reported). Refusal ending = wrong answers until the reports threshold; got_it = ask granted.
  - strings.callAgain {heading,text,again,carryOn} and strings.flipRepeated present.
  - Builder script (throwaway): scratchpad build_ob.py (regenerates scenario.json.erb from ca03 + test_ca_world_hold).
- ENGINE/VALIDATOR FINDINGS fixed: (a) scripts/scenario-schema.json did not allow strings.callAgain / strings.flipRepeated (C1b omission, validator errored); added, commit 69ac45e73. (b) ink: a bare `|` in a tag is a compile error in bin/inklecate; the tag must be written `# lookup:team\|Which team are you in?` (compiles to `lookup:team|Which team...`, which lookupFromTags parses). Authors of ca03 ink must use `\|`. Not an engine bug; the C2 ink author needs to know.
- Step 2 PASS. Mission row registered: id 291, name test_open_book (CREATE 291). No other rows.
- Fresh test games made: 13917 (used, state dirty), 13924 (fresh at time of note). new-game.sh test_open_book makes more.

## Not done
- Step 3 (live proof script a-e, shots in tmp/handover/ca0/openbook_proof/), step 3e (m0X phone call + ca01/ca02 default path live), step 4 (run test/js phone-*, person-chat-*, *pretext*, *osint*, social-*, validator-*; validator-* already 1732 pass).
- No proof script was committed (tools/playtest/ca0_proofs/ has none of mine). Scratch explorer is at scratchpad/_ex.mjs (uses _pl.mjs launch; kiosk via window.__test.interact('ep_kiosk'); advance with .epr-start / .epr-launch / .aw-continue; choices via window.__test.minigame.clickText; state via window.MinigameFramework.currentMinigame.getTestState(): .dialogue, .osint.blocks[.ob-block data-id], .episode; hold tone = !!window.__beHoldTone; banner = .ob-answer).

## Gotcha that stopped me
- :3456 (shared puma, load average 8-14, other agents' browsers) was slow: curl of the game page took 6 s, and _pl.mjs launch() failed 4 times in a row (page.goto 60 s timeout, or "browser has been closed" while waiting for window.__test). A bare playwright script (scratchpad dbg.mjs) loaded the same game fine in about 15 s. Retry when load drops, or raise the goto timeout in a local copy of the launcher; do not pkill by pattern (pkill -f matched my own shell and killed the call).
