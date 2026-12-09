# ca11 Misdirected data: episode plan (R5)

Scope: `scenarios/ca11_misdirected_data/` (full) and `scenarios/ca11_misdirected_data_defend/` (twin). Plan only; nothing is built.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `FV` = `.../episode-runner/flip-view.js`; `V` = `scripts/validate_social/awareness.rb`; `TR` = `scripts/validate_social/triage.rb`; `S` = the full scenario's `scenario.json.erb`; `T` = the twin's. Line numbers are from 27 Nov and will move.

## 1. The lesson

What the player should be able to say afterwards: "Before I send, I check who it's going to and what's in the file. If it has gone to the wrong place, I tell the data protection lead the same day, even if the other person says they've deleted it."

Three habits:

1. Send less. A file that carries only what the recipient needs is worth little to anyone else.
2. Check the address, not the name.
3. Say so the same day. A change made on Tuesday can still be reversed before Friday.

## 2. Why the present episode needs a new shape

The full variant opens with four two-option beats (`S:412-485`). One option in each pair is plainly careless, so nothing is decided, and there is no attacker to play. This plan removes that stage and gives the player one thing to do on each side, with the same sheet in their hands both times.

## 3. One story, one calendar

Everything in the episode happens in a single week and a single version of events.

- **Monday, late afternoon.** Yusuf Demir on the Care Laundry desk at Carrholme means to send Sam Whitaker in Payroll the overtime figures. The address book lists three "Sam W" entries, with Whitaker and Whitlow one line apart, and he picks "Sam Whitlow", and attaches the HR staff export instead of the overtime file. The Sam Whitlow entry is the front-office mailbox at Hollinsbrook House, a customer: `office@hollinsbrook.example`. Whoever is on the front desk there reads it. (Stale: the shipped address is `office@hollinsbrookhouse.example`, in sheet-marker-defaults.js. The forged resend note at the copier points at a look-alike Payroll address, `payroll@carrholme-services.example`.)
- **Tuesday morning.** Someone on that front desk opens it before Sam does. The player is that person. (Section 4.)
- **Tuesday afternoon.** Sam Whitlow sees the email, deletes it and replies to say so. He is honest throughout and is never anything else.
- **Wednesday morning.** The player is on the Care Laundry desk at Carrholme. (Section 5.)
- **Friday.** Pay day.

Sam's reply is true and the file has still been used. That is the case for habit 3. The taker has no name, no face and no lines beyond the notepad, and Yusuf is a colleague who made an ordinary slip in a badly laid-out address book, never the cause. The episode says so in its own words (section 5).

## 4. The attacker moment: "The notepad"

Framing on screen: "Tuesday, the front office at Hollinsbrook House. This came into the office inbox overnight. It isn't for you. Sam will deal with it later. You saw it first." No test, audit or exercise wording anywhere.

The covering email sits above the sheet: "Sam, overtime for Friday's run. Any queries ring Payroll on 214, they'll take you through security as usual."

The sheet has six staff rows and eleven columns: name, department, payroll number, date of birth, home postcode, mobile, start date, hours, rate, next-of-kin phone, manager. One row's date of birth is a visible dash. One person's department is Payroll.

Mechanic: **sheet marker**, taker mode (new, section 8). The goal is on screen: "Get someone's Friday pay sent to you."

Rules, all of them:

1. The player picks one row. Its name goes on the notepad at the side, free.
2. They jot up to four more cells from that row onto the pad. The reason for the limit is on screen: "A caller who stops to look something up gets asked more questions. Have your answers ready."
3. Before the first call the screen says: "Payroll will check who you are. If you can't answer, you'll hear what they asked for." They press "Ring Payroll". Payroll's questions appear one at a time in a reply strip under the sheet, and the pad answers each one it can. This is text in the sheet view, with no phone scene and no voice.
4. Payroll asks for payroll number, date of birth and postcode, in that order. The call stops at the first one the pad cannot answer, and that question stays on screen: "Date of birth?" / "Give me a second, I haven't got it to hand." / "Ring back when you have."
5. Between calls the player may swap any cell on the pad. They may also change row, which clears the pad and costs nothing.
6. Three calls, with the number left shown beside the Ring Payroll button from the start. A run ends on landing or on the third failed call. There is no retry inside a run. Whether the kiosk lets a finished episode be played again is not something the engine does today (a reopened kiosk shows the finished state), so assume one run per game (owner item 9).

The rows:

- The row with no date of birth cannot land. The dash is on the sheet before any call, so reading the sheet avoids it. A dash jotted on the pad does not answer the question. If the player rings on it anyway, the call costs a call and stops at the date-of-birth question like any other (or at the payroll number first, if that is missing).
- The Payroll row fails at once and costs a call: "That's my desk-mate. Who is this?" It is the only row that punishes a pick, and the department column and the covering email together give it away.
- Any of the other four rows can land: "Bank details changed. It'll take effect for Friday."

How it plays. A failed call reveals one question, the first the pad could not answer. The cases for a first pad on a row that can land, worked through:

| First pad holds | Calls |
|---|---|
| All three of payroll number, date of birth, postcode | Lands on call 1 |
| Any two | Call 1 stops at the missing one; lands on call 2 |
| Any one | Call 1 and call 2 each reveal one question; lands on call 3 |
| None | Calls 1 to 3 reveal one question each; no call is left to use them. Does not land |

The pad holds four cells, so a player who adds what they learned always has room (they swap out a cell that was no use). If the player first picks the Payroll row, call 1 is spent and only a pad that already holds two of the three can land in the two calls left.

A player who knows none cannot land in a run. That is intended, and it is signposted twice: the line before the first call says a refused call tells you what was asked, and the reveal below names all three questions. Most people will write the payroll number and the date of birth, miss the postcode, hear it asked, and land on call two. The designed losing path is a first pad of hours, rate and other pay columns.

Either way the stage ends on the same reveal: the three questions, the three cells that answer them lit on the sheet, and one line. Landed: "Three columns out of eleven. Hours and rate, the reason this file was sent, were no use to you." Did not land: "These three were all it took. Hours and rate, the reason this file was sent, were never asked for."

Why it is fun. It is a small deduction against a limited notepad, the knock-backs say something true, and the dull columns turn out to be the keys. Target two to three minutes, no stall over 90 seconds.

What it teaches. Which details do harm (the ones an organisation uses to check who you are), why this person and not that one (anyone but the colleague Payroll sits beside), and that the harm lands days after the mistake.

How it differs from the rest of the batch. No browsing, no live or voiced call, no cards or slots, no timer. The player marks a table in advance and commits; the help-desk episode (ca03) has them look answers up while a voiced caller waits. The same table comes back on the other side.

## 5. The flip and the prevention moment

Flip. Heading "Wednesday morning". Landed: "The change went in yesterday. Friday is pay day. Now you're on the Care Laundry desk at Carrholme, where your colleague Yusuf sent that email on Monday. Everything from here is what stops it." Did not land: "Payroll didn't take it from you. Somebody else on that front desk had the file open by lunchtime and made the call you didn't. Now you're on the Care Laundry desk at Carrholme, where your colleague Yusuf sent that email on Monday."

Prevention is two actions.

**5a. Send it properly** (sheet marker, sender mode; a practice step at the start of the defend stage, in both variants). Lead-in: "Payroll still needs Monday's overtime figures. Send them again, properly." The overtime file is built from the HR export, so the player has the same eleven columns. They strike out columns and pick the recipient from three address-book rows that show the same short name, "Sam W": Sam Whitaker (Payroll, internal address), Sam Whitlow (Hollinsbrook House, tagged "External") and a second internal Sam in another department. Their addresses differ. Send is always allowed. Before it goes, picking the external Sam shows the warning a real mail system would give: "This recipient is outside Carrholme." The player can carry on anyway. It is on-screen text only, with no art or voice.

Needed: name, payroll number, hours, rate. Manager is accepted either way. Everything else should go.

The result screen tests the player's own file against Payroll's three questions:

- Payroll number: "Has to be there. Payroll can't pay overtime without it. That is why it makes a poor security answer: it is on every payslip and every pay file."
- Date of birth and postcode, each: gone, "A caller holding this file can't answer that one"; left in, "A caller holding this file can."
- Best result: "Your file answers one of Payroll's three questions, and it's the one that was never a secret."
- A needed column struck: "Payroll would send this back."
- Sent to the outside address: where it went and what it carried. If the warning was shown: "The warning was there. One second to read the address is the habit."
- Beside the player's file, a second column headed "Monday, Yusuf": the same address book with "Sam Whitlow (Hollinsbrook House, External)" picked, and the same eleven columns with none struck, because he attached the HR export and not the overtime file. Under it, three lines that put the cause on the address book: "Whitaker and Whitlow, one line apart under 'Sam W'." / "An 'External' tag and a warning, and both are easy to click past at the end of a day." / "The whole export went, not the overtime file." The column is read-only and appears only on the result screen, never before the player sends, so it cannot give away the trap. Both variants show it.

The twin shows the same screen with one extra line first, since its player has not seen the notepad: "Payroll checks callers by payroll number, date of birth and postcode."

**5b. Desk inbox** (existing triage set `e11_carrholme_desk`, six items, scored). Four are passed on and two are ordinary work, so "report everything" loses marks. One of the four is a fake.

| Item | Status | Right call |
|---|---|---|
| Yusuf Demir (the colleague who sent it, with his headshot), forwarding Sam Whitlow's reply: "Sam at Hollinsbrook says it wasn't for him and he's deleted it. I'd attached the HR file by mistake too. Since it's gone, do we still need to tell anyone?" (`e11_wrong_sam_breach`, id kept) | Rewritten. The key message. The pull is real: it does look dealt with | Report. Only Report counts; the review text for Report is below |
| Payroll's weekly notice to the desk mailbox: "One bank-detail change was taken by phone on Tuesday for someone on your team. We don't put names in email. Ring us if that is a surprise." | New. A real message from a real sender | Report; part marks for Verify |
| "Carrholme Payroll" from a look-alike address, asking the desk to confirm bank details, and quoting a real payroll number and start date (`e11_payroll_lookalike`, id kept) | Rewritten. The inbox's one fake. Its true details came from Monday's file | Report |
| Wychbourne Court's care summary sent in by mistake (`e11_wychbourne_inbound`) | Kept | Report |
| The cardigan update (`e11_cardigan_update`) | Kept | Routine |
| A colleague: "Sent this week's rota to Sam Whitaker in Payroll. Checked the address this time!" Rota attached, names and shifts only | New. Looks like the same mistake and is not | Routine |

Removed: the police call (`e11_police_disclosure`) and Gareth Hale's request for his data (`e11_sar_everything`).

Review text for Report: "Yes. You tell the data protection lead, and you tell Yusuf you're doing it with him. Owning up the same day is what let Payroll reverse the change before Friday. The address book put two Sams next to each other, and that is what gets fixed." Reporting is shown as doing it with Yusuf, never as reporting him.

The Payroll notice names nobody because the player may have landed any of four rows, and because Payroll would not put a name and a bank change in one email.

Outcome shown. The key message has two endings in its own fields (`ifTrusted` and `reportReply`, `S:201-202`):

- Reported: "Logged as a personal data breach that morning. Tomasz rang Payroll, who found Tuesday's change and reversed it before Friday's run. The six people on the sheet were told the same day what had gone out and what to watch for. The file held dates of birth, home addresses and contacts for six people and had sat in another firm's inbox, so the lead judged it a risk to them and told the ICO, the UK's data protection regulator. A firm has 72 hours to do that from when it finds out. Payroll now rings back on the number it holds before changing anyone's bank details."
- Not reported: "Nobody told the data protection lead. On Friday one person's pay went to a stranger's account. Carrholme paid her again the following week; the first payment never came back. The other five had still not been told their details were out, and the 72 hours a firm has to tell the regulator had passed before anyone who could do it knew. Carrholme still had to tell the ICO, late, and explain why."

The set already writes `kit_key_caught` for this message id, counting Report only (`S:164-171`), and Tomasz's sign-off already branches on it (`ink/tomasz_wisniewski.ink:36-48`). No new message global is needed. His line names Payroll's phone check as the weak control, so the fault does not sit with Yusuf, and in the reported branch it thanks Yusuf for owning up and the player for reporting with him.

Accuracy rules for whoever writes the copy:

- The 72 hours run from when the organisation knows, and it knew when the colleague did. Never write that the player has 72 hours.
- Not every misdirected email goes to the regulator. The data protection lead decides; staff bring it to them and do not make that call. Here the file held enough to pass Payroll's check, so the lead reports it. That would be true even if nobody had used it.
- "He says it's deleted" lowers the risk. The breach is still recorded and the lead still decides.
- Telling the people on the sheet is part of the good ending every time it is described.
- "Report" in this inbox means "pass to the data protection lead". Nothing in the copy reports Yusuf, calls him careless or puts the cause on him; the cause is the address book and a check that can be passed by phone.

## 6. Cast and rooms reused

- Room `training_room`, type `room_aw_carrholme`, unchanged.
- Tomasz Wiśniewski (host). Yusuf Demir keeps his present role, the printout step-away and his lines, and is now the colleague who sent the file (owner answer ca11-8). He is in the room and speaks four new lines (section 9).
- Text-only names: Sam Whitlow (Hollinsbrook House), Sam Whitaker (Payroll), Wychbourne Court. The person at Hollinsbrook's front desk is unnamed. Yusuf is not a row on the sheet.
- No new art, no new NPC.
- New on-screen copy says "data protection lead". Existing copy and Tomasz's kept lines say "the DPO" and stay; the defend intro already glosses the term (`S:496`).

## 7. Shared pieces and the batch

The shared attacker stage id is `play`, used by ca08, ca11, ca16 and ca17. Those plans take the shapes below from this file, so they are written out in full.

- **Block.** `play: { scene, params, landedGlobal? }`. `scene` is a registered scene type. Launch-panel copy is not on the block: the episode shell carries one default `STAGE_COPY.play`, and each episode overrides it with `strings.stages.play { heading, text, button }`.
- **Orders.** `play` may sit before `flip` (ca08, ca11, ca17: `brief play flip defend debrief`) or after it (ca16: `brief mistake flip play defend debrief`). Each episode adds its own order to the validator whitelist; the first to land adds the shared one.
- **`landedGlobal`.** Required, and a declared boolean, only when `play` precedes `flip`. Optional when it follows.
- **State.** The stage records `sent: { kind: 'play' }` in every order. When `play` follows `flip` the record is never read, and it stays in the state (the test bridge's `sentHeld` reads true through defend) because only the flip clears it.
- **Flip.** With `play` before `flip`: `strings.flipHeading`, then `strings.flipPlay.landed` or `.missed` as the lead, and the aftermath list only if the episode carries `flipAftermath` and the play landed. ca11 carries none.
- **Extra scene param.** The play branch passes every scene an optional `unsafeBeats` (built from the sandbox recap, which gains a `beat` id field). The notepad ignores it.
- **Practice.** `defend.practice: { scene, params, strings: { launchHeading, launchText, launchButton } }`, record `practice: { done: true }`.
- **Validator.** `play` stays out of `ATTACK_ARTEFACT_STAGES`. `play` is added to `STAGES` and, by hand, to `FACILITATOR_KEYS`.

## 8. Changes, with file pointers

Engine, six items.

1. **`play` stage.**
   - Block on the episode: `play: { scene, params, landedGlobal? }`. `scene` is a registered scene type.
   - Launch panel: add a default `STAGE_COPY.play` (`ER:103-112`). `_renderLaunch` is reached only when `STAGE_COPY[stage]` exists (`ER:501`), so without the entry the stage would fall through to the finished view. The per-episode copy is `strings.stages.play { heading, text, button }`, which `_stageCopy` already merges over the default (`ER:883-888`).
   - Extra scene param: the branch passes `unsafeBeats` as an optional param, from a sandbox recap that gains a `beat` id field (shared with ca16).
   - `EM:36-37`: add `play` to `STAGE_IDS` and `ATTACK_STAGES`. `stagesFor` (`EM:226-238`) then runs it once in a full episode and drops it from a twin.
   - `childLaunch` (`EM:698`): `{ kind: 'play', sceneType: play.scene, params: play.params }`; null without a block.
   - Runner (`ER:1229-1290`): a branch beside the guess stage's (`ER:1265-1275`). On a finished result it calls `_completeWhileAway('play', { sent: { kind: 'play' } })`. A result that is not finished leaves the stage where it is.
   - `cleanSent` (`EM:249-270`): keep `{ kind: 'play' }`, as it keeps `{ kind: 'guess' }` at `EM:262-264`. Without this the record is rewritten as an empty mail record.
   - The scene writes `landedGlobal` true when the attempt lands, in the same finishing step that reports the finished result (the summary's button), never earlier. Closing with X writes nothing. It never writes false; the global is declared false. That is this scene's choice and not a rule of the shared branch: to the runner a finished result means only that the scene is over, landed or not, and another scene may write its global true or false on every finish, as ca08's does.
   - A scene closed part-way restarts from its first screen with all its tries. Nothing about tries is stored.
   - **Finishing without landing.** The shared runner branch completes the stage only on a finished result, so the notepad must report one on every ending, not only on a landing. Taker mode has two routes that do. The third failed call ends the run: the scene writes nothing to `landedGlobal` (it stays false), shows "Payroll has stopped taking your calls" with one button, "See what happened", and on that button returns `{ finished: true }`. A "Stop calling" button, beside Ring Payroll once at least one call has failed, ends the run the same way, so a player who has seen enough does not have to burn the last tries. Both finish through the same code, `_completeWhileAway('play', ...)` marks `play` done, and the flip reads `playLanded` as false and shows `strings.flipPlay.missed`. Closing with X before either ending is not an ending: the stage stays open and the scene restarts with all three calls, so X is a free fresh run until the player lands or finishes one. That is accepted for one run per game (owner item 9), because a player who keeps restarting is still working the sheet.
   - Default label in `STAGE_LABELS` (`step-strip.js:14-17`).
   - The state record is kept in every order. With `play` before `flip`, completing the flip clears it (`EM:653`) after the flip has read it.
2. **Practice slot in defend.**
   - Block: `defend.practice: { scene, params, strings: { launchHeading, launchText, launchButton } }`.
   - It runs first in the defend chain, ahead of the drill, the concern form and the privacy panel (`ER:1294-1320`).
   - `practicePending(episode, state)` and a `practice: { done: true }` record kept in episode state so a reopen skips it, on the drill's pattern (`EM:279-311`). The record also needs a `cleanPractice` read in `readState` (`EM:590-592`) and in `completeStage` (`EM:640`); without it `readState` strips the key on every save. Add `practice` to `RESERVED_STATE_KEYS` (`EM:74`).
   - Runner: a `practice` case first in `_stageCopy` (`ER:877`) and first in the launch chain (`ER:1294`), saving the record as the drill does (`ER:1300`).
   - It is not an attack stage, so a twin runs it.
3. **Flip after a play stage.**
   - `playLanded(episode, globals)` beside `guessLanded` (`EM:759`): true when `play.landedGlobal` is set and that global is true.
   - `_flipProps` (`ER:985`): after the montage test, `if (sent?.kind === 'play')` return `{ message: null, page: null, call: null, play: true, missed: !playLanded(...) }`.
   - `renderFlipView` (`FV:204`): a `play` prop. With it, the heading is `strings.flipHeading` and the lead is `strings.flipPlay.landed` or `strings.flipPlay.missed`. No replay and no tells; the aftermath list shows only when the episode carries `flipAftermath` and the play landed (ca08 uses it, ca11 does not). Continue is unchanged. `getState().shown` reports `'play'` or `'playMissed'`.
   - This applies only when `play` comes before `flip`. An episode that runs `play` after its flip (ca16) keeps the flip it has.
4. **Sheet marker minigame.** New directory `public/break_escape/js/minigames/sheet-marker/`, model and view. Config: `sheet { columns[], rows[] }`, `note`, `mode`, `taker { goal, tries, padSize, padReason, questions[{ column, ask, stall }], rowRules[{ row, reply, costsTry }], landedGlobal, strings }`, `sender { need[], optional[], recipients[], questions[{ column, kept, struck }], strings }`. Every string set with `textContent`. Register in `minigames/index.js` beside the other episode scenes (`:213-226`); add the files to each JS test harness copy list.
5. **Validator.**
   - `V:24`: add `play` to `STAGES`; the step-label check (`V:564-573`) reads it from there. `FACILITATOR_KEYS` (`V:580`) is a literal list, so add `play` to it by hand.
   - `V:39-42` and `V:265-277`: stage orders are a whitelist. Add this episode's order, `brief play flip defend debrief` (the same order ca08 and ca17 use, so whichever lands first adds it once). ca16 adds `brief mistake flip play defend debrief` itself. Extend the error text at `V:249`. Each later episode adds its own order.
   - Leave `ATTACK_ARTEFACT_STAGES` (`V:44`) alone. A stage list with none of those stages is not asked for an `attack` block (`V:70`, `V:151-155`), which is what lets a play episode omit it. Warn when an episode whose only attack stage is `play` carries one.
   - New checks beside `mistake_checks` (`V:737-757`): stage without a block; block without the stage; a block in a twin; `play.scene` not registered; `strings.stages.play` present but missing a heading, text or button. When `play` comes before `flip`: `landedGlobal` is required and declared as a boolean, `flip.mode` is absent, and `strings.flipPlay.landed` and `.missed` are both present. When `play` follows `flip`: `landedGlobal` is optional and the flip keeps its mode. A `play` episode whose fragment carries no flip strings must carry its own `strings.flipHeading`; the flip view's default is "Your message, from the other side".
   - `defend.practice.scene` is registered.
6. **Schema.** Under `socialAwarenessEpisode` (`scripts/scenario-schema.json:3073`): `play` in the `stages` enum, the `play` block, `defend.practice` and `strings.flipPlay`. The episode, `defend` and `strings` all reject unknown keys, so each must be added. `strings.facilitator` also lists stage ids with unknown keys rejected (`scripts/scenario-schema.json:3369-3378`), so add `play` there to match `FACILITATOR_KEYS`, and add `play` to the stage-id lists in the descriptions of `strings.stages` and `strings.facilitator`.

Proof for the non-landing route: a unit test that the third failed call, the row with no date of birth rung three times, and "Stop calling" each return `{ finished: true }` with `landedGlobal` still false; a unit test that X before an ending returns no finished result; and a live run on the real path that fails out, reaches the flip with the missed wording, continues to defend, and survives a reload, plus a second live run that closes with X part-way and finds the scene restarted with three calls.

Each item ships with unit tests, one focused test scenario covering both sheet-marker modes and both stage orders, and a live browser proof of the full path: play, flip, practice, inbox, debrief, with a reload at each step.

Scenario:

- `S:400-406`: stages `brief, play, flip, defend, debrief`.
- `S:412-485`: delete the `mistake` block; add the `play` block and `strings.stages.play`. `S:486-488`: delete the `flip` block. `S:507-524`: delete `flipMontageByChoice`; add `flipPlay`.
- Add `stepLabels`: `play` "The notepad", `flip` "Wednesday" (the default flip label is "Your message", `step-strip.js:15`).
- `S:83-386`: the inbox in section 5b. `outcome.messageGlobals` and `messageCaughtVerdicts` stay as they are (`S:164-171`). New and rewritten reportable items carry `isPhish: true`, as the set's present ones do (`S:192`); the Payroll notice takes `verdictPoints` for Verify, on the Wychbourne item's pattern (`S:353-355`). Reword the set's copy at `S:104-147` to fit one fake.
- `S:408-411`: add `defend.practice`.
- Every "authorised exercise" goes: `S:5`, `S:399`, `S:493`, `T:5`, `T:396`, `T:411`, and `mission.json:3` in the full folder. Grep both folders before sign-off.
- `S:494`, `S:495`, `S:499`, `S:503-505`: flip heading, team line, all-right line and concept panel to match. The concept panel names the 72 hours and telling the people affected.
- `T:397-434`: add `defend.practice`; same inbox; reword `T:411-412`. `T:395`: `durationTargetMin` 10.
- `mission.json` in both: description and duration.
- New global, full only: `kit_ca11_landed`, declared false, named in `play.landedGlobal`.

Ink:

- `scenarios/ca11_misdirected_data/ink/tomasz_wisniewski.ink` and the twin's copy: welcome and sign-off. The sign-off keeps its `kit_key_caught` branch (`:36-48`); the full copy adds `VAR kit_ca11_landed` and a second branch on it. The pair of lines after the sign-off (`:51-53`) stays.
- Yusuf's four lines (section 9) go in a ca11-only knot guarded by a ca11 variable, in each ca11 folder's ink, so the shared `scenarios/_office_kit/ink/yusuf_demir_ambient.ink` stays as it is and the other episodes are untouched. If that proves awkward at build, the shared kit file takes the change instead and the other episodes' routes are re-run.
- Scenario copy for Yusuf as the sender: the key message sender and headshot (`S:83-386`), the "Monday, Yusuf" column and the external warning on the sender mode's result screen (`sender` config in the sheet marker, section 8 item 4), and the flip lines naming him.
- Yusuf's lines fire from new event mappings appended at the end of his list (server keys by index): the lead-in when `defend.practice` launches, the address-book line when it completes, and the two outcome lines on `kit_key_caught`. Each line plays once. The live proof checks that each is heard while the kiosk is open.
- Run every ca11 ink route before a hash is sent.

## 9. New spoken lines (estimate 15: 11 Tomasz, 4 Yusuf)

- Tomasz, full: welcome (3), sign-off by whether the key message was reported and whether the call landed (4).
- Tomasz, twin: welcome (2), sign-off by whether the key message was reported (2).
- Yusuf, both variants (4, owner answer ca11-8; drafts for dialogue review): after the player's send, "The address book had Whitaker and Whitlow one line apart, both under 'Sam W'. It does that to everyone."; at the inbox, the key message's two outcomes, reported "Glad we said it the same day. Payroll got there before Friday." and not reported "When Sam said he'd deleted it, it felt finished. That's the part that fools you."; and a lead-in before the send, "That Monday email was mine. Payroll still needs the figures, so go on, send them again." None of the four blames him, and none reveals the trap before the player sends.
- Tomasz's reported sign-off thanks Yusuf by name (one of the four sign-off variants, re-voiced in the same count).

Existing voice. Samples:

- "Payroll changed a bank account on three answers down the phone. That's ours to fix, and we have. They ring back now, the way IT does."
- "He did delete it. I believe him. It had been open in that office for half a day by then."
- "Six people needed telling that morning, and the regulator inside three days. Neither of those can start until somebody says."

Nothing is spoken inside the kiosk. On-screen text to write: the framing and covering email, three questions with a stall line each, the Payroll-row reply, two reveal lines, two flip lines, the sender result lines (about 9), two new inbox items and two rewritten ones with review text, and the reworded set strings. All of it is dialogue-reviewed before any voicing is asked for.

## 10. Length

| Part | Full | Twin |
|---|---|---|
| Welcome and brief | 1.5 | 1.5 |
| The notepad | 2.5 | |
| Flip | 0.5 | |
| Send it properly | 2 | 2 |
| Inbox, six items | 5 | 5 |
| Debrief and sign-off | 2 | 1.5 |
| Total, minutes | 13.5 | 10 |

`durationTargetMin`: 14 full, 10 twin.

## 11. Risks

- Pad size and number of calls are guesses until someone plays it. Both are config. Target: at least seven first-time players in ten land within three calls. If fewer do, go to four calls before touching the questions or the rows.
- Passing a phone identity check also appears in ca03. The hands differ (a table marked in advance here; a voiced call kept up with there) and the lessons differ, but the fiction is close and ca11's fix repeats ca03's. Tomasz's line nods to it. Play the two back to back before release.
- The three-question check is a pattern in a fictional firm, at the level of any news report on pay diversion. Payroll's fix is shown in the same episode.
- The fake now quotes details from the sheet. Its payroll number must match a sheet row that can land, and the review text must say where the details came from.
- Completion globals keep their present names.
- Six engine items is a lot for one episode. Items 1, 2, 3, 5 and 6 are shared with three other episodes; the sheet marker is used twice per run and in both variants.

## 12. Needs the owner's yes

Owner answers of 27 Nov are recorded on each item. Items 1 to 5 and 9 took their defaults, item 8 was changed (Yusuf is the sender), item 6 is done (s4), item 7 is the shared clip total (s5, default accepted). Item 10 is answered by s2 (default accepted): the seed edit is done after the build, with ca16 and ca17, on a Hacktivity branch. Shared: s3, "authorised exercise" wording can stay in the scenario where designed but stays out of trailers (it goes from ca11's scenario here as planned in section 8, so it is not in play); s4, practitioner read before build, done (`ca11_PRACTITIONER_READ.md`).

Each item says what is asked, what the plan assumes, and what the alternative is. The plan can be built once items 1 to 4 are answered; the rest can follow.

1. **New engine pieces** (answer ca11-1: default, yes). A new minigame, `sheet-marker`, in which the player marks cells on a table: in "taker" mode they jot a victim's details onto a notepad and ring Payroll (section 4), and in "sender" mode they strike columns out of a file and pick a recipient (section 5a). With it come a `play` stage (the attacker step, shared with ca08, ca16 and ca17), a practice slot at the start of the defend stage, and a flip view that follows a play stage. Nothing existing marks a table. Section 8 lists the six items.
2. **Who the taker is** (ca11-2: default). Assumed: an unnamed person on the front desk at Hollinsbrook House (a customer) reads a shared office mailbox before Sam Whitlow does, and Sam stays honest and deletes the email. The alternative is a what-if in which Sam is dishonest, which needs the inbox rebuilt around a second, separate version of the week. Recommended: the shared mailbox.
3. **One fake stays in the inbox** (ca11-3: default). Assumed: the look-alike "Carrholme Payroll" email stays, rewritten to quote details from the leaked file. The alternative is no fakes at all, with Sam's own reply restored as a sixth item. Recommended: keep the fake.
4. **Inbox items removed** (ca11-4: default). The police-call item (`e11_police_disclosure`) and Gareth Hale's request for his own data (`e11_sar_everything`) go. The episode then stops covering requests for data and stays on data sent to the wrong place. Say if either should stay.
5. **The ca11 trailer** (ca11-5: default). Takes exist from the present episode (`tools/video/takes/ca11/`, including `t03_choices_reveal`), and the trailer rules say ca11 has no attacker to play (`docs/video/recipes/ca-trailer-rules.md:33`, `:113`). Both go out of date with this rework. Should the trailer wait for the build?
6. **A practitioner read** (done, s4, no human reader: an Opus agent as a data protection practitioner, `ca11_PRACTITIONER_READ.md`: 0 Blocker, 2 Major, 4 minor, all folded in). It covered sections 4 and 5, the sheet's columns, the two endings and the 72-hour wording.
7. **About 11 new Tomasz clips** (existing voice), spoken only in the host's welcome and sign-off (section 9). Covered by the shared total (s5, default accepted).
8. **Decided (ca11-8, changed from default): Yusuf is the sender.** He is in the room, so his own lines carry the outcome. About 4 more clips (section 9); it lifts characters and practice by a point each, and it puts a named person next to the mistake, which is why the copy keeps the cause on the address book and reporting is shown as done with him.
9. **Replaying the notepad** (ca11-9: default, no replay). Assumed: one run per game. A run that fails stays failed (the flip says so and the episode goes on), and the engine has no path to play a finished episode again; a new game starts it afresh. The alternative is a "try again" on the flip screen or the kiosk, which needs a reset of the stage state and of `landedGlobal`, and is more engine work. Recommended: no replay now; revisit after the first playtests show how often the none-known loss happens (section 11).
10. **Hacktivity seed** (s2: default accepted). `db/seeds/awareness_event.rb` (`:65`) lists ca11 in `CONSEQUENCE_EPISODES` ("no attacker to play", comment `:63-64`), and ca11 now has an attacker scene. The list changes in the same batch as the episode description (`:226-227`). Hacktivity is edited only with the owner's yes.
   **Answer (s2): accepted. Done after the build, on a Hacktivity branch, with the ca16 and ca17 seed changes, hash to BE0 with tests (`PARALLEL_WORKERS=1`).**

## 13. Rubric scores (projected, out of 3)

| | Full | Twin | Why |
|---|---|---|---|
| F1 hook | 3 | 2 | A goal and a stranger's file in the first minute; the twin opens on a send task |
| F2 challenge | 2 | 2 | One deduction, one careful task, one sort with two pulls and a fake |
| F3 agency | 2 | 2 | Call lands or not; the player's own file is judged; the key message changes Tomasz's sign-off |
| F4 characters | 2 | 2 | Tomasz, and Yusuf as the colleague who sent the file, with four lines |
| F5 pace | 2 | 2 | 13.5 and 10 minutes |
| F6 replay | 2 | 1 | Whether a second go is offered depends on owner item 9; the twin has nothing that asks for one |
| O1 goal and method | 3 | 2 | The player does it; the twin names the check without playing it |
| O2 reasoning | 3 | 2 | Why those details, why not the Payroll row, why a shared inbox, why the delay |
| O3 transfer | 3 | 3 | Strike columns, read the address, report the same day |
| O4 tone | 3 | 3 | The weak control is named; Sam and the colleague are both treated as decent |
| A1 accuracy | 3 | 3 | Practitioner read folded in: the ICO trigger is likely risk, not later misuse; the late report is still owed |
| A2 safe takeaway | 2 | 2 | Pattern level; two routine items guard against "report everything" |
| P1 practice | 3 | 3 | The sender task tests the player's own file, the external warning is a real habit, and Yusuf's Monday column shows the same slip beside it |
| Total | 33 / 39 | 29 / 39 | Release bar is 26 |

## 14. Changes since FINAL (27 Nov)

1. Section 3: Yusuf Demir is the Monday sender, and the address book's three "Sam W" entries (Whitaker and Whitlow one line apart) are named as the cause. Reason: owner answer ca11-8 (`tmp/handover/ac0/caepfix_answers_2026-11-27.md`) and the practitioner's Major 2 (`ca11_PRACTITIONER_READ.md`).
2. Sections 5 and 5b: flip wording says "where Yusuf sent that email from on Monday" in both versions. Reason: the wrong-choice pass for ca11 (`NPC_WRONG_CHOICE_PASS.md`).
3. Section 5b key message rewritten as Yusuf's line ("do we still need to tell anyone?"), with his headshot. Reason: practitioner Major 2, so Report reads as telling someone with Yusuf and not reporting him.
4. Section 5b: review text for Report added ("you tell Yusuf you're doing it with him", the address book is what gets fixed). Reason: practitioner Major 2, with the cause on the address book at the owner's direction.
5. Section 5b reported ending: the ICO is told because the file held dates of birth, addresses and contacts and sat in another firm's inbox, not because details "had been used". Reason: practitioner Major 1.
6. Section 5b not-reported ending: added "Carrholme still had to tell the ICO, late, and explain why." Reason: practitioner minor 1.
7. Section 5b accuracy rules: "Here the details were used" replaced with the likely-risk wording, plus a rule that nothing reports Yusuf or blames him. Reason: practitioner Major 1 and Major 2.
8. Section 5b: Tomasz's sign-off thanks Yusuf by name in the reported branch, inside the existing four sign-off clips. Reason: practitioner Major 2.
9. Section 5a: the external-recipient warning ("This recipient is outside Carrholme") shows before Send and can be clicked past, with a result line about it. Reason: practitioner mechanic proposal, a better and cheaper teach than the result lines alone; text only.
10. Section 5a: result screen adds a read-only "Monday, Yusuf" column after the player sends, never before. Reason: wrong-choice pass "adopt light". Taken over the pass's two lines: its second line, "One line up in the address book.", is expanded to three lines that put the cause on the address book, and a line saying that the tag and the warning are easy to click past is added, because the owner asked for the cause to sit on the address book and not on him.
11. Section 6: Yusuf is now the sender, not "an unnamed colleague"; the front desk person at Hollinsbrook stays unnamed. Reason: ca11-8.
12. Sections 8 and 9: four Yusuf clips added (about 15 total with Tomasz's 11), in a ca11-only ink knot so the shared kit ink is untouched. Reason: ca11-8 allows about 4 clips; the address-book line is the practitioner's request that Yusuf name the design as the cause. Not voiced yet; all four go to dialogue review first.
13. Section 12: owner answers recorded per item, item 6 marked done, item 8 marked decided; item 10 answered by s2. Reason: owner answers file, s3 and s4.
14. Section 13: F4 to 2 and P1 to 3 (both variants), A1 to 3, totals 33 and 29. Reason: item 8's own note on characters and practice, and the practitioner's note that A1 reaches 3 once the Major fixes are in.
15. Declined: practitioner minors 2 to 4 (telling the six people, the deletion step, "We don't put names in email") needed no change, as the read says. The "authorised exercise" wording needs no change here because section 8 already removes it from this episode (s3).
16. Fold check Major 1: item 10 (Hacktivity seed) marked answered by s2, done after the build on a Hacktivity branch with ca16 and ca17. Source: `FOLD_CONSISTENCY_CHECK.md` (Major 1), CA0 ruling.
17. Fold check Major 2: the "Monday, Yusuf" column's second line says the tag and the warning are both easy to click past, so no blame lands on Yusuf; change 10 reworded to match. Source: `FOLD_CONSISTENCY_CHECK.md` (Major 2).
18. Fold check ca11-1: one count of "Sam W" entries, three (Whitaker and Whitlow one line apart), as the 5a address book needs; section 3, the column and Yusuf's first line agree. Source: `FOLD_CONSISTENCY_CHECK.md` (ca11-1), CA0 ruling.
19. Fold check ca11-2: section 8 Ink names the event each of Yusuf's four lines fires on, as new event mappings appended last. Source: `FOLD_CONSISTENCY_CHECK.md` (ca11-2).
20. Fold check ca11-3: both flip wordings say "where your colleague Yusuf sent that email on Monday". Source: `FOLD_CONSISTENCY_CHECK.md` (ca11-3).
21. Fold check ca11-4: `durationTargetMin` changed from 15 to 14 for the full variant (estimate 13.5). Source: `FOLD_CONSISTENCY_CHECK.md` (ca11-4).
