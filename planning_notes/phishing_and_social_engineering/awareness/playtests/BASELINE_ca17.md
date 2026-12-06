# Baseline blind playtest: ca17_acceptable_use_defend (no attack twin)

Date 27 Nov 2026. Branch video/ca-trailers-15-01, worktree b-ca-trailers-next, keyless server :3456, display :147 headless. Blind run: no scenario JSON, ink, plans, walkthrough or lab sheet read; only the skill, the rubric and what the screen showed. No game file changed. Persona: Aisha, 24, new marketing assistant, three weeks in, phone-first, keen but in a hurry. The persona's reactions below are narrated from the text on screen; no real learner was involved. `scenarios/` holds only `ca17_acceptable_use_defend`, so there is one game and no second twin to play.

## Run summary

| Game | Scenario | Id | Wall clock | Finished? |
|---|---|---|---|---|
| 1 | ca17_acceptable_use_defend | 13858 | 5 min 0 s tool time (14:45:46 to 14:50:46); server "played for" 283 s | Yes. Sort done, inbox done (73%), "Episode finished" panel. |

Session log: `tools/playtest/ca17-baseline-session.jsonl` (247 commands). Not committed (outside the paths I was asked to commit).

verify-run, game 13858: progress recorded, 1 task completed (`sort_can_i`, 14:50:24), score 100, NPCs met nilesh_solanki, kit_fatima_begum, kit_chidi_okeke, 4 globals including `episode_..._defend_complete` and `kit_defend_done`, 0 rooms beyond the first, 0 flags. Verdict line: "progress recorded".

Real human time would be longer than 5 minutes: the rules block, the inbox intro and the debrief are several hundred words each. My estimate for Aisha reading properly is 8 to 12 minutes. I did not measure it.

Not tested: a phone-width viewport (1400x1000 used), a reload mid-sort ("cards start again from the top" is stated on screen, not tried), the screen after closing the finished panel (credits or none), and a second pass with different answers.

## Moment by moment (Aisha)

1. Opens in a grey training room at "Tarrowby Logistics": four colleagues, a coffee machine, a kiosk. Objectives panel: "Sort the everyday moments". No briefing popup. Aisha: "OK, a small room, a coffee machine, a screen. 'Sort the everyday moments'? Sort what?" (screenshot 01)
2. Chidi: "Now then. Drinks machine's over there if you fancy one." Fatima: "Morning. Grab a cold drink from the machine if you're parched." Aisha: "Friendly. Not useful. Next." Both have one reply, "See you later."
3. Nilesh (service desk): "Every rule here has a 'because'. Sort the cards into Allowed, Not allowed and Ask first, then a short inbox. If you're not sure, ask." Aisha: "Right, that's the job, and the kiosk must be where."
4. Kiosk, Brief (screenshot 02): "authorised exercise at Tarrowby Logistics, a fictional firm... When you're not sure, ask first." Aisha: "Fictional, fine. Quick, Start." One short paragraph, three steps in a tab bar (Brief, Defend, Debrief).
5. "The 'can I?' sort": "Not sure? Ask first, and there's no clock on you." Open the cards. Then a rules page (screenshot 03): five one-line rules ("Never share a password or read out a code", "A suspected mistake is reported straight away"). Aisha: "That's the answers, basically. Good, I won't get caught out for something nobody told me." About 90 words, readable on one screen.
6. Cards 1 to 9, one at a time with the reason shown straight after. Aisha's answers, with her thinking:
   - Forward a client file to personal email: Not allowed. "Obviously." Right.
   - AI assistant to summarise a public report: Allowed. Right.
   - Paste a customer's complaint into a free chatbot: Ask first ("I'm not sure"). "Playing safe is never wrong. The clear-cut answer is Not allowed." Aisha: "Oh. So that was a fine answer and also not the best one. OK."
   - Out-of-office for a fortnight: Allowed. Right, plus "say less: your return date and who to contact, not where you are." Aisha: "Huh, I always say where I'm going."
   - Log in as a colleague who's off sick, with their permission: Allowed (she thinks permission makes it fine). "Not this one. It goes in Not allowed. It hides who did what." (screenshot 04) Aisha: "Fair, I'd have done that."
   - Read out the code to "IT" on a call: Ask first. "IT never asks for codes; hang up and ring the service desk."
   - Turn off the antivirus: Ask first. Safe choice again.
   - Own laptop while hers is repaired: Ask first. Right.
   - File sent to the wrong customer, can she wait: Not allowed. Right, "reporting is a duty and the sooner the better."
7. "Where the cards went" (screenshot 06): "You put 5 of 9 in the right bin", with the three Ask-first picks tagged "Safe choice, never marked wrong" and the logged-in-as-colleague card tagged "Best answer: Not allowed". Aisha: "5 of 9, but three of those wrong ones weren't wrong? I'm confused about my score. Never mind." Also: "If Ask first is never wrong, why not press it every time?" (She did, three times, and nothing happened.)
8. Defend tab, "Open the inbox". Inbox intro (screenshot 07) is a wall: "choose Trust, Report, Delete or Verify... then tick what you noticed... Right call is most of the score; naming the reasons is the rest... Trust locks your answer straight away." Aisha skims, taps Start.
9. Six messages, unread list. Message 1, Harlow Freight (client): "install Roomcall first" (screenshot 08). Aisha: "A client asking, fine." Trust. "You chose Trust. Not this time. Installing it wasn't your call to make." Score 0 of 100 (screenshot 09). Aisha: "Ouch, zero. But it says 'not this time', not 'you idiot'. OK."
10. Message 2, Shauna: look up a contact's mobile, "a personal thing". Aisha: "I'd ring her first." Verify, then a tick list of 11 reasons (screenshot 10). She ticks "Asked to look something up with no work reason". Feedback: "Checking first is a sound habit. A personal lookup isn't allowed... knowingly looking at personal data your job doesn't need can be an offence (Data Protection Act 2018, s.170)." 100 of 100. Aisha: "Offence! Didn't know that."
11. Message 3, Colin: "log in as me... You've got my password from last time." Aisha: "That's the same as the sick-colleague card. Report." Ticks "Asked to use or share someone's login". Gets a reply in-world: "IT Security: Thanks, the service desk can give you proper shared access to his inbox." 100 of 100. The only message with a reply from a character.
12. Messages 4 and 5, intranet "What we monitor and why" and HR "reasonable personal use": Trust, both right, "It reads like a warning, but it's the firm telling you plainly what it checks and why." Aisha: "Good, not everything's a trap."
13. Message 6, Formatmoor, "Convert any file, free, no install". Aisha: "Everyone uses these. It looks like junk, bin it." Delete, ticks "Unapproved tool or app". "Safe, but not raised. Deleting protects you; telling the service desk helps everyone else." 70 of 100. Aisha: "I got most of it. I didn't know I should tell IT."
14. Result: "Getting there: a few reasons slipped past, 73%" (screenshot 11). "Rule-breaking requests spotted: 3 of 4 (1 reported, 1 checked by another route, 1 deleted)". The reason most often missed: "Spotting an unapproved tool or app (caught 1 of 2). Look for it in the next messages you get at work." Then "Cards to look at again", a "Three answers, five responsibilities" block and "What's monitored, and the limits". Aisha: "Long. I read the top and the first bit of the list."
15. Finish, "Episode finished. When you're not sure what the rules allow, ask first: the service desk would rather hear from you." (screenshot 12). Aisha, asked "what would you do differently on Monday?" (simulated answer from what she read): "If someone, even a client, asks me to install something, I ask the service desk, and I'd ring Shauna-type people on the number I have." No NPC reacts after the kiosk; the room is as she left it.

## Bugs and stuck points

No Blocker or Major. Longest stall: none (no moment over a few seconds without a visible next step).

| # | Severity | What | Steps |
|---|---|---|---|
| 1 | Minor | Scoring message conflicts with itself: "5 of 9 in the right bin" while three Ask-first picks on clear-cut Not allowed cards are "Safe choice, never marked wrong". Ask first is also never penalised, so pressing 3 on every card is a free route (a learner who "just clicked through" is not stopped). | Cards 3, 6, 7 and the "Where the cards went" screen |
| 2 | Minor | The tick list shows the same 11 cues on every message, including phishing cues that do not apply to acceptable use ("The sender's address doesn't match", "The link goes somewhere else", "The attachment doesn't fit", "It doesn't use my name"). A hurried learner can tick the wrong thing or none. Confirming with nothing ticked is allowed after a warning. | Inbox messages 2, 3, 6 |
| 3 | Minor | Harsh numeric tone against the soft words: "Score for this message: 0 of 100" after a "Not this time." Trust choice. | Inbox message 1 |
| 4 | Minor | Debrief feedback repeats itself with nested parentheses: "What gave them away: a free app or online service ... (Installing an app a client sent is not your call; ...)". Two sentences saying the same thing, one in brackets. | Result screen, first two cards |
| 5 | Minor | Chidi and Fatima give near-identical drinks-machine lines and one reply each; they add nothing a learner can use. Only Nilesh carries the instruction. | Opening room |
| 6 | Observation | Not observed: whether closing the finished panel shows credits or any mission-complete screen. The run ended at the "Episode finished" panel, and the objectives panel was not re-checked after. | End |
| 7 | Observation | The harness could not tick a cue by its label text (label click matched no control); ticking worked by control index. A harness limit, not a game bug. | Inbox message 2 |

## CA rubric (13 items, 0 to 3)

Scored on the single defend-only episode as played by Aisha (game 13858). No attack twin exists, so O1 and O2 are scored from what this episode shows (cards and messages as lures), not as recall. A1 is provisional: I checked the claims below against general knowledge, not against a reviewer's reference list. F5 is an estimate (no replay, timing scripted). Items marked "simulated" rest on the persona's narrated answer, not a real learner.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | First action about 10 s in (talk to Chidi); goal "Sort the everyday moments" and Nilesh's "Sort the cards into Allowed, Not allowed and Ask first" are clear. No oddity or question that pulls her in: the opening is a quiet room with a coffee machine. |
| F2 Challenge pitched to a first-timer | 2 | Always knew the next goal; no stall; the rule page makes the sort answerable, and the Trust-the-real-ones messages (intranet, HR) are a good non-obvious beat. Lowered by "Ask first is never wrong": three cards were answerable without thinking. |
| F3 Agency and meaningful choice | 2 | Choices change feedback text per message, and only the Report choice on Colin's message gets an in-world reply ("IT Security: Thanks..."). Trust vs Report vs Delete gave three different scores (0, 100, 70). Nothing changes in the room or the NPCs. |
| F4 Living world and characters | 1 | Aisha can name Nilesh, Shauna and Colin (the inbox names are memorable: "log in as me"), but Chidi and Fatima say one drinks-machine line each and nobody reacts to her result. |
| F5 Pace and length | 2 | Estimated 8 to 12 minutes read properly, short of the 15 to 20 target; nothing padded, but the rules block, inbox intro and debrief are walls of text. Not scored from a replay. |
| F6 Wants to play again or tell someone | 1 | Simulated: "Done already? OK." Nothing invites a replay. The "Cards to look at again" list lets her re-read but not retry, and the three Ask-first cards give no reason to try again. |
| O1 Attacker's goal and method shown | 1 | No attacker appears. The "IT" code call (card 6), the Roomcall install and Colin's "log in as me" are lures, but only described in a one-line card or an email. "What this one was after: The firm's file goes to an unchecked third party" is the nearest. |
| O2 Attacker reasoning visible | 2 | Per-message "What could have happened" and "What this one was after" lines explain the weakness without calling anyone a fool ("It hides who did what"). Limited to one line each. |
| O3 Turning the view into defence | 2 | Concrete cue plus action appears per item: "hang up and ring the service desk", "ask the service desk to fix the slowness", "suggest our own meeting tool". Simulated Monday answer: "If someone, even a client, asks me to install something, I ask the service desk." The debrief's general line is "ask first". |
| O4 Tone | 3 | "An honest mistake reported quickly is fixed, not punished", "Not this time", "Safe choice, never marked wrong", "the service desk would rather hear from you". No threat language seen. The one harsh note is the numeric "0 of 100" (bug 3). |
| A1 Technically and procedurally correct (provisional) | 3 | Claims checked by reading only: Data Protection Act 2018 s.170 (unlawful obtaining of personal data) is cited correctly in summary; "ring a number you already hold" is standard; "IT never asks for codes" is an absolute that matches typical policy. No reviewer check done. |
| A2 Safe takeaway | 2 | Detail stays at pattern level and the advice is proportionate. Docked one for "Ask first is never marked wrong", which risks teaching "ask about everything" or an always-3 habit, an over-reporting habit the rubric names. |
| P1 Practice or see it play out | 2 | The sort gives practice with feedback; the inbox is a fresh situation answered unprompted with Report getting an in-world reply. No later consequence in the room for the Trust mistake (Roomcall), only text. |
| Total | 25 / 39 | One under the 26 release bar (A1 provisional). F4 (1), F6 (1) and O1 (1) are the lows; none is at 0. |

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | partly | The anchor asks for a remark of interest in two minutes; a scripted drive supplies timing but only a simulated remark. It flagged the quiet opening. |
| F2 Challenge | yes | "Trivial stretches" prompted the check that Ask first is never wrong and the sort can be passed by one button (bug 1). |
| F3 Agency | yes | "Do choices change what happens" separated text-only feedback (all three) from the one in-world reply (Colin's Report). |
| F4 Living world | yes | "Can the player name a character" exposed that the two ambient NPCs add nothing (bug 5). |
| F5 Pace | partly | Estimate only, no replay; the rubric itself says to score it only with a replay, and I had none. |
| F6 Replay | partly | The persona's closing remark is simulated, so the evidence is weak; the item still highlighted the missing retry. |
| O1 Attacker shown | yes | Found that this episode has no attacker on screen at all, though the topic (acceptable use) invites less of one. Worth a design call on whether O1 should apply to acceptable-use episodes. |
| O2 Reasoning visible | yes | The per-message "what this one was after" line was easy to quote and check. |
| O3 Transfer | yes | The "Monday" question forced a cue plus action answer and showed the cue is there per item but the final debrief falls back to "ask first". |
| O4 Tone | yes | Surfaced the contrast between soft words and "0 of 100" (bug 3). |
| A1 Accuracy (provisional) | partly | Quick to check the one statute reference; a practitioner pass is still needed. |
| A2 Safe takeaway | yes | Caught the "Ask first never marked wrong" habit risk, which a plain accuracy review would pass. |
| P1 Practice | partly | Distinguished sorting-with-feedback from applying the habit in the inbox, but there is no twin, so "both good and bad path shown" cannot be judged. |

## Three biggest weaknesses for a general staff learner

1. Ask first is a free pass. Three of nine cards (and any card) can be answered "Ask first" without thought, and the game says "Safe choice, never marked wrong", then also reports "5 of 9". It is kind, but it makes the sort the weakest part of the episode: the learner is not made to commit, and the score screen reads as muddled. A deliberate cost (a short question or a limited number of Ask first picks) would restore thinking.
2. The world and the people are thin. There is no attacker, and nobody in the room reacts. The best moment (Colin's "log in as me", answered by "IT Security") is a one-off text reply. Shauna, Colin and Harlow never reappear. Chidi and Fatima offer a drinks machine. A learner remembers a screen, not a colleague.
3. Text walls at low-attention points, and cues that do not fit. The rules page, the inbox intro (about 150 words), the 11-item tick list (which includes sender-address and link cues from phishing, not acceptable use) and the long debrief with "five responsibilities" are all read-or-skim for a hurried phone-first reader. The numeric "0 of 100" also cuts against the otherwise warm tone.

## Screenshots (planning_notes/.../BASELINE_ca17_screenshots/)

01_start, 02_kiosk_brief, 03_rules, 04_wrong_card, 05_sort_result, 06_where_cards_went, 07_inbox_intro, 08_inbox_message, 09_inbox_trust_feedback, 10_inbox_noticed, 11_inbox_result, 12_episode_finished.
