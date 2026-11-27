# ca11 Misdirected data: episode plan

Scope: `scenarios/ca11_misdirected_data/` (full) and `scenarios/ca11_misdirected_data_defend/` (twin). Plan only; nothing is built.

## 1. The lesson

One sentence the player should be able to say afterwards: "Before I send, I check who it is going to and what is in it; if it has gone to the wrong place, I tell the data protection lead the same day, because the first hour is when the damage can still be stopped."

Three habits, in the order the episode plays them:

1. Send less. A sheet that carries only what the recipient needs is worth little to anyone else.
2. Check the name. The address book offers the person you mailed last, not the person you mean.
3. Say so fast. A warning within the hour beats a scam that takes a day to set up.

## 2. Why the present episode needs a new shape

The full variant opens with four two-option beats (`scenario.json.erb:412-485`). In every pair one option is plainly careless ("Tell her which school Bernadette is at today"), so the player picks without thinking. There is no attacker to play. The plan removes that stage and replaces it with one thing to do on each side.

## 3. The attacker moment: "What is this sheet worth?"

Framing shown to the player: "Most people who get a file by mistake delete it. See what happens when it lands with someone who doesn't." No audit or test wording anywhere.

Set-up. Yusuf Demir meant to send the monthly overtime sheet to Sam Whitaker in Payroll. The address book offered "Sam Whitmore", a former agency contact, and he took it. The player sits in Whitmore's chair with the sheet open: six staff rows, eleven columns (name, payroll number, date of birth, home postcode, mobile, hours, rate, bank sort code, last four of account, next-of-kin phone, manager).

Mechanic: **document marker** (new, section 6). The player has a public Carrholme page beside the sheet: "Changing your bank details: ring Payroll with your payroll number, date of birth and postcode." They mark three cells on one row. Then they press "Ring Payroll".

- Mark the three that match the page and the call goes through: "Payroll changed Yusuf's bank details. Friday's pay goes to you."
- Mark plausible-but-wrong cells (name, mobile, bank digits) and Payroll's script stops them, with the reason: "They never ask for the account number. They already have it."

Why it is fun. It is a small heist with a readable rule and a satisfying click when the call lands. The answer is not on the surface: the bank columns look like the prize and are useless; the dull columns are the keys. Two tries are allowed, and the second usually lands. Target length 90 seconds.

What it teaches. Which columns do the harm, and that the harm needs time: the change takes effect on Friday's pay run.

## 4. The flip and the prevention moment

Flip (existing `flip` stage, montage mode): "Monday 09:10 the sheet went out. Friday is pay day. You are Yusuf's colleague on the Care Laundry desk. Stop it."

Prevention is three actions, each small:

1. **Send it properly** (document marker, sender mode). The same sheet, about to go to Payroll for real. The player strikes out the columns Payroll does not need for overtime (date of birth, postcode, mobile, next of kin, bank columns) and leaves the ones it does (name, payroll number, hours, rate, manager). Then they pick the recipient from three near-identical address-book rows; the tell is the domain and the "last mailed" date, not the name. Feedback replays the attacker's call against the player's own version: with date of birth and postcode struck, "Ring Payroll" has nothing to use.
2. **Say so fast** (in the room, existing step-away beat). Yusuf walks over: he thinks last month's sheet went to the wrong Sam. The player answers in ink. All three answers are things a decent colleague would say: "Ask Sam to delete it and leave it there", "Tell Tomasz now, I'll come with you", "Wait and see if anything comes of it". Only the second triggers the good ending, and the first is the tempting one. Tomasz then says what he did with the hour.
3. **Desk inbox** (existing triage set, scored). Kept at six items, re-cut so two pairs mirror each other (section 6). The payroll look-alike item becomes the follow-up to the player's own attack.

Outcome shown in the debrief: if the player told Tomasz, Payroll had been warned and refused the bank change. If not, a card says the change went through and was caught at Friday's run.

## 5. Cast and rooms reused

- Room: `training_room`, type `room_aw_carrholme`, unchanged. The photocopier stays as dressing.
- Tomasz Wiśniewski (host, data protection lead) and Yusuf Demir (kit ambient), both with existing sprites, talk assets and voices.
- Text-only names kept: Sam Whitaker, Sam Whitlow (the honest wrong recipient in the inbox), Gareth Hale, DC Rowley. New text-only name: Sam Whitmore.
- No new art. No new NPC.

## 6. Changes, with file pointers

Engine (two pieces, both shared with other episodes):

- **Generic scene stage.** `public/break_escape/js/minigames/episode-runner/episode-model.js:36` fixes the stage list. Add a stage id `scene` whose block names a registered scene and its params; `childLaunch` (`episode-model.js:692-721`) returns it; the runner marks the stage done on the scene's complete event. One stage id may appear twice (attacker, then sender) through `scenes: [{id, sceneType, params}]`.
- **Document marker minigame.** New directory `public/break_escape/js/minigames/doc-marker/` with a model and a view, shaped like `concern-form/concern-form-model.js:141-169` (pure model, authored strings, no free text). Config: `sheet {columns[], rows[]}`, `sidePage {heading, text}`, `mode: "taker" | "sender"`, `taker {row, need[], tries, outcomes{}}`, `sender {keep[], recipients[{id,label,detail,correct}], replay{}}`. Register in `minigames/index.js:198-283`. Add the files to each JS test harness copy list. Unit tests, a focused test scenario and a live browser proof are part of the build.

Scenario:

- `scenarios/ca11_misdirected_data/scenario.json.erb:400-485`: stages become `brief, scene, flip, defend, debrief`; delete the `mistake` block; add the two scene blocks; rewrite `flipMontageByChoice` (`:507-524`) as two montages keyed on whether the call landed.
- Same file `:83-386`: inbox re-cut. Keep wrong-Sam breach, Hale's request, the inbound care summary and the cardigan update. Rewrite the payroll look-alike as "bank change request for Yusuf Demir, from his personal address". Add a genuine bank-change notice from Payroll as its mirror (Trust). Drop the DC Rowley call to keep six.
- Step-away: `stepAway` is already true (`:530`); add Yusuf's event mapping after the last existing one (new mappings go last).
- `scenarios/ca11_misdirected_data_defend/scenario.json.erb:397-434`: stages `brief, scene (sender mode only), defend, debrief`; same inbox.
- `mission.json` in both folders: description lines only.

Ink:

- `scenarios/ca11_misdirected_data/ink/tomasz_wisniewski.ink`: new welcome, new post-report knot.
- `scenarios/_office_kit/ink/yusuf_demir_ambient.ink:28`: new `ca11_confess` knot with the three answers. Kit records are generated, so the change goes through the kit generator, not a hand edit.

## 7. New spoken lines (estimate 16)

- Tomasz, 8: welcome (2), hand-over to the kiosk (1), reaction to each of Yusuf's three outcomes (3), sign-off (2).
- Yusuf, 8: walking up (1), the confession (2), a reply to each answer (3), two barks.

Sample: Yusuf, "I think last month's overtime went to the wrong Sam. He's probably binned it. Probably." Tomasz, "You told me inside the hour. Payroll had the warning before the call came in."

All lines under 30 words, no variables.

## 8. Risks

- Two new engine pieces for one episode. Mitigation: both are shared (the scene stage serves every episode gaining an attacker moment). Fallback with no new minigame: the taker half on the existing OSINT browser (sheet and Payroll page as two in-world pages), losing the sender half.
- The Payroll check (payroll number, date of birth, postcode) must stay a pattern. It names no real organisation's process and the page is fictional.
- Dropping the DC Rowley call loses the "police on the phone" case. It can return in a later episode on phone requests.
- Cached audio for removed lines is pruned; 16 lines need voicing.
- The attack and defend globals keep their current names (`episode_e11_misdirected_data_defend_complete`) so completion gating does not move.

## 9. Rubric scores (projected, out of 3)

| | Score | Why |
|---|---|---|
| F1 hook | 3 | A stranger's pay sheet is open inside the first minute |
| F2 challenge | 2 | Two real puzzles; the inbox is still a sort |
| F3 agency | 2 | The call lands or fails; Yusuf's answer changes the ending |
| F4 characters | 2 | Yusuf has something at stake |
| F5 pace | 3 | About 14 minutes |
| F6 replay | 2 | |
| O1 goal and method | 3 | The player does the step |
| O2 reasoning | 3 | Why these columns, why the delay matters |
| O3 transfer | 3 | Strike columns, check the domain, tell the lead the same day |
| O4 tone | 3 | Yusuf is not mocked; the address book is the cause |
| A1 accuracy | 2 | Needs a practitioner check on the Payroll script |
| A2 safe takeaway | 3 | |
| P1 practice | 3 | Applies it with Yusuf unprompted and sees the outcome |
| Total | 34 / 39 | |
