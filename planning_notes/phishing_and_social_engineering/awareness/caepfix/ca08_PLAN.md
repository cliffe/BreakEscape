# ca08 "After the click": episode plan (R5, folded 27 Nov)

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed. Practitioner read done (27 Nov); changes since FINAL are listed in section 13.

Scope: `scenarios/ca08_after_the_click/` (full, hand-authored) and `scenarios/ca08_after_the_click_defend/` (generated twin). Audience: general staff, no technical background. Target length: 12 to 13 minutes full, 6 to 8 minutes twin.

Short names: `M/` = `public/break_escape/js/minigames/`; `EM` = `M/episode-runner/episode-model.js`; `ER` = `M/episode-runner/episode-runner-minigame.js`; `FV` = `M/episode-runner/flip-view.js`; `AV` = `scripts/validate_social/awareness.rb`; `SC` = `scenarios/ca08_after_the_click/scenario.json.erb`.

## 1. The lesson

Once someone else is signed in to your account, they do the quiet things first and the loud thing last. What ends it is you telling someone, and the first odd thing is the moment to do it.

What the learner should be able to say afterwards:

1. A stranger in a mailbox reads, hides their tracks, then spends the account: messages in your name, password resets on other systems, files on the shared drive.
2. A password reset alone is not enough. A quiet password change does not undo it. A mailbox rule and an extra sign-in method stay behind, the people who got messages "from you" are never warned, and nobody goes looking for who else was caught.
3. So: report the first odd thing, even if it was your own click and even if you are not sure. Change the password on the real site. Leave the device and the email as they are; IT will want both.

The habit line keeps its wording (`SC:118-121`). The Monday card (`SC:501`) changes "and leave the device as it is" to "and leave the device and the email as they are".

## 2. What the episode is today, and what goes

Today the attacker half is the course's most common pattern: research pages, then one email filled in from templates (`stages` at `SC:425-432`). The topic is what happens after the click, and the player never sees it happen.

Removed from the full episode:

- the `osint` and `write` stages, `attack.siteIds/accountIds`, `mailClient`, `osint`, `phishTargets` and the `se_intel_quayholt_*` and `phish_takeover_victim_*` globals;
- the task `send_takeover_phish` and its objective `red_team_aim`;
- every "authorised exercise" and "red team" phrase, in the full episode, the twin and the planning fragments the twin is generated from: `scenarios/ca08_after_the_click/mission.json:3` (the listing description, which also describes the old attacker half and is rewritten whole), `scenario_brief` (`SC:5`), the conclusion body (`SC:56`), `scopeNote` (`SC:424`), `strings.brief` (`SC:491`), the in-world email from "Red team lead" (`SC:724-730`), the kiosk text (`SC:1236`, `SC:1240`); twin `:5`, `:369`, `:386`; `awareness/e8/attack.json:204-210`; `awareness/e8/defend.json:292`, `:306`, `:335-336`. `scopeNote` is drawn on the brief screen (`ER:848`, `ER:869`) and the validator does not require it, so it becomes one plain line: "Quayholt Insurance is a fictional company. Nothing you do here leaves the game."

The framing everywhere is "see what the person on the other end does". The learner plays the stranger to understand the threat, then plays the colleague to understand the defence. Nothing is called a test, an exercise or an audit.

Kept unchanged: the room, the cast, the six-message triage set `e8_used_account` (the scored part, shared with the twin), the two `flipAftermath` items, the debrief, the post-defend step-away with Darren's locked screen, and every global the twin and the reporting read. The mapping that sets `kit_attack_done` when the defend stage starts (`SC:1011-1017`) still fires under the new stage list and stays as it is.

## 3. The story, so the halves agree

The same fake sign-in page caught two Quayholt claims handlers at 14:52: Hana Novak and Ayaan Warsame. The attacker moment is Hana's account. The flip and the triage are Ayaan's, exactly as they are today (his sign-in prompt at 15:02, the settlement email at 15:08, the locked-files page at 15:40; `SC:219-400`, `SC:456-483`).

This keeps the triage set and the twin untouched. Nothing the player chooses in Hana's hour can contradict what they are then shown in Ayaan's inbox, because the service desk can only sign out accounts it has been told about, and Ayaan told nobody. The flip says so in one line. The triage is then a new situation: a different account, a stranger who did different things, and no hints.

Hana already appears in two other episodes: she is the person the learner sends a page to in ca05, and a genuine locked-out caller in ca16. Neither fixes a date or an outcome that this episode touches, and ca08 does not refer to them. Reuben Ofori, the other built claims handler, cannot be used, because he writes to Ayaan in the triage (`SC:330-350`).

## 4. The attacker moment: "The first hour"

**Mechanic: one move at a time, against a person who reacts, inside a timed hour.** A new small scene, `takeover-clock`. The player sits in the stranger's chair, signed in as Hana. The top half of the screen is Hana's afternoon: her headshot, where she is, two attention pips and a line from her when something changes. The bottom half is a clock (14:52 to 15:52) and a plain list of things to do, each with its cost in minutes.

The player picks one action. It is taken for good, the clock moves on by its minutes, and Hana's half reacts before the next choice. There are no slots, nothing is dragged or arranged in advance, and there is no Run button. The timeline is a log that fills in behind the player. The hour is game time: it only moves when an action is taken, so nothing depends on reactions.

Hana is in a claims meeting until 15:20 with her phone face down, then back at her desk.

The seven actions cost 70 minutes, and the hour has 60:

| Action | Minutes | What Hana can notice | What it gets |
|---|---|---|---|
| Read her recent mail | 5 | nothing | Shows two more actions: the settlement thread and the shared-drive link |
| Add a mailbox rule: replies and security notices skip the inbox | 5 | nothing | Hides the three email signs below when they land after it; outlives a password change |
| Reply in the settlement thread with new bank details for the excess due on the claim | 10 | email: the client's reply ("Thanks Hana. I'll pay the excess first thing tomorrow.") | A payment heading to the wrong account |
| Use "forgot password" on another work system | 10 | email: a reset confirmation | A second system |
| Add your own phone as a sign-in method | 10 | email: a security notice | A way back in; outlives a password change |
| Copy the claims folder from the shared drive | 20 | nothing she can see (the service desk's records show it later) | Client records |
| Send the sign-in email to her contacts, from her | 10 | a colleague comes over and asks her about it | More accounts |

**The rules of the hour.** These seven are the whole model of the hour. The same on every run, nothing random.

1. The clock starts at 14:52 and ends at 15:52. An action is offered only if it has not been taken, its unlock (if it has one) is done, and it would finish by 15:52. Reading her mail unlocks the reply and the copy. The player cannot wait.
2. A sign lands the minute its action finishes.
3. The mailbox rule hides an email sign only if the rule was finished before that sign landed. Mail already in the inbox stays there. It never hides the colleague.
4. Until 15:20 Hana sees nothing. At 15:20 she sees everything unhidden that has landed. After 15:20 she sees each unhidden sign the minute it lands. A colleague who comes over while she is in the meeting catches her at 15:20.
5. Each email sign she sees fills one pip. A colleague fills both. With one pip she lets it go, in her own words: "Probably the sign-on move. Claim first."
6. When the second pip fills she rings the service desk that minute. Five minutes later every session is signed out, and that minute shows on the clock. An action that finishes at or before it counts. One still running is cut off: it stays in the log, marked "cut off", and gets nothing. Once she has rung, an action is offered only if it would finish by the sign-out minute.
7. The run ends at sign-out, or as soon as no action can be offered. The hour "ran its length" when there was no sign-out before 15:52: either she never rang, or she rang at 15:52 on the last move. Otherwise it was cut short.

Every action ends on a five-minute mark from 14:52, so 15:20 always falls inside an action. The clock stops there for a moment to show her coming back to her desk. It also means nothing ever lands at 15:20, so the rules need no tie-break.

The pips are always visible, so a player can read the state and work the rules out. They are never explained up front. The wording says "Hana", not "people".

**What the player finds.** Checked over every order of actions: 442 runs of completed actions that cannot be extended, and 545 sequences of picks once a last pick that gets cut off is counted.

- Spend straight away and the signs pile up during the meeting. Read, reply and reset are done by 15:17; at 15:20 she sees two, rings, and it is over at 15:25, with whatever the player started at 15:17 cut off unless it was a five-minute action.
- The rule has to be in before the second email sign. One sign is free, because her first pip costs nothing, and the five minutes feel wasted until they pay. This is the first discovery.
- The contact send cannot be hidden. Finished before 15:20 it ends the hour at 15:25; later, five minutes after it lands. In no full run is it anywhere but last. This is the second discovery: quiet first, loud last.
- A full hour holds six of the seven actions, never seven. With the copy (20 minutes) in, one ten-minute action has to go; without it there are ten minutes spare and nothing that fits. Which one to drop matters, because the prevention half treats them differently: the added phone is what beats a password change, the copy is the one thing nobody can take back, and the contact send is what reaches other people.
- 230 of the 442 runs go the length of the hour: in 132 she never rings, and in 98 the contact send is the last move, lands at 15:52, and she rings as the hour ends. The other 212 are cut short.

Every run reaches an end screen and shows the stranger's count: minutes in the account, messages sent in her name, systems reached, records copied, ways back in, and the time Hana rang the desk if she did. One line under it, on every end screen, says that real cases often run over days of quiet reading, not one hour. "Go again" restarts the hour; "Take Hana's seat" moves on with the run on screen. Both buttons are on every end screen, whether the hour ran its length or was cut short at 15:25, so no player has to land anything to move on. The run on screen is the kept run: 5a, the flip wording and Anjali's line all use it.

Hana's lines are on-screen text, not voiced. The first is always the same and always there: "14:52. The sign-in page asked me twice. Odd. Late for the meeting."

**Why it is fun.** Each move is a small bet against a person the player can see. There are two things to find, and the second is only found by losing an hour to it. There is more to do than time allows, and what to drop is a real choice with a visible result in 5a. About three minutes a run.

**What it shows about the attacker.** Read first, hide second, spend third, burn the account last. The hiding comes early because it buys the hour. The mass send comes last because it is the one thing a rule cannot hide. Speed matters because the person speaking up is the only thing that ends it.

**How it differs from the neighbours.** In ca17 the player explores an outsider's view of a shared desktop, then sets a week of five calls on a strip in any order and presses Run, which plays two fixed visits. The choices are made up front and the result is watched. ca08 has no strip and no Run: the player takes one move at a time, each lands at once, order is the puzzle, and a person reacts in between. Its defender half is three buttons over the player's own log, one replay on screen at a time; ca17's is five tiles and a Run over two fixed visits. ca16's reply board and ca03's call and prompt beat are untimed. ca08 is the only one with a clock that runs out, and the only one where the other person's attention is a visible meter.

Detail stays at pattern level: action names and outcomes only, no product screens, no steps.

## 5. The prevention moment

**5a. Hana's choice (same scene, 1 to 1.5 minutes).** The seat flips: "Now you are Hana." The screen keeps the log the player has just made and scrolls it to one moment, the anchor:

- the minute her first pip filled; or
- if no pip ever filled, 15:20: "Back from the meeting. Nothing odd in your inbox. But that page asked twice."

First, without a button, the log plays forward from the anchor as Hana actually handled it in the player's hour. That is the replay rule 4 or rule 3 gives for what she did: she let it go if she did not ring at the anchor, and rang if both pips filled at once. Its desk stamps or "still there" and "nobody told" marks land as in any replay. A heading above it reads "What Hana did". Under it, one line: "Your turn. It's the same minute. What would you do?" Then three buttons:

- Tell IT now.
- Change my password and say nothing.
- Let it go and get on with the claim.

The button that matches what Hana did carries the small label "what Hana did" and replays the same log. The opening replay is not a pick. "The first button pressed" (recorded for Anjali's line) means the first button the learner presses after it.

**What the player sees.** Pressing one plays the player's own log forward from the anchor, in a few seconds. It is the same list of time-stamped lines as the hour, and one replay is on screen at a time. Lines that no longer happen are struck through. A line that is stopped part-way is marked "cut off". New lines appear where something new happens ("15:35 Back in, through the phone you added"). When the desk is involved, its stamps land on the lines above one at a time: "rule removed", "phone removed", "client rung: nothing paid", "contacts warned", "clients told". Things nobody dealt with get a plain "still there" or "nobody told". One sentence under the log sums it up, and the stranger's count at the foot changes with it. The buttons keep their names; a Continue button appears once the learner has pressed any one of them. There is no table, no side-by-side view and nothing to set up or run: three buttons, each of which plays at once.

**The rules of the replay.** All three replays are worked out by the model from the kept run.

1. The kept run is the list of the player's picks with their start minutes, including a last pick that was cut off.
2. In every replay the stranger makes the same picks at the same minutes until something stops them.
3. **Tell IT now.** Hana rings at the anchor. Sign-out is five minutes later, and rule 6 of the hour applies: finished by then stands, still running is cut off, nothing later happens.
4. **Let it go.** Hana does nothing about what she has seen up to the anchor. Every pick in the kept run plays at its own minute, so a pick that a call at the anchor cut off in the player's hour now finishes. The next sign she sees after the anchor, she rings, and rule 6 applies, which can cut a pick off again. If she never rings, the last line is "Still signed in at 15:52".
5. **Password only.** The change takes her five minutes on the real site. At anchor plus five the stranger's session drops and an action still running is cut off. The replay shows the drop with this log line: "15:xx Session dropped: Quayholt signs other sessions out when a password changes." The sentence under the log for the Password only replay reads: "Many systems don't. A session taken through a fake page can carry on after the password has changed, so telling IT is the only fix you can count on." This is wording only: the model, the tally and the guarantees below are unchanged, and the drop at anchor plus five stays in every replay.
   - If a sign reaches her during those five minutes, she rings there and then. The password change still lands at anchor plus five, so that is the minute the stranger is out; the desk's sign-out five minutes after her call finds nobody there, and the stranger does not come back.
   - Otherwise, if the phone had been added by anchor plus five, the stranger is back in ten minutes after the drop, through "forgot password". The picks that had not finished, starting again with the one that was cut off, run in their original order, back to back. The replay stops at the first that would not finish by 15:52. If the stranger would get back in after 15:52, the log shows that one line and nothing more. The next sign Hana sees, she rings, and rule 6 applies: a pick still running at sign-out is cut off, and a later pick is started only if it would finish by sign-out.
   - Otherwise the stranger does not come back.
6. **The desk.** In any replay where Hana rings, at the anchor or later, the desk signs every session out and then deals with whatever was finished by sign-out: removes the rule and the added phone; resets the other system; rings the client about the bank details that same afternoon ("nothing had been paid"); tells the contacts not to sign in; tells the clients whose records were copied; and "pulls the email from every inbox and starts looking for who else used the page". Where she never rings, all of it is left: the rule goes on hiding replies, sent messages stand, the client pays in the morning ("the bank was asked to recall it, which does not always work"), the other system stays reached, and nobody looks for anyone else.
7. **The tally.** Each replay is scored on: minutes signed in up to 15:52; each of the seven actions, done or not; each of six things left behind (rule, phone, payment going out, other system, contacts unwarned, clients untold) and whether anyone is looking for who else was caught; the minute the stranger was first signed out, by the desk or by the password change, or never; and the minute the desk knew. Fewer minutes, fewer actions, fewer things left, an earlier sign-out and an earlier call are each better.
8. **An anchor at 15:52.** In 52 of the 442 runs the first thing Hana notices is the colleague at 15:52, so the anchor is the last minute of the hour and the replays run past it: telling signs the stranger out at 15:57; the password change drops the session at 15:57 and, if the phone was added, shows the one line of the stranger getting back in at 16:07; letting it go ends on "Still signed in at 15:52". Nothing the stranger did changes in any of the three. What differs is the stamps, the sign-out and who knows.

With these rules "Let it go" is exactly the player's hour whenever Hana did not ring at the anchor, and "Tell IT now" is exactly the player's hour when she did (both pips at once). That is what the label rests on.

Under the log one fixed line always shows: "And if she had rung at 14:52, when the page asked twice: the stranger gets five minutes." The first button pressed after the opening replay is recorded for Anjali's line.

**What the model guarantees**, by test over all 545 pick sequences:

- On every item of the tally, telling IT is never worse than password only and never worse than letting it go.
- No two of the three replays have the same tally. The first sign-out minute is what separates the quiet fix from letting it go in the 52 runs with an anchor at 15:52, where every other item matches. In 191 of the 442 runs all three show the same actions done, and what differs is what is left behind, who is still signed in and when the desk knew. Those are the runs where the difference between telling and a quiet fix is clearest.
- The labelled replay is identical to the kept run.
- Wherever Hana changes her password and never rings, at least one named thing is left behind as well as the missing search. The stranger gets back in through the phone in 240 of the 442 runs and does more afterwards in 59.

No order is claimed between the other two, and the screen does not imply one. In 101 of the 442 runs letting it go ends in a later call and a clean-up, while the quiet fix stopped the stranger sooner and told nobody; the two logs show exactly that. With no pip at all (70 runs), telling at 15:20 cuts a six-action hour to three or four.

**How the scene ends.** Continue closes the scene with a finished result. It appears once the learner has pressed at least one of the three buttons, on every run: an hour that ran its length and an hour cut short both finish the stage. Closing with the X at any point before Continue is pressed, during the hour, on the stranger's count, on the three buttons (including while the opening replay is showing) or after a replay has played, is a part-way close. Nothing is written, the `play` stage stays open, and opening it again starts a fresh hour.

**5b. Say it to Anjali (in the room, 1.5 minutes).** A world beat after the scene. The kiosk says "Now say it out loud: Anjali Rao is over there." The player walks to her. She sets it up as a rehearsal: "I'm the service desk. You're Hana, it's the minute you noticed. Ring me." Three choices, each with a pull the other way:

- how to open: the facts ("I signed in on a page from an email at about ten to three, and it asked me twice") or the embarrassed version ("I think I've done something stupid, my email's being weird");
- whether she typed her password: "Yes" or "I don't think so";
- what she has done since: "Nothing, it's as it was" or "I shut the laptop down to be safe".

With the facts Anjali acts at once ("Signing you out everywhere. There's a rule in your mailbox hiding replies. Gone."). With the embarrassed opening she has to ask what happened and says what the questions cost in minutes. The hedge about the password gets "Then I'll treat it as yes; that's the safe way round." The shut laptop gets a plain reason for leaving it on ("Leave it on and leave the email where it is. We use both to find everyone else that page caught.", the same clip as before). Deleting the email is the common version of that habit, so the line covers it without a new choice. If the first pick in 5a was not "Tell IT now" she has one extra line about it. Nobody is told off on any branch. Her last line sends the player back to the kiosk.

**5c. The flip and the scored triage.** The flip is one screen with two leads, chosen by whether the player's hour ran its length (rule 7 of the hour):

- ran its length: "You had the whole hour in Hana's account. The same page had caught Ayaan Warsame too, and he told no one. Go back to three o'clock: this is his account." The two existing aftermath items follow.
- cut short: "Hana rang the desk, and your hour ended early. The desk can only sign out the accounts it knows about. The same page had caught Ayaan Warsame too, and he told no one: it looked like the notice IT had said was coming. Go back to three o'clock. His inbox is next, and you are covering for him." No aftermath list.

The aftermath list is drawn only when the hour ran its length. That is the shared rule for a flip after a `play` stage, and ca08 follows it. A cut-short hour loses nothing it needs: the lead names Ayaan and gives his reason, and both aftermath items (the email in his Sent folder at 15:08, the sign-in prompt he did not start) are rows in the triage that follows. Both leads are true in every run of their kind, including the 98 where Hana rings at 15:52 as the hour ends.

Then the existing triage `e8_used_account`: Ayaan's inbox, six messages, no hints, the player covering for him. Its stranger did some things Hana's did not (the locked-files page), and the debrief says so in one line. The debrief's one-line differences also gain: "A password change on its own may not sign the stranger out." (On-screen text.)

The post-defend step-away with Darren's locked screen stays, and its kiosk copy says it is optional.

## 6. Stage order and timing

`brief` (1 min) → `play` (4 to 5: one or two runs, then 5a) → world beat: say it to Anjali (1.5) → `flip` (0.5) → `defend` (4) → optional step-away → `debrief` (1). About 12 to 13 minutes. `durationTargetMin` (`SC:423`) goes from 15 to 12.

The order `brief play flip defend debrief` goes on the validator's list of allowed orders. ca11 and ca17 use the same order, so whichever episode lands first adds it. `play` comes before `flip`, so the `play` block carries a `landedGlobal`.

Twin: `brief`, `defend`, `debrief`, with wording changes only. Giving the twin the 5a choice is an owner option in section 12.

## 7. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`SC:932-933`). No new room.
- Anjali Rao (`anjali_rao`, host, voice Kore): briefs, takes the rehearsal, closes.
- Darren Price and Niamh Doherty (office-kit ambient): unchanged, including Darren's set piece.
- Hana Novak: on-screen only, a headshot and text, never voiced. She is in the awareness cast as a Quayholt claims handler (`planning_notes/phishing_and_social_engineering/awareness/BRAND_SET.md:210`) and has a `people` entry in ca05, but no art of any kind exists for her. She needs a `people` entry here and a headshot (owner item 4).
- Ayaan Warsame: as today, the name on the flip and the triage.
- Objects `training_kiosk`, `kit_cooler`, `kit_ca08_screen`, `kit_ca08_journals` unchanged.

## 8. Changes, with file pointers

Engine, shared across the reworked episodes (built once, from one branch, by whichever episode goes first):

- **`play` stage.** Add `play` to `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`), so a twin never runs it (`EM:234`). The episode carries a `play` block `{ scene, params, landedGlobal? }`; `childLaunch` (`EM:698`) returns `{ kind: 'play', sceneType, params }`. The launch panel copy is a shared `STAGE_COPY.play` default (`ER:103-112`), overridden per episode by `strings.stages.play` (`ER:884-885`); it is not read from the block. The default has to exist, because a stage with no `STAGE_COPY` entry falls through to the finished view (`ER:501`). A default label goes in `STAGE_LABELS` (`step-strip.js:14-17`). The `_launch` case (`ER:1222` onward) completes the stage only on a normal close with `result.finished === true`, as the guesser does (`ER:1271`), and records `sent: { kind: 'play' }` in state, as the shared stage does in every order; that needs a `play` case in `cleanSent` (`EM:243-266`). A finished result means the scene is over, whether or not the attempt landed: landing is carried by the global alone. The shared branch passes `unsafeBeats` to every scene as an optional param; ca08 has no `mistake` stage, so `takeover-clock` accepts it and does not use it.
- **Flip for a play stage.** The scene writes its `landedGlobal`; the flip shows `strings.flipHeading`, then `strings.flipPlay.landed` or `.missed`, and the aftermath list only when the episode carries a `flipAftermath` block and the play landed. That is the guess branch's behaviour today (`ER:993-994`, `EM:845-846`, `FV:331`), so the shared play branch can copy it. ca08 asks for nothing more.
- **Validator and schema.** `play` in `STAGES` (`AV:24`) and, by hand, in `FACILITATOR_KEYS` (`AV:580`); the shared order added beside `MISTAKE_ORDER` and `GUESS_ORDER` (`AV:39-42`, `AV:276`) if it is not there already. `play` stays out of `ATTACK_ARTEFACT_STAGES` (`AV:44`), which is what exempts the episode from the `attack` block lint (`AV:71`, `AV:151-156`). Checks: `play.scene` is registered; `landedGlobal` is declared as a boolean when `play` precedes `flip`; a twin has no `play` block. In `scripts/scenario-schema.json`: `play` added to the `stages` enum; the `play` block and `strings.flipPlay` added under the awareness episode; and `play` added to `strings.facilitator`, which lists stage ids and rejects unknown keys (`:3369-3378`).

Engine, ca08 only:

- **New scene** `M/takeover-clock/`: `takeover-clock-model.js` (pure rules: section 4's seven rules of the hour, and 5a's anchor, eight rules of the replay and tally) and `takeover-clock-minigame.js` on `M/framework/social-overlay.js`. Register in `M/index.js`. Pixel-art UI rules apply. All text comes from the scenario's `play.params`. When the player presses Continue (5a, "How the scene ends") the scene writes two globals itself, the way the guesser writes its landed global (`M/password-guesser/password-guesser-minigame.js:226-233`), and then reports `finished: true`: `kit_ca08_hour_landed` (true when the kept run ran its length by rule 7, false when it was cut short; written either way, so a second sitting cannot inherit the first one's value) and `kit_ca08_response` (the first button pressed in 5a). Nothing else is stored: the run lives in the scene and is gone when it closes, and a scene closed part-way writes nothing and keeps nothing. Episode state gains only the fixed `sent` record.
- **Tests.** Model tests over all 545 pick sequences: each reaches an end; the seven rules of the hour; the figures listed under "What the player finds", including 442, 545 and the 230/212 split; the anchor; the opening "What Hana did" replay (equal to the labelled replay, never counted as a pick, and the first button pressed after it is what is recorded); the eight rules of the replay; the four guarantees in 5a, each tally item compared one by one. Runner tests for the `play` stage: a run that ran its length completes the stage with the global true; a cut-short run completes it with the global false and the flip then shows the missed lead; an X at each of the four part-way points (the hour, the count, the three buttons including the opening replay, after a replay) leaves the stage open with no global written. Flip-view tests for the landed lead with the aftermath and the missed lead without it. The harness copy lists. A small test scenario, and a live browser proof in one sitting, with a reload at each step: (1) open the scene, press X during the hour, and see the launch panel again with a fresh hour behind it; (2) play the opener, get signed out at 15:25, take Hana's seat, press one response, Continue, and see the stage complete and the flip's missed lead with no aftermath list; (3) in a second game, play a run that goes the length, and see the landed lead with the aftermath; then the world beat and the triage.

World beats need no engine work: one beat per stage is supported (`EM:84-123`), a beat that resumes needs a `doneGlobal` (`EM:109`), and ca15 already runs two (`scenarios/ca15_shadow_it/scenario.json.erb:776-797`).

Scenario (`SC`):

- `stages` (`SC:425-432`) → `brief, play, flip, defend, debrief`; add the `play` block (`scene: "takeover-clock"`, `landedGlobal: "kit_ca08_hour_landed"`, and in `params` the actions, minutes, signs, Hana's schedule and lines, the three responses, the log stamps and one-sentence summaries, and the tally labels); add `strings.stages.play`; in `stepLabels` (`SC:433`) add `play` "The first hour" and `flip` "Ayaan" (the default flip label is "Your message"); replace `stepAway: true` (`SC:522`) with a `stepAways` list holding the rehearsal beat (`after: "play"`, `doneGlobal: "kit_ca08_reported"`, `resumeOnDone: true`) and the existing post-defend beat written out in full, as ca15 does.
- Remove the blocks and phrases listed in section 2; rewrite the `mission.json` description, `strings.brief`, `flipHeading` (`SC:492`); add `strings.flipPlay.landed` and `.missed` with the wording in 5c; drop the `flipIntro`, `flipNoSend` and `flipMissed` family. `flipAftermath.heading` and `intro` (`SC:457-459`) reworded for "the same page", items unchanged.
- `people` (`SC:524-544`): add Hana.
- Objectives (`SC:25-66`): `red_team_aim` → "See the first hour" with task `watch_first_hour`; add task `say_it_to_anjali`. New event mappings go at the end of Anjali's list.
- Globals (`SC:68-91`): add `kit_ca08_hour_landed`, `kit_ca08_response` and `kit_ca08_reported`; remove the unused ones.
- Planning fragments `awareness/e8/attack.json`, `defend.json` and `full_only.json` updated to match, including the lines named in section 2.

Ink (`scenarios/ca08_after_the_click/ink/anjali_rao.ink`): new brief hub, new `rehearsal` knot with the branches in 5b, existing post-result lines kept. Every route through the ink is run before the work is handed over.

Twin: wording only, through `gen_e8_e17_shells.py` and `e8/defend.json`, regenerated into a scratch folder and copied in.

## 9. New spoken lines

Voiced, Anjali only:

- brief hub: 4;
- rehearsal: set-up 1, reply to the facts 1, reply to the embarrassed opening 2 (the question, then the cost), password yes 1, password hedge 1, left as it was 1, shut down 1, line keyed on the first pick 1, close 1;
- return-to-kiosk bark: 1.

Existing Anjali post-result lines and all Darren and Niamh lines keep their cached audio. Everything in the scene is on-screen text. Twin: no new voiced lines.

Estimate for TTS: 15 clips, after a dialogue review of the new lines.

## 10. Risks

- The new scene is the largest cost and serves this episode only. The `play` stage is shared; the scene is not.
- Hana's rule is a simplification of how people behave. It is fixed so that the puzzle is fair and the replay is honest; the wording says "Hana", and her reason for letting the first sign go is on screen.
- Once the rule is in, Hana can react only to the contact send, so the middle of a well-played hour is a packing choice with no threat. The result of that choice shows in 5a, not in the hour. A playtest should check whether that stretch drags.
- A player who finds neither discovery sees two short hours and may feel the scene is against them. Every run still ends with a count and moves on, and "Go again" is never required.
- The outcome wording in 5a depends on the system. The text says "at Quayholt" and claims only what holds widely. The client's "first thing tomorrow" is an authored fact about one fictional client, chosen so that no figure for how fast a payment moves is asserted. The practitioner read signed off the action table, the rules of the hour and of the replay and the 5a outcomes on 27 Nov (`ca08_PRACTITIONER_READ.md`), with the one wording change in rule 5. Do not add a line saying the client is refunded.
- The existing settlement email asks the client to pay (`SC:253`), an odd direction for an insurer settling a claim. The practitioner read (minor 1) kept the shape: the scene's reply action and the client's reply say "the excess due on the claim". The scored email's body is left alone; if the twin is regenerated anyway, its subject changes to the excess too.
- The action list must not read as instructions. The practitioner read confirmed it names actions and outcomes only.
- The stranger's count scores harm to a named colleague. 5a shows the same list being undone, and Hana is busy, not careless, on every screen.
- This is the third episode in which Hana is the one in trouble (ca05, ca16). Here the same page also catches Ayaan, and in most runs Hana is the person who ends it. Owner item 3 offers a new name instead.
- "Novak" still needs the real-business name check listed at `BRAND_SET.md:212`.
- The triage is still a six-item sort and remains the least novel part.

## 11. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | Signed in as Hana and first move made inside two minutes |
| F2 challenge | 2 | Two things to find and a real choice of what to drop; the quiet middle and the pitch for a first-timer are unproven |
| F3 agency | 3 | Hauls differ; no two of the three responses give the same result on any run; Anjali answers differently |
| F4 world | 2 | Hana reacts move by move; Anjali acts on the report |
| F5 pace | 2 | 12 to 13 minutes, under the rubric's 15 to 20 |
| F6 replay | 2 | A lost hour invites a second go; unproven |
| O1 method shown | 3 | Player does read, hide, spend, burn |
| O2 reasoning | 3 | Hiding buys the hour; the loud move goes last, and the player learns why by losing to it |
| O3 transfer | 3 | "Report the first odd thing", tied to signs the player made and to the page that asked twice; best play is shown a quiet fix that leaves the rule and the phone behind |
| O4 tone | 3 | Hana has a reason for every pause; no blame on any branch |
| A1 correct | 3 | Practitioner read done 27 Nov; one wording fix folded in |
| A2 safe | 3 | Pattern level; no destructive action in the set |
| P1 practice | 3 | Player rehearses the report, watches each response play out on their own log, then sorts a different person's inbox with no hints |

Total 35 of 39 (estimate). Twin: unchanged mechanics, so its scores stay as they are today.

## 12. Needs the owner's yes

Each item says what is asked, what the plan assumes until told otherwise, and the alternative.

1. **A new stage in the episode shell, shared with three other episodes.**
   - Asked: a yes to a new kiosk stage called `play`, where the learner does the attacker's part in a small scene of its own. It replaces the "research, then write one email" stages in ca08, and ca11, ca16 and ca17 use the same stage. It is built once, with the validator and schema changes in section 8, and the stage order `brief play flip defend debrief` goes on the list of allowed orders.
   - The plan assumes: yes. Everything else in the plan rests on it.
   - Alternative: keep the old research and email stages. The episode would then still never show what happens after the click, which is its topic.
2. **A new scene, "The first hour", used by this episode only.**
   - Asked: a yes to building `takeover-clock`: the player is signed in as a colleague for one timed hour, takes one action at a time while she reacts, and then replays their own hour from her side with three responses (section 4 and 5a). It is a rules model, a screen and tests, and it is the largest cost in the plan.
   - The plan assumes: yes.
   - Alternative: reuse a scene another episode is building. None of them has a clock or a person who reacts between moves, so the episode would lose the two things the player is meant to find out.
3. **Who the colleague in that hour is.**
   - Asked: a choice of person. The player signs in as someone at Quayholt Insurance for the hour.
   - The plan assumes: Hana Novak, an existing claims handler in the cast. Using her leaves the scored inbox (which is Ayaan Warsame's) and the defend-only twin exactly as they are. The cost is that she is also the person in trouble in ca05 and ca16.
   - Alternatives: (a) a new claims handler, which needs a new cast name and a real-business name check, costs the same art, and spares Hana a third turn; (b) Ayaan in both halves, which means rewriting the scored inbox and the twin.
4. **A face for her.**
   - Asked: art. The screen is built around the colleague's headshot and her reactions, and no art of any kind exists for Hana.
   - The plan assumes: one new concept portrait and pixel-art bust, headshot only. No walk sprite, no talk animation and no voice, because she never appears in the room and never speaks aloud.
   - Alternative: the stock silhouette. It costs nothing and weakens the screen.
5. **New voiced lines.**
   - Asked: a yes to 15 new clips for Anjali Rao (voice Kore, already cast): a new briefing, a short rehearsal in which the player reports the problem to her, and one bark (section 9). The lines get a dialogue review before voicing.
   - The plan assumes: yes. Nothing else is voiced; everything in the scene is on-screen text.
   - Alternative: fewer clips by cutting the rehearsal with Anjali (section 5b), which removes the only part where the player says the report out loud.
6. **Optional: the same choice in the defend-only twin.**
   - Asked: whether the short defend-only version of the episode should also get the "what does Hana do" choice, over a fixed hour written by us, since the twin has no attacker half to make one.
   - The plan assumes: no. The twin changes wording only, and this is not costed.
   - Alternative: yes. It depends on a practice step inside the defend stage that the ca11 and ca17 plans ask for and that is not built: today's slot (`EM:279-311`, launched at `ER:1294-1302`) runs the sort drill only. That step needs its own `defend.practice` block and schema entry, a `practice` record with its own cleaner in `readState` and `completeStage` (`EM:590-592`, `EM:640`), and `practice` in `RESERVED_STATE_KEYS` (`EM:74`). The scene would also need a second mode with no attacker turn.
7. **A practitioner's check before any content is written.**
   - Asked: someone with incident-response experience to read four things: the table of what the stranger does and what the colleague can notice (section 4); the rules of the hour; the rules of the replay; and what the service desk does and what is left when nobody tells it (5a rule 6). Three points were called out for them: that a password change signs other sessions out "at Quayholt"; the client's "I'll pay the excess first thing tomorrow" and the bank recall "which does not always work"; and the existing settlement email, which asks a client to pay an insurer (section 10).
   - Done (27 Nov, owner answer S4: read before build, by an Opus agent acting as the practitioner, no human reader). Record: `ca08_PRACTITIONER_READ.md`, 0 Blocker, 1 Major, 4 minor, all folded in (section 13).

## 13. Changes since FINAL (27 Nov)

1. Rule 5 of the replay, its log line, lesson 2 and the debrief line: wording-only fix that a password reset alone is not enough and a session can outlive a password change. Reason: practitioner Major 1; CA0 ruled for the wording fix, so the no-sign-out variant is declined and "no two replays match" holds. Source: `ca08_PRACTITIONER_READ.md`.
2. Model check after change 1: the tally (minutes signed in; seven actions; six things left behind plus the search; first sign-out minute; minute the desk knew), the 545-sequence guarantees and the zero ties (no two replays share a tally) are untouched, because no rule moved and the session still drops at anchor plus five in every replay. The new line only says other systems may differ. Source: same file.
3. Settlement wording: action label and client reply now say "the excess due on the claim" and "I'll pay the excess first thing tomorrow"; scored email left alone, twin subject to follow if regenerated. Reason: insurers do not take settlement payments from clients. Source: practitioner minor 1.
4. Lesson 3 and the laptop reply in 5b: "Leave the device and the email as they are; IT will want both", and Anjali's reply covers deleting the email (same clip). Reason: deleting the email out of embarrassment hides who else got it. Source: practitioner minor 2.
5. End screen: the days-of-quiet-reading line is on every end screen. Reason: real cases are slower and quieter. Source: practitioner minor 4.
6. 5a now opens with Hana's own response ("What Hana did") before the three buttons, and Continue appears after any button is pressed. Reason: a learner who has just watched the hour will press "Tell IT now", so the wrong choices were only ever "what if"; an NPC's mild wrong choice with its aftermath is shown first. No voiced line, no art. Source: `NPC_WRONG_CHOICE_PASS.md` (ca08, adopt light).
7. "The first button pressed" for Anjali's line now means the first press after the opening replay; tests added for the opening replay and for X during it. Reason: follows change 6. Source: same file.
8. A1 raised from 2 to 3 (total 35 of 39) and owner item 7 marked done. Reason: the practitioner read is complete. Source: practitioner read.
9. Minor 3 (rehearsal password hedge): no change, as the read advised. Source: practitioner read.
10. Fold check ca08-1: the debrief hedge is removed; the debrief line is on-screen text. Source: `FOLD_CONSISTENCY_CHECK.md` (ca08-1).
11. Fold check ca08-2: the Monday card (`SC:501`) changes to "leave the device and the email as they are", matching lesson 3. Source: `FOLD_CONSISTENCY_CHECK.md` (ca08-2).
12. Fold check ca08-3: rule 5 log line cut to one short line; the rest moves to the sentence under the log for the Password only replay. Source: `FOLD_CONSISTENCY_CHECK.md` (ca08-3).

## 14. Owner answers recorded (27 Nov)

Source: `tmp/handover/ac0/caepfix_answers_2026-11-27.md`.

- S1: default accepted (items 1 above, the shared `play` stage, goes ahead).
- S3: "authorised exercise" wording may stay in the scenario where it is part of the design, and stays out of trailers. Not an issue for ca08, which removes it everywhere (section 2).
- S4: practitioner read before build, now done (item 7).
- S5: default accepted (voicing after dialogue review; item 5, 15 clips).
- ca08-2: build `takeover-clock`. Accepted.
- ca08-3: Hana Novak is the colleague. Accepted.
- ca08-4: one portrait and bust, headshot only. Accepted.
- ca08-6: no 5a choice in the defend-only twin. Accepted; the opening "What Hana did" replay is not in the twin either.
- No other ca08 item is open. No owner item arises from this fold.
