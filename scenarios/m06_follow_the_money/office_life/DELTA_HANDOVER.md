# m06 office life: delta pass handover

Branch: feat/m06-office-delta (worktree .claude/worktrees/m06-office-delta), base main 93d73a95ee plus the fix/m09-console-404 merge (6ca5c9165f).
Brief: tmp/handover/missions/briefs/m06_office_delta_plan_opus55.md (main checkout).
Scope: a DELTA plan to bring the November office life (last build commit 4fd967fc43) to the m02/m03 standard after the December story rework. Plan only; a Sonnet agent builds.

## Status
- Round 0 done: analysis and first plan draft in `DELTA_PLAN.md` (committed with this note).
- Plan reviews NOT run yet. The planner hit its context limit (about 150k tokens) after the draft and handed over.

## Next for a fresh agent (opus55)
1. Read `DELTA_PLAN.md`, this note, the brief, and `scenarios/m05_insider_trading/office_life/DELTA_PLAN.md` (the template).
2. Spot-check the plan's line numbers in `scenario.json.erb` with `tools/scenario_grep.rb` (pattern first) and Read; fix any drift.
3. R1 on the opus55 agent type (no model override): reviewer gets the plan, the brief's gap list and the m05 delta as reference, returns findings in its reply. Save as `DELTA_REVIEW_R1.md`, rewrite the plan standalone (no review references), commit by explicit path.
4. R2 (and R3 at most) as Sonnet deltas (`model: "sonnet"`); stop at the first clean round.
5. Hand back to MI1 in the brief's format.

## Decisions taken (m04 to m10 rule: recommended calls, no owner questions)
- Room tone: trading floor `office`, lab `it`, server room and data centre `server`; the rest unmapped (music carries them).
- No at-post need for Irina: her (5,5) post is open floor with no surface (m04 Vance mug failure), and she is the central story conversation.
- Leashes for Irina and Priya; both become authored fighters, so `test/fixtures/combat_stats_golden.json` changes.
- Hits recorded: per-NPC `*_struck` globals, `floor_staff_upset` (floor switch: pools, machines `offWhen`, exchanges), `staff_struck` (one HaX text), `irina_struck` (own HaX text). Seven HaX mappings appended last. Five credits lines; Dani's and Priya's "left alone" lines gain `!*_struck`.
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
