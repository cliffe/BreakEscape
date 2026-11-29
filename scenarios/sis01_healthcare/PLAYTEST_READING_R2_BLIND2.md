# sis01 reading R2, Blind 2 (tired skimmer persona)

Game 14598, port 3138. Harness: playtest-session.js headless, fast speed.

## Running notes

### Part 1: Ward 7 (briefing, Bed 4, charts, pump)
- Opening narration: 7 short lines, readable. Sarah's intro lines are each 1-2 sentences; no wall of text. Mission Brief note popup (long paragraph) skimmed: first line only ("You have been called in to help manage a Major Incident...") and clicked Continue.
- Objectives panel clear: "Look at Bed 4's monitor, then tell Sarah when the monitors will be back". Did exactly that. No lost moment.
- Bed 4 monitor: short readout, HR 47, SpO2 91, BP 88/52. Understood "bad".
- Decision 1 (minutes vs hours): picked first option "Hours at least" with no real thinking. Felt like a real choice; consequence shown at once (Sarah "Then I'm escalating him. Amy sits with him", Amy "On my way to Bed 4 now"). Good.
- Sarah's hub: picked first options in order. Bed 2 infusion line gave "read me every digit" and "If that pump argues with the chart, don't argue back. Keep your entry." I remembered that only because it was 2 short lines.
- Charts: objective said "Sarah's desk drawer"; interacting with the MAR Charts stack on the desk picked them up. Note text: skimmed; saw "2.0 mg/hr NOT 20 mg/hr" in the bold note. Harness note: chart text is >3 lines but the key figure was easy to find.
- Pump: typed 2.0 (harness mis-click on "." first gave "200"; harness fault, not game). Modal "DOSE BELOW LIBRARY MINIMUM, LIBRARY MIN 20, your entry 2.0, paper MAR 2.0, the pump and the paper prescription disagree." Chose KEEP MY ENTRY because Sarah said so. Without Sarah's line a tired student might have chosen "Enter a new rate" as first plausible fix. Result "PHARMACY AGREED - 2.0 mg/hr". Clear success. Task ticked, "Investigate the Attack" opened.
- tts log: all narrator and Sarah lines logged as POST /tts (503 expected). Did Sarah "read every digit" back? Not seen: no read-back step in the game, I just entered and confirmed.

### Part 2: IT Security office (Ravi, SIEM, VPN log)
- Pass opened door; Ravi's first lines short. Hub choices were all first-option for me. Ravi never explains "SIEM", "VPN", "MFA", "domain admin" in plain words; "Look for anything that only makes sense if someone's moving through on purpose" was the only guide to the SIEM. A student who doesn't know these terms would be guessing. I'd have asked a friend here ("what's a SIEM?").
- Decision 2 (scan Sunday NAS backup): picked "Scan it." first option. Ravi gave the trade-off in 3 short lines (Monday records lost, scan only finds what we know). Real choice; consequence shown only as "On it. I'll shout when it's done." (no visible follow-up yet). Note: I took "scan for everything we've pulled off the SIEM" before pulling anything off the SIEM; no problem shown.
- Objective toasts: "Escalate the real attack alerts" and "Find and flag the suspicious VPN login" arrived together; clear.
- SIEM: 16 rows scrolling, with a 4:00 timer. No on-screen explainer of what "escalate" means. I used the CRIT/HIGH label as a shortcut (escalate CRIT+HIGH, dismiss the rest) rather than reading descriptions: this is a skimmer's route and it was enough for the task to tick (including escalating HIGH FILE-SRV-03 "patch staging"). Ravi barked "Right, those are the critical alerts. That cross-zone RDP..." right after. No clear sign whether the HIGH decoy was a mistake. Drag: low, but I didn't actually read the descriptions.
- VPN log terminal: 50 rows, no instruction on the screen about how to flag. I saw m.blake RO / MFA NO by eye. Had to discover the filter builder -> Country -> RO, click the row, then LOOK UP IP / INVESTIGATE ACCOUNT / FLAG LOGIN. (Harness note: I first clicked a wrong row because of my selector; harness error.) The Look Up IP overlay (Tor exit node, Romania, known bad) was a good payoff. The Flag Login confirm dialog had a plain "NEXT STEP: press CONFIRM below..." line: that kind of line is what a tired student needs. Roughly 8 harness actions before it clicked, mostly because I had to find that rows were clickable. Possible give-up point: rows are not obviously clickable.
- Ravi sign-off: "SIEM and VPN, both done. That's enough for me. Here's the change form, signed. It's in your notes." then new objective listing 3 tasks. Panel is clear. Ravi's backstory lines ("Six weeks of migration noise. We'd stopped reading the queue properly. I'd stopped.") sounded human. Small inconsistency: Ravi says the FINWKS-047 alert went into the "low-severity queue", but on the SIEM it was CRIT.

### Part 3: Major Incident Room (David), partial
- Walked in: room lists a dozen documents (safety case, ICO deadline, IG briefing, audit follow-up, vendor register...). As a skimmer I ignored all and went to David because the objective named him.
- David Osei opening: "Before I sign anything, I want to go through one claim in the safety case with you." Options: "Go on, then." / "Can we skip this? We're short of time." A tired student is tempted to skip; I took the first option.
- Decision 3 (does claim HC-001 hold): three long-ish options. I picked "It holds. The firewall's in place, and the legacy exceptions are on a documented list." (first plausible). David corrected me in 2 short lines ("The claim says no exception rules at all. We've got a documented list of them... Ward 7 never moved to the new VLAN."), so a wrong pick was turned into a lesson without a fail state. Good. The claim text ("an enterprise compromise can't reach clinical devices, provided there are no dual-homed workstations and no exception rules") was 3 lines; I only grasped it from David's correction.
- "Does that mean we shouldn't isolate?" -> "No. It means isolating is the only real separation we've got. Just don't call it the safety case working." Sounded like a person.

## HANDOVER (stopped at context limit, run incomplete)
- Game 14598, port 3138, URL http://127.0.0.1:3138/break_escape/games/14598, session tag 14598 (tools/playtest/cmd.sh 14598 ...). Sprite restored and server stopped at the end of this note (see below); a continuation needs a NEW game (no head starts rule means replay from start) or a fresh agent can resume only if they restart the server and session on 14598.
- Done: ward 7 (Bed 4, charts, Bed 2 pump entered 2.0 mg/hr and KEEP MY ENTRY), IT office (Ravi briefing, SIEM, VPN flag, Ravi sign-off). Objective "Authorise Network Isolation" open.
- In progress: David's conversation, in the hub after HC-001 (options: dual-homed workstations, risk register, pump vendor VPN exception, "Understood"). Not yet done: David sign-off, Helen/ICO decision, network map confirmation, then isolation and everything after (pump console, debrief, ending). Open optional tasks: Bed 4 estimate, pump dose check (opt).
- Assumed still to do: get David's sign-off (after the hub), decide with Helen when the ICO hears, confirm both at the network map in the IT office.
- Not yet assessed: debrief verdicts, ending, final scores, time split, "what it taught me", severity table. No lab-sheet hints were used.
- Tooling gotchas: pump keys are canvas x 387/537/688 (not 480/537/594) at y 208/263/318/373 in this build; CONFIRM (539,433) correct; modal "KEEP MY ENTRY" at (392,343), "ENTER A NEW RATE" ~ (392,393). SIEM: loop via eval clicking .siem-alert-row buttons. VPN log: use `click` with selector td.lf-field-ip and text, not mg clickText.

## Interim observations so far (not a final report)
- Dialogue quality: mostly short and human. Quote-worthy: Ravi "Six weeks of migration noise. We'd stopped reading the queue properly. I'd stopped."; Sarah "Every minute without monitoring, I'm guessing."; David "Just don't call it the safety case working." Stock-ish: Sarah's hub filler "Amy's with Mr Ahmed." repeated every return; "Tell me." / "Yeah?" / "What's up?" as Ravi hub openers.
- Moments I'd have asked a friend: (1) SIEM/VPN/MFA/domain admin never glossed; (2) VPN log: no on-screen cue that rows are clickable or that a filter is optional; (3) pump modal: I only kept my entry because Sarah told me to.
- Scores so far (provisional, 1-5): fun 3, pacing 4, clarity of goals 4, openness of decisions 3, teaching 3 (partial run).
- Lab sheet not opened.

## Part 2 (resumed on game 14598, port 3138, same persona)

### Resume
- bootstrap resume:"resume" went straight back to Ward 7 (resume prompt cleared by the title card). Objectives panel listed all done items plus "Authorise Network Isolation" with three open sub-tasks, each saying where. Clear. I had forgotten what David and Helen wanted: the panel told me (David, Helen, network map).

### David sign-off
- David's hub opened with "HC-001, or the form?" - I took "I need your clinical sign-off." He answered "Have you looked at what the map says the cut costs? Go and look, then we'll talk." Short, gave a reason to walk to the IT office. Good nudge, and I had forgotten the map existed.
- Network map: SEVER button greyed. Cue text said click an orange dashed line or its "!" marker (it said so twice). I opened one (Ward 5 dual-homed), SEVER unlocked and a line read "Both signed forms, Ravi Anand's and David Osei's, should be in hand before you cut." Good. A skimmer opens one path and moves on; the other two risk paths are optional in practice. (Harness: the "!" markers are SVG, I clicked them by aria-label selector.)
- Decision 4 (David's quiz, "What do the wards lose when we pull that link?"): skimmer pick = option 1 "The pumps. They'll stop running when the console goes." (sounded dramatic and obvious). David: "No, they keep running on what they've already got... Look at the map again." No fail state, hub returned. Second try, "The other wards lose the EHR copy..." He then added the pump console and the uncovered gap and said "Took a second look, but you got there. I'll sign." Fair, and the correction explained why. I had read "Pump fleet console offline" on the map and still misread it as the pumps stopping, because the map line is one line among eleven.
- Sign-off note "Clinical Safety Sign-Off - Network Isolation" added; task ticked.

### Helen / ICO
- Helen's opening lines: 4 short ones, human ("The Board's waiting on me"). Decision 5 (when does the ICO hear): picked option 1 "they should hear from us now" -> pushback "And say what? ... I'd rather send one report that's right." Option 1 again ("the law allows a provisional report") -> "'Sure' won't move me. Show me where it says so, or ask Fiona Hartley." I did not go and ask Hartley; I gave in with "You're right. Contain it first, then notify." -> "Good. Isolate the network, then come back and I'll send it." So I took the easy route and the game let me. No consequence shown yet. Real choice, but giving in is the lazy path and cost nothing visible.
- No toast when I agreed with Helen; the ICO task did not tick until after the sever.

### Isolation
- Back at the map, modal "CONFIRM NETWORK ISOLATION" listed consequences and "DUAL AUTHORISATION STATUS: both authorised... honour CLAIM-HC-007". Clear. Clicked YES - SEVER LINK. The map stayed open and the "Task Complete" and "New Objective: Restore Safe Clinical Operations" toasts arrived only when I closed the map (engine holds toasts while a minigame is open). For a moment there was no feedback that the cut had worked; a tired student would be unsure if it did anything. Minor.
- New objective: Restore Safe Clinical Operations: backup console, drug library check (required), plus NCSC, ransom, Hartley disclosure (optional). The panel names where each is.
- Went back to Helen: "We're isolated. That's the containment I wanted before going to the ICO. I can send it now." -> "Send it. Say what we know and what we've done." -> "Sending. What happened, whose records, and that we've isolated. I've logged the time." Consequence of my earlier decision shown, fine.

### Restore (backup, library, optionals)
- Backup console: three sources with ETA and status labels. The NAS card showed "SCANNED - NO KNOWN INDICATORS", which is the scan I asked Ravi for back in Part 1: a real consequence of Decision 2, shown. The assessment panel (restore point, what is lost, "anything not yet found would come back") was short and readable. Decision 6: NAS, because fastest. Real trade-off, clear.
- Helen's hub, after I returned: 5 consecutive lines in a row about Hamza, library, NAS and PSIRF. She reacted to my backup choice and library fix, which felt earned, but I skimmed it and "PSIRF" was never explained.
- Drug library terminal: RUN INTEGRITY VERIFICATION flagged MORPHINE. I clicked the RESTORE button straight away and it was disabled with no toast; the text above it said to confirm from two independent sources. A skimmer will click a dead button once. The MAR chart source reused Bed 2's 2.0 mg/hr, which tied back to Part 1 nicely. The datasheet said to go to the binder on the conference table: a clear pointer. About 10 harness actions, no real stuck.
- After restore: fleet report said the library was pushed at 18:47, three and a half hours before the ransomware, no pharmacist approved. Strong payoff. New task toast "Tell Sarah the drug library was tampered with" appeared twice (duplicate). Minor.
- Optionals, all quick, in the same room: NCSC (said yes, first option), ransom (don't pay), Hartley (tell patients now), Sarah warn. Each gave a short, human reply. Helen on ransom: "I'd have said the same." Hartley: "If the records leak, they'll have heard it from us first." Sarah: "Ms Okafor's already on two, from her chart. Nobody touches that pump until pharmacy's been." The optional tasks ticked with a batch of toasts only after the Hartley talk.
- Sarah's hub had an option "The pump called 2.0 too low. I kept two against its warning." I did not take it, and the debrief and credits both punished me for it ("never told Sarah"). That was fair, but the option sat among five and I never noticed it was a task.

### Debrief (Priya)
- Priya warned me before starting ("Are you ready... or is there something to finish first?") with "I'm ready." / "Give me a few minutes." Good, I knew I could still go back.
- Seven questions, answered by first-plausible pick unless I remembered: pump (wrong: raise to minimum), whose job (wrong-ish: annual review), HC-003 (wrong: attacker beat it), who decides isolation (wrong: IT alone), source trade (right), how they got in (VPN only: partial), what in common (accepted risk: right). 
- Each verdict gave a reason and none felt unfair:
  - Pump: "That's the trap. The library had been changed, and the prescription hadn't."
  - Whose job: "Better than never, but the VLAN project changed the network every month. It needs checking at every change."
  - Control failed: "The control should have caught this one. Quarter to seven on a Monday evening, no change window, no pharmacist's sign-off..."
  - Isolation: "Isolating takes the EHR copy off every ward, so it's a clinical decision too." and "No printouts went out before the link went."
  - ICO: "Article 33 doesn't wait for 'contained'. What you knew before the isolation was enough to send." (I had given in to Helen; this told me why that was weak.)
  - Entry: "That's one. The other was a phishing email on a finance PC, the same morning." (partial credit, explained)
- Praise: "You isolated with both sign-offs... That's HC-007 working as it should." True; I did get both. "You found it and restored it from a verified copy. Call that recovery. It doesn't mean the claim held." Fair, did not over-praise.
- Reading load: Priya's lines run in stretches of 5-7 consecutive lines (the isolation and "how did they get in" blocks). A skimmer would stop reading mid-block. I read the first and last line of each. Priya's text is mostly human ("Nobody died today. Some of that was your decisions and some of it was luck. The review will say which.") but "normalisation of deviance" and "as low as reasonably practicable" arrive without gloss.
- Wrong picks had no cost to progress. That is kind, but a skimmer learns the verdict text, not the choice.

### Ending
- Credits rolled by themselves, not closable, with a review log that listed my outcomes line by line and a "SCORE 100 / 100" line. The credits text is a typing animation that scrolls, so a skimmer reads none of it. Lines I caught: "Ms Okafor (Bed 2): Stable - you kept the prescribed rate when the pump called it too low, but never told Sarah"; "CLAIM-HC-001: You judged it to hold; it never did"; "ICO notification: ... Article 33 does not wait for containment"; "Backup restoration: NAS... scanned for known indicators only".
- SCORE 100/100 after I got four of seven debrief questions wrong, said the HC-001 claim held, gave in to Helen on the ICO and never told Sarah: that contradicts the verdicts printed beside it. The score looks like it measures task completion, not the choices. Worth a look.
- No "Before the mission ends" warning overlay appeared for me: Priya's "ready?" prompt served as the warning, which fits the convention.

## Afterwards, without looking back (own words)
1. A pump's own warning can be wrong in a way that matters: if a pump says the prescribed dose is too low, check the chart and the manufacturer and what changed, don't just raise it or just override it. And tell the nurse.
2. A safety claim written down is only true while its conditions are true: the firewall claim said "no exception rules", but there were exception rules, so it never held. Check claims every time the network changes.
3. Cutting the network protects things and costs things: EHR goes to paper, the pump console goes dark, but the pumps keep running. Someone has to own the risk, in writing, and two people (IT and clinical) should sign.
4. Restoring from backup is a trade: fastest was the NAS, and its scan only finds known malware. Check the drug library against two independent sources before you trust a restore.
5. Attackers get in by more than one door (stolen VPN login with no MFA, phishing), and almost everything that failed was a known risk that people had accepted and stopped looking at.

## Time split (rough, whole run)
- Reading: about 55%. Doing: about 45%. Of the reading, Priya's debrief and Helen/David hubs were the longest stretches; objective text, minigame screens and the pump/SIEM/VPN work were mostly doing. As a skimmer I read the first line of a block and the question at the end.
- Part 2 alone (this session, about 45 harness-minutes of game time): about 20 minutes of dialogue, 5 of map/backup/library screens, 3 of walking, 3 of credits.

## Scores (1-5)
- Fun: 3. The pump, SIEM, VPN and map screens are good; the last third (hubs, optional chats, debrief) is mostly reading.
- Pacing: 3. Strong to the sever, then a long run of talk with little to do between the library fix and the debrief.
- Clarity of goals: 4. The objective panel always said where to go and why, even after I forgot. The map's "SEVER locked until you open a risk path" line and the dead restore button are small snags.
- Openness of decisions: 4. Real choices (scan, backup source, ICO, ransom, patients) with visible consequences; wrong answers corrected rather than failed. Lowered a point because giving in to Helen cost nothing and the final score ignored my picks.
- Teaching: 4. The debrief verdicts each give a reason, and the credits repeat them. A skimmer still takes it from the verdicts rather than the choices.

## Severity table (both parts)
| # | Severity | Finding | Evidence |
|---|---|---|---|
| 1 | Major | Credits show "SCORE 100 / 100" next to a review log that says I got HC-001 wrong, never told Sarah, and gave in to Helen on the ICO, and after four wrong debrief answers. | creditsText from brief().missionEnd. |
| 2 | Minor | Feedback for the sever (and the ICO tick) arrives only after the map or console closes: no sign the cut worked while the map is open. | Toasts "New Objective: Restore Safe Clinical Operations" arrived after mg close; "Decide with Helen" ticked only when the backup console opened. |
| 3 | Minor | Priya's debrief has runs of 5-7 lines between choices; skimmers will drop out. | Debrief transcripts after "Who should decide" and "Speed, against". |
| 4 | Minor | Terms never glossed in play: SIEM, VPN, MFA, domain admin (Part 1), PSIRF, ALARP, normalisation of deviance. | Part 1 notes, Helen's hub, Priya's lines. |
| 5 | Minor | VPN log gives no on-screen cue that rows are clickable or how to flag. | Part 1: about 8 harness actions. |
| 6 | Minor | Drug library RESTORE button is dead with no toast until both sources are read; a skimmer clicks it first. | getState: control disabled; no toast. |
| 7 | Minor | "Tell Sarah the drug library was tampered with" toast shows twice. | toasts after restore. |
| 8 | Minor | Ravi says the FINWKS-047 alert went to the "low-severity queue" but the SIEM shows it CRIT. | Part 1. |
| 9 | Minor | Sarah's hub filler ("Amy's with Mr Ahmed.") repeats on every return; Ravi hub openers "Tell me." / "Yeah?". | Part 1. |
| 10 | Minor | HIGH decoy alert (FILE-SRV-03) can be escalated by label alone with no sign it was a mistake. | Part 1. |
| 11 | Minor | The Sarah hub option "I kept two against its warning" is the only way to avoid the later "never told Sarah" verdict and is one of five options; no task or objective points to it. | Sarah hub, credits. |
No blockers. No lab-sheet hints used. Stuck moments: none past 10 actions; closest was the VPN log (about 8).

## Closing state
- Game 14598 reached credits (mission complete). Sprite restored, session quit, server on :3138 stopped. tts log: 131 POST /tts entries captured this session (503 expected).
