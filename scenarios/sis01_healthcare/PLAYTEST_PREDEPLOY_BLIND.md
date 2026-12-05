# sis01 pre-deploy blind playtest
Game 15262, port 3002, SPRITE_PINNED=female_office_worker_v2 (BE_SPRITE).
## Log
- Opening: briefing (Sarah, ~7 short lines) clear and brisk; objectives panel (Assess Ward 7 > talk to Sarah, tell her when monitors back, collect paper charts, set Bed 2 morphine) readable. Bed 4 monitor text clear: HR 47 low, central station OFFLINE. A countdown timer "Patient deterioration" is on screen.
- Part 1 Ward 7 (about 14 tool actions, no stuck moments). Sarah conversation: hub of 6 options, each a short 2-4 line reply. The "minutes or hours?" question is a real decision (I said "I can't say"; she planned for hours, escalated Bed 4, Amy moved to one-to-one: visible consequence, task ticked). Odd: I answered a question about IT before meeting IT, so "I can't say" was the only honest option; options 1/2 were guesses. Mildly stiff: "It's spreading, or it was always bigger than this room."
- Paper MAR chart: short note, decimal warning line ("Prescribed rate is 2.0 mg/hr - NOT 20") tells you the answer almost outright, but the point (paper beats pump) lands. Pump: library range 20-40 mg/hr vs paper 2.0; popup "The pump and the paper prescription disagree" with KEEP MY ENTRY / ENTER A NEW RATE; I kept mine, screen says "PHARMACY AGREED - 2.0 mg/hr" (slightly unclear who agreed). Good, clear, quick teaching moment (integrity: don't trust compromised system).
- Objectives panel kept tidy and was accurate; toasts for each task and "New Objective: Investigate the Attack" are clear.
- Part 2 IT office (about 20 actions, no stuck). Ravi: 3 short lines per branch, good hub; "not signing an isolation off my own triage" sounds like a real person; "mind" tag a bit repeated. Isolation costs mentioned ("pump console goes dark. Ask David"), NAS backup question gives a real choice (scan Sunday snapshot: I said Scan).
- SIEM: 17-row live alert list, 4 CRIT. No instruction on how many to pick; objective text "Escalate the real attack alerts" + Ravi's hint "anything that only makes sense if someone's moving through on purpose" was enough. I escalated the 4 CRITs; auto-completes at 4/4 with a clear summary toast ("0 dismissed, 16 not triaged"). Unclear whether sloppy extra escalations would be penalised (did not test). The closing of the SIEM at completion is abrupt but fine.
- VPN log: 50 rows, I spotted m.blake RO / MFA NO by eye; Investigate Account gave "IMPOSSIBLE TRAVEL - 30 min, 2100 km" -> explains why. Flag confirm text is very clear ("The X goes back without flagging"). Good teaching, fun. Note w.price (UK, MFA NO) is a decoy I did not examine.
- Part 3 map: the "Consequence assessment" panel is clear and the SEVER button explicitly says why it's locked ("until you have reviewed the risk paths") and unlocks with "Both signed forms ... should be in hand before you cut". Good. The panel text is dense (3 rules x 3-4 bullets each); skimmed it. Dashed lines are small to hit as a student; I clicked the warning markers.
- David Osei: opened "HC-001 claim... as of this morning does that claim hold?" three options. I had not reviewed the map yet at that point and left (closed) to review it first. The objective list did list map review first, but nothing stopped me talking to David first.
- David sign-off conversation: well built. I answered the HC-001 claim from the map evidence (it doesn't hold), then the "what do wards lose" question (EHR copy). Clear consequence: he signs and the form lands in notes. Real teaching (safety-case claims vs reality, risk register, dual sign-off). Dialogue lines good: "Just don't call it the safety case working", "I'm not proud of that." Odd lines: "HC-001, or the form?" and "Which first?" read unclear. The HC-003 hint ("ask yourself what that line would make a nurse do by mistake") nudges well.
- Drug Library console opened (tabs Integrity Check / Diff / Verification / Fleet report, button RUN INTEGRITY VERIFICATION). Morphine row dose-min reads 20 (matches the tampered pump range). Dense table; reading it is the drag so far.

## HANDOVER (context budget reached at about 150k tokens, ~85 tool calls)
- Game id 15262, port 3002, sprite female_office_worker_v2 (BE_SPRITE accepted). Browser session closed at the end of this run; the game is not resumable via my session (harness session stopped). A fresh tester should create a NEW game and not reuse 15262 if it must be blind-clean.
- Done: Ward 7 (Sarah, paper chart, Bed 2 pump), IT office (Ravi, SIEM 4/4 crits, VPN flag m.blake), network map review, Ravi sign-off, David Osei clinical sign-off, drug library console opened.
- Not done: run integrity verification / diff (HC-003 check), Dr Hartley printouts decision, Helen Carver ICO timing decision, confirm both sign-offs and SEVER at the map, backup recovery console (NAS scan result), any consequence of the Sunday-snapshot scan, the later stages, debrief, credits. So Fun/pacing/Learning scores below are PROVISIONAL (about half the mission).
- Provisional scores: fun 4 (varied minigames, real choices), pacing 4 (no stuck, ~85 actions for half), clarity 4 (objectives always accurate; objective panel and toasts good), openness 4, teaching 4. 
- Stuck moments so far: none. Drag: map consequence panel and drug library table are dense. No blockers or majors seen. Minors: "HC-001, or the form?" / "Which first?" unclear; "PHARMACY AGREED" in pump unclear; no hint about how many SIEM alerts to escalate; the map dashed lines are small targets.

## Part 2

Game id 15281, port 3002, sprite female_office_worker_v2 (BE_SPRITE accepted). Head start only set the two sign-off globals and unlocked ward_7: the game began at the very start of the mission (briefing, Sarah, paper charts, pump, IT office still all to do), not at the drug library. So I replayed the first half quickly and spent the careful reading on the second.

Log:
- I advanced the opening Narrator briefing with 12 blind "continue" presses before reading it (harness mistake). Saw only the Mission Brief note ("keep patients safe, find how the attackers got in, contain it, and meet the Trust's reporting duties").
- Sarah: asked what to do first; clear. Told her the monitors would be hours: she escalated Mr Ahmed and put Amy with him (visible consequence in her next line).
- Ward 7: MAR chart note (2.0 mg/hr) vs pump (library range 20-40). Entered 2.0, pump flagged "DOSE BELOW LIBRARY MINIMUM ... pump and paper prescription disagree", chose KEEP MY ENTRY. Showed "PHARMACY AGREED - 2.0 mg/hr" (still confusing wording). Clear, no stuck.
- Ravi: SIEM (escalated FINWKS-047, DC01 LSASS, SMB-AUDIT, RDP-MON: 4/4 crit, 100%, "13 not triaged" toast: fine). VPN log: row click opens detail, FLAG LOGIN then confirm dialog: m.blake RO no MFA. Chose "Scan it" for the Sunday snapshot (consequence not seen in the part I played). Ravi's lines sound human ("Six weeks of migration noise. I'd stopped reading it properly.").
- Network map: 3 ! markers, consequence panel, SEVER locked until one opened: clear.
- David Osei: HC-001 question (answered "doesn't hold", correct; real reasoning test), then sign-off question about what wards lose (answered EHR-only; the map had told me). Good teaching dialogue: "Just don't call it the safety case working."
- Helen / ICO: strongest section. Helen refuses to notify until contained; arguing "I'm sure the law allows it" fails ("Sure won't move me. Show me where it says so"). I had to find the IG briefing on the table (Art 33(4): "The report describes containment. It does not wait for it") and Dr Hartley, then return with the briefing option: Helen caved ("Fine. It's in our own briefing."). Evidence-gated persuasion, a real consequence. Board paying choice: picked "the Board's call, tell them the costs": Helen said "I'd rather you gave them a recommendation ... We're not paying." (felt mildly scolded, but fine.)
- Dr Hartley: printouts decision (picked print lists + phone checks, cost stated: an hour of printing, discharges held), patients decision (picked tell now, Article 34, she agreed), "data taken or locked" ("We don't know yet" -> "report it as possible theft"). Lines sound like a tired consultant ("I've a clinic waiting").
- Drug library terminal: RUN INTEGRITY VERIFICATION -> MORPHINE hash mismatch -> COMPARE TO BACKUP shows DOSE_MIN/MAX/RATE_MAX 20/40/40 vs 0.5/4/4 -> VERIFICATION tab requires two independent sources (MAR chart read and confirmed; datasheet in the binder in the room still unread) before RESTORE unlocks. Well signposted.

## Part 2 HANDOVER (stopped at the context budget, mission NOT finished)
- Game id 15281, port 3002, sprite female_office_worker_v2. Head start did NOT put me at the drug library: the game began at the mission start. I replayed Ward 7, Ravi, David, Helen, Hartley and reached the drug library terminal (verification step, MAR source done).
- Done: Sarah, pump, Ravi (SIEM, VPN, sign-off), map review, David sign-off, Helen ICO decision, Hartley, library integrity check and diff, MAR chart source.
- Still to do: read InfusionGuard binder (pump_manufacturer_binder), restore the morphine row, anything the objectives then send me to, confirm both sign-offs and SEVER at the map (IT office), backup recovery console (backup_console; Ravi's Sunday scan result), the later stages, debrief and credits. Browser session was open on the terminal at stop; harness closed in clean-up, game not resumable.
- Not covered, so no final scores: debrief, credits, "does the verdict say why", sever/backup consequences, time reading vs doing (about 110 tool calls for the first ~3/4 of the mission, most reading dialogue).
- Provisional scores (carry over, Part 2 so far supports them): fun 4 (evidence-gated ICO argument and the integrity terminal are the high points), pacing 3-4 (dialogue-heavy middle: Helen/Hartley/David hubs are long), clarity 4 (objectives panel always right; the Hartley/Helen order is discoverable), openness 4, teaching 4-5 (Art 33 phasing taught by being refused; two-source verification before restore; claim vs evidence in HC-001).
- Findings so far, minor only: (1) "PHARMACY AGREED" in pump unclear; (2) "HC-001, or the form?" / "Which first?" prompts are cryptic; (3) integrity complete says "22 entries verified: PASS" but 23 rows listed; (4) RATE_MAX labelled mL/hr while other fields mg/hr; (5) VPN log dates 2025-11-03 vs mission "Tuesday" and the "63 hours in about 45 minutes" clock note is meta; (6) harness: 12 blind continue presses consumed the opening briefing before I read it (my fault); (7) ward 7 domain-join consequence text ("cannot access shift schedules") sounds trivial next to the real cost. No blocker or major.

## Part 3a (scripted set-up, game 15297, port 3002)

Status: STOPPED mid-way at the VPN log, before FLAG LOGIN. Browser session closed. Game 15297 and the :3002 server left running. Not a blind run.

Handover for 3b. The 3a agent ran out of context before the planned stop point, so it did not reach Helen or Dr Hartley. The Part 3b agent should pick up from the state below and treat the rest of 3a as not done.

- Game: 15297 (mission sis01_healthcare, id 90), sprite female_office_worker_v2, no --set. Sprite pinned by new-game.rb, verified rendered.
- Room: IT Security office (it_security_office). Player is near the VPN log terminal.
- Done: Sarah briefing; Bed 4 monitor read; Sarah's hub: Mr Ahmed (chose "I can't say"), what to do first, Bed 2 infusion; EHR terminal read (offline); MAR charts read; nursing handover notes read; Bed 2 pump: entered 2, confirmed, KEEP MY ENTRY (pump agreed at 2.0); Ravi briefing (what isolating does); SIEM: four CRIT escalated (FINWKS-047, DC01, SMB-AUDIT, RDP-MON); VPN log: LOOK UP IP and INVESTIGATE ACCOUNT on m.blake 185.220.101.47 (RO, MFA NO).
- Not done: FLAG LOGIN on m.blake row (open, CONFIRM not clicked); Brief Ravi (give_itsec_code); Ward 7 desk phone voicemail (optional, not played); Major Incident Room onward (everything after Ravi, incl. Helen and Hartley).
- Tasks shown open: vpn_anomaly ("Find and flag the suspicious remote login", 2/3); brief_ravi not yet unlocked; bed4_estimate, collect_mar_charts, pump_dose_check.
- Objectives panel shows done: Assess Ward 7 (aim 1 complete), "Get a briefing from Ravi Anand", "Escalate the real attack alerts".

Notes against the walkthrough:
- After the briefing closed, a "Welcome to Hacktivity Games" tutorial prompt appeared. It needed a dismiss ("NO, I'LL FIGURE IT OUT") and a bootstrap to clear. Expected by the harness, but a student would see it.
- The SIEM closed by itself once the four CRIT alerts were escalated. The routine alerts were never triaged, and no "not triaged" verdict was seen. My later DISMISS attempts found no rows. Walkthrough expects the scene to stay until the 240 s timer or a manual close. Check whether this is intended.
- Sarah's "What should I do first?" repeated the same answer about six times in one converse call before the hub closed. Re-selecting an option returns the same text with no new content.
- The walkthrough expects the Bed 4 monitor to make Sarah bark. I saw no bark on screen in the 5 s I waited. The TTS log was empty (no key, expected), so I cannot tell whether a bark fired silently.
- The collect_mar_charts toast ("Collect the paper drug charts") appeared at the pump confirm, not at pickup. I read only one of three MAR pages before closing.
- Pump: the modal said LIBRARY MIN 20 mg/hr, as expected. After KEEP MY ENTRY, Sarah barked "Bed 2's pump argued with the chart? Come and tell me what it said". The objectives panel showed "Assess Ward 7" completed. The ICO timer read 60 h left.
- The VPN log has a second no-MFA row: w.price, 08:44, UK, MFA NO. The walkthrough calls the printout a decoy. It does look odd on screen, and a student might flag it. Only m.blake is RO.
- The network map is not reached. Ravi's pass opened the RFID door with no problem (enter via door id after moveToNear).
- Harness: Ravi's room id is ravi_anand, and it only resolves once you are in his room. Not a game fault.
- Harness: VPN rows are not controls, so clickText fails on them. Clicking the row via DOM works.

## Part 3a (continued)

Scripted set-up, not blind. Game 15297, port 3002, sprite female_office_worker_v2. Browser session closed. Game and server left running. The sprite is not restored yet, because 3b continues this game and restores it at the end.

**Stopped in:** major_incident_room, just after leaving Dr Hartley's hub. Player is standing in the room, not at a minigame.

**Open at stop:** only "Authorise Network Isolation" (authorise_isolation_panel). Done in this continuation: review the network rules (one rule opened), Ravi's sign-off ("Get IT Security sign-off"), Brief Ravi, the VPN flag, David's clinical sign-off, and "Decide with Helen when the ICO hears".

**Steps done in this continuation:**
- Page load started the player in ward_7 (start-room spawn after reload, as the memory note says). Globals and inventory were intact. Walked back through the RFID north door with the visitor card.
- VPN log: flagged m.blake 08:52 from 185.220.101.47 (RO, MFA NO). An earlier DOM click had selected the m.blake 08:22 row from 82.15.4.29 instead. The game replied "NOT THIS ONE, nothing has been escalated" and set nothing, which is correct. This was my mistake, not a game fault. A student could make the same click, so the row order is worth a look.
- Ravi: the form was already signed when I came back, and the extra line ("One thing still bothers me... Start at the top.") had already played. I then asked "Did any of this show up before last night?" and got the PowerShell alert on FINWKS-047 answer. Closed with "I'll leave you to it".
- Network map: opened the Ward 5 rule only. "Risk paths reviewed" appeared. Did not open Fleet or Ward 7, and did not sever. Closed with the X.
- David Osei: HC-001 verdict "It doesn't hold". Asked whether that means not isolating ("No. It means isolating is the only real separation we've got."). Asked for the clinical sign-off, and answered the isolation-cost question with "The other wards lose the EHR copy". He signed.
- Safety Case Extract (major_incident_room_notes_7) read.
- IG Briefing (ig_breach_briefing) read before Helen. The walkthrough does not list this as a step, but the argument with Helen depends on it.
- Helen Carver: argued that the ICO should hear now, citing the IG briefing. She agreed and sent a provisional report. "Decide with Helen when the ICO hears" completed.
- Dr Fiona Hartley (harness id `dr_hartley`): asked the isolation worry (chose the printouts and phone-check answer), patient disclosure (chose "Now. Write to them and say what we know."), the data question, and the ICO question ("We don't know yet"). Also asked about the deadline and who else must hear. Left with "I'll let you get on". No toast fired on her hub.

**Differences from the walkthrough:**
1. The signed forms do not land in inventory. Both forms went into the Notepad as pages, and the toasts read "Added ... to your notes". Inventory is still only the visitor card and Notepad. The walkthrough says "lands in inventory".
2. Helen's provisional report says "we're isolating within the hour", but isolation has not happened yet. A student might read that as the plan being fixed. Probably intended.
3. Hartley's tasks did not tick on her hub. The walkthrough says her disclosure and ransom tasks tick only after the sever, so this matches.
4. Harness only: Hartley's id is `dr_hartley`. `fiona_hartley` is unknown to the game.
5. The incident timeline on the Command Board shows "Tue 07:xx" entries under a "Mon 22:38" declaration. Not checked against the walkthrough.

**Not done, as instructed:** confirming isolation or severing the link, the backup console, the manufacturer binder, the drug library terminal, and Priya.

**For 3b:** start from major_incident_room. Both forms are in the Notepad. Open task is authorise_isolation_panel. The Ward 5 rule is already opened, so SEVER should be available. Restore the sprite at the end with `tools/playtest/restore-sprite.sh 15297`. Session log: `tools/playtest/sis01-15297-part3a-session.jsonl`.

## Part 3b (blind finish, game 15297, :3002, session log tools/playtest/sis01-15297-part3b-session.jsonl)
Progress notes (written as I go):
- Map: SEVER button then a confirm modal with consequences + dual-authorisation tick list ("Proceeding will honour CLAIM-HC-007"). Clear and satisfying. Toasts: isolation task + objective complete.
- Ravi after the sever: "That's us cut." Chat hub repeats "What's next?" with the same reply each time (fine). Told me to ask him before using NAS: "I'd want to scan it" -> I chose Scan. Real decision: Monday snapshots gone, Sunday maybe clean, scan "can't find anything new".
- Drug library terminal: run check -> MORPHINE hash mismatch -> compare to backup -> verification needs two sources (MAR chart, then manufacturer binder in the incident room; the console says where it is). Restore -> "Tell Sarah" task. Sarah's options included the tamper line and "morphine minimum to twenty", she answered "Her chart says two. So the pump would have called the right dose too low." Good, lands the why.
- Minor: after restore the terminal closed itself with no on-screen result text I could see (only toasts). Two "Can't reach it from here." toasts when my click landed on a chair rather than the console (harness aim, not a finding).
- Backup console: scan finished by the time I came back (no shout from Ravi seen). NAS (5h, Sunday 21:00, loses Monday) vs Cloud (18h, immutable, Monday 20:00 EHR only) vs Tape (3-5 days). I picked Cloud. Toast: New Objective NCSC Debrief.

### 3b: finish (map sever to credits)
- After the backup: Helen reacts to my earlier choices (cloud restore, library back, ICO already told) and offers NCSC (yes) and the ransom (I said don't pay; she: "I'd have said the same"). Both optional tasks done; "Restore Safe Clinical Operations" objective completed on the restore choice. Only the debrief left.
- Priya asks "ready, or something to finish first?" (good: warns before the ending).
- Debrief, 9 questions. Each reply said why in 1-3 lines and referenced my own earlier actions (kept 2.0 mg/hr, told David HC-001 never held, dual sign-off, cloud restore, don't pay).
  1. Pump warns dose below minimum -> chose "keep the prescribed rate against the warning". Verdict: "go with the prescription. The library is what they changed." Why: yes.
  2. Who checks a safety claim against the network -> "whoever changes the network, every time". Yes, why given.
  3. HC-003 failed or beaten -> "The control failed". Why: "control was there on paper, the audit log had the change, nobody read it." Good. Then "Call that recovery. It doesn't mean the claim held."
  4. Who decides isolation -> IT sec + clinical engineering. HC-007 explained.
  5. What traded when choosing backup -> "Speed against how sure we were it was clean". Why given (none of the sources was both).
  6. How did they get in -> I picked the stolen VPN password alone. Priya: "That's one. The other was a phishing email on FINWKS-047." Option 3 "Both" was the correct one; I got it wrong and it was corrected gently, but no consequence.
  7. What did the exceptions have in common -> "known risk someone accepted". Why: "name against each and a date, dates came and went". Led to normalisation of deviance, explained in one sentence, with a fix (quarterly Board, check safety case on every network change).
  Closing: "Nobody died today. Some of that was your decisions and some luck. The review will say which." Good line.
- Credits: scrolling "review log" lines, one per decision (Ms Okafor stable, Mr Ahmed escalated, drug library restored, isolation dual sign-off, isolation cost, SIEM, VPN anomaly m.blake, HC-001 not supported, HC-003 "claim itself was not reviewed with Clinical Engineering", HC-007 "annual rehearsal lapsed 19 months", Art 34, ransom, backup cloud 18h, Art 33 correct, NIS report, NCSC). Then "SCORE 100 / 100".
- NO "Strong calls" or "weakest call" lines appeared in the credits I read (polled the overlay for ~2 minutes). The log does note weak spots (HC-003 not reviewed with clin eng; lapsed rehearsal) but as neutral lines.
- FINDING (minor/major?): 100/100 despite the wrong answer on the entry route and the HC-003 note. Score does not seem to reflect the debrief answers, so it felt generous and not tied to how well I thought I'd done. Also the debrief praised "you told David it never held", which was the scripted agent's choice, not mine (expected for a shared game).
- Minor: the drug library terminal closed after Restore with no visible result text (only toasts). NAS scan result arrived silently ("I'll shout when it's done" - no shout seen).
- Time: about 90 tool calls for this third; roughly 60% reading dialogue (debrief ~7 min of lines), 40% doing. Debrief felt like a fair length because each question tied to my own actions.

### Final whole-mission scores (folding in Parts 1 and 2)
- Fun 4: pump, SIEM, integrity terminal, ICO argument were strong; the final third is dialogue-heavy but the backup/library/ransom choices carry it.
- Pacing 4: backup + library + Sarah in a tight loop, then a clear single debrief; mid-mission hubs long.
- Clarity of goals 4-5: objectives and toasts always accurate; console tells you where the binder is; Ravi's NAS hint is easy to miss but the console says "NOT RUN".
- Openness of decisions 4: sever, scan or not, source, ransom all real; debrief quiz answers have clear best answers.
- Teaching 5: the debrief says why each time, uses the player's own choices, and ends on normalisation of deviance.
- Severity: blocker 0; major 0; minor 3 (score 100 ignoring wrong debrief answer and no "Strong calls/weakest call" lines; silent library restore result; silent NAS scan completion).
- Fun ideas: (1) make the score and a "weakest call" line reflect debrief answers and neutral log notes; (2) a visible toast or Ravi line when the NAS scan finishes; (3) show a result panel after the library restore.
