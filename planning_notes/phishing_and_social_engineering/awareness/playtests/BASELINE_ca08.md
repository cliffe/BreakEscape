# Baseline blind playtest: ca08_after_the_click (and _defend twin)

Date 27 Nov 2026. Branch video/ca-trailers-15-01, worktree b-ca-trailers-next, keyless server :3456. Blind run: no scenario JSON, ink, plans or walkthrough read; only the skill, the rubric and what the screen showed. No game file changed. Persona: Priya, 41, payroll administrator, not technical, a little impatient with long text. Driven through the bridge, so "time" is wall clock of a scripted run, not a human reading time.

## Run summary

| Game | Scenario | Id | Wall clock | Finished? |
|---|---|---|---|---|
| 1 | ca08_after_the_click | 13853 | 5 min 17 s (14:36:30 to 14:41:47) | Yes. Both objectives complete, end screen "After the click: finished". |
| 2 | ca08_after_the_click_defend | 13854 | about 1 min 30 s | Yes. Debrief 70%, "Episode finished" panel. |

Session logs: `tools/playtest/ca08-baseline-session.jsonl` (335 commands), `tools/playtest/ca08d-baseline-session.jsonl`. Not committed (tools/playtest is outside the paths I was asked to commit).

verify-run, game 13853: progress recorded, 2 tasks completed (send_takeover_phish 14:39:08, sort_the_signs 14:40:39), score 100, NPCs met anjali_rao, kit_darren_price, kit_niamh_doherty, 16 globals, 0 rooms beyond the first (a social-engineering scenario, so tasks count). Game 13854: 1 task completed (sort_the_signs), score 100.

Real human time would be longer: the brief, flip panel and debrief are several hundred words each. My estimate for Priya reading properly is 10 to 14 minutes. I did not measure it.

## Moment by moment (Priya)

1. Opens in a blue training room, five people, a kiosk, Objectives panel: "Send the takeover email" / "Sort the signs that follow". Priya: "Takeover email? Whose?" No briefing popup. (screenshot 01)
2. Talks to Anjali (yellow jacket). "Welcome to the Quayholt exercise. Everyone clicks something eventually, so today is about the ten minutes after, and how one quick report changes the ending." Priya: "OK, that's the point, fine." Then "Start at the kiosk. Write the email first, then switch sides and play the colleague who clicked." Only choice is "Thanks, Anjali." Engaged by the first line, mildly; the second line tells her what to do. Good.
3. Kiosk, Brief: "You're on an authorised exercise at Quayholt Insurance, a fictional company. First you're on the red team ... then you swap seats ... Only that second part is scored." Priya: "I'm the hacker? Ha. And I'm only marked on the second bit, so I'll skim this one." One paragraph plus a scope paragraph; bored by the scope text, interested by the role swap.
4. Research: "Open the browser and find out what you can about the people involved." Three tabs: Quayholt Insurance (Our people, Signing in, Company news), Friendface (profiles). Priya clicks around. Clicking a line adds a note ("Noted: Ayaan posted that the claims team is flat out clearing a backlog this week"). A throwaway line gives "Nothing here you can use." Engaged: this is fun detective work, quick and clear. Slightly confused that "Add to notes" is not visible in the pixel art (it is in the page text, not on screen; screenshot 02), so she learns by clicking.
5. STUCK moment (about a minute): Priya opens the mail client, clicks Compose, reads "Nobody to write to yet — find who to send it to first." She had read the staff page but never clicked Ayaan's card, so no recipient exists. The game does not say clicking a person card adds them. She goes "Back to research", re-reads, clicks the card, "Noted: Ayaan Warsame is a claims handler", and Compose now offers him. Confused, then fine.
6. Compose (screenshot 03): sender name, sender address, subject, pretext with a blank to fill, ask, and a red "Red flags" meter that counts down as she makes the email harder to spot. Priya: "So I'm making it as convincing as possible, and the box tells me what gives it away. Clever." She picks the service desk name, the real service-desk address she saw on the Signing in page, the deadline pretext about the single sign-on move, "single sign-on", and "Sign in through the link before the end of the day". Engaged. This is the best moment of the episode.
7. Send. "It landed. They acted on it. He would open it / From the IT service desk he acts on / Matches the single sign-on move he was told about. Advisory: A deadline to sign in quickly is the kind of pressure that gets someone to sign in before they stop to check the address." (screenshot 04) Priya: "Oh. I made that work. A bit guilty." Surprised and pleased. The Send is final, no retry, which she accepts.
8. The flip: "Now it lands on you ... This is your email as Ayaan met it." Then "Now you are Ayaan, and it is just gone three", with his Sent folder showing a payment email he did not write, and a "Are you trying to sign in? Unknown location, outside the UK" prompt. Priya: "Right, so my email is what let them in. That makes sense of the whole thing." Clear, and this is the strongest teaching beat (screenshot 05). Bit long.
9. Defend brief, six messages, four buttons each (Trust, Report, Delete, Verify), then tick what you noticed. Text wall on the brief panel (screenshot 06). Priya skims: "Right call is most of the score, I'll just report anything that looks wrong."
10. Six messages: sign-in prompt (Deny and report, ticks "An MFA prompt you didn't trigger"), settlement payment from Ayaan's Sent folder (Report, "Something sent that you didn't write" and "Asked to keep it secret"), "Your password was changed" (Report, "A change you didn't make"), Reuben's honest slip (Report; the feedback says Trust was the fit call but "a report is never marked down"), "Your files are locked" (Report), planned maintenance (Trust). Each gives immediate feedback and a line from IT Security, and 100 of 100 each. Priya: "I got everything right and I reported five out of six. Is it supposed to be that easy?" Satisfied, a bit under-challenged. The tick list has 10 or 11 options and the first answer I gave was obvious from the wording of the item itself.
11. Result tab goes straight into "Before the debrief: Look up / Carry on". Look up: the room reacts, with speech bubbles over Anjali and a colleague: "Thank you. We can shut that account down before it gets past your machine." and "...account, they'll be sending as me. Reporting it now." (screenshots 08, 09). Priya: "Oh, that's nice, they're acting on what I did." Surprised and pleased, but it lasts a few seconds and the bubbles are cut by the wide caption box.
12. Objectives panel is now empty and nothing points back to the kiosk. Priya hovers a moment, then clicks the kiosk again by guess. (about 15 s)
13. Debrief: "Well done: you read the signs and knew why 100%", "Signs spotted: 4 of 4 (4 reported)", a long page with "The five questions a report answers", "First steps and recovery", "The minutes that matter" (UK GDPR, ICO 72 hours), "The habit to keep", "On Monday", "How to report here" (screenshot 10). Priya skims after the first screen: "Fine. I know I'd tell IT." The "On Monday" line is the useful one; it sits near the bottom of a long page.
14. Finish: "Episode finished ... Thanks for working through this one. Take the habit with you: if something seems off, stop and check before you act." (screenshot 11), then closing leads to a green end screen "After the click: finished" (screenshot 12). Anjali's post-episode lines: "You reported it while it was still just a bad feeling, and that is exactly the call that keeps a quiet morning quiet." Priya: "Done. That was OK."
15. Defend twin (game 2): same room, same kiosk, brief, then the same six messages in the same order with the same wording. Priya recognises everything, which is recall, not recognition. To see consequences I chose Approve on the sign-in prompt: "0 of 100. Approving let someone else into the account ... The right call was Deny and report." The answer locks at once. I chose Verify on the payment email: 80 of 100 ("Checking first is a sound habit ... report it straight away"). Result: "Getting there: a few signs slipped past 70%", then "The signs most often missed: MFA prompts and Noticing a sent item you didn't send" (screenshot 14). No world consequence is shown for the Approve; it is feedback text only.

## Bugs and stuck points

| # | Severity | What | Steps |
|---|---|---|---|
| 1 | Minor | Dead end in compose with no hint: "Nobody to write to yet — find who to send it to first." Clicking a person's card on "Our people" is what adds them, and nothing on screen says so. About 60 s lost. | Skip clicking Ayaan's card in research, finish research, open mail, Compose. |
| 2 | Minor | The "Add to notes" affordance exists in the page text but is not visible in the pixel-art screenshot (screenshot 02). A player has to click the item blind to find out. | Browser, Friendface, Ayaan. |
| 3 | Minor | Score mismatch on the defend twin: the debrief said 70%, `verify-run` reported score 100 for game 13854. On game 13853 both said 100. May just be the verifier counting task completion, but worth checking before the rework. | Game 13854, approve the sign-in prompt, verify the payment email. |
| 4 | Minor | After the defend stage, the Objectives panel is empty and nothing points back to the kiosk; the player has to guess to re-open it for the debrief. | End of defend (step 12). |
| 5 | Minor | Red-flag meter text on the compose screen looked stale for a moment: the count showed 1 while the explanations listed two reasons, after the ask was changed. I did not chase it. | Compose, change the pretext then the ask. |
| 6 | Observation | The end screen appeared right after Finish, before Priya had spoken to Darren or Niamh (the other two NPCs, who never had anything to say in this run). No "Before the mission ends" prompt seen. | After debrief Finish. |
| 7 | Observation | Over-reporting is free: reporting every one of six scored 100 on both honest items, so the item sort does not test discrimination between a real takeover sign and a colleague's honest slip. This is stated by design ("never marked down") but it removes the challenge. | Game 1 defend stage. |

No blockers, no softlocks, no console crashes seen. No page reload test was done in this baseline.

## CA rubric (13 items, 0 to 3)

Scored on the attack episode as played by Priya (game 13853), with the twin noted where it differs. "Not observed" cases are marked.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | First action within about 30 s (talk to Anjali). Hook line: "Everyone clicks something eventually, so today is about the ten minutes after." The objectives panel gives a goal at once, but the first two minutes are a brief and scope text, then research; the real hook (writing the email) comes at about 2 min. |
| F2 Challenge pitched to a first-timer | 2 | Goal always visible until the defend stage ends. One stall of about a minute (bug 1). Research and compose are real thinking with a success ("It landed"). The defend sort is easy: 6 of 6 right on first pass, reported 5 of 6. No hints used. |
| F3 Agency and meaningful choice | 1 | Email choices change the meter and the advisory line but not the flip scene or the defend inbox: the same six messages follow whatever she wrote. Defend choices change feedback text and score only. Approve on the sign-in prompt gives 0 of 100 plus text, no scene. Two runs compared: only the score line differs. |
| F4 Living world and characters | 2 | Priya names Anjali and Ayaan unprompted; the Reuben line ("What should I do, and who do I tell?") is human. The room reaction after Look up ("account, they'll be sending as me. Reporting it now.") is a living beat. Darren and Niamh say nothing in the episode; the 5-person room is mostly set dressing. |
| F5 Pace and length | 2 | About 5 min scripted, estimated 10 to 14 min for a real reader: under the 15 to 20 target and with no padded section, but the brief, flip and debrief are text-heavy and skimmed (see weaknesses). |
| F6 Wants to play again or tell someone | 1 | In persona: "That was OK, I'd do the next one." No spontaneous recommendation or replay wish. The twin is the same inbox, so there is no reason to replay it. |
| O1 Attacker's goal and method shown | 3 | She does recon (browser, notes), picks a pretext, forges a sender, sends, and sees it land, then sees what the attacker does with the account (a payment email from Ayaan's Sent folder). Her own words: "My email is what let them in." |
| O2 Attacker reasoning visible | 3 | Meter and advisory name why: "the service desk's real address, so it reads as the IT notice Ayaan acts on", "the single sign-on move he was told about"; flip text: "That was not carelessness: it was built to pass for the notice he acts on." Weakness named is context and routine, not a character flaw. |
| O3 Turning the view into defence | 2 | Debrief gives "The habit to keep" (stop and check through a route you already trust) and "On Monday" (report straight away, change the password on the real site, leave the device as it is). Concrete, but it sits at the bottom of a long page and the email-side cue (the service desk never asks for sign-in by email) is only in a small hint. Not asked "what would you do differently" in the game. |
| O4 Tone | 3 | "Reporting when you're unsure is always fine and never marked down." No blame, no threat. UK GDPR / ICO line is a plain fact. Priya felt a little guilty about the email, not anxious. |
| A1 Technically correct | 2 (provisional) | Not reviewer-checked. Content reads plausible and correct (MFA fatigue, Sent-folder sign, ransom note advice "leave the device as it is"). One point for a reviewer: the exercise lets the player forge the service desk's own real address, which the feedback calls "forged" and it only works where mail authentication is absent. |
| A2 Safe takeaway | 3 | Pattern level only, fictional company, "Nothing you write leaves the game", end advice proportionate and tied to a report route. |
| P1 Practice or see it play out | 2 | Practice with feedback (the sort, per-message scores) plus an in-world consequence of her email (the flip and the room reacting to the report). But no fresh situation: the defend inbox is the same six messages in both episodes, and the twin repeats it exactly. |
| Total | 28 / 39 | Release bar not tested; F3 (1) and F6 (1) are the lows. |

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | partly | The anchors ask for a time of first action and a remark; scripted drive gives times but not a real "remark". Useful for flagging the text-heavy opening. |
| F2 Challenge | yes | The "longest stall" and "hints used" prompts caught the compose dead end (bug 1) and the too-easy sort. |
| F3 Agency | yes | The "compare two runs" prompt found that email choices do not reach the later scenes. |
| F4 Living world | partly | Needs a human to say names; I used lines she would repeat. Ambient NPCs with no lines were only found by talking to them. |
| F5 Pace and length | partly | A scripted run cannot show skimming. I had to estimate reading time. |
| F6 Replay | no | Cannot be scored honestly without a real player's unprompted words; I inferred from persona. |
| O1 Attacker shown | yes | Direct question "can the player describe the attack steps": clearly answered by the flip. |
| O2 Reasoning visible | yes | The "named weakness is human, not character flaw" check was easy to apply to the advisory and flip text. |
| O3 Turn to defence | partly | Needs the "Monday" question asked in-game; the game does not ask it, so only the debrief text was scored. |
| O4 Tone | yes | Quote-based and easy. |
| A1 Accuracy | partly | Needs a reviewer; marked provisional. |
| A2 Safe takeaway | yes | Quick to check from the debrief. |
| P1 Practice | yes | The "new situation vs same situation" split exposed that the twin repeats the inbox. |

## Three biggest weaknesses for a general staff learner

1. The sort does not test judgement and does not change with what you did. All six messages are fixed and identical in the attack episode and its twin; "Report" is never marked down, so reporting everything scores 100 (Priya reported 5 of 6, including a colleague's honest slip, and got 100%). The player's own email also changes nothing downstream. A learner can pass by pattern-matching, and the twin tests memory of the same six items, not recognition of the cues in a new case (P1, F3, defend twin O1/O2).
2. Text walls at the points where attention is lowest. The defend brief (a paragraph of rules plus four definitions plus the sign-in prompt rules plus scoring notes), 10 to 11 tickboxes per answer, and a long debrief with five sections where the one line that matters ("On Monday") sits near the bottom. Priya skimmed the brief and the debrief. The best material (the flip scene) is also long.
3. Thin world and signposting. Darren and Niamh say nothing, Ayaan is never seen, and the room reaction after Look up lasts a few seconds. Small dead ends break the flow: the compose "Nobody to write to yet" with no clue that a person card adds the recipient (about a minute lost), "Add to notes" not visible on screen, and an empty Objectives panel with no pointer back to the kiosk for the debrief.

## Screenshots (planning_notes/.../BASELINE_ca08_screenshots/)

01_start, 02_research_browser, 03_compose_meter, 04_email_sent_feedback, 05_the_click_flip, 06_defend_inbox, 07_defend_result, 08_step_away_room, 09_room_reaction_2, 10_debrief, 11_after_finish, 12_end_screen, 13_defend_twin_start, 14_defend_twin_debrief_70.
