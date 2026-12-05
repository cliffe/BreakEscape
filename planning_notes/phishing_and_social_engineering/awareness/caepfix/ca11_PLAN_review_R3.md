# ca11 plan review, round 3

Reviewed: `ca11_PLAN.md` (R2) on 27 Nov 2026, fresh, against the engine, the validator, both scenario folders and the sibling plans in this folder. Plans only; nothing was run.

Short names: `P` = `ca11_PLAN.md` (R2 line numbers); `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `FV` = `.../episode-runner/flip-view.js`; `V` = `scripts/validate_social/awareness.rb`; `TR` = `scripts/validate_social/triage.rb`; `S` = `scenarios/ca11_misdirected_data/scenario.json.erb`; `T` = the twin's.

Count: **1 Blocker, 6 Major, 10 minor.**

## Answers to the round's questions

**Is "Sam's notepad" fair and fun, or a guess at the designer's answer?** Fair at its centre, loose at the edges. The three questions (payroll number, date of birth, postcode) are what most people in the UK have been asked on a phone line, and each failed call names the question it stopped on, so the player is reasoning about Payroll, not about the designer. Worked run below. What is missing is the rule set around it (M3).

Worked run, first-timer who thinks a little. Goal on screen: get someone's Friday pay sent to you. They pick the row with the most hours. Pad of four: payroll number, date of birth, mobile, manager. Call 1: Payroll takes the number and the date of birth, then asks for the postcode. Stall, "ring back when you have". They swap manager for postcode. Call 2 lands. Two calls, about two minutes, and the moment of "of course, the postcode" is a real one.

Worked run, first-timer who goes for the money columns. Pad: hours, rate, start date, mobile. Call 1 stops on payroll number. Call 2 (number added) stops on date of birth. Call 3 (date added) stops on postcode. Out of calls. With one question learned per call and three questions, a pad that starts with none of the three cannot land inside three calls. That is acceptable only if the reveal screen is good, and it should be stated in the plan as the designed losing path, since the R2 text reads as if three calls always suffice (`P:36`).

Worked run, unlucky row. The player picks the Payroll row first: call 1 is spent on "That's my desk-mate". They now need two of the three on the pad at once to land in the two calls left. If instead they picked the row with no date of birth and did not jot that cell, call 1 or 2 is spent discovering a blank. Two trap rows in six, both costing a call, plus a three-call cap, is where "fair" starts to slip.

**Does the flip, modelled on the guess stage, work?** Not as written. See M1.

**Can a `play` episode omit the `attack` block?** Yes, with no validator change at the lines the plan names. `attack_checks` runs only when `attack_artefact_stage?` is true (`V:70`), that test reads `ATTACK_ARTEFACT_STAGES` (`V:44`, `V:151-155`), and a stage list of `brief play flip defend debrief` contains none of them. The schema requires only `id` and `stages` on the episode. `childLaunch` reads `attack` through a guard (`EM:699`), and `player_sent_auth_checks` returns early without one (`V:1161-1162`). The risk is the opposite of the one the plan guards against: adding `play` to `ATTACK_ARTEFACT_STAGES` would make the block compulsory. See m2.

**Can `outcome.messageGlobals` drive the ink?** Yes, under three conditions the plan does not state. See m3.

**Is it true of a real data-protection breach?** Mostly, with gaps in what happens after the report, and one teaching error in the sender task. See M4 and M5.

**Does dropping the only fake cost too much?** Yes, more than it saves. See M6.

## Blocker

**B1. The inbox contradicts the attacker moment, and the days do not line up.**
The play stage is framed as a what-if: Sam Whitlow deleted the file, and the player sees "the same Monday with a less honest Sam" (`P:23`). The inbox that follows contains the honest Sam writing in (`P:63`), a colleague saying Sam has confirmed deletion (`P:64`), and Payroll's notice of a bank change taken by phone on Tuesday (`P:65`). In one world Sam is honest and nobody rang Payroll; in the other he is not. The outcome text, the key message's two endings and Tomasz's sign-off all depend on the bank change being real (`P:74`), so the writer cannot produce them without deciding which world the inbox is in.
The days compound it. The flip is headed "Tuesday" and its body puts the player "on the Care Laundry desk on Monday morning" (`P:51`). The send-it-properly task then happens on Monday morning, before the mistake it is meant to answer, while the inbox after it holds a message about Tuesday's change and an outcome that is "reversed on Wednesday" (`P:74`).
Fix: one world and one calendar. The simplest that keeps Sam honest: the address-book entry "Sam Whitlow" is Hollinsbrook House's front-office mailbox, read by whoever is on the desk. Sam deletes the file and says so, truthfully. Someone else saw it first. The player is that unnamed person on Tuesday, and is on the Carrholme desk on Wednesday morning. This also gives "check the address, not the name" a concrete cause, makes "he says it's deleted" a true statement that still does not close the matter, and stops the episode turning a named customer into a criminal.

## Major

**M1. The flip cannot tell that a play stage ran.**
The plan says the flip is modelled on the guess stage and that nothing is kept in episode state (`P:90`). The guess flip depends on a state record: the runner completes the stage with `sent: { kind: 'guess' }` (`ER:1272`), `cleanSent` whitelists that kind (`EM:262-264`), and `_flipProps` branches on `sent?.kind === 'guess'` (`ER:992`). With no record, a play episode falls through to the mail path (`ER:1001-1006`), finds no sent record and draws the wrong view. A `sent: { kind: 'play' }` record written today would also be reshaped by `cleanSent` into an empty mail record (`EM:265-270`).
The view has no place for the new strings either: `renderFlipView` takes `guess`, `montage`, `missed` and friends (`FV:204`), the landed-guess lead comes from `strings.flipGuessIntro` (`FV:243-246`), and nothing reads `strings.flipPlay`.
Fix: keep `sent: { kind: 'play' }`, add the kind to `cleanSent`, add `playLanded` beside `guessLanded` (`EM:759`), add the branch to `_flipProps` after the montage test, and add a `play` prop and branch to the flip view. Say when the scene writes the global: on landing, before it reports a finished result, as the guesser does.

**M2. The shared stage is specified here for ca11 alone, and two of its validator rules break ca16.**
The sibling plans point at this file for the shared pieces (`ca16_PLAN.md:79-81`, `ca08_PLAN.md:108`). ca16 runs `brief mistake flip play defend debrief`, keeps its montage flip and leaves `landedGlobal` out (`ca16_PLAN.md:81`, `:84`). This plan's new checks are "`landedGlobal` is declared" and "`flip` has no `mode`", with no condition (`P:92`), and it lists one stage order (`P:92`, against the whitelist at `V:265-277`).
Fix: write the rules by position. When `play` comes before `flip`: `landedGlobal` is required and declared as a boolean, and `flip.mode` is absent. When `play` follows `flip`: `landedGlobal` is optional and the flip keeps its own mode. List both orders, and say that each later episode adds its own.

**M3. The notepad's rules are not written down.**
Not stated: whether the name takes one of the four cells; whether the pad can be edited between calls; whether the player may change row, and what happens to the pad; whether a trap row costs a call (`P:31-41`). Each changes the difficulty by more than the pad size does. The four-cell limit has no reason in the fiction: the taker has the whole file open, so a player will fairly ask why they cannot read from it. And as the worked runs show, the Payroll row and the blank row can each spend a call on the luck of the first pick.
Fix: name is free; the pad is editable between calls; changing row clears it; the blank date of birth is visible on the sheet itself, so that row is a reading check and costs nothing; only the Payroll row costs a call. Give the limit a reason on screen (a caller who pauses to look something up is refused). State the designed losing path.

**M4. The sender task marks the player down for a column Payroll needs.**
The file is going to Payroll, for overtime. The plan lists name, hours and rate as needed (`P:55`) and scores the sent file against Payroll's three questions, payroll number among them: "Your file would have answered two of the three" (`P:57`). Payroll cannot pay overtime against names alone; the payroll number is the one identifier that has to travel. A player who keeps it is right and is told otherwise, and one who strips it has learned a habit that would get the file bounced.
Fix: payroll number is needed. The result says so, and turns it into the point: an identifier that has to appear on every payslip and pay file is a poor security answer, which is Payroll's weakness to fix. Date of birth and postcode had no reason to be in the file.

**M5. The good ending stops at "Tomasz rang Payroll".**
The reported ending reverses the change and adds a ring-back (`P:74`). A real data protection lead would also record the breach, tell the six people whose details went out, and, since the details were used, notify the ICO within 72 hours of the firm becoming aware. Telling the people affected is what lets them watch their own pay and their own post, and it is the part a general audience is least likely to know. The plan never mentions the 72 hours or the regulator, though the present episode names the ICO (`S:516`).
Three points for the writer to hold to: the 72 hours run from when the organisation knows, and it knew when the colleague did, which is the honest case for "the same day"; not every misdirected email goes to the regulator, and that judgement is the lead's, not the sender's; a recipient's word that a file is deleted lowers the risk and does not remove the need to record it.
Fix: put all three into the key message's two endings and one of Tomasz's lines.

**M6. Removing the only fake, while keeping two messages about one incident.**
Sam's message and the colleague's message are the same event twice, both "Report" (`P:63-64`). Meanwhile the look-alike payroll mail goes (`P:70`), leaving an inbox in which every reportable item is genuine. Three costs: the sort becomes "data matter or routine" only; the set's own model strains, since every reportable item still has to be marked `isPhish` to score (`S:192`, `TR:268-269`) and the set copy has to be reworded throughout (`P:70`); and the commonest real harm from a leaked staff file, a fake that quotes true details, is never shown.
Fix: fold Sam's reply into the colleague's message, and use the freed slot to keep `e11_payroll_lookalike` (`S:244`), rewritten so it quotes a real payroll number and start date from the export. Six items still, same length, and the fake now belongs to the story.

## Minor

**m1. Overlap with ca03.** ca03's attacker answers a help desk's questions (team, manager, staff number) from public pages during a live voiced call, with three chances (`ca03_PLAN.md:34-38`). ca11's answers Payroll's questions from a file, with three calls. The hands differ (a table marked in advance against a call kept up with in real time) and ca03 already draws the line (`ca03_PLAN.md:34`). The fiction is close, and ca11's fix, ring back on the number on file (`P:74`), is ca03's lesson. Keep it, and have Tomasz's line treat it as something the player has met before. Play the two back to back before release (`P:140`).

**m2. `V:150-155` needs no edit.** Listed at `P:92` as a change site. Leaving `play` out of `ATTACK_ARTEFACT_STAGES` (`V:44`) is what lets the block be omitted. Add a warning for an `attack` block on an episode whose only attack stage is `play`.

**m3. `messageGlobals` conditions.** The listed message must be `isPhish: true` and not a choice (`TR:268-269`); the global must be a declared boolean (`TR:274-277`) and an ink `VAR`; and without `messageCaughtVerdicts` a Delete counts as caught (`triage-scoring.js:33-35`), so deleting the colleague's message would earn the "you reported it" sign-off. The set already wires `e11_wrong_sam_breach` to `kit_key_caught` with report-only (`S:164-171`), and the ink already branches on it (`ink/tomasz_wisniewski.ink:36-48`). Keep the id on the key message and no new global is needed (`P:107` asks for one).

**m4. No launch-panel copy for the stage.** Every child-opening stage has a fixed heading, text and button (`ER:103-112`). A `play` stage's copy differs per episode, so it has to be authored on the block. The step strip's default flip label is "Your message" (`step-strip.js:15`), wrong here; set `stepLabels.flip`.

**m5. Cite.** `ifTrusted` and `reportReply` are at `S:201-202`, not `S:197-198` (`P:74`).

**m6. "Getting it back took three weeks"** (`P:74`). Diverted pay is often not recovered; the employer pays again. Say that.

**m7. "One term throughout: data protection lead"** (`P:82`). The present strings and a voiced line say "the DPO" (`S:99`, `ink/tomasz_wisniewski.ink:52`). Either count the rewording and re-voice, or keep "DPO" where it is already spoken.

**m8. The Payroll notice gives the desk nothing to check.** With no name (`P:65`, `P:72`), "tell us if your team wasn't expecting one" cannot be answered, and Verify (ring Payroll) is a defensible call. Give it part marks, as the Wychbourne item does (`S:353-355`), and have Payroll say why no name is in the email.

**m9. Trailer rules.** `docs/video/recipes/ca-trailer-rules.md:33` and `:113` say ca11 has no attacker to play. Add to the trailer owner item.

**m10. Small engine notes.** A play scene closed part-way restarts with all its calls; say so. ca17 defers to this file for items 1 to 3 and "adds nothing to their shape" (`ca17_PLAN.md:81`), so the practice slot's block name and state key set here (`P:89`) bind ca17 as well; write them exactly.

## Rubric, R2 plan as written (projected, out of 3)

| | Full | Twin | Evidence |
|---|---|---|---|
| F1 hook | 3 | 2 | Goal and a stranger's file inside a minute (`P:29`) |
| F2 challenge | 2 | 2 | One deduction with real feedback; rules loose (M3) |
| F3 agency | 2 | 1 | Twin: only the key message changes anything (`P:74`) |
| F4 characters | 1 | 1 | Tomasz only (`P:79-80`) |
| F5 pace | 2 | 2 | 13.5 and 10 minutes (`P:125-133`) |
| F6 replay | 2 | 1 | Notepad invites a second go; the twin has no such pull |
| O1 goal and method | 3 | 2 | The player does it (`P:31-34`) |
| O2 reasoning | 2 | 2 | Why these details, yes; who the taker is and why now is muddled (B1) |
| O3 transfer | 3 | 3 | Three named habits (`P:11-15`) |
| O4 tone | 3 | 3 | The weak control is named, not the colleague (`P:74`) |
| A1 accuracy | 1 | 1 | B1, M4, M5 |
| A2 safe takeaway | 1 | 1 | Teaches stripping a needed identifier (M4) |
| P1 practice | 2 | 2 | Own file tested; outcome is text and a spoken line |
| Total | 27 | 23 | Bar is 26, with accuracy at 3 on checkable items |

With the fixes above the full episode projects to 30 and the twin to 26.
