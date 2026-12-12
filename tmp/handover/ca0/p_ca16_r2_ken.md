# p_ca16_r2: ca16_insider_risk persona playtest, "Ken" (12 Dec 2026)

Main da867e6f51, own keyless server :3821 (pid 168913, stopped), game 21992, sprite female_office_worker_v2 (pinned by new-game.rb). One driver, bridge session (pid 182351, closed). Headless, 1400x1000. Session log: tmp/handover/ca0/p_ca16_r2_ken/session.jsonl (465 commands). Screens 01 to 07 in tmp/handover/ca0/p_ca16_r2_ken/.

verify-run.rb: progress recorded, 1 room beyond the first, 0 flags (none in this scenario), 5 of 5 tasks completed, score 100. Episode ended through the ending-check overlay ("End the episode") and the "Insider risk episode done" card (43%).

**Persona.** Ken: mid-career, non-technical line manager, sceptical of training, skims, takes the quick option. He picked the convenient answer on purpose in several places (lent Reuben his login, replied to the offer, asked Samira straight, put the USB in Ross's box, deleted the offer, trusted the IT migration email) so the unsafe branches got played. Earlier run R1211 played the safe branch everywhere.

**Blind caveat.** Before the blind rule registered I read the R1211 Ken report (tmp/handover/ca0/ca16-persona-r1211/REPORT.md) and the 5-pick table in the older p_ca16_r2 salvage report. I opened no walkthrough, lab sheet, ink or scenario.json.erb. So the debrief and the Ross's-desk mechanics were not blind. The unsafe-branch text and the tapped/real-input path were new.

**Input.** Every NPC, the kiosk, doors and pickups were opened with the bridge `interact`, which walks and clicks the target ("approach-click-acted", from 80 to 330 px away). Craig, Niamh, Anjali, Darren and the kiosk all opened from a distance with no front approach needed. Kiosk answers (radio labels, chips, inbox buttons) were DOM clicks, since they are not bridge-clickable. Samira could not be tapped into a talk: `interact` returned unrelated-minigame because the kiosk popped open at that moment (see m2).

Counts: **B0, M1, m8.** No stall over 60 s, no hint used. Longest idle: the Ross's desk step, about 90 s (finding the door, then six menu picks). Wall clock about 5 min of driver time (fast speed); a by-hand player is nearer 17 to 20 min.

## Findings

**M1. The debrief drops Ken's worst Ross's-desk mistake.** Ken put the USB stick ("account notes") in Ross's box. The "Where it led" card named it well ("twelve years of client notes now sit in a drawer the firm can't reach or wipe, and on Monday he starts at a competitor"), and the Ross inbox feedback referenced it ("At his desk the stick didn't reach the shared place"). The debrief's "Choices worth a second look" lists only Reuben, the offer and Samira. Its "Ross's desk" block is generic ("Client notes go to whoever takes the work on... only what's personal goes home in the box") and does not say the stick went home. The one item with real consequences is absent from the page Ken reads last. Fix: add a second-look entry per mis-sorted desk item, or name the item in the "Ross's desk" block when it was put in the box.

**m1. Unsafe and safe "Where it led" cards read well, but the offer reply is missing there.** Ken replied to the offer (choice 3); the "Where it led" screen has cards for Reuben, Craig (N/A), Ross export, Samira and the desk items, but none for the offer. The reply consequence only appears at the end of "Their seat" ("you were number 5") and the debrief. Not wrong, just uneven. Fix: either say the offer is covered in the seat stage, or add a card.

**m2. The kiosk reopens over the player after an optional objective completes.** After the printout toast, the kiosk popped open (episode-runner) while Ken was walking to Samira, and the tap on Samira came back unrelated-minigame. Fine for the flow, but it steals the player from free exploration, and Samira stays silent (a bark only). A skimming player will not notice; a player who wants to talk to Samira cannot.

**m3. Number 1 to 8 look tappable, are not, and are unexplained.** "Their seat" screen 1 shows eight boxes styled like buttons beside "Send to all eight" (04_seat1.png). Ken clicked nothing and just sent, which works. Nothing says these are eight people at the firm. The reveal later ("Number 7 never answered you... a warning went to all staff") only makes sense if you know that. Fix: a line "Eight colleagues on your list" or "These are eight staff phones".

**m4. "On your list: 2 of 8" never changes and is not explained.** It stays 2 of 8 across the whole replies screen. A player assumes it is a score and tries to raise it. Fix: say what it measures (replies so far) or drop it.

**m5. The attacker's reply choices have no effect Ken could see.** Ken asked Number 5 for a login ("Why me?"), then Number 7 for "Just tap Approve", and got "the board goes quiet" regardless. It is a fixed script with a two-ask limit. It reads as clever (O2 is strong) but as a player action it is closer to a click-through. Minor because the point is the reveal.

**m6. "Verify" counts as a right answer for an obvious bribe offer, and Delete is "70 of 100".** The offer feedback says "The right call was Report or Verify". Verify (ring the service desk, or confirm on a number I hold) makes no sense for an anonymous offer with no one to ring. A Ken-type player will see two buttons labelled the same way for different cases. Fix: for the offer say "The right call was Report".

**m7. A skimming player can tick the wrong things and still pass: "Not a flag here" is the first rejection, and it is gentle.** Ken ticked "A request to use someone else's login" on Hana's call ("Not a flag here... it wasn't one of this message's tells"). That is the only tick that scored him down, and the final score showed "Spotting a request to share a login 0 of 1" blamed on Reuben, so the scoreboard mixes the Hana mis-tick with the Reuben trust. The wording matches what happened, but a skimmer may read the sheet as "I missed login requests twice", which is not quite what the numbers say.

**m8. Debrief last block repeats itself.** "The habit to keep", "On Monday" and "How to report here" stack with a closing paragraph; the debrief is about 8,400 characters in one scroll (read it in three chunks to check it). Ken skimmed from "Choices worth a second look" onward. The generic "When a message pressures you to move money..." habit line is also still phishing wording, not insider risk (R1211 m6, still present). One awkward sentence: "By reporting or checking 1 of these rather than acting on them, you warned the team where it mattered", which reads wrongly for 1 item.

Not findings (changed since R1211, confirmed fixed): the bag menu now says "Choose where Ross's mug goes"; the desk-cleared "Task Complete: Ross's desk is cleared" toast fires; the Ross's desk objective and bag items now match; "Where it led" no longer repeats the heading five times; the Samira debrief line is tied to a real bark ("Sorry, I need to take this" played on entering the open plan).

## Drag
- Ross's desk: finding the door and the desk. After "Be Ross for a minute" the only cue is the objective panel; Ken found it because the objectives list stays on screen. No cue says the kiosk will not continue until he presses "I'm done at the desk" (the kiosk text says "Still at Ross's desk... or press I'm done at the desk when you have finished", but the desk was already cleared and the toast had already said so, so a player is told twice).
- Inbox: six messages with Trust/Report/Delete/Verify then ticks then Confirm, about 25 clicks. It is the longest stretch and the most like a quiz.
- Kiosk text is plain text, not buttons, for options (R1211 m4); keyboard use not tested.

## Confusion
- Two screens of "Number 1 to 8" (m3, m4).
- Hana's call: "ring me back on my mobile if you need to check it's me" and the option "ring back on a number you already hold". Contacts line says "in your contacts", which resolves it, but a skimmer misses that.
- The tick list for the sign-in prompt includes "Offer of money" and "Company data sent to a personal account", obvious distractors. Fine.

## Meaningful choices (what changed)
Strong: the five everyday picks each produce a differently worded outcome card ("Reuben clicked the wrong shortcut and opened the HR drive, under your name"), the USB, pass and notes each get an outcome, and Ken's reply to the offer is echoed in the seat stage ("Earlier this week you replied... you were number 5"), in Anjali's talk ("that offer went to eight people... one report warned everyone else") and the debrief. The IT Security voice in the inbox answers Ken's actual desk behaviour ("At his desk the stick didn't reach the shared place"). Reuben appears in the inbox after Ken lent his login in the choices, then again in the debrief ("got past you in the sort"). That is a good loop.
Weak: the printout has one real option (the bin); "Drop here" at the copier is accepted as the bin, so there is no choice; Craig's three options are clear-cut; the seat-stage asks have no visible effect (m5).

## What Ken learned (in his words, inferred from picks and screens)
"Lending your login puts what they do on my name, even if Reuben means well. If someone has my password a late prompt is them trying to wear me down. A sender address can be one letter off (quayholt-support.example). Ring back on a number I have. Offers go to eight people and one report warns the rest. Facts, not a verdict. A kind word before a question about Samira." Ken's own line, skim-level: "So I should have sent Reuben to the service desk and reported the offer, not deleted it." Monday action as the debrief gives it: "screenshot it and send it to security without replying; if someone asks to borrow your login, point them to the service desk." Concrete, with a cue.

## Best and worst lines
Best: "From this seat, you were number 5. It took number 7 to stop the replies." / "Only worth asking once you hold their password... Then the tap is the last lock." / "Hana was genuine, and the service desk reset her login in minutes." / "Samira, whose father was in hospital... The question made a hard week harder." / Darren: "Folk still share logins when they're stuck. Makes it murder to work out who did what."
Worst: "Number 1 ... Number 8" with no context / "On your list: 2 of 8" / "The right call was Report or Verify" for a bribe / the debrief's stacked closing blocks / "By reporting or checking 1 of these..." / the kiosk popping over a walk to Samira.

## Timeline (driver time, 12:53 to 12:58)
Brief 1 line of text, 5 choices (about 8 clicks, no feedback until later), Ross's desk, Where it led, Their seat (3 screens), office (Craig talk, printout), form (one check bounce), inbox 6 messages, Niamh, debrief, Anjali and Darren, end card.

## Rubric (0 to 3)
| Item | Score | Evidence |
|---|---|---|
| F1 hook | 2 | First action under 1 min (kiosk Start); brief text states the lesson up front ("keep your access to yourself, report what's offered, pass on facts"), so the hook is a task, not a question; the Ross barks ("Twelve years, and it all fits in one box.") carry it |
| F2 challenge | 2 | no stall over 60 s; the choices are not pitched against the player (the unsafe options are plain); the seat and the sort give two thinking moments |
| F3 agency | 3 | Ken's unsafe picks changed the cards, inbox and Anjali's lines (see above); Reuben comes back |
| F4 characters | 3 | Craig "I'll ask around, see what sticks anyway.", Niamh "No, you're right. I'll ring the service desk.", Samira's bark, Darren's line; Ken would name Ross, Craig, Samira |
| F5 pace | 2 | 17 to 20 min by-hand estimate; the inbox is a long run of clicks and the debrief is one long scroll |
| F6 replay | 1 | not observed (no player voice); placeholder. Excluding it: 30 of 36 |
| O1 attacker shown | 3 | Their seat: the offer, eight numbers, replies, three asks, the reveal of who warned whom |
| O2 reasoning | 3 | "Only worth asking once you hold their password... the tap is the last lock", "Replying invites more pressure" |
| O3 transfer | 3 | "On Monday, if a message like the one that offered you money for access turns up, screenshot it and send it to security without replying. If someone asks to borrow your login, point them to the service desk." Cue and action both named |
| O4 tone | 3 | "a miss here is no judgement on anyone", "Nobody is in trouble", Samira's hospital card; Ken scored 43% and was not mocked |
| A1 accuracy | 2 | m6 (Verify for a bribe), m7 (the Hana tick), m8 (the 1-of-these sentence, the generic habit line); nothing a practitioner would call wrong |
| A2 safe takeaway | 3 | pattern-level; reporting route named; no over-caution ("Checking first is fine"; "Refusing flat... helps nobody") |
| P1 practice | 3 | Niamh asks for a login unprompted after the inbox and the choice shows (Ken's first post-inbox pick was the safe one); the inbox re-tests the same habits with fresh messages (sign-in prompt, IT migration, Hana's call); outcomes in the world are shown |
| **Total** | **32 of 39** | (31 of 36 with F6 excluded as not observed; the placeholder counts as 1) |

**Grades.** Accuracy: B+ (no wrong step; three wording issues). Fun: B (clear hook and good cast; the inbox is quiz-like and the seat is scripted). Offensive-perspective USP: A- (O1 to O3 all 3 with evidence; the seat is the best part, the asks lack visible effect).

## Usefulness rows
| Date | Run | Ep | Item | Finding | New? |
|---|---|---|---|---|---|
| 12 Dec | R1212 persona Ken | ca16 | A1/P1 | Debrief omits the USB-in-Ross's-box mistake (M1) | Yes |
| 12 Dec | R1212 persona Ken | ca16 | F2 | "Number 1 to 8" and "On your list: 2 of 8" unexplained (m3, m4) | Yes |
| 12 Dec | R1212 persona Ken | ca16 | A1 | "Report or Verify" for the bribe offer (m6) | Yes |
| 12 Dec | R1212 persona Ken | ca16 | F5 | R1211 m3, m1, m5, M1 confirmed fixed | Fixed |

## Not tested
Safe-branch twin run, a real tap from the front on every NPC (all taps were approach-click from a distance), Samira talk, the Skip buttons, reload mid-episode, keyboard-only use, voice (keyless server). Seat stage asks and Hana's tick mapping not cross-checked against the scenario by design (blind).

Left uncommitted in the main tree (rule: never commit on main); BE0 to move to a branch if wanted.
