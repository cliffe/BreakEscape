# caepfix fold consistency check (27 Nov 2026)

Scope: the "Changes since FINAL (27 Nov)" sections of `ca03_PLAN.md`, `ca08_PLAN.md`, `ca11_PLAN.md`, `ca16_PLAN.md` and `ca17_PLAN.md`, and the passages they touch (diff `15824a22e..HEAD`). Each fold was checked against its `<ep>_PRACTITIONER_READ.md`, `NPC_WRONG_CHOICE_PASS.md` and `tmp/handover/ac0/caepfix_answers_2026-11-27.md` (with `OWNER_BATCH.md` for what s2 covers). No plan was edited. Owner direction applied: prefer what is more fun and clearer for general staff.

Counts: 0 Blocker, 4 Major, 15 minor.

| Plan | Blocker | Major | minor |
|---|---|---|---|
| ca03 | 0 | 0 | 2 |
| ca08 | 0 | 0 | 3 |
| ca11 | 0 | 2 | 4 |
| ca16 | 0 | 1 | 3 |
| ca17 | 0 | 1 | 3 |

## What holds

- **Engine rulings.** `play` with per-episode whitelist orders: ca08, ca11 and ca17 register `brief play flip defend debrief`, ca16 registers `brief mistake flip play defend debrief` (ca11 s7, ca16 s5 item 1, ca17 s7 item 4, ca08 s6). `landedGlobal` is required where `play` precedes `flip` and is written in the finishing step; X writes nothing (ca08 s8, ca11 s8 item 1, ca17 s7 item 2). ca08 writes true or false on every finish and ca11 and ca17 write true only. ca11 s8 states that both are allowed, so they do not conflict. Every play episode has a non-landing finish: ca08 cut short, ca11 third failed call or "Stop calling", ca17 rota or log off, and ca16 has no landing at all. `strings.flipHeading` is carried by ca17 ("The same desk, from the chair"), ca11 ("Wednesday morning") and ca08 (rewritten). ca16's flip comes before `play` and is unchanged. ca03 uses no `play` stage.
- **Distinct mechanics** still hold after the fold. ca08 is one move at a time on a game-time clock with no Run. The new opening replay is watched, not set up. ca17 is a strip with Run, and the new desk replies show only at Run. ca16 and ca03 are untimed.
- **ca08 model guarantee.** The opening "What Hana did" replay is by definition the replay labelled "what Hana did", which the plan already requires to equal the kept run. It adds no fourth replay and no new tally, so the three replays per sequence are the same as before, and "no two of the three match", 545 sequences and 0 ties are untouched. Redefining "the first button pressed" changes only what goes into `kit_ca08_response`. It changes nothing in the model. The rule 5 change is wording only and the drop at anchor plus five stays, as the plan says. The tests list covers the opening replay and an X during it. Continue now appears after any button press, and that is stated the same way in "What the player sees" and "How the scene ends".
- **Rubric totals** add up: ca08 35/39, ca11 33/39 (twin 29/39), ca16 33/39, ca17 32/39. ca03's 35/39 was not re-added in this check.
- **Clip counts** are within the ceilings: ca08 15 (4 + 10 + 1), ca11 15 (Tomasz 7 + 4, Yusuf 4), ca16 2, ca17 9, ca03 26 (full 20, twin 6; 23 if three cached Leila lines are reused).
- **Art, episodes, Hacktivity.** The only art is ca08's Hana headshot, already agreed (ca08-4). ca03 borrows an existing headshot (ca03-9). No new episodes. The Hacktivity work is the agreed post-build set: s2 seed wording, ca17-2, and the ca17-7 rename. ca11 is the exception, see Major 1.
- **"Authorised exercise".** ca16 keeps it in the scenario and out of the trailer. ca03, ca08 and ca11 remove it as part of their redesign, which s3 allows. ca17 leaves the choice to the build (minor ca17-2).
- **Real names.** ca16 declines the BBC case and ca17 declines the FBI wording. Sources are cited in the plan files only. "Novak" (ca08) and "Ridgeline Shield" (ca17) still need the business-name check.

## Majors

### Major 1 (ca11). Owner item 10 says the Hacktivity seed has no answer, but s2 covers it

`OWNER_BATCH.md:272` lists s2 for "ca11, ca16, ca17", and the answers file accepts s2. ca16 item 9 and ca17 item 9 record s2 for the same `CONSEQUENCE_EPISODES` list and the "no attacker to play" sentence. ca11 says "still open" in two places. If it stays open, the shared seed edit has an unanswered ca11 part.

Replace in section 12, the first paragraph: "Item 10 has no recorded answer and stays open." with:
> Item 10 is answered by s2 (default accepted): the seed edit is done after the build, with ca16 and ca17, on a Hacktivity branch.

Replace item 10's heading "(no answer recorded; still open)" with "(s2: default accepted)". At the end of item 10, after "Hacktivity is edited only with the owner's yes.", add:
> **Answer (s2): accepted. Done after the build, on a Hacktivity branch, with the ca16 and ca17 seed changes, hash to BE0 with tests (`PARALLEL_WORKERS=1`).**

In section 14 change 13, replace "item 10 flagged as having no recorded answer" with "item 10 answered by s2".

### Major 2 (ca11). The "Monday, Yusuf" column says the tag was the only difference, but 5a shows a warning

5a now shows "This recipient is outside Carrholme" before Send. The result screen then puts "The only difference was a small 'External' tag, easy to miss at the end of a day." beside "The warning was there. One second to read the address is the habit." A player who has just seen the warning will read the column as false, or as saying that Yusuf ignored a warning. The fix keeps the cause on the system and stays in the no-blame tone.

Replace, in section 5a, the column's second line:
> "The only difference was a small 'External' tag, easy to miss at the end of a day."

with:
> "An 'External' tag and a warning, and both are easy to click past at the end of a day."

In section 14 change 10, replace "and the 'External tag is easy to miss' line is added" with "and a line saying that the tag and the warning are easy to click past is added".

### Major 3 (ca16). The safe-pick Ross line has an export that never happened in the rest of the episode

New `leaver_favour.handover`: "On his last day Ross asked someone else too, and they sent the export to his personal inbox. The client list left the firm's protection." The defend inbox still has Ross asking "Before I'm gone Friday" (`S:333`), and its report reply says "the data stays inside the firm" (`S:359`). A safe picker is told the list has already gone, and then reports the same request with a reply saying it never left. The other safe lines are safer because they stay unnamed.

Replace the draft with:
> `leaver_favour.handover`: "In another team, a leaver asked the same favour and got it: his accounts went to a personal inbox, outside the firm's protection. Your handover for Ross went through his manager and stayed in the shared place."

### Major 4 (ca17). The scene config still says the result finishes on a Send

Section 7 item 6, look-round mode: "The result is finished on a Send or the leave control and carries whether it landed." Sections 3 and 7 item 2 say that the result finishes on the summary panel's one button, and that an X on the summary writes nothing. A builder working from item 6 would report finished on Send, so an X on the summary would complete the stage. That breaks the ruling.

Replace with:
> The result is finished when the summary panel's one button is pressed, after a Send or the leave control, and carries whether it landed; the landed global is written in that same step. An X before that button returns no finished result and writes nothing.

## minor

**ca03-1. The engine-rulings sentence names rulings ca03 does not use.** Section 12, closing paragraph: "Engine rulings kept unchanged: the `play` stage, `landedGlobal` written in the finishing step, the non-landing finish, and `strings.flipHeading` where needed." Replace with:
> Engine rulings: ca03 adds no `play` stage (section 5), so the play-stage rulings do not apply to it; the call and the prompt beat stay untimed.

**ca03-2. Change 8 leaves the text-only "Quayholt IT" message as an open owner call.** It costs no voice or art and it makes the pick a read, which is clearer for staff. Replace "listed for the owner's call under the coordinator's text-only instruction" with:
> adopted: text only, inside the agreed costs, so no owner item.

**ca08-1. The debrief hedge is moot.** The debrief is kiosk text (`SC:518-521`, no ink). In 5c, delete "(On-screen text. If the debrief line is voiced, the extra sentence would be a new clip and goes to the owner as an item.)" and put "(On-screen text.)" in its place.

**ca08-2. The Monday card does not match lesson 3.** Lesson 3 now says "Leave the device and the email as they are", and the Monday card (`SC:501`, kept word for word under section 1) says "leave the device as it is". In section 1, replace "The habit line and the Monday card keep their current wording" with:
> The habit line keeps its wording (`SC:118-121`). The Monday card (`SC:501`) changes "and leave the device as it is" to "and leave the device and the email as they are".

**ca08-3. The rule 5 log line is three sentences inside a time-stamped log.** It will crowd the replay and read as a lecture. Rule 5: show "15:xx Session dropped: Quayholt signs other sessions out when a password changes." as the log line, and move "Many systems don't. A session taken through a fake page can carry on after the password has changed, so telling IT is the only fix you can count on." to the sentence under the log for the Password only replay.

**ca11-1. Two or three "Sam W" entries?** Section 3 and the column say two, one line apart. 5a's address book shows three "Sam W" rows and calls itself "the same address book". In section 3, replace "lists two 'Sam W' entries one line apart" with "lists three 'Sam W' entries, with Whitaker and Whitlow one line apart". Column line 1 becomes "Whitaker and Whitlow, one line apart under 'Sam W'." Yusuf's first line becomes "The address book had Whitaker and Whitlow one line apart, both under 'Sam W'. It does that to everyone."

**ca11-2. Yusuf's four lines have no triggers.** "After the player's send", "at the inbox" and "a lead-in before the send" all fall while the kiosk is open, and section 8 names no event mappings. Add to section 8, Ink:
> Yusuf's lines fire from new event mappings appended at the end of his list (server keys by index): the lead-in when `defend.practice` launches, the address-book line when it completes, and the two outcome lines on `kit_key_caught`. Each line plays once. The live proof checks that each is heard while the kiosk is open.

**ca11-3. The flip names Yusuf before the player has met him.** The notepad never names him. In both flip wordings, replace "where Yusuf sent that email from on Monday" with:
> where your colleague Yusuf sent that email on Monday

**ca11-4. The duration target does not match the length table.** Section 10 gives 13.5 minutes for the full variant and `durationTargetMin` 15. ca08 sets its target to its estimate. Replace "`durationTargetMin`: 15 full, 10 twin." with "`durationTargetMin`: 14 full, 10 twin." Or say why 15 is kept.

**ca16-1. The Reuben safe line says Reuben got in two ways.** "On another floor, Reuben's team-mate let him in under her login... Your way, the service desk reset his in minutes." Reuben cannot have been let in by a team-mate and also reset by the desk, and an unnamed "her" in the room invites a link to Niamh. Replace with:
> `shared_login.service_desk`: "On another floor, someone locked out that morning was let in under a team-mate's login. He opened the HR drive by mistake, and the record said she had. Your way, the service desk reset Reuben's in minutes."

**ca16-2. The rumour safe line contradicts itself.** "It reached Samira... and the theory stopped with you." Replace the last sentence with:
> You pointed him to the right person, and it went no further through you.

**ca16-3. The prompt flood and the tap ask (from before the fold, now repeated).** The offer lines (old engage and new safe) say the replier's phone filled with sign-in prompts. The board's tap line says that ask is "only worth asking if you already hold their password". The practitioner's BBC source supports the flood, so keep it, and give the board's purpose line a bridge. Replace the tap line with:
> "Only worth asking once you hold their password, from a leak or a fake page. Then the tap is the last lock."

**ca17-1. The Tuesday desk reply on the portal option.** The portal is self-service, so "Desk: Portal version installed for you" reads oddly when the player chose the portal. Replace the Tuesday entry with:
> Tuesday, portal: "Portal: Price-list reader installed, ten minutes."; service desk: "Desk: Portal version installed for you, ten minutes."

This is still three days with replies. The text count in section 8 becomes "4 desk replies (Monday, Tuesday's two options, Wednesday)".

**ca17-2. "Authorised exercise" is left to the build.** The launch panel says "Never a test, an exercise or an audit", and the brief is rewritten anyway. Replace in section 7, Scenario, "decide at build whether this design needs it" with:
> this design does not use it: the new brief and scope note are written without it, and the old removal list below applies.

Then delete "and decide whether this design keeps 'authorised exercise' anywhere" from section 13's last line.

**ca17-3. "Ridgeline Shield" needs the business-name check.** Add to section 10, Accuracy:
> "Ridgeline Shield" goes through the real-business name check in `BRAND_SET.md` before build, as "Novak" does in ca08.

## Not acted on

- The ca08 opening replay repeats the kept run that the player has just seen on the end screen. That is the intent, so it is not a finding. If playtests show the repeat drags in the 70 runs with no pip, it could be shortened to the lines after the anchor.
- ca11's twin shows the "Monday, Yusuf" column to a player who has not seen the notepad. The wrong-choice pass accepted this.
