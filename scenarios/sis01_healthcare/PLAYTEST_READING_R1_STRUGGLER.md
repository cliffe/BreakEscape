# sis01 reading R1 playtest: STRUGGLER (struggling student persona)
Port 3138. Started Sun Nov 29 03:37:33 AM UTC 2026.

Game id 14570, port 3138, session log tools/playtest/sis01-struggler-session.jsonl. Headless, throttle 20 fps.
Persona reading: "keep the pump's entry" = I typed 2 (from the chart I had grabbed), got the DOSE BELOW LIBRARY MINIMUM conflict modal and pressed KEEP MY ENTRY without going to pharmacy/anyone. I did NOT try the typing-20 route (trusting the device's range).

## Timeline (what I thought the goal was)
- t0 Opening cutscene: I advanced with Space without printing lines (harness; my miss, so I cannot quote opening lines). Mission Brief is 3 sentences, fine. Goal in my head: "help the hospital, ransomware, patients".
- Objectives panel at start (read from DOM): "Talk to Charge Nurse Sarah", "Look at Bed 4's monitor, then tell Sarah when the monitors will be back", "Collect the paper drug charts (Sarah's desk drawer)", "Set Bed 2's morphine from her paper chart (Sarah has no one free)". Every task said what and where. Clear.
- Took MAR charts (3 short notes, clear decimal warning). Aim 1 header ticked as I got them; "Investigate the Attack: Get a briefing from Ravi Anand (IT Security office, your pass opens it)" appeared: told me where and why.
- Bed 4 monitor: 8-line display, instantly readable. Sarah then (after talking) asked minutes or hours; I chose "Could be soon". Sarah: "Then Amy stays on the round and I'll watch him from here. Come straight back if that changes." Hub then offered "About Mr Ahmed. Plan for hours, not minutes." (a clear way back, but it is a nudge toward the answer).
- Pump: typed 2, modal with LIBRARY MIN 20 vs paper 2.0, "The pump and the paper prescription disagree." I pressed KEEP MY ENTRY. Narration: "A rate has been entered and the morphine is running." Sarah then barked "Bed 2's pump argued with the chart? Come and tell me what it said." (a hook; I ignored it.)
- IT office: Ravi's 3-line answers were short and plain. SIEM: I escalated by index, the list re-ordered as new alerts streamed in, and I escalated 8 decoys before the 4 CRIT ones (harness slip, but a rushed player could do the same). The console closed itself and Ravi said only "SIEM and VPN, both done. That's enough for me." No consequence for 8 wrong escalations (finding m1). VPN log: flagged first row by mistake, got "NOT THIS ONE ... Check the IP lookup and account history, then try another row." (fair, good line). Flagged m.blake (RO, no MFA). No in-minigame instruction on how to select a row (the objective title is the only prompt).
- Ravi's only route to "brief" is "I need your sign-off" (he gives his form at once). I skipped David. Network map: opened one rule (short, clear), pressed SEVER. Modal showed "IT Security authorised / Clinical Engineering not received" and "Proceeding without full authorisation violates CLAIM-HC-007." (jargon, no explanation of what CLAIM-HC-007 is, m2). Confirmed. David's task showed "skipped", aim 3 completed, aim 4 appeared with new optional tasks (Advise Helen, Tell Hartley) and the ICO task sits in aim 3 as intended.
- Objectives panel at every step told me where and why. Zero "didn't know what to do" moments so far.

## HANDOVER (stopped at ~150k tokens / context guard; NOT finished)
- Game id 14570, port 3138, session tag 14570 (session still open, headless), session log tools/playtest/sis01-struggler-session.jsonl.
- Room: it_security_office. Stages done: aims 1-3 (ward, investigate, isolation via SEVER with only Ravi's sign-off, David skipped). Current objective "Restore Safe Clinical Operations" (backup console, drug library check, Helen). Patient Deterioration HUD timer was at 01:23 and glowing; Bed 2 pump keep-entry path (dose 2, correct). Bed 4 answered "soon", never escalated. No reload yet.
- Still to do for the persona: talk to Helen but let the ICO deadline pass (console timer move, mark "exercised, not earned"), backup restore, drug library check, one page reload (use ?skip_resume=1), Priya's debrief (7 quiz questions), then judge whether the debrief explains each weak choice (soon estimate, pump keep-entry, SEVER without David, sloppy SIEM, no ICO). Read the Bed 4 outcome, and best/worst lines.
- Helpers (scratch, untracked): tmp/struggler/step.sh (print dialogue+continue), tmp/struggler/tasks.sh, tmp/struggler/disp.sh. Pump keys are canvas coords: 2=(537,207), CONFIRM=(539,433), KEEP MY ENTRY modal button=(392,343).
- Did not run verify-run.rb yet and did not run session-stop.sh (the game is still live for a resume).

## Findings so far
| Sev | Finding | Evidence |
|---|---|---|
| minor m1 | SIEM triage accepts 8 decoy escalations plus the 4 real ones with no consequence: Ravi says "That's enough for me" and the score line I saw stayed 0% | SIEM state and Ravi line above |
| minor m2 | SEVER modal cites "CLAIM-HC-007" with no gloss; only the status ticks explain the warning | modal text |
| minor m3 | SIEM list re-sorts as alerts stream, so index clicks drift (a speed player misclicks) | clickControl indices 36,28,14,6 hit decoys |
| minor m4 | Opening briefing and Sarah's Bed 4 / pump barks were not visible as toasts or text through the harness, so I could not verify them (harness, not game) | n/a |

## Part 2 (STRUGGLER2, resumed game 14570, port 3138)
Session log: tools/playtest/sis01-struggler-session-part2.jsonl. The server and session had both closed after Part 1, so I restarted them (the restart itself was a page load and respawned me in Ward 7, as intended).

### Play log
- Helen (Major Incident Room): "What do you need from me?" then "Give me a minute first" when offered "Send it". Her reply: "The clock doesn't stop while you think." Later, leaving: "The ICO clock's on the tablet. Don't let it run out." I never went back. Fair, short, and it names the stake.
- Backup console: I clicked NAS (quickest, 5 h). It refused to select: "UNAVAILABLE - NAS SNAPSHOT ... Ask Ravi Anand ... to scan the NAS first." Took Vendor Cloud (18 h, clean) instead, with no scan. Task ticked. No wrong-choice penalty shown during play; the cost (18 h on paper) is stated on the console.
- Drug library (skimmed): ran the verification at once, saw MORPHINE FAIL. Pressed RESTORE straight away: the console refused until both "independent sources" were opened. The binder was in the room (the console says so). Skimmed binder and MAR chart, pressed CONFIRM on each, then RESTORE. Task ticked, "NCSC Debrief" objective appeared. A new optional task "Tell Sarah the drug library was tampered with" appeared as soon as the fail showed, and was removed once restored (I never told her).
- Reload at this point (after sync): "RESUME SESSION?" then title card, respawn in Ward 7. Objectives and globals kept (restore done, severed, Bed 2 override). The scenario timers restart on reload (scenario-timer.js stamps Date.now() at load), so the ICO and Bed 4 clocks are measured from the reload, not from game start (finding).
- Consequence in play: Bed 4's monitor now reads "Bed 4's alarm is faster now. The waveform is irregular." HR 42, SpO2 88, "URGENT REVIEW REQUIRED". Later the HUD changed to CRITICAL EVENT, then Bed 4 died (patient_bed4_deceased=true) while I stood in the Major Incident Room. No toast, no bark, no call reached me there.
- ICO deadline: I waited it out in the Major Incident Room (HUD went "63 h" style: 33 h, 20 h, 2 h left, then blank). When it fired there was no toast and no bark. Priya re-opened ("When you are.") without my asking. Because the timers restart on reload, the wait was about 45 minutes real time from my reload; a student who never reloads would hit it sooner.
- Debrief (7 quiz questions, Priya S.). I answered like the persona: (1) raise to pump minimum (wrong), (2) attacker beat the control (wrong), (3) IT security alone (wrong), (4) data lost vs time (accepted), (5) stolen VPN password only (partly right), (6) "gap nobody noticed" (wrong). Wrong answers each got a plain correction, no scolding.
- Credits (read from #bv-cr-label): "INCIDENT CONTAINED — WITH LOSSES", SCORE 78 / 100.

### Did the debrief explain each weak choice, fairly?
| Weak choice | Debrief | Verdict |
|---|---|---|
| Bed 4 "soon" | "Mr Ahmed died of an arrhythmia nobody at the desk could see. Sarah was told 'soon', so the ward planned around monitors that weren't coming back." then "The monitor went dark because of the attack. So when it would come back was an incident question, and the honest answer had to come from your team." Credits: "deterioration not escalated before cardiac arrest". | Good. It names my choice, the cause and who owned the answer, and does not blame me. |
| KEEP MY ENTRY, no pharmacy call | "When the pump said her dose was below its minimum, you kept Ms Okafor's prescribed rate and rang pharmacy. That was the right call, and it kept her alive." Credits repeat "checked with pharmacy by phone". | Fails. I never rang pharmacy. The game praises a lucky correct entry as a checked one, and a weak habit (overriding the device alarm without verifying) is rewarded. The only trace of the weakness is the later quiz. |
| SEVER without David | "You isolated without both sign-offs. It came out right, but the sign-off was the safety control. Each signature checks something the other can't, and you didn't have both." plus a quiz on who decides and "Isolating takes the EHR copy off every ward, so it's a clinical decision too." | Best explanation in the debrief. Reason given, outcome acknowledged, no lecture. |
| ICO deadline missed | "The ICO report missed the seventy-two hours. Helen has to explain the delay in writing, and 'we were waiting until it was contained' won't help her." | Fair and specific, a little blunt. It does not say what a timely notification would have looked like (Helen offered "Send it" and I said "a minute"). |
| Cloud backup, no NAS scan | "The copy's clean, and the wards paid for it with eighteen hours on paper. You knew that when you chose it." | Fair. |
| SIEM decoy escalations (Part 1 m1) | Credits: "Critical alerts escalated". No mention of the 8 decoys. | Not surfaced. |

### Did consequences show during play?
- Bed 4: yes, but only if you go and look. The monitor text changed ("alarm is faster now", HR 42, then HUD "CRITICAL EVENT") and Bed 4 died while I was in another room with no notice at all. A rushed player who never returns to Ward 7 meets his death for the first time in the debrief. The HUD countdown ("PATIENT DETERIORATION") is the only warning, and it names no patient.
- Pump keep-entry: Ms Okafor stayed stable. No visible consequence of the unchecked override, other than the drug-library fail on the console later.
- SEVER without David: status ticks only; no in-play consequence until the debrief.
- ICO: no in-play consequence when it lapsed.
- So in-play feedback is thin. The debrief carries almost all of it.

### Was playing badly fun?
Yes for the first half (ward tasks, SIEM, VPN are quick and the hub dialogue is short). The consoles that refuse a quick choice (NAS "scan first", drug-library "confirm two sources") are good: they stopped me without scolding. The middle slumps: I waited about 45 minutes real time for deadlines, with nothing to do (a rushed student would not wait; they would just proceed to Priya, which works). The debrief is long (about 35 lines plus 7 quizzes) but the lines are short and mostly specific.

### What I learned (persona, own words)
A pump alarm can be wrong because someone changed the pump's own list, so the paper chart and the manufacturer sheet are the check. Isolating a hospital network takes IT and the clinical engineer together, because pulling the EHR hurts patients in ways IT cannot see. The 72-hour ICO clock runs from when the Trust knew, not from when it felt contained. A clean-but-slow backup is a trade against time on paper. And everything that went wrong had been written down and accepted earlier.

### Best five lines
1. Priya: "You isolated without both sign-offs. It came out right, but the sign-off was the safety control. Each signature checks something the other can't, and you didn't have both."
2. Priya: "The monitor went dark because of the attack. So when it would come back was an incident question, and the honest answer had to come from your team."
3. Priya: "A random fault doesn't pick the one drug that kills, or the hour the pharmacy's gone home. This one did."
4. Helen: "The clock doesn't stop while you think."
5. NAS console: "Ask Ravi Anand in the IT Security office to scan the NAS first." (a refusal that says who and why).

### Worst five lines
1. Priya (and credits): "you kept Ms Okafor's prescribed rate and rang pharmacy. That was the right call" (untrue for this run).
2. Credits "Ms Okafor ... checked with pharmacy by phone" (same).
3. Credits "SCORE 78 / 100" with a death, a bypassed sign-off and a missed ICO deadline: the score feels unearned and teaches little.
4. SEVER modal "CLAIM-HC-007 violated" and the credits repeat it with no gloss for a first-time reader (m2 repeats).
5. Priya on a wrong quiz answer: "That's the trap." and "They'd noticed. Each one was written down, and someone accepted it." Fair, but terse; the second line asserts a fact the student could not have known from play.

### Findings (Part 2)
| Sev | Finding | Evidence |
|---|---|---|
| major M1 | Debrief and credits claim the player "rang pharmacy" when they only pressed KEEP MY ENTRY at the pump (pump_console_advice empty). Praise is unearned and the weak habit is not named. | Debrief line and credits row above |
| minor m5 | Bed 4's death, and the ICO deadline passing, produce no toast/bark/phone call; the player learns only in the debrief | toasts empty at both events |
| minor m6 | Scenario timers (Bed 4 deterioration, ICO) restart from each page load (Date.now at widget creation), so a reload resets the countdown | scenario-timer.js:49; HUD went 04:33 to 03:47 across my reload |
| minor m7 | Score 78/100 with Bed 4 dead, bypassed sign-off and ICO missed | credits |
| minor m8 | "Attend the debrief with Priya S. (NCSC)" has no location in its title, unlike every other task (the aim description says Major Incident Room) | objectives panel |
| minor m9 | Debrief praises SIEM as "Critical alerts escalated" though 8 decoys were escalated first (m1) | credits |
| info | One objectives snapshot showed a blank title ("○ *") for "Verify drug library integrity" right after the library fail; it recovered. Could not reproduce. | single DOM read |

### Scores (1 to 5)
- Fun 4: short tasks, refusing consoles are satisfying; dead time at the deadlines.
- Pacing 3: fast first half, then waiting and a long debrief.
- Clarity of goals 5: every task says where and why (except Priya's, m8).
- Openness of decisions 4: I really could do the wrong thing and the game let me; cloud/NAS, KEEP, SEVER all open.
- Teaching 3.5: the debrief gives a reason per verdict and is fair, but the KEEP choice teaches the wrong lesson, and feedback in play is thin.

### Reading against doing
Roughly 65 percent doing, 35 percent reading. The ward and consoles are almost all doing; the Major Incident Room documents were skippable and I skipped them; the debrief is about 90 seconds of reading plus 7 questions. Much shorter than the complaint implied. Priya's section is the only stretch that is mostly reading.

Part 2 cleanup: session stopped, server on :3138 stopped. verify-run.rb not run.
