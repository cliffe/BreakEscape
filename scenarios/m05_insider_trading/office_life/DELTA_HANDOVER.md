# m05 office life: delta pass handover

Branch `feat/m05-office-delta`, worktree `.claude/worktrees/m05-office`, base main `4fac7e4f53` (main merge: already up to date). Plan `DELTA_PLAN.md` (three review rounds clean). Live recipe `DELTA_PROOF_RECIPE.md`.

## Status: slices A, B, C built and gated; D (live runs) not started

Commits (oldest first): 7920f6cb32 slice A (room tone, pool gates, `qdc_staff_struck`, HaX text, credits line); e3bc382550 slice B (Owen's at-post mug, leashes); f5a236b039 combat stats golden and m05 graph; dd8e5ba455 slice C (upset lines, route r74, tests, tail-offset fixes); plus the recipe and this handover commit.

Built:
- A: top-level `roomTone` and `roomToneTypes` (break kitchen, open office quiet_office, server room and vault server); global `qdc_staff_struck`; credits line "QDC STAFF: STRUCK, ON YOUR ACCOUNT" and `!qdc_staff_struck` on the two "Nobody ... hurt" lines; five HaX mappings appended LAST (three `npc_attacked`, `global_variable_changed:qdc_staff_upset` setter, `qdc_staff_struck` text 2500 ms); five chatter pools gated `requireGlobal qdc_staff_upset false`.
- B: Owen `needsHome owen_mug`, thirst need (45, 4/min, urgent 35), `needsRooms`, `swivel false`, leash; leash on Halloran, Patricia, Lisa; object `owen_mug` (`dirty_mugs1`, 3.75, 4.406, elevation 32 after the RM move; first built at 5.75).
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
- Run RM failed the picture (DELTA_LIVE_RM.md, Sonnet judging): `owen_mug` sat inside the map's `dirty_mugs1` pile. Moved to the left end of his desk (x 3.75, useFrom dx 2.016, approach cell unchanged); RM must re-run. The desk mug stays visible while he holds a cup (stations are not hidden on use).
- Bernadette's upset line is now "I know what you did. Keep your distance, love." (true on every route). It needs voicing.
- If RM fails twice, drop 2.1 (see the recipe's Fallback); validator then reads 58 warnings.
