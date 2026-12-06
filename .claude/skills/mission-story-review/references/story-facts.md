# STORY_FACTS.md: the mission's facts file

Each mission under story review gets `scenarios/<scenario>/STORY_FACTS.md`: one committed file that says what is true in the story, who knows it and from when. Reviewers and line writers cannot hold a whole mission's ink in context, so without it they check a new line against the few knots they happened to read, and contradictions between characters get through.

It is used three ways:

- every planner, reviewer, builder and fixer brief names it and the sections that matter for the task;
- every new or changed line is checked against section 4 (would this character know this yet?) and section 5 (is this number, name or time the one everybody else uses?);
- a change to a fact in the game changes the file in the same commit.

Worked example: `scenarios/m02_ransomed_trust/STORY_FACTS.md` (it lands on main after this skill; until then `git log --all -- scenarios/m02_ransomed_trust/STORY_FACTS.md` finds the commit).

## The nine sections

Keep this order so a reviewer who knows one mission's file can find things in another's.

| # | Section | Holds |
|---|---|---|
| 1 | How to use and maintain this file | The three uses above, the pointer format, short names for the files (`sc` = scenario.json.erb, one per ink file), and the ban on codes. |
| 2 | The timeline | A paragraph of premise. A "before the mission" table (when, event, pointer). A clock-time table for the mission itself. A numbered "order of play and triggers" list: which player act or flag sets off each beat. |
| 3 | Cast | One row per character: how they are addressed (and by whom, where it differs), role, pronouns (and whether the pronoun appears in player-visible text or only in a voice style), where they are, channel (in person, phone, text), voice. |
| 4 | What each character knows, and when | A subsection per character: what they know at the start, what the player's cover is to them, what they learn and at which gate (global or event), what they never learn, what they say per outcome. Include bedside and ambient characters, phone contacts and document authors. |
| 5 | World facts | Places, beds or desks or machines, organisations, and one numbers table (money, counts, durations, dates) that is the single source for every figure in the mission. |
| 6 | Outcomes | A table per decision axis. Rows are routes or outcome states; columns are what happens, what it costs, who is harmed, and "stated in": every screen and speaker that reports it (console, credits, debrief, barks, boards), with the quoted phrase. |
| 7 | Choices and consequences | Choice, the globals it sets, who reads them later. |
| 8 | Story-state globals | Only globals that stand for a story fact: meaning, setter, main readers. |
| 9 | Open inconsistencies | Places where the source disagrees with itself: quotes from both sides, whether it is real or only looks so, a suggested resolution, and FIXED with the date once done. |

Rules for the content:

- **Pointers are `file:knot` plus a quoted phrase to grep.** Line numbers drift on every edit, so they are hints at most.
- **No passwords, PINs, flags, codes or VM details.** Write "(code: see scenario)". The file is read by many agents and may be quoted in briefs and owner pages.
- **Mark what was not checked.** A fact taken from a digest and not grepped in the source carries a dagger (†); "(not found)" means the source has no such line. Everything unmarked has been found in the source.
- Keep things that are said in the game but are not true in the story (a cover story, a lie) in a short "not real" list, apart from the facts.
- Before the first commit, confirm that `.md` files in the scenario folder are not served to players (check how the engine serves scenario assets); the file gives away the plot.

## Writing it

Write the first full version in Phase 0 (SKILL.md), after the transcript and the digests and before any plan is written against the coherence read's findings. It takes one writer on the Opus-routed model, working from digests, not from the ink.

1. **Digests by topic, not by file.** Task `haiku-reader` agents in parallel, one per topic: (1) clock and dates, (2) who knows what, with the gate for each line, (3) outcomes, read across credits, debrief, consoles and boards together, (4) numbers and names. Splitting the scenario file in halves instead separates an object from the lines that mention it, and the writer then infers wrongly from the gap.
2. **Ask for tables keyed the way the file is**: per character, `line | gate condition | knot`. Ask for knot names always and line numbers second.
3. **Cap each digest at about 200 lines** and tell the reader to use `cat -n` and to stay under about 250 KB of source, so the writer can hold all the digests at once. m02's writer ran out of room at about 65k tokens of digests.
4. **Ban codes in the digest brief.** Readers copy passwords, PINs and flag strings into digests unless told not to.
5. **Have each reader verify its own quotes**: grep every quoted phrase and print `file:line:knot`. The writer then spot-checks instead of re-grepping everything.
6. **Expect about one digest claim in twenty to be wrong.** The usual kinds: a quote off by a word, a claim that something is "never stated" when it sits in a part the reader skipped, a comment read as dialogue, a job title or pronoun guessed. Anything the task hinges on is checked at its file and knot before it goes in unmarked.
7. The writer commits the file, and leaves notes on what was hard to establish in `tmp/handover/<m>_dialogue/story_facts/WRITER_NOTES.md`. Hard sections are usually per-line gate conditions and clock times that are only derivable from other figures.

## Keeping it current

- Section 9 is a work list. Each real inconsistency becomes a plan row or a fix, or goes to the owner.
- After each slice or fix batch, the builder's report lists facts it changed; a doc agent applies them to the file (apply-only brief, see SKILL.md Phase 5) or the builder edits the file in the same commit.
- A reviewer who finds the file wrong reports that as a finding. The file being wrong is how the next writer's line goes wrong.
- At the close, the file agrees with the walkthrough and lab sheet on names, numbers and outcomes.
