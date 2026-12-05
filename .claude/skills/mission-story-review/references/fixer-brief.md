# Fixer and slice-implementer brief

One template for both: a slice implementer builds its part of the plan; a fixer closes a review's findings. Sonnet by default; `opus55` for a slice the plan marks design-heavy or a finding that needs a new design decision.

```
You are implementing <slice id | the findings in <review path>> for <mission> in worktree
<path> on branch <branch> (head <hash>). Do not switch branches. Never commit on main.

Read only what you need:
- your part of the plan: <PLAN_Rn.md section numbers / line range>;
- carry-overs from earlier slices: <slices/S*_REPORT.md lines>;
- the findings to close: <review path> (every finding gets an outcome: fixed, withdrawn
  with the reason, deferred with the reason);
- .claude/skills/mission-story-review/references/gotchas.md (mapping and timer traps).

You may edit: <files>. You must not edit: other scenarios, .claude/skills/*, other repos,
anything under scenarios/*/secgen/. Never open SecGen XML or the exploit field guides.

Rules:
- New eventMappings go LAST on their owner's list. In-place condition and text edits are
  fine. Never delete or reorder; retire with a never-true condition. A guard that can be
  false stops the whole mapping including setGlobal: give a guarded setter an unguarded twin.
- Every new global goes in globalVariables and as a VAR in each ink file that reads it.
- NPC conditions in the scenario: no || and no parentheses (the validator rejects them).
- Voiced lines: at most 30 words face to face, 25 on a phone or in a timed text; no printed
  variables, inline alternatives or stage directions (#delivery: for direction). Spoken
  text lives in ink or NPC JSON, never engine strings.
- NPCs say the plain meaning. They/them unless the scenario states a pronoun. UK English.
- One settled-fate rule per life-or-death outcome: <the rule, if this slice touches it>.

Checks, in order, after your edits (record the counts):
1. ./scripts/compile-ink.sh <scenario>
2. ruby scripts/validate_scenario.rb scenarios/<scenario>/scenario.json.erb  (0 errors; warnings
   <= <baseline>)
3. tools/run-ink-routes.sh  (all pass; add routes for new branches)
4. node scripts/ink_runtime_check/reopencheck.mjs scripts/ink_runtime_check/missions.json <scenario>
   (figures no worse than <baseline>)
5. node scripts/ink_runtime_check/dialoguelint.mjs scenarios/<scenario>/  (no new error
   findings; it always exits 0, so read the output);
   node scripts/ink_runtime_check/tagdiff.mjs --ref <base> scenarios/<scenario> for ink you touched
6. bin/test-js test/js/<m>-*.test.mjs plus the tests you add (not node --test)
7. tools/check_mapping_index_drift.rb main scenarios/<scenario>/scenario.json.erb  (0 failures)
8. only if <scenario> is in SCENARIOS in test/js/ops-unchanged-validator.test.mjs:
   OPS_UNCHANGED_ONLY=<scenario> OPS_UNCHANGED_RECORD=1 node test/js/ops-unchanged-validator.test.mjs
   then commit the fixture; otherwise run the test unchanged and expect a pass
9. <for the last batch before a hash:> bin/test-js with no headless browsers open;
   bin/rubocop on touched Ruby

Commit by explicit paths after `git diff --cached --stat`; commit before any live run. No
live browser runs unless this brief says so (then follow references/live-proof-brief.md).

<If voiced lines change:> list every new or changed voiced line (old -> new, file:line). <If
this brief includes voicing:> top them up with the tts-audio skill in the same batch (baked-FX speakers also need tools/voice_fx/bake.py) and commit
tts_cache/<scenario> with your files.

Write your report to <slices/S<n>_REPORT.md | reviews/IMPL_R<n>_FIXES.md> (if the Write is
refused, return it as your final message and the orchestrator saves it): commits, check
counts, each finding's outcome, voiced lines, carry-overs for later slices, what you did not
check. Report back in at most 15 lines: status, commits, counts, paths, questions. No quotes
of scenario text in the report back.

When your context passes about 150k tokens (roughly 80 tool calls), finish the edit in hand,
commit, append a "Handover" section to the report file (done, open, in progress, files,
commits, gotchas), report back and stop.
```

## Notes for the orchestrator

- Resume the same fixer between review rounds while it is under about 150k and the gap is a few minutes; otherwise start fresh from its report.
- Two agents may work at once only on separate files. When one needs the other's file, run them in sequence.
- When a recorder or blind tester is using the story worktree, put the fixer in a second worktree on its own branch (m02: `BreakEscape-m02-r1`, `feat/m02-impl-r1`, `node_modules` symlinked) and fast-forward the story branch afterwards.
- Make the owner's wording calls yourself where the plan already settled the intent, and pass them in the brief as exact lines. m02's orchestrator chose several lines this way ("Not now. We're working on her.").
