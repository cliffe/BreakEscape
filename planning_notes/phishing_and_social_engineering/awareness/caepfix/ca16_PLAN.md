# ca16 Insider risk: episode plan

Scope: `scenarios/ca16_insider_risk/` (full) and `scenarios/ca16_insider_risk_defend/` (twin). Plan only; nothing is built.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `RUN` = `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js`; `VAL` = `scripts/validate_social/awareness.rb`; `SCH` = `scripts/scenario-schema.json`; `S` = `scenarios/ca16_insider_risk/scenario.json.erb`; `SD` = `scenarios/ca16_insider_risk_defend/scenario.json.erb`; `INK` = `scenarios/ca16_insider_risk/ink/anjali_rao.ink`; `TS` = `docs/video/scripts/ca16_trailer_script_r2.md`.

Constraint: the trailer (`TS`) is approved, and all of its footage comes from the present episode, recorded before any build. This plan leaves the choice stage, the "A week later" page, the concern form, the inbox and Niamh's beat exactly as they are. Section 7 goes through the trailer beat by beat and names the two things a player will find different from it.

## 1. The lesson

What the player should be able to say afterwards: "My login is my name on the record. An offer gets reported without a reply, because any reply, even 'no', tells them someone is there. I pass on what I saw, not who I think did it."

The episode defines insider risk as harm from people who already have access, mostly by accident, sometimes on purpose. Its three cases are an accident (a borrowed login), a careless favour (a client list sent home) and an offer from outside. This plan keeps that count and that wording everywhere.

The player takes both sides: the sender of the offer for about 90 seconds, then the member of staff who reports it, sorts the week's messages and is asked for a login in person.

## 2. Why the present episode needs a new shape

It runs five choices that nothing connects (`S:453-542`), two different people ask for a login (Reuben on a card, Niamh in the room), and the inbox brief promises "some sign-in prompts" and "a couple of calls" (`S:146`) when the set holds one of each (`S:302`, `S:403`). The player never takes the other side of anything: the outside offer is read twice and its sender stays a name. The flip says "the same message had gone to several people; the one who reported it warned everyone" (`S:668`), and the player is never shown what that looked like from the sender's end.

## 3. The attacker moment: "Who writes back?"

Placement: after the "A week later" page, before the concern form. The player has just read where a reply led and now sits at the other end of the same message.

Launch panel (the kiosk panel that opens the scene). Heading: "Their seat". Text: "That offer came from someone. Take their seat for a minute and see what they were waiting for." Button: "Take the seat". The scene is never called a test, an exercise or an audit, here or anywhere else.

Mechanic: **reply board** (new, section 6). The player is the contact behind the handle "Opportunities". Nothing in the scene is timed and nothing waits. The player gets two follow-up messages and has to decide who is worth them.

1. **Send.** One button sends the offer, in the inbox's own wording (`S:239`), to eight Quayholt staff. They are numbers 1 to 8, with no names, roles or descriptions.
2. **Read the board.** The eight rows appear on that press. Three show nothing. Three show "Read", with no reply. Number 3 has written "Not interested." Number 5 has written "Who is this?"
3. **Two messages.** A line says "You get two more messages." For each, the player picks a person and one of three asks: "Lend me your login for an hour", "Email me the client list", "Just tap Approve when your phone asks". These are the episode's own three requests. The same person may be picked twice.
4. **What comes back** depends on who was picked:
   - A silent or "Read" row: nothing. "You can't tell whether they missed it, ignored it or passed it on. Silence gives you nothing to work with."
   - Number 3: "I said no." Then: "Still a reply. You know this number is read and answered, so it stays on your list." A second message to number 3 gets no answer.
   - Number 5: a question back ("Why me?"; on a second message, "How did you get this number?"). Nobody on the board ever agrees to anything.
   - After any reply, from number 3 or number 5, one line on what that ask was for:
     - the login: "An hour as them. Whatever you did would be on the record under their name."
     - the client list: "The data walks out by email. No break-in to explain."
     - the tap: "Only worth asking if you already hold their password. The tap is the last lock."
5. **The board goes quiet.** After the second message: "Nothing more comes back. Not from number 5, not from anyone. From this seat you can't see why." One button: "See what happened".
6. **What you couldn't see.** A card under that heading, marked as the firm's side: "Number 7 never answered you. At 19:50 they sent a screenshot to security. By eight the next morning a warning had gone to all staff." On this card only, the eight rows show "Warned".
7. **Last card.** "Five people did nothing, and that was fine. Two replied, and a reply was what you were waiting for. One passed it on without a word back, and after that nobody on the list wrote to you again." A player who never got a reply also sees the three "what this ask was for" lines here. Then one sentence that depends on the player's own choice earlier: "Earlier this week you sent that offer to security. From this seat, you were number 7." or "Earlier this week you replied to find out who was behind it. From this seat, you were number 5. It took number 7 to stop the replies." If the earlier choice cannot be read (section 6, item 2), the card ends before this sentence.

Why it is fun. The player reads a board and makes a guess with something riding on it, and a first guess can be wrong because there are two tries. Most players expect the firm "no" to be useless and the question to be harmless; the board says otherwise. Then the board dies on them with no explanation, and the reason turns out to be the one row they could do nothing with. The last sentence turns the scene back on the choice they made ten minutes earlier. About 90 seconds. It is a small moment by design: lighter than a call or a build, and sized to the trailer's constraint.

What it teaches. Why "reply to find out who's behind it" is the wrong move, why a polite refusal is still a reply, and what one report does for seven other people. It asks the player to suspect nobody: the people who replied were curious or annoyed, not crooked, and the scene says so.

Accuracy notes for whoever writes the copy.
- A report does not block the sender, and a warning does not stop anyone replying. The offer came on an outside messaging app (`S:569`), which the firm does not control. What a report does is warn staff, which is what the episode already says (`S:254`, `S:668`). The scene claims only that the replies stopped.
- The sender never sees the report or the warning. Steps 5 and 6 keep the two views apart: first what the seat shows, then what it could not.
- The "tap Approve" ask must keep its sentence about the password, since a prompt only helps someone who can already start a sign-in.
- The scene shows asks and what they are for. It shows no wording that works, no persuasion steps and nobody complying.
- The offer time is the inbox's own: 19:42 there (`S:238`) and in the concern form (`S:564`). The card adds the screenshot at 19:50 and a warning "by eight the next morning", as plain facts; nothing counts down. The warning is placed the next morning because most firms would not warn all staff within the half hour (practitioner read). If CA0 prefers the evening, the card says "That evening, the on-call security lead sent a warning to all staff", with no minute given.

Distinct from the other reworked episodes: the helpdesk episode (ca03) is a live voiced call where the player looks answers up while someone holds, with a smaller beat on when to send sign-in prompts; after the click (ca08) is one move at a time against an in-story hour; misdirected data (ca11) marks cells in a sheet; acceptable use (ca17) is a desktop to explore with no order. Here the player reads replies and picks whom to chase, with a budget of two and no clock.

How it feeds the rest. The concern form that follows asks what was offered, where, and who it reached, and the player has just watched it reach eight people. The inbox's first row is the offer again, scored, and its report reply ("your report warned them", `S:254`) now describes something the player has seen. The debrief card "The report you built" gains one sentence saying so.

## 4. The prevention moment

All existing, all kept:

1. **Raise a concern** (concern form, `S:552-616`): the offer, as facts, with no verdict on anyone.
2. **Inbox** (six scored rows, `S:141-430`): the same requests come back, and the offer is reported without a reply.
3. **Keep your login** (Niamh in the room after the kiosk, bark at `S:1013`): Reuben's request from the choice stage, now from someone standing beside the player, with nothing prompting the answer.

Tidy-ups that carry the thread:

- Anjali's welcome gains one sentence between `INK:58` and `INK:59`: "You'll see an accident, a careless favour and an offer from outside." Lines 57 to 60 stay as written.
- Inbox brief (`S:146` and `SD:86`): "some sign-in prompts" and "a couple of calls" become "a sign-in prompt" and "a phone call".
- "Authorised exercise" (`S:5`, `S:444`, `S:629`, `SD:5`, `SD:423`, `SD:438`, `scenarios/ca16_insider_risk/mission.json:3`) is not reworded: the owner ruled (s3) that it may stay in the scenario where designed. It stays out of the trailer, which never shows the brief or scope note (`TS:243`). "Audit" at `INK:48`, `SD:465` and in the twin's ink means the access log inside the story and stays.
- Mission description (`mission.json:3`): the list of what the player does gains the scene: "...then see where each led, and take the seat of the person who sent the offer. Then you report it, sort a short set of messages...". The kiosk's observation text (`S:1124`) gains the same step; its wording is otherwise unchanged.
- Debrief cards (`S:656-664`): each of the two Niamh cards gains "Reuben on the card and Niamh just now were the same request."
- Debrief, "The report you built" card gains one clause: "It came to their own phone, after hours. They reported it anyway." (practitioner read, minor 2: staff often think an approach on a personal phone is not work's business).
- Debrief, "Three things to keep" (`S:648-649`): "Offers get reported: don't reply, screenshot and send it on" becomes "...don't reply, screenshot, report it, then block." (practitioner read, minor 3: blocking first loses the evidence).
- **Safe-pick montage lines show someone who chose the other way** (`flipMontageByChoice`, `S:666-688`, safe options only; the unsafe-pick lines the trailer films stay word for word). Each becomes one sentence on what happened to a colleague who took the other route, then one on the learner's route. Text only: four montage strings in `S`, unvoiced kiosk text, no engine change, no art, nothing in the twin (it has no `mistake` stage). Drafts, for dialogue review:
  - `outside_offer.report`: "Someone else on that list replied to find out who was behind it. That night their phone filled with sign-in prompts. You sent yours to security without a word back, and your report is what warned everyone."
  - `shared_login.service_desk`: "On another floor, someone locked out that morning was let in under a team-mate's login. He opened the HR drive by mistake, and the record said she had. Your way, the service desk reset Reuben's in minutes."
  - `rumour.route`: "Someone else at that table passed Craig's theory on. It reached Samira, and it wasn't true. You pointed him to the right person, and it went no further through you."
  - `leaver_favour.handover`: "In another team, a leaver asked the same favour and got it: his accounts went to a personal inbox, outside the firm's protection. Your handover for Ross went through his manager and stayed in the shared place."
  - `samira.kind`: kept as it is. It already shows what good looks like, and a "someone confronted her" line would put blame on an unnamed colleague for no gain.
  No line names Niamh, Darren or Anjali, and no colleague is called careless. The no-blame line on the montage page stays. The offer's colleague stays unnamed, which matches the board's rule that nobody who replied is named. The last card's "From this seat, you were number 5." is unchanged; dialogue review checks it reads as recognition.
- Debrief card order: "Three things to keep" (`S:648-649`) moves to last.
- Length: `durationTargetMin` (`S:443`) and `estimated_duration_minutes` (`mission.json:13`) go from 15 to 17, and "about 15 minutes" in the description follows. The twin is unchanged at 8.

What this does not cure. The five choices keep their present order and wording because the trailer shows three of them with the "Choice n of 5" counter. Samira, Ross and Craig stay as names the player never meets. Cutting the choice stage to four (accident, favour, offer, rumour) would tighten the episode and is left for a later decision, because it would make the game differ from the trailer's counter.

The twin has no attacker moment. It is the defend-only variant and the engine drops attack stages from it (`EM:234`).

## 5. Cast and rooms reused

- Room `training_room`, type `room_aw_quayholt`; Niamh's PC, the cooler and binders stay.
- Anjali Rao (host), Niamh Doherty and Darren Price (ambient).
- Text-only names unchanged. The eight staff in the attacker scene have numbers only.

## 6. Changes, with file pointers

Engine, shared with other episodes (built once, first):

1. **The `play` stage.** One id and one block shape for every reworked episode that has an attacker scene: `play: { scene, params, landedGlobal? }`, where `scene` is a registered scene type. `landedGlobal` is required when `play` comes before `flip` and optional when it follows. ca16 leaves it out: its flip has already run, so nothing downstream reads a landed flag. The work:
   - `EM:36-37`: add the id to `STAGE_IDS` and `ATTACK_STAGES`. Ids not in the list are dropped silently (`EM:233`), and the twin drops attack stages (`EM:234`). An attack stage after the flip has precedent: `mfa` may follow `flip` (`EM:32-33`, `VAL:32`).
   - `EM:698-765` (`childLaunch`): return `{ kind: 'play', sceneType: play.scene, params: play.params }`; null without a block.
   - `RUN:103-112` (`STAGE_COPY`): a neutral default entry for `play` (suggested wording: heading "Play", text "Take the other side for a moment. Close it when you are done.", button "Open"; no exercise or audit words). Without one the runner draws the "Episode finished" panel for the stage (`RUN:501-502`), and an episode's own `strings.stages.play` is ignored (`RUN:885-887`). ca16 sets its three lines through `strings.stages.play`. One other plan in the batch reads launch copy from the `play` block; whichever route the shared build takes, ca16 supplies the same heading, text and button.
   - `RUN:1225-1323`: a new branch in the launch chain, modelled on the choice stage's (`RUN:1276-1288`). It completes the stage only on a normal close with `result.finished === true`. It passes every scene one extra param, `unsafeBeats` (item 2).
   - State. The `play` branch finishes with `this._completeWhileAway('play', { sent: { kind: 'play' } })`, as the `guess` branch does (`RUN:1272`). `cleanSent` (`EM:259`) gains `if (raw.kind === 'play') return { kind: 'play' };` beside the `guess` line; without it the record would be rebuilt as an empty mail record. This is the one new piece of state, one small object written once, in every stage order. When `play` follows `flip` (ca16), the flip has already cleared `sent` (`EM:652-655`), so the record stays until the end and nothing after the flip reads it (`RUN:968-996` are flip-only; `sentHeld` at `RUN:1570` is test output). When `play` precedes `flip`, the shared flip code must treat `kind: 'play'` as it treats `guess` (`RUN:992`); that is for the episode that needs it.
   - Reopen. `completeStage` adds the stage to `done` and moves `stage` on (`EM:627-630`, `EM:656`); `readState` rebuilds both (`EM:575-578`, `EM:617`). A finished scene is therefore not replayed, and a scene closed part-way stays the current stage and restarts from its first screen, as the choice stage does. A learner who had already passed the flip before the build lands has no `play` in `done`, so `nextStage` (`EM:248-251`) sends them to the scene once before the inbox or debrief (risks).
   - `VAL:24`: add the id to `STAGES`. `VAL:39` and `VAL:266-277`: stage orders are a whitelist, so add this episode's order, `brief mistake flip play defend debrief`, and extend the error text at `VAL:249`. Each episode that uses the stage registers its own order here.
   - `VAL:580`: add the id to `FACILITATOR_KEYS`, which is its own list. The `stepLabels` check (`VAL:573`) reads `STAGES` and needs nothing.
   - Do not add the id to `ATTACK_ARTEFACT_STAGES` (`VAL:44`): that list makes an episode need an `attack` block (`VAL:155`), which a choice-stage episode must not have (`VAL:751`).
   - Block checks beside `mistake_checks` (`VAL:737-757`): stage without a block, block without the stage, a block in a defend-only episode, a scene type that is not registered, and `landedGlobal` missing when `play` comes before `flip`.
   - `SCH:3135`: the id in the `stages` enum (required: the schema's `additionalProperties: false` blocks and the enum would reject `play`). A `play` definition beside `guess` and `mistake` (`SCH:3409-3410`). The description of `strings.stages` (`SCH:3359`) lists stage ids and gains this one.
   - `step-strip.js:14-17`: a default label for the stage. ca16 sets its own with `stepLabels`: "Their seat".

2. **Beat ids in the choice recap.** The recap of unsafe choices saved for the debrief (`RUN:1285`, state key `sandbox`) holds four display strings per entry and no ids (`EM:392-409`), and its cleaner keeps only those four (`EM:352-361`). Add the beat id as a fifth field, `beat`, in both places. The debrief ignores it. The `play` branch builds `unsafeBeats` from it:
   - `cleanRecapList` also cleans the `assistant` recap (`EM:603`, `EM:646`), which has no beat. Write `beat` into an entry only when it is a string, so the assistant list gains no empty key and synced state does not grow. The unit tests that compare recap entries exactly (`test/js/social-engine-batch11.test.mjs:213` compares one `sandboxRecap` entry with `deepEqual`) are updated.
   - no `sandbox` key (it is deleted when every choice was safe, `EM:645`): `[]`;
   - entries with ids: the list of ids;
   - any entry without an id (a state saved before this change): `null`.
   The picks themselves cannot be used: they are cleared at the flip (`EM:652-655`). Cost in synced state: at most five short strings, written once when the choice stage ends, never re-sent.

Engine, ca16 only:

3. **Reply board minigame.** New directory `public/break_escape/js/minigames/reply-board/`, a model (pure, no DOM, no timer) and a view. Config, all from the scenario: `offer`, `rows[{slot, state: "none"|"read"|"reply", kind?: "refused"|"curious", text?}]`, `asks[{id, label, purpose}]`, `messages` (budget, 2), `outcomes{silent, refused{first, again}, curious{replies[]}}`, `quiet`, `report{slot, lines[]}`, `last{text, safe, unsafe}`, `youWere{beat: "outside_offer"}`, `strings`. The model is a short state machine: send, board, quiet, reveal, last. From `unsafeBeats` it picks the ending: the id present gives the "number 5" sentence, an array without it gives "number 7", `null` gives none. It returns `{ finished: true }` from the last card only. All text goes in with `textContent`. Register in `minigames/index.js` (imports `:121-195`, registrations `:198-261`); add both files to the JS test harness copy lists, as `test/js/social-episode-sandbox.test.mjs:21-25` does for the choice stage.
   - Validator, for this scene's params: row slots are unique and 1 to 8; exactly one `refused` and one `curious` row; `report.slot` is a row that did not reply; every ask has a `purpose`; `youWere.beat` is a beat in the episode's `mistake` block.

Tests:
- Unit: the stage plumbing (order, twin drop, complete only on finished, no replay after a reopen, part-way close stays put); the recap's new field and the three `unsafeBeats` cases; the board model (each row kind, the same person twice, both endings and the neutral one, the extra lines when no reply was seen).
- Validator: the new order, each block check, each reply-board param check.
- A focused test scenario on the branch with the stage and the board.
- Live browser proof on the real path: full ca16 from brief to debrief with each ending, a close part-way through the scene and a reopen, a reload after the scene, and the twin showing no scene.
- Every ca16 route that exists for the ink, and a dialogue review of the scene's text and the two new lines.

Set aside: the access-log minigame, which is built round one anomaly row and reads its data from a room sprite.

Scenario:

- `S:445-451`: stages `brief, mistake, flip, play, defend, debrief`; add the block `play: { scene: "reply-board", params: { ...the config in item 3... } }`, `stepLabels.play` and `strings.stages.play`.
- `S:146`, `S:443`, `S:638-665`, `S:1124`: the text and number changes in section 4.
- `SD:86`: wording only. `SD:5`, `SD:423`, `SD:438` are untouched.
- `scenarios/ca16_insider_risk/mission.json:3`, `:13`: description (the scene added) and duration.
- `S:666-688` (flip text): only the four safe-option strings of `flipMontageByChoice` change (section 4); the unsafe-option lines the trailer films stay word for word.
- No change to `S:453-542` (choices), `S:552-616` (form), `S:141-430` (inbox rows), Niamh's mappings or the timers. No new event mappings.
- Regenerate both dungeon graphs after the scenario edits.

Ink:

- `INK:58-59`: one sentence added between them.
- The sign-off exists in two branches of the hub. The first (`INK:40-51`) runs when `kit_defend_done` is true, the sign-in scene is finished or never started, and `kit_ca16_host_said` is false; it sets `kit_ca16_host_said` at `INK:51`. The second (`INK:53-55`) runs in every other case once the defend round is complete: a re-talk after the first, a talk while the sign-in scene is under way (`kit_ca16_out` true, `kit_ca16_done` false), or a run where `kit_defend_done` never reached the page. A normal run therefore meets the first branch on the first talk after the kiosk and the second on any later one. Add the same one line after `INK:50` and after `INK:55`, so every route says it. The text is identical, so it is one voiced line. Guard both with a new ink-only variable, `VAR kit_ca16_offer_said = false`, set to true when the line is said (declare it in the scenario globals beside `kit_ca16_host_said`, `S:70`, too if the build finds ink-only variables are not saved), so a player who hears it in the second branch mid-scene does not hear it again in the first, and a re-talk does not repeat it. `INK:42-48` and `INK:54-55` are not edited. The ink route check (every `mXX_routes` style walk the project uses for ink edits, `maxRun` 9) runs on this file before the build is handed over.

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

Not visible in the trailer, changed in the game: the inbox brief's counts; the debrief card order and added sentences (the debrief is never on screen); the four safe-pick montage lines. The trailer (r2, already built) films only the unsafe-pick montage lines (`TS` cites the safe line at `S:681` as "never on screen"), so the safe-pick text change leaves it untouched. "Authorised exercise" stays in the scenario and the trailer never shows it.

The trailer's line "Then the same requests come back" stays true: the offer, Reuben's request and Ross's export are still rows 1, 2 and 4.

## 8. New spoken lines (2)

- Anjali, welcome: "You'll see an accident, a careless favour and an offer from outside."
- Anjali, sign-off (same text in both ink branches, one audio item): "And that offer: one of them told us. That's all it took."

Both are new lines; no cached line is edited. Nothing is spoken inside the attacker scene; it runs in the kiosk, where the host has no voice.

On-screen text to write: 3 launch panel lines, the offer, 2 first replies, 3 asks, the silence line, 2 refusal lines, 2 questions back, 3 purpose lines, the quiet line, 3 report lines, the last card and its 2 endings. About 25 short lines.

## 9. Risks

- The muddle is eased, not removed, while the trailer pins the choice stage. This is the main limit of the plan.
- The scene shows colleagues replying. The copy must keep them blameless and unnamed, and "you were number 5" must read as recognition, not a telling-off. The dialogue review covers it.
- The scene is small. If a playtest finds it flat, the lever is the board (more varied rows), not a clock.
- A new stage and a new minigame for 90 seconds is only worth it because the stage is shared. If the shared stage is not built, this plan needs rethinking, not a private copy.
- The `play` stage and each episode's stage order touch the same lines of `EM`, `RUN` and `VAL` as the other plans in the batch. Build the stage once, from one branch, and add each episode's order to the whitelist as it lands. Where the launch panel's copy lives (a shared default plus `strings.stages.play`, or the block) is settled in that build.
- A player part-way through the episode when the build lands has a recap without beat ids and gets the last card without its personal sentence. A player who has passed the flip, or finished, has no `play` in their saved list and is taken through the scene once more before the inbox or debrief. Nothing breaks.
- Insider recruitment by message is real. The practitioner read (27 Nov, `ca16_PRACTITIONER_READ.md`) found the percentage cut, the handle and mass sending accurate or plausible, and the half-hour warning too fast; the card now says the next morning. If a playtest finds the board flat, one cheap variant beside "more varied rows": let one silent row's "Read" turn to "Warned" on the reveal card, so a read message can still be the one that gets reported.
- Two lines to voice; Anjali's cached lines are untouched.

## 10. Rubric scores (projected from the plan, out of 3; nothing has been played)

| | Score | Why |
|---|---|---|
| F1 hook | 2 | Opens as now, on the brief and five choices |
| F2 challenge | 2 | The choices stay easy; the board and the form need thought |
| F3 agency | 2 | Who to chase and what to ask both change what comes back; the last card answers the player's own earlier choice |
| F4 characters | 2 | Niamh in person; others text |
| F5 pace | 2 | About 17 minutes, no waiting in the new scene; unmeasured |
| F6 replay | 2 | Two messages leave most of the board untried; unobserved |
| O1 goal and method | 3 | The player sends the offer, reads the board and chases a reply |
| O2 reasoning | 3 | Any reply is a foothold; silence gives nothing; what each ask is for; what the sender cannot see |
| O3 transfer | 3 | Don't reply, screenshot, report; refuse the login |
| O4 tone | 3 | Nobody on the board is blamed or named |
| A1 accuracy | 3 | A report warns, it does not block; practitioner read done (4 minor, all folded) |
| A2 safe takeaway | 3 | Pattern only; no wording that works, nobody complies |
| P1 practice | 3 | The offer is reported twice after the scene; Niamh's ask is unprompted, both outcomes shown |
| Total | 33 / 39 | |

## 11. Needs the owner's yes

Nine decisions. Owner answers of 27 Nov are recorded under each. Each says what the plan assumes, so a plain "yes to all" approves the plan as written. The scene itself is described in section 3; the trailer differences in section 7.

1. **Build a shared "play" stage and one new minigame (the reply board)** for a 90 second scene in this episode. The stage is shared so other Cyber Aware episodes with an attacker scene can use it. Plan assumes: yes. If no, the plan has to be rethought; a private copy is not offered. **Answer (ca16-1): default accepted, yes.**
2. **Accept two differences from the approved trailer** (section 7): a new scene between "A week later" and "Raise a concern", and one extra step ("Their seat") in the step strip. The trailer is not re-cut. Plan assumes: accept. **Answer (ca16-2): default accepted.**
3. **The phrase "authorised exercise"** (brief, scope note, defend-only twin, mission description). Earlier draft: remove it. **Answer (s3): it is fine to keep the wording in the scenario where it is part of the design; keep it out of the trailer.** The plan therefore makes no rewording and the trailer never shows it.
4. **Name the sender's seat in the mission description**, the text a learner reads before starting, so the scene is no surprise. Plan assumes: keep it. The alternative is to leave the scene unannounced. **Answer (ca16-4): default accepted.**
5. **The last card says "You were number 5" or "number 7".** A player who replied to the offer earlier is told they were the opening for the sender. Plan assumes: keep it. The alternative is a neutral last card for everyone. **Answer (ca16-5): default accepted.**
6. **Three asks on the board, including "Just tap Approve when your phone asks".** It is the least intuitive and needs its password sentence. Plan assumes: keep three. The alternative is two. **Answer (ca16-6): default accepted; the practitioner read confirmed the tap ask is accurate.**
7. **The five choices stay as they are** until a later decision, so the game still matches the trailer's "Choice n of 5". Plan assumes: yes. The cost is that the muddle between them is eased, not removed. **Answer (ca16-7): default accepted.** The wrong-choice pass (adopted light) changes only the four safe-pick montage strings.
8. **Voice two new Anjali lines** (the welcome sentence and the sign-off, section 8). The practitioner's read is done (owner ruling s4: read before build, by an Opus agent, no human reader; findings folded in). Plan assumes: yes. No separate answer recorded (default).
9. **Hacktivity seed.** `db/seeds/awareness_event.rb` (`:65`) lists ca16 in `CONSEQUENCE_EPISODES` ("no attacker to play", comment `:63-64`), and ca16 now has the sender's seat. The list changes in the same batch as the episode description (`:226-227`). Hacktivity is edited only with the owner's yes. **Answer (s2): accepted. Done after the build, on a Hacktivity branch, hash to BE0 with tests (`PARALLEL_WORKERS=1`).**

## 12. Changes since FINAL (27 Nov)

Sources: `PR` = `caepfix/ca16_PRACTITIONER_READ.md`; `WC` = `caepfix/NPC_WRONG_CHOICE_PASS.md`; `OA` = owner answers, `tmp/handover/ac0/caepfix_answers_2026-11-27.md`.

1. Section 3 step 6 and the accuracy note: the all-staff warning moves from 20:05 to "by eight the next morning". Reason: most firms would not warn staff within the half hour. Source: `PR` minor 1.
2. Section 4: debrief card "The report you built" gains "It came to their own phone, after hours. They reported it anyway." Reason: staff often think a personal-phone approach is not work's business. Source: `PR` minor 2.
3. Section 4: "Three things to keep" gains "report it, then block". Reason: blocking first loses the evidence. Source: `PR` minor 3.
4. Section 4 and 6: new bullet, the four safe-pick montage strings now show a colleague who chose the other way (`samira.kind` unchanged). Reason: safe pickers otherwise see only a hypothetical. Source: `WC` ca16 (adopt light).
5. Section 7: states that the trailer films only the unsafe-pick montage lines, so the safe-pick change leaves it untouched. Source: `WC` ca16 clashes.
6. Sections 4, 6, 7: the "authorised exercise" rewording is removed from the plan (brief, scope note, twin, mission.json:3, S:1124 wording); the phrase stays in the scenario and out of the trailer. Reason: owner ruling. Source: `OA` s3.
7. Section 9 and rubric: practitioner read marked done; A1 goes 2 to 3, total 33/39; the optional "Read" to "Warned" variant is logged as a playtest lever, not built. Source: `PR` mechanic proposal and minor items.
8. Section 11: each owner item records its answer (ca16-1, 2, 4, 5, 6, 7 default; s3 changed; s2 accepted; s4 read done). Source: `OA`.
9. Fold check Major 3: the `leaver_favour.handover` safe-pick line now shows an unnamed leaver in another team, so a safe picker is not told Ross's list already left. Source: `FOLD_CONSISTENCY_CHECK.md` (Major 3), CA0 ruling.
10. Fold check ca16-1: the `shared_login.service_desk` line no longer has Reuben let in two ways; an unnamed person on another floor is let in under a team-mate's login, and the desk resets Reuben's. Source: `FOLD_CONSISTENCY_CHECK.md` (ca16-1).
11. Fold check ca16-2: the `rumour.route` line ends "it went no further through you". Source: `FOLD_CONSISTENCY_CHECK.md` (ca16-2).
12. Build note, not applied (ca16-3): the offer lines say the replier's phone filled with sign-in prompts, while the board's tap line says that ask is only worth asking if you already hold their password. The practitioner's source supports the prompt flood, so both stay for now. At build, check the two read together and, if they clash, use the check's bridge: "Only worth asking once you hold their password, from a leak or a fake page. Then the tap is the last lock." Source: `FOLD_CONSISTENCY_CHECK.md` (ca16-3), CA0 ruling.

Declined:
- `PR` minor 4, the optional debrief line naming the real 2025 case. CA0 ruling: real cases shape wording only and are never named in game text. The case is cited here as a source only (BleepingComputer report of the BBC reporter approach, CISA advisory AA23-320A).
- `PR` Q4/minor 1's alternative "that evening" wording: kept as a fallback in the accuracy note, not the main text.

New owner items: none. No new voiced lines (still two, section 8).
