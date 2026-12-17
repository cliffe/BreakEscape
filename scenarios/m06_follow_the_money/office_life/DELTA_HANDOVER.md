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
