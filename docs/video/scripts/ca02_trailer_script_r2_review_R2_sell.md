# ca02 trailer script r2 (rev R1): sell and truth review, round 2

27 Nov 2026. Reviewed: `docs/video/scripts/ca02_trailer_script_r2.md` (74.49 s) against `docs/video/recipes/ca-trailer-rules.md`, S and T sections, and the episode files in `scenarios/ca02_cv_lures` and `scenarios/ca02_cv_lures_defend`. Read as a general viewer with no security background. The R1 review files were not opened. No take was watched: shot contents are as the script describes them. Paths below are under `scenarios/` unless they say otherwise; "att" is `ca02_cv_lures/scenario.json.erb`.

Counts: 0 Blocker, 5 Major, 3 minor.

## Verdict

The shape is right. Chidi's two barks make one small story, the attacker half is told as the attacker would tell it, the seats flip on a clear pair of cards, and the lesson is one a viewer could repeat at work. Every narrator line is true of the episode.

Three things stop it selling as well as it could. The definition can be heard as "lying on a CV to get hired". No line says what the extra click does, so "trap" has nothing behind it. And the last 18.5 s are two cards back to back, so the answer to Chidi's question, the best moment in the cut, plays over a blue slide.

On the S7 question: the two narrator lines stay at pattern level. The `item` shot does not quite: it holds a whole lure email, legible, for 9.2 s.

## Findings

### M1 (Major, T1): the definition can be heard as CV fraud

> v20: "CV lures: fake job applications sent to get into a firm."

Evidence: script line 54 and line 194. Getting into a firm is what every job application is for. A viewer with no background can take "fake job applications sent to get into a firm" to mean someone lying their way into a job. The episode means the firm's computers: `ca02_cv_lures/ink/fatima_begum.ink:45`, "A CV that wants content switched on is after a foothold. If the file runs, the attacker is on an HR machine full of candidate records." T1's check is that the topic line alone answers "what is this, and why should I care?". This one answers the first half wrongly for some viewers.

Fix, same word count and same gate as now (11 words, 1 stop, rate read 6.27 s, 8.77 to 15.04, gap 0.78 s):

- v20: "CV lures: a job application built to break into your firm." (11 words; 9 after the colon)
- Caption: "CV lures: a job application\nbuilt to break into\nyour firm." (27, 19, 10)

"Your firm" also points the line at the viewer, which the current one does not.

### M2 (Major, T11 and S7's reason): nothing says what the click does

> v22: "Attach a CV that needs one more click."
> v26: "A real CV just opens. One that wants an extra step is the trap."

Evidence: script lines 58 and 62. The cut says "one more click" (v22, the `lands` chip), "switch something on" (v25) and "the trap" (v26), and never says what happens when the recruiter clicks. The episode does say it: att:900 "it only runs if she switches content on"; att:534 "Chidi followed the candidate's steps and switched Office's protection off himself. That ran the attacker's code." The only place the trailer carries it is the `lands` result line, which is small in 16:9 and unreadable in 9:16 (script line 153). T11 rules out cause and effect with the middle missing, and S7 exists because earlier trailers "never said what the threat does". The dropped clip, "Attach a CV that hides code.", had the payload and lacked the thread; the new line has the thread and lacks the payload.

Fix: one line with both. It fits the `build` shot only if v23 moves to its reserve wording, which already exists in the script.

- v23: "Apply for that job." (4 words, 0 stops, rate read 2.28 s; 23.93 to 26.21). Caption: "Apply for that job." (19)
- v22: "Attach a CV. One more click runs its hidden code." (10 words, 1 stop; rate read 5.70 s, stops read 5.25 s, governs 5.70 s; starts 26.60, ends 32.30, cut 32.96, gap 0.66 s; v23 to v22 gap 0.39 s)
- Caption: "Attach a CV. One more click\nruns its hidden code." (27, 21)

The attachment appears at 31.68 s in the shot, inside the line. This stays at pattern level: it names no file type, no method and no wording.

### M3 (Major, S6): the choice is not hard as staged

> v25: "This CV stays blank until you switch something on."
> `choice`: "the same email with Trust, Report and Delete in frame", chip "WHAT WOULD YOU DO?"

Evidence: script lines 39 to 40 and owner question 2 (line 195). S6 fails a shot "if the right answer is obvious at a glance". By 46 s the viewer has watched the trick being built, heard "one more click" twice, and has just had the narrator name the tell over this very email. Then the buttons come up. Nobody watching would press Trust. The script's case for the item being hard (a privacy reason, forty applications deep at att:510, the same yellow bar on genuine CVs at att:383) is sound for the episode, and none of it is in the trailer.

Fix: let the narrator give the recruiter's reason to trust instead of the tell. The viewer then has to join it to "one more click" themselves, which is the choice. Same slot and the same gate as v25 (9 words, rate read 5.13 s, 40.41 to 45.54, gap 0.60 s; stops read 9 x 0.495 + 0.6 = 5.06 s, so the rate read governs):

- v25: "Locked for privacy, it says. Two clicks open it." (9 words, 2 stops)
- Caption: "Locked for privacy,\nit says.\nTwo clicks open it." (19, 8, 19)

Rests on att:318: "For my privacy the document is protected ... click Enable Editing and then Enable Content". Keep the pointer near Trust, as scripted. If the owner would sooner move the buttons to a harder item, the one the episode has is Darius Petrauskas's genuine Word CV (att:356-383), but that needs a new take and the buttons would no longer sit on the first-half trick (T4), so the reworded line is the cheaper answer.

### M4 (Major, S1): the lesson plays over a card, and the film ends on 18.5 s of cards

> `lesson`: "Chapter card, blue: 'A real CV just opens', then a second line 'An extra step is the trap'"

Evidence: script lines 42 to 43 and owner question 5. S1: "Every beat that makes a selling point has narrator VO over footage", and a card "is a title, or a title plus the topic definition". The lesson card is neither. It runs 8.57 s and the close card follows for 9.89 s, so the last quarter of the trailer has no picture of the game. Across the whole cut, cards take 30.33 s of 74.49 s (open 5.27, attack 3.30, defend 3.30, lesson 8.57, close 9.89). That is the slide-deck feel S1 was written to stop.

Fix: say the lesson over footage that shows it. The script's own "Not used" list (line 173) has the picture: the `t05_inbox_list_runB` card windows "open a genuine PDF". A real CV opening, under the words "A real CV just opens", is the lesson shown.

- `lesson_a`, 5 beats, 3.30 s, 56.03 to 59.33: `t05_inbox_list_runB`, a genuine CV opening. v26 starts at 56.23; "A real CV just opens." is 4 words, about 2.3 s.
- `lesson_b`, 8 beats, 5.27 s, 59.33 to 64.60: `t10_enable_item`, Jordan Kerr's email again, buttons out of frame, under "One that wants an extra step is the trap." Ask the new take for a second held section of 6 s so this window does not reuse frames from `item`.
- v26 stays one clip across the cut, with its caption on as normal (nothing on screen repeats it once the card goes). Words, gate and reserve are unchanged.
- Total length and beat count do not change. Drop the lesson row from "Cards and chips".

I have not seen `t05_inbox_list_runB`. If it has no clean 3.30 s of a CV opening with the tally out of frame, hold `t10_enable_item` for the whole 8.57 s and keep the card only as the last resort.

### M5 (Major, S7 and S2's reviewer note): the `item` shot holds a whole lure email

> Script line 185: "`item` shows the body of Jordan Kerr's email. It is two sentences and stays at pattern level (no file, no working instructions beyond the names of two Word buttons)."

Evidence: att:318. The body in full is: "Dear Hiring Manager, / Please find my CV attached for the vacancy. / For my privacy the document is protected. When it opens, click Enable Editing and then Enable Content at the top of the page, and the CV will appear. / Regards, / Jordan Kerr". The `item` crop is "sender, subject and body" (script line 39), and `choice` shows it again, so the complete message is legible for 9.23 s, long enough to pause on and type out. S7 keeps "a full worked lure that could be copied and sent" off screen, and the S2 note asks for "no readable lure that could be lifted". The email is inert without a prepared file, and it is the standard wording any awareness poster warns about, so the real risk is low. By the letter of the rule it is still a full message in frame, and the previous cut's answers are pending with the owner, so this should not be left to the edit.

The spoken lines are fine. "Attach a CV that needs one more click." (and the M2 replacement) names an effect and gives no method. "This CV stays blank until you switch something on." (and the M3 replacement) describes the tell, which S7 allows by name.

Fix: frame the tell, not the message.

- `item`: crop to the subject line, the attachment label `CV_JKerr_protected.doc` and the one instruction sentence. Keep the sender address, the greeting, the "Please find my CV attached" line and the sign-off out of the window. 16:9 may go to zoom 3 (M1 allows it) if zoom 2 cannot exclude them; 9:16 stays at 1.125.
- `choice`: the same crop moved down to the three buttons, as scripted.
- Replace script line 185 with: "`item` shows the subject, the attachment label and the one sentence that asks for the extra step. The rest of the email stays out of frame, so no whole message is readable."
- Add to the owner questions: "The `item` shot shows one sentence of the lure email (the request to click two Word buttons), not the whole message. Is that sentence acceptable in frame under S7?"

### m1 (minor, T6): the hook is on topic and has no stake until 8.77 s

> Hook: "Got a CV in for the driver job."

Evidence: script line 31. Cover the title and the line does hint at the topic, so T6 passes. On its own it is a man saying he has some post. The first reason to care is v20 at 8.77 s, after 5.27 s of brand card. It earns its place as the first half of the bookend, so keep it. No cheaper hook exists in the cached barks (the stronger line is the ending). The M1 rewrite of v20 does most of the repair, because "built to break into your firm" lands straight after the brand card.

### m2 (minor, W5): "macros" is readable in the `lands` shot

> `lands`: "A Word CV is what she expects. Office blocks its macros by default, so it only runs if she switches content on"

Evidence: script line 37; att:900. The trailer's own text is clean: none of the S2 search words (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment) appears in VO, cards, chips, tabs or captions, and "lures" is defined at first use. "Macros" is the one trade word a viewer can read, in game text. With M2 applied the narrator has already said "hidden code", so the word has a plain gloss just before it. No change needed beyond M2; without M2 this shot would be the only place the mechanism is stated, in a word the audience does not use.

### m3 (minor, T11): three jobs and two attacks read as one story

> Hook: "the driver job"; `build`: the role slot fills with the warehouse vacancy; v5: "Email it to Fatima, the recruiter."; `chidi_end`: "He's sent steps to get round it."

Evidence: att:784 (Warehouse Operative, the job the learner applies for), att:820-825 (sent to Fatima), att:529 ("The attacker picked the driver vacancy ... and sent the CV straight to Chidi, past the recruitment inbox"), att:1144 and att:1151. In the episode Chidi's CV is a second attacker's, not the learner's. The trailer never claims otherwise, and a viewer who assumes Chidi got "their" CV has understood the lesson correctly, so nothing here is false. The only visible seam is "Warehouse Operative" on screen 20 s after "driver job" in a caption. The script's row 4 already notes it. Leave it; do not add a line to explain.

## Checks that passed

| Question | Result |
|---|---|
| Attacker then defender clear? | Yes. Red card and v2, blue card and v24, seat tabs. S3 holds: the learner builds and sends an application (att:636-642, att:820-840). |
| v3 "Their careers page names the job and the manager." | True: att:784, "Warehouse Operative (ref WHO-114), reporting to Warehouse Manager Colin Mather". |
| v5 "Email it to Fatima, the recruiter." | True: att:823-825, Fatima Begum, Recruitment Lead. |
| v24 "Now you're the recruiter." | Close enough: att:159, "You're covering Tarrowby's recruitment inbox while Fatima is in interviews." |
| v26, the lesson | True and in the episode's words: `ca02_cv_lures_defend/ink/fatima_begum.ink:25`, att:425, att:520. No absolute. The genuine Word CV at att:383 "can be read without pressing" anything, so the lesson survives the hard case. |
| Chidi's two barks | Verbatim: att:1144, att:1151. The question is real and v26 answers it (T7). |
| Chips | All three in the episode: att:391-399 (zip, password in the email), att:226-234 (sign-in link), att:356-383 (genuine Word CV). None repeats the lesson. |
| S2 imperative lines from the attacker's side | Three: v23, v22, v5. |
| S4 | One "The only..." line, late, about the course. |

## Recommended answers to the owner questions

1. **The definition.** Change it. "CV lures: a job application built to break into your firm." (M1). The current line can be heard as lying to get hired.
2. **Is the choice hard enough?** Keep the buttons over Jordan Kerr's email, and change v25 to "Locked for privacy, it says. Two clicks open it." so the narrator gives the reason to trust and leaves the viewer to spot the tell (M3). As written, the narrator answers the question before the buttons appear.
3. **Chidi as hook and ending.** Agreed. It is the best structural idea in the script and both lines are the episode's own. Dropping Zainab's hook and Fatima's "kiosk" line loses nothing.
4. **"needs one more click" or "hides code".** Neither alone. Use "Attach a CV. One more click runs its hidden code." with v23 as "Apply for that job." (M2). If it must be one of the two as written, take "needs one more click" only with the M2 payoff said somewhere else; otherwise the cached "hides code" tells a general viewer more.
5. **The lesson on a card.** Footage. "A real CV just opens." over a genuine CV opening (`t05_inbox_list_runB`), then the Jordan Kerr email for the second sentence (M4). Card only if the takes cannot give it.
6. **"The only..." over the close card.** Card, the same as ca01. S1 excepts the close card, and with the lesson moved onto footage it becomes the only card in the last 18 s.
7. **Chips.** Keep all three. "Real CVs that look risky" is the strongest: it tells a buyer the episode does not teach staff to report everything.

One question to add (M5): whether the single instruction sentence from the lure email may be in frame.
