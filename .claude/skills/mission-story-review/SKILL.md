---
name: mission-story-review
description: Story and dialogue rework of a finished Break Escape mission, read as one playthrough from briefing to credits. Records a transcript, scores it against the story coherence rules (one next step, every interaction moves the story, visible stakes, antagonists who act, no riddles), takes the open story calls to the owner on a decision form, plans and builds the rework in reviewed slices, proves it live, then voices the changed lines and updates the walkthrough and lab sheet. Trigger when the user asks to "review the story of m0X", "do a story coherence review", "the story does not hang together", "the playtester could not follow the plot", "make the stakes felt", "rework the story and dialogue of a mission", "record a playthrough transcript", or "do the m02 story treatment on <mission>". For one NPC conversation at a time use npc-dialog-review; for lock order and solvability use scenario-design-review or mission-puzzle-chains.
---

# Mission story review

Read a mission as one story, start to credits, and fix what a player would find confusing, flat or pointless. The other review skills judge a conversation at a time (`npc-dialog-review`) or a lock at a time (`mission-puzzle-chains`). This one asks whether the whole playthrough is a good story and a fun game, then reworks story structure, opposition, puzzles and lines together.

m02 Ransomed Trust is the worked example: `tmp/handover/m02_dialogue/` in the main checkout (gitignored, so it is not in a worktree or a fresh clone). `RESUME.md` there is the running log, and `references/m02-worked-example.md` maps each phase to its files. This file and the references are enough to run the process on another mission without that folder. m02's specifics (Ghost, the Ward 3 pump, Bed 2) appear below as examples, not rules.

Names used throughout: `<m>` is the short mission id (`m05`), used in output file names and test names; `<scenario>` is the scenario directory (`m05_insider_trading`), used in every command that takes a path or scenario name.

The review rules are `docs/agents/STORY_COHERENCE_REVIEW_RULES.md`: S1 to S9, A1 to A4, P1 to P4, D1 to D6, and the feature menu. Every finding cites one of them and quotes the transcript line.

Read `AGENTS.md` before starting. Its sections "Iterating", "Choosing a model", "Writing a subagent prompt", "Asking the user for input", "Verifying work" and "Housekeeping" apply throughout and are not repeated here.

References (this file is the procedure; they hold the detail):

- `references/reviewer-brief.md`: briefs for the coherence read, plan reviews and implementation reviews, full and delta.
- `references/fixer-brief.md`: brief for a slice implementer or a review fixer.
- `references/live-proof-brief.md`: briefs for the transcript recorder, blind route runs and targeted proofs, with the safety rules.
- `references/gotchas.md`: engine and harness traps, each with its m02 example.
- `references/decision-form-checklist.md`: building the owner's decision form.
- `references/m02-worked-example.md`: which m02 file shows each phase, and what each phase cost.

## Where it sits

| Skill | Relation |
|---|---|
| `mission-alignment-plan`, `mission-puzzle-chains`, `scenario-design-review` | Earlier phases of the five-phase loop (AGENTS.md). Run them first on a draft mission; this skill assumes the mission already plays to the credits. P1 to P4 overlap with puzzle chains: when the plan changes lock order, hand the lock table to `mission-puzzle-chains` for its bug sweep. |
| `npc-dialog-review` | Runs inside Phase 3 on every batch of new or changed lines, before voicing. It owns P14 (no riddle-speak) and the concision check 2l. |
| `playtest-scenario` | The driver for every live run here (the `window.__test` bridge). Its "Small things that have each cost a run" applies to every live brief. Where it differs from this skill on servers, see `references/live-proof-brief.md`, "Where this differs from playtest-scenario". |
| `tts-audio` | Phase 3 voicing and every top-up after a fix batch. It needs a Gemini key, so voicing is not run from the keyless servers used for live proofs. |
| `walkthrough-scenario`, `mission-lab-sheet` | Phase 5, last. |
| `mission-office-life` | Separate. Office life never gates the story, and a story rework does not move office-life NPCs. |

## The loop

```
transcript + digests -> coherence read -> direction decisions -> plan R1..R4 -> decision form
  -> (redesign sub-loop R1..R5 if the owner reopens a call) -> merged plan + consistency check
  -> engine slices (own branches, trained) -> content slices -> dialogue review -> voicing
  -> blind route runs + fix batches -> implementation review R1..R5 (+ fixes)
  -> transcript re-capture -> second coherence read + fixes + targeted live proofs
  -> docs and lab sheet -> accuracy review -> hash to the main orchestrator
```

The live work in Phase 4 and the review rounds overlap in time: a fixer works in a second worktree while a recorder or blind tester uses the story worktree.

## Standing rules

1. **The story must deliver** (owner; README_ink_best_practices "Story goals"):
   - Agency: choices change what happens, and each act has at least one real decision.
   - Every interaction advances the story: a new fact, lead or lever, or things visibly get worse.
   - High stakes shown through action. Antagonists act in the world during play: a hostile NPC, an escalation, a patient at risk.
   - The cost of a choice is clear when the player makes it, and the result plays out where the player can see it. Debrief text alone does not count.
   - Natural register, brisk pace.
   - Conversations are short or deep at the player's choice: the essentials in the first lines, an exit always on offer, depth in the hub.
2. **Wording.**
   - NPCs say the plain meaning: no riddles, teasers, quotable buttons or metaphors standing in for instructions.
   - They/them for anyone whose pronoun the scenario does not state (m02 swept Ghost to they/them in the ink, the debrief and the lab sheet).
   - UK English throughout.
3. **Never spell out a puzzle clue to unstick a tester.** Use the hint layers: HaX's ladder, `lockedHint`, the lab sheet's Nudge and Recipe. A stuck blind tester is a finding about signposting, not a reason to print the answer.
4. **Voiced lines.**
   - At most 30 words face to face and 25 on a phone (the validator and `dialoguelint.mjs` caps). Timed texts count as phone lines.
   - No printed variables, inline alternatives (`Five|Six`) or stage directions in spoken text. Use `#delivery:` for direction.
   - Spoken lines live in scenario data (NPC JSON bark fields or ink), never in engine strings.
   - `npc-dialog-review` runs on each batch of new lines before they are voiced.
5. **eventMappings are append-only.** The server keys them by index.
   - A new mapping goes last on its owner's list.
   - Editing a condition or text in place is fine. Deleting or reordering is not: retire a mapping with a never-true condition.
   - Run `tools/check_mapping_index_drift.rb main scenarios/<scenario>/scenario.json.erb` before every hash (against the merge base until main is merged in).
   - Keep a fingerprint test of the mission's append order, with a mutation check that a swapped twin pair fails. m02's is in `test/js/m02-ghost-strike.test.mjs`, which lands with the m02 story branch (train 623); until then find it with `git log --all -- test/js/m02-ghost-strike.test.mjs`.
6. **One settled-fate rule per life-or-death outcome.** Write it once as a condition and use the same rule in the credits, terminals, the debrief, the antagonist's lines and every ops board. m02's Bed 2 rule: `patient_bed2_deceased || (arrest_known_at_decision && warning_seen && !ward_recovering)`. A screen that reads a different global for the same fate is a finding.
7. **VM flags stay required and diegetic.** Agents never open SecGen XML, `scenarios/*/secgen/` or the four exploit field guides. Device addresses and similar details stay in the game layer. VM questions go to the user.
8. **Shared tree.**
   - Work in a worktree on a branch, never on main.
   - Stage explicit paths only, read `git diff --cached --stat`, and commit before any test or live run.
   - Delete by moving to `tmp/delete/`.
   - Merge main into the branch after every train that lands, then re-run the drift check and the mission's tests.
9. **Every new mechanic gets full tests:** unit tests, a demo in an existing test scenario, and a live headless proof. A new Mission row needs the owner, through the main orchestrator; fold demos into an existing non-fixture test scenario instead (grep Hacktivity's `test/` first).
10. **Owner questions.** Story picks are many decisions that each need context, so AGENTS.md "Asking the user for input" sends them to a review page, not the checkbox question tool. The main orchestrator publishes the page and gives the user the link. A side session builds the page and sends the link to the main orchestrator (called AC0 or BE0 in the m02 stream) for its decisions list; it does not ask the user itself. Anything small enough for one question can use the question tool when you are the main orchestrator.

## Outputs

Everything lives in `tmp/handover/<m>_dialogue/` in the main checkout. It is gitignored, so it survives branch switches; worktree notes are lost when a worktree is removed.

- `<m>_playthrough_transcript.md`, and after the build `<m>_playthrough_transcript_r2.md`.
- `coherence_notes_part<N>.md`, then `coherence_notes_r2.md`.
- `EXISTING_INVENTORY.md`, `FEATURE_PROBE.md`, `OPEN_CHECKS.md` (Phase 0 digests).
- `OWNER_PICKS.md`; `artifacts/INDEX.md` and each form's source.
- `PLAN_R<n>.md` and `PLAN_R<n>_REVIEW_R<n>.md`; for a redesign sub-loop, `DESIGN_<topic>_R<n>.md` with its reviews.
- `engine/` (engine slice reports), `slices/` (slice reports, live proofs, blind runs, shots), `reviews/` (implementation reviews and fix logs).
- `RESUME.md`: a timestamped line per event, a handoff block before any compaction, every game id used (never reuse one), and open owner asks.

## Phase 0: transcript, digests, coherence read

- [ ] **Record the transcript.** A recorder plays the mission start to credits on a keyless server and writes, in order:
  - the briefing and every conversation line;
  - every choice menu with all options shown and the one taken marked;
  - notes, terminals, toasts, objectives, barks and phone messages;
  - a one-line door log saying how each door opened.
- [ ] Split the run into parts of about 80 tool calls, one fresh game per part (m02 needed three parts at first and five on the re-capture). Brief from `references/live-proof-brief.md`, recorder variant. The recorder appends to the file as it goes.
- [ ] Recorder model: Haiku first. If Haiku stalls on a harness step (m02 part 1 stuck at a key-mode picker), re-run that part on Sonnet.
- [ ] **Digest before planning.** Checking existing mechanics before the plan saved m02 a review round.
  - A Haiku reader writes `EXISTING_INVENTORY.md`: aims, tasks, globals, mappings, timers, NPCs and items, with file:line.
  - A probe (Haiku or Sonnet) writes `FEATURE_PROBE.md`: for each engine feature the fixes might lean on, works, works with a gap, or missing, with file:line. Start from `docs/agents/FEATURE_MENU_DIGEST.md` and confirm in the engine.
- [ ] **Coherence read** (Opus, read-only; `references/reviewer-brief.md`, coherence variant).
  - Room by room, after every interaction: what the player now knows, what they believe they should do next, and why.
  - Score against the rules. Each finding quotes the line, names the rule, and is tagged major or minor.
  - Count the tellings of the main facts (S8) and real against cosmetic decisions per act (A1).
  - Notes per transcript part.
- [ ] Questions the read could not settle from the files go in `OPEN_CHECKS.md`; Phase 2 answers them in the code before anyone plans around them.
- [ ] **Record baselines before any edit**, in `RESUME.md`: the validator's warning count, the `reopencheck.mjs` figures for the mission, the `dialoguelint.mjs` error count, and whether `scripts/ink_runtime_check/<m>_routes/` exists. The test chain compares against these. If the mission has no routes folder or no entry in `scripts/ink_runtime_check/missions.json`, adding them is the first slice (copy the shape of `m02_routes/route.js` and an `m02` entry).

**Done when** the transcript reaches the credits on at least one route, every part has notes, and the open checks are listed.

## Phase 1: owner decisions

Decisions come in two waves, and both go through a form (`references/decision-form-checklist.md`).

- [ ] **Direction, before the plan.** From the coherence notes, list the calls that set the shape of the rework. m02's: no riddles, drop the up-front badge premise in favour of `lockedHint`, rework the cover and the antagonists, write review rules for later missions. The plan is written against these answers.
- [ ] **Picks, after plan round 4.** The plan's "Settled decisions" section lists each remaining call with options. They go on one form:
  - context, and a screenshot, diagram or snippet for each decision;
  - the recommended option pre-selected and tagged;
  - a notes box each;
  - inputs saved in localStorage, and a Copy picks button.
- [ ] A side session sends the form link to the main orchestrator for its list.
- [ ] **Expect feedback that reopens a decision.** In m02 the owner turned down two recommendations ("more talking"; "the cost can't be debrief text") and asked for action and visible stakes. Run that as a design sub-loop:
  - an Opus designer writes `DESIGN_<topic>_R1.md` with engine-checked options and what each removes from the plan;
  - review rounds as for the plan, stopping at R5;
  - republish the form with the redesigned decisions reset (bump the form's version key so stale picks clear) and any FYIs the design adds.
- [ ] Save the final picks verbatim in `OWNER_PICKS.md`. Paid steps wait for the picks.

## Phase 2: plan

- [ ] An Opus planner writes `PLAN_R1.md` from the coherence notes, the direction decisions, the digests and the rules. Sections, following m02's `PLAN_R5.md`:
  1. The direction in one paragraph.
  2. Story spine: one timeline table that every line and document follows; the beats.
  3. Cover and opposition: what each antagonist does during play, and when.
  4. Stakes: what the player sees get worse, and the cost shown at each choice.
  5. Lock-by-lock table (P1: what the player does, why, and whether it is fun).
  6. NPC purpose table (S4).
  7. Dialogue rewrite list per ink file, with line numbers; documents.
  8. Bug fixes; settled decisions with options.
  9. Implementation slices; checks for the implementer.
- [ ] **Slices.** Engine work first, as separate slices (E1a, E1b...), each with unit tests, a demo in an existing test scenario and a live proof. Then scenario and ink slices sized for one Sonnet implementer (about 80 tool calls), with design-heavy ones marked Opus. Each slice lists its files and line numbers, tests, route changes and voiced-line count.
- [ ] **Review rounds** (`references/reviewer-brief.md`, plan variant).
  - Round 1 on Opus. Later rounds follow AGENTS.md "Cheaper later rounds": Sonnet deltas from round 4, or after an Opus round with no blockers or majors; back to Opus after a Sonnet major or a new design decision.
  - After each round the planner **rewrites the plan as a standalone document**: no "changed in R2", no finding numbers, nothing that needs the reviews to make sense.
  - Every finding gets an outcome in the review file: fixed, withdrawn with the reason, or deferred with the reason.
  - **Five rounds at least, five at most** unless a blocker is open. AGENTS.md "Iterating" says two to five; the owner's full-rounds rule (15 Nov 2026, also stated in `mission-office-life`) makes five the minimum for phases like this one, with minors only after round 5. Leftover majors and minors go in the plan as open, with the reason.
- [ ] **Merging a redesign into the plan.** m02's PLAN_R5 was PLAN_R4 minus the replaced section, plus DESIGN_STAKES_R5 and its R5 minors.
  - A Sonnet planner copies the previous plan and edits it; it does not write from scratch. Planners run out of context near 150k, so give them the digests, not the scenario. Expect to split the merge over two agents.
  - Then one read-only consistency check of the merged plan. m02's found 3 blockers and 16 majors in the seams. Fix every one before the build starts.

**Done when** the plan has had its rounds, every finding has an outcome, the owner's picks are in, and the consistency check is clean.

## Phase 3: build in slices

Engine slices first, each on its own branch from main, reviewed (`opus55` round 1, Sonnet deltas) and sent to the main orchestrator for a train. Content slices start on one story branch once the engine they need has landed or been merged in.

For each content slice:

- [ ] Brief one implementer from `references/fixer-brief.md` with only its part of the plan, plus carry-overs from earlier slice reports. Sonnet by default, `opus55` where the plan marks the slice design-heavy. Two agents may run at once only on separate files (m02 split one slice into scenario wiring on Opus and ink lines on Sonnet).
- [ ] **The test chain**, on every slice that touches the mission:
  1. `./scripts/compile-ink.sh <scenario>`: 0 failed.
  2. `ruby scripts/validate_scenario.rb scenarios/<scenario>/scenario.json.erb`: 0 errors, and no more warnings than the baseline. The baseline moves when main is merged in; record the post-merge value.
  3. `tools/run-ink-routes.sh` (runs every mission's routes, so a failure may be another mission's; check the name): every route passes. The mission's own routes carry a `{"maxRun": 9}` step. Add routes for each new branch the slice opens.
  4. `node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json <scenario>`: the mission's figures no worse than the Phase 0 baseline.
  5. `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<scenario>/`: no new `error` findings on changed lines (it always exits 0, so read the output). `node scripts/ink_runtime_check/tagdiff.mjs --ref <base> scenarios/<scenario>` explains every difference in existing ink.
  6. The mission's node tests and the new ones the slice adds: `bin/test-js test/js/<m>-*.test.mjs`. Use `bin/test-js`, not `node --test`, which corrupts the output of these tests (see the header of `bin/test-js`).
  7. `tools/check_mapping_index_drift.rb main scenarios/<scenario>/scenario.json.erb`: 0 failures.
  8. `test/js/ops-unchanged-validator.test.mjs` pins the validator output and graph of a fixed scenario list (`SCENARIOS` in the file: m01 and m02 among them). If `<scenario>` is on that list, re-record it with `OPS_UNCHANGED_ONLY=<scenario> OPS_UNCHANGED_RECORD=1 node test/js/ops-unchanged-validator.test.mjs` from a tree with no validator, graph or schema edits, and commit the fixture. If it is not on the list (m05 is not), run the test as it stands to confirm it still passes. Never re-record to silence a failure in another scenario.
  9. Full `bin/test-js` at the end of each fix batch and before the hash, with no headless browsers open (a full run under browser load froze the machine during m02). `bin/rubocop` on any touched Ruby.
- [ ] Commit the slice by explicit paths. Write `slices/S<n>_REPORT.md`: commits, checks with counts, new and changed voiced lines (old → new), carry-overs for later slices, and what was not checked.
- [ ] **Dialogue review, then voicing**, once the line-writing slices are done:
  - Run `npc-dialog-review` on the inventory of new and changed voiced lines only (m02's S11a found 17 findings in about 180 lines), and fix them.
  - Voice with `tts-audio`. Voicing is accepted without asking (owner, 22 Nov); ask only about lines whose reading is uncertain. Baked-FX voices (Ghost, the Architect) need `tools/voice_fx/bake.py bake` then `bake.py check --spectral` before the commit (tts-audio rule 11).
  - Text messages and terminal text are not voiced. Check the terminal-voice behaviour before counting a phone character's lines (m02's estimate of 47 clips became 294 once the briefing, debrief and video-call lines were counted).
  - After every later fix batch that changes a voiced line, top up the clips in the same batch.

**Implementation review rounds** (`references/reviewer-brief.md`, implementation variant) run alongside Phase 4:

- [ ] Round 1 on `opus55`, reading the whole branch diff against the plan.
- [ ] A Sonnet fixer closes the findings. When a recorder or blind tester is using the story worktree, the fixer works in a second worktree on its own branch; fast-forward the story branch to it afterwards.
- [ ] Later rounds are deltas. A round that found a major sends the next one to Opus. m02: R1 and R2 each found a major, so R2 and R3 ran on Opus; R4 and R5 ran on Sonnet. A Sonnet round's major may stay on Sonnet when the fix is text or tests only; say why in the log.
- [ ] At least five rounds (owner's full-rounds rule). After round 5, minors only; a round past 5 runs only while a major or blocker is open.

## Phase 4: live proofs

All live work follows `references/live-proof-brief.md`: fresh games only, a mission check before any write, one headless browser at a time, a keyless server started from the worktree on :3002 (another free port if it is taken; never :3000, :3001, :3085 or :3086), stopped with the stop script.

- [ ] **Blind route runs** (Sonnet, one route per agent, one after another).
  - The tester has the student materials only, plays as a first-time player, and reports drag, confusion, meaningful choices and what they learned, with exact quotes.
  - Shortcut to near the part under test with `new-game.sh` (`--complete-task`, `--set`, `--unlock`, `--submit-flag`, `--start-room`, `--give`, `--carry-npc`) and log every shortcut. Things set by a shortcut are "exercised, not earned" in the earned-secrets table (`playtest-scenario`), and the run is not a pass until `tools/playtest/verify-run.rb` shows progress on the server (AGENTS.md "Verifying work").
  - One agent covers one route to the credits. m02 needed six runs to see the strike, each restore route, the endings and the credits.
  - Each run's findings go to one fix batch before the next run starts.
- [ ] **Targeted proofs** for anything a reviewer marks "needs live proof". Write the question as yes or no, with the evidence that settles it. m02's:
  - "Does Ghost's channel reach a player who never picks up the device?" (`slices/M1_GHOST_CHANNEL_PROOF.md`): partly. Three texts were gated on first contact, and a post-decision scene had no mapping that reached it.
  - "Do the credits roll?" (`slices/CREDITS_PROBE.md`): yes, for about 55 s, one banner at a time; the recorder had started watching after the roll ended.
- [ ] **Re-capture the transcript** after the build, with the same recorder rules, into `<m>_playthrough_transcript_r2.md`. Cover the routes the first transcript missed and the credits banners per route.
- [ ] **Second coherence read** (Opus) of the new transcript into `coherence_notes_r2.md`. m02's found a good story with four majors still open: an unsignposted channel, stale routing on the other visit order, one route that beat another on every axis, and a strike not tied to the choice.
  - Fix the majors in one batch, delta-review it on Sonnet, and prove any channel claim live.
  - A finding that is really an owner call (m02's "Combined beats Offline") goes to the main orchestrator's list; don't decide it.
- [ ] A Haiku "stuck" or "missing" claim is checked on Sonnet before it counts. Read `references/gotchas.md`, "Harness artefacts", before filing anything about toasts, credits or missing lines.

**Done when** every route reaches the credits in a blind run or the re-capture, every "needs live proof" question has a yes or no with evidence, and the second coherence read has no open majors except those handed to the owner.

## Phase 5: close

- [ ] Top up any voiced line changed since the last voicing run. Done when `tts-audio` step 3 (`tts:wasted[<scenario>]`) shows 0 clips nothing requests and clips equal the lines expected.
- [ ] Regenerate the dungeon graph (`break-escape-dungeon-graph`) and commit the mission's own graph only.
- [ ] **Docs last** (m02's S14), split over two agents:
  - docs, in the story worktree: `TESTING_WALKTHROUGH.md` (`walkthrough-scenario`) and `OBJECTIVES.md`;
  - the lab sheet, with `mission-lab-sheet`, in HacktivityLabSheets (the single source), on a local branch that is not pushed. The VM companion sheet is left alone.
- [ ] A Sonnet accuracy review of all three against the scenario and ink (m02's found 2 blockers, both doc errors), then a fixer for every finding.
- [ ] Final checks on the merged head: drift 0 against main, full `bin/test-js` green, ops-unchanged passing.
- [ ] **Send the hash to the main orchestrator** for a train, with:
  - main merged in, and the test counts;
  - any engine change the branch carries, with its review rounds;
  - the TTS commits;
  - the HLS branch name (the orchestrator merges it after landing);
  - branches and worktrees to clean up after landing.
  Never merge to main yourself.
- [ ] Add a row to the findings log in `docs/agents/STORY_COHERENCE_REVIEW_RULES.md`, and fold new rules or gotchas into it and into `references/gotchas.md`.

## Model routing

| Work | Model |
|---|---|
| Transcript recorder, scripted live checks, digests | Haiku; Sonnet if Haiku stalls or reports "stuck" |
| Coherence reads, planners, designers, round-1 and post-major reviews, design-heavy slices, engine design | Opus (`opus55` agent type) |
| Plan merges, consistency checks, slice implementers, fixers, delta reviews, blind route runs, docs, voicing | Sonnet |
| Social-engineering text (pretexting, phishing) | `opus48` on a CVP account |

Name the model on every Agent call. Every multi-step brief carries the handover rule: at about 150k tokens or 80 tool calls, commit, append a handover section to the report file, report back in 15 lines or fewer and stop. Opus reviewers keep "review" in the launch description so the context guard gives them more room.

## Gotchas

The full list, with m02 examples, is in `references/gotchas.md`. The ones that cost most:

- A false mapping condition stops the whole mapping, `setGlobal` included, so a guarded setter needs an unguarded twin.
- A delayed bark is dropped if its condition no longer holds when the delay ends.
- `waitUntilIdle` holds only for conversations, notes and the VM, not for other minigames.
- Timers run on the wall clock and survive reload; one whose `setGlobal` keys already hold at load counts as fired.
- `--complete-task` does not set the globals the ink reads; add `--set`.
- Count distinct `.npc-bark` elements, never MutationObserver additions.
- Credits roll one banner at a time for about a minute, so a late watcher sees only the end screen.
- Claude Code can refuse a subagent's Write by file name; the agent then returns the text and the orchestrator saves it.
