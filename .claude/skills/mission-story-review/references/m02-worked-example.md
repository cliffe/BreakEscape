# m02 worked example: where each phase lives

All paths are in `tmp/handover/m02_dialogue/` in the main checkout unless they start at the repo root. The stream ran from 4 Dec 2026 to 5 Dec 2026 about 08:00 (train T623). `RESUME.md` is the timestamped log of every step, agent and hash. The folder is gitignored and exists only in the main checkout, so treat this table as an index of what a run produces, not as something SKILL.md depends on.

| Phase | Files | Notes |
|---|---|---|
| 0 transcript | `m02_playthrough_transcript.md` | Haiku recorder, three parts, keyless :3001, main checkout. Read with `grep -a`. |
| 0 coherence read | `coherence_notes_part1.md` to `part4.md` | Findings that became the rules S1 to D6. |
| 0 digests | `EXISTING_INVENTORY.md`, `FEATURE_PROBE.md`, `OPEN_CHECKS.md` | Probe found `lockedHint` missing on PIN pads and no mid-game PIN change. |
| 1 direction | `RESUME.md` "Owner decisions" | Binding before the plan. |
| 2 plan | `PLAN_R1.md` to `PLAN_R4.md`, `PLAN_R<n>_REVIEW_R<n>.md` | R1 41 findings; R2 0B/8M/18m; R3 0B/3M/15m; R4 Sonnet delta 0B/0M/5m. |
| 1 form | `artifacts/decisions_r2/index.html`, `artifacts/INDEX.md` | 13, then 15 decisions; owner reopened two. |
| 1 redesign | `DESIGN_STAKES_R1.md` to `R5.md` with reviews | Ghost's strike on a Ward 3 pump, the console showing each route's cost. R1 2B/8M; R5 0B/0M/5m. |
| 1 picks | `OWNER_PICKS.md` | All 15 recommended. |
| 2 merge | `PLAN_R5.md`, `PLAN_R5_CHECK.md` | Copy-and-edit by two Sonnet agents; the check found 3B/16M. |
| 3 engine | `engine/E1A_REPORT.md`, `engine/E1CD_REPORT.md`, `engine/CONSOLE_REFRESH_REPORT.md`, `reviews/E1A_REVIEW_R*.md`, `reviews/E1CD_REVIEW_R*.md` | Own branches, trained before the content slices used them. |
| 3 slices | `slices/S1a_REPORT.md` to `S12_REPORT.md` | S7 (the strike) needed four parts; S8 and S10 split after context stops. |
| 3 dialogue review | `slices/S11a_DIALOGUE_REVIEW.md`, `S11b_REPORT.md` | 17 findings in about 180 voiced lines. |
| 3 voicing | `slices/S11c_REPORT.md` | 294 clips, Ghost baked; top-ups after each later fix batch. |
| 4 blind runs | `slices/BLIND_PLAYTEST.md` to `_6.md`, `RUN4_FIXES.md` to `RUN6_FIXES.md` | One route per agent; each run's fixes before the next. |
| 3 impl review | `reviews/IMPL_REVIEW_R1.md` to `R5.md`, `IMPL_R1_FIXES.md` to `R4` | R1 to R3 Opus (each earlier round found a major), R4 and R5 Sonnet. Fixer worktree `BreakEscape-m02-r1`. |
| 4 re-capture | `m02_playthrough_transcript_r2.md` | Five parts; part 1 Haiku stalled, the rest Sonnet. |
| 4 second read | `coherence_notes_r2.md`, `reviews/COHERENCE_R2_FIXES.md`, `reviews/COHERENCE_R2_DELTA_REVIEW.md` | Four majors; one sent to the owner. |
| 4 proofs | `slices/M1_GHOST_CHANNEL_PROOF.md`, `slices/CREDITS_PROBE.md`, `slices/LIVE_CHECK_2.md` | Yes/no questions with evidence. |
| 5 docs | `slices/S14_REPORT.md`, `reviews/S14_DOCS_REVIEW.md` | Walkthrough and OBJECTIVES in BE; lab sheet on an unpushed HLS branch; review 2B/9M/7m, all fixed. |

Repo files the stream added or changed beyond the scenario: `test/js/m02-*.test.mjs` (strike, timeline, aim gating, reception, night staff, non-strike), `scripts/ink_runtime_check/m02_routes/`, `docs/agents/STORY_COHERENCE_REVIEW_RULES.md`, `docs/agents/FEATURE_MENU_DIGEST.md`.
