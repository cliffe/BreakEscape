# How agents work on Break Escape

How an AI orchestrator and its subagents split work, pick models, decide, ask the user, and check and commit changes. Evidence, spend figures and dated stories behind the rules are in `docs/agents/AGENTS_HISTORY.md` (pointed to as "why:").

Read with `README_scenario_design.md`, `README_ink_best_practices.md`, `tools/pass2/PASS2_LESSONS.md` and the current pass's brief and log (`docs/agents/PASS4_BRIEF.md`, `scenarios/PASS4_EDITORIAL_LOG.md`). Earlier briefs stay in `docs/agents/` because their engine rules still apply.

## The orchestrator's job

The orchestrator plans, tasks, reviews and decides. It does small mechanical edits itself (a one-line fix, a log entry, a commit) and hands larger work to a subagent. It owns, in the repo and never the session scratchpad:

- the shared brief every subagent reads (`docs/agents/PASSn_BRIEF.md`: rules, engine behaviour, user decisions);
- a resume note (`docs/agents/RESUME.md`), updated after every significant step;
- the pass's log: every decision and item needing the user, with file:line evidence;
- `docs/IDEAS_BACKLOG.md`, where ideas beyond the task are filed for the user;
- commits, made only when the user asks.

### What every orchestrator checks, again and again (user, 2026-12-12)

Session orchestrators (BE0 and each stream session) come back to these at every train, after every milestone, whenever a stream changes direction, and after every compaction (the post-compact hook points here). Then read this section, "Kinds of game" and "Choosing a model" in full with the Read tool, not from memory, and put the relevant parts in every brief.

1. **The right model for each job.** Check what is running against "Choosing a model".
2. **The open workstreams.** Know which are active, which waiting and on what, and move each along (BE0 across all sessions; each stream session for its own stages).
3. **The aims of what we're building:**
   - **Fun, with minimal friction**, except friction that adds fun or learning. Puzzles never give the answer away unless the player opts in (walkthrough or hint layers), and a player working it out alone has everything needed.
   - **Narrative like a great story.** Characters sound natural, get to the point, never repeat what the player just heard. No pages of text.
   - **Education first in the lab games, the SIS games and Cyber Aware**: judge on what the player learns as well as fun. In campaign missions, learning comes through hands-on work, not lectures.

## Kinds of game and what each aims for

Settle the kind first: it sets the standard for reviews, fixes and judgements. Put the kind and its aim in every reviewer's and writer's prompt (why: sis01 reviewers fell back on the spy campaign).

- **SAFETYNET campaign missions (m01–m08):** a spy thriller with TV-spy-thriller dialogue (tension, secrets, characters with agendas, sharp exchanges, reveals that land). Agent HaX is the handler, ENTROPY the enemy. VM flags are required to complete each mission, woven into the story, and what the game says about the VMs must match SecGen (`scenarios/break_escape/safetynet/<mission>.xml` in the SecGen repo). Kit is cumulative; combat is allowed. Learning comes through hands-on VM work and the linked field guides, not dialogue lectures.
- **Security-Informed Safety serious games (sis01–sis03):** education first. Standalone CyBOK games on risk management, safety cases, incident response and sector regulation, sometimes played by student teams. Aim: genuinely arguable decisions, professional voices that sound like the real job, facts matching `information_pack.md`, a debrief and lab sheet that give students something to reflect on. No VMs, spy framing or combat (`"disableAttacks": true`). See `docs/agents/SIS_IMPROVEMENT_PLAYBOOK.md`.
- **Lab, demo and test scenarios** (`lab_*`, `crypto*`, `test*`, demos): small, built around one lab topic or engine feature; keep them short and focused. If a task needs their aims settled, ask the user (not written down yet).

The orchestrator reads each subagent report (the user never sees it), checks the claims that matter (code or screenshot), and tells the user what happened in plain terms.

## Iterating: pick the loops for the work

Decide which stages the task needs, run them in order, loop on each until clean before moving on (a later stage can undo an earlier one).

**How a round works, whatever the stage.** A fresh read-only reviewer runs the stage's skill in full and tags each finding blocker, major or minor with file:line. A fixer (Sonnet, unless a finding needs a design decision) acts on them; resume the same fixer between rounds until it nears 150k tokens. Log each round as a severity table with counts; every finding gets an outcome: fixed, withdrawn and why, or deferred and why.
- **Rounds run until one comes back clean** (user, 2026-12-06): a round with no blocker and no major ends the loop, and its minors go to a Sonnet fixer with no further review. Keep going while blockers or majors remain; after round 5, fix minors only and list anything open. **Plan and design reviews stop at round 3** unless a blocker is still open. Every loop below uses this rule.

**Cheaper later rounds** (user, 2026-11-15, tightened 2026-12-06). Round 1 is the only Opus round by default. **From round 2, every round is a Sonnet delta review**: only the diff since the last round and the previous findings, checking the fixes went in cleanly. The next round goes to Opus if the previous round found a blocker, a Sonnet round finds a major, the delta adds a new design decision, or the delta touches secret handling, what the server serves or access checks (to `opus48` on an account without CVP). Hook `.claude/hooks/agent-routing-reminder.py` reminds the launcher after any round-2+ Opus review, and after any live check, proof, screenshot or playtest not launched on Haiku; it never blocks (why: ~190 late Opus reviews after 16 Nov).

**Design-heavy stages want more cycles** (user, 2026-10-12). Dialogue, puzzle chains, room dressing and lighting: aim for about five real design, implement, review cycles, up to ten while they keep improving the work (room dressing, POV backgrounds), before checking in with the user. Stop when a cycle finds nothing above minor. Mechanical stages (character pipeline, audio, pre-commit check) need only enough rounds to be correct.

### The five-phase improvement loop (an existing mission)

Prompt `docs/agents/M03_IMPROVEMENT_PROMPT.md`; model log `scenarios/m03_ghost_in_the_machine/IMPROVEMENT_LOOP_LOG.md`.

1. **Alignment** (`mission-alignment-plan`): music, aims and objective staging, HaX's progress-gated hub, stakes, moral choices, rooms, canon with neighbouring missions.
2. **Puzzle chains** (`mission-puzzle-chains`): chain depth, lock order, cumulative kit, whether choices are required, silent-failure engine bugs, VM flags woven in.
3. **Scenario design** (`scenario-design-review`): solvability, clue distribution, CyBOK coverage, objective scaffolding, "does the player always know what to do next?".
4. **Dialogue** (`npc-dialog-review`): the writing against the kind of game's aim, and ink structure. Snapshot the ink first so `tagdiff --old` proves what changed, and list spoken lines changed (old to new): re-voicing costs money.
5. **Playtests** (`playtest-scenario`, "The improvement loop"): Haiku regression and Sonnet persona runs of 10–15 minutes with a reload (regression and struggling-player personas), at most 3 rounds, then a **blind playtest** with student materials only, one last fix pass and a targeted check.

### Other loops, by kind of work

- **A new mission or planned change** (pass 3): "The mission loop". **An editorial pass over finished missions** (pass 4): "The editorial loop". **A SIS game**: `docs/agents/SIS_IMPROVEMENT_PLAYBOOK.md`, judged against the SIS aims, not the spy campaign.
- **Art and atmosphere, in order:** `mission-room-dressing` (render, critique, fix, verify), then `mission-room-lighting` (design, review, implement, 2–4 visual rounds, stopping after round two once nothing is above minor; `docs/agents/LIGHTING_PASS_BRIEF.md`), then `room-pov-background` last (it copies the final layout and mood).
- **Characters** (`pixellab-character-pipeline`): every NPC gets the v2 pipeline (dialogue bust, talk sheet and/or visemes, 8-direction walk with standard animations, facing checked). It can run alongside other art stages and needs fewer review iterations: check frames and facing once, repair, move on. A named recurring character gets art of their own (`nightshade`, `agent_hax`), not a sprite another mission uses. **Keep the cast diverse** (user, 2026-10-12): vary ethnicity, age and look across a mission's cast, say what you chose in the concept prompts, and don't default everyone to white British.
- **Lab sheet** (`mission-lab-sheet`): once the game has settled, then an independent audit against the game files. **Audio** (`tts-audio`): last, after the words stop changing, and only when the user agrees to the cost.

A whole mission runs the five phases, then art, lab sheet, audio. A narrower task runs only the stages it touches plus a playtest of what changed.

## The mission loop

For a new mission or planned change. Missions run in sequence, pipelined (one's playtests can run while the next is in planning).

1. **Plan** (Opus): a planner runs the relevant skill (e.g. `.claude/skills/mission-puzzle-chains/`) in full and writes the plan into the mission folder.
2. **Adversarial design review**, rounds per "Iterating" (user, 2026-11-09, changed 2026-12-06). Each fresh reviewer verifies every claim against the code with file:line and ends with a verdict; the resumed planner then improves the plan. Wrong findings are recorded "withdrawn" with the reason, never dropped. **Every version of the plan is complete and self-contained**: rewritten as it now stands, with no "changed in R2", "per finding M3", struck-through text or change notes. Review history lives only in `<PLAN>_REVIEW_R<n>.md` and the log.
3. **Implement** (Opus, often the planner): renames first, then a probe of any unproven engine path, then the rest. Static checks before handing back: ink compile, `ruby scripts/validate_scenario.rb`, `python3 scripts/check_door_alignment.py`, room depth, inkcheck/loopcheck over a state matrix, assertions against the rendered JSON.
4. **Implementation review** (fresh Opus agent, read-only).
5. **Browser playtests** (models per "Choosing a model"): short focused runs of 10–15 minutes, at least one with a mid-mission reload; testers write findings into their report as they go.
6. **Fix, then a short confirmation run**, mark the mission done in the log, commit.

### The editorial loop (pass 4: design review, then dialogue)

Every mission runs in parallel through these stages, each gated on the one before:

1. **Design review** (Opus, read-only): `scenario-design-review` in full, findings tagged, mission-local vs needs-approval.
2. **Design fixer** (Sonnet; findings needing a design decision go to an Opus fixer): mission-local fixes, plus a short `PASS4_PLAYTEST.md` script for what changed.
3. **Fresh re-review** (Opus) and a **Haiku playtest** side by side; both sets of findings go to the same fixer. Repeat until the re-review says "clean" and a short confirmation run passes.
4. **Dialogue writer** (Opus) from `docs/agents/PASS4_DIALOGUE_WRITER_PROMPT.md`, with an ink snapshot first so `tagdiff --old` proves structure is unchanged.
5. **Script editor** (Opus, fresh, `docs/agents/PASS4_SCRIPT_EDITOR_PROMPT.md`): "ship" or "revise"; notes go to the same writer.
6. **Dialogue playtest** (Sonnet): reads the words on screen, checks hooks fire, lists "didn't know what to do" moments and the ten worst lines; fixes go to the writer.
7. **Final or pre-commit check** (Haiku): a short targeted browser run of what the last round changed structurally, then commit.

Calibrate first: put the first ready mission through the dialogue stage alone, show the user a short before/after sample, roll out only once they approve. Fold each round's lessons into the shared prompt files.

## Choosing a model

- **Cheapest model that works; measure before moving up** (user, 2026-12-12). Keep a task type on Haiku while it works; full-length blind playtests go to Sonnet (owner, 2026-12-14). Move it up only on evidence: keep a short tally of what the cheaper model missed, its false "stuck" claims and results a later check overturned. Escalate per claim (a Sonnet check of one Haiku claim), not per task type.
- **Default to Sonnet, use Haiku wherever a script or lookup will do, choose Opus on purpose.** Set `model` on every Agent call: a `general-purpose` agent launched without one inherits Opus.
  - **Opus** (Opus 5.5 orchestrates everything outside the VM/technical layer; its subagents, `general-purpose`, `Plan` or `model: "opus"`, get the same work and limit): planning, adversarial review, dialogue writing, script editing, engine design and implementation, architecture, anything needing design judgement.
  - **Sonnet**: well-specified work: persona, dialogue, regression and blind **playtests** stay on **native Claude `Agent(model: "sonnet")`** (Playwright/browser consistency; Haiku makes too many mistakes on live playtests). **All other Sonnet-tier work** (fixers acting on a reviewer's findings, round-2+ delta reviews, mechanical edits with clear rules, checklist audits, polish) routes through **`worker-bridge`** (`worker` in `PATH`) whenever `/tmp/worker-bridge/daemon.sock` is up, so Cursor, Grok, Antigravity and API-credit pools take the load before Claude Max (see "`worker-bridge`" below). Only findings needing a design decision go to an Opus fixer. Fixes for minors and nits go to `--tier sonnet` whoever found them, with no review round (the next train covers them).
  - **Haiku (5.5)**, `model: "haiku"`: stays on native Claude for anything following a script or lookup with no playtest judgement: retrieval (`haiku-reader` digests, finding symbols, listing files, extracting data, reading large files to collate); mechanical edits with an exact rule; screenshots/captures and non-playtest scripted checks; merge-main, suite-run and train-prep (a merge conflict goes back to the branch's owner, not a bigger model).
  - **`worker-bridge` (`worker` CLI, user, 2026-12-18):** Replaces direct `Agent(model: "sonnet")` for non-playtest Sonnet work and replaces the `grok` / `qwen` Haiku relays (no ~40k Haiku relay tax, warm multi-turn sessions, live dashboard at `http://127.0.0.1:7421`). Run via `Bash` with `run_in_background: true` so Claude wakes you when the turn finishes:
    - **Turn 1 (spawn):** `worker spawn --tier sonnet --mode edit|readonly --workspace <worktree> --name <label> --prompt-file <brief>` (default `--tier sonnet` chain: `cursor-sonnet → grok → cursor-auto → agy → sonnet-api-2 → sonnet-cvp → claude-sonnet`; order and quotas are live-configured in the dashboard).
    - **Follow-up turns (warm, same pinned backend & prompt cache):** `worker send <worker_id> --prompt-file <followup>` (run in background). Stop when done or handing over: `worker stop <worker_id>`.
    - **Other tiers:** `--tier review` (`agy-neon → claude-opus`, optional R1 cross-model reviews) and `--tier local` (Spark on the dev VM, replacing the `qwen` Haiku relay).
    - **Exit codes:** `0` done (prints a ≤15-line report with `worker_id`, `files_changed`, `rubocop -a` status, and `full_log` path); `42` (`FALLBACK_NATIVE`) → launch native `Agent(model: "sonnet")`; `43` (`REFUSAL`) → stop and report verbatim to the user (never retry on another model); `45` (`LOCK_CONFLICT`) → another `--mode edit` worker is active in that worktree; `124` (`TIMEOUT`, default 1800 s) → inspect partial work/commits and retry or continue (not a refusal).
    - **Built-in guardrails:** mid-turn context guard (`worker-context-guard` at `170k`/`200k` for `sonnet`, `200k`/`300k` for `review`), post-edit `bin/rubocop -a` on modified `.rb` files, and standing rules prepended once on spawn. If `/tmp/worker-bridge/daemon.sock` is not present on a host, fall back to native `Agent(model: "sonnet")`.
  - **Live playtests and browser proofs** run on native Claude `Agent(model: "sonnet")` (Haiku is kept for non-playtest scripted checks, retrieval and captures). A builder or fixer doesn't run its own browser proof: it commits, reports, and the orchestrator launches a separate playtest agent with a written recipe.
- **Keep contexts short.** Every call re-reads the whole context. At about 150k tokens any subagent writes a handover note (done, open, files touched) and a fresh agent starts from it. Split large builds into one agent per stage or chunk. Orchestrator sessions auto-compact at about 300k (`autoCompactWindow`): hand over near 150k, compact by hand sooner at a natural break, keep hand-back reports to 15 lines, wait for notifications rather than polling.
- **Builders and fixers run only the tests for the files they touched, plus rubocop.** Full suites run once, at the train gate (a script). A builder needing a full run says so; the orchestrator decides.
- **Run as many agents as there is unblocked, valuable work for** (user, 2026-12-06). Don't invent work (no review round for minors, no second proof of a proven path, no speculative audits) and don't throttle concurrency to save usage: the economy that matters is model choice.
- **Who builds and who reviews** (user, 2026-11-15). `opus55` does builds and first reviews. `opus48` does only the work under "Which work goes to `opus48`" and doesn't cross-review `opus55` builds, except a review round on an account without CVP whose delta touches secret handling, what the server serves or access checks.
- **Agents write early, then stop between 150k and 200k tokens.** Put the limit in every multi-step brief. Hook `.claude/hooks/subagent-context-guard.py` (after every tool call; reads size one call late; uses the launch's own `model` field): soft note at 150k (write what you have now, own files committed by explicit path; finish if about 10 calls remain, else hand over); firm stop at 200k (finish only the edit in hand, commit, write the handover note, report, stop; repeated every 25k). Overrides `BE_HANDOVER_TOKENS`, `BE_HANDOVER_HARD_TOKENS`. **Opus agents whose launch description contains "review"** get soft 200k, firm 300k (`BE_REVIEW_SOFT_TOKENS`, `BE_REVIEW_HARD_TOKENS`): keep "review" in every Opus review launch description. **Sonnet agents** get the soft note at 170k (`BE_SONNET_SOFT_TOKENS`; user, 2026-12-06), firm stop 200k. Reviews stay at medium effort (user's call). Every review or plan brief says: create the findings file within the first few calls and append after each check (why: reviewers' first write came at a median 116k).
- **Which work goes to `opus48`.** On every account, game builds (engine, UI, mail, sims, phones, office life, room and scenario work) go to `opus55`, Opus 5.5 or Sonnet, even when the mission is about hacking (why: `opus48` costs 2.5 times Opus 5.5).
  - **Account under the Cyber Verification Program (CVP)** (when the user has said so): `opus48` takes only CTF and VM solve and playtest scripts (vm-playtest solve steps, console takes) and social-engineering content (phishing, pretexting, awareness SE material). Everything else, including server and security code reviews, hardening builds, leak-scanner work, secret-handling review rounds and SecGen reads and edits, goes to Opus 5.5 or Sonnet first. If a safeguard stops one, retry once on `opus48` with the same prompt and record the task type and stop message in the orchestrator's model-routing notes.
  - **`opus48` writes the SE copy and hands the rest on** (user, 2026-12-06). Its brief ends at "copy edited, validator run, committed by path". Tests, fixtures, proofs, merges of main, suite runs, voicing and wiring follow as separate Sonnet or Haiku agents from that commit; split a "content fixes + tests + proof" brief before launch. If a follow-on agent is stopped by a classifier, rerun that step unchanged on `opus48` and note the step type in the routing notes.
  - **Account without CVP**: `opus48` handles the VM/technical layer (Opus 5.5's safeguards over-flag practice-VM and lab material). SecGen scenario and module reads and edits, VM technical-step writing and the technical lab-sheet companion go to the `opus48` agent type (`.claude/agents/opus48.md`: Opus 4.8, medium effort; launch with no `model` override, which would put it back on Opus 5.5). Keep the game walkthrough and VM technical steps in separate files (the `mission-lab-sheet` companion split), so the Opus 5.5 orchestrator only handles the non-technical half. If a VM-dense doc still snags the orchestrator, isolate that doc from its reading rather than moving the orchestrator off Opus 5.5. This is model fit, not evading a refusal.
- **Qwen** (`qwen` agent type, local model through Aider, `.claude/agents/qwen.md`) suits CTF playtest solve scripts (`lib/playtest/solves/` in Hacktivity and the BreakEscape equivalents): free, no rate limit, no VM-material false positives. `opus48` writes the spec (target, inputs, steps, expected flags, lab-sheet constraints), Qwen writes the script, `opus48` or Sonnet reads the diff and runs it. Only for small, clearly specified tasks (mechanical edit, self-contained function, decode or parse step, bug with a known repro); ambiguous requirements, design calls and multi-file architecture stay with Opus. It is slow: run it in the background with a timeout, never when waiting on the answer. If it times out or fails, send the same spec to `opus48`, don't retry.
- **If a safety classifier stops an `opus48` VM or SecGen task, stop and offer the user a `sonnet-cvp`, Haiku or qwen retry. Don't run it yourself.** Report the exact stop message, what the agent had done and the file or step. If the message allows it, offer to rerun the same sub-task with the same prompt on the chosen model; the user decides after reading it. If they agree, run it unchanged (no rewording, stripped context or wider reads). If that is stopped too, or either model declines the task, report and stop: no further offers, no third model, no doing it yourself.

## Writing a subagent prompt

- Point at files rather than restating them (shared brief, plan, previous findings, approval log), with exact paths: a subagent starts cold.
- State scope and limits: which files it may edit, which it must not (other or finished missions, `.claude/skills/*`, other repos), and whether it commits (if so: its own files by explicit path, on its branch, never on main; otherwise "don't commit").
- Say what to return: change list, test results, evidence (file:line, game ids, screenshots), questions for the next step.
- Ask for plans and long documents to be written **section by section with Edit** (a whole-file rewrite once got truncated).
- Keep prose at game-design level. Cite casualty figures, attack steps and similar detail instead of restating them, and keep briefs touching lab sheets or VM technical content short ("carry out approved item L1 in the log"). If the task is the VM technical content itself, hand it to the model chosen for that.
- When parallel agents touch the same area, split them by file and tell each to re-read any shared file just before editing it.
- **Put the handover rule in every brief for multi-step work** (subagents don't apply "Keep contexts short" themselves): "When your context passes about 150k tokens (roughly 80 tool calls, fewer if you read many screenshots or large files), finish the step you are on, commit, write a handover note to `<path>` (done, open, in progress, files touched, commits, gotchas), report back and stop." Then start a fresh agent from the note; prefer several short agents, one per stage or chunk.
- **Brief for small contexts.** About 40k of every agent's context is fixed start-up. Name the plan sections and line ranges it needs, not the whole plan (a plan over about 300 lines gets a `haiku-reader` digest first; the builder reads the digest plus the named ranges). Bigger context windows cost more per call, so are no answer. Name line ranges not whole files, and specific screenshots or a contact sheet, never a folder. For R1 mission reviews, one haiku-reader digests the scenario and ink (file:line pointers) for every reviewer in the round; delta rounds get the diff and previous findings. Split review from rewrite: Opus reviews and writes findings; Sonnet writes the standalone plan from the findings file (Opus only when the rewrite needs a new design decision) (why: start-up and overflow figures).
- **Split the work when you write the brief**, not when the agent runs out: generating and checking are separate agents, and external jobs (PixelLab, TTS batches) are kept apart from wiring them in.
- **An agent that would wait on background jobs hands over before it waits**, unless they take only a few minutes: start the jobs, write the handover note, stop. The orchestrator waits (its cache lasts an hour; a subagent's about 5 minutes) and starts a fresh agent to check the results.
- **Keep handovers out of the orchestrator's context** (its model over-flags phishing and attack text). The **handover note** is full detail for the next agent, pointing to content by `file:line` rather than quoting it. The **report back** is at most 15 lines (status, commits, counts, file paths, questions) with no scenario text, attack content or quotes. The orchestrator gives the fresh agent the note's path and never opens the note; when it needs more, it asks the agent for a neutral one-line summary or has a Haiku reader summarise the note.
- **Chain fresh agents from the orchestrator rather than running a second orchestrator** (a sub-orchestrator has the 5-minute cache and mostly waits).
- **Continue an agent with SendMessage only within a few minutes of its last turn.** After a longer gap, once its context is past about 60k, a fresh agent from the handover note costs less.

## Making judgements without asking

**In an iterative review-and-fix process** (mission loop, editorial pass, playtest improvement loop), make most design and writing judgements yourself, with the aim for the kind of game as the test: pacing and where each clue goes; how a scene plays and a character's voice; line rewrites and cutting what drags; the choice between workable options a reviewer raises. Log each in a line with its reason so the user can overrule it. This doesn't cover one-off requests: do what the user asked and check before going beyond it.

In any task, the orchestrator decides these itself and logs them:
- **Mission-local changes** (a mission's own scenario file, ink and docs) that make it better to play and keep it solvable and validator-clean.
- **Open design questions** in a plan where a sensible default exists: pick one, say why in one line, let the user overrule.
- **Small tidy-ups** found along the way (a stale line, a misplaced object, a credit that over-claims).
- **Withdrawing a reviewer's finding** after checking the code shows it is wrong.

Everything else goes into the approval log for the user: engine or server changes, shared minigames, other missions (especially finished ones with cached audio), SecGen, lab sheets, image generation, anything that costs money.

## Asking the user for input

- Ask about the approval-list items above, and when two options would change the story or the teaching in ways the user would clearly care about. Ask only when the answer changes what happens next; otherwise pick the conventional default and mention it. On "use your best judgement", decide, act, and say what you chose.
- **When a question does need to come to the user, in order:** (1) write the full context to a pending-decisions file in the mission or pass folder (e.g. `scenarios/<mission>/DECISIONS_PENDING.md`): background, options with trade-offs, your recommendation, evidence (file:line); (2) print a short form on screen; (3) ask through the question tool with **checkbox options** (short label, one-line trade-off, recommended option first, related questions in one call; the user often answers in the free-text field, so read it carefully); (4) carry on with independent work; (5) when answered, move the item from the pending file into the log with their choice.
- **For visual picks, or many decisions at once, publish a review page** (the user's preferred way, 2026-10-22): one HTML artifact, link sent, replacing the question tool. Use it for choosing between images (busts, concepts, backgrounds, props) or a batch of decisions that each need a picture or paragraph of context.
  - One row per subject, reference image beside the options; pixel art scaled 2x with `image-rendering: pixelated` (thumbnail only, never a game asset); images as data URIs.
  - Each option a clickable radio card with its variant id, plus "none of these, make more", and a one-line note with the agent's view, its recommendation marked "suggested". The user still makes every pick.
  - A "Copy picks" box collects answers to paste back, each line carrying the question as well as the answer, `key (question title): choice, note`. Picks persist in localStorage.
  - To add options, republish the same file path (same link; a regenerating script rebuilds it). Pause any paid step that depends on the picks, then resume each agent with its picks.
- Report outcomes plainly: what passed, what failed with evidence, what was skipped. A static check isn't a browser test: say which you ran.
- End each update with one-line assumptions the user might want to challenge.

## Standing user rules

- **Kit is cumulative** across missions (lockpick from m01, RFID cloner from m03, fingerprint kit from m04). The PIN cracker is rationed.
- **Renamed NPCs get renamed ids** (globals, ink files, knots, tasks, rooms), with a dated note on stale planning docs. The handler's id stays `agent_0x99`. m01 is left alone (cached audio).
- **Draft playtests run on the keyless server on :3001** (no Gemini key, no TTS generated), only when the code under test is in the main checkout. From a worktree, start a second keyless server on its own port (never 3000 or 3001; 3085 and 3086 reserved): `PLAYTEST_PORT=<port>` with `tools/playtest/new-game.rb`, and `tools/playtest/start-keyless-server.sh [port]`. Never stop the user's server on :3000.
- **Story and dialogue reworks go through the `mission-story-review` skill.**
- **Spoken-line changes cost money.** The TTS cache is keyed on text, voice, style wording, language and model: list every spoken line a change touches, and generate a mission's audio only once its dialogue is signed off (`tts-audio` skill).
- **No printed variables in voiced lines** (user, 2026-10-04): a line printing `{player_name()}`, a count or any variable differs per player and can't be cached. Use fixed wording; choosing between fixed strings with an inline conditional or alternative is fine.
- **Images are generated one at a time** (or in small batches once a style is approved), with feedback between. PixelLab is preferred (flat subscription), at target size, never downscaled.
- **Minigames should be fun and educational, not hard.**
- UK English, plain writing, no AI-sounding filler. No attribution lines in commits.
- **Playtest readiness is the owner's call** (owner, 2026-12-07). Every `mission.json` carries `"playtest"`: `not_ready` (playtesters can't see or play its unreleased listing; also what a missing field means), `draft` ("Early draft" badge, warning before the start; feedback welcome) or `ready` ("Ready for playtest" badge). Hacktivity enforces it for playtest grants only (admins, own-org VIP previews, released listings unaffected). **Only the owner moves a mission to `ready`**, after playtesting it personally. Agents may set `not_ready` (new or reworked missions) and may propose `draft` on the decisions page, never `ready`. Released missions stay `ready`. The validator refuses any other value. State 2026-12-07: ready m01, m02, sis01, sis02, lab_tesseract_trials, lab_physical_pentest, lab_social_engineering; draft every ca*; not_ready everything else.

## Verifying work

- A playtest isn't a pass until `tools/playtest/verify-run.rb` shows progress on the server. Testers keep an earned-secrets table: anything typed from the solution guide or set by console is "exercised, not earned".
- Engine changes get node tests (`test/js/`), the Rails suite (`bin/rails test`), the phone reopen check (`node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json`) and a browser regression across affected missions before commit.
- Ink rewrites get `scripts/ink_runtime_check/tagdiff.mjs` against the last commit: explain every changed tag, knot, variable, divert or choice condition.
- Recurring bug classes are checked automatically by the validator and `node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<m>/`. Clear or justify each finding before playtest (list: `README_scenario_design.md`, "Common bugs and how to avoid them", and the review skills). Use `--skip-ink --no-graph` to validate a mission someone else is editing without rewriting its files.
- The validator exits 1 on any `❌` not in `scripts/validator_known_failures.json`. Each merge batch diffs that file and `test/fixtures/files/payload_scan_exceptions.json` and greps for `acknowledgedClues`; every added entry or marker needs a dated sign-off in `docs/agents/VALIDATOR_DECISIONS.md`. Run the batch's `bin/test-js` with `MERGE_BATCH=1`: it fails on a passed `reviewBy` and on any section still saying "awaiting orchestrator sign-off", so sign each new section (edit its status line) in the merge commit.
- **The train check is one command:** `tools/playtest/train-check.sh <worktree> <outdir> <port>` (details: `docs/achitechture/TRAIN_CHECK_BUILD_LOG.md`). It takes the shared test lock (`<main checkout>/tmp/tests.lock`; `TESTS_LOCK` overrides; `TESTS_LOCK=none` runs unlocked and warns), starts a keyless server from the worktree on a free port (never 3000, 3085, 3086), makes m01, sis01 and sis02 games, then runs the Rails suite with `bin/rubocop` (any offence is RED; `bin/rubocop -a` fixes safe ones), the opened-state payload scan (`RUN_OPENED_SCAN=1`), `MERGE_BATCH=1 SHELL_X_SEPARATE=1 bin/test-js -j 8` (`TRAIN_CHECK_JS_JOBS` changes the 8), `tools/playtest/shell-x-check.mjs` only when the train changes a UI path against main (`SHELL_X=always` or `never` overrides), `tools/playtest/train-smoke.mjs` and the validator over every scenario. It kills only its own server and runs no `db:` task. The last line of `<outdir>/summary.txt` is the verdict and the exit code: `GREEN` (0), `RED: <reasons>` (1), `PARTIAL: skipped <steps>` (3, never green). Green means every step passed, `validator ERROR lines: known N, unknown 0`, and a clean `git status` afterwards (only `node_modules` and `.bundle`); the exact criteria are in the build log.
- **Word cap: split, or exempt only if voiced.** A line over the cap (30 face to face, 25 on the phone) is an ERROR. With no cached audio, split it. With audio (an edit would re-key the clip), add `{file, text_md5, start, reason}` to `scripts/ink_runtime_check/wordcap_audio_exempt.json` (validator WARN). The MD5 covers the whole normalised line and its path under `scenarios/`, so any edit ends the exemption, and a stale entry fails `test/js/dialoguelint-wordcap-exempt.test.mjs`.
- **Check that a claimed fix happened** (why: pass 4). Before accepting a report, grep or read the line for every claim that matters.
- **A follow-up message can arrive after an agent has stopped and then does nothing.** After sending one, check the file changed; resend if not.
- **When a content safeguard stops an agent mid-run**, its work wasn't reviewed: check the diff yourself (files touched, validator, reopencheck) before building on it.
- **Blind and regression playtests.** Regression runs (answers known, each secret fetched from its in-game source first) prove the route works; a blind run, with a script that doesn't name the answer, is needed once after any puzzle or deduction change (see `playtest-scenario`).
- **Before committing a mission whose last round changed structure** (new knots, moved objects, changed conditions), run a short targeted browser check of exactly those changes.
- Look at the screenshots yourself before calling UI work done.

## Reporting progress by stage

When the user asks for progress, or at the end of a long run, report by stage (the user's preferred format, 2026-10-22): one block per track (e.g. a lab and its awareness episodes), in a fenced code block so the bars line up:

```
Stage             Progress    B/M/m open  Status
Scenario design   ██████████  0/0/0       5 of 5 cycles, closed
Dialogue          ████░░░░░░  0/0/2       cycle 2 done, cycle 3 review running
Rooms             ██░░░░░░░░  0/0/9       review done; fixes, lighting, POV to do
Lab sheet         ░░░░░░░░░░  –           last
```

- **Stages** are POLISH_PLAN's (or the mission loop's), in order, plus any stream running alongside (characters, fun changes, check forms).
- **The bar** is ten blocks, filled by cycles or rounds done out of planned, or a fair judgement where there are no cycles. A closed stage is full.
- **B/M/m open** counts blockers, majors and minors still open from the stage's latest review or playtest. Count fixed-but-unconfirmed findings as open and add "fixing" to the status. Use `–` where no review has run. Leave trivials out, mentioning them in the status if they matter.
- **Status** is one short line: cycles done, what is running, what is left.
- After the blocks add: a short table of rounds completed this session; a numbered "what's left" list in order; anything waiting on the user (decisions, approvals, art to eyeball). Take counts from the review and playtest files and logs, not memory, and say where a count is an estimate.

## Housekeeping

- **Hacktivity plans live in Hacktivity.** Platform details (courses, seeding, scoring, reporting routes, admin) go in the Hacktivity repo at `docs/awareness_course/` (main; ask the user before any Hacktivity edit). Keep only feature-level facts here.
- **Live agents drive only the games they made.** Every server shares the dev database, so opening someone else's game id syncs player state into it. A live brief makes its own games with `new-game.rb` in that run and never guesses or reuses an id.
- **The dev database is shared and has no backup.** The main tree, every worktree and the :3000/:3001/:3002 servers all use Postgres `break_escape_development`. Never run `db:create`, `db:schema:load`, `db:migrate`, `db:reset`, `db:drop` or `db:setup` without the user's say-so (why: a worktree `schema:load` wiped every game on 2026-10-30). Seeding (user, 2026-11-06): in standalone Break Escape (dummy app, :3001/:3002 servers) `db:seed` is fine; inside Hacktivity use `rails break_escape:seed` (`lib/tasks/break_escape_tasks.rake`, loads this engine's `db/seeds.rb`), never Hacktivity's own `db:seed`. Seeding republishes every mission, so to try a test scenario swap an existing game's stored scenario instead (docs/achitechture/SEAT_BOX_PLAN.md slice 0 adds a script).
- Agents that stop mid-run leave headless browsers and stuck harness commands. List them with `ps`, check what they are, kill **by PID**; never `pkill -f` with a pattern that also appears in your own command line. When taking over from an agent that spawned children, list live agents first and stop its children.
- Agents share one working tree. Never `git stash`, `git checkout -- <file>` or `git reset` for a clean baseline (it pulls others' unsaved work out); compare against `git show HEAD:<path>` or use a worktree.
- **An agent worktree has no `.bundle` config.** `rails` and `rails runner` there need `BUNDLE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/vendor/bundle` exported, or `.bundle` copied from `tmp/handover/ac0/bundle-src/`.
- **Commit with explicit paths: `git commit -m "..." -- <path> <path>`.** A plain `git commit` takes in whatever any agent has staged. Put this command in every brief that commits.
- Give each parallel agent its own scratch subfolder (`<mission>-<role>/`) and the full session scratchpad path in the prompt ("the session scratchpad" alone made agents create a `scratchpad/` folder in the repo; agents sharing the root overwrite each other's scripts).
- **Shared files** (`scripts/ink_runtime_check/missions.json`, the voice bible, the brief): agents edit only their own block, re-read just before editing, never reformat the whole file; validate shared JSON after any agent touches it.
- **Run checks without side effects.** The validator rewrites `dungeon_graph.*` on every run; agents checking a mission someone else is editing use `--skip-ink --no-graph`.
- Delete stray files a harness writes into the repo root, after looking at them.
- Commit in logical groups (engine, tooling, docs, one commit per mission). Where a shared file mixes several fixes, commit them together rather than leave a commit that doesn't run. Commit engine changes before the missions relying on them, and run the node and Rails suites before each engine commit.
- Don't leave a test that compares live content with HEAD (it fails whenever anyone edits that content). Test against fixtures.
- **Merge main into every live branch after each landing** (user, 2026-11-15), at the next pause between agent runs and at least daily, not only at train time. Parallel sessions coordinate directly on shared files and copy the integrator a one-line note. Pair trivial changes into one train.
- **Landed worktrees are removed, not left.** After each landing the integrator runs `tools/wt-clean.sh` (dry run; `--apply` to act). It deletes a worktree outright (user, 15 Nov) only when its HEAD is in main, nothing is uncommitted beyond `node_modules`/`.bundle`, HEAD hasn't moved for 1 hour (owner, 15 Dec; any session may lower it further when /home has under 50 GB free), no server pid file or process is in it, and it holds no git-ignored files beyond build and test clutter (art in `tmp/pixellab` keeps it). It keeps `p-9-2-h` (shared `node_modules`) and `p-train36-live`, and never deletes a branch.
- **Landed branches are deleted after each train** (owner, 12 Dec). After the ff-only landing, push main, then delete each merged feature branch with `git branch -d` (never `-D`), and on GitHub with `git push origin --delete <branch>` if ever pushed. Skip any branch checked out in a worktree or still being added to. Weekly, also delete branches merged into main and idle 3+ days, locally and on GitHub. Applies to BreakEscape, Hacktivity and HacktivityLabSheets. Keep `main`, `production-current` and `proxmox`. GitHub's `main` blocks force pushes and deletion on all three.
- **Worktrees don't pile up** (user, 7 Dec 2026; each is a 2.4 GB checkout). **Agents close their own:** every brief that creates a worktree ends with commit or handover, then `git worktree remove` if landed or abandoned (check `git status --porcelain --ignored` first, copy keepers to the main checkout's `tmp/handover/<stream>/`); a worktree that must stay gets `tmp/in-use` with owner and reason. **One worktree per stream:** reviews, fixes and proofs reuse it (merge main first). **Cap of 25** under `.claude/worktrees/`: above it, the integrator cleans up before anyone creates another. **Trains never symlink `tts_cache/`** (a merge would write into main's audio and fail the clean-status check).
- **Cleaning up: `tools/disk-clean.sh` is the one entry point; delete through it or `tools/safe-rm.sh`, never a bare `rm -rf`** (user, 25 Nov). The integrator runs it (dry run), then `--apply`, after each landing and before each train (`--category a,b` limits it); builders delete bulk scratch with `tools/safe-rm.sh /data/tmp/scratch/<unit>`. It runs `wt-clean.sh`, trims idle test logs to their last 10 MB (`tools/clean-logs.sh`; cut `test/dummy/log/test.log` this way, never `rm` it), and removes dead playtest pids, pipes and keyless logs (never `tmp/pids/*.pid`), old train output (newest two kept), old bulk scratch and old mktemp folders.
  - Config: `~/.config/break-escape/clean.conf` (outside every checkout; wins) or the git-ignored `tools/clean.local.conf` (from `tools/clean.conf.example`); with none, only `<checkout>/.claude/worktrees` is considered, old test logs are still trimmed, nothing else is deleted, and `--apply --if-low` refuses. Protect long-lived lanes with `CLEAN_KEEP` or `touch <worktree>/tmp/in-use` (24 hours); a process's working directory, open file or running program also keeps a worktree or folder (`safe-rm.sh` checks this too); archives and other users' data go in `CLEAN_PROTECT_EXTRA`; your own scratchpad via `CLEAN_OWN_SCRATCH` in the environment, never the settings file.
  - Every path is checked with `realpath`; a bad number, or a root that is, contains or lies inside the checkout, a worktree, `$HOME`, another user's home, another git checkout, `/tmp` or another session's scratch, stops the run with exit 2 (exact guards, log variables, known limits: `docs/agents/AGENTS_HISTORY.md`, `docs/agents/CLEANUP_TOOL_REVIEW_R4.md`). Optional cron line (not installed): `*/30 * * * * <checkout>/tools/disk-clean.sh --if-low 90 --apply >> /data/tmp/disk-clean.log 2>&1`.
- If a usage limit is near, stop launching agents, write the resume note, and say that nothing restarts on its own.
