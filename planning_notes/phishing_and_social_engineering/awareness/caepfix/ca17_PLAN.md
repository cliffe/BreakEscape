# ca17 Acceptable use: episode plan (R5, folded 27 Nov)

Scope: `scenarios/ca17_acceptable_use_defend/`, the episode's only shell. Plan only; nothing is built. Changes made after the practitioner read, the wrong-choice pass and the owner answers are listed in section 13.

The attacker moment uses the batch's shared `play` stage and the prevention uses the shared `defend.practice` slot, both in the block shapes set out in `ca11_PLAN.md`.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `public/break_escape/js/minigames/episode-runner/episode-runner-minigame.js`; `SO` = `public/break_escape/js/minigames/framework/social-overlay.js`; `PM` = `public/break_escape/js/utils/pc-monitor.js`; `V` = `scripts/validate_social/awareness.rb`; `S` = `scenarios/ca17_acceptable_use_defend/scenario.json.erb`; `AW` = `planning_notes/phishing_and_social_engineering/awareness`; `GEN` = `AW/gen_e8_e17_shells.py`; `KT` = `test/js/social-awareness-office-kit.test.mjs`; `TK` = `tools/video/takes/ca17`; `HK` = the Hacktivity repo's `db/seeds/awareness_event.rb`.

## 1. The lesson

What the player should be able to say afterwards: "The rules are there because someone outside can use what we leave open. This time it took two or three slips lining up on one PC, because the other habits held. Next time one might be enough, so each one counts. Where I get software, whether I leave protection on, whose sign-in I use, where a file goes, whether I lock the screen: those are mine to decide. When I'm not sure, I ask first, and the answer is often yes."

## 2. Why the present episode needs a new shape

The episode is a sort drill and an inbox. The drill's intro lists the rules (`S:475`) and the cards restate them, so there is little to work out, and the player never sees why any rule exists. There is no attacker side.

## 3. The attacker moment: "Lunchtime at the dispatch desk"

This is the episode's `play` stage. Its launch panel copy, in `strings.stages.play`: "You're someone outside Tarrowby. Last week you put a 'free PDF converter' where a search would find it. Somebody at the dispatch desk installed it. The shift is at lunch, and your converter can get one file out before they're back. Have a look round and choose." Never a test, an exercise or an audit.

Mechanic: **a desktop to search, and one thing to take.** New scene (section 7). The screen is the shared dispatch PC inside the game's monitor frame. There is no clock, no order and no turns. The player clicks things, and each click answers one question: what does this get me? The decision is what to spend the one send on.

| Thing on the desktop | What the outsider learns |
|---|---|
| Account name on the taskbar: "Accounts supervisor" | "You are whoever is signed in. The shift shares this sign-in, so today you're Accounts." |
| Shield icon, greyed: "Paused 'indefinitely' since Monday" (the shared PC's own consumer antivirus, fictional product "Ridgeline Shield") | "Paused 'indefinitely' since Monday. Nobody checked your converter when it arrived." |
| The converter in the installed list | "Yours. It asked to be installed, and this PC said yes without asking anyone." |
| File on the desktop: `Customers_all` | "Every customer, address and contact. It's on the desktop, so it opens for anyone signed in here." Button: Send this one. |
| File on the desktop: `Rota_wk32` | "Who is on which shift this week." Button: Send this one. |
| Folder: Accounts shared drive, holding `Supplier_bank_details` | "Opens for Accounts, so it opens for you. Bank details are what a convincing change-of-account letter is built from." Button: Send this one. |
| Yellow note stuck to the monitor frame | "Paper, on the monitor. You're not in the room, so you can't read it. Whoever stands at this desk can." |
| Screen lock: "Never" | "No use to you from where you sit. It matters to whoever walks past this desk." |
| Browser history: the match on the broadcaster's site, a bank visit | Match: "Nothing here for you." Bank: "It signed itself out and no password was saved, so not this time. A saved password would have been the best thing on this PC." Football is the harmless personal use; the bank is not held up as an example of it. |
| Taskbar: Log off with nothing | Ends the visit empty-handed. |

No look line says what a file is worth. The three file lines say what the file is and why it opens, and the player judges which is worth the one send. The verdict comes in the summary.

How it ends. The player presses Send on one of the three files, or logs off with nothing. A summary panel then says what the pick relied on and what it never needed. The panel has one button, "See what happened". The visit is finished when that button is pressed, and that is also when a real prize sets the landed global.

- Customer list: "You used: the converter, the paused protection, a file left on the desktop. You didn't need: the Accounts sign-in, the shared drive."
- Supplier bank details: "You used: the converter, the paused protection, the Accounts sign-in. You didn't need: the file on the desktop."
- Rota: "You used your one send on a rota. Nobody pays for a rota. The customer list was two icons along."
- Log off with nothing: "You left with nothing. There were two files here somebody would have paid for."
- Every summary ends: "Two things were no use to you from outside: the note and the unlocked screen. They are for someone else." Under it, one footer line: "Real software like this takes more than one file: saved passwords, open sessions, whatever it can reach. One send is this game's limit."

Either real prize sets the stage's landed global. The rota and logging off finish the stage without it. Closing with the X is not an ending, on the desktop or on the summary panel: nothing is written, the stage stays open and the kiosk offers the desktop again with the send unspent, as the shared stage does for any unfinished result.

Why it is fun. Snooping on somebody's desktop with one send to spend. Every click pays out or tells a small joke, the personal-use items turn out harmless, and there is a wrong thing to take that the desktop does not label. About two and a half minutes.

Why this teaches. Each rule in the one-page list turns up as something the outsider is glad of. The two real prizes rest on different habits (a file left on the desktop; a shared sign-in), which is the either-or the week then turns on. The pick itself tests the outsider's judgement of worth, not a habit; the habits are tested in the week, and the summary's "used" and "didn't need" lists are what carry the either-or across. The two things staff worry about most (football, the bank) give the outsider nothing.

Level of detail. The converter is "something that asked to be installed". No tools, no steps, no names of real software. What the outsider can do is limited to looking and sending one file.

## 4. The prevention moment: "Your week at that desk"

The flip panel turns the seat round. Landed: "You got out with something worth selling. Rewind to Monday. This is your desk and your shift." Missed: "You came away with nothing worth having. It was there to take. Rewind to Monday. This is your desk and your shift."

The week is the `defend.practice` step, on the same desktop in the same frame. It is a combination puzzle: five calls, set in any order, nothing marked, and nothing happens until the player presses **Run the lunchtimes**.

The five calls arrive once, in day order, each as it would on a PC and each with its ordinary pressure. All five are a staff member's own call.

1. **Monday, the route planner is crawling.** The shared PC's antivirus, the one that came with it ("Ridgeline Shield", a made-up product), offers: "Pause protection: until restart / indefinitely". Pause it, or leave it on and tell the desk. (A consumer product on an unmanaged shared PC, where whoever is at the keyboard can pause it. On a managed work PC with tamper protection a clerk could not, and the honest points say so.)
2. **Tuesday, a price list won't open and the two o'clock run needs it.** A search result offers the free converter with an Install button; the software portal icon is on the desktop; "Message the service desk" is on the taskbar. (The portal has one.)
3. **Wednesday, Accounts is out and an invoice needs checking.** The note on the monitor has her password. Anyone at this desk can read it. Sign in as her and stay signed in, or ask the desk for access in your own name.
4. **Thursday, the customer export Accounts asked for is ready.** Leave it on the desktop for her, or put it in the Accounts shared drive. The prompt says what the drive is: "Anyone here can put a file in. Only an Accounts sign-in opens what's there."
5. **Friday, lunch.** The match is on. Watch it (fine), and on the way out: Lock, or leave it.

The Thursday wording carries the rule. A dispatch sign-in can put a file into the Accounts drive and cannot open it afterwards, so software running as the clerk cannot either. Without that, "own sign-in with the file on the shared drive" would stop nobody, because whatever the clerk can open, the converter can open as the clerk.

Once all five are answered they sit along a strip under the desktop, one tile a day, each showing the player's call. Pressing a tile steps it to its next option (Tuesday has three). Then Run.

Run plays two lunchtimes against the strip, each as a few short lines down the screen. Above them, one line per day whose call was held by asking shows the desk's reply, so the safe choice reads as quick and normal: Monday, "Desk: Leave it on. We'll look at the route planner." Tuesday, portal: "Portal: Price-list reader installed, ten minutes."; service desk: "Desk: Portal version installed for you, ten minutes." Wednesday, "Desk: Access in your own name, ten minutes." Thursday and Friday hold by a file move and a lock, so they have none. On-screen text only, shown at Run and never before.

- **Visit one, the converter.** Lines: gets on, is checked, who am I, what can I reach. It gets through when the converter was installed, and protection was paused, and either the Accounts sign-in was left open or the file is on the desktop.
- **Visit two, someone at the desk.** A caller left alone at the dispatch counter for two minutes. Lines: is the screen open, who am I, what can I reach. It gets through when the screen was unlocked, and either the Accounts sign-in was left open or the file is on the desktop.

How a line reads. Each line has one of three states. **Open**: the call slipped and the visitor goes on. **Stopped here**: the call was held and the visit ends, for example "Stopped here: the screen was locked", with a smaller line under it for what was still open behind that point ("Still open behind it: the customer file on the desktop"). **Held, and passed**: only for the sign-in and the file, when one was held and the other was open: "You were signed in as yourself. The file was on the desktop, and that opens for anyone." A visit that nothing stops ends with a file gone, and the panel names the one call that would have stopped it earliest.

The rule is fixed and is data. Each call is either held or slipped, which gives 32 sets of calls. (The strip has 48 tile states, because Tuesday's portal and service desk options both hold the same call.) Over all 32: no single held call stops both visits; no single slip lets either one through; three different pairs of calls stop both (the lock with protection left on; the lock with no converter; own sign-in with the file on the shared drive); the caller needs two slips to line up and the converter three.

**Three things to find out.** After the first Run a short list appears beside the strip. Each line ticks when a Run shows it, and the first Run counts if it happens to fit. Any strip that fits counts, and each has more than one that does.

1. "Let one call slip, and only one. Does anyone get in?" (Five ways; nobody does. "This time, one slip. The next thing they needed wasn't there.") This one is a demonstration with a fixed answer, and it is the one a single flip from an all-held strip reaches.
2. "Slip three, hold two, and still stop both visitors." (Three pairs out of ten. "Two calls stopped these two. Three different pairs do it, and a third visitor would come a way none of them covers. That's why the sheet has five lines.") A Run that stops both with more than two held gets a near line and no tick: "Both stopped. You held more than two."
3. "What does the converter need? Let it through with as few slips as you can." (Two ways out of ten. "Three things had to line up for the converter. The caller only needed two.") A Run that lets it through on four or five slips gets a near line and no tick: "It got through. It didn't need all of those."

**Carry on** appears after the second Run on a changed strip, so every player makes at least one experiment; the three finds are offered, not required. Changed means at least one call has moved between held and slipped since the first Run. Stepping Tuesday from the portal to the service desk changes the tile and not the call, so it does not count. The player may flip tiles and Run as often as they like. Nothing about the week is scored or kept beyond the fact that it was done. A player who closes the week part-way starts it again from Monday.

The honest points, stated on the panel: holding one thing stopped one visit, and the others matter because the next visitor comes a different way. Protection that is on stopped this converter; a newer one might get past it, which is why the sign-in and the file still count. One slip did not get anyone in this time, and real cases show one can: each call counts. On most managed work PCs you can't switch protection off; if anything ever offers to let you, that is one to ask about.

Then, unchanged:

- **The 'can I?' sort** (existing bank of 22 cards, nine drawn, scored, Ask first always scores). One text change: the intro drops its list of rules, since the player has just seen them at work.
- **The inbox** (existing six items, scored).
- **Debrief, one added on-screen sentence:** "Fake file converters are a real and current trick." Generic on purpose: no real organisation is named in game text.

Last, in the room and optional:

- **One question for Nilesh.** Talking to Nilesh after the kiosk is finished, he is on his way to the yard and has time for one question. The player picks one of three: is lunchtime football all right; can I use a colleague's sign-in to cover; and one drawn at build from the bank's other Ask first cards (the work laptop abroad, a game on the work phone, or your own laptop while yours is repaired). He answers whichever is asked. For the first two he adds that it was on the sheet. For the third he says what he needs to know and then says yes. Asking first is shown costing a minute and getting a yes. The converter is not one of his three; the episode has shown it already.

## 5. How it differs from the other reworked episodes

- **ca08**: one move at a time against a person who reacts, with no slots and no Run; its defender picks one response and the player's own hour replays from that moment. **ca17**: the attacker half has no turns and no person, only a screen to search and one send to spend. The defender half is a strip of five switches and a Run button, order does not matter, and the two visits are fixed, not the player's own.
- ca11: marking cells on a document. ca16: one message sent to eight people and a board of their replies, no clock. ca03: a voiced call with look-ups on public pages, no clock.
- Shared with ca08, and accepted: both show an attacker's visit after the defender has chosen.
- ca15 (same firm) has a free PDF tool as an inbox item and the genuine reply that the approved one is on the software portal. ca19 (another firm) has a blocked-file prompt and a file left on the desktop, both as defender choices. Neither shows these from outside. ca17 keeps the converter, uses ca15's name "software portal", and gives the desktop file a different cost from ca19's (copied here, lost there).
- The USB stick is left out; ca15 has three stick beats.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_tarrowby`.
- Nilesh Solanki (host), Fatima Begum and Chidi Okeke (ambient). No staff are named on the desktop except by role.
- No new character art, no new NPC. Desktop icons come from the existing PC desktop set; the monitor frame and its paper note are the game's own (`PM:395`, `mountPcMonitor`, with `postitHtml`). The shell names no wallpaper, so the frame shows the shared one (`PM:516-520`).

## 7. Changes, with file pointers

Source of truth. The shell is generated in two steps: `GEN` (e17 block from `:596`, built at `:987`) reads `AW/e17/defend.json` and `AW/e17/full_only.json` (which holds the drill) and writes the shell, and the office kit step (`AW/apply_training_room.py`) then dresses the room from the kit row. Every scenario change goes into those fragments and the generator, and both steps are run again. An edit to the `.erb` or `mission.json` alone would be undone.

Engine. Items 1 to 3 are the batch's shared pieces, specified in `ca11_PLAN.md` and built once; ca17 adds nothing to their shape.

1. **`play` stage (shared).** The id joins `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`), the validator's `STAGES` (`V:24`) and `FACILITATOR_KEYS` (`V:580`); it stays out of `ATTACK_ARTEFACT_STAGES` (`V:44`), so a full ca17 needs no attack block (`V:71`). The episode carries a `play` block `{ scene, params, landedGlobal? }`. The launch panel copy is the shared `STAGE_COPY.play` default (`ER:103`), which ca17 overrides with `strings.stages.play`. The shared play branch passes `unsafeBeats` to every scene as an optional param; ca17 has no `mistake` stage, so its scene accepts the param and ignores it. Here: `scene` is `shared-desk`, `params` hold the desktop config in look-round mode, and `landedGlobal` is a new scenario global, declared false and set true when the summary of a real prize is closed with its button. It is required here because `play` comes before `flip`.
2. **Flip for a play stage (shared).** The flip reads the landed global and shows `strings.flipHeading`, then `strings.flipPlay.landed` or `.missed`. ca17 must carry its own `strings.flipHeading` ("The same desk, from the chair"): the fragment has none, and the view's default is "Your message, from the other side" (`public/break_escape/js/minigames/episode-runner/flip-view.js:51`, `:214`), which is wrong for an episode with no message. Completing the play stage records `sent: { kind: 'play' }` in episode state, as the shared stage does in every order; ca17 keeps nothing else there for it. The shared branch completes the stage only on a normal close with `finished: true`, as the guess stage does today (`ER:1271`, `ER:1778-1780`). The scene returns that from the summary panel's one button, after any Send and after "Log off with nothing", and writes the landed global in the same step, immediately before it. It never writes false. The X, on the desktop or on the summary, closes without a finished result and writes nothing, so a reopened desktop can never inherit a landing from a run the player abandoned.
3. **Practice slot in defend (shared).** `defend.practice { scene, params, strings }` runs first in the defend stage, ahead of the sort drill, in the chain the drill and concern form already use (`EM:279-311`, `EM:412-446`; launch order `ER:1294-1320`), with a `practice: { done }` record so a reopen skips it. The record needs a `cleanPractice` in `readState` and `completeStage` beside the drill's and the concern form's (`EM:590-594`, `EM:640-641`), `practice` joins the reserved state keys (`EM:74-75`), and `practice` is added to the `defend` object in `scripts/scenario-schema.json`, which rejects unknown keys. Here: `scene` is `shared-desk` in week mode.
4. **Stage order (ca17's own registration).** The validator's stage orders are a fixed list (`V:265-277`). ca17 registers `brief play flip defend debrief` for its own episode, the same order ca11 and ca08 use.
5. **The shell becomes a full-variant episode with a `_defend` id.** An attack stage is dropped from a defend-only shell (`EM:233-234`) and a defend-only shell may only list brief, defend, debrief (`V:27`), so the variant changes from `defendOnly` to `full`. The folder, scenario id, episode id, globals and mission row keep their names: the defend prefix is built from the id alone (`EM:52`, `V:1118`), so `resultGlobal` and saved state survive. Two things reject this today and are part of the work:
   - **Validator.** A full episode whose id ends in `_defend` is an error (`V:283-284`). Add a named one-id exception beside the check-mission one, with a validator test for it (`test/js/validator-social-awareness.test.mjs`) and a test that any other full `_defend` id still fails. No other validator check stands in the way: the sent-mail check returns nothing without an attack block (`V:1160-1162`), step-away is not set, and ca17 has no facilitator strings.
   - **Generator.** `defend_only()` hard-codes the variant and the three stages (`GEN:916`, `:919`), deletes every `flip*` string (`GEN:900-901`), keeps only three stage strings (`GEN:902-906`), copies only defend-half keys (`GEN:856-868`), reads the brief and scope note from the fragment's `_defendOnly` block (`GEN:907`, `:918`) and declares a fixed set of globals (`GEN:930-936`). Add a per-episode override in the e17 config: variant, stage list, string keys to keep (`flipHeading`, `flipPlay`, `stages.play`, `stages.flip`), string keys to drop (`defendOnly`, which only a defend-only debrief shows), extra episode keys (`play`), extra globals (the landed global). The brief and scope note stay in `_defendOnly` with new text. The other twelve shells must come out byte for byte as before; a generator test checks that (`AW/test_office_kit.py` already imports the generator).
   - **What else reads the variant.** Nothing under `app/` or `lib/` in this repo reads `variant` or the suffix, `mission.json` carries no variant, and `AW/title_art.py:19` lists ca17 by its folder name. Two effects to accept: the debrief's "defence only" lead no longer shows (`public/break_escape/js/minigames/episode-runner/debrief-view.js:461`), and each measurement block ca17 writes is labelled `full` from the build onwards (`public/break_escape/js/systems/awareness-measure.js:60`, `:82`), so a report split by variant moves ca17 across on that date.
   - **The kit.** The kit row (`AW/office_kits/episodes.json:684-695`) stays tier S with `attack: false` and the concept panel is not touched, so the tier S tests keep passing (`KT:627`, `KT:652-663`). Those tests also set a wording rule for everything new in `strings` and `debrief`: never the phrase "To a real attacker", and no "have a word with" in the concept panel.
   - **Hacktivity.** No code there reads the suffix or a variant (`app`, `lib`, `config` and `db/seeds` searched). The seed lists ca17 in three courses, not two (the fragment's note at `AW/e17/defend.json:2` says "both" and is out of date): Handling data and conduct (`HK:231`), the Complete programme (`HK:258`) and Refresher drills, where it is drill 17 of 20 (`HK:69`, `HK:132`, `HK:269`). The seed's words go out of date in each. ca17 is listed with the spot-it brief (`HK:81`, `HK:119`). Comments say it has no full version (`HK:38`, `HK:40`, `HK:230`). The data-conduct description ends "there is no attacker to play" (`HK:226-227`), which also covers ca11 and ca16. The Refresher drills description promises "Twenty short spot-it drills, one per topic: no attack to run" for "sessions under 30 minutes" and "buyers who prefer the spot-it format" (`HK:266-267`); under this plan one of the twenty opens with the outsider's part and runs 16 minutes where the other nineteen run 8. The seed's tests pin the listings and one test name says "E17 spot-it" (`test/lib/awareness_event_seed_test.rb:155`, `:174`). Section 11 items 2 and 9. Post-build Hacktivity item (not done here, owner yes recorded in section 11): ca17-7 renames the episode "Acceptable use", so the listing name in each of the three courses, the listing brief (`HK:81`, `HK:119`), the "E17 spot-it" test name and the Refresher drills wording (ca17-2) change together on a Hacktivity branch, with tests (PARALLEL_WORKERS=1) and the hash to BE0.
   - **Tests that describe ca17 as defend-only** need their comments corrected and one full-shell case added for it: `test/js/social-awareness-rule-of-thumb.test.mjs:63-64`; `test/js/social-awareness-fragment-erb-parity.test.mjs:114` skips every `_defend` folder.
   - **Learners who have already played.** Saved state keeps the stages a learner has done and the runner opens the first one not done (`EM:576-578`, `EM:242-245`). Someone part-way through gets the desk next. Someone who finished keeps their score and done global, and finds the kiosk offering the desk and the flip once more before it reads finished again, while Nilesh already speaks his finished line. Accepted; nothing is migrated.
6. **Shared-desk scene (ca17's own).** New directory `public/break_escape/js/minigames/shared-desk/`, a model and a view, with two modes.
   - Look-round mode: `items[{id, kind, label, look, uses}]`, `prizes[{item, lands, relies[], summary}]`, `leave { label, summary }`. The result is finished when the summary panel's one button is pressed, after a Send or the leave control, and carries whether it landed; the landed global is written in that same step. An X before that button returns no finished result and writes nothing.
   - Week mode: `week[{id, day, prompt, options[{id, label, holds, reply?}]}]`, where `reply` is the desk's one-line answer shown at Run when that option is the one set, and is optional; `visits[{id, lines[{layer, open, stopped, passed?}], needs}]`, where `needs` is the list of layers a visit requires with one either-or group; `finds[{id, ask, test, shown, near?}]`, where `test` is one of a fixed set the model knows (exactly one slip; both stopped with exactly N held; a named visit through with exactly N slips) and `near` is the line for a Run that meets the test's outcome with the wrong count; and `minRuns` (2). The model compares strips by which calls are held, never by which option is showing: that comparison decides whether a second Run is on a changed strip.
   - The model is pure, and the visit rules and the finds are data. The week's five calls, the Runs and the ticks live in the scene while it is open; all that reaches episode state is the shared `practice: { done }`, so nothing grows and the shared record needs no ca17 fields.
   - The scene is a social overlay of its own, not something drawn inside the kiosk bezel (the bezel belongs to the runner, `ER:382-414`; children start through `launchChild`, `ER:1229-1320`). It mounts the monitor frame with `mountPcMonitor`, which needs only the scene's container and game container (`PM:396-398`) and registers its listeners through the scene (`PM:523-527`). It puts its own themed X on the bezel (`SO:86-91`), because a social overlay turns the framework's X off (`SO:27-29`; `PM:425-432` moves a framework X only when there is one). No social overlay uses the monitor frame yet and the frame's CSS is scoped to `.minigame-container.pc-view` (`public/break_escape/css/pc-monitor.css:6`), so the live proof must cover the frame, the note, the X, Esc and a narrow window.
   - Register beside the others (`public/break_escape/js/minigames/index.js:198-283`) and add the files to the JS test harness copy lists.
7. **Validator (ca17's part).** Checks for the shared-desk config inside the shared `play` and `defend.practice` lints. Look-round: every prize names a real item; at least one prize lands and at least one does not; every `relies` entry is a layer the week has. Week: every option names a real layer; every call has at least one option that holds and one that slips; `reply`, where present, is a non-empty plain string and only on an option that holds; every layer is needed by at least one visit; no single held layer stops every visit; no single slip completes any visit; at least one strip stops every visit; every find has at least two sets of held calls that satisfy it, counted by held calls and not by tile states.

Each ships with unit tests, a focused test scenario and a live browser proof.

Scenario (through the fragments and generator):

- `variant` full; stages `brief, play, flip, defend, debrief`; add the `play` block, `strings.stages.play`, `strings.flipHeading`, `strings.flipPlay` and `defend.practice`; declare the landed global; drop `strings.defendOnly`.
- Drill: intro string only (`S:475` after regeneration). The card bank, `drawCount` 9 and draw rules stay.
- Brief and scope note: "authorised exercise" wording may stay where the scenario is designed with it (owner answer s3), and stays out of the trailer. The brief and scope note at these lines currently carry it; this design does not use it: the new brief and scope note are written without it, and the old removal list below applies. The old removal list: remove "authorised exercise" in `AW/e17/defend.json:193, 199, 218, 219` and `GEN:605` (these produce `S:5`, `S:403`, `S:418`). The new brief says the player is first the outsider and then at the desk.
- Duration 12 becomes 16, and the mission description (which now opens "Sort everyday 'can I?' moments") gains the desk: the generator's e17 minutes and description (`GEN:612`), which produce `S:402` and `mission.json`. The length is section 11 item 3. The display name becomes "Acceptable use" (item 7, owner answer): the generator's display name and the mission row change with it, and the brief and the drill intro stop calling the episode "spot it". Grep both, `mission.json` and the generator for "spot it" before sign-off.
- No new event mapping. The host's quiet mapping fires on the first state write (`S:733-738`) and releases at the debrief (`S:755-760`), so the room is quiet about six minutes longer than now.

Ink:

- `scenarios/ca17_acceptable_use_defend/ink/nilesh_solanki.ink` (written by the generator, so the change is in the generator's ink template for e17): the welcome line at `:24` stays word for word, because the trailer's opening uses its cached clip. It mentions the cards and the inbox and not the desk; the brief panel carries the new shape. The finished branch of the hub (`:21-22`) gains the one-question choice, once, and then falls back to the present finished line. His offer reads the landed global: one wording if the player got away with something, one if they did not.
- Fatima's `ca17_react` in the office kit is not touched. It fires on `kit_defend_done` after 1.5 s (`S:813-820`); Nilesh gains no mapping, so the two never speak together.

### What this does to the ca17 trailer

`docs/video/scripts/ca17_trailer_script.md` is scripted and voiced; its takes have been dry-run and not recorded.

| Take | Depends on | After this plan |
|---|---|---|
| `t01_nilesh_talk` | Nilesh's welcome line (`nilesh_solanki.ink:24`, cached clip), first visit, `kit_quiet` seeded | Unchanged |
| `t02_room_wide` | Room, NPC and kiosk positions | Unchanged |
| `t04_sort_cards`, `t04b` | `toIntro` presses Start and then needs "Open the cards" within 8 s (`TK/_ca17.mjs:52-53`, called at `TK/t04_sort_cards.mjs:17, 22`); seven named cards and `drawCount` 9; a guard after Start sorting that matches "Not sure which bin" or "Our rules in one line" (`TK/t04_sort_cards.mjs:29`) | **Breaks after the build.** Start now leads to the play panel, then the flip and the week, before "Open the cards", so the helper throws. The cards and the draw are unchanged. The guard's second phrase no longer exists once the intro is rewritten; its first phrase is the Ask first bin's hint (`S:465`) and still guards wherever that hint is shown |
| `t05_inbox`, `t05b` | The same `toIntro` route (`TK/t05_inbox.mjs:12`), then the nine picks and the six inbox items | **Breaks after the build**, same cause. The inbox is unchanged |
| `t06_room_end`, `t07` | A fresh game with `kit_quiet` false; Fatima and Chidi at the drinks machine | Unchanged |
| Script and take notes | The script's Status line and Shape paragraph say ca17 is defend only, with no attacker and no flip (`ca17_trailer_script.md:3`, `:7`); `docs/video/takes_ca17.md` and `docs/video/scout/ca17_scout.md` describe the same shell | Out of date. No narrator line says it, so no voiced clip changes |

Nothing spoken or shown in the scripted cut changes. The four gameplay takes must either be recorded before the build, or `toIntro` gains steps that play through the desk and two Runs of the week and the guard regex is updated. Starting those takes from a seeded state past the new steps would be quicker, but the take runner has not been shown to seed an object-valued state global. The owner chooses in section 11 item 6.

## 8. New spoken lines (estimate 9)

- Nilesh, 9: the offer of one question in two versions, by whether the player got away with something (2), three answers of two lines each (6), a closing line after the answer (1).
- Fatima and Chidi: none.

Sample: Nilesh, "Football's on the sheet, second line. Next time, ask me the one that isn't."

On-screen text to write: 10 desktop items with their lines, 5 look-round summaries (three files, log off, and the shared last line), 5 week moments with two or three options each, 4 desk replies (Monday, Tuesday's two options, Wednesday), the debrief sentence on fake converters, the footer line under every summary, about 20 visit lines across the two visits (open, stopped, held and passed, "still open behind it"), 3 finds with their shown lines and 2 near lines, the play launch copy, the flip heading and its two wordings, the new brief and the new drill intro. None of it may use the phrase "To a real attacker".

## 9. Length

About 16 minutes, against 12 today: welcome and brief 1, lunchtime at the desk 2.5, your week and the Runs 4, sort 3, inbox 4, debrief 1.5. A player who chases all three finds adds about two minutes.

For comparison, the course's full episodes are listed at 15 or 16 minutes and their spot-it twins at 8; the other reworked plans come to 12 to 13 (ca08), 13 to 14 (ca03), 13.5 (ca11) and 17 (ca16). So 16 is ordinary for a full episode and twice the length of a twin. ca17 has no twin, and the same shell is what Refresher drills lists among nineteen 8-minute drills. Whether 16 is right is section 11 item 3.

## 10. Risks

- **Accuracy.** Both visits must read as plausible and stay patterns. A security practitioner should read every desktop line and visit line before build. The practitioner read was done on 27 Nov (`ca17_PRACTITIONER_READ.md`: 0 Blocker, 3 Major, 4 minor, all folded in, section 13). Answered: a clerk could pause protection only on an unmanaged shared PC with a consumer product, so Monday is now that, with a made-up product; no line says protection would always catch a bait; software acting as whoever is signed in is put correctly; "one file out" is not a how-to, and the summary footer now says one send is the game's limit; the caller's two minutes are looking and copying only. A human practitioner may still read the finished screens in the live proof. "Ridgeline Shield" goes through the real-business name check in `BRAND_SET.md` before build, as "Novak" does in ca08. Checked by web search on 27 Nov: no antivirus or security product or company of that name found (nearest: ShieldApps' "Shield Antivirus", and Ridgeline International, a US defence-sector firm, neither the same name), so the name stays.
- **The shared drive's permissions carry one of the three pairs.** "Own sign-in with the file on the shared drive" stops both visits only if a dispatch sign-in can put a file in the Accounts drive and cannot open it. Thursday's prompt says so. The practitioner read found it plausible (a file share or cloud file request can be set up so), though not the default, so the drive stays and Thursday's prompt keeps its rule line. The "hand it to Accounts and keep no copy" fallback is not needed.
- **Tone.** The first half shows a shift's habits. Every item carries its ordinary reason, nobody is named, and the outsider's lines are pleased, not scornful. The second visitor is "a caller at the counter", with no role that would point at drivers or visitors as a group.
- **The second find could be misread as "two calls are enough".** Its shown line says three different pairs do it and a third visitor would need another, and the panel's honest points repeat that the next visitor comes a different way.
- **The week's safe answers may look obvious** on the first pass, straight after the look round. Each moment carries its pressure, the portal icon and the desk button are on screen but never pointed at, nothing is marked before Run, and the step does not close until the player has changed the strip and run it again.
- **The shell's id says `_defend` while its variant is full.** Renaming would break saved state, globals, the mission row, the voice cache folder and the trailer takes, so the name stays, at the cost of one validator exception.
- **A player can waste the send or log off with nothing.** The flip's missed wording covers both and the week still plays. A player who closes the desktop with the X comes back to it.
- **The required experiment is small.** One flip from an all-held strip and a second Run is enough for Carry on, and it ticks the first find. The two finds that are real puzzles (three pairs out of ten; two sets out of ten) are optional. Accepted: the step is practice, not a gate, and a playtest should report how many players try the second and third.
- **Returning learners** who finished the old shell are offered the desk once (section 7, item 5).
- **Three sections on a screen** (desk, sort, inbox). The desk is a different activity from the two that follow. If the whole still drags, the drill's draw drops from nine, which would mean changing the trailer's card take.
- **Frame change.** The player sits at a training kiosk and the desk scene shows a PC monitor. The launch panel says whose PC it is; the live proof should check it reads as "a PC shown to you", not as a second device in the room.
- **Shared engine work.** The `play` stage, its flip and the practice slot are shared with ca11 (and `play` with ca08 and ca16). They should be built once, and ca17 built after them.

## 11. Needs the owner's yes

Background for anyone reading this section on its own. ca17 is the Cyber Aware episode on acceptable use, set at the fictional haulier Tarrowby Logistics. Today it is one short episode with no attacker part: the learner sorts "can I?" cards and handles a six-item inbox, about 12 minutes. This plan puts two new parts in front of those. First the learner plays an outsider looking round a shared PC through a fake PDF converter a member of staff installed, with one file they can take. Then the learner sits at that PC for a week, makes five everyday calls, and watches whether two visitors get in. Nothing is built yet. Each item below says what is being asked, what the plan assumes if nobody answers, and what the alternative is.

1. **One episode or two.**
   - Asked: should the existing ca17 episode gain the outsider's part, or should that go in a second, new episode?
   - The plan assumes (A): one episode. The existing one gains the outsider's part and keeps its name, its saved progress and its place in every course. Internally its type changes from "defend only" to "full", which needs one named exception in the validator and a per-episode setting in the generator. Its measurement records are labelled "full" from the day of the build, so a report split by type moves ca17 across on that date. Learners who already finished it are offered the new part once. No new mission row, check form, title art or second voicing pass.
   - Alternative (A2): one episode, still typed "defend only", with both new parts placed inside the defend stage. No validator exception. The progress strip would read "Defend" while the learner is playing the outsider, there is no change-of-seat panel, and ca17 stops sharing the stage the other reworked episodes use.
   - Alternative (B): a second, new episode `ca17_acceptable_use` carries the outsider's part and the week, and the present one is left exactly as it is. This costs a mission row, course listings, check-form wiring, title art, a kit ledger entry and a second voicing pass. It is the only option that leaves Refresher drills untouched (item 2).
   - Recommended: A.
   - Owner answer (27 Nov, ca17-1): default accepted, A.

2. **ca17 in the Refresher drills course.**
   - Asked: Hacktivity's seed lists ca17 in three courses: Handling data and conduct, the Complete programme, and Refresher drills. Refresher drills is sold as "Twenty short spot-it drills, one per topic: no attack to run", for "sessions under 30 minutes" and "buyers who prefer the spot-it format". Under option A of item 1, one of its twenty would open with the outsider's part and run about 16 minutes, where the other nineteen run 8. What should that course do?
   - The plan assumes: ca17 stays in Refresher drills and the course description is reworded so it no longer promises that none of the twenty has an attack to run.
   - Alternative: take ca17 out of Refresher drills, leaving nineteen drills and no acceptable-use refresher. Or choose B in item 1, which keeps the present short episode for this course.
   - Any of these is a Hacktivity seed change with its tests (item 9).
   - Owner answer (27 Nov, ca17-2): default accepted. ca17 stays in Refresher drills and its description is reworded; done after the build.

3. **Length: 16 minutes, up from 12.**
   - Asked: is about 16 minutes acceptable for this episode?
   - The plan assumes: yes. The new parts add about six and a half minutes (the desk 2.5, the week 4) and the old parts lose a little. The course's other full episodes are listed at 15 or 16 minutes; the other reworked ones come to between 12 and 17.
   - Alternative: hold it near 12 by drawing six sort cards in place of nine (about a minute saved, and the trailer's card take would need re-recording) and cutting the inbox from six items to four (about a minute and a half, and the inbox score changes). Or accept 16 only for the two longer courses by choosing B in item 1.
   - Owner answer (27 Nov, ca17-3): default accepted, 16 minutes.

4. **New engine pieces.**
   - Asked: a yes to build what is specific to ca17: the shared-desk scene (the desktop and the week), its validator checks, the one-id validator exception and the generator setting from item 1.
   - The plan assumes: yes, and that the three shared pieces (the `play` stage, the change-of-seat panel that follows it, and the practice step inside defend) are approved and built once under the ca11 plan, before ca17.
   - Alternative: none within this plan. Without the scene there is no rework.
   - Owner answer (27 Nov, ca17-4): default accepted.

5. **Voicing.**
   - Asked: a yes to voice 9 new lines for Nilesh Solanki, the host (an offer of one question in two versions, three answers of two lines each, and a closing line).
   - The plan assumes: yes, after a dialogue review of the new lines. His existing welcome line is kept word for word, because the trailer uses its recorded clip; it mentions the cards and the inbox and not the desk.
   - Owner answer (27 Nov, shared s5): default accepted, after a dialogue review of the new lines. This fold adds no voiced line; the nine stand.
   - Alternative: leave the one-question exchange out. The episode loses its only moment where a character reacts to what the learner did; nothing else depends on it.

6. **The ca17 trailer.**
   - Asked: the trailer is scripted and voiced, and its gameplay takes are not yet recorded. Four of those takes drive the kiosk from Start straight to the cards, which stops working once the desk and the week sit in between. Which route?
   - The plan assumes (a): record the four gameplay takes as scripted before the build. The cut is unchanged and does not show the outsider's part; the script's note that ca17 is "defend only" is corrected.
   - Alternative (b): build first, then update the take helper to play through the desk and two Runs of the week. Same cut, more take work.
   - Alternative (c): hold the trailer and re-script it to open on the outsider's desktop. New narration and voicing.
   - Owner answer (27 Nov, ca17-6): default accepted, (a). Shared s3: any "authorised exercise" wording stays out of the trailer.

7. **The display name.**
   - Asked: the episode is listed as "Acceptable use: spot it". "Spot it" is the course's label for the short version with no attacker part. Keep it or change it?
   - Owner answer (27 Nov, ca17-7, changed from the default): rename it "Acceptable use". The title art (if it carries the name), the brief, the drill intro, `mission.json`, the generator and the Hacktivity listing follow. The Hacktivity part is a post-build item and is not edited here.
   - Superseded plan assumption: the name was to be left as it was.

8. **A practitioner read before build.**
   - Asked: a security practitioner reads every desktop line and every visit line before anything is built.
   - The plan assumes: yes, and that the read checks five points in particular. Could a clerk at a firm like this pause protection at all (if not, Monday becomes "Allow" on a blocked-file prompt)? Is it put correctly that installed software acts as whoever is signed in? Is "one file out" a fair picture and not a how-to? Is a shared drive that staff can put files into and only Accounts can open plausible here (if not, Thursday becomes "hand it to Accounts and keep no copy")? Is the caller's two minutes at an open screen described as looking and copying and nothing more?
   - Alternative: build first and read after, at the risk of rewriting on-screen text and re-proving the scene.
   - Owner answer (27 Nov, shared s4, changed): read first, by an Opus agent asking itself the questions with web searches. Done: `ca17_PRACTITIONER_READ.md`, folded in (section 13). Item closed.

9. **Hacktivity seed wording.**
   - Asked: a yes to change words in Hacktivity's course seed (`db/seeds/awareness_event.rb`), with its tests. Hacktivity is a separate repository and every edit there is asked for first.
   - The plan assumes: yes, after the build. ca17's listing brief stops being the spot-it brief (`HK:119`, text at `HK:81`); the comments that say it has no full version are corrected (`HK:38`, `HK:40`, `HK:230`); the Refresher drills description follows item 2 (`HK:266-267`). The Handling data and conduct description ends "there is no attacker to play" (`HK:226-227`); that sentence also covers ca11 and ca16, which gain an attacker part in the same batch, so it changes once for all three and belongs to the batch, not to ca17.
   - Alternative: leave the seed alone. Nothing breaks, because no Hacktivity code reads the episode's type, but three course pages would describe ca17 wrongly.
   - Owner answer (27 Nov, shared s2): default accepted, with ca17-7's rename added to the same edit. Post-build, on a Hacktivity branch, with tests; nothing in Hacktivity is edited in this plan.

## 12. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A goal and a desktop to click inside the first two minutes |
| F2 challenge | 2 | What to take has a wrong answer; the week has three finds with several answers each and a required second Run |
| F3 agency | 3 | The pick changes the summary and the flip; every one of the five calls changes a visit |
| F4 characters | 1 | Staff appear by role; Nilesh gets one exchange, which knows what the player did |
| F5 pace | 2 | About 16 minutes, three screen sections; length is an owner item |
| F6 replay | 2 | Flip tiles and Run again as often as wanted, with three things to look for |
| O1 goal and method | 3 | The player is the outsider, chooses the prize and sees what it depended on |
| O2 reasoning | 3 | Every click says what it gives and why it was open |
| O3 transfer | 3 | Portal or ask, leave protection on, own sign-in, shared drive, lock; each has a visit it stops |
| O4 tone | 2 | Habits shown with reasons, nobody named |
| A1 accuracy | 3 | Practitioner read done 27 Nov; its three Majors are folded in |
| A2 safe takeaway | 3 | Pattern level only |
| P1 practice | 2 | Applied unprompted with both outcomes shown, on the desk the player has just seen |
| Total | 32 / 39 | Release bar 26, no zero |

## 13. Changes since FINAL (27 Nov)

Wrong-choice pass (`NPC_WRONG_CHOICE_PASS.md`): "no" for ca17, so nothing was taken from it. Engine rulings kept as they were: the `play` stage, `landedGlobal` written in the finishing step, a non-landing finish, and ca17's own `strings.flipHeading`. No new voiced line was added.

1. Section 1 lesson: "one slip on its own didn't let anyone in" becomes "This time it took two or three slips... Next time one might be enough, so each one counts." Reason: real trojan-converter cases needed one slip; the old line invited "one slip is fine". Source: `ca17_PRACTITIONER_READ.md`, Major 3.
2. Section 4 first find: shown line now opens "This time, one slip." Reason: matches change 1. Source: same, Major 3.
3. Section 4, Monday: the pop-up becomes the shared PC's own consumer antivirus ("Ridgeline Shield", fictional) offering "until restart / indefinitely". Reason: a clerk can pause protection only on an unmanaged shared PC; managed PCs with tamper protection do not allow it. Source: same, Major 1; CA0 ruling (fictional name, no real brand).
4. Section 3 shield row: "Paused 'indefinitely' since Monday. Nobody checked your converter when it arrived." Reason: follows change 3. Source: same, Major 1.
5. Section 4 honest points: added "On most managed work PCs you can't switch protection off; if anything ever offers to let you, that is one to ask about", and "one slip did not get anyone in this time, and real cases show one can". Reason: removes a false comfort for staff on managed PCs, and repeats change 1. Source: same, Majors 1 and 3.
6. Section 3 browser history row: the bank line now says it signed itself out with no saved password, "so not this time", and that a saved password would have been the best thing on the PC. Reason: on an infected PC, saved passwords and open sessions are what this malware takes; the old line taught that personal banking on a shared PC is harmless. Source: same, Major 2.
7. Section 3 summaries: one footer line under every summary ("Real software like this takes more than one file... One send is this game's limit"). Reason: says the one-send limit is the game's, not real life's. Source: same, minor 1.
8. Section 4, Wednesday: added "Anyone at this desk can read it." Reason: the note itself is a slip, not only the sign-in. Source: same, minor 4.
9. Section 4, mechanic (desk replies): Run shows one desk-reply line per day whose call was held by asking (Monday, Tuesday with either option, Wednesday); the week model gains an optional `reply` per option and the validator checks it. Reason: the safe choice reads as quick and normal ("Portal version installed for you, ten minutes"), not as the slow option. On-screen text only, three lines. Source: same, mechanic proposal.
10. Section 4, debrief: one generic on-screen sentence, "Fake file converters are a real and current trick." Reason: names the real source of the bait. The practitioner's optional wording named a real agency; declined, since no real organisation is named in game text. Source: same, minor 2.
11. Section 7 and section 11 item 7: display name becomes "Acceptable use"; the brief and drill intro stop saying "spot it"; grep before sign-off. Reason: owner answer ca17-7. Sources: `tmp/handover/ac0/caepfix_answers_2026-11-27.md`; practitioner read, minor 3.
12. Section 7, Hacktivity bullet: listed as a post-build item (rename in three course listings, listing brief, test name, Refresher drills wording). Reason: ca17-7 and ca17-2 touch the Hacktivity listing and the owner's yes covers it after the build; nothing there is edited here. Source: same answers file.
13. Section 7, brief and scope note: "authorised exercise" removal softened to "may stay where designed, never in the trailer". Reason: owner answer s3. Source: same answers file.
14. Section 10 accuracy and drive risks: marked answered (clerk pause, bait claim, signed-in model, one file out, two minutes). The drive is plausible, so keep it and the Thursday prompt, and drop the "keep no copy" fallback. Source: `ca17_PRACTITIONER_READ.md`, Q1 to Q6.
15. Section 11: each item records its owner answer (items 1 to 4, 5, 6, 7, 9 default or changed as in the answers file); item 8 closed as done (answer s4 "read first"). Source: answers file.
16. Section 12: A1 accuracy 2 becomes 3; total 31 becomes 32 of 39. Reason: the practitioner read is done and its Majors are in. Source: practitioner read.
17. Fold check Major 4: section 7 item 6 (look-round mode) now finishes on the summary panel's one button, writes the landed global in that step, and an X on the summary writes nothing. Source: `FOLD_CONSISTENCY_CHECK.md` (Major 4), CA0 ruling.
18. Fold check ca17-1: the Tuesday desk reply now has separate portal and service desk wordings; the section 8 text count is 4 desk replies. Source: `FOLD_CONSISTENCY_CHECK.md` (ca17-1).
19. Fold check ca17-2: "authorised exercise" is dropped from the brief and scope note, following s3 (out of trailers); the removal list applies and the open-for-build question is deleted. Source: `FOLD_CONSISTENCY_CHECK.md` (ca17-2), CA0 ruling.
20. Fold check ca17-3: business-name check on "Ridgeline Shield" done by web search; no real product of that name found, so it stays. Source: `FOLD_CONSISTENCY_CHECK.md` (ca17-3), CA0 ruling.

Declined: the practitioner's alternative Monday (a download warning on a forum add-on), because the CA0 ruling took the recommended fix; the FBI wording in minor 2 (above); anything from the wrong-choice pass (recommendation "no").

Owner items from this fold: none new. Post-build Hacktivity item: listing rename to "Acceptable use", listing brief, "E17 spot-it" test name, Refresher drills description. The "Ridgeline Shield" name check is done (change 20).
