# ca11 Misdirected data: episode plan (R2)

Scope: `scenarios/ca11_misdirected_data/` (full) and `scenarios/ca11_misdirected_data_defend/` (twin). Plan only; nothing is built.

Short names: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `ER` = `.../episode-runner/episode-runner-minigame.js`; `V` = `scripts/validate_social/awareness.rb`; `S` = the full scenario's `scenario.json.erb`; `T` = the twin's. Line numbers are from 27 Nov and will move.

## 1. The lesson

What the player should be able to say afterwards: "Before I send, I check who it's going to and what's in the file. If it has gone to the wrong place, I tell the data protection lead the same day, even if the other person says they've deleted it."

Three habits:

1. Send less. A file that carries only what the recipient needs is worth little to anyone else.
2. Check the address, not the name.
3. Say so the same day. A change made on Tuesday can still be reversed before Friday.

## 2. Why the present episode needs a new shape

The full variant opens with four two-option beats (`S:412-485`). One option in each pair is plainly careless, so nothing is decided, and there is no attacker to play. This plan removes that stage and gives the player one thing to do on each side, with the same sheet in their hands both times.

## 3. The attacker moment: "Sam's notepad"

Framing on screen: "Most people who get a file by mistake delete it, and Sam Whitlow did. Here is the same Monday with a less honest Sam." A what-if. No test, audit or exercise wording anywhere.

Set-up. Someone on the Care Laundry desk meant to send Sam Whitaker in Payroll the overtime figures and attached the HR staff export instead, to Sam Whitlow, who manages Hollinsbrook House, a customer. His name sits one above Whitaker's in the address book. The covering email is on screen above the sheet: "Sam, overtime for Friday's run. Any queries ring Payroll on 214, they'll take you through security as usual."

The sheet has six staff rows and eleven columns: name, department, payroll number, date of birth, home postcode, mobile, start date, hours, rate, next-of-kin phone, manager. One row has a blank date of birth. One person's department is Payroll.

Mechanic: **sheet marker**, taker mode (new, section 6). The goal is on screen: "Get someone's Friday pay sent to you."

1. The player picks one row. Its cells light up.
2. They jot up to four cells from that row onto a notepad at the side.
3. They press "Ring Payroll". Payroll's questions appear one at a time in a reply strip under the sheet, and the notepad answers each one it can. This is text in the sheet view, not the phone scene.
4. The call stops at the first question the notepad cannot answer, and that question stays on screen: "Date of birth?" / "Give me a second, I haven't got it to hand." / "Ring back when you have."

Three calls. Payroll asks for payroll number, date of birth and postcode, in that order. Because each failed call names the question it stopped on, a player who reasons "what would Payroll ask?" lands in one or two calls, and one who does not learns a question per call.

- The Payroll row fails at once, whatever is on the pad: "That's my desk-mate. Who is this?" The department column is there to be read first.
- The row with no date of birth shows a blank on the pad before the player rings.
- Any of the other four rows can land: "Bank details changed. It'll take effect for Friday."
- After three failed calls the screen shows the three questions and the cells that answer them, and the episode goes on.

Why it is fun. It is a small deduction with a limited notepad, the knock-backs tell the player something true, and the dull columns turn out to be the keys. Target two to three minutes, no stall over 90 seconds.

What it teaches. Which details do harm (the ones an organisation uses to check who you are), why this target (anyone but the person Payroll knows), and that the harm lands days later.

How it differs from the other episodes in the batch. No browsing, no live call scene, no cards or slots, no timer. The player works on a table, and uses the same table again on the other side.

## 4. The flip and the prevention moment

Flip. Heading "Tuesday". Landed: "The bank change went in. Friday is pay day. You're on the Care Laundry desk on Monday morning. Everything from here is what stops it." Did not land: "Someone with more patience would have got there. You're on the Care Laundry desk on Monday morning."

Prevention is two actions.

**4a. Send it properly** (sheet marker, sender mode; a practice step at the start of the defend stage, in both variants). The player has the same export and must send Payroll the overtime figures. They strike out columns and pick the recipient from three address rows that share a display name and differ in the address and an "External" tag. Send is always allowed. The result screen tests the player's own file against section 3: for each of Payroll's three questions it shows whether the file they sent would have answered it. "With date of birth and postcode gone, a caller has nothing to answer Payroll with." Name, hours and rate are needed; manager is accepted either way. Sent to the outside address, the result says where it went and what it carried.

In the twin there is no section 3 to point back to, so the result screen's wording stands alone: "Payroll checks callers with payroll number, date of birth and postcode. Your file would have answered two of the three."

**4b. Desk inbox** (existing triage set `e11_carrholme_desk`, six items, scored). Four are passed on and two are ordinary work, so "report everything" loses marks.

| Item | Status | Right call |
|---|---|---|
| Sam Whitlow: "I think this wasn't meant for me?" (`e11_wrong_sam_breach`) | Kept; body and review text rewritten to describe the HR export and six staff | Report |
| A desk colleague: "I think I sent the HR file to the wrong Sam. He's replied to say it's deleted, so no need to make a fuss?" | New. The pull is real: it does look dealt with | Report |
| Payroll weekly notice to the desk mailbox: "Changes this week: one bank-detail change taken by phone on Tuesday. Tell us if your team wasn't expecting one." No name given | New. A real message from a real sender, and the cue is that it asks | Report |
| Wychbourne Court's care summary sent in by mistake (`e11_wychbourne_inbound`) | Kept | Report |
| The cardigan update (`e11_cardigan_update`) | Kept | Routine |
| A colleague: "Sent this week's rota to Sam Whitaker in Payroll. Checked the address this time!" Rota attached, names and shifts only | New. Looks like the same mistake and is not | Routine |

Removed: the look-alike payroll mail, the police call and Gareth Hale's request for his data. With the fake gone, every string that promises fakes is reworded (`S:104-147`, `S:495`, `S:499`, `T:411-412`).

The Payroll notice carries no name because the player may have picked any of four rows.

Outcome shown. The colleague's message already has two endings in its own fields (`ifTrusted` and `reportReply`, as at `S:197-198`): reported the same day, Tomasz rang Payroll, the change was reversed on Wednesday and Payroll now rings back on the number on file before any bank change; not reported, Friday's pay left and getting it back took three weeks. That item writes a global through `outcome.messageGlobals` (`scripts/validate_social/triage.rb:251-256`), and Tomasz's spoken sign-off changes with it. His line names Payroll's phone check as the weak control, so the fault does not sit with the colleague.

## 5. Cast and rooms reused

- Room `training_room`, type `room_aw_carrholme`, unchanged.
- Tomasz Wiśniewski (host). Yusuf Demir keeps his present role, the printout step-away and his lines.
- Text-only names: Sam Whitlow (Hollinsbrook House), Sam Whitaker (Payroll), Wychbourne Court. The colleague who sent the file is unnamed. Yusuf is not a row on the sheet.
- No new art, no new NPC.
- One term throughout: "data protection lead", glossed once as "the DPO".

## 6. Changes, with file pointers

Engine, six items. Items 1 and 2 serve any episode that gains an attacker moment or a defend practice step.

1. **`play` stage.** Add the id to `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`); `stagesFor` (`EM:226-238`) then runs it once in the full variant and drops it in the twin. A `play` block `{ scene, params, landedGlobal }` on the episode; `childLaunch` (`EM:698`) returns `{ kind: 'play', sceneType, params }`; the runner launches it beside the other attack scenes (`ER:1229-1290`). Label in `STAGE_LABELS` (`step-strip.js:14-17`).
2. **Practice slot in defend.** A generic `defend.practice { scene, params, strings }` that joins the existing chain of drill, concern form and privacy panel (`ER:1294-1320`), with a `practicePending` test and a small `practice: { done }` record so a reopen skips it (pattern at `EM:279-311`; reserved keys at `EM:74`). It is not an attack stage, so the twin runs it.
3. **Flip for a play stage.** Modelled on the guess stage: the scene writes its `landedGlobal`, and the flip shows `strings.flipPlay.landed` or `.missed` (`guessLanded`, `EM:759`; the branch at `ER:989-1000`). No montage, no per-choice lines, nothing kept in episode state. The same global feeds Tomasz's ink.
4. **Sheet marker minigame.** New directory `public/break_escape/js/minigames/sheet-marker/`, model and view. Config: `sheet { columns[], rows[] }`, `note`, `mode`, `taker { goal, tries, padSize, questions[{ column, ask, stall }], rowRules[], strings }`, `sender { need[], optional[], recipients[], questions[], strings }`. Every string set with `textContent`. Register in `minigames/index.js` beside the other episode scenes (`:213-226`); add the files to each JS test harness copy list.
5. **Validator.** `V:24` (stage list), `V:39-42` and `V:265-277` (allow `brief play flip defend debrief`), `V:573` and `V:580` (label and facilitator keys), `V:150-155` (a `play` episode carries no `attack` block), plus new checks: `play.scene` is registered, `landedGlobal` is declared, `flip` has no `mode`, a twin has no `play` block, `defend.practice.scene` is registered.
6. **Schema.** `play`, `defend.practice` and `strings.flipPlay` under `socialAwarenessEpisode` (`scripts/scenario-schema.json:3073`).

Each item ships with unit tests, one focused test scenario covering both modes, and a live browser proof of the full path: play, flip, practice, inbox, debrief, and a reload at each step.

Scenario:

- `S:400-406`: stages `brief, play, flip, defend, debrief`.
- `S:412-485`: delete the `mistake` block; add the `play` block. `S:486-488`: remove `flip.mode`. `S:507-524`: delete `flipMontageByChoice`; add `flipPlay`.
- `S:83-386`: the inbox in section 4b; add `outcome.messageGlobals` for the colleague's message; reword the set's copy at `S:104-147`.
- `S:408-411`: add `defend.practice`.
- Every "authorised exercise" goes: `S:5`, `S:399`, `S:493`, `T:5`, `T:396`, `T:411`, and `mission.json:3` in the full folder. Grep both folders before sign-off.
- `S:494`, `S:495`, `S:499`, `S:503-505`: flip heading, team line, all-right line and concept panel to match.
- `T:397-434`: add `defend.practice` with the stand-alone result wording; same inbox; reword `T:411-412`.
- `mission.json` in both: description and duration.
- New globals declared in both: the play landed global (full only) and the colleague-message global.

Ink:

- `scenarios/ca11_misdirected_data/ink/tomasz_wisniewski.ink` and the twin's copy: welcome and sign-off. The present sign-off already branches on `kit_caught` and `kit_key_caught` (`:36-48`); the new branch reads the colleague-message global.
- `scenarios/_office_kit/ink/yusuf_demir_ambient.ink`: no change.

## 7. New spoken lines (estimate 11)

- Tomasz, full: welcome (3), sign-off by whether the colleague's message was reported and whether the call landed (4).
- Tomasz, twin: welcome (2), sign-off by whether the colleague's message was reported (2).

Sample: "Payroll changed a bank account on three answers down the phone. That's ours to fix, and we have. They ring back now."

Nothing is spoken inside the kiosk. On-screen text to write: the covering email, three questions with a stall line each, two row lines, the reveal, the sender result lines (about 8), three new inbox items with review text, one rewritten item, and the reworded set strings.

## 8. Length

| Part | Full | Twin |
|---|---|---|
| Welcome and brief | 1.5 | 1.5 |
| Sam's notepad | 2.5 | |
| Flip | 0.5 | |
| Send it properly | 2 | 2 |
| Inbox, six items | 5 | 5 |
| Debrief and sign-off | 2 | 1.5 |
| Total, minutes | 13.5 | 10 |

`durationTargetMin`: 15 full, 10 twin.

## 9. Risks

- The pad size and number of calls are guesses until someone plays it. Both are config. Target: at least seven first-time players in ten land the call within three tries; if not, go to four calls before touching the questions.
- Passing a phone identity check also appears in the ca03 plan, there as a live call with public pages. This one has no call scene and no browser, and half its weight is the sender mode. If both episodes are built, play them back to back before release.
- The three-question check is a pattern in a fictional firm. Payroll's fix (ring back on the number on file) is shown in the same episode.
- Completion globals keep their present names.
- Six engine items is a lot for one episode. Items 1, 2, 5 and 6 are shared work; the sheet marker is used twice per run and in both variants.

## 10. Needs the owner's yes

1. **A new minigame, `sheet-marker`,** and a new `play` stage, practice slot and flip path in the episode shell. Nothing existing marks a table.
2. **One name for the shared attacker stage across the batch.** This plan and ca16 say `play`; ca08 says `scene`. Whichever is built first should set the name and block shape for the rest.
3. **The ca11 trailer.** Takes exist from the present episode (`tools/video/takes/ca11/`, including `t03_choices_reveal`). The four opening beats they show are removed. Should that trailer wait for this rework?
4. **A practitioner read** of section 3 and the sheet's columns before build, by someone who does data protection work.
5. **About 11 new Tomasz clips** (existing voice).
6. **Inbox items removed:** the look-alike payroll mail, the police call and the data-request item. The episode stops covering fakes and data requests and stays on misdirected data.
7. **Optional, not costed:** make Yusuf the colleague who sent the file. He is in the room, so his own lines could carry the outcome. About 4 more clips and a change to shared kit ink; it would lift characters and practice by a point each, and it puts a named person next to the mistake.

## 11. Rubric scores (projected, out of 3)

| | Full | Twin | Why |
|---|---|---|---|
| F1 hook | 3 | 2 | A goal and a stranger's file in the first minute; the twin opens on a send task |
| F2 challenge | 2 | 2 | One deduction, one careful task, one sort with two pulls |
| F3 agency | 2 | 2 | Call lands or not; one inbox call changes Tomasz's sign-off |
| F4 characters | 1 | 1 | Tomasz only; the colleague is a message |
| F5 pace | 2 | 2 | 13.5 and 10 minutes |
| F6 replay | 2 | 2 | A second go at the notepad is likely; unproven |
| O1 goal and method | 3 | 2 | The player does it; the twin names the check without playing it |
| O2 reasoning | 3 | 2 | Why those details, why not the Payroll row, why the delay |
| O3 transfer | 3 | 3 | Strike columns, read the address, report the same day |
| O4 tone | 3 | 3 | The weak control is named, not the person |
| A1 accuracy | 2 | 2 | Pending the practitioner read |
| A2 safe takeaway | 2 | 2 | Pattern level; two routine items guard against "report everything" |
| P1 practice | 2 | 2 | The sender task tests the player's own file; the outcome is a spoken line, not a scene |
| Total | 30 / 39 | 27 / 39 | Release bar is 26 |
