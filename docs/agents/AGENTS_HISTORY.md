# AGENTS.md history and rationale

This file holds the evidence, spend figures and dated stories behind the rules in `AGENTS.md`, grouped under the same headings. The rules themselves live only in `AGENTS.md`.

## The orchestrator's job

- AGENTS.md was first written from the pass-3 mission work (m03–m08, October 2026) and the engine fixes that came out of it.

## Kinds of game and what each aims for

- sis01's first reviewers fell back on the spy campaign voice because the prompt did not name the kind of game. Hence the rule to put the kind and its aim in every reviewer's and writer's prompt.

## Iterating: pick the loops for the work

- **Cheaper later rounds.** In the first day and a half after 16 November 2026 about 190 round-4-or-later reviews still ran on Opus. That is why `.claude/hooks/agent-routing-reminder.py` now reminds the launcher after any round-2+ Opus review, and after any live check, proof, screenshot or playtest launched on something other than Haiku.
- m03 was the first full run of the five-phase loop; m02 and sis02 went through the same stages.
- Earlier versions of the round rule: a five-round minimum (replaced 2026-12-06 by "until a round comes back clean"); Opus on every round (replaced 2026-11-15 by Sonnet deltas from round 4, tightened 2026-12-06 to round 2); plan and design reviews stopping at round 5 (now round 3).

## The mission loop

- Long single playtest runs were cut off by safety checks and usage limits, so scripts are split into 10–15 minute runs and testers write findings into their report as they go.

## Choosing a model

- **Model split.** Haiku (5.5) costs about a fortieth of Opus 5.5 per call. Between 12 October and 16 November 2026 Haiku took 3% of calls, while scripted regression and live-check runs cost about $280 on Sonnet and about $340 on `opus48`. Reviews moving from Opus to Sonnet is the model for moving task types down.
- **Spend check, 3–6 December 2026.** About $10.9k API-equivalent across all sessions in three days; the plan's weekly limit went in about two days. Split: Sonnet subagents 33%, orchestrator main loops on Opus 19%, `opus48` 17%, Opus 5.5 subagents 16%, Fable 12%, Haiku 4%. By task: reviews about $2.4k (some 440 reviews); live checks and proofs on Sonnet $1.2k (239 runs at about $5 each, against about $1.90 each on Haiku); `opus48` awareness-content agents $1.8k (127 agents at about $16 each, most of them bundling tests, proofs and voicing with the copy). The rules about Haiku proofs, the `opus48` hand-off, test scope, Haiku merge agents, Sonnet minors, agent count and orchestrator context come from this check.
- **Keep contexts short.** Between 12 October and 16 November 2026, subagents that went past 200k tokens cost two-thirds of all subagent spend.
- **Agents write early.** Briefs alone were ignored (runs of 249k and 334k in November 2026), so the hook was added. From 16 November, Opus 5.5 reviewers made their first write at a median of 116k tokens, so a stop at 150k usually landed before any output existed and the rerun started from nothing. Opus reviewers get 200k/300k because about half of their first 150k is start-up context and reasoning, and a split review loses what it had understood. Sonnet agents get 170k because at 150k the note landed while builders were running their own tests (user, 2026-12-06). The hook once read `pickedEffortModel`, which names the parent's model and said Opus for Sonnet launches, so until 6 December Sonnet reviewers got the Opus reviewer limits; it now reads the launch's own `model` field.
- **`opus48` cost.** It reads cached context at 2.5 times the Opus 5.5 price. Between 12 October and 16 November 2026 it took 42% of all spend, and more than half of that went on engine, UI, mail and sims builds that only looked security-related because of the mission's subject.
- **Without CVP**, Opus 5.5's content safeguards were stricter than Opus 4.8's, over-flagging practice-VM and lab material and stopping VM-writing subagents. Opus 4.8 handles the same material fine.
- **Qwen** runs at about 25 tokens a second, mostly hidden reasoning, so one script can take from under a minute to ten minutes or more.

## Writing a subagent prompt

- **Brief for small contexts.** About 40k of every agent's context is fixed start-up (measured 6 December 2026: the median start was 40k for every model). In the same two days builders reached about 100k before doing any work, from reading whole plans and large files, and 21% of Sonnet, 47% of Opus 5.5 and 73% of `opus48` agents passed 150k. Beyond start-up, the rest is tool output (scenario, ink and code reads and greps about half, screenshots about a quarter) and the agent's own reasoning.
- **Handover rule in every brief.** Subagents do not apply "Keep contexts short" on their own (it reads as orchestrator guidance), and in November 2026 single runs still reached 400k tokens.
- **Split the work.** On 1 November 2026, splitting art from wiring and generation from checking kept each half under about 170k; the combined voicing agent reached 227k.
- **Waiting on jobs.** Every progress notice adds to an agent's context, and a subagent's prompt cache lasts about 5 minutes, so each wake-up after a long wait re-reads its whole context at full price. The orchestrator's cache lasts an hour.
- **Handovers.** The orchestrator's model over-flags phishing and attack text, and a full handover note is full of it. Long, detailed briefs on lab sheets and VM technical content have been stopped mid-run before.
- **Whole-file rewrites.** A whole-file rewrite once got truncated and a plan was lost.
- **Sub-orchestrators.** A sub-orchestrator has the subagent's 5-minute cache and spends most of its time waiting on its own agents, so every wake-up re-reads its whole context at full price.

## Asking the user for input

- The first review page was the lab bust picker (`https://claude.ai/artifact/51uFp9kwkZiVviLY7NBkwW`).

## Standing user rules

- State of `"playtest"` on 2026-12-07 is recorded in `AGENTS.md`; the dated decision was the owner's.

## Verifying work

- Pass 4: agents reported fixes they had not made several times (a clock line "made conditional", phone prefixes "removed", a flag call "no longer repeating"). Hence the rule to grep or read the line for every claim that matters.
- Train check details: `docs/achitechture/TRAIN_CHECK_BUILD_LOG.md`. Green criteria: Rails 0 failures; JS 0 failed files; `TRAIN-SMOKE 3 games, 0 failed` (headless boot of the three games: 0 page errors, player present, start room loaded, no 4xx/5xx beyond keyless `/tts` misses and the favicon, no failed requests, no unexpected `console.error`); `corpus fails 0`; `dialogue-lint ERROR lines: 0`; `validator ERROR lines: known N, unknown 0` (known ones are tagged `(known: ...)` track errors, reported but not counted); clean `git status` afterwards (nothing but `node_modules` and `.bundle`; stray `*.tmp-*` files are listed). The shell-x check runs once on the m01 game beside the Rails suite, only when the train changes a UI path against main (shell CSS, minigame or UI JS, UI assets, views); otherwise the summary says "shell-x not needed". A missing opened-state scan test file is RED. The word-cap exemption list matches the MD5 of a line's whole normalised text and its path under `scenarios/`.
- The recurring-bug checks added after pass 4: lockpick catches that can't fire, opening cutscene without `waitForEvent`, sprite art, look-alikes, dead `VAR`s, undeclared `#set_global`, repeated bark lines (validator); fall-through choices, blank re-entry, popup on narration, phone prefixes, exits with no reply, stage cues (dialoguelint).

## Housekeeping

- **Live agents drive only their own games.** A stray load of a train's shell-x game, 2026-11-15, synced player state into someone else's game.
- **Shared dev database.** A worktree agent's `schema:load` wiped every game on 2026-10-30.
- **Explicit-path commits.** On 1 November 2026 two agents' commits took in a third agent's staged files under the wrong messages.
- **Landed worktrees.** Parking them in `tmp/delete/` filled the disk (user, 15 Nov).
- **Worktree cap.** 88 stale worktrees reached about 210 GB (user, 7 Dec 2026); each is a full 2.4 GB checkout.
- **Scratchpad.** "The session scratchpad" alone made some agents create a `scratchpad/` folder in the repo; agents sharing the scratchpad root overwrote each other's helper scripts and check outputs.
- **Disk-clean tool details** (config rules, guards, limits). Guards: a bad number (ASCII digits only; not whole, or 0 for an age) or a root that is, contains or lies inside the checkout, a worktree, `$HOME` (so `~/.claude`, `~/.config` and `~/.ssh` are refused), another user's home, another git checkout, `/tmp` (a root may not be or contain it, but may lie inside it), a link target in `$HOME`, or another session's `/tmp/claude-*` scratch stops the run with exit 2. Name this session's own scratchpad in `CLEAN_OWN_SCRATCH`, set in the environment, never in the settings file. A git checkout up to 4 levels inside a candidate keeps it. The settings file cannot set the locale. On this machine `~/.config/break-escape/clean.conf` is a copy of `tools/clean.local.conf`, and the `~/.config` one wins. Log trimming: `tools/clean-logs.sh` is a dry run unless `--apply`, works on the exact files and globs in `CLEAN_LOG_FILES`/`CLEAN_LOG_GLOBS`, is guarded by each entry's own folder for a file outside a worktree (inside one, the worktree is the guard root), stages in `CLEAN_LOG_TMP_DIR` (a real folder outside every worktree), and skips busy worktrees. Every path is checked with `realpath` against the configured roots (no `..`, no symlinks, never `/`, `$HOME`, the checkout or a worktree). `safe-rm.sh` also checks a process's working directory, open files and running programs.
- **Known limits of the cleanup tool** (review R4, `docs/agents/CLEANUP_TOOL_REVIEW_R4.md`): glob-built protections switch off under `SHELLOPTS=noglob`, `set -f` or `GLOBIGNORE` in the settings file; the own-scratch exception skips every protected path inside the scratchpad, not only home folders; bare repositories are not detected as checkouts (nor are checkouts deeper than 4 levels); only `/root` and `/home/*` count as other users' homes, so others such as `/var/lib/postgresql` must be listed in `CLEAN_PROTECT_EXTRA`; machine archives must be listed there too (this machine's local settings do so for `/data/backup`, `/data/footage`, `/data/video_out_archive`, `/data/hacktivity-videos` and `/data/HacktivityLabSheets`).
