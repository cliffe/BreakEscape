# ca11 Misdirected data: episode plan (R1)

Scope: `scenarios/ca11_misdirected_data/` (full) and `scenarios/ca11_misdirected_data_defend/` (twin). Plan only; nothing is built.

Short names used below: `EM` = `public/break_escape/js/minigames/episode-runner/episode-model.js`; `S` = `scenarios/ca11_misdirected_data/scenario.json.erb`.

## 1. The lesson

What the player should be able to say afterwards: "Before I send, I check who it's going to and what's in the file. If it has gone to the wrong place, I tell the data protection lead the same day, even if the other person says they've deleted it."

Three habits:

1. Send less. A file that carries only what the recipient needs is worth little to anyone else.
2. Check the address, not the name.
3. Say so the same day. A change made on Tuesday can still be reversed before Friday.

## 2. Why the present episode needs a new shape

The full variant opens with four two-option beats (`S:412-485`). One option in each pair is plainly careless, so nothing is decided. There is no attacker to play. This plan removes that stage and gives the player one thing to do on each side.

## 3. The attacker moment: "What is this file worth?"

Framing on screen: "Most people who get a file by mistake delete it, and Sam Whitlow did. Here is the same Monday with a less honest Sam." It is presented as a what-if, never as a test or audit.

Set-up. A colleague meant to send Payroll the overtime summary and attached the full HR staff export instead, to Sam Whitlow, an outside contractor whose name sits above Sam Whitaker's in the address book. The export holds six staff rows and ten columns: name, payroll number, date of birth, home postcode, mobile, start date, hours, rate, next-of-kin phone, manager. One row has a blank date of birth; one person works in Payroll.

Mechanic: **document marker** (new, section 6). The goal is on screen: "Get Friday's pay sent to you." The player picks a row, marks up to three cells as their answers, and presses "Ring Payroll". Nothing tells them which cells Payroll wants. They get three calls:

- Each refusal gives something away, as a real call would: "I'll need your payroll number." "And two things only you would know." "I can't take a mobile number as proof, anyone could have that."
- Picking the Payroll colleague's row fails at once: "That's my desk-mate. Who is this?"
- The row with the blank date of birth cannot be completed.
- The right three (payroll number, date of birth, postcode) on a usable row land the call: "Bank details changed. It takes effect for Friday."

If all three calls fail, the screen shows the answer and why, and the episode goes on.

Why it is fun. It is a short safe-cracking puzzle. The player learns the rule by getting knocked back, and the dull columns turn out to be the keys. About two minutes.

What it teaches. Which details do harm, and that the harm takes days to land.

## 4. The flip and the prevention moment

Flip: "Tuesday: the bank change went in. Friday is pay day. You're on the Care Laundry desk. Everything from here is what stops it." If the calls all failed: "Someone with more patience would have got there."

Prevention is two actions.

1. **Send it properly** (document marker, sender mode; runs at the start of the defend stage). The player has the same export and must send Payroll the overtime figures. They strike out the columns Payroll does not need and pick the recipient from three address rows that differ in the address and an "External" tag, not in the name. Feedback tests the player's own file: "With date of birth and postcode gone, a caller has nothing to answer Payroll with." Manager is accepted either way.
2. **Desk inbox** (existing triage set, six items, scored). Two new items carry the decision that matters:
   - A colleague's message: "I think I sent the HR file to the wrong Sam. He's replied to say it's deleted, so no need to make a fuss?" The pull is real: it does look dealt with. Right call: Report.
   - A genuine notice from Payroll to the desk mailbox: "Bank details changed for Yusuf Demir on Tuesday." It is a real message from a real sender, and the right call is still Report, because nobody on the desk asked for it.
   The other four stay: Sam Whitlow's honest "you sent me this", Gareth Hale's request for his data, the care summary sent in by mistake, and the routine cardigan update.

Outcome shown. The review card for the colleague's message gives both endings on one timeline. Reported the same day: Tomasz rang Payroll, the change was reversed on Wednesday, and Payroll now rings back on the number on file before any bank change. Not reported: Friday's pay left, and getting it back took three weeks. Tomasz's closing line names Payroll's phone check as the weak control, so the fault does not sit with the colleague.

## 5. Cast and rooms reused

- Room `training_room`, type `room_aw_carrholme`, unchanged.
- Tomasz Wiśniewski (host). Yusuf Demir keeps his present role, his printout beat and his lines.
- Text-only names: Sam Whitlow, Sam Whitaker, Gareth Hale. DC Rowley leaves the inbox. The colleague who sent the file is unnamed.
- No new art, no new NPC.

## 6. Changes, with file pointers

Engine (four items; the first three serve any episode gaining an attacker moment):

1. **`play` stage.** A new stage id in `STAGE_IDS` and `ATTACK_STAGES` (`EM:36-37`). Its block names a registered scene and params; `childLaunch` (`EM:692-721`) returns it. Each stage id runs once (`EM:229-238`), so one episode has one `play` stage. Unknown ids are dropped silently (`EM:233`), so the validator (`scripts/validate_social/awareness.rb:739`) and the step strip need the new id too.
2. **Practice step in defend.** A generic scene that runs before the triage, in the same slot as the sort drill and concern form (`EM:279-311`, `EM:412-446`). It is not an attack stage, so the twin keeps it (`EM:234`).
3. **Flip text from the play outcome.** The montage flip reads only mistake beats (`EM:786-805`). Add `flipByPlay {outcomeId: text}`, fed by one bounded scalar the play scene writes to episode state.
4. **Document marker minigame.** New directory `public/break_escape/js/minigames/doc-marker/`, model and view. Config: `sheet {columns[], rows[]}`, `mode`, `taker {goal, tries, refusals[], rowRules[], need[]}`, `sender {keep[], optional[], recipients[], feedback{}}`. Register in `minigames/index.js:198-283`; add to the JS test harness copy lists. It is close to chip-picking in a table; what earns a new minigame is the sheet view, the row choice and the test of the player's own file.

Each item ships with unit tests, a focused test scenario and a live browser proof.

Scenario:

- `S:400-485`: stages `brief, play, flip, defend, debrief`; delete the `mistake` block.
- `S:507-524`: replace `flipMontageByChoice` with `flipByPlay` (landed, failed).
- `S:83-386`: the inbox changes in section 4; remove the look-alike payroll item and the DC Rowley call.
- `S:399`, `S:493-494`, `S:503-505`: reword "authorised exercise", the flip heading and the concept panel to match.
- `scenarios/ca11_misdirected_data_defend/scenario.json.erb:397-434`: add the practice step with feedback that stands alone ("what a stranger could do with what you left in"); same inbox.
- `mission.json` in both: description and duration.

Ink:

- `scenarios/ca11_misdirected_data/ink/tomasz_wisniewski.ink` and the twin's copy: welcome and sign-off.
- `scenarios/_office_kit/ink/yusuf_demir_ambient.ink`: no change.

## 7. New spoken lines (estimate 12)

- Tomasz, full: welcome (3), after the attacker scene (1), sign-off by outcome (2 x 2).
- Tomasz, twin: welcome (2), sign-off (2).

Sample: "Payroll changed a bank account on three answers down the phone. That's ours to fix, and we have. They ring back now."

On-screen text to write: about 12 refusal and outcome lines, 6 inbox items' worth of review text for the two new items.

## 8. Risks

- Four engine items. Three are shared; the cost belongs to the first episode built.
- A ca11 trailer has takes recorded from the present episode (`tools/video/takes/ca11/`). Removing the four opening beats makes any shot of them out of date. The owner should decide whether that trailer waits for this rework.
- The Payroll check stays a pattern in a fictional firm. A data protection practitioner should read section 3 and the HR export columns before build.
- If the puzzle is too hard, players stall. The third failure shows the answer; target under 90 seconds stuck.
- Completion globals keep their present names.

## 9. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A goal and a stranger's file in the first minute |
| F2 challenge | 2 | One real puzzle, one careful task, one sort |
| F3 agency | 2 | Call lands or not; one inbox call changes the ending |
| F4 characters | 1 | Tomasz only; the colleague is a message |
| F5 pace | 2 | About 15 minutes |
| F6 replay | 2 | |
| O1 goal and method | 3 | The player does it |
| O2 reasoning | 3 | Why those details, why the delay |
| O3 transfer | 3 | Strike columns, read the address, report the same day |
| O4 tone | 3 | The weak control is named, not the person |
| A1 accuracy | 2 | Pending a practitioner read |
| A2 safe takeaway | 2 | Pattern level; the three-answer check needs care |
| P1 practice | 2 | Applies it in the inbox with a pull; outcome is text |
| Total | 30 / 39 | |
