# Player-experience playthrough review

Run after the rework is built and proven (SKILL.md Phase 4b). The coherence read asks whether the story hangs together. This stage asks what a player sitting through each route would feel: bored, lost, in control, afraid. It came from the owner's request of 6 Dec 2026 after m02's second round: record a run that captures the whole story as the player experiences it, review that as a player experience, then fix what it finds.

m02's first pass (`reviews/PX_REVIEW_R1.md` and `PX_REVIEW_R1B.md` in `tmp/handover/m02_dialogue/`) found 0 blockers and 11 majors in a mission that had already had two coherence rounds. Expect a first pass to find real faults.

## 1. Record what the player sees and hears

Route scripts (one per route, driven through `window.__test`; m02's are in `tmp/handover/m02_dialogue/proof_scripts/transcript/`, with a README) write one transcript per route. Each line carries played time and room, `- [T+mm:ss | room] KIND ...`. The transcript holds everything the player can perceive, and nothing they cannot:

- speech with the speaker, and every choice menu with the option taken marked;
- phone texts, both directions;
- barks (the toast text), and notes, terminals, document and board screens the player opens (`READ`, `SCREEN`);
- world events the player would notice: an NPC walking off, lights failing, a door sound, a patient's state changing (`WORLD`);
- objectives and toasts as they appear.

Recorder rules that cost a run when missed:

- **Click the NPC text notification.** A text that arrives as a notification is unread until the script clicks it. A script that ignores notifications records a mission in which the antagonist never texts. m02's first scripts did this.
- **Pick a policy for confronting the insider** (or any optional confrontation) before recording, and write it in the route's header. m02's scripts had none, so the best-written branch (naming the insider to his face) was never played, and the review had to read it from ink. Record at least one route that confronts and one that does not.
- Real play only, as in `live-proof-brief.md` Variant A. No `--complete-task` or `--set` in the part being recorded.
- Cover the routes that differ in what the player does, not only the endings: for m02, two paid variants, the free-keys route, the offline route, the offline route with the patient bagged, and the combined recovery, plus one brisk run that takes the shortest path.
- One browser at a time. Close each session before the next game and sweep orphans (`pgrep -f "^[^ ]*chrome-headless-shell"`).

Transcripts run to hundreds of KB. m02's six routes were 1.7 MB.

## 2. Condense before anyone reviews

`haiku-reader` digests of 1.7 MB were too slow at 200-line reads and were dropped. Use `references/condense.py` instead:

```
python3 references/condense.py <transcript.md> <condensed.md>
```

It keeps everything spoken, every choice, every phone line and every `READ`, and drops what the player does not perceive as new:

- `EVENT` and `STATE` lines and capture notes (with their indented bodies);
- `SCREEN` lines that repeat the `READ` just before them;
- `BARK` lines from the handler that repeat a phone line shown in the last six;
- "moves toward / away from the player" `WORLD` noise;
- consecutive identical lines (kept once, marked `(xN)`).

m02: 6 transcripts to 872 KB. If your recorder writes other prefixes, adjust the script's patterns and say so in the report; do not truncate spoken text.

## 3. Review in parts

One reviewer cannot read all routes: m02's first Opus reviewer stopped at its context limit with three of six routes only partly read (their Ghost lines and key beats). So:

- **One reviewer per route** (owner, 16 Dec). Each reads one condensed route whole and scores every row except 3 (agency) and Coherence for that route. A reviewer holding several routes skims the later ones, and a long context mostly of other routes costs input without adding judgement. Each report also lists every choice the player made on the route and what visibly changed after it (quote and time), for the synthesis pass.
- **One synthesis reviewer** per mission reads only the per-route reports plus a diff of the routes where they split. It scores row 3 (agency: did a choice change what the player saw?) and Coherence across routes, evens out the scoring between reviewers, and writes the mission's row in the grading table. Its input is small (the reports, not the transcripts).
- **A separate reviewer for branches no route played** (the confrontation that was not recorded, the ending the scripts did not reach, a choice taken only by one persona). It reads the ink and the mappings, and marks each finding "from ink, not played" so the orchestrator knows to prove it live.
- Opus-routed model for round 1, Sonnet for deltas after a clean round (SKILL.md "Model routing"). Findings are pinned by `[mm:ss]` and route, with quoted text.
- Read-only. Output in `reviews/PX_REVIEW_R<n>.md` (and `R<n>B` for the second part) in `tmp/handover/<m>_dialogue/`.

## 4. The scorecard

Score each route 1 to 5 (5 = no fault a player would notice; 1 = breaks the experience), each with a one-line reason. Same table format as m02's `PX_REVIEW_R1.md`:

| # | Metric | What it asks |
|---|---|---|
| 1 | No repetition | Is anything told twice, by a bark then a text then a person? Count the tellings and the seconds between them (S8). |
| 2 | Fun and engagement | Where is the drag, the dead wait (note the seconds), the stretch that works? Meaningful choices, brisk pace, short or deep conversations. |
| 3 | Agency and autonomy | Does the player feel they can change things? Is the cost of a choice shown when it is made, and does it play out where they can see it? Does an optional route (a confrontation) get offered to a player who has earned it? |
| 4 | Threat felt digitally | The antagonist's screens, texts, calls and tampering: do they show up in what the player reads and sees? |
| 5 | Threat felt physically | The antagonist or its effect in the rooms the player stands in: a hostile NPC, a ward in distress, lights, a death on screen. A bark heard from a room the player is not in scores low. Score 4 and 5 separately; m02's paid routes scored 4 and 2. |
| 6 | No riddles | Plain meaning in every NPC line and instruction (P14). List teasers by quote. |
| 7 | Always progressing | After every interaction, does the player know one next step, and did the story move? Flag any moment with two or three next steps at once, a pointer that arrives after the player has already done the thing, or no pointer at all. |
| 8 | Ending warning | Does the "before the mission ends" prompt arrive at the right moment, once, with nothing the player can still click under it that contradicts it? |
| 9 | Motivation | For each NPC who tells the player something, is it clear why they tell it, now, and what they want from it? Flag help with no reason given, and a reason that does not fit what the player knows of the character (STORY_FACTS.md and earlier missions). |
| 10 | Natural voice | Does each character sound like a person in their job and situation, distinct from the others? Flag stilted, over-compressed or written-sounding lines (P-patterns, L1 to L14) by quote. |
| 11 | Antagonist acts, with consequences | Does the antagonist do things in the world during play (not only in briefings or debrief), and does each act have a consequence the player sees or has to deal with? Rows 4 and 5 ask whether the threat is felt; this asks whether it acts and costs something. |
| - | Coherence | Narrator, NPCs and screens agree (outcome × route × voice). |

Add rows the mission needs (m02 added Coherence). Clues-stay-deducible is covered by rule 3; cite it in findings rather than scoring it again.

### Grading across missions

From 16 Dec every campaign mission is graded on the full scorecard, including missions whose story rework was done before Phase 4b existed (m03 to m10 had phases 1 to 3 only; m01 had none). Old phase-1 transcripts predate the reworks: record fresh routes. Each mission's synthesis row (rows 1 to 11 and Coherence, the lowest route score per row, with B/M/m/t) goes into one cross-mission grading table, kept as an artifact with its source in `tmp/handover/<stream>/artifacts/`.

The report then gives counts as B / M / m / t (blockers, majors, minors, trivial), a findings list, and a "Not covered" list. Each finding says what the player saw (quote and time), why it hurts, and a fix with the file. A fix that is really an owner call is marked so. m02's first pass: B0 M7 m13 t5, then B0 M4 m8 t2 for the routes the first reviewer missed.

Typical majors to look for, all found on m02: the optional confrontation never offered; several next steps in one second; the ending warning opening before the action it warns about; the same fact told four times in 15 seconds; an antagonist's channel nobody uses; threat that arrives only as a bark from another room; a dead wait of over a minute.

## 5. Fix loop

- One fix batch per review pass, not per finding. The fix writers follow SKILL.md Phase 3 "Writer pattern": for ink and other text-heavy changes, an Opus-routed writer produces an exact-text spec; Sonnet applies it.
- Stop at the first clean round (owner, 6 Dec): the review of the fix batch is Opus round 1 only, then Sonnet deltas.
- Prove live what the review could only read: anything marked "from ink, not played", plus every timing or ordering claim (m02: the ending warning before the send; a text click opening its scene without the device; deaths visible on the ward; a tile position). Haiku runs scripted checks; Sonnet diagnoses a FAIL.
- Re-record only the routes whose text changed. Re-voice changed lines (SKILL.md Phase 3; `tts-audio`).
- Update `STORY_FACTS.md` for every fact the fixes changed (m02: the antagonist's pronoun).

## 6. Hand over the transcripts

Recorder scripts, transcripts, condensed copies and reviews live in `tmp/handover/<m>_dialogue/` in the main checkout, not in a worktree's `tmp/` (a removed worktree deletes its gitignored files; m02's proof driver was lost that way once).
