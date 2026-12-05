# Reviewer briefs

Templates for the four kinds of review in this skill. Fill the `<...>` slots, delete the variants you are not using, and keep the brief short: point at files, don't paste them. Every reviewer is read-only.

Launch description must contain "review" for Opus reviewers (the context guard then gives them more room; AGENTS.md "Choosing a model").

## Common block (every variant)

```
You are reviewing <mission> (<scenario>) for the mission-story-review skill.
Read-only: do not edit, stage or commit anything. The one exception is a mutation check
you restore before finishing; say so in the report.

Rules: docs/agents/STORY_COHERENCE_REVIEW_RULES.md (S1-S9, A1-A4, P1-P4, D1-D6).
If a Write to your findings file is refused (Claude Code blocks some subagent file names; see
playtest-scenario, "Small things"), return the findings as your final message instead.
Story goals: README_ink_best_practices.md "Story goals"; no riddle-speak (npc-dialog-review P14).
Skill gotchas: .claude/skills/mission-story-review/references/gotchas.md.

Boundaries: never open SecGen XML, scenarios/*/secgen/ or the exploit field guides. VM flags
stay required; any VM question goes in the report as a question for the owner.

Write your findings file at <path> within your first few tool calls, and append after each
check. Tag each finding BLOCKER, MAJOR or MINOR with file:line (and the transcript quote where
there is one), the rule it breaks, the player-facing effect in one sentence, and a fix. End
with a count line "B n / M n / m n" and a verdict.

When your context passes about 150k tokens (roughly 80 tool calls; Opus review: the guard's
note), write what you have, add a "Handover" section (checked, not checked), report in at
most 15 lines and stop.
```

Severity:

- **Blocker**: a player gets stuck, the mission can end in a broken state, a VM flag stops being required, or a hard rule breaks (mapping order, voiced-line caps, spoken text in engine strings).
- **Major**: a player is misled or loses the thread (S2, S3), a choice has no visible cost (A1, story goal 3), two screens disagree on a fate (settled-fate rule), an antagonist channel can be missed, or a line is voiced wrongly.
- **Minor**: wording, pace, a repeat telling, a test that could be stronger.

## Variant A: coherence read (Phase 0 and Phase 4)

```
Input: the transcript <path> (grep -a; it can contain control bytes), parts <list>.
Ink and scenario at <worktree>@<hash>; where transcript and ink differ, the ink wins.
Blind playtest reports for feel: <paths or "none">.

1. Read the transcript room by room. After each interaction, write a table row:
   beat | player now knows | believes next step | why.
2. Score against every rule. Count: tellings of each main fact (S8), real vs cosmetic
   decisions per act (A1), interactions that leave the player where they were (S1).
3. List each life-or-death outcome and check that the credits, terminals, debrief,
   antagonist lines and ops boards read the same rule for it.
4. Mark any claim that only a live run can settle as NEEDS LIVE PROOF, with the yes/no
   question and the evidence that would settle it.
5. Mark any finding that is a product or design call for the owner as OWNER CALL, with
   two or three options and your recommendation.

Output: <coherence_notes_partN.md | coherence_notes_r2.md>. Sections: player knowledge table,
findings by severity, owner calls, live-proof questions, what works (keep list).
```

## Variant B: plan review (Phase 2)

```
Plan: <PLAN_Rn.md>. Previous review: <path or "none">. Owner decisions: <OWNER_PICKS.md or
the binding list in RESUME.md>. Digests: EXISTING_INVENTORY.md, FEATURE_PROBE.md.

Verify every claim the plan makes about the engine or the scenario against the code, citing
file:line. Check:
- each coherence finding is answered or deliberately left, with a reason;
- every antagonist acts during play, and each choice shows its cost when it is made;
- one timeline; each fact told at most twice in speech;
- new eventMappings are appended last on their owner's list; in-place edits keep any
  setGlobal they carry (a guard that could be false needs a setter twin);
- every new global is declared; timers, delays and waitUntilIdle behave as the plan assumes
  (see gotchas.md);
- one settled-fate rule per outcome, used everywhere;
- voiced lines within the caps, no variables, alternatives or stage directions;
- each slice is sized for one implementer and lists its tests, routes and voiced lines;
- no opening makes a VM flag optional.
Withdraw your own earlier findings that the code proves wrong, saying why.
```

Delta plan round (round 4 on, or after a clean Opus round): give the reviewer the new plan, the previous review, and `diff -u PLAN_R<n-1>.md PLAN_R<n>.md`. It checks each previous finding is closed and the changed sections introduce nothing new.

## Variant C: implementation review (Phase 3)

```
Branch <branch> at <hash> in <worktree>; base <main hash>. Plan: <PLAN_Rn.md> (final).
Slice reports: <slices/S*_REPORT.md>. Previous review and fixes: <paths or "none">.

Read the diff (git diff <base>..<hash> -- scenarios/<scenario> test/js public/break_escape/js).
Check that what was built matches the plan, then play it in your head along each route:
- every way out of each crisis clears every busy/live flag the rest of the mission waits on;
- the mission cannot end mid-crisis (terminals and endings hold while a crisis runs);
- every mapping edited in place still sets what it set before, or has a twin that does;
- delayed barks and timed texts cannot arrive stale (condition re-checked at fire time;
  staleness guards on texts);
- channels: can a player miss an antagonist's messages by not picking up a device or not
  opening a thread?
- the settled-fate rule is the same in credits, terminals, debrief and boards;
- tests pin behaviour by content, not by list-tail index;
- drift check, validator count, reopencheck and route results as the slice reports claim
  (re-run them; do not trust the report).
List spoken lines that changed and need a TTS top-up.
```

Delta implementation round: the diff since the last reviewed hash plus the previous findings and fix log. Sonnet, unless the previous round found a major whose fix adds design or touches what the server serves.

## Variant D: docs accuracy review (Phase 5)

```
Docs: scenarios/<scenario>/OBJECTIVES.md, scenarios/<scenario>/TESTING_WALKTHROUGH.md, and the lab sheet
on HacktivityLabSheets branch <branch> (_labs/<path>.md). Source of truth: scenario.json.erb
and ink at <hash>. Check timers, counts, codes, order of steps, route outcomes, names and
pronouns. A step that would leave a follower stuck or misled is a BLOCKER even if the game is
right. Codes and names belong only in the lab sheet's Recipe layer.
```
