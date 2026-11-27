# ca08 "After the click": episode plan (R1)

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed.

Scope: `scenarios/ca08_after_the_click/` (full, hand-authored) and `scenarios/ca08_after_the_click_defend/` (generated twin). Audience: general staff, no technical background. Target length: 12 minutes full, 6 to 8 minutes twin.

Paths are relative to the repo root; `M/` stands for `public/break_escape/js/minigames/`.

## 1. The lesson

Once someone else is signed in to your account, they hide first and then spend it. What stops them is you telling someone, and the first odd thing is the moment to do it.

What the learner should be able to say afterwards:

1. A stranger in a mailbox reads, hides their tracks, then spends the account: messages in your name, password resets on other systems, files on the shared drive.
2. A quiet password change does not undo it. A mailbox rule and an extra sign-in method stay behind, and the people who got messages "from you" are never warned.
3. So: report the first odd thing, even if it was your own click and even if you are not sure. Change the password on the real site. Leave the device as it is.

The habit line and the Monday card keep their current wording (`scenarios/ca08_after_the_click/scenario.json.erb:118-121`, `:501`).

## 2. What the episode is today, and what goes

Today the attacker half is the course's most common pattern: research pages, then one email filled in from templates (`stages` at `scenario.json.erb:425-432`; eight other episodes use the same pair). The topic is what happens after the click, and the player never sees it happen.

Removed from the full episode:

- the `osint` and `write` stages, `attack.siteIds/accountIds`, `mailClient`, `osint`, `phishTargets` and the `se_intel_quayholt_*` and `phish_takeover_victim_*` globals;
- the task `send_takeover_phish` and its objective `red_team_aim`;
- every "authorised exercise" and "red team" phrase, in the full episode and the twin: `scenario_brief` (`:5`), `:56`, `scopeNote` (`:424`), `strings.brief` (`:491`), the in-world email from "Red team lead" (`:724-730`), task text (`:1236`, `:1240`); twin `:5`, `:369`, `:386`. The framing becomes "see what the person on the other end does".

Kept: the room, the cast, the six-message triage set `e8_used_account` (the scored part, shared with the twin), the debrief, the post-defend step-away with Darren's locked screen, and every global the twin and the reporting read.

## 3. The attacker moment: "The first hour"

**Mechanic: an hour you spend, against someone else's afternoon.** A new small scene, `takeover-clock`. Ayaan Warsame signed in on a fake page at 14:52. The player sits in the stranger's chair with the hour 14:52 to 15:52 laid out as a timeline. Under it runs Ayaan's afternoon: in a claims meeting until 15:20 with his phone face down, then back at his desk. The player picks actions and each one takes its minutes off the hour. Time only moves when an action is placed, so nothing depends on reactions.

The seven actions cost 70 minutes in all, so one or two must be left out:

| Action | Minutes | Leaves a trace Ayaan can see? | What it gets |
|---|---|---|---|
| Read his recent mail | 5 | no | Shows two more actions: the settlement thread and the shared-drive link |
| Add a mailbox rule: replies and security notices skip the inbox | 5 | no | Hides the traces of the four actions below; outlives a password change |
| Reply in the settlement thread with new bank details | 10 | yes: the client's reply | A payment heading to the wrong account |
| Send the sign-in email to his contacts, from him | 10 | yes: "did you mean to send this?" | More accounts |
| Use "forgot password" on another work system | 10 | yes: a reset confirmation | A second system |
| Add your own phone as a sign-in method | 10 | yes: a security notice | A way back in; outlives a password change |
| Copy the claims folder from the shared drive | 20 | no | Client records |

**The rule that makes it a puzzle.** Traces sit unseen until 15:20. Once Ayaan is back he sees them. The first one he sees, he notices: the strip reads "He has noticed something. He has not told anyone." The second one he sees, he rings the service desk, and the hour ends five minutes later with everything unplayed lost. At 15:35 a sign-in prompt he did not start reaches his phone whatever the player does, and that counts as one trace, because a careful stranger still leaves something.

So a player who starts spending straight away is cut off at about 15:25. A player who puts the rule in first hides the mail traces, leaves Ayaan with one odd thing at 15:35, and keeps the full hour. Most players find that on the second action or the second go. Every run reaches an end and shows a tally: messages sent in his name, systems reached, records copied, ways back in, and the time Ayaan rang the desk if he did. One line under the tally says that in real cases this often plays out over days of quiet reading, not one hour.

Ayaan has a headshot on the strip and three short text lines of his own ("Back from the meeting. Forty unread."), not voiced.

**Why it is fun.** There is a best play and it has to be found. The rule costs five minutes that feel wasted until the player sees what it buys. There is more to do than time allows, so two players end with different hauls. And the thing the player is hoping for the whole way through is that Ayaan stays quiet. About three minutes, and a second go is tempting.

**What it shows about the attacker.** Read first, hide second, spend third. Why the hiding comes early: it buys time. Why speed matters: the victim speaking up is the only thing that ends it.

Detail stays at pattern level: action names and outcomes only, no product screens, no steps.

## 4. The prevention moment

**4a. Ayaan's choice (same scene, 1 minute).** The seat flips: "Now you are Ayaan. It is the minute you first noticed." The screen shows the first trace from the player's own run (the client's reply, the colleague's question, the reset confirmation, the security notice or the prompt). Three choices:

- Tell IT now.
- Change my password and say nothing.
- Finish this claim first.

The player's own hour replays with the choice applied:

- Tell IT now: Quayholt's desk signs every session out within minutes. Actions after that never happen. The rule and the added sign-in method are found and removed. Messages already sent stay sent, and each is marked "recipient warned, payment stopped".
- Password only: actions that need the live session stop. The rule and the added sign-in method stay, sent messages stand, and nobody warns the client or the contacts.
- Finish first: the hour lands as the player played it.

The player can switch between the three to compare. Their first pick is recorded for Anjali's dialogue.

**4b. Tell Anjali (in the room, 1 minute).** A world beat after the scene. The kiosk says "Now do it for real: Anjali Rao is over there." The player walks to her. One short conversation with two choices that change what she says:

- how to open: the facts ("I signed in on a page from an email at about ten to three") or the vague version ("my email is being weird");
- whether to say they typed their password.

With the facts she acts at once ("Signing you out everywhere. There is a rule in your mailbox sending replies somewhere else. Gone."). With the vague version she has to ask first and says what the delay cost. If the player's first pick in 4a was not "Tell IT now", she has one extra line about it. Nobody is told off on any branch. Her last line sends the player back to the kiosk.

**Then the existing scored triage** (`e8_used_account`, six messages) as the fresh situation: a colleague's inbox the next day, no hints.

The post-defend step-away with Darren's locked screen stays, and its kiosk copy says it is optional.

## 5. Stage order and timing

`brief` (1 min) → `scene` (4, includes 4a) → world beat: tell Anjali (1) → `flip` (0.5, one screen) → `defend` (4) → optional step-away → `debrief` (1). About 12 minutes.

The flip stays because the validator accepts only stage orders that contain it (`scripts/validate_social/awareness.rb:246-250`, `:262-277`). It is cut to one screen, "What Ayaan could see on a day like this", using the two existing `flipAftermath` items (`:456-483`).

Twin: `brief`, `defend`, `debrief`, with wording changes only. The twin has no attacker half by design, and adding the scene to it is listed as an option for the owner in section 11.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`scenario.json.erb:931-935`). No new room, no new art apart from Ayaan's headshot.
- Anjali Rao (`anjali_rao`, host, voice Kore): briefs, takes the report, closes.
- Darren Price and Niamh Doherty (office-kit ambient): unchanged, including Darren's set piece (`:1119-1161`, `:1271-1290`).
- Ayaan Warsame: on-screen only, headshot and text.
- Objects `training_kiosk`, `kit_cooler`, `kit_ca08_screen`, `kit_ca08_journals` unchanged.

## 7. Changes, with file pointers

Engine:

- **Generic `scene` stage**, the same one the ca11, ca16 and ca17 plans ask for, built once. `M/episode-runner/episode-model.js`: add `scene` to `STAGE_IDS` and `ATTACK_STAGES` (`:36-37`); `childLaunch` (`:698-756`) returns the scene type and params named in the episode's scene block; add its state key to the reserved list (`:73-74`). `M/episode-runner/episode-runner-minigame.js`: launch copy read from the block, next to `STAGE_COPY` (`:103-112`), and a `_launch` case (`:1222` onward) that marks the stage done on a normal close and writes the scene's named result globals.
- **Validator and schema.** `scripts/validate_social/awareness.rb`: `scene` in `STAGES` (`:24`); a new allowed order `brief scene flip defend debrief` beside `MISTAKE_ORDER` (`:39`, `:276`); the same exemption from the `attack` block that a consequence episode has (`:287` onward); checks on the scene block. `scripts/scenario-schema.json`: the block.
- **New scene** `M/takeover-clock/`: `takeover-clock-model.js` (pure rules: minutes, traces, what the rule hides, when Ayaan notices and reports, the replay under each response) and `takeover-clock-minigame.js` on `M/framework/social-overlay.js`. Register in `M/index.js`. Pixel-art UI rules apply. State stored is small and fixed-size: action ids in order, notice time, report time, first response.
- **Tests.** Model tests (every order of actions reaches an end; the two-trace rule; the rule's effect; each response's replay), a runner wiring test for the `scene` stage, the harness copy lists, a small test scenario, and a live browser proof.

World beats need no engine work: one beat per stage is supported (`episode-model.js:84-123`), a beat that resumes needs a `doneGlobal` (`:109`), and ca15 already runs two (`scenarios/ca15_shadow_it/scenario.json.erb:776-797`).

Scenario (`scenarios/ca08_after_the_click/scenario.json.erb`):

- `stages` (`:425-432`) → `brief, scene, flip, defend, debrief`; add the scene block (actions, minutes, traces, Ayaan's schedule and lines, responses); replace `stepAway: true` (`:522`) with a `stepAways` list holding the report beat (`after: "scene"`, `doneGlobal: "kit_ca08_reported"`, `resumeOnDone: true`) and the existing post-defend beat.
- Remove the blocks and phrases listed in section 2; rewrite `strings.brief`, `flipHeading`, `flipIntro`; drop the `flipNoSend`/`flipMissed` family.
- Objectives (`:25-66`): `red_team_aim` → "See the first hour" with task `watch_first_hour`; add task `tell_anjali`. New event mappings go at the end of Anjali's list.
- Globals (`:68-91`): add `kit_ca08_response` (written by the runner from the scene's result) and `kit_ca08_reported`; remove the unused ones.
- Planning fragments `awareness/e8/attack.json` and `full_only.json` updated to match.

Ink (`scenarios/ca08_after_the_click/ink/anjali_rao.ink`): new brief hub, new `report` knot with the branches in 4b, existing post-result lines kept.

Twin: wording only, through `gen_e8_e17_shells.py` and `e8/defend.json`, regenerated into a scratch folder and copied in.

## 8. New spoken lines

Voiced, Anjali only: brief hub 4; report conversation 9 (two openings, two replies to each, one line for the password admission, one line keyed on the first response, close); return-to-kiosk bark 1. Existing Anjali post-result lines and all Darren and Niamh lines keep their cached audio. Everything in the scene is on-screen text. Twin: no new voiced lines.

Estimate for TTS: 14 clips.

## 9. Risks

- The new scene is the largest cost. Sharing the `scene` stage with three other episodes spreads the stage work; the scene itself serves this episode only.
- ca17's plan has the player arrange an attacker's steps into slots. ca08 must read as a clock and a person's afternoon, not as a hand of cards, or the two will feel alike.
- The two-trace rule is a simplification of how people behave. It is deterministic so that the puzzle is fair; the wording says "Ayaan", not "people".
- "Password only" depends on the system. The text says "at Quayholt" and claims only what holds widely.
- The action list must not read as instructions. An accuracy reviewer signs off the wording.
- The triage is still a six-item sort and remains the least novel part.

## 10. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | Clock running and first action placed inside two minutes |
| F2 challenge | 3 | A best play that has to be found; a careless run ends early but still ends |
| F3 agency | 3 | Different hauls; three responses replay differently; Anjali answers differently |
| F4 world | 2 | Anjali acts on the report; Ayaan has a face and a few lines |
| F5 pace | 2 | About 12 minutes, under the rubric's 15 to 20 |
| F6 replay | 2 | The early cut-off invites a second go; unproven |
| O1 method shown | 3 | Player does read, hide, spend |
| O2 reasoning | 3 | Hiding visibly buys the rest of the hour |
| O3 transfer | 3 | "Report the first odd thing", tied to traces the player made |
| O4 tone | 3 | Ayaan is busy, not foolish; no blame on any branch |
| A1 correct | 2 | Needs a practitioner check of the response outcomes |
| A2 safe | 3 | Pattern level; no catastrophic action in the set |
| P1 practice | 3 | Player reports in the room, sees what it stopped, then sorts a fresh inbox |

Total 35 of 39 (estimate). Twin: unchanged mechanics, so its scores stay as they are today.

## 11. Needs the owner's yes

1. New stage id `scene` (shared with ca11, ca16, ca17), with the validator and schema changes in section 7. Fallback if it is refused: a ca08-only stage id `takeover`.
2. New engine scene `takeover-clock` (model, UI, tests).
3. Ayaan Warsame headshot for the strip, from the awareness cast art.
4. 14 new Anjali clips (voice Kore, already cast).
5. Optional: give the twin the 4a choice over a fixed, authored hour (the `scene` stage in a defend-only episode). Not in this plan's cost.
