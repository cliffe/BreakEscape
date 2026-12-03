# ca16 round 2 phase 1: live proof (keyless server :3471, headless, browser slot B, fresh games, BE_SPRITE=female_office_worker_v2)

Scripts: tools/playtest/ca0_proofs/ca16-r2-proof.mjs (full run, game 15545, VARIANT=C) and ca16-r2-board-proof.mjs (board run, game 15553). Output: a/ (full run) and b/ (board run). Game 15544 (no BE_SPRITE) was created by mistake and not used.

## Copier bin
- Position set to x 18.19, y 6.5. Probe (game 15550): bin left 902, top 208, 22x32; room origin x 320, so room px 582,208 = Tiled item 60 exactly (copier left 864 = 544+320).
- Printout dropped into the bin: menu "Put in the confidential bin by the copier", ca16_list_to = "waste", ca16_w2_done true (a/ g5-printout-into-copier-bin PASS; q8a_at_bin.png, q8_printout_in_bin.png). Run was on the earlier guess position (18.5, 7.0); the position change is data only and the final position was probed separately.

## Warning toasts (a/ toast_*.png)
All six fired and showed their text (PASS): w1 warn1 and warn2, w2 warn1 and warn2 (printout), w2 warn3 and warn4 (Craig). Time advanced by backdating each timer's start via window.scenarioTimerDispatcher._timerStartTimes (bridge-style, no wait of 60 to 140 s).

## "What you got" card (b/board_what_you_got_noreply.*, a/board_what_you_got.*)
- Real board (game 15545 full run, game 15553 rows): rows none/read/reply/none/reply/read/read/none; counts quiet 5, replied 2, total 8; card reads "Five of the eight numbers did nothing... Two replied" (matches).
- Nobody replied: the scenario's rows are fixed at two replies, so this run patched the live in-memory model (rows set to none, no game row edited). Card reads "Seven of the eight numbers did nothing, and that was fine. None replied, and a reply was what you were waiting for." Counts match; the second sentence reads slightly oddly when nobody replied (owner's call).

## Sort result
a/q9_debrief_1.png: steps 1 Brief, 2 Sort, 3 Review, 4 Result (the sort keeps its own Result card), "Risky messages stopped (one of the six was genuine)  5 of 5 (4 reported, 1 deleted)".

## Not passing / notes
- a/ d2-craig-asks-again-once FAIL (Craig did not re-ask within 28 s after a mid-W2 reload). That run backdated the Craig warning timers before the reload; not investigated, may be a script artefact. Unrelated to the phase 1 edits.
- a/ h0-final-gate FAIL is a script assumption (it expects "Carry on"; the full episode now goes straight to Result with "Finish").
- The Hana Comply change was reverted per CA0 (scores 30, same as hanging up).

## Gap closure (keyless server :3481, headless, slot B, fresh games 15562, 15563, 15567, BE_SPRITE=female_office_worker_v2, no timer backdating)
Output: d/. Scripts: ca16-r2-proof.mjs (NOBD=1 skips the toast backdating; waits 75 s for the re-ask; h0 check fixed) and ca16-r2-board-proof.mjs.

1. Craig re-ask after a reload, no backdating: PASS (d/full/, d2-craig-asks-again-once: one re-ask bark at 53 s after re-entering the open plan, exactly one). The earlier FAIL was a 28 s window, not a regression. After a reload with the cooler exchange heard (heard true, asked true), the re-ask mapping has delayMs 45000 by design (the 4 s one is only for "not heard yet"). d/run1_wait28s/ shows the 28 s window failing on a fresh unbackdated game; the 75 s window passes. `git diff 8fe8ed35a..HEAD` changes nothing in Craig's mappings; ca16_w2_t_warn3/warn4 are hint-only timers with no setGlobal, so they cannot affect the re-ask. No scenario change needed.
2. Copier bin at the final position (x 18.19, y 6.5): PASS on a fresh game, unbackdated (d/run1_wait28s/, g5-printout-into-copier-bin). Bin at left 902, top 208 (room px 582,208); menu items "Put in the confidential bin by the copier", "Drop here", "Examine"; ca16_list_to = "waste", ca16_w2_done true. Shots: q8a_at_bin.png (held item in inventory, bin right behind the player), q8b_menu_open_at_bin.png (menu), q8_printout_in_bin.png. In the 75 s run (d/full/) the printout sat on the copier past the 90 s Sofia timer, so ca16_list_to = "found" (correct, as designed; the script timing, not a bug).
3. Nobody replied: scenario text and model now have `last.textNoReply`, used instead of `last.text` when {replied} is 0. Live (d/board/board_what_you_got_noreply.png/.txt): "Seven of the eight numbers did nothing, and that was fine. Nobody replied, and a reply was what you were waiting for, so this time the ask got you nothing. One passed it on without a word back, and after that nobody on the list wrote to you again." Rows were set to none in the live model only (no game row edited). With replies the card is unchanged. Card is not voiced, so no TTS or dialogue review.
4. h0-final-gate: script fixed to accept the Result card plus the Finish button (PASS in both runs: btns "Finish", Result shown).

## Re-run on the merged commit (main a0b8bf520 merged, no conflicts; game 15568, d/merged/, SKIPD=1 so the re-ask wait is skipped there)
- Bin-drop at the final position: g5 PASS again (ca16_list_to "waste", done true). d/merged/q8a_at_bin.png shows the receptacle label "the confidential bin by the copier" above the bin while the printout is held. It reads fine: one line, fully legible, about 260 px wide. It sits over the copier's top edge and the player's head, but nothing it covers is needed for the drop. d2 in that run is only the short skipped window (see Craig re-ask above for the real result).
