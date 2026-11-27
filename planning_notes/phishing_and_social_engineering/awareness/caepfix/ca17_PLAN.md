# ca17 Acceptable use: episode plan (R2)

Scope: `scenarios/ca17_acceptable_use_defend/`, the episode's only shell. Plan only; nothing is built.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js`; `S` = `scenarios/ca17_acceptable_use_defend/scenario.json.erb`; `AW` = `planning_notes/phishing_and_social_engineering/awareness`.

## 1. The lesson

What the player should be able to say afterwards: "The rules are there because someone outside can use what we leave open. It took several things on one PC lining up, and most of them were mine to decide: where I get software, whose sign-in I use, where a file goes, whether I lock the screen. When I'm not sure, I ask first, and the answer is often yes."

## 2. Why the present episode needs a new shape

The episode is a sort drill and an inbox. The drill's intro lists the rules (`S:475`) and the cards restate them, so there is little to work out, and the player never sees why any rule exists. There is no attacker side.

## 3. The attacker moment: "Lunchtime at the dispatch desk"

Framing on the launch panel: "You're someone outside Tarrowby, and its customer list would sell. Last week you put a 'free PDF converter' where a search would find it. Somebody at the dispatch desk installed it. The shift is at lunch. Have a look round." Never a test, an exercise or an audit.

Mechanic: **a desktop to poke at** (new scene, section 7). The screen is the shared dispatch PC inside the game's monitor frame. There is no clock, no order and no score. The player clicks things, and each click answers one question: what does this get me?

| Thing on the desktop | What the outsider learns |
|---|---|
| Account name on the taskbar: "Accounts supervisor" | "You are whoever is signed in. The shift shares this sign-in, so today you're Accounts." |
| Shield icon, greyed: "Protection off since Tuesday" | "Nobody checked your converter when it arrived. Nobody is checking it now." |
| File on the desktop: `Customers_all` | The goal. A button appears: Take a copy. |
| Folder: Accounts shared drive | "Opens for Accounts, so it opens for you." Supplier bank details are visible as a second prize. |
| Yellow note on the monitor frame | "The Accounts password. That works tomorrow too, after this window closes." |
| Browser history: the match on the broadcaster's site, a bank visit | "Nothing here for you. A known site, nothing installed, and the bank signed itself out." |
| The converter in the installed list | "Yours. It asked to be installed, and this PC said yes without asking anyone." |

The moment ends when the player takes the customer file. A short panel then lists what they used and what they never needed: "You took the customer list in four clicks. You used: the converter, the missing protection, the Accounts sign-in. You didn't need: the note, the shared drive." A player who rummages longer sees a longer list.

Why it is fun. Snooping on somebody's desktop with a goal, where every click pays out or tells a small joke, and the personal-use items turn out harmless. About two and a half minutes.

Why this teaches. Each rule in the one-page list turns up as something the outsider is glad of. The two things staff worry about most (football, the bank) are the two that give the outsider nothing.

Level of detail. The converter is "something that asked to be installed". No tools, no steps, no names of software. What the outsider can do is limited to looking and copying.

## 4. The prevention moment: "Your week at that desk"

Same desktop, same frame. "Rewind to Monday. This is your desk and your shift." Five ordinary moments arrive as they would on a PC, and the player acts on each. All five are a staff member's own call.

1. **Tuesday, a price list won't open.** A search result offers the free converter with an Install button; the company store icon is on the desktop; a "Message the service desk" button is on the taskbar. (The store has one.)
2. **Wednesday, the route planner is crawling.** A pop-up: "Protection is slowing this app. Turn off?" Turn off, or Leave on and tell the desk.
3. **Thursday, Accounts is out and an invoice needs checking.** The note on the monitor has her password. Sign in as her, or ask the desk for access in your own name.
4. **Thursday, the customer export is ready.** Save to: Desktop, or the Accounts shared drive.
5. **Friday, lunch.** The match is on. Watch it (fine), and on the way out: Lock, or leave it.

No answer is marked as the player goes. Then the outsider's lunchtime runs again against the player's week, as four short lines down the screen: gets on, is checked, who am I, what can I reach. The rule is fixed and simple. The outsider needs the converter installed, and protection off, and either an open Accounts sign-in or the file on the desktop. The replay stops at the first thing the player held and says so: "Stopped here: nothing was installed." Below it, in smaller text, what was still open behind that point: "Still open behind it: the Accounts sign-in." If nothing held, the outsider walks out with the file as before, and the panel shows the one change that would have stopped it earliest. Either way the player may run the week once more.

The honest point: holding one thing stopped this visit, and the others matter because the next bait may get past the first.

Then, unchanged:

- **The 'can I?' sort** (existing bank of 22 cards, nine drawn, scored, Ask first always scores). One text change: the intro drops its list of rules, since the player has just seen them at work.
- **The inbox** (existing six items, scored).

Last, in the room and optional:

- **One question for Nilesh.** Talking to Nilesh after the kiosk is finished, he is on his way to the yard and has time for one question. The player picks one of three: is lunchtime football all right; can I use a colleague's sign-in to cover; is a free converter fine for public leaflets. He answers whichever is asked. For the first two he adds that it was on the sheet. For the third: "We already have one. It's on the store page." Asking first is shown costing a minute and getting a yes.

## 5. How it differs from the other reworked episodes

- ca08: action cards placed on an hour's timeline with a time budget. Here there are no cards, no budget and no order; the player explores a screen.
- ca11: marking cells on a document. ca16: timed replies from eight people. ca03: a phone call with look-ups.
- Shared with ca08: the visit replays after the defender's choices. Here the replay is four lines of text, and the choices that feed it are five, made by the player on the same desktop.
- The USB stick is left out; ca15 has a stick beat with Fatima.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_tarrowby`.
- Nilesh Solanki (host), Fatima Begum and Chidi Okeke (ambient). No staff are named on the desktop except by role.
- No new character art, no new NPC. Desktop icons come from the existing PC desktop set; the monitor frame is the game's own (`public/break_escape/js/utils/pc-monitor.js:395`, `mountPcMonitor`).

## 7. Changes, with file pointers

Source of truth. The shell is generated: `AW/gen_e8_e17_shells.py` (e17 block from `:596`, built at `:987`) reads `AW/e17/defend.json` and `AW/e17/full_only.json` (which holds the drill). Every scenario change goes into those fragments and the generator, and the shell is regenerated. An edit to the `.erb` or `mission.json` alone would be undone.

Engine:

1. **Practice step in defend.** A defend-only shell may only run brief, defend, debrief (`scripts/validate_social/awareness.rb:27`), and attack stages are dropped from it (`EM:233-234`). So the new scene runs as the first step inside defend, ahead of the sort drill, the way the drill and concern form already do (`EM:279-311`, `EM:412-446`; launch order `ER:1294-1312`; launch panel copy `ER:878-880`). A generic `episode.practice = { sceneType, config, strings }`, a `practicePending` check ahead of `drillPending`, and a small record in the state under a new reserved key (`EM:74-75`) so a reopen skips it. The record holds five yes/no values and the stop point, nothing that grows. The launch panel text carries the framing, because the step strip will still read "Defend" (`public/break_escape/js/minigames/episode-runner/step-strip.js:15`).
2. **Shared-desk scene.** New directory `public/break_escape/js/minigames/shared-desk/`, a model and a view. Config: `items[{id, kind, label, look, uses}]`, `goalItem`, `week[{id, prompt, options[{id, label, holds}]}]`, `route` (which layers the visit needs), `strings`. One scene runs three parts: look round, your week, replay. The model is pure and the route rule is data. Register beside the others (`public/break_escape/js/minigames/index.js:198-283`) and add the files to the JS test harness copy lists.
3. **Validator.** A lint for the `practice` block in `scripts/validate_social/awareness.rb`, hooked where the other scene configs are (`:80`): the scene type is known, the goal item exists, every week option names a real layer, and at least one set of choices stops the visit.

Each ships with unit tests, a focused test scenario and a live browser proof.

Scenario (through the fragments):

- Add the `practice` block.
- Drill: intro string only (`S:475` after regeneration). The card bank, `drawCount` 9 and draw rules stay.
- Brief and scope note: remove "authorised exercise" in `AW/e17/defend.json:193, 199, 218, 219` and `AW/gen_e8_e17_shells.py:605` (these produce `S:5`, `S:402`, `S:418`).
- Duration 12 becomes 15: the generator's e17 minutes and description, which produce `S:401` and `mission.json`.
- No new event mapping.

Ink:

- `scenarios/ca17_acceptable_use_defend/ink/nilesh_solanki.ink` (written by the generator, so the change is in the generator's ink template for e17): the welcome line stays word for word. The finished branch of the hub gains the one-question choice, once, and then falls back to the present finished line.
- Fatima's `ca17_react` in the office kit is not touched.

Trailer. `docs/video/scripts/ca17_trailer_script.md` uses Nilesh's welcome line, seven cards from the present bank and the inbox. This plan changes none of them, so the trailer can be filmed as scripted either before or after the build. It would not show the new opening.

## 8. New spoken lines (estimate 8)

- Nilesh, 8: the offer of one question (1), three answers of two lines each (6), a closing line after the answer (1).
- Fatima and Chidi: none.

Sample: Nilesh, "Football's on the sheet, second line. Next time, ask me the one that isn't."

On-screen text to write: 7 desktop items with their lines, 5 week moments with two or three options each, about 10 replay lines, the two summary panels, the new drill intro.

## 9. Length

About 15 minutes: welcome and brief 1, lunchtime at the desk 2.5, your week and the replay 3, sort 3, inbox 4, debrief 1.5.

## 10. Risks

- **Accuracy.** The visit must read as plausible and stay a pattern. A security practitioner should read every desktop line and replay line before build. Protection being off is a missing check; it does not make anything invisible, and no line may suggest it does.
- **Tone.** The first half shows a shift's habits. Every item carries its ordinary reason, nobody is named, and the outsider's lines are pleased rather than scornful.
- **The week's answers may look obvious** straight after the rummage. The store icon and the desk button are on screen but never pointed at, the football is a harmless choice among the others, and nothing is marked until the replay.
- **The step strip says "Defend" during the outsider's part.** The launch panel has to make the switch of seat clear. If playtests show confusion, a label override for this shell is the fix.
- **Three sections on a screen** (desk, sort, inbox). The desk is a different activity from the two that follow. If the whole still drags, the drill's draw drops from nine, which would mean changing the trailer's card take.
- **Subject overlap** with ca15 (shadow IT) and ca19 (malware and updates) has not been checked; both may use an unchecked-software beat.
- **Shared engine work.** The practice step is also wanted by ca11. It should be built once.

## 11. Needs the owner's yes

1. **One shell or two.** ca17 is a single defend-only shell by the owner's earlier decision (`AW/e17/defend.json:2`), listed in both seeded courses.
   - **A (this plan): keep one shell.** The outsider's part runs inside it as the first step. No new folder, mission row, check form or course listing.
   - **B: add a full shell `ca17_acceptable_use`.** The outsider's part becomes an attack stage there and the defend shell keeps only "Your week". Extra cost: a new stage id and validator order, a mission row, course listing, check-form wiring, title art, a kit ledger entry and a second voicing pass.
   Recommended: A.
2. **The new engine pieces**: the practice step in defend and the shared-desk scene, with a validator lint.
3. **Voicing**: 8 new Nilesh clips.
4. **The trailer**: film it as scripted (it will not show the outsider's part), or hold it and re-script to open on the desktop.
5. **A practitioner read** of the desktop and replay text before build.
6. **Optional, not costed above**: Nilesh's offer line changing with whether the player's week stopped the visit. It needs the scene's result written to a scenario global, a path the episode runner would have to gain, plus one more clip.

## 12. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A goal and a desktop to click inside the first two minutes |
| F2 challenge | 2 | The rummage is easy by design; the week asks for five unmarked calls |
| F3 agency | 3 | The week's choices change the replay; the rummage is free |
| F4 characters | 1 | Staff appear by role; Nilesh gets one exchange |
| F5 pace | 2 | About 15 minutes, three screen sections |
| F6 replay | 2 | The week can be re-run to see a different stop |
| O1 goal and method | 3 | The player is the outsider and takes the file |
| O2 reasoning | 3 | Every click says what it gives and why it was open |
| O3 transfer | 3 | Store or ask, own sign-in, shared drive, lock |
| O4 tone | 2 | Habits shown with reasons, nobody named |
| A1 accuracy | 2 | Pending a practitioner read |
| A2 safe takeaway | 3 | Pattern level only |
| P1 practice | 3 | The player applies it unprompted and sees both outcomes |
| Total | 32 / 39 | |
