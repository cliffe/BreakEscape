---
name: mission-story-review
description: Story and dialogue rework of a finished Break Escape mission, read as one playthrough from briefing to credits. Records a transcript, writes the mission's STORY_FACTS.md (who knows what and when, timings, outcomes per route, names), scores the mission against the story coherence rules (one next step, every interaction moves the story, visible stakes, antagonists who act, no riddles) and the line-level patterns from owner playtests, takes the open story calls to the owner on a decision form, plans and builds the rework in reviewed slices, proves it live, records and reviews a full player-experience playthrough, then voices the changed lines and updates the walkthrough and lab sheet. Trigger when the user asks to "review the story of m0X", "do a story coherence review", "the story does not hang together", "the playtester could not follow the plot", "make the stakes felt", "rework the story and dialogue of a mission", "record a playthrough transcript", "write the story facts file for m0X", "apply the owner's playtest patterns to the rest of the mission", or "do the m02 story treatment on <mission>". For one NPC conversation at a time use npc-dialog-review; for lock order and solvability use scenario-design-review or mission-puzzle-chains.
---

# Mission story review

Read a mission as one story, start to credits, and fix what a player would find confusing, flat or pointless. The other review skills judge a conversation at a time (`npc-dialog-review`) or a lock at a time (`mission-puzzle-chains`). This one asks whether the whole playthrough is a good story and a fun game, then reworks story structure, opposition, puzzles and lines together.

m02 Ransomed Trust (`scenarios/m02_ransomed_trust`) is the first mission reworked this way and the worked example; `references/m02-worked-example.md` says what was changed there, in which slices, and what each stage cost. This file and the references are enough to run the process on another mission without having seen that work. Where m02 is named below it is an example, not a rule. For orientation: in m02 a remote attacker called Ghost tampers with a hospital ward's drug pump, and the player's choice of recovery route decides which patients die.

Names used throughout: `<m>` is the short mission id (`m05`), used in output file names and test names; `<scenario>` is the scenario directory (`m05_insider_trading`), used in every command that takes a path or scenario name.

The review rules are `docs/agents/STORY_COHERENCE_REVIEW_RULES.md` (S1 to S9, A1 to A4, P1 to P4, D1 to D6, and the feature menu) for structure, and `references/line-patterns.md` (L1 to L14) for single lines and objects. Every finding cites one of them and quotes the text.

Read `AGENTS.md` before starting. Its sections "Iterating", "Choosing a model", "Writing a subagent prompt", "Making judgements without asking", "Asking the user for input", "Verifying work" and "Housekeeping" apply throughout and are not repeated here. Where this skill and AGENTS.md disagree, AGENTS.md wins. "Phase" below always means a phase of this skill, not of the five-phase loop in AGENTS.md.

References (this file is the procedure; they hold the detail):

- `references/story-facts.md`: the nine-section shape of `STORY_FACTS.md`, how to write it from digests, how to keep it current.
- `references/line-patterns.md`: the fourteen line and object patterns, applied to the whole mission.
- `references/reviewer-brief.md`: paste-ready briefs (Variants A to E) for the coherence read, the pattern pass, plan reviews, build reviews and the new-lines dialogue review.
- `references/fixer-brief.md`: paste-ready brief for a slice builder or a review fixer, and how to check its claims.
- `references/live-proof-brief.md`: briefs (its own Variants A to F) for the transcript recorder, blind route runs, targeted proofs, the proof driver, matrix batches and the sync comparison, with the safety block. Below, "Variant" always comes with the file it belongs to.
- `references/gotchas.md`: engine, story, harness and process traps.
- `references/decision-form-checklist.md`: building the owner's decision form.
- `references/px-review.md`: the player-experience playthrough (Phase 4b): recording rules, condensing, split reviewers, the scorecard, the fix loop. `references/condense.py` is its transcript condenser.
- `references/m02-worked-example.md`: the finished m02 rework as an example.

## Where it sits

| Skill | Relation |
|---|---|
| `mission-alignment-plan`, `mission-puzzle-chains`, `scenario-design-review` | Earlier phases of the five-phase loop (AGENTS.md). Run them first on a draft mission; this skill assumes the mission already plays to the credits. P1 to P4 overlap with puzzle chains: when the plan changes lock order, hand the lock table to `mission-puzzle-chains` for its bug sweep. |
| `npc-dialog-review` | Runs inside this skill's Phase 3 on every batch of new or changed lines, before voicing. It owns P14 (no riddle-speak) and the concision check 2l. |
| `playtest-scenario` | The driver for every live run here (the `window.__test` bridge). Its "Small things that have each cost a run" applies to every live brief. Where it differs from this skill on servers, see `references/live-proof-brief.md`, "Where this differs from playtest-scenario". |
| `tts-audio` | Voicing in Phase 3 and every top-up after a fix batch. It needs a Gemini key, so voicing is not run from the keyless servers used for live proofs. |
| `walkthrough-scenario`, `mission-lab-sheet` | This skill's Phase 5, last. |
| `mission-office-life` | Separate. Office life never gates the story, and a story rework does not move office-life NPCs. |

## The loop

```
transcript + topic digests -> STORY_FACTS.md -> coherence read + whole-mission pattern pass
  -> direction decisions -> plan R1..R4 (one file per slice) -> decision form
  -> (redesign sub-loop R1..R5 if the owner reopens a call) -> merged plan + consistency check
  -> engine slices (own branches, trained) -> content slices -> build review R1..R5 (+ fixes)
  -> new-lines dialogue review -> voicing
  -> proof driver -> proof matrix in batches + blind route runs + fix batches
  -> transcript re-capture -> second coherence read + fixes -> sync comparison with main
  -> player-experience playthrough: record routes -> condense -> split review -> fixes -> proofs
  -> docs and lab sheet -> accuracy review -> hash to the main orchestrator
```

Build reviews work from the code and start before the live proofs, because a live matrix run on a build that still has majors is run twice. Once live work has started, the two overlap: a fixer works in a side worktree while a driver or tester uses the story worktree's server.

## Standing rules

1. **The story must deliver** (owner; README_ink_best_practices "Story goals"):
   - Agency: choices change what happens, and each act has at least one real decision.
   - Every interaction advances the story: a new fact, lead or lever, or things visibly get worse.
   - High stakes shown through action. Antagonists act in the world during play: a hostile NPC, an escalation, a patient at risk.
   - The cost of a choice is clear when the player makes it, and the result plays out where the player can see it. Debrief text alone does not count.
   - Natural register, brisk pace.
   - Conversations are short or deep at the player's choice: the essentials in the first lines, an exit always on offer, depth in the hub.
   - An action the story has not made available yet is not offered. Hide the option until the story state allows it; a button that answers "not yet" teaches the player to stop trying things.
2. **Wording.**
   - NPCs say the plain meaning: no riddles, teasers, quotable buttons or metaphors standing in for instructions.
   - They/them for anyone whose pronoun the scenario does not state (m02 swept Ghost to they/them in the ink, the debrief and the lab sheet).
   - UK English throughout.
3. **Never spell out a puzzle clue to unstick a tester.** Use the hint layers: the handler's hint ladder (Agent HaX's progress-gated hints), `lockedHint`, the lab sheet's Nudge and Recipe. A stuck blind tester is a finding about signposting, not a reason to print the answer.
4. **Voiced lines.**
   - At most 30 words face to face and 25 on a phone (the validator and `dialoguelint.mjs` caps). Timed texts count as phone lines.
   - No printed variables, inline alternatives (`Five|Six`) or stage directions in spoken text. Use `#delivery:` for direction.
   - Spoken lines live in scenario data (NPC JSON bark fields or ink), never in engine strings.
   - `npc-dialog-review` runs on each batch of new lines before they are voiced.
   - Each changed line is a new recording, so fix rounds prefer guards, flags and the reuse of lines already recorded over new wording.
5. **eventMappings are append-only.** The server keys them by index.
   - A new mapping goes last on its owner's list.
   - Editing a condition or text in place is fine. Deleting or reordering is not: retire a mapping with a never-true condition.
   - Conditions use only `&&`, `!`, `===` and `!==` on `globalVars.x`, with string literals.
   - A false condition stops the whole mapping, its `setGlobal` included. So never add a story condition to a mapping that also sets state other logic needs: append a new mapping for the conditional part.
   - A mapping must not test the flag it sets, because its delayed bark is re-checked and drops itself.
   - Run `tools/check_mapping_index_drift.rb main scenarios/<scenario>/scenario.json.erb` before every PR (against the merge base until main is merged in). A shift is a warning and doesn't block a landing; exit 1 (a scenario won't render, or a bad base) does.
   - Keep a fingerprint test of the mission's append order, with a mutation check that a swapped twin pair fails. m02's is in `test/js/m02-ghost-strike.test.mjs`.
6. **One settled-fate rule per life-or-death outcome.** Write it once as a condition and use the same rule in the credits, terminals, the debrief, the antagonist's lines and every ops board. Example, for one m02 patient: `patient_bed2_deceased || (arrest_known_at_decision && warning_seen && !ward_recovering)`. A screen that reads a different global for the same fate is a finding.
7. **VM flags stay required and diegetic.** Agents never open SecGen XML, `scenarios/*/secgen/` or the four exploit field guides. Device addresses and similar details stay in the game layer. VM questions go to the user.
8. **Shared tree.**
   - Work in a worktree on a branch, never on main.
   - Stage explicit paths only, read `git diff --cached --stat`, and commit with `git commit -m "..." -- <path> <path>` so another agent's staged files are not swept in. Commit before any test or live run. No attribution lines in commit messages.
   - Delete by moving to `tmp/delete/`.
   - Merge main into the branch after every train that lands, then re-run the drift check and the mission's tests.
9. **Every new mechanic gets full tests:** unit tests, a demo in an existing test scenario, and a live headless proof. A new Mission row needs the owner, through the main orchestrator; fold demos into an existing non-fixture test scenario instead (grep Hacktivity's `test/` first).
10. **Owner questions.** Story picks are many decisions that each need context, so AGENTS.md "Asking the user for input" sends them to a review page, not the checkbox question tool. The main orchestrator publishes the page and gives the user the link. A side session builds the page and sends the link to the main orchestrator for its decisions list; it does not ask the user itself. Small calls the plan's intent already settles are made by the orchestrator and listed on the page afterwards as overrulable.
    - **The form carries only truly open calls** (owner, 6 Dec). Where one option is clearly better, take it and list it under "taken, with reason", one line each, overrulable. A form padded with settled calls hides the ones that need the owner. VM-side doubts go on their own list.
11. **One facts file.** `scenarios/<scenario>/STORY_FACTS.md` says what each character knows and when, the timings, the outcomes per route, and names and forms of address (`references/story-facts.md`). Every reviewer and builder is briefed from it, every new line is checked against it, and a changed fact changes it in the same commit. No codes or passwords in it.
12. **Never loosen a limit to make a check pass.** Route `maxRun`, word caps, the validator baseline and pinned fixtures stay where they are; fix the cause. A loosened limit hides the fault from every later check.
13. **Claims are checked.** A builder's or fixer's "passes" is re-run by the orchestrator or the next reviewer; a test counts only if it fails with the fix removed; every report has a "skipped" list with reasons; the test chain is every test file that names the mission, not the ones the builder thought of.
14. **Big reading goes to `haiku-reader`.** Ink by topic, plans, review piles and logs are digested by the large-context Haiku reader (at most about 200 lines per digest, quotes with file:knot, no codes) for planners and reviewers to work from. It locates and summarises; it decides nothing, and about one claim in twenty is wrong, so check at the source anything a decision rests on.

## Outputs

`scenarios/<scenario>/STORY_FACTS.md` is committed on the story branch. Everything else lives in `tmp/handover/<m>_dialogue/` in the main checkout. It is gitignored, so it survives branch switches; notes and tools kept in a worktree's own `tmp/` are lost when the worktree is removed.

- `<m>_playthrough_transcript.md`, and after the build `<m>_playthrough_transcript_r2.md`.
- `coherence_notes_part<N>.md`, then `coherence_notes_r2.md`.
- `EXISTING_INVENTORY.md`, `FEATURE_PROBE.md`, `OPEN_CHECKS.md`, `story_facts/digest_<topic>.md` (Phase 0 digests).
- `patterns/PATTERN_PASS_<act>.md` (the whole-mission pattern pass).
- `OWNER_PICKS.md`; `artifacts/INDEX.md` and each form's source.
- `PLAN_R<n>.md` (the whole plan, rounds 1 to 4 until it is split), then `PLAN/` (`00_shared.md`, one file per slice, `90_proofs.md`) and `PLAN_REVIEW_R<n><part>.md`; for a redesign sub-loop, `DESIGN_<topic>_R<n>.md` with its reviews.
- `engine/` (engine slice reports), `slices/` (slice reports, handovers, blind runs, shots), `reviews/` (build reviews and fix logs).
- `proofs/lib/` (the proof driver and its README), `proofs/PROOFS_BATCH<n>.md`, `proofs/SYNC_COMPARE_MAIN.md`.
- `playtest<n>/` (PX recorder transcripts, `condensed/` copies and the route scripts' README), `reviews/PX_REVIEW_R<n>.md` (and `R<n>B`), `proof_scripts/` (recorder and proof scripts: here, never only in a worktree's `tmp/`).
- `RESUME.md`: the orchestrator's resume log. A timestamped line per event, what is running and what comes next, a numbered handoff block before any compaction, every game id used (never reuse one), calls made on the owner's behalf, and open owner asks.

## Phase 0: transcript, digests, facts file, reads

- [ ] **Record the transcript.** A recorder plays the mission start to credits on a keyless server and writes, in order:
  - the briefing and every conversation line;
  - every choice menu with all options shown and the one taken marked;
  - notes, terminals, toasts, objectives, barks and phone messages;
  - a one-line door log saying how each door opened.
- [ ] Split the run into parts of about 80 tool calls, one fresh game per part (m02 needed three parts at first and five on the re-capture). Brief from `references/live-proof-brief.md`, Variant A (recorder). The recorder appends to the file as it goes.
- [ ] Recorder model: Haiku first. If Haiku stalls on a harness step (m02 part 1 stuck at a key-mode picker), re-run that part on Sonnet.
- [ ] **Digest before planning.** Planners and reviewers work from digests, because the scenario and ink together do not fit beside a plan in one context.
  - A `haiku-reader` writes `EXISTING_INVENTORY.md`: aims, tasks, globals, mappings, timers, NPCs and items, with file:line.
  - Four `haiku-reader` agents in parallel write the topic digests for the facts file: clock and dates, who knows what and at which gate, outcomes, numbers and names.
  - A probe (Haiku or Sonnet) writes `FEATURE_PROBE.md`: for each engine feature the fixes might lean on, works, works with a gap, or missing, with file:line. Start from `docs/agents/FEATURE_MENU_DIGEST.md` and confirm in the engine.
- [ ] **Write `STORY_FACTS.md`** from the topic digests (one writer on the Opus-routed model; `references/story-facts.md`), and commit it. Its section 9, open inconsistencies, is the first list of findings.
- [ ] **Coherence read** (Opus-routed, read-only; `references/reviewer-brief.md`, Variant A).
  - Room by room, after every interaction: what the player now knows, what they believe they should do next, and why.
  - Score against the rules. Each finding quotes the line, names the rule, and is tagged major or minor.
  - Count the tellings of the main facts (S8) and real against cosmetic decisions per act (A1).
  - Notes per transcript part.
- [ ] **Whole-mission pattern pass** (Opus-routed, read-only; Variant B). Apply L1 to L14 to every line, document, object and interaction, split by act so the second half and the endings get a reviewer of their own. An owner who playtests the first half and finds twenty line-level faults will find twenty more in the second; do this before they play. Each finding is tagged CLEAR or OWNER.
- [ ] Questions the reads could not settle from the files go in `OPEN_CHECKS.md`; Phase 2 answers them in the code before anyone plans around them.
- [ ] **Record baselines before any edit**, in `RESUME.md`: the validator's warning count, the `reopencheck.mjs` figures for the mission, the `dialoguelint.mjs` error count, and whether `scripts/ink_runtime_check/<m>_routes/` exists. The test chain compares against these. If the mission has no routes folder or no entry in `scripts/ink_runtime_check/missions.json`, adding them is the first slice (copy the shape of `m02_routes/route.js` and an `m02` entry).

**Done when** the transcript reaches the credits on at least one route, the facts file is committed, every transcript part and every act has notes with a "not covered" list that is empty or reassigned, and the open checks are listed.

## Phase 1: owner decisions

Decisions come in two waves, and both go through a form (`references/decision-form-checklist.md`). The first wave comes before the plan is written; the second comes during Phase 2, after plan round 4.

- [ ] **Direction, before the plan.** From the coherence notes, list the calls that set the shape of the rework. m02's: no riddles, drop the up-front badge premise in favour of `lockedHint`, rework the cover and the antagonists, write review rules for later missions. The plan is written against these answers.
- [ ] **Picks, after plan round 4.** The plan's "Settled decisions" section lists each remaining call with options. They go on one form:
  - context, and a screenshot, diagram or snippet for each decision;
  - the recommended option pre-selected and tagged;
  - a notes box each;
  - inputs saved in localStorage, and a Copy picks button.
- [ ] A side session sends the form link to the main orchestrator for its list.
- [ ] **Expect feedback that reopens a decision.** In m02 the owner turned down two recommendations ("more talking"; "the cost can't be debrief text") and asked for action and visible stakes. Run that as a design sub-loop:
  - a designer on the Opus-routed model writes `DESIGN_<topic>_R1.md` with engine-checked options and what each removes from the plan;
  - review rounds as for the plan, stopping at R5;
  - republish the form with the redesigned decisions reset (bump the form's version key so stale picks clear) and any FYIs the design adds.
- [ ] Save the final picks verbatim in `OWNER_PICKS.md`. Paid steps wait for the picks.

## Phase 2: plan

- [ ] A planner on the Opus-routed model writes `PLAN_R1.md` from the coherence notes, the pattern-pass findings, `STORY_FACTS.md`, the direction decisions, the digests and the rules. Sections:
  1. The direction in one paragraph.
  2. Story spine: one timeline table that every line and document follows; the beats.
  3. Cover and opposition: what each antagonist does during play, and when.
  4. Stakes: what the player sees get worse, and the cost shown at each choice.
  5. Lock-by-lock table (P1: what the player does, why, and whether it is fun).
  6. NPC purpose table (S4).
  7. Dialogue rewrite list per ink file, with line numbers; documents.
  8. Bug fixes; settled decisions with options.
  9. Implementation slices; checks for the implementer.
- [ ] **Slices.** Engine work first, as separate slices (E1a, E1b...), each with unit tests, a demo in an existing test scenario and a live proof. Then scenario and ink slices sized for one Sonnet builder (about 80 tool calls), with design-heavy ones marked for the Opus-routed model.
  - After round 1, split the plan into `PLAN/00_shared.md` (terms, the numbers sheet, rules, build order) and one file per slice, so each reviewer, rewriter and builder reads only its part. Every in-game line has one owning slice.
  - Each row is buildable without judgement: file, a current-text fragment that occurs exactly once at head, the final text, voiced or not, word count. A row relies only on slices earlier in the build order.
  - A slice that mixes scenario wiring and ink is written as two build briefs.
  - Each slice names the tests that fail if it is undone, its route changes, its voiced-line count and its proof-matrix rows (`PLAN/90_proofs.md`).
- [ ] **State sweep.** The plan carries a table of every NPC (bedside and ambient characters, phone contacts and document screens included) against every decision route × outcome state × knocked-out NPC × way the crisis can end. Each cell has a line, a guard, or "says nothing, because...". A character left out speaks its opening lines after the ending; m02 missed three bedside characters, then a fourth.
- [ ] **Re-entry and reload.** For each conversation, the plan lists the knots that offer choices and the guard each gets for state that can change while the conversation is parked; a resumed phone or chat re-enters that knot, not `start`. For each line that claims a physical fact (an NPC at a bedside), it says what keeps the fact true after a reload and when the room was unloaded.
- [ ] **Adjacent text.** For each fact the plan changes, it lists every other place that states it: objective titles, choice text, credits, ops boards, barks, timed texts, hints, notes.
- [ ] **Review rounds** (`references/reviewer-brief.md`, Variant C).
  - Round 1 on the Opus-routed model. Later rounds follow AGENTS.md "Cheaper later rounds": Sonnet deltas from round 2; back to the Opus-routed model after a Sonnet major or a new design decision.
  - After each round a planner (Sonnet from the findings file, as AGENTS.md "Brief for small contexts" has it; the Opus-routed model only when the rewrite needs a new design decision) **rewrites the plan as a standalone document**: no "changed in R2", no finding numbers, no "was" or "previously", nothing that needs the reviews to make sense. Builders read the plan cold, and a plan that argues with its reviews gets built wrongly.
  - Split reviewers and rewriters by plan file from round 2, and tell each what has already landed.
  - Every finding gets an outcome in the review file: fixed, withdrawn with the reason, or deferred with the reason.
  - **Stop at the first clean round** (owner, 6 Dec 2026, replacing the old five-round minimum); plan reviews stop at round 3 at most, per AGENTS.md "Iterating". Leftover majors and minors go in the plan as open, with the reason.
- [ ] **Merging a redesign into the plan.** The new plan is the previous plan minus the sections the design replaces, plus the final design and its last-round minors.
  - A Sonnet planner copies the previous plan and edits it; it does not write from scratch. Planners run out of context near 150k, so give them the digests, not the scenario. Expect to split the merge over two agents.
  - Then one read-only consistency check of the merged plan. m02's found 3 blockers and 16 majors where the old and new sections met. Fix every one before the build starts.

**Done when** the plan has had its rounds, every finding has an outcome, the owner's picks are in, and the consistency check is clean.

## Phase 3: build in slices

Engine slices first, each on its own branch from main, reviewed (Opus-routed round 1, Sonnet deltas) and sent to the main orchestrator for a train. Content slices start on one story branch once the engine they need has landed or been merged in.

For each content slice:

- [ ] Brief one builder from `references/fixer-brief.md` with its slice file and the shared file only, plus carry-overs from earlier slice handovers. Sonnet by default, the Opus-routed model where the plan marks the slice design-heavy. Two agents may run at once only on separate files.
- [ ] When the builder reports, check its claims before the next slice starts: `git show --stat` against the report, the chain re-run, no limit loosened (`references/fixer-brief.md`, notes).
- [ ] **The test chain**, on every slice that touches the mission:
  1. `./scripts/compile-ink.sh <scenario>`: 0 failed.
  2. `ruby scripts/validate_scenario.rb scenarios/<scenario>/scenario.json.erb`: 0 errors, and no more warnings than the baseline. The baseline moves when main is merged in; record the post-merge value.
  3. `tools/run-ink-routes.sh` (runs every mission's routes, so a failure may be another mission's; check the name): every route passes. The mission's own routes carry a `{"maxRun": 9}` step, which is never raised: a route that exceeds it has too long a run of lines, so trim the text. Add routes for each new branch the slice opens.
  4. `node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json <scenario>`: the mission's figures no worse than the Phase 0 baseline.
  5. `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<scenario>/`: no new `error` findings on changed lines (it always exits 0, so read the output). Also `bin/test-js test/js/dialoguelint-wordcap-exempt.test.mjs`: the list of over-cap lines that keep cached audio is pinned, and an edit to a listed line makes it an error again (a changed line is a new recording, so trim it). `node scripts/ink_runtime_check/tagdiff.mjs --ref <base> scenarios/<scenario>` explains every difference in existing ink.
  6. Every test file that names the mission, JS and Rails: build the list once with `grep -rl "<m>\|<scenario>" test/` and put it in every brief (a chain of `test/js/<m>-*.test.mjs` alone missed a Rails test pinning one speaker's clips). Plus the tests the slice adds. A mission's tests also pin its route fixtures (`r<n>` pins): a new branch adds a pin. Use `bin/test-js`, not `node --test`, which corrupts the output of these tests (see the header of `bin/test-js`).
  7. `tools/check_mapping_index_drift.rb main scenarios/<scenario>/scenario.json.erb`: exit 0 (a shift is a warning; exit 1 blocks).
  8. `test/js/ops-unchanged-validator.test.mjs` pins the validator output and graph of a fixed scenario list (`SCENARIOS` in the file: m01 and m02 among them). If `<scenario>` is on that list, re-record it with `OPS_UNCHANGED_ONLY=<scenario> OPS_UNCHANGED_RECORD=1 node test/js/ops-unchanged-validator.test.mjs` from a tree with no validator, graph or schema edits, and commit the fixture. If it is not on the list (m05 is not), run the test as it stands to confirm it still passes. Never re-record to silence a failure in another scenario.
  9. When the ending, a test scenario or a `missionConclusion` task changes, also run the full `bin/rails test test/unit` and `bin/test-js test/js/combat-stats-golden.test.mjs` before the hash, not only the mission's own tests. Train 685 went red on `test/unit/scenario_ending_bypass_test.rb` and a missing combat-stats golden entry.
  10. Full `bin/test-js` at the end of each fix batch and before the hash, with no headless browsers open (a full run under browser load froze the machine during m02). `bin/rubocop` on any touched Ruby.
- [ ] **Writer pattern for text-heavy slices (ink, barks, texts, debrief).** An Opus-routed writer produces an exact-text **SPEC** and edits nothing: each row has a quoted anchor (a current-text fragment that occurs once, not a line number), the final text, voiced or not, and the word count. Sonnet applies the spec with a narrow reading list (the spec, the shared file, the files it edits; line ranges where the file is large). Opus writers that edited directly ran out of context three times on m02 and m03, each before a single edit. Split ink from scenario data into two briefs. Give the spec writer the unchecked questions as a list, and have it say which it settled in the engine.
- [ ] Commit the slice by explicit paths. Write `slices/S<n>_REPORT.md`: commits, checks with counts, new and changed voiced lines (old → new), facts changed that `STORY_FACTS.md` must follow, a skipped list with reasons, carry-overs for later slices, and what was not checked.
- [ ] **Dialogue review, then voicing**, once the line-writing slices are done:
  - Run `npc-dialog-review` on the inventory of new and changed voiced lines only (`references/reviewer-brief.md`, Variant E), and fix them. It reads each line in its knot, so it also finds faults in the logic around the lines: m02's found a guard that let one character say a patient had been brought back after another had said she died.
  - Voice with `tts-audio`, once the dialogue review is clean (AGENTS.md: generate a mission's audio only after its dialogue is signed off). Voicing is accepted without asking (owner, 22 Nov); ask only about lines whose reading is uncertain. Baked-FX voices (Ghost, the Architect) need `tools/voice_fx/bake.py bake` then `bake.py check --spectral` before the commit (tts-audio rule 11).
  - Text messages and terminal text are not voiced. Check the terminal-voice behaviour before counting a phone character's lines (m02's estimate of 47 clips became 294 once the briefing, debrief and video-call lines were counted).
  - After every later fix batch that changes a voiced line, top up the clips in the same batch.

**Build review rounds** (`references/reviewer-brief.md`, Variant D) start as slices finish and reach at least round 2 before the proof matrix is run:

- [ ] Round 1 on the Opus-routed model, per slice, against the plan.
- [ ] From round 2, reviewers **run the ink instead of reading the diff**: recompile in scratch, walk each NPC with inkjs over the state grid, and drive the real reopen path on parked conversations. Every major m02 found after round 1 came from a walk.
- [ ] Each reviewer works from a **frozen export** of the commit (`git archive <hash> | tar -x -C <scratch>`), so builders and servers carry on underneath it.
- [ ] Each reviewer gets a **narrow scope** (a group of slices or a few ink files), writes findings as it goes, pins each by quoted text, and ends with a "not covered" list. The next brief starts from that list. Reviewers given the whole build stop at their context limit with part of it unread.
- [ ] One reviewer per round builds the **outcome × route × voice table**: for each death or other outcome, per route, what every character, board, console, debrief and credits line says about it. Two voices that disagree is a major.
- [ ] The reviewer checks the previous round's claims: each fix's test fails with the fix removed, each "skipped" reason holds, and the full list of the mission's test files passes.
- [ ] A Sonnet fixer closes the findings the orchestrator has decided. When a server is running from the story worktree, the fixer works in a side worktree on its own branch (`tools/wt-new.sh`, see `references/fixer-brief.md`); fast-forward the story branch to it (`merge --ff-only`) when the live run ends.
- [ ] Later rounds are deltas on a fresh export, routed as in Phase 2. A Sonnet round's major sends the next round back to the Opus-routed model, except where the fix is text or tests only (say why in the log).
- [ ] At least five rounds (owner's full-rounds rule, Phase 2). After round 5, minors only; a round past 5 runs only while a major or blocker is open.

## Phase 4: live proofs

All live work follows `references/live-proof-brief.md`: fresh games only, a mission check before any write, never a global written or a game row edited, every game id recorded, one headless browser at a time, a keyless server started from the worktree on :3002 (another free port if it is taken; never :3000, :3001, :3085 or :3086), stopped with the stop script.

- [ ] **Proof driver first** (Sonnet; `live-proof-brief.md` Variant D). A node module with `reachState` to each story state through real play, each state proven twice and once across a reload, and a README of timings and pitfalls. Without it every proof agent spends its context finding the way to the state it was sent to check.
- [ ] **Proof matrix in batches** (Haiku; `live-proof-brief.md` Variant E). Rows come from the plan's `90_proofs.md` and from reviewers' "needs live check" lists. About six rows a batch, one batch at a time, results written row by row. Every matrix has reload rows and lost-sync rows.
- [ ] **A Haiku FAIL or STUCK goes to Sonnet for diagnosis** before it counts (all five on m02 were script misreads). Read `references/gotchas.md`, "Harness artefacts", before filing anything about toasts, credits or missing lines.
- [ ] **After any merge that touches sync, objectives or reload code**, main included, re-run the lost-sync and reload rows.
- [ ] **Blind route runs** (Sonnet, one route per agent, one after another; `live-proof-brief.md` Variant B).
  - The tester has the student materials only, plays as a first-time player, and reports drag, confusion, meaningful choices and what they learned, with exact quotes.
  - Shortcut to near the part under test with `new-game.sh` (`--complete-task`, `--set`, `--unlock`, `--submit-flag`, `--start-room`, `--give`, `--carry-npc`) and log every shortcut. Things set by a shortcut are "exercised, not earned" in the earned-secrets table (`playtest-scenario`), and the run is not a pass until `tools/playtest/verify-run.rb` shows progress on the server (AGENTS.md "Verifying work").
  - One agent covers one route to the credits. m02 needed six runs to see the strike, each restore route, the endings and the credits.
  - Each run's findings go to one fix batch before the next run starts.
- [ ] **Targeted proofs** (`live-proof-brief.md` Variant C) for anything a reviewer marks "needs live proof". Write the question as yes or no, with the evidence that settles it. Two from m02:
  - "Do the antagonist's texts reach a player who never picks up the device they arrive on?" Partly: three texts were gated on first contact, and a post-decision scene had no mapping that reached it.
  - "Do the credits roll?" Yes, for about 55 s, one banner at a time; the recorder had started watching after the roll ended.
- [ ] **Re-capture the transcript** after the build, with the same recorder rules, into `<m>_playthrough_transcript_r2.md`. Cover the routes the first transcript missed and the credits banners per route.
- [ ] **Second coherence read** (Opus-routed) of the new transcript into `coherence_notes_r2.md`. m02's found a good story with four majors still open: an unsignposted channel, stale routing on the other visit order, one route that beat another on every axis, and a strike not tied to the choice.
  - Fix the majors in one batch, delta-review it on Sonnet, and prove any channel claim live.
  - A finding that is really an owner call (in m02, one recovery route being better than another in every respect) goes to the main orchestrator's list; don't decide it.
- [ ] **Sync comparison with main** (Sonnet; `live-proof-brief.md` Variant F): the same route on main and on the branch, counting and sizing `/sync_state` bodies and naming any key that grows. The rework must add no synced state that grows and is re-sent; growth present on both sides goes to the main orchestrator as an engine issue.

**Done when** every route reaches the credits in a blind run or the re-capture, every matrix row and "needs live proof" question has a result with evidence, the sync comparison shows no new growing key, and the second coherence read has no open majors except those handed to the owner.

## Phase 4b: player-experience playthrough

The coherence reads judge the story. This stage judges the player's minutes: what they read, hear and see on each route, recorded and scored. It follows the owner's request of 6 Dec: record a run that captures the whole story as the player experiences it, review it for repetition, fun and engagement, autonomy, a threat felt digitally and physically, no riddles and steady progress, and fix what it finds. Detail, scorecard and m02's numbers are in `references/px-review.md`.

- [ ] **Record.** One route script per route into `playtest<n>/`, each writing the full player-visible transcript: speech, choices, phone texts, barks, screens read, world events. The scripts click NPC text notifications (an unclicked text is unread) and follow a stated policy for confronting the insider. Haiku runs them; one browser at a time. Add a brisk route and an offline or no-cost route to the paths the mission offers.
- [ ] **Condense** each transcript with `references/condense.py` (drops event and state lines, repeated screens and barks, and movement noise; keeps everything spoken). Do not use `haiku-reader` digests for this: they were too slow.
- [ ] **Review in parts.** One Opus-routed reviewer per route, one synthesis reviewer that reads only their reports (agency, cross-route coherence, the mission's grading row), plus one on the branches no route played, read from ink and marked "from ink, not played". The scorecard: repetition, fun and engagement, agency, digital threat, physical threat, no riddles, always progressing, ending warning, motivation, natural voice, antagonist acts with consequences, coherence. Each counts B/M/m/t and ends with a "Not covered" list.
- [ ] **Fix in one batch** (writer pattern, Phase 3), review it Opus R1 then Sonnet deltas, stop at the first clean round, prove live what the review could only read, re-record only changed routes, re-voice changed lines.
- [ ] Owner calls the review raises (new art, a new room) go to the main orchestrator's list; the rest are taken and listed (rule 10).

**Done when** no major is open, every score of 2 or lower has a fix or an owner call, and the live proofs of the review's timing and ordering claims have results.

## Phase 5: close

- [ ] Top up any voiced line changed since the last voicing run. Done when `tts-audio` step 3 (`tts:wasted[<scenario>]`) shows 0 clips nothing requests and clips equal the lines expected.
- [ ] Regenerate the dungeon graph (`break-escape-dungeon-graph`) and commit the mission's own graph only.
- [ ] Bring `STORY_FACTS.md` up to the final build: every fact the fix batches changed, section 9 closed or handed to the owner.
- [ ] **Docs last**, after the last fix batch, so they are written once. Doc agents get **apply-only briefs**: the orchestrator (or a `haiku-reader`) first writes a handover note listing each edit with its source already checked, and the doc agent applies the list. Doc agents asked to verify the mission as well ran out of context before editing. Split over two agents:
  - docs, in the story worktree: `TESTING_WALKTHROUGH.md` (`walkthrough-scenario`) and `OBJECTIVES.md`;
  - the lab sheet, with `mission-lab-sheet`, in HacktivityLabSheets (the single source), on a local branch that is not pushed. The VM companion sheet is left alone.
- [ ] A Sonnet accuracy review of all three against the scenario and ink (m02's found 2 blockers, both doc errors), then a fixer for every finding.
- [ ] **Gates before any hash**, on the merged head, all green, with counts in the hash message:
  1. `./scripts/compile-ink.sh <scenario>` (a failure in a shared ink file of another mission is checked against main before it is blamed on the branch);
  2. `ruby scripts/validate_scenario.rb scenarios/<scenario>/scenario.json.erb`, no errors and no new warnings;
  3. `tools/check_mapping_index_drift.rb main scenarios/<scenario>/scenario.json.erb`, exit 0 (a shift is a warning; exit 1 blocks);
  4. the full `tools/run-ink-routes.sh` (every mission's routes, `maxRun` 9 never raised), not only the mission's own;
  5. `reopencheck.mjs` against the Phase 0 baseline;
  6. `test/js/ops-unchanged-validator.test.mjs`, re-recorded with `OPS_UNCHANGED_RECORD=1 OPS_UNCHANGED_ONLY=<scenario>` when the change is intended (a mission not on its list just runs it), and `git diff --stat` checked so no other scenario's fixture moved;
  7. `dialoguelint-wordcap-exempt` and `dialoguelint`;
  8. the mission's JS tests and the Rails tests that mention it (`grep -rl "<m>\|<scenario>" test/`), via `bin/test-js`, then the full run with no headless browser open;
  9. `bin/rubocop` on any Ruby touched;
  10. the dungeon graph regenerated, the mission's own only (`break-escape-dungeon-graph`).
  A live proof of each fix (not only its helper test) comes before the hash: helper tests have passed while the live path broke.
- [ ] **Send the hash to the main orchestrator** for a train, with:
  - main merged in, and the test counts;
  - any engine change the branch carries, with its review rounds;
  - the TTS commits;
  - the HLS branch name (the orchestrator merges it after landing);
  - branches and worktrees to clean up after landing.
  Never merge to main yourself.
- [ ] Leave `mission.json` `"playtest"` as it is. If the mission now plays end to end, propose `draft` (or ask the owner to playtest it for `ready`) on the decision page; only the owner sets `ready` (AGENTS.md, standing rules).
- [ ] Put the calls you made on the owner's behalf on the decision page as overrulable (`references/decision-form-checklist.md`).
- [ ] Add a row to the findings log in `docs/agents/STORY_COHERENCE_REVIEW_RULES.md`, and fold new rules or gotchas into it and into `references/gotchas.md`.

## Model routing

| Work | Model |
|---|---|
| Digests of ink, plans, review piles and logs | `haiku-reader` |
| Transcript recorder, PX route scripts, proof-matrix batches, scripted live checks, lookups | Haiku; Sonnet diagnoses any FAIL, STUCK or stall |
| PX playthrough review | Opus-routed for round 1, split by route group; Sonnet deltas from round 2 unless the last round had a blocker |
| Exact-text SPEC writer for ink and text slices | Opus-routed, edits nothing; Sonnet applies it |
| Coherence reads, pattern pass, facts-file writer, planners, designers, round-1 to round-3 and post-major reviews, new-lines dialogue review, design-heavy slices, engine design | The Opus-routed agent type. AGENTS.md "Choosing a model" names the current one (an owner swap can change it), so look it up rather than copying a name from here |
| Delta reviews from round 4 or after a clean round, plan merges, consistency checks, builders, fixers, the proof driver, sync comparison, blind route runs, docs, voicing | Sonnet |
| Social-engineering text (pretexting, phishing) | The agent type AGENTS.md "Which work goes to `opus48`" names for it |

Name the model on every Agent call. Every multi-step brief carries the handover rule (AGENTS.md "Writing a subagent prompt"): at about 150k tokens or 80 tool calls, commit, append a handover section to the report file, report back in 15 lines or fewer without scenario text, and stop. Agents write their report file from the first few calls, so a stop loses nothing. The orchestrator gives the next agent the note's path and does not open the note itself. Reviewers on the Opus-routed model keep "review" in the launch description so the context guard gives them more room (200k soft, 300k firm). The orchestrator keeps `RESUME.md` current after every launch and every result, because its own context is compacted too.

## Gotchas

The full list, with m02 examples, is in `references/gotchas.md`. The ones that cost most:

- A false mapping condition stops the whole mapping, `setGlobal` included, so a guarded setter needs an unguarded twin.
- A resumed phone or chat conversation re-enters the knot that holds its saved choices, so gates written only in `start` are skipped.
- A once-only movement order that fires only in a loaded room is gone after a reload, while the lines that describe it stay.
- A game started in a room other than the mission's real start can leave NPC mappings unregistered.
- A due timer or strike is held while a chat, phone or note is open.
- `window.__test` is gone once the debrief closes.
- A delayed bark is dropped if its condition no longer holds when the delay ends.
- `waitUntilIdle` holds only for conversations, notes and the VM, not for other minigames.
- Timers run on the wall clock and survive reload; one whose `setGlobal` keys already hold at load counts as fired.
- `--complete-task` does not set the globals the ink reads; add `--set`.
- Count distinct `.npc-bark` elements, never MutationObserver additions.
- Credits roll one banner at a time for about a minute, so a late watcher sees only the end screen.
- A `onceOnly` mapping whose condition fails is not used up; `delayMs` and timers re-check their condition when they fire; Ink VARs sync to globals by name; `fireOnlyWhenLoaded` only silences the validator.
- `#ending_check` inside the choice brackets asks before the choice is taken; after the brackets a phone chat drops it. A `complete_task` tag on a choice label does not run: put it in the line body.
- The engine allows talk during combat, and hostiles carry on fighting through the ending until the stand-down fix (sent for landing) is on main.
- An unclicked NPC text is an unread text, so route scripts click notifications.
- Proof scripts and recorders live in the main checkout's `tmp/handover/<stream>/proof_scripts/`, never only in a worktree's `tmp/` (removing the worktree deletes it).
- Claude Code can refuse a subagent's Write by file name; the agent then returns the text and the orchestrator saves it.
