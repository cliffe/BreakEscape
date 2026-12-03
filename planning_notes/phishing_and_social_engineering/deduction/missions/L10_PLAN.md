# L10 plan: calling the lodge (`eh_lodge`) done

Status: PLAN ONLY. Nothing here has been run, generated or edited. Written 3 Dec 2026 from `build/deduction`
(HEAD 9c14c7e89). Authority: `EH_LODGE_PLAN.md` section 19 row L10 ("Design review and dialogue review (Opus); Haiku
scripted regression including a run that reaches all 17 cells, a reload mid-carry, and a hasty route; Sonnet persona
runs; one blind playtest ... using the table columns of `P10_BL_RESULTS.md` plus 'read marks as notes' and 'knew the case
end from the mission end'"), `docs/agents/DEDUCTION_BUILD_BRIEF.md` (rules below), `OWNER_ANSWERS_2026-12-03.md`.

## 0. Rules every step follows (from the build brief)

- Work in `/data/be-deduction` only. Port **3043** (`PLAYTEST_PORT=3043`), Node 22 first on PATH
  (`/home/deploy/.local/node-v22.11.0-linux-x64/bin`), `TMPDIR=/data/tmp`, scratch `/data/tmp/scratch/ded-l10-<step>/`.
  Check `df -h / /data` first; stop and report below 2 GB free (it was 1.8 GB on 3 Dec: free space is a precondition for
  steps 3, 5 and 17).
- **Never `rm`.** Use `tools/safe-rm.sh`; if it refuses, list the file in the report.
- **No live games** are started by this plan's author. Every live step below is run by the named agent, one live
  session at a time on 3043 (a second game on the same port moves the shared server state), tab visible and focused.
- **Commits:** `git reset -q` first, then `git diff --cached --name-only` must list only your paths, then
  `git commit -m "L10-<step>: ..." -- <explicit paths>`. Never `git add .`, `-N`, stash, checkout or a bare commit. No
  push (the orchestrator pushes; BE0 lands).
- Validator always `--no-graph`. Rails tests only under `flock /home/deploy/BreakEscape/tmp/tests.lock bin/rails test <files>`.
- Reports at most 15 lines; **no scenario, phishing or attack text** (ids, numbers, file:line). A classifier stop is
  reported with the exact message, never reworded round; the sub-task moves to `opus48` (CVP) per the playtest model split.
- Untracked `scenarios/eh_lodge/ink/*.ink.json` exist in the tree now (compiled output of the L3 pass). Whoever freezes
  the dialogue (step 1) recompiles and commits them, or confirms they are generated and ignored.

## 1. What exists, and the gates it leaves

| Input | State | What L10 takes from it |
|---|---|---|
| `L6_LIVE_RUN.md` (tide bar, Haiku script, Parts 0 to 5) | Written, **not run** at time of writing | Step 9 re-runs it on the final tree |
| `L7_LIVE_RUN.md` (end game; runs 1 to 3 plus the Part 5 re-run setup for the staged finale, 9dde63833) | Partly run (Sonnet live runs 1 to 3). Open engine questions 1 to 7 (hook B approach, exit stall, punch reach and target, stands figure reveal, stands rings, toast queue, gate Esc) and two BLOCKED rows (backfire figures `eh_end_a/_b`, sea door) | Step 9 and 12 re-check each; step 8 retires the BLOCKED rows |
| `reviews/EH_LODGE_R1.md`, `EH_LODGE_R7_R1.md`, `L2_R1`, `L3_R1`, `L3S_L3C_R1`, `L4_L5_R1`, `L6_R1`, `L7_R1` (0 blockers, 2 majors M1 aim visible from the first minute, M2 worst case not shown winnable or fun, 11 minors), `L7_STAGED_R1`, `EP1_R1`, `EP3_R1` | Landed | Step 0 builds one **open-findings ledger** from them; each major and minor is closed with a commit or a written reason before the sign-offs |
| `L7L_LIGHTING_PLAN.md` | Plan only; no `lighting` block applied (L6 R1 M1: every `lighting_dip` is a no-op until it lands) | Step 5 |
| `L8_ART_NEEDS.md` (20 ranked stand-ins, 20 prompts under `art_prompts/`) | Landed (9c14c7e89); nothing generated | Step 6 |
| `L9_TTS_PLAN.md` (nothing voiced; about 333 to 347 clips, about 16 MB, about $0.40; 7 decisions) | Plan only | Step 3 and 4 |
| **In progress, reference by name, not yet landed:** `LODGE_DIALOGUE_R1`, `LODGE_DESIGN_R1`, `LODGE_BLIND_1`, `EH_LODGE_WALKTHROUGH` | Not landed | Steps 1, 2, 10 and 14 consume them; a step that needs one waits for it (marked "needs") |

Owner decisions that gate steps (all go through **BE0's decision form**; packets never talk to BE0):

| Gate | Needed for | Source |
|---|---|---|
| **G-ART** the owner's art picks (A1 Dreamer first, then A4 cast, A5 handler, A3 robes unless an existing robed sprite fits) | step 6, 7 | `OWNER_ANSWERS_2026-12-03.md` `lodge_o3_art: yes` is the go to generate; the **picks between alternatives** are still owed |
| **G-VOICE** the voice picks (handler accent, the other nine voices, desk line, hostiles, fixed wording for the handler's variable lines, cost and scope) | step 3, 4 | `L9_TTS_PLAN.md` section 7, decisions 1 to 7; O3 covers the handler only |
| **G-FINALE** the finale-tuning questions on BE0's form (what the owner decides about the Dreamer's punch reach, ring numbers and HP, the worst-case fight, per `L7_LIVE_RUN.md` engine questions 3 and 5 and `L7_R1` M2) | step 8 closing, 9, 12 (the final numbers); not needed to start them | `L7_LIVE_RUN.md` lines 281 to 289 |
| **G-COLLECT** where the mission lives (collection `testing` today, `mission.json`) | step 15 | see step 15 |
| G-DISK a go on disk for the commits of audio and art (`/data` 94 percent) | step 4, 7 | `L9_TTS_PLAN.md` section 5 |

## 2. The ordered checklist

Order is the build order; "parallel" says what may overlap. Model routing follows the plan row (Opus reviews, Haiku scripted
runs, Sonnet persona runs and generation) and the playtest split (reviews `opus55`; play on Sonnet or Haiku; a classifier
stop moves that sub-task to `opus48`). Each step ends in a commit (the evidence file, plus any fix) unless it says "no commit".

### Phase A: close the open findings and freeze (serial, then fan out)

| # | Step | Owner and model | Gate | Proof |
|---|---|---|---|---|
| 0 | **Findings ledger.** One table of every open M and m from the landed reviews plus `LODGE_DESIGN_R1` and `LODGE_DIALOGUE_R1` when they land: id, file:line, fixed in (hash) or "accepted, because". Includes L7 R1 M1 (aim `locked`) and M2 (worst case) | `haiku-reader` to gather; `opus55` orchestrator builds | needs `LODGE_DESIGN_R1`, `LODGE_DIALOGUE_R1` | `missions/reviews/L10_LEDGER.md`: zero rows "open" |
| 1 | **Dialogue freeze.** Apply the dialogue review's fixes, recompile (`scripts/compile-ink.sh eh_lodge`), then run `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/eh_lodge/`, `inkcheck.js`, `loopcheck.js` and `test/js/dialoguelint.test.mjs` / `inklint.test.mjs`. Tag the freeze commit. Nothing under `scenarios/eh_lodge/ink/` changes after it except by a numbered reopen (then step 3 re-runs its top-up) | Opus (`opus55`), fixes per `L3` routing; **`opus48` for any SE text** (lures, landing page, pretext call; `L3s`) | needs step 0 and `LODGE_DIALOGUE_R1` | Pasted: dialoguelint "Totals by rule: none"; inkcheck and loopcheck clean; the freeze hash recorded in `L10_LEDGER.md` |
| 2 | **Data freeze for the dialogue-adjacent text.** The strings in `scenario.json.erb` that are spoken or shown (barks, `eventMappings` messages, objective text), the two "unnamed" handler lines and the variable handler lines (`L9_TTS_PLAN.md` section 4) | Sonnet | step 1, **G-VOICE item 6** (fixed wording) | Section 4 of the TTS plan re-run: zero lines that break the voicing rules |

Parallel with 0 to 2 (they do not touch the ink): step 5 (lighting), step 6 (art generation, as far as the picks allow) and the lab sheet decision (step 15).

### Phase B: assets (three lanes in parallel after Phase A)

| # | Step | Owner and model | Gate | Proof |
|---|---|---|---|---|
| 3 | **TTS preparation.** The `voice` blocks (per `L9_TTS_PLAN.md` section 3), `voiced: true` on the handler and desk line if decided, then `tts-audio` Step 0 preconditions. Sample the handler in both accents before choosing | Sonnet (`tts-audio` skill) | **G-VOICE**, step 1 and 2 (freeze), G-DISK | The skill's Step 0 checklist ticked; the sample clips listened to or described by the owner's pick |
| 4 | **TTS generation, then check.** Run `L9_TTS_PLAN.md` section 6's commands once; then the skill's check for lines with no audio; commit `tts_cache/eh_lodge` (about 16 MB; commit adds the same again to `.git`, so disk first). Haiku does later top-ups | Sonnet; Haiku for top-ups | step 3 | The check lists 0 missing lines; clip count and size pasted against the plan's 333 to 347 / 16 MB; one **spot playtest** of a hub knot (the handler's hub is the known risk, `L9` decision 1) |
| 5 | **Lighting pass, then render review.** Apply `L7L_LIGHTING_PLAN.md` section 4 as one commit (top-level `lighting` plus ten room blocks), then its section 7: the validator, `lighting-tour.sh` (a scratch copy pointed at 3043: the script hardcodes 3001), the globals tours (`deduction_right=1`, `=2`, `doom_threshold_rite=true`, `deduction_solved=true`), **look at every image**, then the section 8 record (`LIGHTING_LOG.md`). Check that the `stirs`, finale and stage-beat dips now play | Sonnet (`mission-room-lighting`); render review by a fresh `opus55` reviewer, who is given the screenshots, not the plan | none (needs the L7 live run's last scenario edit committed: another agent may write the file) | Validator no lighting warnings; the screenshot set in scratch with a tick-sheet per room; reviewer table with 0 blockers; `L7_LIVE_RUN` Part 0 "no dip" notes now read "dip seen" |
| 6 | **Art generation, one image at a time with the owner's feedback.** Order from `L8_ART_NEEDS.md`: A1 Dreamer (waits on EP3's data shape), then robed figures and doormen (A3 only if no existing robed sprite fits), the five suspects (A4), the handler (A5). Publish alternatives on a review page; record each pick | Sonnet (`pixellab-character-pipeline`, `character-talk-animation`); never Opus | **G-ART** (picks) | A review page link per batch; the owner's pick recorded in `OWNER_ANSWERS_*.md` form (by BE0), not by the packet |
| 7 | **Art swaps.** Replace the stand-ins in the scenario (sprite sheets, headshots, talk sheets, the handler avatar, `spriteStyle` alpha and glow retired where the new art carries it), import atlases via the pipeline (hand edits only in `tools/pixellab_overrides`), run `tools/pixellab_drift_audit.py`, re-run `scripts/check_door_alignment.py` and the validator. Then the `room-pov-background` pass **only if the owner asks** (L8 notes A9 not started; it must follow dressing and lighting) | Sonnet | step 5 (backgrounds copy the final layout), step 6 picks | Validator clean; drift audit clean; `grep` of `_v2` stand-in sheets in `scenario.json.erb` lists only the intended ones; a screenshot of each swapped character in the world and in dialogue |

Steps 3 and 4 (voice) and steps 5, 6, 7 (look) are **independent lanes**: they share only the scenario file, so each lane
commits its own edit as one small commit and the next lane re-reads the file before editing. Do not run two of the
lane's live captures at the same time on 3043.

### Phase C: proof (after Phase B; the tree must be final for the final-tuning numbers)

| # | Step | Owner and model | Gate | Proof |
|---|---|---|---|---|
| 8 | **Finale decision and worst-case run.** Apply the owner's finale-tuning answers (punch reach, ring numbers, tier HP), then the L7 R1 M2 run: the worst case (rite latched, two cultists vouched or left, up to nine hostiles) won by a normal player. Retire the BLOCKED rows of `L7_LIVE_RUN.md` (`eh_end_a/_b` via the favour chain in its setup section; the sea door) and its engine questions 1 to 7 | Sonnet drives (`moveToNear`, one press at a time, as the live-run doc's "Driving a fight"); Opus reads the numbers | **G-FINALE** for the final numbers (the run itself may start earlier to produce the evidence for the form) | A table of HP lost and time per tier; the worst case won with at most the plan's 126 HP ceiling; each engine question closed or filed |
| 9 | **Critical-path bridge, full.** `L6_LIVE_RUN.md` Parts 0 to 5 and `L7_LIVE_RUN.md` Parts 1 to 4 on the final tree: a scripted run that reaches **all 17 cells**, a **reload mid-carry**, a **hasty route**, the solved case both ways down (vestry stair, sea door), one wave, the gate with the confirm and the credits ("CASE CLOSED"), and the reload during the credits. Each part from a fresh game (`swap-scenario-game.rb` until the mission row exists) | **Haiku** runner; a step that sticks goes to Sonnet. Orchestrator never reads the exploit text: report is ids and numbers (the allowlist report format) | steps 1 to 7 done; step 8 for the finale rows | `L10_BRIDGE_RESULTS.md`: pass or fail per step with the pasted values the two live-run docs ask for; the 17 of 17 cell ledger; 0 failures, or each failure filed as an engine question with the trace |
| 10 | **Persona playtests, three, in parallel (separate games, one at a time on 3043 if the server cannot hold them; use a second port only if the brief allows: it does not, so serialise).** **Careful** (reads everything, vouches for innocents, uses the verification routes), **hasty** (the 13.5 route: faster, weaker; `L7_LIVE_RUN` Part 5), **completionist** (every favour, every optional lever, all five gossip and QR routes, every board mark). Each fills the `P10_BL_RESULTS.md` columns plus the severity table; the plan's gadget and struggling personas (section 13.2 to 13.4) are folded in as the completionist's second half and the careful run's "stuck" ladder checks | **Sonnet** x3; a classifier stop moves only that sub-task to `opus48` | step 9 pass | Three persona tables; findings merged into `L10_LEDGER.md` with severity; no blocker |
| 11 | **Fix and re-run.** Every major from steps 8 to 10: one fix commit each, then the failing run re-run from a fresh game | Sonnet fixes; Haiku re-runs | steps 8 to 10 | The re-run row passes; `L10_LEDGER.md` shows the finding closed with the hash |
| 12 | **Doom sim.** `PATH=.../node-v22.11.0.../bin bin/test-js test/js/lodge-tide-sim.test.mjs` (pins `START = 23`, the plan 10.1 bold numbers and all four close rows over every reachable run, both call orders), plus `validate_social/doom.rb` through the validator and the Rails doom tests under the flock. If step 8 changed any number, change the test **and** plan 10.1's table and `doom_start` together | Haiku to run; Sonnet if a number moves | step 8 | Pasted pass counts; plan 10.1 and the sim agree |

### Phase D: sign-offs and packaging (serial, at the end)

| # | Step | Owner and model | Gate | Proof |
|---|---|---|---|---|
| 13 | **Static lints, clean.** (a) `ruby scripts/validate_scenario.rb scenarios/eh_lodge/scenario.json.erb --no-graph` with 0 errors and no new warnings (the validator's `validator_known_failures.json` is not a hiding place); (b) **DL**: `dialoguelint.mjs scenarios/eh_lodge/` (plus `bin/test-js test/js/dialoguelint.test.mjs`) "Totals by rule: none"; (c) **DB**: `validate_social/deduction.rb` and `doom.rb` via the validator (DL8's nineteen conditions, plan 5.3) and the doom-bar checks; (d) ink compile newer than source, `inkcheck.js`, `loopcheck.js`, `inklint`; (e) `check_door_alignment.py` and `check_door_lanes.py`; (f) `bin/rubocop` on any touched Ruby | Haiku | after step 11 and 12 | The five command outputs pasted, each "clean"; run **after the last content commit** (any later edit repeats it) |
| 14 | **Final blind playtest.** One run with **student materials only** (the mission card, the in-game briefing and the lab sheet if step 15 produces one; no plan, no walkthrough, no ledger). Columns of `P10_BL_RESULTS.md` plus "read marks as notes" and "knew the case end from the mission end". Use `LODGE_BLIND_1` as the first blind run's record if it has landed, and this run as the confirm after the fixes; the tester is a fresh Sonnet with no memory of the other runs (Haiku only if Sonnet is stopped) | **Sonnet**; table judged by `opus55` against `solution` | steps 4, 5, 7, 11 | The blind run's table pasted in `L10_BLIND_FINAL.md`: calls right, stake understood, nudge read as a direction, debrief named the lesson, marks read as notes, case end vs mission end; no new blocker |
| 15 | **Lab sheet or walkthrough: decide, then write only if needed.** The `mission-lab-sheet` skill **applies in "practical" mode, but is not required today**: `eh_lodge` is a non-VM deduction mission (`secgen_scenario: null`, `collection: "testing"`, `mission.json`), so there is no companion VM sheet; the skill's two sources of truth are the scenario file and the handler's hint ladder, and it publishes to `HacktivityLabSheets/_labs/<category>/` and links the sheet in `mission.json`. A sheet matters only if the lodge leaves `testing` for a course or a game event, or if the blind run (step 14) shows students stuck without one. Do **not** write a walkthrough that names the cultists or the clue routes: the case is the puzzle, so the sheet gives the layered hints (visible nudge, collapsed Nudge, collapsed Recipe) for the stages, the method (counts, cards, the board's marks versus naming through dialogue) and the debrief questions only. `EH_LODGE_WALKTHROUGH` (in progress) is the QA critical-path trace for testers, **not** the student sheet: keep the two apart | Sonnet (`mission-lab-sheet`, practical) if needed | **G-COLLECT**; step 14 | Either a one-line "no sheet: stays in `testing`" in `L10_LEDGER.md`, or the sheet in `HacktivityLabSheets`, `mission.json` updated, and the sheet's hint ladder agrees with the handler's stuck ladder |
| 16 | **Sign-off reviews on the final tree.** `scenario-design-review` (structure, solvability, DL8, lock parity, the 17 cells with two routes each) and `npc-dialog-review` (attribution, hub structure, whether the choices matter, voicing concision), each by a fresh `opus55` reviewer who has not seen the ledger. Output: severity tables in `reviews/L10_DESIGN_SIGNOFF.md` and `reviews/L10_DIALOG_SIGNOFF.md`. Any blocker or major reopens step 11 and then step 13 | `opus55` x2, in parallel; a classifier stop on the SE text goes to `opus48` | steps 13 and 14 | Each file ends "0 blockers, 0 majors" (minors listed and either fixed or accepted by name) |
| 17 | **Slice packaging for BE0.** The hand-over note `handovers/L10.md` lists the head hash, every commit by step and by path (scenario, ink, ink.json, `tts_cache/eh_lodge`, art, `lighting`, tests, lab sheet, reviews), the proof results of steps 9 to 14 pasted as numbers, the open owner decisions, and anything for a shared-file owner as exact text. Then `tools/playtest/train-check.sh` GREEN **in a detached worktree at the pinned hash** (`/data/tmp/scratch/ded-gate-wt`, never the shared tree), main merged in first. Hand the hash to the orchestrator, who sends it to BE0 for the lodge's T0 train. No push by the packet; BE0 lands from `origin/vm/deduction-engine` | Sonnet packages; the orchestrator sends to BE0 | steps 13, 14, 16 | Train-check GREEN output pasted with the hash; `git diff --cached --name-only` before each commit lists only the packet's paths; the slice's size: `df -h /data` after |

"Done" means: step 17's train-check GREEN, step 16's two sign-offs at 0 blockers and 0 majors, and step 14's blind run with no new blocker.

## 3. Parallel and gated, at a glance

- **Can start now, no owner decision:** step 0 (once the two in-progress reviews land), step 5 (lighting, plan is ready), the
  engine-question evidence for step 8 (it informs the finale form), the static lints as a dry run, the lab sheet decision's
  research (step 15's G-COLLECT question goes on the form now).
- **Parallel lanes after the freeze (step 1):** voice (3 to 4), look (5; 6 to 7 once picks arrive), and the Haiku regression on whatever
  is final (9 can start on the lanes' partial tree and **must** re-run its changed parts after each lane lands).
- **Strictly serial:** 1 before 3; 5 before the backgrounds and before 14; 6 before 7; 13 after the last content commit; 14 after 11;
  16 after 13 and 14; 17 last.
- **Gated on the owner (through BE0's form):**
  - **art picks** (G-ART): 6 and 7, and therefore the blind run's final look;
  - **voice picks** (G-VOICE, the seven decisions in `L9_TTS_PLAN.md` section 7, handler accent first): 3 and 4;
  - **finale-tuning answers** (G-FINALE, from the L7 live-run engine questions and L7 R1 M2): final numbers for 8, 9, 12;
  - collection or course placement (G-COLLECT) for 15; and a disk go for 4 and 7.
  If a gate is not answered when its lane's turn comes, the other lanes continue and the step is listed as BLOCKED, never run
  on a guess.

## 4. Risks to watch while running this plan

- **Order.** Audio last: any ink change after step 4 means a top-up (Haiku) and a new proof; the freeze tag is how the orchestrator knows.
- **Shared scenario file.** Steps 3, 5, 7, 8, 11 all edit `scenario.json.erb`; re-read before each edit, commit your own block only, one commit per step.
- **Disk.** Audio, art and the train gate all land on a 94 percent full `/data`; step 17's detached worktree is a checkout (2.3 GB per the brief's warning) so use `git archive` of the needed paths where the check allows, and ask the orchestrator before a full one.
- **Reload and focus.** Live runs read nothing after a reload until the resume overlay and tutorial prompt are dismissed; the foyer is always the start room after a reload (L6 run notes). A hidden tab pauses drift and fakes a pass.
- **Hostile text.** Keep exploit or phishing text out of reports (the orchestrator's allowlist format); the SE sub-tasks run on `opus48`.
- **Pending files.** `LODGE_DIALOGUE_R1`, `LODGE_DESIGN_R1`, `LODGE_BLIND_1`, `EH_LODGE_WALKTHROUGH` are referenced by name; if one lands with findings that contradict this plan, the ledger (step 0) wins.
