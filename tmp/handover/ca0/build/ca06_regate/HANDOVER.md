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
