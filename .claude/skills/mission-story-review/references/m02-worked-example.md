# m02 Ransomed Trust: the worked example

m02 went through this skill twice in December 2026: a first rework from a coherence read, then a second pass after the owner played the result. Use it to see what a finished run looks like and what each stage cost. The working files are in `tmp/handover/m02_dialogue/` in the main checkout (gitignored, so absent from worktrees and fresh clones); nothing in SKILL.md depends on them.

## What changed in the mission, and why

- **The antagonist acts.** Ghost, the remote attacker, used to exist only as texts. Now Ghost retunes a drug pump on Ward 3 and silences its alarm; the player traces the device from evidence and cuts Ghost off against a visible 180-second clock, or the patient arrests. Reason: the owner turned down "more talking" and asked for stakes shown through action.
- **Each recovery route shows its cost before the choice and in the building afterwards.** The recovery console states expected deaths and time per route; after the decision the wards, the staff, the boards, the debrief and the credits all report the same outcome. Reason: "the cost can't be debrief text".
- **One next step at a time.** The opening badge premise went; a receptionist signposts the ward; routing lines are gated on the state that makes them true on either visit order.
- **Plain speech.** Riddles, teasers, aphorisms and lectures were cut; exits are one line; one term per thing (the "lockbox", the "offline keys").
- **Characters know only what they could know.** Hospital staff and hospital documents no longer name the agency or the adversary; a press terminal became an emergency comms relay with an ordinary purpose; money and IT claims were made plausible.
- **Every character reacts to what happened.** Each NPC, bedside patients and phone contacts included, has lines or guards for each route and outcome, and resumed conversations cannot show stale menus.
- **Mechanics follow the story.** A flag opens the lockbox directly; a carried field kit is plugged in at the server room; consoles stay hidden until connected; the early cable pull is not offered before the strike.

## First rework (coherence read to docs)

| Stage | What happened |
|---|---|
| Transcript | Haiku recorder, three parts; five on the re-capture, most re-run on Sonnet after a Haiku stall. |
| Coherence read | Four notes files; the findings became rules S1 to D6. |
| Plan | Four rounds (41 findings; 0B/8M/18m; 0B/3M/15m; delta 0B/0M/5m), then the owner reopened two of 15 decisions. |
| Redesign sub-loop | Five rounds on the stakes design (2B/8M at round 1, 0B/0M/5m at round 5), merged into the plan by two agents; the consistency check of the merge found 3B/16M. |
| Build | Engine slices on their own branches first; fourteen content slices, the strike needing four parts. |
| Dialogue review, voicing | 17 findings in about 180 lines; 294 clips against an estimate of 47. |
| Blind runs | Six, one route each, fixes between runs. |
| Build review | Five rounds; the first two each found a major. |
| Second coherence read | Four majors still open; one went to the owner. |
| Docs | Walkthrough, objectives, lab sheet; accuracy review 2B/9M/7m, all fixed. |

## Second pass (after the owner's playtest)

The owner's 21 notes on the first half were mostly things no review had caught: a character knowing a name she could not know, a time phrase that contradicted the scene, an implausible cost, jargon in a note, an object with no reason to exist. They were generalised into the fourteen patterns in `line-patterns.md` and applied to the second half before the owner played it (79 findings there).

Slices, built in the order 1, 3, 2, 5, 6, 4, then 7:

| Slice | Content |
|---|---|
| 1 | Written text: notes, documents, labels, terms |
| 2 | The antagonist's lines and aim |
| 3 | Comms relay and recovery console |
| 4 | Staff and the handler's hints (split in two build briefs) |
| 5 | Mechanics: lockbox, field kit, hidden consoles, cable option |
| 6 | Part 3 and the endings |
| 7 | Bedside states after the decision (added when the second-half review found three bedside characters read no story state) |

Plan: one file per slice plus a shared file, five review rounds split by file (B4/M47/m82 at round 1, B0/M0 by round 5).

Build reviews:

| Round | Result | What found it |
|---|---|---|
| 1, per slice | findings fixed per slice | diff against the plan |
| 2 | two majors: a bark firing on the wrong route; a decision input reachable without its gate | ink walked along routes |
| 3 | one major: a nurse's lines assumed a bedside position that a reload undid | inkjs state sweep plus a read of the movement order |
| 3 delta | one major: a patient's stale line because her ink lacked the outcome VARs | the real reopen path on saved cases |
| 4 delta | clean (four minors) | recompile, state grid of 28 and 16 outcome groups, reopen runs |

The new-lines dialogue review between rounds 3 and 4 kept all 32 lines and found one major in a guard around them.

Live proofs: a first Haiku batch without a driver managed about three rows. A Sonnet-built driver (`reachState` to the credits on four routes, about five minutes a route) then fed batches of six. Five Haiku failures were diagnosed on Sonnet as script misreads. The sync comparison showed the same growth on main and on the branch (a phone state re-sent whole), which went to the main orchestrator as an engine issue.

`STORY_FACTS.md` was written late in this pass from four topic digests, and writing it turned up inconsistencies in the source (its section 9) that then needed their own fix pass. Written in Phase 0, the same file would have briefed every reviewer; that is why the skill now puts it there.

## What it cost, in rounds

- Bedside and phone characters without post-decision states: two rounds.
- Unguarded re-entry knots: found in rounds 2, 3 and 3 delta.
- A physical claim not surviving reload: one round.
- Reviewers out of context with scope uncovered: three times; doc agents twice; planners twice.
- A loosened route limit, a re-record that rewrote another scenario, two unreal "full run" claims: a re-check each.
- Proof agents without a driver: one batch mostly lost.
