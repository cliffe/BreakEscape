# sis01 reading R1 playtest: DIALOGUE (partial, handed over at ~150k tokens)

Port 3139, game 14568, session log tools/playtest/sis01-dialogue-session.jsonl. Session and server stopped at handover. Game state: IT Security office, SIEM done (all 4 CRIT escalated), VPN terminal open but not yet flagged, Ravi NAS scan requested. Not played: VPN flag, Ravi sign-off, David, Helen, Hartley, network map SEVER, backup, drug library, aim 4 optional tasks, Priya debrief and quiz. A fresh agent should start a NEW game, not reuse 14568.

## Stages done: Ward 7 and IT office up to SIEM. Verifier not yet run (no verify-run output; report is partial).

## Task titles seen (all tell where to go except as noted)
- "Tell Dr Hartley when patients should hear" and "Advise Helen Carver on asking the NCSC for help" (no location, minor).
- bed4_estimate "Look at Bed 4's monitor, then tell Sarah when the monitors will be back" ticked correctly; pump_dose_check toast only appears after the pump minigame closes (held by engine, expected).
- Aim 4 tasks are visible in the task data from game start (status "active" inside a "locked" aim); I could not confirm from the UI that aim 4 stays hidden.

## Findings so far (minor unless noted)
1. Sarah hub opener "Quickly, then." / "Go on." / "What've you got?" are stock filler; "Quickly." also appears in Amy ("I'm with Mr Ahmed. Quickly."). Sarah, Amy share the same clipped urgency.
2. Sarah on pump: "If that pump argues with the chart, don't argue back. Stop and ring pharmacy." The pump's actual path is a KEEP MY ENTRY button that auto-reports "PHARMACY AGREED". The advice and the interface don't line up; a student may look for a phone. (moderate)
3. Sarah: "read me every digit before it runs" is never followed up; no one asks for the read-back.
4. Sarah: "It's spreading, or it was always bigger than this room." reads writerly.
5. Nursing Handover Notes end with "Handover notes at the nursing station, written quickly." meta line, redundant.
6. Ravi "What's stopping you isolating?" answer drifts into SIEM advice ("Most of it's migration noise") with no lead-in; "What's wrong with the VPN login?" answer ("Find out who, from where, and why nothing stopped them") restates the task rather than saying what is wrong.
7. Ravi says "mind" twice ("Costs them, mind." "only finds what we know about, mind."), fine as a voice tic.
8. Incident Timeline (draft) and VPN printout both state Romania/no MFA; the circled printout hands over the answer before the terminal puzzle (fact has two owners). Printout says "Printed: Tue 2025-11-04 03:45" while mission is set Tuesday 07:30; "[...48 entries...]" vs terminal 50 entries.
9. Bed patients (Ahmed, Okafor) open a narrator-only chat with one choice "Step back." Mrs Kowalski and Amy hubs are short and fine. Kowalski hub prompt "Have you got a minute?" is odd as a re-open line.
10. Harness note: Escape with nothing open opens the pause menu and blocks everything; not a game bug.

## Best lines so far
- Ravi: "Most of it's migration noise. Look for anything that only makes sense if someone's moving through on purpose."
- Ravi cold coffee / overnight bag: "Three mugs of cold coffee. Nobody in IT has been home." / "He came ready to stay."
- MAR chart: "Paper drug charts from the desk drawer. Handwritten. The decimal points are small."

## Reading load estimate so far
Ward 7 plus IT office up to the SIEM: roughly 70% reading (opening cutscene about 12 lines, brief, Sarah hub, 6 documents), 30% doing. Documents are short; the main weight is conversations. Not enough data for a final figure.

## Scores
Not scored (partial run).

---

# Part 2 (DIALOGUE2, port 3139, game 14576)

Head start (exercised, not earned): `--set bed4_escalated, siem_escalated, ravi_siem_briefed, ravi_vpn_briefed, pump_dose_correct` and `--complete-task talk_to_sarah, bed4_estimate, collect_mar_charts, pump_dose_check, meet_ravi, access_siem`, `--unlock it_security_office`. Start room left at ward_7 (a first try with `--start-room it_security_office` warned that every ward and incident-room NPC's mappings would not register, so I abandoned that game 14575 unused). Log: tools/playtest/sis01-dialogue2-session.jsonl.
Note: complete-task skips ink tags, so vpn_anomaly / brief_ravi unlock state is checked below.

## Part 2 status: handed over at ~150k tokens. Game 14576, port 3139, session stopped, server stopped.
State at stop: network SEVERED (both sign-offs in hand), NCSC advised, ransom answered "keep paying open" (option 2), Hartley patient disclosure answered "when forensics confirms" (option 2), ICO argued then "leave the ICO for now" (helen_ico_advisory still OPEN), Hartley supports isolation with printouts. Tasks open: helen_ico_advisory, initiate_backup, verify_drug_library; warn_sarah locked. NOT played: backup restore, drug library, warn_sarah, Priya debrief and quiz, credits, ICO send, scores, verify-run. A fresh agent starts a NEW game (head start as above) and covers only those.

### Findings (Part 2)
1. MODERATE, aim 4 revealed before isolation. Asking Helen "Should we bring in the NCSC?" and "Ask them now" completes notify_ncsc (unguarded) and fires "New Objective: Restore Safe Clinical Operations" while the isolation aim is still open. Open tasks then list initiate_backup, verify_drug_library, advise_helen_ransom and tell_hartley_disclosure. The brief says aim 4 should stay hidden until the sever. The two new optional tasks themselves are guarded: answering the ransom and the patient question before the sever left them active, and they ticked when the network was severed (ransom, Hartley both gone from open list after SEVER). Fix idea: guard ncsc_notified on network_isolated too.
2. Where-to-go: all aim 3 and 4 task titles name a place except "Decide with Helen..." (has room), "Tell Dr Hartley when patients should hear" (no room), "Advise Helen on the ransom" (has room). Fine apart from Hartley's.
3. VPN terminal: no on-screen instruction; non-matching rows are dimmed, not hidden ("RESULTS: 1 match, 49 dimmed"). Filters MFA=NO then COUNTRY=RO narrows to m.blake (MFA=NO alone leaves a decoy, w.price UK). Then select row, LOOK UP IP (Tor exit node, Bucharest), INVESTIGATE ACCOUNT (impossible travel 30 min, 2100 km), FLAG. The action has four names: "[FLAG ACCOUNT]" button, "CONFIRM — FLAG VPN ANOMALY" title, "[CONFIRM: FLAG ACTIVE SESSION]", "SESSION FLAGGED". Minor. The terminal closes itself after confirm with no banner; the only feedback is the "Task Complete" and "New Task: Brief Ravi" toasts. Good enough, but a student may wonder if it saved.
4. VPN printout (re-read): users j.hargreaves, m.chen, d.walsh on it do not exist in the terminal log; date 2025-11-04 03:45 vs log 2025-11-03; "48 entries" vs 50. Hands over Romania/no MFA and "Check the contractor account's history on the terminal" (fact owned twice, as in part 1).
5. Ravi, after both SIEM and VPN: three lines and the signed form, no check of the student's findings ("SIEM and VPN, both done. That's enough for me."). The brief_ravi and ravi_signoff steps happen in one conversation, so "Brief Ravi on your findings" is not a briefing the player writes. Minor design note. Ravi MFA answer is good: "Because we accepted it... my name as owner." / "Review every six months. Nobody did. Including me."
6. David HC-001: three answers, wrong ones not tried (option 3 chosen, explained after: "The claim was conditional, and the conditions haven't been true for eighteen months."). The verdict tells you why. Hub lines after "Understood." and "I'll check the library" are "Yes?" / "What is it?", which do not follow what the player just said. "Just don't call it the safety case working." is clunky.
7. David sign-off question: choice 3 ("Very little") gets "Ward 7's monitors are. The other wards' EHR isn't, and nor is the pump console." and a nudge "Look, then come back." Choice 1 ("pumps will stop") gets "No, they keep running on what they've already got... Look at the map again." Both say why. If you have not opened the map he refuses: "Have you looked at what the map says the cut costs?" Good gate. Correct answer 2 gets "Took a second look, but you got there" even on a first try. The map text contains the answer ("EHR offline... rates set at the bedside from paper charts"), so it is earned from reading. The map says "SEVER unlocks once you have opened one" in one place and "Click each orange dashed line" in another; the map footer says both signed forms "should be in hand".
8. Helen: "Where are we with the ICO?" is answered with her position ("Not until the network's isolated") not a status, so the question asked is not answered. Pushing back with "the law allows a provisional report" gets "Show me where it says so, or ask Fiona Hartley", a good pointer, and Hartley then supports the Art. 33 argument ("Tell Helen I said so"). Helen's first-visit line "Ravi's office first, then David here." is stale once you have both. RPO/RTO introduced without expansion ("How much we lose is the RPO.").
9. Helen ransom: all three options are answered with Helen deciding ("The Board won't pay, and I won't ask them to") even after "Keep paying open as a fallback". The question set up "they'll ask what the response team thinks", so the player's advice does not move anything. Openness: low. The "why" is given though ("funds the next attack, and all it buys is a criminal's promise").
10. Helen NCSC: "NHS England's cyber team will pass our report on to the NCSC. Asking them directly gets us someone today." Clear, short. Good.
11. Hartley: Art. 33 and 34 content is plain and correct ("Not of knowing everything."; "Health records usually meet that bar."). Patient disclosure option 2 gets "That's tidier for us. If the records turn up online first, they'll hear it from a journalist." (reason given). Hub stock lines repeat: "Go on, I'm listening." / "You've a question?" / "What can I help with?" Isolation-printout branch has a real cost ("best part of an hour", pharmacy holding discharges). "Then she's being careful in the wrong place." is a good line.
12. Network map "YES — SEVER LINK" confirm lists "Backup access blocked → recovery delayed", which the sidebar consequence list does not. Minor. Dual-authorisation panel is clear and reads in under 10 seconds.
13. Harness: `mg choose` with n failed; `mg chooseIndex` with args [n] works. `--set` names used: bed4_escalated, siem_escalated, ravi_siem_briefed, ravi_vpn_briefed, pump_dose_correct. `--complete-task` does not run ink tags, so vpn_anomaly stayed locked until Ravi's intro dialogue unlocked it ("New Task: Find the suspicious VPN login").

### Best lines (Part 2)
- Ravi: "Review every six months. Nobody did. Including me."
- Hartley: "Then she's being careful in the wrong place. The seventy-two hours run from awareness, contained or not."
- Hartley: "Article 33. We tell the ICO within seventy-two hours of becoming aware. Not of knowing everything."
- David: "No, they keep running on what they've already got. If someone's changed the library, so have they."
- Helen: "'Sure' won't move me. Show me where it says so, or ask Fiona Hartley."

### Weak lines (Part 2, by speaker)
- Helen: "Where are we with the ICO?" answer (does not answer).
- Helen: Board lines contradict "they'll ask what the response team thinks" then she decides.
- David: "Yes?" / "What is it?" hub after the player's last line.
- David: "Just don't call it the safety case working."
- Hartley: "Go on, I'm listening." / "You've a question?" (stock hub).
- Ravi: "Tell me." hub; "SIEM and VPN, both done. That's enough for me."

### Reading vs doing so far (Part 2)
About 60% reading, 40% doing (VPN filter, map clicks, walking). Not final: debrief, quiz and restore not played. Scores not given.

---

# Part 3 (DEBRIEF, port 3141)

(started; head start as Part 2 plus vpn_anomaly_identified/vpn_anomaly)

Game 14577, port 3141, session log tools/playtest/sis01-dialogue3-session.jsonl. Head start: --set bed4_escalated, siem_escalated, ravi_siem_briefed, ravi_vpn_briefed, vpn_anomaly_identified, pump_dose_correct; --complete-task talk_to_sarah, bed4_estimate, collect_mar_charts, pump_dose_check, meet_ravi, access_siem, vpn_anomaly; --unlock it_security_office. Played Ravi (took NAS scan "Scan it."), David sign-off, and SEVER by hand.

### Sever (Part 3)
- Ravi hub (after sign-off): "Yeah?" repeated on re-open; NAS answer "Sunday night's might be clean. I can scan it for everything we've pulled off the SIEM." then "It only finds what we know about, mind. And Monday's records are gone with it. The wards would key a day back in from paper." Clear, gives both cost and limit.
- David: with the map NOT opened, "I need your clinical sign-off" -> question -> answer 2 got an immediate "Here's my clinical sign-off" (no map gate fired, contradicts Part 2 note 7 if the gate was meant to bite; a correct first guess skips it). Minor.
- Map: dual-auth status shows both authorised without asking for any PIN, so "both forms in hand" is automatic; the sever confirm was one click. After SEVER no on-screen banner in the minigame; the minigame stayed open until I closed it.
- After SEVER: aim 4 "Restore Safe Clinical Operations" tasks all titled with a place. Locked optional: "Tell Sarah the drug library was tampered with".

### Backup, drug library, warn_sarah, ICO, debrief, credits (Part 3, game 14577)
Order played: sever, backup (cloud), drug library, then Helen (ICO + NCSC), Sarah (warn), Priya, credits. Not played: ransom advice, Hartley disclosure (both still open at the ending).

Backup console: tiles NAS / cloud / tape, each with a consequence block (restore time, restore point, integrity, data lost). Clear and short, and it gives the trade in plain words ("Monday's snapshots were taken while the attacker held domain admin, so they are not offered"). I chose cloud. There is no NPC advice at the moment of choice (the only advice is the on-screen text and Ravi's earlier NAS lines); after confirm the console closes with no result banner, only a held toast. Minor: no feedback that the restore began until Helen mentions "Cloud restore's running. Eighteen hours" later.

Drug library: integrity run shows MORPHINE hash mismatch, diff view lists 3 differences, VERIFICATION tab needs two references (MAR chart, manufacturer binder), each a [REFERENCE] button then a "CONFIRM — Value noted" overlay, then RESTORE. Clear. The pump binder line "The pump trusts its library: it judges every entry against these values." and the MAR note "Check the decimal point before pump entry" carry the lesson. MAR chart cannot be skipped: the console said "Return to Ward 7 nursing station" when I had head-started past collecting it. After restore: no banner, the minigame closes, tasks tick. After restore a closing line appeared that I only caught as "This was not an opportunistic side-effect of the ransomware."

Findings (Part 3)
1. MODERATE. Finishing backup and drug library before talking to Helen about the ICO flips "Decide with Helen when the ICO hears" to SKIPPED and completes aim 3 and aim 4, with no ICO sent (ico_notified false). The ICO send is still offered when you talk to Helen ("We're isolated. That's the containment I wanted... I can send it now."), and sending flips the task to Task Complete and fires "Objective Complete: Authorise Network Isolation" late. A student who does the tasks in the order the list shows them sees the ICO task vanish unfinished. Fix idea: don't skip it, or finish the aim only after the ICO answer.
2. Minor. Helen after the ICO send: "Sign the restore record for me. Source, time, who authorised it." There is no signing action; the player just answers "Done." A line asking for something the player cannot do.
3. Minor. Hartley/ransom optional tasks stay open at the ending with no warning that the debrief will close them. Priya does ask "Are you ready to go through it, or is there something to finish first?" which is the right convention, but it does not say what is still open.
4. Minor. Priya's review lines say "You cut it with no printouts and no pharmacy cover, and wrote the risk down, with an owner." I never chose to accept a risk; David's sign-off sets that. Similarly "Ms Okafor's infusion went up after the library was restored, at the prescribed rate" depended on my head-start (pump_dose_correct). Review lines state player actions the player may not recognise as their choices.
5. Minor. David signed off on my first guess without my opening the map; the map gate in Part 2 only bites on wrong guesses. The map's SEVER confirm showed both authorisations ticked with no PIN asked, so "both forms in hand" is automatic (the forms are decoration).
6. Minor. Sarah warn_sarah: the hub offers "Someone tampered with the pump drug library. I've restored it from a clean copy." as one click; the task ticks. Good. Her reply "Twenty? Her chart says two. So the pump would have called the right dose too low." is correct but takes a second read. She repeats pharmacy advice ("Nobody touches that pump until pharmacy's been") a third time in the mission.
7. Minor. The credits are a typed log of ~25 lines plus "SCORE 93 / 100", all accurate to my choices (HC-001 "You judged it to hold; it never did", isolation cost "no printouts or pharmacy cover; risk accepted with a named owner", cloud restore "about 18 hours on paper", ICO "Submitted after isolation, inside the 72-hour window; but Article 33 does not wait for containment"). The text scrolls fast and cannot be closed ("closable: false"); it is the one long read that cannot be skimmed or paused.

Priya's debrief (7 quiz questions; my picks, verdict, is the reason clear and does it read as person-written)
1. Pump below minimum. Picked WEAK ("Raise it to the pump's minimum"). "That's the trap. The library had been changed, and the prescription hadn't." Clear, one line, human.
2. Who checks HC-001. Picked STRONG ("Whoever changes the network, every time they change it"). "Yes. If a claim depends on how the network's built, whoever changes the network has to check it." Clear. Slightly textbook but plain. Opening line "You told David it held, but its conditions were already false on Monday morning" ties back to my own answer, which works well.
3. HC-003 control. Picked WEAK ("The attacker beat it"). "The control should have caught this one. Quarter to seven on a Monday evening, no change window, no pharmacist's sign-off, and the change sat unread in the audit log." Clear and concrete. The next line "A random fault doesn't pick the one drug that kills, or the hour the pharmacy's gone home. This one did." is the most writerly line in the debrief.
4. Who decides isolation. Picked MIDDLE ("IT security and the exec on call"). "Closer. But the exec can't see the clinical cost from there. David can." Clear, human. 
5. What the source choice traded. Picked STRONG ("Speed, against how sure we were it was clean"). "Yes. The NAS was quick, the cloud and tape were clean, and none of them was both." Clear. (Slightly off: the NAS scan came back clean of known indicators, so "clean" is a claim the game earlier hedged.)
6. How they got in. Picked "Both". "Both. Two ways in on the same Monday morning." Then the vendor VPN. Correct, but no reason is given because the pick is right; fine.
7. What the three gaps had in common. Picked WEAK ("Each was a gap nobody had noticed"). "They'd noticed. Each one was written down, and someone accepted it." Clear and the best verdict in the set. It is followed by four more lines (ALARP, residual risk, normalisation of deviance) before the closing choice.
Overall: verdicts are short and give the reason; wrong answers are told why. Between questions Priya sometimes delivers 5-6 summary lines about decisions you did not just make (after Q3 and Q6), which is where it reads longest. Closing: "Nobody died today. Some of that was your decisions and some of it was luck. The review will say which." Strong.

### Scores (1-5), for the whole mission (parts 1, 2, 3)
- Fun 3: the hospital stakes, VPN filter, drug library diff and the debrief tie-back are engaging, but conversations dominate and the middle (David, Helen, Hartley) is a lot of talking for little choice.
- Pacing 3: opening cutscene and Ward 7 are slow, the sever and backup/library stretch is quick and tactile, the debrief and credits are a long reading tail.
- Clarity of goals 4: every aim 3 and 4 task names a room and a purpose; the only miss is "Tell Dr Hartley when patients should hear" (no room) and the ICO task skipping oddly (finding 1).
- Openness of decisions 3: the backup choice, isolation cost and VPN steps are real choices with different outcomes in the debrief and credits; the ransom, ICO and disclosure questions end with the NPC deciding anyway.
- Teaching 4: facts have one owner now, wrong answers get a reason, and Priya ties back to what you told David and what you chose; the HC-001/003/007 ideas land. Loses a point for the review lines that name choices the player did not make.

### Reading vs doing, whole mission (parts 1 + 2 + 3 combined)
Part 1 (Ward 7, IT office to SIEM): about 70% reading. Part 2 (VPN, Ravi, David, sever, Helen, Hartley): about 60% reading. Part 3 (restore, library, Sarah, Helen, Priya, credits): about 75% reading (debrief is roughly 50 lines, credits 25). Weighting by length, about 65% reading, 35% doing (filters, map clicks, library verification, walking). The "doing" is concentrated in three short bursts: SIEM, VPN, drug library.

### Top 10 worst lines (all three parts)
1. Helen (Part 2): to "Where are we with the ICO?" answers "Not until the network's isolated" with her position, not a status.
2. Helen (Part 3): "Sign the restore record for me. Source, time, who authorised it." (no action exists)
3. Sarah (Part 1): hub openers "Quickly, then." / "Go on." / "What've you got?" (stock filler, shared with Amy's "Quickly.")
4. David (Parts 2-3): "Just don't call it the safety case working."
5. David (Parts 2-3): hub re-open "Yes?" / "What is it?" after a different player line.
6. Ravi (Parts 2-3): "SIEM and VPN, both done. That's enough for me." (no engagement with the findings)
7. Hartley (Part 2): "Go on, I'm listening." / "You've a question?" (stock hub)
8. Sarah (Part 1): "It's spreading, or it was always bigger than this room." (writerly)
9. Priya (Part 3): "A random fault doesn't pick the one drug that kills, or the hour the pharmacy's gone home. This one did." (the most speech-made line)
10. Sarah (Part 1): "If that pump argues with the chart, don't argue back. Stop and ring pharmacy." (the pump has no phone path; advice and interface do not line up)

### Top 5 best lines
1. Ravi (Part 2): "Review every six months. Nobody did. Including me."
2. Hartley (Part 2): "Then she's being careful in the wrong place. The seventy-two hours run from awareness, contained or not."
3. Priya (Part 3): "Nobody died today. Some of that was your decisions and some of it was luck. The review will say which."
4. Priya (Part 3): "They'd noticed. Each one was written down, and someone accepted it."
5. Priya (Part 3): "That's the trap. The library had been changed, and the prescription hadn't."

### Part 3 status
Finished. Game 14577 on port 3141. Stopped server and restored sprite at the end. Verifier (verify-run.rb) not run.
