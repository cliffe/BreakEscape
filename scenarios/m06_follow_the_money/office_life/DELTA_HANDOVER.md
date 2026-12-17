# m06 office life: delta pass handover

Branch: feat/m06-office-delta (worktree .claude/worktrees/m06-office-delta), base main 93d73a95ee plus the fix/m09-console-404 merge (6ca5c9165f).
Brief: tmp/handover/missions/briefs/m06_office_delta_plan_opus55.md (main checkout).
Scope: a DELTA plan to bring the November office life (last build commit 4fd967fc43) to the m02/m03 standard after the December story rework. Plan only; a Sonnet agent builds.

## Status
- Round 0: analysis and first plan draft (5e072b80cd).
- R1 (opus55) review: 1 Blocker, 3 Major, 8 minor (51ba89dbd4, `DELTA_REVIEW_R1.md`). All fixed in `DELTA_PLAN.md`, which was rewritten to stand alone (no review references). Each fix was checked against the cited lines.
- Next: R2 as a Sonnet delta review (`model: "sonnet"`) of the plan only; stop at the first clean round; R3 at most. Then hand back to MI1 in the brief's format.

## R1 fixes, where they landed
- B1: appended mappings anchor after the `ko_floor_passed` mapping (4.1), not after the loop.
- M1: `test/js/m06-sweep.test.mjs` tail and `slice` window update (10.1).
- M2: upset guard also in `start` of both floor inks (6.2); P3 (d).
- M3: option (a): HaX relay gates and copy lines read `irina_struck` (new 4.3); hit text says what is open; nag at `sc:1503` gets a struck twin; 2.2 says the hit, not the leash, closes talk; P4 (e) to (i).
- m1 to m8: KO mappings also set `floor_staff_upset` (4.1); mapped breaks and print command move to it (6.1); `skipIfGlobal irina_ko` on Irina texts; combat golden command and diff (2.2); comma after Priya's `taskOnKO`; P7(b) seeds the Irina exchange; SPOKEN_LINES.md in docs (11.6); P4 (g) respawn loop.

## New calls in this pass (not in the review)
- HaX relays also at `:315` (wordlist hint reuse, no new line); `:227` guidance left alone (opt-in).
- Two new voiced HaX phone lines (4.3), so four clips in all.
- Irina hit text split in two (fate open or settled), so it never says "still open" when her part is settled. The `assets_decided` nag gets a struck twin, and the base nag gains `irina_struck !== true`.
- Struck text names the one way to settle a hostile Irina (put her down) in the nag only, and hedges "until she calms", because a Restart calms her (`npc-hostile.js`).
- Coordinator note (m09 R1): a Restart leaves `*_struck` stale. Applied the m07 `elena_struck` pattern: setters without `onceOnly` (cooldown 0, `!== true`), two appended clear rows on `npc_hostile_state_changed` (eleven appended mappings in all). `staff_struck` is not cleared. Relay gates close again after a Restart on purpose, since she can be talked to again.

## Decisions taken (m04 to m10 rule: recommended calls, no owner questions)
- Room tone: trading floor `office`, lab `it`, server room and data centre `server`; the rest unmapped (music carries them).
- No at-post need for Irina: her (5,5) post is open floor with no surface (m04 Vance mug failure), and she is the central story conversation.
- Leashes for Irina and Priya; both become authored fighters, so `test/fixtures/combat_stats_golden.json` changes.
- Hits recorded: per-NPC `*_struck` globals, `floor_staff_upset` (floor switch: pools, machines `offWhen`, mapped breaks, exchanges), `staff_struck` (one HaX text), `irina_struck` (own HaX texts, relays). Eleven HaX mappings appended last. Five credits lines; Dani's and Priya's "left alone" lines gain `!*_struck`.
- Two new voiced upset openings (Lerato, Tomasz) in the m05 6.2 shape. Dani's, Priya's and Irina's inks unchanged.
- `ex_floor_after_satoshi` gains `irina_taken: true` (its "More police ... Again" presumes the detained route). No line changes.
- No trip re-measure beyond one confirmation run: trading floor map unchanged since 21 Nov (map commits after then: lab 70ab1cf46d, server room 894124336f).
- `STORY_FACTS.md:123` quotes a Lerato line that is not in the game; fix the doc to the ink line.

## Points a reviewer should test
- Whether a punched (hostile) Irina can still be talked to; the plan has a text fallback (4.1) but the build must confirm (P4).
- Whether `floor_staff_upset` should also be set by a hit on Priya (plan says no: she is in the lab).
- The credits fallback `:296` is unreachable on the base (it requires both `satoshi_ko` and its negation false); the plan adds negated terms anyway for completeness.
- `ex_floor_after_irina` fires on `irina_taken`, which the recruit route may also set; check its setters against the exchange's police lines.

## Owner calls
None needed.

## Live branches touching m06 (for MI1)
`git branch --list '*m06*'`: feat/m06-integrate, feat/m06-s1-documents, feat/m06-s2-irina, feat/m06-s3-sweep-wiring, feat/m06-s4a-satoshi, feat/m06-s4b-kemal, feat/m06-s5-hax-phone, feat/m06-s6-debrief, feat/m06-story, fix/m06-blind-leftovers, fix/m06-vm-retest-ink. All are 0 ahead of main except feat/m06-integrate (2 ahead, both main merges: e64c860791, c82438a6e1). No live branch carries unmerged m06 content; all look safe to delete.

## Housekeeping notes
- Validator runs regenerate dungeon graphs; leave other scenarios' graphs unstaged, commit only m06's.
- Base validator: 0 errors, 43 warnings (V4 on Dani, Lerato, Tomasz; `E1_PROBE_PASSED` false).

## Build status (Sonnet 5.5, 17 Dec)
- Built: slices A to C. Commits on feat/m06-office-delta: cbf13852c5 (data, mappings, credits, pools, inks, sweep test), 975d2146eb (combat golden: Irina and Priya move into hostile with leash only), cb7ff81d23 (STORY_FACTS, DELTA_SPOKEN_LINES.md, story-documents tail window), then the recipe commit.
- Static gates: validator 0 errors and 43 warnings (base 43; the onceOnly-overlap warnings now list the extra indices and the PERSONNEL credits suggestion grows from 29 to 34 entries, both from the new mappings and credits); ink compile 11/0; `check_mapping_index_drift.rb main` 3 scenarios 0 failures; `run-ink-routes.sh` 1210 routes 0 failed; affected node tests pass (m06-sweep, m06-confirm-minors, m06-story-documents, combat-stats-golden, phone-chat-live-global-refresh). Rails goldens and the Rails relay controller tests were not run (no m06 text goldens found; the controller tests use give/relay data, not the edited text).
- m06 dungeon_graph files did not change.
- Not done: slice D (live proof, `DELTA_PROOF_RECIPE.md` is ready), voicing the four new lines (`DELTA_SPOKEN_LINES.md`), `npc-dialog-review` on them, build reviews, and the pointer at the top of the November HANDOVER.md and PLAN.md (plan 11.6).

## Deviations from DELTA_PLAN.md
- Twelve appended mappings, not eleven: R2 m3 added a third `irina_struck` text (fate open with the money already settled, "Knocking her out settles her part.").
- R2 m1: the `assets_decided` struck nag ends "Knocking her out settles it." in the plan; built as in the plan's m1 wording. R2 m4: the three Irina texts say "If you need her badge or wordlist, ask me for a copy." instead of the plan's longer wording, to pass the 30-word dialogue lint (two texts were 33 and 34 words).
- R2 m5: the `elena_struck` citation was wrong; the scenario ERB comment now cites the file's own satoshi_minder rows plus m03, m04 and m10. DELTA_PLAN.md still carries the old citation and the eleven count.
- `m06-story-documents.test.mjs` tail window widened from 20 to 32 (twelve more appended mappings); not in the plan's test list.
- The phone recap uses the ink switch form (`{ - a: - b: - else: }`) because `{cond: - else:}` cannot take a third branch.

## Fix 1 (Sonnet 5.5, 17 Dec): typing and bystander counter-damage
- Live proof B found no typing on the trading floor (Lerato and Tomasz had no `work` need, so `isTyping` never held) and floor staff hitting back for the engine default 10. Commit 747c8e54bf plus the golden follow-up.
- Lerato and Tomasz now declare `work` (initial 58 and 62, decayPerMin 20, urgentAt 55, jitterPct 20), and `lerato_desk` and `tomasz_laptop` carry `affordance.satisfies: work` (restores 40, useSeconds 40, `useFrom` kept). It is the m01 Fatima pattern, unjudged (no server work plan). Their post is the desk, so work is a seated use in place. No `offWhen` on the desks (it would make the player's PC read "off"); hostile and KO'd NPCs are skipped by the needs system, so an upset NPC does not type. The three machines still carry `offWhen: floor_staff_upset`.
- Dani, Lerato and Tomasz: `hostile` is `{ leash: true, attackDamage: 2 }` (guard 3, m07 Elena jab 2). Irina (story) and Priya (lab) untouched. Golden `combat_stats_golden.json`: three NPCs, attackDamage and attackDamageResolved 10 to 2.
- Node: `test/js/m06-office-fix1.test.mjs` (new), m06-*, combat-stats-golden, room-tone, seating, room-position-golden all pass. Validator 0 errors, 43 warnings. Mapping drift 0.
- `lock_key_diff.rb` against `baseline_locks.json` prints the same two differences before and after this fix (server_room lock requirement hash and an `endingCheck` field on `call_in_after_sweep`): drift from the December story rework, not from this change; no new edge. The baseline predates it.
- Not live-proved: typing and the 2-damage counter need a later browser run (P1(a), P2).

