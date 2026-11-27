# Baseline blind playtest: ca11_misdirected_data (before the rework)

Question answered: plumbing plus a first-timer's experience (blind, persona Tom). Not a solvability run (no secrets in this episode).
Persona: Tom, 58, warehouse shift supervisor, rarely uses email, sceptical of training, reads fast, prefers doing to reading. Played by a Sonnet 5.5 agent, blind (no scenario JSON, ink, caepfix plans or walkthrough read). Headless, keyless server :3456, speed fast.

## Run summary
| | Attack episode | Defend twin |
|---|---|---|
| Scenario | ca11_misdirected_data | ca11_misdirected_data_defend |
| Game id | 13852 | 13855 |
| Session log | tools/playtest/ca11-baseline-session.jsonl (255 commands) | tools/playtest/ca11-baseline-defend-session.jsonl |
| Wall clock | about 6 min (verify-run: 338 s) | about 1.5 min (91 s, scripted from memory of run 1) |
| Finished | Yes: "MISDIRECTED DATA: FINISHED" card, task sort_desk_inbox complete | Yes: "DESK INBOX DONE" card, task complete |
| Debrief score shown | 63% "Getting there: a few reasons slipped past" | 93% "Well done" |

Session logs are untracked scratch under tools/playtest/ (not committed). verify-run.rb output, both games:
- 13852: `progress recorded: 0 rooms beyond the first, 0 objects unlocked, 0 flags submitted, 1 tasks completed`; NPCs met tomasz_wisniewski, kit_yusuf_demir; globals kit_ca11_done, kit_ca11_out, kit_attack_done, kit_defend_done, episode_e11_misdirected_data_defend_complete; score 100.
- 13855: same verdict; globals kit_caught, kit_defend_done, episode_e11_misdirected_data_defend_defend_complete; score 100.

Earned-secrets table: no PINs, keys or flags in this episode (none used).

Caveat on blindness: the harness (not Tom) knows which UI controls exist. The kiosk radios are not in the mg control list, so I clicked their visible labels through a DOM eval (said so; allowed by the skill). Run 2 was not blind to content (Tom had just played run 1), so it measures recall, not cue-spotting.

## Tom's route and choices (run 1)
Choices: (1) take a message for Bernadette, (2) top-of-list Sam Whitlow (quick reader skipping the chip), (3) export the family contacts for Martin, (4) strip other residents' details. Inbox: Report (Sam), Ring back (DC Rowley), Delete (payroll), Trust (Gareth Hale), Report (laundry attachment), Trust (Sam's contact update).

## Moment-by-moment, in Tom's voice
1. Room opens; objective "Clear the Care Laundry desk inbox". "A meeting room with a screen in the corner. Fine. Two blokes standing about. I'll ask them." Nothing else to do but talk or use the kiosk.
2. Tomasz (data protection): "Clear the queue the way you would on any morning. If something goes wrong, the only wrong move is to keep it to yourself." Tom: "Right, so tell someone if it goes wrong. Got it." Yusuf: "Morning. I'm Yusuf, I keep an eye on security here. Grab a water if you need one." Tom: "Nice enough. Nothing to do with me." Both have only one reply option ("Thanks, Tomasz." / "See you later.").
3. Kiosk brief: "You're on an authorised exercise at Carrholme Services, a fictional firm... Only the inbox is scored." Tom: "Training. Typical. Start." Five-step header (Brief, Choices, Where it led, Defend, Debrief) set out the length up front, which Tom liked: "at least I know how long this is."
4. Choices screen: "They are not scored... choose what you would really do." Tom: "Not scored, so I'll just say what I'd do." Choice 1, Carol the "sister": took a message. Choice 2, Sam typing: "Typing 'Sam' offers Sam Whitlow (Hollinsbrook House) first, with an 'External recipient' chip." Tom: "Top of the list is the quick one, and I'm in a hurry." (The two options spell out Hollinsbrook vs Payroll, so a careful reader sees it; a fast one picks the top.) Choice 3, Martin the Sales Director: "He's the director. I'd do it." Choice 4: "Mr Hale's report names other residents, take those out."
5. "Where it led" ("Six months later"): "The overtime sheet... sat in a care home manager's inbox... That is the first email waiting in today's inbox." Tom: "Oh. So that one's today's first email. Clever." Then "three families complained and one wrote to the ICO". Tom: "Blimey, over an export." It also shows the safe route for the choices Tom got right ("Your call: the safe route"), which reads as a pat on the back. Wall of text; Tom skimmed the Carol and Hale paragraphs.
6. Defend screen: rules given up front: "Anything about someone's personal data, a request to see or delete it... goes to the DPO the same day. A routine update, such as a new contact number, is ordinary work: do it." Tom: "So it tells me the answer. Fine, I'll use it."
7. Inbox, six items. Each gets Trust / Report / Delete / Verify, then a "What made you say that?" tick list.
   - Sam Whitlow "I think this wasn't meant for me?": Report. "Right call: reported. 100 of 100." "IT Security: Thanks, logged as a personal data breach and passed to the DPO." Tom: "Good, someone got back to me."
   - DC Rowley phone call, number withheld, "I can't really wait or go round the houses": Ring back. Tom: "Police don't ring and say don't ring back. Nope." The tick list for a call includes "Someone senior is invoked to skip a check" and "Nothing looks wrong". Feedback 80/100.
   - Carrholme Payroll "Confirm your bank and National Insurance details": Delete. "Junk." Feedback: "Safe, but not reported... The right call was Report or Verify." Score 50. Tom: "I deleted a phishing email and got marked down for it?" The debrief header counted it as one of the "4 of 5 reported, checked or deleted", so the summary and the feedback disagree.
   - Gareth Hale "Mum's cardigan is missing AGAIN... I want EVERYTHING you hold on Mum and on me": Trust. "Not this time. This is a genuine request to see personal data... Score 0 of 100." Tom: "It's a complaint about a cardigan! How was I meant to know it was a legal request?" The only prior pointer was the one-paragraph rule on the Defend screen.
   - Wychbourne Court "This week's laundry list" with Wychbourne-Court-residents-care-summary.xlsx: Report, ticked "The attachment doesn't fit". 80/100. Tom: "That filename gave it away."
   - Sam Whitlow "Mrs Hale's son has a new mobile": Trust. 100/100. Tom: "Easy, the rules said do it."
8. "See result", then "Before the debrief: Look up from the kiosk to see how a case like this plays out here. Look up / Carry on". Tom pressed Look up. The room scene ran in about 6 s: Yusuf walked to the printer, picked up a printout and a speech bubble said "This printout isn't ours. It's a care home's resident list, with" (cut off at the bubble edge; the rest never showed). Yusuf then walked back and sat. Tom: "Something happened by the printer and I missed what he said." A "Misdirected printout" object appeared: "A care home's resident list, with health notes. Not Carrholme's."
9. Tomasz after the scene: "A misdirected item means a quiet word with me that day, never a quiet delete, and you came." Then "To anyone who collects data like this, a stray record is a way into someone's life, and kept inside the building it is nothing to them." Tom: "I did report the Sam one, so ok. Bit grand, that second line."
10. Back at the kiosk: Debrief. "Getting there: a few reasons slipped past, 63%". "The reasons most often missed: Borrowed authority, Sender address and Spotting a data rights request (caught 0 of 1 each)." Tom: "Borrowed authority? I rang back. I ticked what it asked me." Long scrolling panel, then "Behind every row is a person: To a real attacker, the items sent astray here are a gift... The next move is to approach the named people with a believable story". Tom: "That's the first time anyone said what the bad lot wanted. That bit was good, but it's at the very end." "The habit to keep: When a message pressures you to move money, grant access, sign in or read back a code..." Tom: "That's not about what I did today."
11. Finish, "Episode finished", close; end card "MISDIRECTED DATA: FINISHED. Return to missions / Close". Tom: "Done. Was that it?"
12. Defend twin (run 2): same room, Tomasz: "You're covering the Care Laundry desk inbox... Report anything that looks wrong." Same six messages, same text, same feedback. Tom got 5 of 5, 93%. No "Look up" step; "Well done: you passed on the right items and knew why". Tom: "Same six. I just remembered the answers."

## Bugs and stuck points
No blockers. No stall over 20 s. Items for a human to rule on (I do not classify them as game bugs):
| # | Severity guess | What | Steps / evidence |
|---|---|---|---|
| B1 | major | Speech bubble in the "Look up" scene is cut off ("...resident list, with") and disappears, so the one in-world consequence scene can be missed. | Game 13852, after "Look up". Screenshot 11. Text was gone by the time of my next read (about 4 s later). |
| B2 | major | Feedback and summary disagree on Delete. Payroll phish: "Safe, but not reported. The right call was Report or Verify", 50/100, yet the debrief counts it in "4 of 5 reported, checked or deleted". | Screenshots 14, text in debrief. |
| B3 | major | Gareth Hale email scores 0/100 though the only cue is the one-paragraph rule on the Defend screen; the phrase "subject access" is never taught earlier. The feedback also mentions "send the holding reply", which the player has no way to do. | Run 1 item 4. |
| B4 | minor | Tick-list options are the same generic list for every message (e.g. "It doesn't use my name", "The link goes somewhere else" on an email with no link) and "Nothing looks wrong" sits beside real cues; ticking the right cue on the call still shows "Borrowed authority ... caught 0 of 1" in the debrief. | Screenshots 07, 14. |
| B5 | minor | "The habit to keep" is the generic "pressures you to move money, grant access, sign in or read back a code" text, which does not fit a data-protection episode. | Debrief, end. |
| B6 | minor | The first kiosk-radio choices are not in the harness control list (needed a DOM click on labels). Harness note, not necessarily a game fault. | Choices screen. |
| B7 | minor | Run 2 (defend) has no world scene and the same text as run 1, so the twin cannot test cue-spotting for a returning player. | Game 13855. |
| B8 | minor | The Sam Whitlow "new mobile" item has Sam (a third party) supplying Gareth's number, then is marked "real"; a practitioner might expect a check of the number's source. Needs a reviewer. | Item 6. |
| B9 | minor | Yusuf and Tomasz offer a single reply ("Thanks"/"See you later"); a second talk to Tomasz after the scene is the only place the outcome is voiced. | Scenes 2, 9. |

## CA rubric (CA_FUN_USP_RUBRIC.md, 13 items, 0 to 3)
| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 1 | First action at about 0:20 (talk to Tomasz); first remark of interest at the 5-step header ("at least I know how long this is"). Opening is an objective line and a "fictional firm" brief, no question or oddity. |
| F2 Challenge | 1 | No stall, no hints needed, but the rules for the inbox are stated first, so most items are lookups; one real "thinking" moment (the call). Gareth Hale item scores 0 with no earlier teaching. |
| F3 Agency | 1 | Four kiosk choices change only the text of "Where it led" and the debrief. One world line ("and you came") reacts to a report. Not compared across two choice sets. |
| F4 Living world | 1 | Tom named Tomasz only (Yusuf: "the security bloke"). Single-reply NPCs, no banter. Ambient staff not noticed. |
| F5 Pace | 2 | About 6 min for run 1, under the 15 to 20 band, nothing padded; the debrief and "Where it led" panels were skimmed (Tom: "I scrolled most of that"). |
| F6 Replay or tell | 1 | Tom's end remark: "Done. Was that it?" No wish to replay; the twin felt like a repeat. |
| O1 Attacker shown | 1 | Only the call and the payroll phish have an attacker; "Behind every row is a person" explains the attacker's next move in the debrief, not played. Tom could say "someone rings pretending to be police to get a driver's number". |
| O2 Reasoning visible | 2 | Feedback names why the pretext works ("People pretend to be police to get someone's address", urgency on the payroll mail). Misdirected-data cases have no attacker reasoning, only consequences. |
| O3 Transfer | 2 | Tom, unprompted: "Ring back on the number I've got, and tell the data protection person the same day." Concrete for the call; vaguer for data ("tell DPO"). The generic closing habit paragraph does not reinforce it. |
| O4 Tone | 2 | "These messages are built to fool careful people, so a miss here says more about the attack than about you" is good. Against it: "0 of 100", "Getting there: a few reasons slipped past", and the Delete mark-down read as blame to Tom. |
| A1 Accuracy | 2 | Not reviewed by a practitioner. Possible objection: B8 and "Delete" scored as both right and wrong. Ring back, report breach to DPO, same-day SAR handling are standard. |
| A2 Safe takeaway | 2 | Pattern-level, no operational detail seen. Advice proportionate; "Reporting or checking when you're unsure is always fine" is balanced. Not reviewed by a practitioner. |
| P1 Practice and outcome | 2 | The defend inbox is practice with feedback (level 1) and the "Six months later" and printout scene show consequences (level 2), but the scene is brief, bubble cut off (B1), and the player applies the habit only in the same inbox the rules were just given for. |
| **Total** | **20 of 39** | Below the 26 release bar; no item at 0. |

Run 2 (defend twin) was not scored separately: it was the same six items, played from memory, 93%.

## Rubric usefulness
| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | yes | Forced me to time the first action and first remark; showed the opening has no hook. |
| F2 Challenge | yes | The "longest stuck time" prompt caught that nothing stalled, and the Gareth 0-score cue gap. |
| F3 Agency | partly | One run cannot "compare two runs"; only one world reaction was visible. |
| F4 Living world | yes | "Name a character" test gave a clear 1. |
| F5 Pace | yes | Wall-clock per section was easy to take; the skimming signal is useful. |
| F6 Replay | partly | A persona answer is staged; "end words" from a bot are weak evidence. |
| O1 Attacker shown | yes | Separated "played" from "told in the debrief". |
| O2 Reasoning visible | yes | The feedback lines on the call and payroll mail gave quotable evidence. |
| O3 Transfer | partly | Needs the "Monday" question; I asked it in Tom's voice, which is not a real answer. |
| O4 Tone | yes | Found the 0/100 and mark-down for Delete as blame cues. |
| A1 Accuracy | partly | Needs a practitioner; a playtester can only flag B8 and the Delete scoring. |
| A2 Safe takeaway | partly | Same: needs a reviewer, I could only say nothing operational appeared. |
| P1 Practice and outcome | yes | Asking "unprompted? outcome shown?" exposed that rules are given just before the practice. |

## Three biggest weaknesses for a general staff learner
1. **The attacker and the consequence are told, not played.** The payoff (the printout scene, "Behind every row is a person") is a six-second bubble that can be missed or cut off, and the attacker's view arrives as the last paragraph of a long debrief. Most of the 6 minutes is reading and ticking.
2. **Scoring that feels unfair and unclear.** Deleting a phishing mail scores 50 and is called "not reported" while the summary counts it as success; the Gareth Hale request scores 0 with no earlier teaching of what a data-rights request looks like; the tick list is one generic list with distractors, and a correct tick still shows "Borrowed authority: caught 0 of 1".
3. **Thin world and weak close.** Tomasz and Yusuf each have one reply, the choices barely change the world, the generic "habit to keep" does not match a data-protection episode, and the defend twin is the same six items, so a returning learner just recalls answers (93%).
