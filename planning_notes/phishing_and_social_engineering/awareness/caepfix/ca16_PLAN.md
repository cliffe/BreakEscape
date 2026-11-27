# ca16 Insider risk: episode plan (R2)

Scope: `scenarios/ca16_insider_risk/` (full) and `scenarios/ca16_insider_risk_defend/` (twin). Plan only; nothing is built.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `RUN` = `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js`; `VAL` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca16_insider_risk/scenario.json.erb`; `SD` = `scenarios/ca16_insider_risk_defend/scenario.json.erb`; `INK` = `scenarios/ca16_insider_risk/ink/anjali_rao.ink`; `TS` = `docs/video/scripts/ca16_trailer_script_r2.md`.

Constraint: the trailer (`TS`) is approved, and all of its footage comes from the present episode, recorded before any build. This plan leaves the choice stage, the "A week later" page, the concern form, the inbox and Niamh's beat exactly as they are. Section 7 goes through the trailer beat by beat and names the two things a player will find different from it.

## 1. The lesson

What the player should be able to say afterwards: "My login is my name on the record. An offer gets reported without a reply, because any reply, even 'no', tells them someone is there. I pass on what I saw, not who I think did it."

The episode defines insider risk as harm from people who already have access, mostly by accident, sometimes on purpose. Its three cases are an accident (a borrowed login), a careless favour (a client list sent home) and an offer from outside. This plan keeps that count and that wording everywhere.

## 2. Why the present episode needs a new shape

It runs five choices that nothing connects (`S:453-542`), two different people ask for a login (Reuben on a card, Niamh in the room), and the inbox brief promises "some sign-in prompts" and "a couple of calls" (`S:146`) when the set holds one of each (`S:302`, `S:403`). The player never takes the other side of anything: the outside offer is read twice and its sender stays a name. The flip says "the same message had gone to several people; the one who reported it warned everyone" (`S:668`), and the player is never shown what that looked like from the sender's end.

## 3. The attacker moment: "Who writes back?"

Framing on screen: "That offer came from someone. Take their seat for a minute and see what they were waiting for." It is never called a test, an exercise or an audit.

Placement: after the "A week later" page, before the concern form. The player has just read where a reply led and now sits at the other end of the same message.

Mechanic: **reply board** (new, section 6). The player is the contact behind the handle "Opportunities". There is no clock. The player gets two messages and has to decide who is worth them.

1. **Send.** One button sends the offer, in the inbox's own wording (`S:239`), to eight Quayholt staff. They are numbers 1 to 8, with no names, roles or descriptions. The time shown is 19:42, as in the inbox.
2. **Read the board.** Within about five seconds the eight rows settle. Three show nothing. Three show "Read", with no reply. Number 3 writes "Not interested." Number 5 writes "Who is this?"
3. **Two messages.** A line says "You have time for two more messages." For each, the player picks a person and one of three asks: "Lend me your login for an hour", "Email me the client list", "Just tap Approve when your phone asks". These are the episode's own three requests.
4. **What comes back** depends on who was picked:
   - A silent or "Read" row: nothing. "You can't tell whether they missed it, ignored it or passed it on. Silence gives you nothing to work with."
   - Number 3: "I said no." Then: "Still a reply. You know this number is read and answered, so it stays on your list."
   - Number 5: they write back again, with another question. Nobody on the board ever agrees to anything. Then one line on what that ask was for, different for each:
     - the login: "An hour as them. Whatever you did would be on the record under their name."
     - the client list: "The data walks out by email. No break-in to explain."
     - the tap: "Only worth asking if you already hold their password. The tap is the last lock."
5. **The report lands** after the second message. "Number 7 never answered you. At 19:50 they sent a screenshot to security. At 20:05 a warning went to all staff." All eight rows change to "Warned", and the open conversation goes quiet.
6. **Last card.** "Six people did nothing, and that was fine. Two replied, and that was what you were waiting for. One sent it on without a word back, and that ended it for all eight." Then one sentence that depends on the player's own choice earlier: "Earlier this week you sent that offer to security. From this seat, you were number 7." or "Earlier this week you replied to find out who was behind it. From this seat, you were number 5. It took number 7 to stop it."

Why it is fun. The player reads a board and makes a guess with something riding on it, and a first guess can be wrong because there are two tries. Most players expect the firm "no" to be useless and the question to be harmless; the board says otherwise. The last sentence turns the scene back on the choice they made ten minutes earlier. About 90 seconds, none of it waiting. It is a small moment by design: lighter than a call or a build, and sized to the trailer's constraint.

What it teaches. Why "reply to find out who's behind it" is the wrong move, why a polite refusal is still a reply, and what one report does for seven other people. It asks the player to suspect nobody: the people who replied were curious or annoyed, not crooked, and the scene says so.

Accuracy notes for whoever writes the copy. A report does not block the sender; the offer came on an outside messaging app (`S:569`), which the firm does not control. What a report does is warn staff, which is what the episode already says (`S:254`, `S:668`). The "tap Approve" ask must keep its sentence about the password, since a prompt only helps someone who can already start a sign-in. The scene shows asks and what they are for. It shows no wording that works, no persuasion steps and nobody complying.

Distinct from the other reworked episodes: the helpdesk episode has the player choose when and how many sign-in prompts to send; the after-the-click episode spends an hour of story time on actions; misdirected data marks cells in a file; acceptable use builds a chain of gaps. Here the player reads replies and picks whom to chase, with a budget of two and no timer.

How it feeds the rest. The concern form that follows asks what was offered, where, and who it reached, and the player has just watched it reach eight people. The inbox's first row is the offer again, scored, and its report reply ("your report warned them", `S:254`) now describes something the player has seen. The debrief card "The report you built" gains one sentence saying so.

## 4. The prevention moment

All existing, all kept:

1. **Raise a concern** (concern form, `S:552-616`): the offer, as facts, with no verdict on anyone.
2. **Inbox** (six scored rows, `S:141-430`): the same requests come back, and the offer is reported without a reply.
3. **Keep your login** (Niamh in the room after the kiosk, bark at `S:1013`): Reuben's request from the choice stage, now from someone standing beside the player, with nothing prompting the answer.

Tidy-ups that carry the thread:

- Anjali's welcome gains one sentence after her second line (`INK:58`): "You'll see an accident, a careless favour and an offer from outside." Lines 57 and 60 stay as written.
- Inbox brief (`S:146` and `SD:86`): "some sign-in prompts" and "a couple of calls" become "a sign-in prompt" and "a phone call".
- "Authorised exercise" is reworded in every place it appears: `S:5`, `S:444`, `S:629`, `SD:5`, `SD:423`, `SD:438` and `scenarios/ca16_insider_risk/mission.json:3`. Each becomes a plain statement of place ("You're at Quayholt Insurance, a fictional firm..."). The definition sentence in each stays word for word.
- Debrief cards (`S:656-664`): each of the two Niamh cards gains "Reuben on the card and Niamh just now were the same request."
- Debrief card order: "Three things to keep" (`S:648-649`) moves to last.
- Length: `durationTargetMin` (`S:443`) and `estimated_duration_minutes` (`mission.json:13`) go from 15 to 17. The twin is unchanged at 8.

What this does not cure. The five choices keep their present order and wording because the trailer shows three of them with the "Choice n of 5" counter. Samira, Ross and Craig stay as names the player never meets. Cutting the choice stage to four (accident, favour, offer, rumour) would tighten the episode and is left for a later decision, because it would make the game differ from the trailer's counter.

The twin has no attacker moment. It is the defend-only variant and the engine drops attack stages from it (`EM:234`).

## 5. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt`; Niamh's PC, the cooler and binders stay.
- Anjali Rao (host), Niamh Doherty and Darren Price (ambient).
- Text-only names unchanged. The eight staff in the attacker scene have numbers only.

## 6. Changes, with file pointers

Engine, shared with other episodes (built once, first):

1. **The `play` stage.** One id and one block shape for every reworked episode that has an attacker scene (ca08, ca11, ca16, ca17): `play: { scene, params, landedGlobal? }`, where `scene` is a registered scene type. ca16 leaves `landedGlobal` out: its flip has already run by the time the scene opens, so nothing downstream reads a landed flag, and the shared validator check on that key has to allow its absence when `play` follows `flip`. The work:
   - `EM:36-37`: add the id to `STAGE_IDS` and `ATTACK_STAGES`. Ids not in the list are dropped silently (`EM:233`). An attack stage after the flip has precedent: `mfa` may follow `flip` (`EM:32-33`, `VAL:32`).
   - `EM:692-760` (`childLaunch`): return `{ kind: 'play', sceneType: play.scene, params: play.params }`; null without a block.
   - `RUN:1225-1323`: a new branch in the launch chain, modelled on the choice stage's (`RUN:1276-1288`). It advances only on a finished result. Nothing new is kept in episode state: once the stage has advanced, the existing `stage` and `done` keys (`EM:74`) stop a reopen from replaying it. A scene left part-way restarts from its first screen.
   - `VAL:24`: add the id to `STAGES`. `VAL:39` and `VAL:266-277`: stage orders are a whitelist, so add this episode's order, `brief mistake flip play defend debrief`, and extend the error text at `VAL:249`. Each episode that uses the stage adds its own order here.
   - `VAL:573` and `VAL:580` pick up the id from the lists. Add block checks beside `mistake_checks` (`VAL:737-757`): stage without a block, block without the stage, a block in a defend-only episode, a scene type that is not registered.
   - `scripts/scenario-schema.json`: `play` under the awareness episode.
   - `step-strip.js:14-17`: a default label for the stage. ca16 sets its own with `stepLabels`: "Their seat".

Engine, ca16 only:

2. **Reply board minigame.** New directory `public/break_escape/js/minigames/reply-board/`, a model (pure, no DOM) and a view. Config, all from the scenario: `offer`, `recipients` (count), `rows[{slot, state: "none"|"read"|"reply", text?}]`, `asks[{id, label}]`, `messages` (budget, 2), `outcomes{silent, refused, curious{byAsk}}`, `report{slot, lines[]}`, `youWere{safe: slot, unsafe: slot, lines{}}`, `strings`. One input from the runner: whether the player's unsafe picks included `outside_offer`. The picks themselves are cleared at the flip (`EM:624`, `EM:654`); the recap saved for the debrief survives it (`RUN:1284`, state key `sandbox`) and is the source. The only timed thing is the five-second settle of the board, run through an injected scheduler as the authenticator does (`authenticator/authenticator-minigame.js:44-50`) so tests step it by hand. All text goes in with `textContent`. Register in `minigames/index.js` (imports near `:121-137`, registration in the block at `:197-283`); add both files to the JS test harness copy lists, as `test/js/social-episode-sandbox.test.mjs:25` does for the choice stage.

Tests for both items: unit tests for the model and the stage plumbing, a validator test for the new order and block checks, a focused test scenario, and a live browser proof of the full ca16 path and of a reopen part-way.

Set aside: the access-log minigame, which is built round one anomaly row and reads its data from a room sprite (`log-filter/log-filter-minigame.js:10-27,188`).

Scenario:

- `S:445-451`: stages `brief, mistake, flip, play, defend, debrief`; add the block `play: { scene: "reply-board", params: { ...the config in item 2... } }` and `stepLabels.play`.
- `S:5`, `S:146`, `S:443`, `S:444`, `S:629`, `S:638-665`: the text and number changes in section 4.
- `SD:5`, `SD:86`, `SD:423`, `SD:438`: wording only.
- `scenarios/ca16_insider_risk/mission.json:3`, `:13`: description wording and duration.
- No change to `S:453-542` (choices), `S:552-616` (form), `S:141-430` (inbox rows), `S:666-688` (flip text), Niamh's mappings or the timers.
- Regenerate both dungeon graphs after the scenario edits.

Ink:

- `INK:58-59`: one sentence added between them; lines 57 and 60 untouched.
- `INK:42-48`: two sign-off variants that mention the report (section 8).

## 7. The trailer

Every beat in `TS:36-50`, and whether the built game still shows it:

| # | Trailer beat | Source in the episode | After this plan |
|---|---|---|---|
| 1 | Niamh: "Hang on, my screen's thrown me out." | `S:971` | Same |
| 2 | Title card | trailer card | Not game footage |
| 3 | Definition card | trailer card; words from `S:5`, `S:629`, `S:641`, `INK:57` | Definition sentences kept word for word |
| 4, 5 | Reuben card and pick; "Reuben clicked the wrong shortcut..." | `S:458`, `S:463-465`, `S:672` | Same |
| 6, 7 | Ross card and pick; "The client list sat in a personal inbox..." | `S:509`, `S:519`, `S:680` | Same |
| 8, 9 | Offer card and pick; "A reply drew more pressure..." | `S:492`, `S:496`, `S:668` | Same |
| 4 to 9 | "Choice n of 5" counter, order of choices, "A week later" heading | `episode-runner/consequence-sandbox.js:28,109`; `S:630` | Same |
| 10 | "Raise a concern" launch panel | `S:604-606` | Same panel; **reached one scene later** (change 1) |
| 11 | "Facts, not a verdict" card | trailer card; phrase from `S:629`, `S:649` | Phrase kept in both places |
| 12 | Concern form: What happened and Where groups, the offer's chips | `S:556-570` | Same |
| 13 | Inbox, six rows in order | `S:233-402` | Same rows; only the brief above them is reworded |
| 14 | Niamh: "Could I borrow your login for an hour?" | `S:1013` | Same |
| 15 | Close card | trailer card | Not game footage |

No take changes: every take, including `t04c`, `t04d`, `t05c`, `t05d` and `t09_cases`, is recorded from the present episode before the build.

**What a player will find different from the trailer:**

1. **A scene between "A week later" and "Raise a concern".** The trailer cuts from the offer's outcome straight to the report panel on "Now you report that offer." In the built game the player sits in the sender's seat for 90 seconds first, then reports it. The narrator's line stays true and the scene is an addition, not a contradiction.
2. **The step strip gains one step**, "Their seat", between the flip and "Defend". The strip is visible in the trailer's game footage with the present five steps.

Not visible in the trailer, changed in the game: the brief and scope note lose "authorised exercise" (the trailer never shows the brief, `TS:243`); the inbox brief's counts; the debrief card order and added sentences (the debrief is never on screen).

The trailer's line "Then the same requests come back" stays true: the offer, Reuben's request and Ross's export are still rows 1, 2 and 4.

## 8. New spoken lines (estimate 3)

- Anjali, 3: the added welcome sentence (1) and two sign-off variants that mention the report (2).

Samples: "You'll see an accident, a careless favour and an offer from outside." "One of them told us. That's all it took."

Nothing is spoken inside the attacker scene; it runs in the kiosk, where the host has no voice.

On-screen text to write: the framing line, 2 reply texts, 3 asks, 3 outcome lines for silence and the refusal, 3 for the curious reply, 3 report lines, the last card and its 2 endings. About 20 short lines.

## 9. Risks

- The muddle is eased, not removed, while the trailer pins the choice stage. This is the main limit of the plan.
- The scene shows colleagues replying. The copy must keep them blameless and unnamed, and "you were number 5" must read as recognition, not a telling-off. A dialogue review of the scene's text is part of the build.
- The scene is small. If a playtest finds it flat, the lever is the board (more varied rows), not a clock.
- A new stage and a new minigame for 90 seconds is only worth it because the stage is shared. If the shared stage is not built, this plan needs rethinking, not a private copy.
- The `play` stage and each episode's stage order touch the same lines of `EM` and `VAL` as three other plans. Build the stage once, from one branch, and add each episode's order to the whitelist as it lands.
- Insider recruitment by message is real, and the details (a percentage cut, a handle, mass sending) need a practitioner's read before release.
- Three lines to voice; Anjali's cached welcome lines are untouched.

## 10. Rubric scores (projected from the plan, out of 3; nothing has been played)

| | Score | Why |
|---|---|---|
| F1 hook | 2 | Opens as now, on the brief and five choices |
| F2 challenge | 2 | The choices stay easy; the board and the form need thought |
| F3 agency | 2 | Who to chase and what to ask both change what comes back; the last card answers the player's own earlier choice |
| F4 characters | 2 | Niamh in person; others text |
| F5 pace | 2 | About 17 minutes, no waiting in the new scene |
| F6 replay | 2 | Two messages leave most of the board untried |
| O1 goal and method | 3 | The player sends the offer, reads the board and chases a reply |
| O2 reasoning | 3 | Any reply is a foothold; silence gives nothing; what each ask is for |
| O3 transfer | 3 | Don't reply, screenshot, report; refuse the login |
| O4 tone | 3 | Nobody on the board is blamed or named |
| A1 accuracy | 2 | A report warns, it does not block; pending a practitioner read |
| A2 safe takeaway | 3 | Pattern only; no wording that works, nobody complies |
| P1 practice | 3 | The offer is reported twice after the scene; Niamh's ask is unprompted, both outcomes shown |
| Total | 32 / 39 | |

## 11. Needs the owner's yes

1. **The build itself:** a shared attacker-scene stage plus one new minigame, for a 90 second scene in ca16.
2. **The game will differ from the approved trailer** in the two ways listed in section 7. The trailer is not re-cut.
3. **"Authorised exercise" comes out** of the brief, the scope note, the twin and the mission description. Other Cyber Aware episodes may use the same phrase; say whether this is a course-wide edit.
4. **"You were number 5."** The last card tells a player who chose to reply that they were the opening. Keep, or end on the neutral card for everyone.
5. **The "tap Approve" ask.** It is the least intuitive of the three and needs its password sentence. Keep three asks, or drop to two.
6. **Five choices stay** until a later decision, so the game matches the trailer's "Choice n of 5".
7. **Three new Anjali lines** to voice, and a practitioner read of the scene before release.
