# Deduction plan resync, 2026-11-26: shared reviewer brief

## What this is

`planning_notes/phishing_and_social_engineering/deduction/DEDUCTION_IMPLEMENTATION_PLAN.md` (about 6,000
lines, 635 KB) plans an engine feature, the deduction board. **None of it is built.** It was last checked
against the code on 2026-11-03 at commit `074362dee`. Main has moved about 11,000 commits since. The owner
wants two things:

1. The plan reviewed against the code as it is now, and then updated.
2. Assurance that the feature is a **safe opt-in**: a scenario that declares none of the new keys behaves
   exactly as it does today (client, server, validator, saved games, tests), and only new scenarios that
   ask for the feature get it.

You are one of six reviewers. Each has a slice of the plan. You review and write findings; you do not
edit the plan.

## Kind of game

An engine feature for the social-engineering strand (Incident Simulations, and SAFETYNET: Eldritch
Hacker). Never the Licence to Hack campaign m01–m10. Standing rule: fun and educational, not hard. No
runtime LLMs.

## Rules

- **Read-only**, apart from your own findings file. No edits to the plan, code, scenarios or other docs.
  No commits. No servers, no browser runs, no `db:` tasks, no test-suite runs (a single
  `node --check` or a read-only `ruby -c` is fine). Do not run the scenario validator without
  `--skip-ink --no-graph` (it rewrites files otherwise).
- **Never read the whole plan.** Use `grep -n` for headings and read only your line ranges (the line
  numbers in your task are from today's file). Follow a cross-reference into another section only when a
  finding depends on it, and read only those lines.
- **Create your findings file within your first five tool calls** (header and scope only), then append
  after every check with Edit. Do not hold findings in your head until the end.
- **Verify every claim against the current code**, citing `file:line` from today's tree. The fastest
  drift detector is git: `git log --oneline 074362dee..HEAD -- <path>` and
  `git diff 074362dee..HEAD --stat -- <path>` show whether a file the plan relies on has changed, and
  `git diff 074362dee..HEAD -- <path>` shows how. Start from the files your slice names. A file that has
  not changed since `074362dee` needs no further checking beyond what a finding needs.
- Paths in the plan are under `public/break_escape/js/` unless they start with `app/`, `scripts/`,
  `test/`, `tools/`, `scenarios/`, `planning_notes/`, `docs/` or a dot.
- Ignore `.claude/worktrees/`, `tmp/` and `node_modules/` when searching.
- The earlier drift check is `deduction/DRIFT_2026-11.md` (DR-1 to DR-23). Its fixes are already in the
  plan; don't re-report them unless the code has moved again.
- **Context limit.** When your context passes about 200k tokens, finish the check in hand, make sure the
  findings file is current, add a "Not reached" list to it, report and stop.

## What counts as a finding

- A file, function, line range, event name, tag, action, schema key, test file, script or command the
  plan names that no longer exists, has moved, been renamed or changed behaviour.
- An extension point the plan intends to add to that has changed shape (a new registry, a refactor, a
  new required test, a new lint or schema rule that would now reject the plan's data).
- Something the plan proposes to build that the engine now already has (so the packet shrinks or goes).
- A project rule adopted since 2026-11-03 that the plan breaks or does not mention (see leads below, and
  check `AGENTS.md`, `README_scenario_design.md` and `docs/achitechture/` for the current wording).
- Anything that would change the behaviour of a scenario that does not opt in.
- Claims you checked and found still true are worth one line each in a "Confirmed" list, so the next
  reader knows they were looked at.

Tag each finding **blocker** (building from the plan as written would fail or break existing scenarios),
**major** (a packet would be built wrong or need rework) or **minor** (stale pointer, wording, count).

## Leads to check, not conclusions

These rules and systems are newer than the plan or have changed since. Check each one that touches your
slice against the code and docs, and report what you find, including "does not apply, because …".

- Synced `player_state` must not grow and be re-sent whole; changes go as deltas.
- New `eventMappings` go last, because the server keys them by index
  (`tools/check_mapping_index_drift.rb`).
- A new static import in an engine JS module needs the file added to each test harness copy list.
- Cheat resistance: the server hard-enforces secrets, keys and forged items; ink-gated steps stay best
  effort.
- End-user and organisation text is validated server-side and rendered as plain text (`textContent`).
- UI rules: all UI is pixel art (2px borders or the `ui-themes.css` 9-slice skin, pixel fonts only, no
  radius); X closes with no Cancel button; one look per concept; NPC headshots; no regressions.
- Scenario format hardening (`docs/achitechture/SCENARIO_FORMAT_HARDENING_PLAN.md`) and any schema or
  validator strictness that would reject unknown keys.
- "Load-bearing oddities": some mappings and id pairs that look dead are needed by the server.
- The mission ending convention and the engine's ending warning.
- Every new engine feature needs unit tests, a focused test or demo scenario, and a live browser proof.
- Hacktivity's tests load some Break Escape test scenarios by name.
- The access-model and carry-over work (`docs/achitechture/ACCESS_MODEL_*`, `docs/agents/CARRY_OVER_PLAN.md`).
- Landing work: side sessions commit on a branch and hand a hash to the integrator for a train; nothing
  is committed straight to main; `tools/playtest/train-check.sh` is the gate; `bin/rubocop` on touched
  Ruby; worktrees share one dev database.
- Spoken lines (barks, chatter) live in scenario files or ink, never engine text.

## Findings file format

```
# Deduction plan resync 2026-11-26: <AREA>

Scope: plan lines <ranges>. Reviewer model: <model>. Base for drift: 074362dee..HEAD (<HEAD hash>).

## Findings

### <AREA>-1 [blocker|major|minor] <one-line title>
- Plan: §<n> line <n>: what the plan says (short paraphrase)
- Code now: <file:line>: what is true today
- Effect: what goes wrong if the plan is built as written
- Fix for the plan: the exact change to make, written so an editor can apply it without re-deriving it
  (new path, new function name, replacement wording, or a new rule)

## Confirmed (still true)
- §<n> line <n>: <claim> — <file:line>

## Not reached
- <plan lines or topics you did not get to>
```

## Report back

At most 15 lines: findings file path, counts by severity, the three findings that matter most in one
line each, anything not reached. No long quotes.
