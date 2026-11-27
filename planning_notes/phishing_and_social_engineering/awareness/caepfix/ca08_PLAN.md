# ca08 "After the click": episode plan (R3)

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed.

Scope: `scenarios/ca08_after_the_click/` (full, hand-authored) and `scenarios/ca08_after_the_click_defend/` (generated twin). Audience: general staff, no technical background. Target length: 12 to 13 minutes full, 6 to 8 minutes twin.

Short names: `M/` = `public/break_escape/js/minigames/`; `EM` = `M/episode-runner/episode-model.js`; `ER` = `M/episode-runner/episode-runner-minigame.js`; `FV` = `M/episode-runner/flip-view.js`; `AV` = `scripts/validate_social/awareness.rb`; `SC` = `scenarios/ca08_after_the_click/scenario.json.erb`.

## 1. The lesson

Once someone else is signed in to your account, they do the quiet things first and the loud thing last. What ends it is you telling someone, and the first odd thing is the moment to do it.

What the learner should be able to say afterwards:

1. A stranger in a mailbox reads, hides their tracks, then spends the account: messages in your name, password resets on other systems, files on the shared drive.
2. A quiet password change does not undo it. A mailbox rule and an extra sign-in method stay behind, the people who got messages "from you" are never warned, and nobody goes looking for who else was caught.
3. So: report the first odd thing, even if it was your own click and even if you are not sure. Change the password on the real site. Leave the device as it is.

The habit line and the Monday card keep their current wording (`SC:118-121`, `SC:501`).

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
| Reply in the settlement thread with new bank details | 10 | email: the client's reply ("Thanks Hana. I'll pay it first thing tomorrow.") | A payment heading to the wrong account |
| Use "forgot password" on another work system | 10 | email: a reset confirmation | A second system |
| Add your own phone as a sign-in method | 10 | email: a security notice | A way back in; outlives a password change |
| Copy the claims folder from the shared drive | 20 | nothing she can see (the service desk's records show it later) | Client records |
| Send the sign-in email to her contacts, from her | 10 | a colleague comes over and asks her about it | More accounts |

**The rules of the hour.** These are the whole model. The same on every run, nothing random.

1. The clock starts at 14:52 and ends at 15:52. An action is offered only if it would finish by 15:52 and its unlock, if it has one, is done. Each action can be taken once.
2. A sign lands the minute its action finishes.
3. The mailbox rule hides an email sign only if the rule was finished before that sign landed. Mail already in the inbox stays there. It never hides the colleague.
4. Until 15:20 Hana sees nothing. At 15:20 she sees everything unhidden that has landed. After 15:20 she sees each unhidden sign the minute it lands. A colleague who comes over while she is in the meeting catches her at 15:20.
5. Each email sign she sees fills one pip. A colleague fills both. With one pip she lets it go, in her own words: "Probably the sign-on move. Claim first."
6. When the second pip fills she rings the service desk. Five minutes later every session is signed out. An action that finishes at or before that minute counts; one still in progress is lost.
7. The run ends at sign-out, or as soon as no remaining action can be offered. The player does not have to fill the hour, and cannot wait.

The pips are always visible, so a player can read the state and work the rules out. They are never explained up front. The wording says "Hana", not "people".

**What the player finds.** Checked over every order of actions (442 runs that cannot be extended):

- Spend straight away and the signs pile up during the meeting. Read, reply and reset are done by 15:17; at 15:20 she sees two, rings, and it is over at 15:25.
- The rule has to be in before the second email sign. One sign is free, because her first pip costs nothing, and the five minutes feel wasted until they pay. This is the first discovery.
- The contact send cannot be hidden. Finished before 15:20 it ends the hour at 15:25; later, five minutes after it lands. In no full run is it anywhere but last. This is the second discovery: quiet first, loud last.
- A full hour holds six of the seven actions, never seven. With the copy (20 minutes) in, one ten-minute action has to go; without it there are ten minutes spare and nothing that fits. Which one to drop matters, because the prevention half treats them differently: the added phone is what beats a password change, the copy is the one thing nobody can take back, and the contact send is what reaches other people.

Every run reaches an end and shows the stranger's count: minutes in the account, messages sent in her name, systems reached, records copied, ways back in, and the time Hana rang the desk if she did. One line under it says that real cases often run over days of quiet reading, not one hour. "Go again" restarts the hour; "Take Hana's seat" moves on with the run on screen. That run is the one 5a, the flip wording and Anjali's line all use.

Hana's lines are on-screen text, not voiced. The first is always the same and always there: "14:52. The sign-in page asked me twice. Odd. Late for the meeting."

**Why it is fun.** Each move is a small bet against a person the player can see. There are two things to find, and the second is only found by losing an hour to it. There is more to do than time allows, and what to drop is a real choice with a visible result in 5a. About three minutes a run.

**What it shows about the attacker.** Read first, hide second, spend third, burn the account last. The hiding comes early because it buys the hour. The mass send comes last because it is the one thing a rule cannot hide. Speed matters because the person speaking up is the only thing that ends it.

**How it differs from the neighbours.** In ca17 the player explores an outsider's view of a shared desktop, then sets a week of five calls on a strip in any order and presses Run, which plays two fixed visits. The choices are made up front and the result is watched. ca08 has no strip and no Run: the player takes one move at a time, each lands at once, order is the puzzle, and a person reacts in between. ca16's reply board and ca03's call and prompt beat are untimed. ca08 is the only one with a clock that runs out, and the only one where the other person's attention is a visible meter.

Detail stays at pattern level: action names and outcomes only, no product screens, no steps.

## 5. The prevention moment

**5a. Hana's choice (same scene, 1 to 1.5 minutes).** The seat flips: "Now you are Hana." The screen goes to one moment in the player's own run, the anchor:

- the minute her first pip filled; or
- if no pip ever filled, 15:20: "Back from the meeting. Nothing odd in your inbox. But that page asked twice."

Three choices:

- Tell IT now.
- Change my password and say nothing.
- Let it go and get on with the claim.

Each choice replays the player's own hour from the anchor. All three replays are worked out by the model from the kept run, so they always differ. The one that matches what Hana did in the player's hour is labelled "what Hana did in your hour".

- **Tell IT now.** Five minutes after the anchor the desk signs every session out. Anything finished by then stands; nothing later happens. The desk then: removes the rule and the added phone; resets the other system; rings the client about the bank details that same afternoon ("nothing had been paid"); tells the contacts not to sign in; tells the clients whose records were copied; and, on every run, "pulls the email from every inbox and starts looking for who else used the page".
- **Password only.** It takes her five minutes on the real site, and the stranger's session drops then ("at Quayholt a password change signs other sessions out; not every system does"). If the phone had been added by then, the stranger is back in ten minutes later through "forgot password", picks up the rest of the player's run ten minutes late, and Hana's ordinary rule carries on (she rings at the next sign she sees). If not, later actions do not happen. Either way, until she rings: the rule stays and goes on hiding replies, sent messages stand, the client pays in the morning ("the bank was asked to recall it, which does not always work"), the other system stays reached, and nobody looks for anyone else.
- **Let it go.** She does nothing at the anchor and her ordinary rule carries on. Where the player's run has more actions after the anchor, they happen. Where it was cut short by her own call, the column shows what was done and "N more minutes in the account".

The player can switch between the three to compare. Under the comparison one fixed line shows whenever the anchor is later than 14:52: "And if she had rung at 14:52, when the page asked twice: the stranger gets five minutes." The first pick is recorded for Anjali's line.

The model guarantees, by test over every run: on every count, telling IT is never worse than password only and never worse than letting it go. No order is claimed between the other two, and the screen does not imply one: a late report can beat a quiet fix, and when it does the column shows it. Only the Tell column ever carries the desk's clean-up, the warnings and the search for who else was caught.

**5b. Say it to Anjali (in the room, 1.5 minutes).** A world beat after the scene. The kiosk says "Now say it out loud: Anjali Rao is over there." The player walks to her. She sets it up as a rehearsal: "I'm the service desk. You're Hana, it's the minute you noticed. Ring me." Three choices, each with a pull the other way:

- how to open: the facts ("I signed in on a page from an email at about ten to three, and it asked me twice") or the embarrassed version ("I think I've done something stupid, my email's being weird");
- whether she typed her password: "Yes" or "I don't think so";
- what she has done since: "Nothing, it's as it was" or "I shut the laptop down to be safe".

With the facts Anjali acts at once ("Signing you out everywhere. There's a rule in your mailbox hiding replies. Gone."). With the embarrassed opening she has to ask what happened and says what the questions cost in minutes. The hedge about the password gets "Then I'll treat it as yes; that's the safe way round." The shut laptop gets a plain reason for leaving it on. If the first pick in 5a was not "Tell IT now" she has one extra line about it. Nobody is told off on any branch. Her last line sends the player back to the kiosk.

**5c. The flip and the scored triage.** The flip is one screen with two wordings, chosen by whether the player's hour ran its length:

- ran its length: "Nobody rang the desk in your hour. The same page had caught Ayaan Warsame, and nobody rang about him either."
- cut short: "Hana rang, and that ended your hour. The desk can only sign out the accounts it knows about. The same page had caught Ayaan Warsame, and he had told no one."

Then the two existing aftermath items, on both wordings. Then the existing triage `e8_used_account`: Ayaan's inbox, six messages, no hints, the player covering for him. Its stranger did some things Hana's did not (the locked-files page), and the debrief says so in one line.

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

- **`play` stage.** Add `play` to `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`), so a twin never runs it (`EM:234`). The episode carries a `play` block `{ scene, params, landedGlobal? }`; `childLaunch` (`EM:698`) returns `{ kind: 'play', sceneType, params }`. The launch panel copy is a shared `STAGE_COPY.play` default (`ER:103-112`), overridden per episode by `strings.stages.play` (`ER:884-885`); it is not read from the block. The `_launch` case (`ER:1222` onward) completes the stage only on a normal close with `result.finished === true`, as the guesser does (`ER:1271`), and records `sent: { kind: 'play' }` in state, as the shared stage does in every order; that needs a `play` case in `cleanSent` (`EM:243-266`). The shared branch passes `unsafeBeats` to every scene as an optional param; `takeover-clock` accepts it and does not use it.
- **Flip for a play stage.** The scene writes its `landedGlobal`; the flip shows `strings.flipPlay.landed` or `.missed`, and shows the aftermath list only when the episode carries a `flipAftermath` block. ca08 carries one and needs it drawn on both wordings. Today's guess branch passes the aftermath only when landed (`ER:993-994`) and the view draws it only when not missed (`FV:331`); if the shared play branch copies that, a cut-short hour would lose the handover to Ayaan, so ca08's flip-view tests cover both.
- **Validator and schema.** `play` in `STAGES` (`AV:24`) and in `FACILITATOR_KEYS` (`AV:580`); the shared order added beside `MISTAKE_ORDER` and `GUESS_ORDER` (`AV:39-42`, `AV:276`) if it is not there already. `play` stays out of `ATTACK_ARTEFACT_STAGES` (`AV:44`), which is what exempts the episode from the `attack` block lint (`AV:71`, `AV:151-156`). Checks: `play.scene` is registered; `landedGlobal` is declared when `play` precedes `flip`; a twin has no `play` block. In `scripts/scenario-schema.json`: `play` added to the `stages` enum, and the `play` block and `strings.flipPlay` added under the awareness episode.

Engine, ca08 only:

- **New scene** `M/takeover-clock/`: `takeover-clock-model.js` (pure rules: section 4's seven rules, the anchor, and the three replays of 5a) and `takeover-clock-minigame.js` on `M/framework/social-overlay.js`. Register in `M/index.js`. Pixel-art UI rules apply. All text comes from the scenario's `play.params`. On a normal close the scene writes two globals itself, the way the guesser writes its landed global (`M/password-guesser/password-guesser-minigame.js:226-233`): `kit_ca08_hour_landed` (true when the kept run reached the end of the hour without a sign-out) and `kit_ca08_response` (the first pick in 5a). Nothing else is stored: the run lives in the scene and is gone when it closes, and a scene closed part-way keeps nothing. Episode state gains only the fixed `sent` record.
- **Tests.** Model tests over every order of actions: each reaches an end; rules 1 to 7; the facts listed under "What the player finds"; the anchor; that the three replays differ; the guarantee in 5a. A runner test for the `play` stage and for closing part-way. Flip-view tests for both wordings with the aftermath. The harness copy lists. A small test scenario, and a live browser proof of scene, world beat, flip and triage in one sitting, with a reload at each step.

World beats need no engine work: one beat per stage is supported (`EM:84-123`), a beat that resumes needs a `doneGlobal` (`EM:109`), and ca15 already runs two (`scenarios/ca15_shadow_it/scenario.json.erb:776-797`).

Scenario (`SC`):

- `stages` (`SC:425-432`) → `brief, play, flip, defend, debrief`; add the `play` block (`scene: "takeover-clock"`, `landedGlobal: "kit_ca08_hour_landed"`, and in `params` the actions, minutes, signs, Hana's schedule and lines, responses, outcome wording and tally labels); add `strings.stages.play`; replace `stepAway: true` (`SC:522`) with a `stepAways` list holding the rehearsal beat (`after: "play"`, `doneGlobal: "kit_ca08_reported"`, `resumeOnDone: true`) and the existing post-defend beat written out in full, as ca15 does.
- Remove the blocks and phrases listed in section 2; rewrite the `mission.json` description, `strings.brief`, `flipHeading`; add `strings.flipPlay.landed` and `.missed`; drop the `flipIntro`, `flipNoSend` and `flipMissed` family. `flipAftermath.heading` and `intro` (`SC:457-459`) reworded for "the same page", items unchanged.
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
- The outcome wording in 5a depends on the system. The text says "at Quayholt" and claims only what holds widely. The client's "first thing tomorrow" is an authored fact about one fictional client, chosen so that no figure for how fast a payment moves is asserted. An accuracy reviewer signs off the action table, the seven rules and the 5a outcomes before any content is written.
- The existing settlement email asks the client to pay (`SC:253`), which is an odd direction for an insurer settling a claim. It is scored content shared with the twin and is left alone; the scene's reply action copies its shape. For the accuracy reviewer to rule on.
- The action list must not read as instructions. Same reviewer.
- The stranger's count scores harm to a named colleague. 5a shows the same list being undone, and Hana is busy, not careless, on every screen.
- This is the third episode in which Hana is the one in trouble (ca05, ca16). Here the same page also catches Ayaan, and in most runs Hana is the person who ends it. Owner item 3 offers a new name instead.
- "Novak" still needs the real-business name check listed at `BRAND_SET.md:212`.
- The triage is still a six-item sort and remains the least novel part.

## 11. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | Signed in as Hana and first move made inside two minutes |
| F2 challenge | 2 | Two things to find and a real choice of what to drop; the quiet middle and the pitch for a first-timer are unproven |
| F3 agency | 3 | Hauls differ; the three responses always replay differently on the player's own run; Anjali answers differently |
| F4 world | 2 | Hana reacts move by move; Anjali acts on the report |
| F5 pace | 2 | 12 to 13 minutes, under the rubric's 15 to 20 |
| F6 replay | 2 | A lost hour invites a second go; unproven |
| O1 method shown | 3 | Player does read, hide, spend, burn |
| O2 reasoning | 3 | Hiding buys the hour; the loud move goes last, and the player learns why by losing to it |
| O3 transfer | 3 | "Report the first odd thing", tied to signs the player made and to the page that asked twice; best play is shown a quiet fix that leaves the rule and the phone behind |
| O4 tone | 3 | Hana has a reason for every pause; no blame on any branch |
| A1 correct | 2 | Needs the practitioner sign-off in section 10 |
| A2 safe | 3 | Pattern level; no destructive action in the set |
| P1 practice | 3 | Player rehearses the report, sees what each response stopped on their own run, then sorts a different person's inbox with no hints |

Total 34 of 39 (estimate). Twin: unchanged mechanics, so its scores stay as they are today.

## 12. Needs the owner's yes

1. Stage id `play`, shared across the reworked episodes, with the validator and schema changes in section 8, and the shared order `brief play flip defend debrief` on the allowed list.
2. New engine scene `takeover-clock` (model, UI, tests), and the aftermath drawn on both wordings of the shared play flip.
3. Hana Novak as the person in the attacker moment, so that Ayaan's flip and triage stay as they are. Alternatives: a new Quayholt claims handler (a new cast name and brand check, the same art cost, and Hana is not in trouble a third time); or Ayaan in both halves, which means rewriting the shared triage set and the twin and changes scored content.
4. A headshot for her. None exists. Either a new concept portrait and pixel-art bust, headshot only, with no walk sprite, talk sheet or voice; or the stock silhouette, which costs nothing and weakens a screen built around her face.
5. 15 new Anjali clips (voice Kore, already cast).
6. Optional, not costed here: give the twin the 5a choice over a fixed, authored hour. This depends on the generic practice step inside defend that the ca11 and ca17 plans ask for, which is not built (today's slot at `EM:279-311` runs the sort drill only), and on a second mode for the scene with no attacker turn.
7. An accuracy reviewer for the action table, the seven rules and the 5a outcomes before content is written, including the client's "first thing tomorrow" line and the payment direction noted in section 10.
