# Builder and fixer brief

One skeleton for both: a builder implements one slice file of the plan; a fixer closes a review's findings. Sonnet by default; the Opus-routed agent type for a slice the plan marks design-heavy or a finding that needs a new design decision.

Before writing a brief:

- **Two briefs for a slice that mixes scenario wiring and ink.** One agent takes `scenario.json.erb` and tests, the other the ink files, in sequence or on separate files; a single builder given both runs out of context before its checks.
- **Give the builder only its slice file and the shared file** (terms, numbers, rules). It does not need the reviews or the other slices.
- **A fixer's findings list is filtered first.** Decide each finding yourself: fix, skip with the reason, or owner call. The fixer applies decisions; it does not re-argue the review.
- **Fix rounds prefer guards and reuse.** Each changed voiced line is a new recording and another round of dialogue review, so a late fix should add a condition, set a flag, reorder, or reuse a line that is already recorded. A fix that needs new wording is listed for the orchestrator, not written on the fixer's own judgement.
- When a live server is running from the story worktree, the fixer works in a side worktree (`tools/wt-new.sh <m> story-fix <story head>`, which links `node_modules`; Rails tests there need `BUNDLE_PATH=<main checkout>/vendor/bundle`). Afterwards `git -C <story worktree> merge --ff-only <m>/story-fix`, then `tools/wt-done.sh <m>-story-fix --apply --abandoned` (the story head is not in origin/main yet). Edits to the served worktree would change the game under the proof run.

```
You are <building slice <id> | closing the findings listed below> for <mission> in worktree
<path> on branch <branch> (head <hash>). Do not switch branches. Never commit on main.

Read only what you need:
- <PLAN/00_shared.md and PLAN/<slice file> | the decided findings: <path, ids>>;
- scenarios/<scenario>/STORY_FACTS.md sections <n, n>;
- carry-overs: <handover or report lines from earlier slices, or "none">;
- .claude/skills/mission-story-review/references/gotchas.md.

You may edit: <files>. Nothing else: no other scenario, no .claude/, no other repo.

HARD RULES
- Never open SecGen XML, scenarios/*/secgen/, secgen_review/ or the exploit field guides.
- No servers, no browsers, no db: tasks, no TTS, no full bin/test-js unless this brief says.
- Never loosen a limit to make a check pass: not a route's maxRun, not a word cap, not the
  validator baseline, not a pinned fixture. Fix the cause (trim the text, add a guard) or
  stop and report. Never delete or weaken a test to get green.
- Never rm: move to tmp/delete/. Stage explicit paths only.

Engine rules
- eventMappings are append-only (the server keys them by index): new ones go LAST on their
  owner's list; edit conditions and text in place; never delete or reorder; retire with a
  never-true condition.
- Conditions use only &&, !, === and !== on globalVars.x with string literals. No ||, no
  parentheses, no bare names.
- A false condition stops the whole mapping, its setGlobal included. Do not add a story
  condition to a mapping whose setGlobal other logic needs: append a new mapping for the
  conditional part and leave the setter alone.
- A mapping must not test a flag it sets (its delayed bark is re-checked and drops itself).
- Every new global goes once in globalVariables and as a VAR in each ink file that reads it.
- Every knot that offers choices is a re-entry point: a parked phone or chat conversation
  resumes there, not at start. Guard each such knot, and each hub, for state that can change
  while it is parked (a decision made, a death, a crisis over). A hub must not skip a gate
  that start applies.
- A line that claims a physical fact (someone is at a bed, a light is off) needs that fact to
  hold after a reload and when the room was not loaded at the time. A onceOnly order that
  fires only in a loaded room does not; re-issue it on room entry from an appended mapping.
- When you change a fact, grep for every other place that states it: objective titles, choice
  text, credits, ops boards, barks, timed texts, hints, notes. List what you changed and what
  you found but left.

Lines
- Voiced: at most 30 words face to face, 25 on a phone or in a timed text; no printed
  variables, inline alternatives or stage directions (#delivery: for direction). Spoken text
  lives in ink or NPC JSON, never engine strings.
- NPCs say the plain meaning. They/them unless the scenario states a pronoun. UK English.
- Every new line agrees with STORY_FACTS (who knows it yet; the one number; the one term).
- Each changed voiced line costs a recording: change one only where the brief gives the
  final text. <Fix rounds: no new wording; guards, flags and existing lines only.>

Checks, in order, after your edits (record the counts; expected values in brackets):
1. ./scripts/compile-ink.sh <scenario>   [0 failed]
2. ruby scripts/validate_scenario.rb scenarios/<scenario>/scenario.json.erb
   [0 errors; warnings <= <baseline>; explain any new warning by name]
3. tools/run-ink-routes.sh   [all pass; add a route for each new branch; maxRun unchanged]
4. node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json <scenario>
   [<baseline figures>; explain any change]
5. node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<scenario>/   [no new error
   findings; it always exits 0, so read the output]
6. <VERIFY CHAIN: every test file that names the mission, found by the orchestrator with
   grep -rl "<m>\|<scenario>" test/ : bin/test-js <js files>; <rails test files>>
7. tools/check_mapping_index_drift.rb main scenarios/<scenario>/scenario.json.erb   [exit 0; a shift is a warning, exit 1 blocks]
8. only if <scenario> is in SCENARIOS in test/js/ops-unchanged-validator.test.mjs: re-record
   with OPS_UNCHANGED_ONLY=<scenario> OPS_UNCHANGED_RECORD=1, commit the fixture, and check
   `git diff --stat` shows no other scenario's data changed (restore any that did)
9. bin/rubocop on touched Ruby

Tests: each change gets a test that pins behaviour by text, not by line number or list
position. For each one, remove your change, run the test, confirm it fails, restore, and
say so in the report.

Commit with `git commit -m "..." -- <path> <path>` (explicit paths; no attribution lines)
after reading `git diff --cached --stat`. Commit before the checks if another agent shares
the tree.

Report file <path>: create it early and append as you go (if the Write is refused by file
name, return it as your final message). It holds: commits; each check with its count; each
finding or plan row with its outcome; a "Skipped" list with the reason for each; changed and
new voiced lines (old -> new, file:knot); facts changed that STORY_FACTS.md must follow;
"Needs live check" rows; what you did not check.

At about 150k tokens or 80 tool calls: finish the edit in hand, commit, append a "Handover"
section (done, open, in progress, files, commits, traps), and stop.
Final message: at most 15 lines: status, commits, check counts, skipped count, paths,
questions. No quotes of scenario text.
```

## Notes for the orchestrator

- **Do not take the report's word.** Re-run the chain yourself or have the next reviewer do it: on m02 two "full run passed" claims were not real runs, one report listed edits that were not in the commit, and a narrow chain missed a Rails test that pinned voice clips. Check `git show --stat` against the report.
- **Check for loosened limits** in the diff: `git diff <base>..<hash> -- scripts/ink_runtime_check/<m>_routes/ | grep maxRun`, word-cap constants, re-recorded fixtures.
- A moved validator warning count is not automatically a regression (main merges move it), but each new warning needs a name and a reason.
- Resume the same fixer between review rounds while it is under about 150k and the gap is a few minutes; otherwise start fresh from its report.
- Make wording calls yourself where the plan already settled the intent, and pass them in the brief as exact lines. List each such call on the owner's page afterwards as overrulable.
