# ca08 "After the click": episode plan

Status: plan only. Nothing in `scenarios/`, the ink or the engine has been changed.

Scope: `scenarios/ca08_after_the_click/` (full, hand-authored) and `scenarios/ca08_after_the_click_defend/` (generated twin). Audience: general staff, no technical background. Target length: 12 minutes full, 6 to 8 minutes twin.

## 1. The lesson

Once someone else is signed in to your account, they work fast and try to stay quiet. The damage is done in the gap between you noticing something odd and you telling someone.

What the learner should be able to say afterwards:

1. A stranger in a mailbox reads first, then hides their tracks, then spends the account: messages in your name, password resets on other systems, files on the shared drive.
2. A quiet password change does not undo it. A mailbox rule and an extra sign-in method stay behind, and the people who got messages "from you" are never warned.
3. So: report it straight away, even if it was your own click and even if you are not sure. Change the password on the real site. Leave the device as it is.

The habit line and the Monday card keep their current wording (`scenario.json.erb:118-121`, `:501`).

## 2. What the episode is today, and what goes

Today the attacker half is the course's most common pattern: research pages, then fill in one email from templates (`stages` at `scenario.json.erb:425-432`; the same osint + mail pair drives eleven other episodes). The email is close to single-answer and the "click" itself is a read-only page. The topic is what happens after the click, and the player never sees it happen.

Removed from the full episode:

- the `osint` and `write` stages, `attack.siteIds/accountIds`, `mailClient`, `osint`, `phishTargets` and the `se_intel_quayholt_*` and `phish_takeover_victim_*` globals;
- the task `send_takeover_phish` and its objective `red_team_aim`;
- all "authorised exercise" and "red team" wording, in both the full episode and the twin (`strings.brief`, `scopeNote`; twin `scenario.json.erb:369`, `:386`). The new framing is "see what the person on the other end does".

Kept: the room, the cast, the six-message triage set `e8_used_account` (the scored part, shared with the twin), the debrief, the post-defend step-away with Darren's locked screen, and every global the twin and the reporting read.

## 3. The attacker moment: "The first hour"

**Mechanic: a turn-based clock you spend.** A new small scene, `takeover-clock`. Ayaan signed in on a fake page at 14:52. The player sits in the stranger's chair with one hour on the clock, 14:52 to 15:52, and a hand of action cards. Each card costs minutes, is marked quiet or loud, and shows what it gets. The clock only moves when a card is played, so there is no reaction-time pressure.

The cards (costs add up to about 100 minutes, so the player cannot do everything):

| Card | Cost | Noise | What it gets |
|---|---|---|---|
| Read his recent mail | 5 | quiet | Turns over two more cards: the settlement thread and the shared-drive link |
| Add a mailbox rule: replies and security notices skip the inbox | 5 | quiet | Later mail cards become quiet; stays in place after a password change |
| Reply in the settlement thread with new bank details | 10 | loud | A payment heading to the wrong account |
| Send the sign-in email to his contacts, from him | 10 | loud | More accounts; a colleague replies "did you mean to send this?" |
| Use "forgot password" on another work system | 10 | loud | A second system; a reset confirmation lands in the mailbox |
| Add your own phone as a sign-in method | 10 | loud | A way back in; stays in place after a password change |
| Copy the claims folder from the shared drive | 20 | quiet | Client records |
| Lock the shared drive and leave a note | 20 | loud | Needs the copy first; the whole team loses the drive |

A strip along the top shows Ayaan: "In a claims meeting until 15:20, phone face down", then "Back at his desk". Loud cards leave a trace he can see once he is back, unless the mailbox rule went in first. When a trace is seen the strip changes to "He has noticed something. He has not told anyone." and the clock keeps running. If the player stays quiet throughout, Ayaan still notices at 15:35 (a sign-in prompt he did not start), because a careful stranger still leaves something.

The run ends at 15:52 with a tally: messages sent in his name, systems reached, records copied, ways back in.

**Why it is fun.** It is a small planning puzzle with a discovery in it: the rule card is cheap and makes everything after it quieter, and most players find that on their own. There are more good cards than minutes, so two players end with different hauls. The "he has noticed, and he is still not telling anyone" line turns the lesson into something the player is rooting against. It takes about three minutes.

**What it shows about the attacker.** Read first, hide second, spend third (goal and steps). Why the rule comes early (staying unseen buys time). Why speed matters (the only thing that ends the hour is the victim speaking up).

Detail stays at pattern level: card names and outcomes only, no screens of real products, no steps.

## 4. The prevention moment

Two beats, both in the player's hands.

**4a. Ayaan's choice (in the same scene, 1 minute).** The seat flips: "Now you are Ayaan. It is the minute you noticed." The screen shows the one trace the player's own run left (their sent reply, the colleague's question, the reset confirmation, or the prompt). Three choices:

- Report it now.
- Change my password and say nothing.
- Finish this claim first.

The player's own hour then replays as a timeline with the choice applied:

- Report now: every card after notice-time plus three minutes is struck out, and the rule and the extra sign-in method are removed. The tally shrinks in front of them.
- Password only: cards that need the live session stop, but the rule and the added sign-in method stay, sent messages stand, and nobody warns the client or the contacts.
- Finish first: the whole hour lands.

The player can flip between the three to compare before moving on. Whatever they chose first is recorded in `kit_ca08_response` for Anjali's dialogue.

**4b. Tell Anjali (in the room, 1.5 minutes).** A world beat after the scene (`stepAways`, `after: "takeover"`; the engine supports beats after any stage, `episode-model.js:84-123`, and ca15 already uses one). The kiosk says "Now do it for real: Anjali Rao is over there." The player walks to her and reports in a short person-chat. Two real choices: what to say first (the facts: "I signed in on a page from an email at about ten to three", against a vague "my email is being weird"), and whether to own up to having typed the password. Anjali's replies differ: with the facts she acts at once ("Signing you out everywhere. There is a rule in your mailbox sending replies somewhere else. Gone."); with the vague version she has to ask three questions first and says the time it cost. Nobody is told off on any branch. Her last line sends the player back to the kiosk.

Then the existing scored triage (`e8_used_account`, six messages) plays as the fresh-situation practice: a colleague's inbox the next day, no hints.

## 5. Stage order and timing

`brief` (1 min) → `takeover` (4 min, includes 4a) → world beat: report to Anjali (1.5) → `flip` (0.5; the existing `flipAftermath` page cut to one screen, "What Ayaan could see") → `defend` (4) → existing step-away (optional) → `debrief` (1). About 12 minutes.

Twin: `brief`, `defend`, `debrief`, unchanged apart from wording.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt` (`scenario.json.erb:931-935`). No new room, no new art.
- Anjali Rao (`anjali_rao`, host, voice Kore): briefs, takes the report, closes.
- Darren Price and Niamh Doherty (office-kit ambient): unchanged, including Darren's locked-screen set piece after defend (`:1119-1161`, `:1271-1290`).
- Ayaan Warsame and Reuben stay off-stage as data.
- Objects: `training_kiosk`, `kit_cooler`, `kit_ca08_screen`, `kit_ca08_journals` unchanged.

## 7. Changes, with file pointers

Engine (needs the owner's approval; shared by all CA episodes):

- New scene `public/break_escape/js/minigames/takeover-clock/` (`takeover-clock-model.js` pure rules: clock, noise, notice time, replay under each response; `takeover-clock-minigame.js` on `framework/social-overlay.js`). Register in `minigames/index.js`. Pixel-art UI rules apply.
- `episode-runner/episode-model.js`: add `takeover` to `STAGE_IDS` and `ATTACK_STAGES` (`:36-37`), a `childLaunch` case reading `episode.takeover` (`:698-756`), and `takeover` to the reserved state keys (`:73-74`). State stored is small and fixed-size: card ids played, notice time, response.
- `episode-runner/episode-runner-minigame.js`: `STAGE_COPY` entry (`:103-112`) and a `_launch` case (`:1222` onward).
- `scripts/scenario-schema.json` and `scripts/validate_social/`: the `takeover` block (cards, costs, noise, requires, persists, schedule, responses) and stage-order lint.
- Tests: `test/js/social-takeover-clock*.test.mjs` (model: every card order reaches an end; notice time; each response's replay), a runner wiring test, the harness copy lists, and a small test scenario for live proof.

Scenario (`scenarios/ca08_after_the_click/scenario.json.erb`):

- `awarenessEpisode.stages` (`:425-432`) → `brief, takeover, flip, defend, debrief`; add the `takeover` block; add `stepAways` with the report beat and keep the post-defend beat.
- Remove the blocks listed in section 2; trim `flipAftermath` (`:456-483`); rewrite `strings.brief`, `flipHeading`, `flipIntro`; drop the `flipNoSend/flipMissed` family, which no longer applies.
- Objectives (`:25-66`): `red_team_aim` → "See the first hour" with task `watch_first_hour`; add task `tell_anjali`. Event mappings are appended at the end of Anjali's list, never inserted.
- Globals (`:68-91`): add `kit_ca08_response`, `kit_ca08_reported`; remove the unused ones.
- Planning fragments `awareness/e8/attack.json` and `full_only.json` updated to match; `office_kits/episodes.json` row stays `handAuthored`.

Ink (`scenarios/ca08_after_the_click/ink/anjali_rao.ink`): new brief hub, new `report` knot with the branches in 4b, existing post-result lines kept. Fix the stale sprite note in the header.

Twin: wording only, through `gen_e8_e17_shells.py` and `e8/defend.json`, regenerated into a scratch folder and copied in.

## 8. New spoken lines

Voiced, Anjali only: brief hub 5, report conversation 13 (two openings, two follow-ups, three response-dependent replies, close), return-to-kiosk bark 1. About 19 new lines. Four existing Anjali post-result lines and all Darren and Niamh lines are unchanged and keep their cached audio. Card text, Ayaan's strip and the timeline are on-screen text, not voiced. Twin: no new voiced lines.

Estimate for TTS: 19 clips.

## 9. Risks

- A new scene is the largest cost here. It is data-driven and could serve another episode, but it is engine work and needs approval.
- The validator may require `flip` in a full episode; the plan keeps a one-screen flip for that reason.
- "Password only" depends on how a real system behaves. The text says "at Quayholt" and claims only what holds widely: rules and added sign-in methods outlive a password change.
- The card list must not read as instructions. Keep it to names and outcomes; an accuracy reviewer signs off the wording.
- Two walks away from the kiosk (report beat, then Darren's set piece) may feel like one too many. If playtests say so, the post-defend beat goes.
- The triage is still a six-item sort. It is shorter relative to the whole and now sorts traces the player has just produced, but it remains the least novel part.

## 10. Rubric scores (plan-stage estimates, to be replaced by playtest evidence)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | Clock running and first card played inside the first two minutes |
| F2 challenge | 3 | Budget puzzle, one discovery, always a next move |
| F3 agency | 3 | Different hauls; three responses replay differently; Anjali answers differently |
| F4 world | 2 | Anjali acts on the report; Ayaan is a status strip, not a person |
| F5 pace | 3 | About 12 minutes, five short parts |
| F6 replay | 2 | The hour invites a second go; unproven |
| O1 method shown | 3 | Player does read, hide, spend |
| O2 reasoning | 3 | Why quiet, why fast, what ends it |
| O3 transfer | 3 | "Report the minute it looks odd", tied to visible traces |
| O4 tone | 3 | Ayaan is busy, not foolish; no blame on any branch |
| A1 correct | 2 | Needs a practitioner check of the password-only claim |
| A2 safe | 2 | Pattern level; card wording needs sign-off |
| P1 practice | 3 | Player reports in the world, sees the tally shrink, then sorts a fresh inbox |

Total 35 of 39 (estimate). Twin: unchanged mechanics, so its scores stay as they are today.
