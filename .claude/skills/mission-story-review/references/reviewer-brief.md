# Reviewer briefs

Ready-to-paste skeletons for the reviews in this skill. Fill the `<...>` slots, delete the variants you are not using, and keep the brief short: point at files, don't paste them. Every reviewer is read-only on the repo.

Before writing a brief:

- **Freeze what is reviewed.** For any review of built work, export the commit so builders and live servers can carry on: `mkdir -p <scratch>/<label> && git -C <worktree> archive <hash> | tar -x -C <scratch>/<label>`. The reviewer reads, compiles and runs things there and never reads the worktree's working files.
- **Narrow the scope.** One reviewer cannot cover a whole mission's diff: on m02 three reviewers stopped at their context limit with scope untouched. Split by slice, by ink file or by act, at most what one agent can walk in about 80 tool calls, and run the parts in parallel.
- **Pass on what the last reviewer did not cover.** Each report ends with a "Not covered" list; the next brief's scope starts with it.
- **Say what has already landed.** A reviewer who is not told that a fix is in reports it again, and the rewrite round is wasted.
- Launch description must contain "review" for reviewers on the Opus-routed model (the context guard then gives them more room; AGENTS.md "Choosing a model").

## Common block (every variant)

```
You are reviewing <mission> (<scenario>) for the mission-story-review skill.
Scope: <files, knots, slices or acts>. Out of scope: <what another reviewer has>.
Carried over from the last review's "Not covered" list: <items or "none">.
Already landed since the plan/review was written: <commits and what they fixed, or "none">.

Source: <frozen export path> (an export of <hash>; base <main hash>). Read, compile and run
there. Do not read or edit the worktree. Read-only on the repo: do not edit, stage or commit.
Scratch files (compiled ink, walk scripts) go under <scratch path>.

HARD RULES
- Never open SecGen XML, scenarios/*/secgen/, secgen_review/ or the exploit field guides.
  VM flags stay required; a VM doubt goes in a "For the owner: VM-side" list.
- No servers, no browsers, no db: tasks, no full test suites unless this brief says so.
- No passwords, PINs, flags or codes in your findings file or your final message.
- Do not loosen any limit to make a check pass, and report any limit the work loosened
  (route maxRun, word caps, validator baseline, a re-recorded fixture).

Read first:
- scenarios/<scenario>/STORY_FACTS.md sections <n, n> (who knows what, numbers, outcomes);
- docs/agents/STORY_COHERENCE_REVIEW_RULES.md (S1-S9, A1-A4, P1-P4, D1-D6);
- .claude/skills/mission-story-review/references/line-patterns.md (L1-L14);
- .claude/skills/mission-story-review/references/gotchas.md;
- story goals: README_ink_best_practices.md "Story goals".

Findings file: <path>. Create it within your first few tool calls and append after each
check, so a stop loses nothing. (If the Write is refused by file name, return the findings
as your final message.) Each finding: id, BLOCKER / MAJOR / MINOR, the quoted text with
file:knot (quotes, not line numbers: lines move), the rule it breaks, the player-facing
effect in one sentence, and the fix. Say for each fix whether it changes a voiced line.
Report a fault in STORY_FACTS.md as a finding too.

End the file with:
- "Not covered": every part of the scope you did not reach, and why;
- "Method": what you compiled, walked and ran;
- a count line "B n / M n / m n" and a verdict.

At about 150k tokens or 80 tool calls: finish the check in hand, complete the three closing
sections, and stop. Final message: at most 15 lines (counts, verdict, the majors in one line
each, not covered, the file path). No quotes of scenario text in it.
```

Severity:

- **Blocker**: a player gets stuck, the mission can end in a broken state, a VM flag stops being required, or a hard rule breaks (mapping order, voiced-line caps, spoken text in engine strings).
- **Major**: a player is misled or loses the thread (S2, S3); a choice has no visible cost (A1); two screens or two characters disagree on a fate; a character states something false in a reachable state (a death, a position, a time); an antagonist channel can be missed; a line is voiced wrongly.
- **Minor**: wording, pace, a repeat telling, a test that could be stronger.

## Variant A: coherence read (Phase 0 and Phase 4)

```
Input: the transcript <path> (grep -a; it can contain control bytes), parts <list>.
Where transcript and ink differ, the ink wins.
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

Sections: player knowledge table, findings by severity, owner calls, live-proof questions,
what works (keep list), not covered.
```

## Variant B: whole-mission pattern pass (Phase 0, and before any owner playtest)

```
Scope: <act or ink files>; the other acts are with other reviewers. The second half and the
endings get the same care as the opening.
Apply L1-L14 and the two extra checks in line-patterns.md to every line, document, object
and interaction in scope. For each finding give the replacement text, the voiced-line count
it changes, and CLEAR or OWNER (with options and a recommendation).
List separately: actions offered before the story makes them available, and early actions
that can skip a later set piece.
```

## Variant C: plan review (Phase 2)

```
Plan file(s) in scope: <PLAN/<slice file>>, plus <PLAN/00_shared.md>. Other slice files are
with other reviewers; grep them only for the cross-file check below.
Owner decisions: <OWNER_PICKS.md>. Digests: <paths>. Build order: <order>, so a row may rely
only on earlier slices, and rows marked "after slice N" will not match at head by design.

Check:
- every row is buildable by a Sonnet builder with no judgement: file, a current-text fragment
  that occurs exactly once at <hash> (run grep -c; report misses and duplicates), the final
  text, voiced or not, word count;
- cross-file: grep the other slice files for the same anchor and phrase; report any line
  owned by two slices and any disagreement in a term or a number;
- adjacent text: for each fact the plan changes, are the objective titles, choice text,
  credits, boards, barks, timed texts, hints and notes that state it also changed?
- the state sweep (SKILL.md Phase 2) lists every NPC, bedside and ambient characters and
  phone contacts included, against every decision route, outcome state, knocked-out NPC and
  way the crisis can end, and each cell has a line or a stated "says nothing";
- owner goals: agency, every interaction moves the story, stakes shown through action,
  brisk, plain meaning; L1-L14 on each new text;
- voiced lines within the caps, no variables, alternatives or stage directions;
- engine rules (gotchas.md): mappings appended last; conditions use only &&, !, ===, !== on
  globalVars.x with string literals; no story condition on a mapping whose setGlobal other
  logic needs; no mapping tests the flag it sets; reload neither replays nor loses a beat;
  nothing that grows synced player state;
- every knot that offers choices, and every hub, has guards for state that can change while
  the conversation is parked;
- each slice names tests that fail if its change is undone, and its live-proof rows;
- no opening makes a VM flag optional.
Verify every claim about the engine or scenario at file:line. Withdraw your own earlier
findings that the code proves wrong, saying why.
```

Delta plan round (round 4 on, or after a clean round on the Opus-routed model): the new plan file, the previous review, and a `diff -u` of the two plan versions. It checks each previous finding is closed and the changed sections introduce nothing new. Plan reviews stop at round 5.

## Variant D: build review (Phase 3)

Round 1 is per slice. From round 2 the scope is a group of slices or a set of ink files, and the method is to run the ink, not to read the diff: on m02 every real fault after round 1 was found by a reviewer who compiled and walked the ink.

```
Diff under review: <base>..<hash>, files <list>. Plan: <paths> (final). Builder or fixer
reports: <paths>. Previous review: <path or "none">.

Method (do these; reading the diff alone is not a review):
1. Recompile each changed ink file in scratch with inklecate and compare with the committed
   JSON. A mismatch is a finding.
2. Walk the compiled stories with inkjs. For each NPC in scope, from each entry point (start
   and every hub), over the grid <routes> x <outcome states> x <knocked-out NPCs> x <how the
   crisis ended> x first talk / second talk, take every choice one level deep. Skip
   impossible combinations and say which. Record any state with no line, a line that is false
   in that state, a line that repeats on each talk, and any line that follows another badly.
3. Reopen path: write a small node script in scratch that calls the engine's real
   reopenWithCurrentGlobals (a method of PhoneChatConversation in
   public/break_escape/js/minigames/phone-chat/phone-chat-conversation.js) with engine files
   and compiled ink from the export. test/js/phone-reopen-stitch.test.mjs is a working
   pattern: it copies that file, ink-engine.js, npc-los.js and phone-chat-speaker.js into a
   temp folder as .mjs, sets a stub window.gameState and loads inkjs from
   public/break_escape/assets/vendor/ink.js. Run it on
   saved-state cases where a global changes while the conversation is parked in each knot
   that offers choices. A resumed conversation re-enters that knot, not start.
4. Read each new or edited eventMapping: appended last, condition syntax, onceOnly, whether
   a false condition would drop a setGlobal something else needs, whether it tests its own
   flag, whether it fires only when the room is loaded.
5. For every line that claims a physical fact (someone is at a place, a thing is on or off):
   what guarantees it after a reload, and when the room was not loaded at the time?
6. Build the outcome x route x voice table: for each death or other outcome, per route, what
   each character, board, console, debrief and credits line says. Contradictions are majors.
7. Adjacent text: objective titles, choice text, credits, boards, barks, timed texts and
   hints that state a changed fact.
8. Tests: for each fix that claims a test, remove the fix in scratch, run the test, and
   confirm it fails; restore. Check tests pin by text, not by line number or list position.
   Run every test file that names the mission (grep -rl "<m>\|<scenario>" test/), not only
   the chain in the report, and compare your counts with the report's.
9. Every "skipped" item in the fixer's report: is the reason sound?

List spoken lines that changed and need a recording. Anything only a live run can settle
goes in "Needs live proof" as a yes/no question with the evidence that would settle it.
```

Delta build round: the diff since the last reviewed hash, the previous findings and the fix log, on a fresh export. Sonnet from round 4 or after a clean round; back to the Opus-routed model after a major whose fix adds design or changes what the server serves. Steps 1 to 3 still apply to the changed files.

## Variant E: new-lines dialogue review (before voicing)

Run `npc-dialog-review` on the new and changed voiced lines only. It reads the lines in their knots, so it also finds logic faults around them: on m02 it caught a guard that let one character say a patient had been brought back in a state where another had just said she died.

```
Lines in scope: <inventory file: speaker, file:knot, text, face-to-face or phone>.
For each line: keep or change, with the replacement. Check word caps (30 face to face, 25
phone and timed texts), no printed variables or inline stage directions, plain meaning,
attribution, STORY_FACTS sections 4 and 5, and the guard on the branch that reaches the
line: can it play in a state where it is false, or straight after a line it contradicts?
Prefer a guard or the reuse of an existing recorded line to a new wording.
```
