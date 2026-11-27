# ca08 "After the click": episode plan (R2)

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed.

Scope: `scenarios/ca08_after_the_click/` (full, hand-authored) and `scenarios/ca08_after_the_click_defend/` (generated twin). Audience: general staff, no technical background. Target length: 12 to 13 minutes full, 6 to 8 minutes twin.

Short names: `M/` = `public/break_escape/js/minigames/`; `EM` = `M/episode-runner/episode-model.js`; `ER` = `M/episode-runner/episode-runner-minigame.js`; `FV` = `M/episode-runner/flip-view.js`; `AV` = `scripts/validate_social/awareness.rb`; `SC` = `scenarios/ca08_after_the_click/scenario.json.erb`.

## 1. The lesson

Once someone else is signed in to your account, they do the quiet things first and the loud thing last. What ends it is you telling someone, and the first odd thing is the moment to do it.

What the learner should be able to say afterwards:

1. A stranger in a mailbox reads, hides their tracks, then spends the account: messages in your name, password resets on other systems, files on the shared drive.
2. A quiet password change does not undo it. A mailbox rule and an extra sign-in method stay behind, and the people who got messages "from you" are never warned.
3. So: report the first odd thing, even if it was your own click and even if you are not sure. Change the password on the real site. Leave the device as it is.

The habit line and the Monday card keep their current wording (`SC:118-121`, `SC:501`).

## 2. What the episode is today, and what goes

Today the attacker half is the course's most common pattern: research pages, then one email filled in from templates (`stages` at `SC:425-432`). The topic is what happens after the click, and the player never sees it happen.

Removed from the full episode:

- the `osint` and `write` stages, `attack.siteIds/accountIds`, `mailClient`, `osint`, `phishTargets` and the `se_intel_quayholt_*` and `phish_takeover_victim_*` globals;
- the task `send_takeover_phish` and its objective `red_team_aim`;
- every "authorised exercise" and "red team" phrase, in the full episode and the twin: `scenarios/ca08_after_the_click/mission.json:3` (the listing description, which also describes the old attacker half and is rewritten whole), `scenario_brief` (`SC:5`), the conclusion body (`SC:56`), `scopeNote` (`SC:424`), `strings.brief` (`SC:491`), the in-world email from "Red team lead" (`SC:724-730`), the kiosk text (`SC:1236`, `SC:1240`); twin `:5`, `:369`, `:386`. `scopeNote` is drawn on the brief screen (`ER:848`, `ER:869`) and the validator does not require it, so it becomes one plain line: "Quayholt Insurance is a fictional company. Nothing you do here leaves the game." The framing everywhere is "see what the person on the other end does".

Kept unchanged: the room, the cast, the six-message triage set `e8_used_account` (the scored part, shared with the twin), the two `flipAftermath` items, the debrief, the post-defend step-away with Darren's locked screen, and every global the twin and the reporting read. The mapping that sets `kit_attack_done` when the defend stage starts (`SC:1011-1017`) still fires under the new stage list and stays as it is.

## 3. The story, so the halves agree

The same fake sign-in page caught two Quayholt claims handlers at 14:52: Hana Novak and Ayaan Warsame. The attacker moment is Hana's account. The flip and the triage are Ayaan's, exactly as they are today (his sign-in prompt at 15:02, the settlement email at 15:08, and so on, `SC:219-400`, `SC:456-483`).

This keeps the triage set and the twin untouched, and nothing the player chooses in Hana's hour can contradict what they are then shown in Ayaan's inbox. It also makes the triage a new situation: a different account, a stranger who did different things, and no hints.

## 4. The attacker moment: "The first hour"

**Mechanic: one move at a time, against a person who reacts.** A new small scene, `takeover-clock`. The player sits in the stranger's chair, signed in as Hana. The top half of the screen is Hana's afternoon: her headshot, where she is, two attention pips and a line from her when something changes. The bottom half is a clock (14:52 to 15:52) and a plain list of things to do, each with its cost in minutes.

The player picks one action. It is taken for good, the clock moves on by its minutes, and Hana's half reacts before the next choice. There are no slots, nothing is dragged or arranged in advance, and there is no Run button. The timeline is a log that fills in behind the player. Time only moves when an action is taken, so nothing depends on reactions.

Hana is in a claims meeting until 15:20 with her phone face down, then back at her desk.

The seven actions cost 70 minutes, and the hour has 60:

| Action | Minutes | What Hana can notice | What it gets |
|---|---|---|---|
| Read her recent mail | 5 | nothing | Shows two more actions: the settlement thread and the shared-drive link |
| Add a mailbox rule: replies and security notices skip the inbox | 5 | nothing | Hides the three email signs below from then on; outlives a password change |
| Reply in the settlement thread with new bank details | 10 | email: the client's reply | A payment heading to the wrong account |
| Use "forgot password" on another work system | 10 | email: a reset confirmation | A second system |
| Add your own phone as a sign-in method | 10 | email: a security notice | A way back in; outlives a password change |
| Copy the claims folder from the shared drive | 20 | nothing she can see (the service desk's records show it later) | Client records |
| Send the sign-in email to her contacts, from her | 10 | a colleague comes over and asks her about it | More accounts |

**Hana's rule, shown as two pips.** Signs wait unseen while she is in the meeting; at 15:20 she sees whatever is waiting, and after that she sees each one as it lands.

- An odd email she sees fills one pip. She has a reason to let it go, in her own words: "Probably the sign-on move. Claim first."
- A second odd email fills the second pip and she rings the service desk.
- A colleague asking her face to face fills both pips at once. No mailbox rule hides a person at her desk.
- Five minutes after she rings, every session is signed out and the hour ends. Anything not yet done is lost.

The rule is fixed, the same on every run, and written as Hana's, not as how people in general behave. The pips are always visible, so a player can read the state and work the rule out; it is never explained up front.

**What the player finds.**

- Spend straight away and the signs pile up during the meeting. At 15:20 she sees two, rings, and it is over at 15:25.
- Put the rule in early and the email signs vanish. This is the first discovery, and the five minutes feel wasted until it pays.
- The contact send cannot be hidden. Played early it ends the hour at 15:25; played once she is back it ends it five minutes later. It only pays as the last move. This is the second discovery: quiet first, loud last.
- A full hour holds six of the seven actions. With the copy (20 minutes) in, one ten-minute action has to go; without it, there are ten minutes spare and nothing that fits. Which one to drop matters, because the prevention half treats them differently: the added phone is what beats a password change, the bank-details reply is the one where a warning is a race.

Every run reaches an end and shows the stranger's count: messages sent in her name, systems reached, records copied, ways back in, and the time Hana rang the desk if she did. One line under it says that real cases often run over days of quiet reading, not one hour. A "Go again" button restarts the hour; "Take Hana's seat" moves on with the run on screen.

Hana's lines are on-screen text, not voiced. The first is always the same and always there: "14:52. The sign-in page asked me twice. Odd. Late for the meeting."

**Why it is fun.** Each move is a small bet against a person the player can see. There are two things to find, not one, and the second (the loud move goes last) is only found by losing an hour to it. There is more to do than time allows, and what to drop is a real choice. About three minutes a run.

**What it shows about the attacker.** Read first, hide second, spend third, burn the account last. Why the hiding comes early: it buys the hour. Why the mass send comes last: it is the one thing a rule cannot hide. Why speed matters: the person speaking up is the only thing that ends it.

**How it differs from ca17's chain builder.** ca17 is a combination puzzle: the player chooses which cards fit which slots, order does not matter, and nothing happens until Run. ca08 is turn by turn: order is the whole puzzle, every move lands at once, and a person reacts in between. ca17's turn removes a precondition; ca08's turn (section 5) picks a response at a moment in time. The two screens share no layout: ca17 is cards and slots, ca08 is a person, a clock and a list. ca16's reply watch runs in real time and ca03's sign-in prompts are about timing presses; ca08 has no real-time element.

Detail stays at pattern level: action names and outcomes only, no product screens, no steps.

## 5. The prevention moment

**5a. Hana's choice (same scene, 1 minute).** The seat flips: "Now you are Hana." The screen goes to the first thing she noticed in the player's own run, which is the moment her first pip filled, or 14:52 and the page that asked twice if the pips never moved. Three choices:

- Tell IT now.
- Change my password and say nothing.
- Carry on with the claim.

The player's own hour replays from that moment with the choice applied:

- **Tell IT now.** Five minutes later the desk signs every session out. Later actions never happen. The rule and the added phone are found and removed. For each message already sent, the desk rings the recipient: contacts are told not to sign in, and the client is rung about the bank details. If that call comes within 30 minutes of the reply, the screen reads "rung before anything was paid"; later than that, "rung; the payment had gone and the bank has been asked to recall it, which does not always work". Clients whose records were copied are told.
- **Password only.** The stranger's session drops ("at Quayholt a password change signs other sessions out; not every system does"). If the phone had been added, the stranger is back in ten minutes later through "forgot password" and the rest of the run carries on from there. If not, later actions do not happen, but the rule stays, sent messages stand, the client's reply is still hidden, and nobody is warned.
- **Carry on.** The hour as it went, including her own call to the desk and its time if she made one.

The player can switch between the three to compare. Under the comparison one fixed line always shows: "And if she had rung at 14:52, when the page asked twice: none of this list happens." The first pick is recorded for Anjali's line.

The model guarantees, by test over every possible run: telling IT is never worse than password only, which is never worse than carrying on; and telling IT always warns at least one person the other two leave unwarned.

**5b. Say it to Anjali (in the room, 1.5 minutes).** A world beat after the scene. The kiosk says "Now say it out loud: Anjali Rao is over there." The player walks to her. She sets it up as a rehearsal: "I'm the service desk. You're Hana, it's the minute you noticed. Ring me." Three choices, each with a pull the other way:

- how to open: the facts ("I signed in on a page from an email at about ten to three, and it asked me twice") or the embarrassed version ("I think I've done something stupid, my email's being weird");
- whether she typed her password: "Yes" or "I don't think so";
- what she has done since: "Nothing, it's as it was" or "I shut the laptop down to be safe".

With the facts Anjali acts at once ("Signing you out everywhere. There's a rule in your mailbox hiding replies. Gone."). With the embarrassed opening she has to ask what happened and says what the questions cost in minutes. The hedge about the password gets "Then I'll treat it as yes; that's the safe way round." The shut laptop gets a plain reason for leaving it on. If the first pick in 5a was not "Tell IT now" she has one extra line about it. Nobody is told off on any branch. Her last line sends the player back to the kiosk.

**5c. The flip and the scored triage.** The flip is one screen: "The same page caught Ayaan Warsame", then the two existing aftermath items. Then the existing triage `e8_used_account`: Ayaan's inbox, six messages, no hints, the player covering for him. Its stranger did some things Hana's did not (the locked-files page), and the debrief says so in one line.

The post-defend step-away with Darren's locked screen stays, and its kiosk copy says it is optional.

## 6. Stage order and timing

`brief` (1 min) → `play` (4 to 5: one or two runs, then 5a) → world beat: say it to Anjali (1.5) → `flip` (0.5) → `defend` (4) → optional step-away → `debrief` (1). About 12 to 13 minutes. `durationTargetMin` (`SC:423`) goes from 15 to 12.

The flip stays because every stage order the validator accepts for a full episode contains it (`AV:246-250`, `AV:262-277`), and it now has a job: handing over from Hana to Ayaan.

Twin: `brief`, `defend`, `debrief`, with wording changes only. Giving the twin the 5a choice is an owner option in section 12.

## 7. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`SC:932-933`). No new room.
- Anjali Rao (`anjali_rao`, host, voice Kore): briefs, takes the rehearsal, closes.
- Darren Price and Niamh Doherty (office-kit ambient): unchanged, including Darren's set piece.
- Hana Novak: on-screen only, headshot and text. She is already a Quayholt claims handler in the awareness cast (`planning_notes/phishing_and_social_engineering/awareness/BRAND_SET.md:210`). She needs a `people` entry and a headshot for the strip.
- Ayaan Warsame: as today, the name on the flip and the triage.
- Objects `training_kiosk`, `kit_cooler`, `kit_ca08_screen`, `kit_ca08_journals` unchanged.

## 8. Changes, with file pointers

Engine, shared with ca11 and ca16 (built once, by whichever episode goes first):

- **`play` stage.** Add `play` to `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`), so a twin never runs it (`EM:234`). `childLaunch` (`EM:698-756`) returns the scene type and params named in the episode's `play` block. Add the block's state key to the reserved list (`EM:73-74`). In `ER`, launch copy read from the block, next to `STAGE_COPY` (`ER:103-112`), and a `_launch` case (`ER:1222` onward) that completes the stage only on a normal close with `result.finished === true`, as the guesser and the sandbox do, and records `sent: { kind: 'play' }`.
- **Validator and schema.** `play` in `STAGES` (`AV:24`); a new allowed order `brief play flip defend debrief` beside `MISTAKE_ORDER` (`AV:39`, `AV:276`). `play` stays out of `ATTACK_ARTEFACT_STAGES` (`AV:44`), which is what exempts the episode from the `attack` block lint (`AV:71`, `AV:151-156`). Checks on the `play` block; the block added to `scripts/scenario-schema.json`.

Engine, ca08 only:

- **Flip after a play stage.** Today the flip draws the aftermath only when there is a message, a page or a landed guess (`ER:1026`, `FV:331`); with none it shows "nothing to flip" (`FV:62`). Add a branch in `_flipProps` for `sent.kind === 'play'`, beside the guess branch (`ER:992-1000`), that passes the aftermath; and in `renderFlipView` a `play` case beside the guess one (`FV:242-246`, `FV:331`) that draws `strings.flipPlayIntro` and then the aftermath. If ca11's plan for flip text keyed on a play outcome is built first, this branch sits alongside it.
- **New scene** `M/takeover-clock/`: `takeover-clock-model.js` (pure rules: minutes, signs, the meeting window, what the rule hides, the pips, the end of the hour, the replay under each response) and `takeover-clock-minigame.js` on `M/framework/social-overlay.js`. Register in `M/index.js`. Pixel-art UI rules apply. The scene writes `kit_ca08_response` itself on a normal close, the way the guesser writes its landed global (`M/password-guesser/password-guesser-minigame.js:226-233`). State stored is small and fixed-size: the last run's action ids in order, pip times, report time, first response.
- **Tests.** Model tests over every order of actions: each reaches an end; the pip rules; the rule's effect; the meeting window; the ordering guarantee in 5a. A runner test for the `play` stage and for closing part-way. Flip-view tests for the play branch. The harness copy lists. A small test scenario, and a live browser proof of scene, world beat, flip and triage in one sitting.

World beats need no engine work: one beat per stage is supported (`EM:84-123`), a beat that resumes needs a `doneGlobal` (`EM:109`), and ca15 already runs two (`scenarios/ca15_shadow_it/scenario.json.erb:776-797`).

Scenario (`SC`):

- `stages` (`SC:425-432`) → `brief, play, flip, defend, debrief`; add the `play` block (actions, minutes, signs, Hana's schedule and lines, responses, tally labels); replace `stepAway: true` (`SC:522`) with a `stepAways` list holding the rehearsal beat (`after: "play"`, `doneGlobal: "kit_ca08_reported"`, `resumeOnDone: true`) and the existing post-defend beat.
- Remove the blocks and phrases listed in section 2; rewrite `mission.json` description, `strings.brief`, `flipHeading`; add `flipPlayIntro`; drop the `flipIntro`, `flipNoSend` and `flipMissed` family. `flipAftermath.heading` and `intro` (`SC:457-459`) reworded for "the same page", items unchanged.
- `people` (`SC:524-544`): add Hana.
- Objectives (`SC:25-66`): `red_team_aim` → "See the first hour" with task `watch_first_hour`; add task `say_it_to_anjali`. New event mappings go at the end of Anjali's list.
- Globals (`SC:68-91`): add `kit_ca08_response` and `kit_ca08_reported`; remove the unused ones.
- Planning fragments `awareness/e8/attack.json` and `full_only.json` updated to match.

Ink (`scenarios/ca08_after_the_click/ink/anjali_rao.ink`): new brief hub, new `rehearsal` knot with the branches in 5b, existing post-result lines kept.

Twin: wording only, through `gen_e8_e17_shells.py` and `e8/defend.json`, regenerated into a scratch folder and copied in.

## 9. New spoken lines

Voiced, Anjali only:

- brief hub: 4;
- rehearsal: set-up 1, reply to the facts 1, reply to the embarrassed opening 2 (the question, then the cost), password yes 1, password hedge 1, left as it was 1, shut down 1, line keyed on the first pick 1, close 1;
- return-to-kiosk bark: 1.

Existing Anjali post-result lines and all Darren and Niamh lines keep their cached audio. Everything in the scene is on-screen text. Twin: no new voiced lines.

Estimate for TTS: 15 clips.

## 10. Risks

- The new scene is the largest cost and serves this episode only. The `play` stage is shared; the scene is not. Owner option 6 would reuse it in the twin.
- Hana's rule is a simplification of how people behave. It is fixed so that the puzzle is fair and the replay is honest; the wording says "Hana", and her reason for letting the first sign go is on screen.
- A player who finds neither discovery sees two short hours and may feel the scene is against them. Every run still ends with a count and moves on, and "Go again" is never required.
- The outcome wording in 5a depends on the system. The text says "at Quayholt" and claims only what holds widely. An accuracy reviewer signs off section 5a and the action table before any content is written.
- The action list must not read as instructions. Same reviewer.
- The stranger's count scores harm to a named colleague. 5a shows the same list being undone, and Hana is busy, not careless, on every screen.
- The triage is still a six-item sort and remains the least novel part.

## 11. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | Signed in as Hana and first move made inside two minutes |
| F2 challenge | 2 | Two things to find and a real choice of what to drop; pitch for a first-timer is unproven |
| F3 agency | 3 | Hauls differ; three responses replay differently on the player's own run; Anjali answers differently |
| F4 world | 2 | Hana reacts move by move; Anjali acts on the report |
| F5 pace | 2 | 12 to 13 minutes, under the rubric's 15 to 20 |
| F6 replay | 2 | A lost hour invites a second go; unproven |
| O1 method shown | 3 | Player does read, hide, spend, burn |
| O2 reasoning | 3 | Hiding buys the hour; the loud move goes last, and the player learns why by losing to it |
| O3 transfer | 3 | "Report the first odd thing", tied to signs the player made and to the page that asked twice |
| O4 tone | 3 | Hana has a reason for every pause; no blame on any branch |
| A1 correct | 2 | Needs the practitioner sign-off in section 10 |
| A2 safe | 3 | Pattern level; no destructive action in the set |
| P1 practice | 3 | Player rehearses the report, sees what each response stopped, then sorts a different person's inbox with no hints |

Total 34 of 39 (estimate). Twin: unchanged mechanics, so its scores stay as they are today.

## 12. Needs the owner's yes

1. New stage id `play`, shared with ca11 and ca16, with the validator and schema changes in section 8.
2. New engine scene `takeover-clock` (model, UI, tests), and the small flip change so a play episode can show its aftermath.
3. Hana Novak as the person in the attacker moment, so that Ayaan's flip and triage stay as they are. The alternative is to keep Ayaan in both halves and rewrite the shared triage set and the twin to fit, which costs more and re-voices nothing but changes scored content.
4. Hana Novak headshot for the strip, from the awareness cast art.
5. 15 new Anjali clips (voice Kore, already cast).
6. Optional: give the twin the 5a choice over a fixed, authored hour, carried by the practice step inside defend that the ca11 and ca17 plans ask for. Not in this plan's cost.
7. An accuracy reviewer for the action table and the 5a outcomes before content is written.
