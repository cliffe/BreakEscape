# m05 office life: delta pass handover

Branch `feat/m05-office-delta`, worktree `.claude/worktrees/m05-office`, base main `4fac7e4f53` (main merge: already up to date). Plan `DELTA_PLAN.md` (three review rounds clean). Live recipe `DELTA_PROOF_RECIPE.md`.

## Status: slices A, B, C built and gated; D (live runs) not started

Commits (oldest first): 7920f6cb32 slice A (room tone, pool gates, `qdc_staff_struck`, HaX text, credits line); e3bc382550 slice B (Owen's at-post mug, leashes); f5a236b039 combat stats golden and m05 graph; dd8e5ba455 slice C (upset lines, route r74, tests, tail-offset fixes); plus the recipe and this handover commit.

Built:
- A: top-level `roomTone` and `roomToneTypes` (break kitchen, open office quiet_office, server room and vault server); global `qdc_staff_struck`; credits line "QDC STAFF: struck, on your account" and `!qdc_staff_struck` on the two "Nobody ... hurt" lines; five HaX mappings appended LAST (three `npc_attacked`, `global_variable_changed:qdc_staff_upset` setter, `qdc_staff_struck` text 2500 ms); five chatter pools gated `requireGlobal qdc_staff_upset false`.
- B: Owen `needsHome owen_mug`, thirst need (45, 4/min, urgent 35), `needsRooms`, `swivel false`, leash; leash on Halloran, Patricia, Lisa; object `owen_mug` (`office-misc-cup`, 11x11, 5.90625, 4.46875, elevation 32, `takeable false`, `consumable false`; see the RM line below; first built as `dirty_mugs1` at 5.75, then 3.75).
- C: `upset` knots in the Thandiwe, Niamh and Bernadette ink (guard `{qdc_staff_upset and not hub_quiet}`), compiled json; `route.js` gained `bernadette`; new route `r74_staff_struck_upset_lines.json`; `test/js/m05-office-delta-credits.test.mjs` (11 tests); tail offsets in three older m05 tests shifted by 5.

## Gates (final run)

- compile-ink m05: 13 compiled, 0 failed.
- validator: 0 errors, 59 warnings (57 base + 1 objective wiring for the two onceOnly mappings on `qdc_staff_upset` + 1 V4 for Owen). Only new info line: Owen thirst T1 2.5 min.
- ink routes: 1183 routes, 0 failed before r74; r74 run alone, all expectations met.
- mapping drift: 0 failures.
- `node --test test/js/m05*.test.mjs`: all pass (office-delta-credits 11, ashworth-suspect 16, blind-fixes 8, data-centre-nudge 6, plain-bugs 7, act1_wiring 11, documents 6, vault_walkin 18); also validator-office-life 42, dusting-candidate-count 7, person-chat-reload-resume 19, m04-m05-handoff 5.
- positions diff: only `owen_mug` added (against a base render, since `positions_base.txt` is stale).
- dialoguelint on the three inks: no findings. Combat stats golden regenerated (four new fighters). No Ruby touched, so no rubocop.
- `lock_key_diff.rb` against `baseline_locks.json` is NOT empty: `find_entropy_pamphlet` and `find_upload_schedule` changed type and some edges changed. This comes from the December story rework; the baseline is November's. Not caused by this delta.

## Left to do

1. Dialogue review of the three upset lines, then voicing (owner: any voicing is fine, `tts-audio`). The HaX text "Leave QDC's staff alone. They've done nothing to you." is text only, not voiced.
2. V6: the stored `v6_office_lines_base.txt` reads 0 clips (wrong). Re-run `app:break_escape:tts:office_lines` for m05 on the base, overwrite it, record count N here: N = ____ . After voicing the count stays N (the rake task does not count person-chat hub knots, so the three upset lines never enter it); prove the upset lines with the tts-audio person-chat coverage check instead. The build session could not run it (no DB runs).
3. Slice D: runs R1, RM, R2 to R8, then W, per `DELTA_PROOF_RECIPE.md`. Rails tests mentioning m05 (`relay_give_requires_test.rb`, `relay_reload_items_test.rb`, `biometric_requires_sample_test.rb`, `avatar_unlocks_test.rb`) were not run (no DB runs); they reference ids and mappings, not changed text.
4. Build review rounds, then docs: a pointer atop the November `HANDOVER.md` and `PLAN.md`; STORY_FACTS.md section 4 "Ambient staff" and section 6 "Staff harmed".

## Owner notes

- Lisa has no upset knot (story ink). Owen, Patricia and Halloran ink do not react to a hit (HaX text and credits cover it).
- The V1 summary's `leash=` column shows only the needs-room leash (validate_office_life.rb:325-334), so Owen, Patricia, Halloran and Lisa all show `-`. The hostile chase leash shows as class `fights` and is asserted by the delta-credits test (`leash === true` on all four).
- Run RM failed the picture (DELTA_LIVE_RM.md, Sonnet judging): `owen_mug` sat inside the map's `dirty_mugs1` pile. Moved to the left end of his desk (x 3.75, useFrom dx 2.016, approach cell unchanged); RM must re-run. The desk mug stays visible while he holds a cup: checked 16 Dec, no scenario mechanism hides a station during `npc_use_started`/`npc_use_ended` (apply-actions has no hide/show action, `remove_world_item` is permanent, npc-needs has no receptacle-hide option), and no engine code was added, so the RM judge rules on it. Also found 16 Dec: there is no separate `dirty_mugs1` pile in the map or scenario; `owen_mug` IS the `dirty_mugs1` sprite (a 15x14 mug cluster), so the "pile" in the first RM shots was `owen_mug` itself on the phone. The right end of the desk has only 8 px free (15 px sprite), so a right-end spot clear of the phone by 6 px is not possible; the other cup sprites are player-drinkable, so they cannot replace it. Position left unchanged at the left end (3.75, 4.406; room 120,141; approach cell (196,132)), still to be judged by RM.
- RM move 2 (16 Dec, after the second judge: the mug cluster was lost on the desk and too far from Owen): `owen_mug` is now ONE single mug, type `office-misc-cup` (11x11 PNG, body 8 px, handle 3 px), name "Owen's Mug", `takeable false` and `consumable false` (consumables.js `consumableHealAmount` returns 0 for `consumable === false`; the cup auto-pickup in rooms.js ~3300 only applies to undressed map decor; `shouldConsumeOnInteract` needs the item in the inventory). Position top-left room (189,143) = x 5.90625, y 4.46875, elevation 32: right end of his desk (slab to x 198, top y 139..155; phone 172..190 x 137..153), body 189..197, about 20 px from Owen's body (192,128). useFrom dx -0.078125, dy -0.640625 (centre (194.5,148.5)), approach cell unchanged at (196,132). The 17x14 and 16x14 mug sprites (`office-misc-cup2`, `cup3`) do not fit the 8 px strip; `office-misc-cup` does. RM must re-run, and the judge must also click the mug and confirm there is no pickup and no drink (inventory count and hp unchanged, examine text only).
- Bernadette's upset line is now "I know what you did. Keep your distance, love." (true on every route). It needs voicing.
- If RM fails twice, drop 2.1 (see the recipe's Fallback); validator then reads 58 warnings.

## Dialogue review of the new lines (16 Dec)

- Upset lines (Thandiwe, Niamh, Bernadette) and the HaX text: kept as written; each fits the speaker's voice and is true on every route that sets `qdc_staff_upset` or `qdc_staff_struck` (all are player attacks on staff or a Lisa KO).
- Credits lines changed to match the neighbouring warning lines (caps for the name, lower case after the colon): "QDC STAFF: struck, on your account" and "A MEMBER OF STAFF: hurt, on your account". Test pins updated. These are credits text, not voiced.
- To voice: Thandiwe Moyo (knot upset) "Stay away from me, please."; Niamh Doherty (knot upset) "Don't come near me. I'm not joking."; Bernadette Lyons (knot upset) "I know what you did. Keep your distance, love." The HaX text and credits are not voiced.

## Status 16 Dec: W leg 3 PASS (5/5)

Latest live record: `DELTA_LIVE_W3.md` (games 24663, 24664; briefing fast lane, server badge and leaflet ticks, Patricia gate, warned ending, credits). Fix notes: `DELTA_HANDOVER_W_FIXES.md`; changed spoken lines: `DELTA_SPOKEN_LINES.md`. `STORY_FACTS.md` sections 2, 4 and 7 match the branch. The branch is ready for a train once the post-merge gates pass.

## Open friction from W3 (follow-ups, not fixed)

1. The debrief is about 40 text screens; offer a skip after the first two.
2. The ending is confirmed three times (HaX warning texts, "Bring me in" / "On my way", then the "Before the mission ends" overlay).
3. Suspect menu retry: a wrong reason (money first) costs three menu screens to try again.
4. The Mission Brief popup and the tutorial prompt restack after the briefing fast lane (two more dismissals).
5. Owen's clone is one click (RFID reads at 100%), so the Darkside step is gone; whether it is offered when he is idle was not tested.
6. Torres opens the data-centre fight as a talk with no approach step; the player never sees the room first.
7. Patricia's cloned-badge reaction only shows as her next opening line, so the cost is easy to miss.
