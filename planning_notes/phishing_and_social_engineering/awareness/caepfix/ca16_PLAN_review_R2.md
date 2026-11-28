# ca16 Insider risk: plan review R2

Reviewed: `ca16_PLAN.md` (R1) on branch `video/ca-trailers-15-01`, 27 Nov 2026. Plan only; nothing built, nothing played. Every engine and scenario pointer below was opened for this review.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `RUN` = `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js`; `VAL` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca16_insider_risk/scenario.json.erb`; `SD` = `scenarios/ca16_insider_risk_defend/scenario.json.erb`; `INK` = `scenarios/ca16_insider_risk/ink/anjali_rao.ink`; `TS` = `docs/video/scripts/ca16_trailer_script_r2.md`.

Counts: **0 Blocker, 7 Major, 8 minor.**

## Verdict

The idea is right for this episode: sit behind the "Opportunities" handle and find out what the sender was waiting for. It uses the episode's own offer, it explains the flip line the player has just read, and it leaves the trailer's footage alone. The scene as specified has four faults that would show in a playtest: the one real choice in it changes nothing, its outcome contradicts the lesson it is there to teach, its ending is not how a report works, and its live clock sits too close to two sibling episodes. The engine section names about half of the work. All seven Majors can be fixed inside the plan.

## Major

**M1. The follow-up choice is decoration, and nearly half the scene is waiting.** Step 4 says chasing "Who is this?" "gets an answer whatever the follow-up". So the three follow-ups lead to one line, which is the rubric's F3 anchor for 0 ("every choice leads to the same line"). The only decision that matters is which of three visible repliers to pick, and two of those are dead ends. Before that the player presses one button and watches for "about forty seconds" while five of eight rows stay empty. In a 90 second scene that is 40 seconds with nothing to do.
Fix: replies land in a few seconds. Give the player two messages, so a first guess can be wrong and the second informed. Make each of the three asks show a different "what this would have bought you" line, each tied to one of the episode's own cases.

**M2. The scene's outcome contradicts the lesson.** Section 1 says "any reply tells them I might say yes". The scene then makes "Not interested." a dead end that "gets blocked sooner", with no cause given for the block. A player learns that a firm "no" is a safe answer and only curiosity is risky. The episode's own feedback line says otherwise: "Replying, even just to find out how it works, invites more pressure and marks you as someone who might say yes" (`S:253`), and the inbox note says "Don't reply, negotiate or play along" (`S:251`).
Fix: both replies are openings. "Who is this?" is the better one; "Not interested." still tells the sender the number is read and answered, and stays on the list. Only silence gives the sender nothing.

**M3. "Blocked in 30 seconds" is not what a report does.** The offer arrives on an outside messaging app, to the handle "Opportunities" (`S:569`, and `S:233-239` is an `sms` item from an unknown contact). A security team cannot block a handle on staff members' personal messaging accounts, and nothing happens in 30 seconds. The episode says what a report does: "the one who reported it warned everyone" (`S:668`), "your report warned them" (`S:254`). A countdown to a block teaches a mechanism that does not exist and would cost A1.
Fix: the report produces a warning to all staff, shown with in-story times (sent 19:42, screenshot to security 19:50, warning out 20:05). After the warning nobody answers.

**M4. A real-time message stream with a countdown overlaps the sibling plans.** The helpdesk plan (`ca03_PLAN.md:41-53`) has the player choose when and how many sign-in prompts to fire and plays them on the authenticator's timeline; this plan proposes to copy that minigame's scheduler (`authenticator/authenticator-minigame.js:44-50`) to trickle messages onto a phone-like panel under a clock. The after-the-click plan (`ca08_PLAN.md:33-53`) is a race against an in-story hour. Three episodes with "things arrive and a clock runs" is not "diverse mechanics across episodes".
Fix: no clock. A budget of two messages before the warning lands, and the skill tested is reading replies. That is neither prompt timing (ca03) nor spending minutes (ca08), nor ca11's cell marking or ca17's chain building.

**M5. The engine list is incomplete and one pointer is wrong.**
- `VAL:739` is `has_stage = stages.include?('mistake')` inside `mistake_checks`. It is not where a stage id is accepted. The real points: the id list `STAGES` (`VAL:24`); the allowed orders, which are a whitelist (`MISTAKE_ORDER` at `VAL:39`, built in `stage_orders` at `VAL:266-277`, error text at `VAL:249`), so `brief, mistake, flip, play, defend, debrief` fails validation until that exact order is added; `stepLabels` keys (`VAL:573`); `FACILITATOR_KEYS` (`VAL:580`); and a new block check to match `mistake_checks` (`VAL:737-757`: stage without block, block without stage, block in a defend-only twin).
- The runner is not mentioned. `childLaunch` only returns a spec; the runner dispatches on `spec.kind` in one chain (`RUN:1225-1323`), and each branch decides when the stage counts as finished (`RUN:1276-1288` for the choice stage). A new kind needs a branch there or the stage opens nothing.
- State: a finished scene needs a record so a reopen does not replay it, and that key joins `RESERVED_STATE_KEYS` (`EM:74`). The state cleaner and `advance` (`EM:588-654`) keep only keys they know.
- The stage id is not agreed. This plan and the misdirected-data plan say `play` (`ca11_PLAN.md:65`); the after-the-click plan says `scene` and states that the ca11, ca16 and ca17 plans ask for the same (`ca08_PLAN.md:107-108`). One id has to be chosen before any of the three is built. (Settled during this round: `play` for all four, with the block shape `{ scene, params, landedGlobal? }`.)
- Confirmed as written: `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`); unknown ids dropped silently (`EM:233`); attack stages dropped from a defend-only episode (`EM:234`); `childLaunch` (`EM:692-760`); step labels (`step-strip.js:14-17`, fallback to the raw id at `:57`); scene registration (`minigames/index.js:197-283`, with imports above at `:121-137`); the access-log minigame reads its data from a sprite and has one anomaly row (`log-filter/log-filter-minigame.js:10-27,188`). There is precedent for an attack stage after the flip: `mfa` may follow `flip` (`VAL:32`, `EM:32-33`).

**M6. "Authorised exercise" is removed in three places and left in five.** The plan rewords `S:5`, `S:444` and `S:629`, and gives the twin "the brief fix only". The phrase is also at `SD:5`, `SD:423`, `SD:438` and in `scenarios/ca16_insider_risk/mission.json:3`, which is the description a learner reads before starting. The owner's brief says never to frame the course as an authorised test, so the twin and the mission description need the same edit.

**M7. The trailer section is written for a case that no longer applies, and misses the change that does.** All outstanding takes (`t04c`, `t04d`, `t05c`, `t05d`, `t09_cases`) are recorded from the present episode before any build, so the "film them before, or accept the mix" advice is settled and no footage changes. What changes is the game a viewer then plays, and the plan does not name the main difference: the trailer cuts from "A week later" straight to the "Raise a concern" panel with "Now you report that offer" (`TS:44-45`), and after the build a new scene sits between those two. Two rows of the table are also wrong. "Facts, not a verdict" (`TS:46`) is a trailer chapter card, not game footage; `S:649` is only the source of the phrase. The debrief is never on screen (`TS:243`), so moving a debrief card is not a trailer-visible change at all. One pointer is off by a line: Niamh's ask is the bark at `S:1013`; `S:1014` is its `targetKnot`.
Fix: restate the section as "every trailer beat, and whether the built game still shows it", and list the real differences: one more step in the strip, one scene between the flip and the form, and the reworded brief and scope note (neither on screen in the cut).

## Minor

**m1. The added welcome sentence is untrue to the episode.** "By accident, as a favour, and once on purpose": nobody in ca16 acts on purpose. The third case is an offer from outside, which is why the trailer's chip reads "on purpose starts here" (`TS:251`). The sentence would also sit straight after "Mostly by accident, sometimes on purpose" (`INK:57`), counting three where the line before counted two. Use "an accident, a careless favour, and an offer from outside".

**m2. "A line after the attacker scene" has no way to be spoken.** The scene runs inside the kiosk overlay; Anjali's lines play from her hub in the room (`INK:36-62`). Put that sentence on the scene's last card and take it out of the voiced count.

**m3. The player's own choice is not used, and it is nearly free.** The choice stage has just asked whether the player would "Reply to find out who's really behind it" (`S:496`). The scene has a recipient who writes "Who is this?". Telling the player which of the eight they were is the strongest link available between the two halves. One catch: `mistakeChoices` is cleared at the flip (`EM:624`, `EM:654`); the recap of unsafe picks kept for the debrief (`RUN:1284`, state key `sandbox`) survives and holds what is needed.

**m4. Length is not accounted for.** `durationTargetMin` (`S:443`) and `estimated_duration_minutes` (`mission.json:13`) both say 15, and the plan says "about 16 minutes" without changing either.

**m5. Six silent rows are dead interface.** Five silent recipients plus a silent reporter means six of eight rows never do anything a player can read. Show "Read" on some of them, which also makes the point that silence tells the sender nothing.

**m6. The rubric projection is generous.** With the follow-up changing nothing, F3 for the new scene is nearer 1; with the 30 second block, A1 would be 1 after a practitioner read. See the scores below.

**m7. Path slips.** The choice counter is in `episode-runner/consequence-sandbox.js:28,109`; the plan drops the directory. The authenticator's injectable scheduler is at `:44-50`, not `:35-84`.

**m8. Cost against value.** A new stage and a new minigame for a 90 second scene is expensive on its own. It is reasonable only because the stage is shared with at least two other episodes. The plan should say that the stage is built once, first, and that ca16's own cost is the minigame.

## Trailer impact

No approved beat is lost and no take is affected, since all takes come from the present episode. After the build the game differs from the trailer in order (a scene between the flip and the form) and in the step strip (one more step). Neither contradicts anything the narrator says: "Now you report that offer" and "Then the same requests come back" both stay true. The choice counter "Choice n of 5" and the order of the five choices are untouched.

## Rubric (the plan as written, projected from text; no play evidence)

| | R1 claim | This review | Why |
|---|---|---|---|
| F1 hook | 2 | 2 | Opens on a brief, then choices; first action is quick |
| F2 challenge | 2 | 2 | Choices are easy; the form needs thought |
| F3 agency | 2 | 1 | The new scene's follow-up changes nothing (M1) |
| F4 characters | 2 | 2 | Niamh in person; the rest are text |
| F5 pace | 2 | 2 | About 16 minutes, 40 seconds of it waiting |
| F6 replay | 2 | 2 | Not evidenced |
| O1 goal and method | 3 | 3 | Sends the offer, chases a reply |
| O2 reasoning | 3 | 2 | "Any reply" is undercut by the safe-looking "no" (M2) |
| O3 transfer | 3 | 3 | Don't reply, screenshot, report |
| O4 tone | 3 | 3 | Blameless if the copy holds |
| A1 accuracy | 2 | 1 | The 30 second block (M3) |
| A2 safe takeaway | 3 | 3 | Pattern level |
| P1 practice | 3 | 3 | Niamh's ask is unprompted; both outcomes exist |
| Total | 32 | 29 | Above the 26 bar, but A1 below the "3 where checkable" bar |

## Against the owner's brief

1. Teaches something: yes, and the one-sentence lesson is clear.
2. Attacker side in action, short and fun, distinct: the right scene, with a weak decision and a borrowed clock (M1, M4).
3. Prevention in effect: yes. The form reports the offer, the inbox brings it back scored, and Niamh's ask is unprompted.
General audience framing: the scene's own framing is fine; the leftover "authorised exercise" lines are not (M6).
