# ca08 "After the click": plan review R2

Reviewed: `caepfix/ca08_PLAN.md` (R1 version) against the owner's brief (teach something; a short, fun attacker moment with a mechanic no other episode has; then a prevention the player puts into effect; general audience, never an audit or authorised test), the sibling plans for ca03, ca11, ca16 and ca17, and the scenario and engine files the plan cites.

Counts: 1 Blocker, 7 Major, 8 minor.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `FV` = `.../episode-runner/flip-view.js`; `AV` = `scripts/validate_social/awareness.rb`; `SC` = `scenarios/ca08_after_the_click/scenario.json.erb`.

## Engine and file claims, opened one by one

| Plan claim | Result |
|---|---|
| `STAGE_IDS`, `ATTACK_STAGES` at `EM:36-37` | Correct. |
| Reserved state keys at `EM:73-74` | Correct. |
| `childLaunch` at `EM:698-756` | Correct. |
| `STAGE_COPY` at `ER:103-112`, `_launch` from `ER:1222` | Correct. |
| One world beat per stage, `EM:84-123`; resume needs `doneGlobal`, `EM:109` | Correct (`afters.has(b.after)` at `EM:107`). |
| ca15 runs two beats, `scenarios/ca15_shadow_it/scenario.json.erb:776-797` | Correct. |
| Validator `STAGES` at `AV:24`; `MISTAKE_ORDER` at `AV:39`; orders at `AV:262-277` | Correct. Every allowed full order contains `flip`. |
| "The same exemption from the `attack` block that a consequence episode has (`AV:287` onward)" | Wrong place. The exemption is at `AV:71` through `attack_artefact_stage?` (`AV:151-156`), which reads `ATTACK_ARTEFACT_STAGES` (`AV:44`). A new stage left out of that list is exempt with no further change. `AV:292` is the lint itself. |
| Flip "cut to one screen using the two existing `flipAftermath` items" | Does not work today. See B1. |
| Scenario pointers `SC:5`, `:25-66`, `:68-91`, `:118-121`, `:424`, `:425-432`, `:456-483`, `:491`, `:501`, `:522`, `:724-730`, `:931-935`, `:1236`, `:1240`; twin `:5`, `:369`, `:386` | Correct. |
| "The generic `scene` stage, the same one the ca11, ca16 and ca17 plans ask for" | Wrong. See M5. |
| "Every 'authorised exercise' and 'red team' phrase" is listed | Incomplete. See M7. |

## Blocker

**B1. The flip would say there is nothing to show.** The plan removes the `write` stage and the `flipNoSend` strings, then relies on the flip showing the two `flipAftermath` items. The aftermath is only drawn when a message, page or landed guess exists: `ER:1026` builds it only `if (message || page)`, and `FV:331` draws it only for `hasMessage || hasPage || hasGuess`. With no `sent` record the view falls to `flipNoSend`, whose default text is "You did not send a message this time, so there is nothing to flip" (`FV:62`), under the "Nothing to replay this time" heading. The guesser solved the same problem with its own branch (`ER:992-1000`, `FV:242-246`). The plan lists no flip work at all. Fix: a branch for the new stage in `_flipProps` and `renderFlipView`, with its own intro string, and tests for it.

## Major

**M1. The scene contradicts the triage and the flip that the plan keeps.** The plan calls the triage "a colleague's inbox the next day". The set says "You're covering Ayaan's inbox after the click" (`SC:172`) and its items are timed the same afternoon: a sign-in prompt at 15:02 (`SC:222`), a password-change notice at 15:05 (`SC:299`), the settlement email at 15:08 (`SC:252`), a locked-files page at 15:40 (`SC:359`). The flip aftermath repeats the 15:08 email (`SC:467`). In the scene the player has just decided what happened in Ayaan's account between 14:52 and 15:52, at times of their own choosing, possibly behind a rule that hides those very notices, and with no file-locking action. So the next two screens tell the player their own run did not happen. The set is shared with the twin, so it cannot simply be rewritten. Fix: the scene's person is a second Quayholt claims handler caught by the same page (Hana Novak is already in the brand set, `BRAND_SET.md:210`). The flip then reads "the same page caught Ayaan", and the triage is Ayaan's inbox with no changes. It also becomes a real fresh situation, which the P1 score needs.

**M2. As written it is not clearly a different mechanic from ca17, and the puzzle is one move deep.** ca17: pick attacker step cards, drag them to slots, press Run, watch a line per link, then the seat turns and the player takes one card back and the run replays. ca08 R1: pick attacker actions, "place" them on a timeline, watch what the victim sees, then the seat turns and the run replays under a response. Same four beats. The plan's own risk note asks for it to "read as a clock, not a hand of cards" and gives the builder nothing to make that true; "Time only moves when an action is placed" points the other way.

The depth problem: the only discovery is "rule first". After that every trace is hidden, the victim cannot react, and what is left is fitting 60 minutes of actions into 50, which means leaving out any one ten-minute action. The plan says the player hopes all the way through that Ayaan stays quiet; after the second action there is nothing to hope for.

Sharper split, proposed:

- ca17 stays a combination puzzle: order does not matter, nothing happens until Run, the thinking is "which three things fit together".
- ca08 becomes turn-by-turn against a person. One action at a time, taken for good, the clock advances, and the victim's strip reacts before the next choice. No slots, no drag, no Run button. The timeline is a log that fills in behind the player.
- Give ca08 a second decision after the rule: the rule hides mail only. Sending the sign-in email to her contacts brings a colleague to her desk, which no rule hides, so that action burns the account whenever it is played. "Quiet first, loud last" is then the best play, and what to leave out is a real choice because the actions pay off differently under each response in the prevention half.
- The turn differs too: ca17 removes a precondition; ca08 picks a response at a moment in time.

**M3. The "reports at the second trace" rule has four faults.**

1. The forced prompt at 15:35 is contrived. A stranger using a session that is already signed in does not cause a prompt on the victim's phone, and "a careful stranger still leaves something" is an assertion, not a cause. Players will ask what they did to cause it.
2. The better the player plays, the less reporting appears to do. Best play leaves one trace at 15:35 with 17 minutes left, so "Tell IT now" in 4a stops almost nothing that the tally counts. The episode's lesson then rests on small print.
3. A run that was cut off makes 4a incoherent. Ayaan already rang the desk at his second trace, so "Finish this claim first: the hour lands as the player played it" includes the call he supposedly did not make. When both traces are seen at 15:20, "the minute you first noticed" and the minute he rang are the same minute.
4. It shows a colleague who always ignores the first sign, with no reason given, in an episode whose lesson is "report the first odd thing". Deterministic is right (the 4a replay and the model tests need it, and nothing should be random at run time), but the count needs a reason on screen and a second input.

Fix, kept deterministic: show the state as two pips on the victim's strip. An odd email she sees is one pip, with her reason in her own words ("Probably the sign-on move. Claim first."). A second odd thing, or a colleague asking her face to face, and she rings. Drop the forced prompt. Every run still has a first odd thing, because the sign-in page asked her twice at 14:52; that is the anchor for 4a when the pips never moved, and it is the lesson's "even if it was your own click". In 4a compare the three responses from the first-pip moment and label the "as it went" column with her call if she made one. Add a model test that "tell IT now" is never worse than "password only", which is never worse than "carry on", and that telling always warns people the other two leave unwarned.

**M4. Three outcome claims a practitioner would object to.**

- "Recipient warned, payment stopped" for every sent message. A warning stops a payment only if it arrives before the money moves; after that a recall is a request to a bank and often fails. Say what the desk does (rings the client) and make the result depend on when.
- "Password only: actions that need the live session stop." Whether a password change ends other sessions depends on the system, and the plan's own table says the added sign-in method is "a way back in". The honest and more useful version: the session drops, and if the phone was added the stranger is back in minutes later through "forgot password".
- The forced prompt (M3.1).

The read, hide, spend order, the rule that outlives a password change, the reset through the mailbox and the one-hour compression with its caveat line all match published account-takeover write-ups at pattern level. One addition from those cases: the mass send from the taken account is normally the last act because it is the noisy one. The R1 action table prices it the same as the quiet ones.

**M5. The shared stage is named differently in the plans it claims to share with.** ca11 (`ca11_PLAN.md:65`) and ca16 (`ca16_PLAN.md:67`) call the stage `play`. ca17's default option adds no stage; it uses a practice step inside defend, and mentions `play` only under its option B (`ca17_PLAN.md:83`). ca08 alone says `scene`, and its owner item 1 asks for a yes to `scene` "shared with ca11, ca16, ca17". Built as written there would be two stage ids for one idea. Use `play`, and say which episode builds it first.

**M6. The prevention moment in the room has the wrong speaker and easy choices.** In 4a the player is Ayaan. In 4b the player, as themselves, tells Anjali "I signed in on a page from an email at about ten to three", which they did not. The two choices (facts or "my email is being weird"; admit the password or not) have an obvious right answer straight after a screen that showed reporting wins. And the third part of the lesson, "leave the device as it is", is never practised or shown anywhere in the plan. Fix: Anjali frames it as a rehearsal ("Say it to me the way she should have"), and the choices carry a real pull: the embarrassed opening, the hedge about the password, and "I shut the laptop down to be safe".

**M7. The framing sweep misses the first text a player reads.** `scenarios/ca08_after_the_click/mission.json:3` says "On an authorised exercise at Quayholt Insurance ... you first play the attacker: research a colleague and send one email". It is not in the plan's list and would describe an episode that no longer exists. `scopeNote` is drawn on the brief screen (`ER:848`, `ER:869`), so it needs new wording, not only the phrase removed. The validator does not require `scopeNote`, so it can also go.

## Minor

- m1. "A second go is tempting", but the plan does not say which run feeds 4a, the tally or Anjali's line. Say the run on screen when the player takes the victim's seat.
- m2. Closing the scene part-way is not specified. The guesser and sandbox advance only on `result.finished` (`ER:1271`, `ER:1281`); do the same.
- m3. `durationTargetMin` is 15 (`SC:423`); the plan's target is 12.
- m4. `kit_ca08_response` "written by the runner". The existing pattern is the scene writing its own named global on a normal close (`password-guesser-minigame.js:226-233`). Either works; pick one and test it.
- m5. The tally is a score for harm done to a named colleague. Keep it, since it is the fun, but label it as the stranger's count and show the same list being undone in 4a.
- m6. The `kit_attack_done` mapping at `SC:1011-1017` keys on the defend stage starting, so it survives the stage change. Worth one line in the plan so nobody "fixes" it.
- m7. TTS count is right for the lines listed (4 + 9 + 1), but M6 adds lines.
- m8. Cost against value: the scene serves one episode. The twin option in the owner list would double its use, and ca11 and ca17 already ask for a practice step inside defend that could carry it. Cost it.

## Rubric (R1 plan as written, my scores against the plan's)

| | Plan | Mine | Why |
|---|---|---|---|
| F1 hook | 3 | 3 | First action inside two minutes. |
| F2 challenge | 3 | 2 | One discovery, then arithmetic; 4b choices obvious. |
| F3 agency | 3 | 2 | Hauls differ by which ten-minute action is dropped, and little else. |
| F4 world | 2 | 2 | |
| F5 pace | 2 | 2 | |
| F6 replay | 2 | 2 | |
| O1 method shown | 3 | 3 | |
| O2 reasoning | 3 | 3 | |
| O3 transfer | 3 | 2 | Best attacker play makes reporting look late (M3.2); wrong speaker in 4b. |
| O4 tone | 3 | 2 | Colleague ignores the first sign with no reason given. |
| A1 correct | 2 | 1 | M4, and the triage contradiction. |
| A2 safe | 3 | 3 | Pattern level. |
| P1 practice | 3 | 2 | The "fresh" triage is the same account and the same traces. |

Total 29 of 39 against the plan's 35. Above the 26 release bar, but A1 below 3 fails the bar's accuracy condition until a practitioner signs the outcome wording.

## Length, buildability, cost

Length is fine at about 12 minutes; the rubric's 15 to 20 is a ceiling here, not a target. Buildability is fine once B1 and M5 are fixed: the model is small enough to test every order of actions. The scene is the largest cost of any of the five plans except ca03's phone work, and it is the only one with no reuse; the redesign in M2 and M3 does not add UI, it changes the rules inside the model.
