# sis01 blind playtest R2 - Blind 1 (capable, motivated student)

Port 3137, game 14599. Running notes, appended per part.

## Part 1: Ward 7 (briefing, Sarah, Bed 4, pump)
- Briefing: 8 lines of narrator/Sarah, then a Mission Brief note popup. Short enough; I read it. Clear ending: "look at Bed 4's monitor and come back to me".
- Objectives panel on first load told me exactly what to do. No lost moments. Bed 4 monitor overlay (HR 47, SpO2 91, BP 88/52, "Local alarm ACTIVE, Remote notification UNAVAILABLE") was quick to read and clearly alarming.
- Decision 1 (Sarah: monitors back in minutes or hours?). Chose "Hours at least. Plan as if it's not coming back today." (a ransomware recovery of a whole network is not a few minutes). Real choice with a visible consequence: Sarah escalates, Amy sits with Mr Ahmed ("Amy's with Mr Ahmed" repeats as her stock opener afterwards).
- Sarah hub lines: "Set it from her paper chart, and read me every digit before it runs." "If that pump argues with the chart, don't argue back. Keep your entry." -- the second line is effectively the answer to the pump pop-up, so the pump decision was not really open (pump said "DOSE BELOW LIBRARY MINIMUM, LIBRARY MIN 20 mg/hr" against chart 2.0; I kept my entry as told).
- "What should I do first?" repeated itself 3 times because my harness regex re-matched (harness artefact, not a game fault).
- Pump: chart note "Prescribed rate is 2.0 mg/hr - NOT 20 mg/hr" on the MAR is a very strong clue; the minigame itself is quick. I mis-clicked first (harness column x), typed 200, fixed with DEL. Result "PHARMACY AGREED - 2.0 mg/hr". No explicit praise from Sarah, though; objective just ticked.

## Part 2: IT Security office (Ravi, SIEM, VPN log)
- Walking in: the objectives panel updated to "Get a briefing from Ravi". Ravi gave a short brief with 3 top-level choices, plus info options (VPN, NAS backups, what isolating does). All short. Never lost.
- Decision 2 (NAS scan offered before I had anything to scan for): chose "Not yet", then came back after SIEM and VPN and scanned. Felt like a real choice (his line "It only finds what we know about" hints you want evidence first). Consequence shown: "Without the scan I won't sign the NAS off for a restore."
- SIEM: 16 alerts, 4 minutes, rows shift as new ones arrive. I escalated the four CRIT-severity, security-flavoured ones (encoded PowerShell, LSASS access, SMB write spike across DC shares, cross-zone RDP into clinical). Triage score 100%. Felt like a puzzle with real judgement (decoys like "Known contractor access window opened", "patch staging"). I did not know about "FW-CORE allowlist consumed" and left it; no penalty shown. Good minigame.
- VPN log: 50 rows, I spotted the Romanian login with MFA NO, used LOOK UP IP (Tor exit node) and INVESTIGATE ACCOUNT (impossible travel, 30 min 2100 km) before FLAG LOGIN. Excellent: the tools teach the reasoning. The w.price line (UK, MFA NO) is a decoy and the printout puts it in front of you; I considered it, but Ravi said the contractor account.
- Incident Timeline (Draft) note: very efficient, 5 lines, good. "Alerts fired Monday morning. Low severity queue. Not escalated." lands the lesson.
- Ravi lines that sounded like a person: "Six weeks of migration noise. We'd stopped reading the queue properly. I'd stopped." / "Nobody did. Including me."
- Stiffish: "SIEM's on my laptop. Only clean machine in here." fine. "Ravi: Yeah?" / "Tell me." / "What's up?" idle prompts cycle; a bit samey but fine.
- Objective panel after Ravi's sign-off listed 3 open tasks (David, Helen/ICO, map). Clear.

## Part 3: Major Incident Room, David Osei (first senior manager), reload
- David opens with "I want to go through one claim in the safety case with you" and offers "Go on, then." / "Can we skip this? We're short of time." I took Go on. HC-001 question had 3 answers; I chose "It doesn't hold. The claim needs no exception rules, and there were exception rules already." Real reasoning choice (the claim's own wording gives it away). Consequence shown: David says "That's it. The claim was conditional, and the conditions haven't been true for eighteen months."
- David's lines that sounded like a person: "Just don't call it the safety case working." / "I'm not proud of that." / "Then ask yourself what that line would make a nurse do by mistake." Stock: "HC-001, or the form?" idle prompt repeated after every branch. Minor: "I'll check the library." as a choice does not leave the conversation, it loops to the hub (the real exit is "I'll come back."). Mild confusion.
- Reading: David's hub (HC-001, HC-003, dual sign-off, pump use, what if we miss it) was about 12 short NPC turns. Not heavy. I read all of it.
- RELOAD (after the David conversation, as briefed): bootstrap with resume "resume" got the resume prompt; after it I was back in Ward 7 (expected). Objectives panel, notepad (Ravi's signed change form), inventory (pass, notepad) all intact. Open objectives were still the three (David sign-off, Helen ICO, confirm at map). I could carry on. Cost: walk back through two rooms (enter x2). The David hub restarted from "Yeah?"-style opener when I returned, no lost progress seen.
- Drug Library Integrity Terminal (MIR): RUN INTEGRITY VERIFICATION -> 22 PASS, MORPHINE HASH MISMATCH; COMPARE TO BACKUP -> 3 differences (MORPHINE DOSE_MIN 20 vs 0.5, DOSE_MAX 40 vs 4, RATE_MAX 40 vs 4). That matches the 20 mg/hr "library minimum" I met at the Bed 2 pump: good payoff, I felt clever. It then asks for two independent sources: Paper MAR (done, click CONFIRM) and Manufacturer Datasheet (binder on the conference table). Datasheet button says "not yet read ... read it, then come back": clear.

## HANDOVER (I stopped at ~150k tokens, past the 130k brief limit; the run is NOT finished)
- Game 14599, port 3137. Server stopped and sprite restored at the end of this note's run.
- Done: Ward 7 (Sarah, Bed 4, MAR charts, Bed 2 pump set to 2.0 with KEEP MY ENTRY), IT office (Ravi, SIEM 4 CRIT escalated, VPN m.blake flagged, NAS scan requested, Ravi sign-off, change form in notepad), David's safety-case hub (HC-001 answered "doesn't hold"; HC-003 explained), reload test passed, drug library terminal: mismatch found, MAR chart confirmed.
- Not done: read the InfusionGuard binder (`pump_manufacturer_binder`, MIR) then return to the terminal, READ DATASHEET, RESTORE FROM BACKUP (0.5/4/4); David's clinical sign-off ("I need your clinical sign-off"); Helen Carver ICO decision; Dr Hartley and Priya S. (dr_sharma) in MIR; backup console; IG briefing/other MIR reading notes; network map isolation confirm in IT office; debrief and ending. Check whether Sarah wants a report-back on the pump digits.
- Still believe I need to do: all of the above, then pick the isolation/ICO options as a student would (isolate; notify ICO early).
- Not yet scored: fun, pacing, clarity, openness, teaching, debrief, time split, "what I learned", severity table, final message. A fresh agent must start a NEW game (a new Blind run) or continue game 14599 only if the server is restarted on port 3137 and the same id is reused by the orchestrator.

## Interim impressions (for the orchestrator)
- Clarity of goals so far: 5/5 (objectives panel gave me a next step every time; zero lost moments in ~35 min of harness time).
- Reading load so far: light and NPC-voiced; the heaviest read is the MIR document set (not yet opened), and the SIEM/VPN minigames teach by doing.
- Pump library clue chain (Bed 2 pump "library min 20" -> David "what would that line make a nurse do" -> terminal diff) is the strongest teaching beat so far.
- Harness notes (not game findings): the pump canvas column x positions in the brief (480/537/594) did not match a 1400px viewport; real centres were 387/537/688, y as briefed, CONFIRM 539,433, KEEP MY ENTRY about 392,343.

---

## Part 2 (resumed game 14599 on port 3137; run to the debrief and credits)

Resumed with bootstrap `resume:"resume"`. Back in Ward 7 as expected, objectives and inventory intact. No hints from the lab sheet used. Server stopped, sprite restored.

### Timeline, with what I thought the goal was
1. **MIR, binder then terminal.** Goal: second source for the library fix. Read the InfusionGuard binder (DOSE_MIN 0.5, DOSE_MAX 4.0), went back to the terminal, READ DATASHEET, CONFIRM, RESTORE FROM BACKUP. Result screen: "VERIFIED - 23/23 PASS", pump PUMP-W7B2-001 "programmed at the bedside at 07:32", "pushed ... 18:47 on Monday ... No pharmacist approved it ... not an opportunistic side-effect". Strong payoff: it ties my Bed 2 decision to the attack. About 2 min of doing.
2. **David, sign-off.** First opener was a recap ("HC-003 promised that couldn't happen. It did."). "I need your clinical sign-off" answered "Have you looked at what the map says the cut costs? Go and look". The objectives panel did not say that; David did. That was a 1-step detour, 2 minutes, unstuck by his line.
3. **Network map.** Clicked the three "!" markers (SVG, I dispatched DOM clicks on those visible markers because the harness cannot click SVG by text). Each shows "carries / costs / attack vector". The sever button stays locked until you open one; the text says so.
4. **Back to David.** New question "What do the wards lose when we pull that link?" with 4 options. I took "The other wards lose the EHR copy". He signed: "Take it to the network map with Ravi's, and confirm both there."
5. **Helen, ICO.** I read the IG briefing and the ICO deadline note first. Helen argued "contain first, one report that's right". My option text changed once I had read the briefing ("The IG briefing says we report what we've got now, and the rest in phases"), then "Fine. It's in our own briefing." Good: reading is rewarded.
6. **Sever.** Reopened the map: the "reviewed" state had reset, so I had to click a marker again. Confirm dialog showed both authorisations ticked and "CLAIM-HC-007". Toast: task complete and "Authorise Network Isolation" objective complete. Ravi then: "That's us cut. Nothing else crosses from enterprise to clinical." / "Cutting the link doesn't undo anything already pushed to the pumps."
7. **Backup console.** Three sources with a full consequence panel each (NAS 5 h/restore point Sunday 21:00/"only what the scan could find"; Cloud 18 h/Monday 20:00/clean; Tape 3-5 days). Chose Vendor Cloud, because Ravi had said the scan "only finds what we know about" and the attacker had weeks of access. Real choice, none obviously right.
8. **Optional advice tasks.** Helen: "Yes, ask them now" (NCSC), and "Don't pay" (ransom); Hartley: tell patients "Now". Then walked to Ward 7 and told Sarah about the tampering. All ticked. Helen's lines adapted to what I had done ("Cloud restore's running. Eighteen hours" / "The ICO already has our first report").
9. **Debrief with Priya.** She first asked "ready, or something to finish first?" (good warning before the ending). Then a recap of my decisions with a verdict each, and seven questions. Then credits with a clinical outcomes list.

### "Didn't know what to do" moments (part 2)
- David's sign-off needing a trip to the map first: about 2 minutes, objective panel gave no hint, his line did.
- Re-doing the map review after reopening it: about 1 minute, the on-screen text says why.
- None longer. Total lost time in part 2: under 5 minutes.

### Boredom or drag
- None heavy. The longest read was Priya's debrief recap (about 9 turns before her first question). It reads as a person talking and each line carries a verdict, but it is the longest unbroken stretch of the game.
- David's idle prompt "HC-001, or the form?" came back after every branch, even once HC-001 was done. Stock, a little tiring.
- Ravi's idle prompts ("Yeah?" / "Tell me." / "What's up?") are fine but samey.

### Decisions (part 2)
| Decision | Real choice? | Consequence shown? |
|---|---|---|
| David: what do the wards lose | Yes, 4 options, wrong ones plausible (pumps stop running vs keep their library) if you read the map | Yes, he accepts it as a named risk on the form |
| ICO: now or after containment | Yes, Helen argues well against | Yes, Helen, Hartley and Priya all refer to it later |
| Restore source | Yes, the best one | Yes, "eighteen hours" appears in Helen, Priya and the credits |
| NCSC yes / no | Mild | Helen: "Done. They've got our reference." and Priya: "you asked us in directly" |
| Ransom | Weak: pay was never really on offer, "Don't pay" is the textbook answer | Priya adds a risk framing |
| Patients now vs later | Yes | Hartley "It's Article 34", Priya, credits |
| Tell Sarah about the library | Yes (which of six things to say) | Priya blames me for not telling Sarah about the *pump warning* (see below) |

### Dialogue
Sounded like people:
- Helen: "I'd rather send one report that's right." / "Fine. It's in our own briefing." / "Not sent. I won't tell the ICO it's contained until it is."
- Sarah: "From down here, every ward's just joined us on paper." / "I'm the one living with it."
- Priya: "Nobody died today. Some of that was your decisions and some of it was luck." / "They'd noticed, each time. Someone wrote it down and accepted it."
- David: "Last question before I sign."
Stiff or stock:
- "HC-001, or the form?" (repeats).
- Priya's "Right." / "Yes." / "That's it." stacked openers on every verdict; the debrief is a uniform rhythm of verdict then lesson.
- Helen "I've got a minute." / "Briefly, please." are fine.

### Debrief: did each verdict say why?
Mostly yes, and it was the best part of the end.
- Praised with a reason: kept the prescribed rate, HC-001 ("you told David it never held"), two sign-offs ("HC-007 working as it should"), ICO before isolation ("Article 33 done properly"), cloud restore ("You knew that when you chose it").
- Wrong answers explained: I said "a gap nobody had noticed" and got "They'd noticed, each time. Someone wrote it down and accepted it." (I had not read the vendor exception register or the audit follow-up, so I guessed. The correction taught more than reading would have.)
- I picked only the stolen VPN password for "how did they get in?" and got "That's one. The other was a phishing email on a finance PC". I never saw anything about a phishing email on my route, so that question needed evidence I did not have.
- Unfair or unclear:
  - Priya, "you kept the chart's rate. Right, but you didn't tell Sarah." I did tell Sarah the library was tampered with and the morphine minimum was changed; I did not pick "The pump called 2.0 too low. I kept two against its warning." The credits repeat it: "never told Sarah; one confirm was all that stood between her and twenty". "Never told Sarah" reads as untrue to a player who did tell her something. "One confirm was all that stood between" is also unexplained: the pump wanted a confirm, I kept my entry, so what weak call did I make?
  - Priya: "No printouts went out before the link went, so for a while no ward could check an allergy from anything but memory." Nothing I saw offered me a print step. That is blame for an action I never had a prompt for (unless it sat on an object I did not open).
  - "Go with the prescription" as a blanket rule is a bit absolute, since the quiz option was the only reasonable one.

### What I learned (own words, without looking back)
1. In a hospital, the safe choice is not always the secure one: cutting the network protects the wards from the attacker but costs the wards their EHR, so you decide with the people who see that cost, and write the leftover risk down with a name on it.
2. A safety case is only true while its conditions are true. HC-001 had been false for eighteen months and nobody checked it against the network.
3. A control that exists on paper (change authorisation, audit log) does not work if nobody reads the log. The drug library change was logged and nobody looked.
4. When a device and a paper chart disagree and the device might be compromised, trust the chart, then check with a second independent source (chart plus manufacturer datasheet) before you restore.
5. Tell the ICO within 72 hours with what you have and send the rest in phases, and tell patients early when the data may leak. Restoring from a backup is a trade between speed and being sure it is clean.

### Time split (harness time, both parts)
- Part 1 (about 35 min per my notes): about 10 min reading, 25 doing.
- Part 2 (about 40 min): about 12 min reading dialogue and documents (MIR reading 4, Helen/Hartley/David 4, debrief 4), 28 min doing (terminal, map, console, walking between three rooms, optional tasks).
- Overall about 30 percent reading, 70 percent doing.

### Scores (1-5)
- Fun: 4. The SIEM, VPN log, drug library diff and the three-way restore choice are all things to do, and the pump clue chain paid off twice.
- Pacing: 4. No stretch dragged until the debrief recap; walking back and forth between three rooms was the main filler.
- Clarity of goals: 5 for most of the run, 4 overall. The panel always named a place; one gap (David's sign-off needs the map first) and no signpost for printing.
- Openness of decisions: 4. Restore source, ICO and patients were arguable; the ransom and the pump quiz answer were not.
- Teaching: 5. The debrief says why, corrects wrong answers with specific evidence from the game, and links choices to the HC claims.

### Severity table (both parts)
| # | Sev | Finding | Evidence |
|---|---|---|---|
| 1 | Major | Debrief says "you didn't tell Sarah" and the credits say "never told Sarah", though the player told Sarah about the tampered library | Priya's line and credits; I picked "Someone tampered with the pump drug library" but not "The pump called 2.0 too low" |
| 2 | Major | Debrief blames for "no printouts went out before the link went" but nothing I saw offered a print step | Priya's quote; no object or NPC line offered one on my route |
| 3 | Major | "How did they get in?" asks for a phishing email on a finance PC that I never met | Priya: "That's one. The other was a phishing email on a finance PC" |
| 4 | Minor | Credits: "one confirm was all that stood between her and twenty" unexplained; the player did not confirm twenty | Credits line, Okafor row |
| 5 | Minor | David opens "HC-001, or the form?" after HC-001 is finished, and says it again after every branch | Transcript: seen at least 8 times |
| 6 | Minor | Sign-off needs a map review first, not shown on the objectives panel | David: "Go and look, then we'll talk." |
| 7 | Minor | Network map "reviewed" state resets when the map is reopened; sever locked again | Second visit: SEVER disabled until a marker was clicked |
| 8 | Minor | "I'll check the library." choice with David loops to the hub, not out (part 1) | Part 1 note |
| 9 | Minor | The brief said the NCSC/ransom/Hartley optional tasks should stay hidden until the sever; they were listed on the panel before the sever, under "Restore Safe Clinical Operations", and "Tell Sarah..." too | Panel read before sever |
| 10 | Minor | Sarah's hub answer to the pump (part 1): "If that pump argues with the chart, don't argue back. Keep your entry." leaves no real choice at the pump | Part 1 note |
| 11 | Minor | Ransom advice is not a real decision (paying is never offered with weight) | Helen's three options |

Not findings: the 503 on /tts (keyless), the Mission Brief and start-room after reload, my harness DOM clicks on the map's SVG "!" markers, the `converse` helper repeating a choice until exhausted.

Barks: the fetch wrapper logged POSTs to `/break_escape/games/14599/tts` with each NPC line, so voice requests fired for every line I heard (503 expected).
