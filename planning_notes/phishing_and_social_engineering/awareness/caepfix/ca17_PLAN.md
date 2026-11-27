# ca17 Acceptable use: episode plan (R3)

Scope: `scenarios/ca17_acceptable_use_defend/`, the episode's only shell. Plan only; nothing is built.

The attacker moment uses the batch's shared `play` stage and the prevention uses the shared `defend.practice` slot, both in the block shapes set out in `ca11_PLAN.md`.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js`; `SO` = `public/break_escape/js/minigames/framework/social-overlay.js`; `PM` = `public/break_escape/js/utils/pc-monitor.js`; `V` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca17_acceptable_use_defend/scenario.json.erb`; `AW` = `planning_notes/phishing_and_social_engineering/awareness`; `GEN` = `AW/gen_e8_e17_shells.py`; `TK` = `tools/video/takes/ca17`.

## 1. The lesson

What the player should be able to say afterwards: "The rules are there because someone outside can use what we leave open. One slip on its own didn't let anyone in. It took two or three lining up on one PC, and they were mine to decide: where I get software, whether I leave protection on, whose sign-in I use, where a file goes, whether I lock the screen. When I'm not sure, I ask first, and the answer is often yes."

## 2. Why the present episode needs a new shape

The episode is a sort drill and an inbox. The drill's intro lists the rules (`S:475`) and the cards restate them, so there is little to work out, and the player never sees why any rule exists. There is no attacker side.

## 3. The attacker moment: "Lunchtime at the dispatch desk"

This is the episode's `play` stage. Its launch panel copy, in `strings.stages.play`: "You're someone outside Tarrowby, and its customer list would sell. Last week you put a 'free PDF converter' where a search would find it. Somebody at the dispatch desk installed it. The shift is at lunch. Have a look round." Never a test, an exercise or an audit.

Mechanic: **a desktop to poke at** (new scene, section 7). The screen is the shared dispatch PC inside the game's monitor frame. There is no clock, no order and no score. The player clicks things, and each click answers one question: what does this get me?

| Thing on the desktop | What the outsider learns |
|---|---|
| Account name on the taskbar: "Accounts supervisor" | "You are whoever is signed in. The shift shares this sign-in, so today you're Accounts." |
| Shield icon, greyed: "Protection paused since Monday" | "Nobody checked your converter when it arrived on Tuesday. Nobody is checking it now." |
| The converter in the installed list | "Yours. It asked to be installed, and this PC said yes without asking anyone." |
| File on the desktop: `Customers_all` | The goal. A button appears: Take a copy. |
| Folder: Accounts shared drive | "Opens for Accounts, so it opens for you." Supplier bank details are visible as a second prize. |
| Yellow note on the monitor frame | "The Accounts password. That works tomorrow too, after this window closes." |
| Screen lock: "Never" | "No use to you from where you sit. It matters to whoever walks past this desk." |
| Browser history: the match on the broadcaster's site, a bank visit | "Nothing here for you. A known site, nothing installed, and the bank signed itself out." |

The moment ends when the player takes the customer file, which sets the stage's landed global. A short panel then lists what they used and what they never needed: "You took the customer list in four clicks. You used: the converter, the paused protection, the Accounts sign-in. You didn't need: the note, the shared drive, the screen lock." A player who rummages longer sees a longer list.

Why it is fun. Snooping on somebody's desktop with a goal, where every click pays out or tells a small joke, and the personal-use items turn out harmless. About two and a half minutes.

Why this teaches. Each rule in the one-page list turns up as something the outsider is glad of. The two things staff worry about most (football, the bank) are the two that give the outsider nothing.

Level of detail. The converter is "something that asked to be installed". No tools, no steps, no names of real software. What the outsider can do is limited to looking and copying.

## 4. The prevention moment: "Your week at that desk"

The flip panel turns the seat round: "You took the list. Rewind to Monday. This is your desk and your shift." (A player who closed the desktop without taking the file reads the missed wording: "You left it there. It was yours to take. Rewind to Monday.")

The week is the `defend.practice` step, on the same desktop in the same frame. It is a combination puzzle: five calls, set in any order, nothing marked, and nothing happens until the player presses **Run the lunchtimes**.

The five calls arrive once, in day order, each as it would on a PC and each with its ordinary pressure. All five are a staff member's own call.

1. **Monday, the route planner is crawling.** A pop-up: "Protection is slowing this app. Pause it for the week?" Pause, or Leave on and tell the desk.
2. **Tuesday, a price list won't open and the two o'clock run needs it.** A search result offers the free converter with an Install button; the software portal icon is on the desktop; "Message the service desk" is on the taskbar. (The portal has one.)
3. **Wednesday, Accounts is out and an invoice needs checking.** The note on the monitor has her password. Sign in as her and stay signed in, or ask the desk for access in your own name.
4. **Thursday, the customer export is ready.** Save to: Desktop, or the Accounts shared drive.
5. **Friday, lunch.** The match is on. Watch it (fine), and on the way out: Lock, or leave it.

Once all five are answered they sit along a strip under the desktop, one tile a day, each showing the player's call. Any tile can be flipped. Then Run.

Run plays two lunchtimes against the player's week, each as a few short lines down the screen.

- **Visit one, the converter.** Lines: gets on, is checked, who am I, what can I reach. It needs the converter installed, and protection paused, and either the Accounts sign-in left open or the file on the desktop.
- **Visit two, someone at the desk.** A caller left alone at the dispatch counter for two minutes. Lines: is the screen open, who am I, what can I reach. It needs the screen unlocked, and either the Accounts sign-in left open or the file on the desktop.

Each visit stops at the first thing the player held and says so: "Stopped here: the screen was locked." Below it, in smaller text, what was still open behind that point: "Still open behind it: the customer file on the desktop." A visit that nothing stops ends with the file gone, as in the first half, and the panel names the one call that would have stopped it earliest.

The rule is fixed and is data. No single call stops both visits, and no single slip lets either one through. A player who held everything sees both visits stop early, with the line: "Both stopped at the first step. Flip one tile and run it again: does one slip let anyone in?" It does not, and the replay says why: "One slip. The next thing they needed wasn't there." Two slips that line up do. The player may flip tiles and Run as often as they like. Nothing about the week is scored or kept beyond the fact that it was done.

The honest points, stated on the panel: holding one thing stopped one visit, and the others matter because the next visitor comes a different way. Protection that is on stopped this converter; a newer one might get past it, which is why the sign-in and the file still count.

Then, unchanged:

- **The 'can I?' sort** (existing bank of 22 cards, nine drawn, scored, Ask first always scores). One text change: the intro drops its list of rules, since the player has just seen them at work.
- **The inbox** (existing six items, scored).

Last, in the room and optional:

- **One question for Nilesh.** Talking to Nilesh after the kiosk is finished, he is on his way to the yard and has time for one question. The player picks one of three: is lunchtime football all right; can I use a colleague's sign-in to cover; and one drawn at build from the bank's other Ask first cards (the work laptop abroad, a game on the work phone, or your own laptop while yours is repaired). He answers whichever is asked. For the first two he adds that it was on the sheet. For the third he says what he needs to know and then says yes. Asking first is shown costing a minute and getting a yes. The converter is not one of his three; the episode has shown it already.

## 5. How it differs from the other reworked episodes

- **ca08**: one move at a time against a person who reacts, on a clock, with no slots and no Run; its defender picks one response and the player's own hour replays from that moment. **ca17**: the attacker half has no turns and no person, only a screen to explore. The defender half is a set of five switches and a Run button, order does not matter, and the two visits are fixed, not the player's own.
- ca11: marking cells on a document. ca16: one message sent to eight people and a board of their replies, no clock. ca03: a voiced call with look-ups on public pages.
- Shared with ca08, and accepted: both show an attacker's visit after the defender has chosen.
- ca15 (same firm) has a free PDF tool as an inbox item and the genuine reply that the approved one is on the software portal. ca19 (another firm) has a blocked-file prompt and a file left on the desktop, both as defender choices. Neither shows these from outside. ca17 keeps the converter, uses ca15's name "software portal", and gives the desktop file a different cost from ca19's (copied here, lost there).
- The USB stick is left out; ca15 has three stick beats.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_tarrowby`.
- Nilesh Solanki (host), Fatima Begum and Chidi Okeke (ambient). No staff are named on the desktop except by role.
- No new character art, no new NPC. Desktop icons come from the existing PC desktop set; the monitor frame is the game's own (`PM:395`, `mountPcMonitor`).

## 7. Changes, with file pointers

Source of truth. The shell is generated: `GEN` (e17 block from `:596`, built at `:987`) reads `AW/e17/defend.json` and `AW/e17/full_only.json` (which holds the drill). Every scenario change goes into those fragments and the generator, and the shell is regenerated. An edit to the `.erb` or `mission.json` alone would be undone.

Engine. Items 1 to 3 are the batch's shared pieces, specified in `ca11_PLAN.md` and built once; ca17 adds nothing to their shape.

1. **`play` stage (shared).** The id joins `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`), and `FACILITATOR_KEYS` (`V:580`); it stays out of `ATTACK_ARTEFACT_STAGES` (`V:44`). The episode carries a `play` block `{ scene, params, landedGlobal? }`. The launch panel copy is the shared `STAGE_COPY.play` default (`ER:103`), which ca17 overrides with `strings.stages.play`. The shared play branch passes `unsafeBeats` to every scene as an optional param; ca17 has no `mistake` stage, so its scene accepts the param and ignores it. Here: `scene` is `shared-desk`, `params` hold the desktop config in look-round mode, and `landedGlobal` is a new scenario global set when the file is taken. It is required here because `play` comes before `flip`.
2. **Flip for a play stage (shared).** The flip reads the landed global and shows `strings.flipPlay.landed` or `.missed`. Completing the play stage records `sent: { kind: 'play' }` in episode state, as the shared stage does in every order; ca17 keeps nothing else there for it.
3. **Practice slot in defend (shared).** `defend.practice { scene, params, strings }` runs first in the defend stage, ahead of the sort drill, in the chain the drill and concern form already use (`EM:279-311`, `EM:412-446`; launch order `ER:1294-1320`), with a `practice: { done }` record so a reopen skips it. The record needs a `cleanPractice` in `readState` and `completeStage` beside the drill's and the concern form's (`EM:590-594`, `EM:640-641`), `practice` joins the reserved state keys (`EM:74-75`), and `practice` is added to the `defend` object in `scripts/scenario-schema.json`, which rejects unknown keys. Here: `scene` is `shared-desk` in week mode.
4. **Stage order (ca17's own registration).** The validator's stage orders are a fixed list (`V:265-277`). ca17 registers `brief play flip defend debrief` for its own episode, the same order ca11 and ca08 use.
5. **The shell becomes a full-variant episode with a `_defend` id.** An attack stage is dropped from a defend-only shell (`EM:233-234`) and a defend-only shell may only list brief, defend, debrief (`V:27`), so the variant changes from `defendOnly` to `full`. The folder, scenario id, episode id, globals and mission row keep their names: the defend prefix is built from the id alone (`EM:52`), so `resultGlobal` and saved state survive. Two things reject this today and are part of the work:
   - **Validator.** A full episode whose id ends in `_defend` is an error (`V:283-284`). Add a named one-id exception beside the check-mission one, with a validator test for it and a test that any other full `_defend` id still fails.
   - **Generator.** `defend_only()` hard-codes the variant and the three stages (`GEN:916`, `:919`), deletes every `flip*` string (`GEN:900-901`), keeps only three stage strings (`GEN:902-906`), copies only defend-half keys (`GEN:859-864`) and declares a fixed set of globals (`GEN:927-933`). Add a per-episode override in the e17 config: variant, stage list, string keys to keep (`flipPlay`, `stages.play`, `stages.flip`), extra episode keys (`play`), extra globals (the landed global). The other twelve shells must come out byte for byte as before; a generator test checks that.
   - Nothing else in this repo reads the suffix as meaning defend-only: nothing under `app/` or `lib/` reads `variant` or the suffix, `mission.json` carries no variant, and `AW/title_art.py:19` lists ca17 by its folder name. The kit row (`AW/office_kits/episodes.json:684-695`) stays tier S with `attack: false` and the concept panel is not touched, so the kit tests that read them (`test/js/social-awareness-office-kit.test.mjs:627`, `:652-663`) are unaffected. Hacktivity's course listing code is in another repo and must be checked before build.
   - Tests that describe ca17 as defend-only need their comments corrected and one full-shell case added for it: `test/js/social-awareness-rule-of-thumb.test.mjs:62-64`; `test/js/social-awareness-fragment-erb-parity.test.mjs:114` skips every `_defend` folder.
6. **Shared-desk scene (ca17's own).** New directory `public/break_escape/js/minigames/shared-desk/`, a model and a view, with two modes. Look-round mode: `items[{id, kind, label, look, uses}]`, `goalItem`. Week mode: `week[{id, day, prompt, options[{id, label, holds}]}]`, `visits[{id, lines, needs}]` where `needs` is the list of layers a visit requires (with one either-or group), and the Run. The model is pure and the visit rules are data. The week's five calls and the Runs live in the scene while it is open; all that reaches episode state is the shared `practice: { done }`, so nothing grows and the shared record needs no ca17 fields. The scene is a social overlay of its own, not something drawn inside the kiosk bezel (the bezel belongs to the runner, `ER:382-414`; children start through `launchChild`, `ER:1229-1320`). It mounts the monitor frame with `mountPcMonitor`, which needs only the scene's container and game container (`PM:396-398`), and puts its own themed X on the bezel, because a social overlay turns the framework's X off (`SO:27-29`, `SO:79-88`; `PM:425-432` moves a framework X only when there is one). No social overlay uses the monitor frame yet, so the live proof must cover the frame, the X, Esc and a narrow window. Register beside the others (`public/break_escape/js/minigames/index.js:198-283`) and add the files to the JS test harness copy lists.
7. **Validator (ca17's part).** Checks for the shared-desk config inside the shared `play` and `defend.practice` lints: the goal item exists; every week option names a real layer; every layer is needed by at least one visit; no single held layer stops every visit; no single slip completes any visit; at least one set of calls stops every visit.

Each ships with unit tests, a focused test scenario and a live browser proof.

Scenario (through the fragments and generator):

- `variant` full; stages `brief, play, flip, defend, debrief`; add the `play` block, `strings.stages.play`, `strings.flipPlay` and `defend.practice`; declare the landed global.
- Drill: intro string only (`S:475` after regeneration). The card bank, `drawCount` 9 and draw rules stay.
- Brief and scope note: remove "authorised exercise" in `AW/e17/defend.json:193, 199, 218, 219` and `GEN:605` (these produce `S:5`, `S:403`, `S:418`).
- Duration 12 becomes 15, and the mission description (which now opens "Sort everyday 'can I?' moments") gains the desk: the generator's e17 minutes and description, which produce `S:402` and `mission.json`. The display name "Acceptable use: spot it" is left for the owner (section 11).
- No new event mapping. The host's quiet mapping fires on the first state write (`S:733-738`) and releases at the debrief (`S:753-760`), so the room is quiet about five minutes longer than now.

Ink:

- `scenarios/ca17_acceptable_use_defend/ink/nilesh_solanki.ink` (written by the generator, so the change is in the generator's ink template for e17): the welcome line at `:24` stays word for word. The finished branch of the hub (`:22`) gains the one-question choice, once, and then falls back to the present finished line. His offer reads the landed global: one wording if the player took the file, one if they left it.
- Fatima's `ca17_react` in the office kit is not touched. It fires on `kit_defend_done` after 1.5 s (`S:813-820`); Nilesh gains no mapping, so the two never speak together.

### What this does to the ca17 trailer

`docs/video/scripts/ca17_trailer_script.md` is scripted, part voiced and not yet filmed.

| Take | Depends on | After this plan |
|---|---|---|
| `t01_nilesh_talk` | Nilesh's welcome line (`nilesh_solanki.ink:24`, cached clip), first visit, `kit_quiet` seeded | Unchanged |
| `t02_room_wide` | Room, NPC and kiosk positions | Unchanged |
| `t04_sort_cards`, `t04b` | `toIntro` presses Start and then needs "Open the cards" within 8 s (`TK/_ca17.mjs:52-53`); seven named cards and `drawCount` 9; a guard that the intro text is gone, matching "Our rules in one line" (`TK/t04_sort_cards.mjs:29`) | **Breaks after the build.** Start now leads to the play panel, then the flip and the week, before "Open the cards", so the helper throws. The cards and the draw are unchanged. The guard's second phrase no longer exists once the intro is rewritten; its first phrase still guards |
| `t05_inbox`, `t05b` | The same `toIntro` route (`TK/t05_inbox.mjs:12`), then the nine picks and the six inbox items | **Breaks after the build**, same cause. The inbox is unchanged |
| `t06_room_end`, `t07` | Fatima and Chidi at the drinks machine, `kit_quiet` false | Unchanged |
| Script text | "ca17 is defend only (no attacker, no flip, no step-away)" (`ca17_trailer_script.md:3` and its Shape paragraph) | Out of date. No narrator line says it, so no voiced clip changes |

Nothing spoken or shown in the scripted cut changes. The four gameplay takes must either be filmed before the build, or `toIntro` gains a step that plays through the desk and the week (or starts from a seeded state past them) and the guard regex is updated. The owner chooses in section 11.

## 8. New spoken lines (estimate 9)

- Nilesh, 9: the offer of one question in two versions, by whether the player took the file (2), three answers of two lines each (6), a closing line after the answer (1).
- Fatima and Chidi: none.

Sample: Nilesh, "Football's on the sheet, second line. Next time, ask me the one that isn't."

On-screen text to write: 8 desktop items with their lines, 5 week moments with two or three options each, about 16 visit lines across the two visits (stops, "still open behind it", the one-slip line), the two summary panels, the play launch copy, the two flip wordings, the new drill intro.

## 9. Length

About 15 minutes: welcome and brief 1, lunchtime at the desk 2.5, your week and the Runs 3, sort 3, inbox 4, debrief 1.5.

## 10. Risks

- **Accuracy.** Both visits must read as plausible and stay patterns. A security practitioner should read every desktop line and visit line before build. Three points to check in particular: whether a clerk at a firm like this could pause protection at all (if not, the Monday moment becomes "Allow" on a blocked-file prompt); that no line says protection would always catch a bait; that installed software acting as whoever is signed in is put correctly.
- **Tone.** The first half shows a shift's habits. Every item carries its ordinary reason, nobody is named, and the outsider's lines are pleased, not scornful. The second visitor is "a caller at the counter", with no role that would point at drivers or visitors as a group.
- **The week's safe answers may look obvious** straight after the rummage. Each moment carries its pressure, the portal icon and the desk button are on screen but never pointed at, nothing is marked before Run, and the one-slip Run gives a player who got everything right something to find out.
- **The shell's id says `_defend` while its variant is full.** Renaming would break saved state, globals, the mission row, the voice cache folder and the trailer takes, so the name stays, at the cost of one validator exception.
- **A player can leave the desktop without taking the file.** The flip's missed wording covers it and the week still plays.
- **Three sections on a screen** (desk, sort, inbox). The desk is a different activity from the two that follow. If the whole still drags, the drill's draw drops from nine, which would mean changing the trailer's card take.
- **Frame change.** The player sits at a training kiosk and the desk scene shows a PC monitor. The launch panel says whose PC it is; the live proof should check it reads as "a PC shown to you", not as a second device in the room.
- **Shared engine work.** The `play` stage, its flip and the practice slot are shared with ca11 (and `play` with ca08 and ca16). They should be built once, and ca17 built after them.

## 11. Needs the owner's yes

1. **One shell or two.** ca17 is a single defend-only shell by the owner's earlier decision (`AW/e17/defend.json:2`), listed in both seeded courses.
   - **A (this plan): keep one shell, and let it carry the attacker stage.** Its variant changes from defend-only to full; its folder, ids and listings stay. Cost: a one-id validator exception, a per-episode override in the generator, and a check of Hacktivity's listing. No new mission row, check form or title art. Both courses get the outsider's part.
   - **A2: keep one shell and keep it defend-only.** No `play` stage; both halves run inside `defend.practice`. No validator exception and a smaller generator change, but the progress strip reads "Defend" while the player is the outsider, there is no flip, and ca17 stops sharing the batch's stage.
   - **B: add a full shell `ca17_acceptable_use`** and leave the present one defend-only with "Your week" alone. No exception needed. Extra cost: a mission row, course listing, check-form wiring, title art, a kit ledger entry and a second voicing pass.
   Recommended: A.
2. **The new engine pieces**: ca17's share is the shared-desk scene, its lint, the validator exception and the generator override. The `play` stage, flip and practice slot are asked for under ca11.
3. **Voicing**: 9 new Nilesh clips.
4. **The trailer**: (a) film the four gameplay takes as scripted before the build; (b) build first and update the take helper to get past the desk and the week, cut unchanged; or (c) hold it and re-script to open on the desktop. With (a) or (b) the trailer does not show the outsider's part and its "defend only" note is corrected in the script.
5. **The mission's display name**, "Acceptable use: spot it": keep, or change now that the player is first the outsider.
6. **A practitioner read** of the desktop and visit text before build.

## 12. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A goal and a desktop to click inside the first two minutes |
| F2 challenge | 2 | The rummage is easy by design; the week has two routes to think about and a one-slip question after a clean Run |
| F3 agency | 3 | Every one of the five calls changes a visit; the rummage is free and its summary varies |
| F4 characters | 1 | Staff appear by role; Nilesh gets one exchange, which knows what the player did |
| F5 pace | 2 | About 15 minutes, three screen sections |
| F6 replay | 2 | Flip tiles and Run again as often as wanted |
| O1 goal and method | 3 | The player is the outsider and takes the file |
| O2 reasoning | 3 | Every click says what it gives and why it was open |
| O3 transfer | 3 | Portal or ask, leave protection on, own sign-in, shared drive, lock; each has a visit it stops |
| O4 tone | 2 | Habits shown with reasons, nobody named |
| A1 accuracy | 2 | Pending a practitioner read |
| A2 safe takeaway | 3 | Pattern level only |
| P1 practice | 2 | Applied unprompted with both outcomes shown, on the desk the player has just seen |
| Total | 31 / 39 | Release bar 26, no zero |
