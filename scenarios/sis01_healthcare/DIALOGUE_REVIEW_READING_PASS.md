# sis01 reading pass: dialogue review (new and changed lines)

Scope: lines in `tmp/handover/sis01_reading/revoice_sharma.md` and `revoice_npcs.md`, the ink diff `27d19742a..HEAD`, and the new spoken bark in `scenario.json.erb`. Unchanged lines are only cited where a new line sits badly next to them. Line numbers are HEAD of `sis01-reading` (b0450b167).

## Step 1: mechanical checks

- **Compile:** all 11 ink files compile cleanly (inklecate into a scratch folder, so the tracked `.json` files were not touched). No loose-end warnings.
- **Validator, dialogue side:** "All ink files valid". No speaker, `#give_item`, choice-phrasing or ink-hazard findings. Not dialogue findings: three unread globals (`sharma_visible`, `ravi_siem_briefed`, `ravi_vpn_briefed`) and the onceOnly overlap warnings.
- **Side effect:** the validator regenerated `dungeon_graph.md` and `dungeon_graph.html`. They were stale against the committed scenario (19 tasks now, not 18; ICO advisory moved to the isolation aim). Left as regenerated and not staged. The orchestrator decides whether to keep them.
- **dialoguelint:** zero hits on every rule. Max line length is 30 words (npc_sharma).
- **loopcheck** (`start`, the declared currentKnot for all eight changed NPCs): no runtime errors. Priya reaches a clean end, as a debrief should. The others loop as hubs.
- **tagdiff:** "structure unchanged" on all files. It diffs against HEAD, so it says nothing about this pass. Structure was compared by reading the diff: no tags were lost.
- **Housekeeping:** `npc_sarah.ink:40` `VAR topic_ransomware` is dead now that the monitoring-station topic is gone.

## Voices across the set

| Speaker | Voice as written now | Distinct? |
|---|---|---|
| Ravi Anand | Exhausted, clipped, drops articles ("SIEM's on my laptop. Only clean machine in here."), blames himself | Yes, the strongest gain in the pass |
| Helen Carver | Brisk executive, Board-facing ("My view?", "The Board's waiting on me") | Yes. Some of her shortened lines ("Last rehearsal was nineteen months ago.") drift towards Ravi's clipped style |
| David Osei | Procedural and conditional ("Provided I can be reached"), echoes the safety case's "provided that" | Yes. On the bypass route he shares "It's going in the review" with Ravi |
| Dr Fiona Hartley | Formal, upper register ("I'd value your view", "That's rather the problem") | Yes |
| Sarah Mitchell | Direct, gives orders, "I've no one free" | Yes |
| Hamza Iqbal | Dry and practical ("I've six charts to get through") | Yes |
| Mrs Kowalski | Warm and wry ("Wait till my daughter hears", "love") | Yes, and better than before |
| Priya S. | Calm assessor, but the verdicts now run on a fixed template ("…was the stronger call", "…a trade you can defend") | **No.** She sounds like a rubric being read out, which is the "AI generated" feel the pass set out to remove |

Mannerism notes for the concision check: Ravi's terseness is deliberate, so P9 does not apply to him. Hartley's formality is deliberate, so P3 is skipped for her. Everyone else gets the full check.

## Findings

### Blockers

None. Nothing breaks play, and every line is speakable.

### Major

**MJ1. Priya's verdict template.** `npc_sharma.ink:81, 94, 96, 99, 205, 241, 254, 271, 277, 304` ("the stronger call", 10 times counting the intro) and `:273, 275, 279, 306, 364, 366, 368` ("a trade you can defend", 7 times). One playthrough hears 5 to 8 of these. The phrase tells the student which bucket a decision is in, but too often it stands in for the reason. Fix: keep the intro framing once (:81), drop the label from most verdicts, and end each one on its reason. Use "stronger call" no more than twice in a run. Replacements for the worst cases follow in MJ2, MJ3 and the minors.

**MJ2. A death followed by "the stronger call", with no why.** `npc_sharma.ink:94` and `:96`. "Mr Ahmed died … Escalating him at half seven was the stronger call." The rubric phrase is too light for a death, and the reason (his obs were borderline at 06:30 on the handover) is missing.
- :94, replace with: `Priya S.: Mr Ahmed died of an arrhythmia nobody at the desk could see. Sarah was told "soon", so the ward planned around monitors that weren't coming back. He needed escalating at half seven.`
- :96, replace with: `Priya S.: Mr Ahmed died of an arrhythmia nobody at the desk could see. His obs were borderline at half six. He needed escalating at half seven, monitors or not.`

**MJ3. "Saying hours from the start" doesn't parse on first reading.** `npc_sharma.ink:99`. Replace with: `Priya S.: Mr Ahmed was escalated in the end, but "soon" cost him time. If Sarah had heard "hours" at half seven, she'd have called outreach then.`

**MJ4. Aphorism in the new SIEM-miss lines.** `npc_sharma.ink:332`. "An alert nobody passes on is no alert at all." This is exactly the tell the pass removes elsewhere. Replace :331–332 with one line: `Priya S.: The SIEM had the alerts that mattered, and nobody passed them on before the clock ran out. That's how it was missed yesterday morning too.`

**MJ5. Priya's long run without a choice (P5, strong).** `npc_sharma.ink:356–394`. After the risk question the player can hear up to 9 lines in a row (:356, :360, one console line, :372, :375 or :377, then :392–394) before the closing choice. Students said the reading was too long, and this is the longest stretch. Suggested cuts:
- Cut :360 (the pump-console verdict that follows carries the point).
- Merge :372 with the branch line, e.g. `Priya S.: Isolation was the same kind of call. The printouts and phone checks cut the risk, and Dr Hartley put her name to what was left.`
- Fold :392 into :393: `Priya S.: One last thing. Almost everything that failed today was known before Monday: the segmentation gap, the vendor VPN, the overdue rehearsal.` (Use a full stop instead of the colon if TTS punctuation matters.)

**MJ6. Ravi doesn't answer "What does isolating actually do?"** `npc_ravi.ink:268–270`. The player asks, and Ravi says "It's all on that map. Ask David what the wards lose." The removed lines were the only spoken explanation in Ravi's room, and Priya's `:211` ("takes the EHR copy off every ward") assumes the player heard one. Replace :270 with: `Ravi Anand: It cuts enterprise off from clinical, so nothing new reaches the pumps. It also takes the pump console and the EHR copy off every ward. Ask David what that costs them.`

**MJ7. Hartley doesn't answer "What data are we responsible for?"** `npc_hartley.ink:242` leads into `:64`, "The ICO will ask whether it was taken, or only locked." The answer was the removed line. Replace :64 with: `Dr Fiona Hartley: Diagnoses, medicines and next of kin, for half a million patients. The ICO will ask whether it was taken, or only locked.` (This repeats "half a million" from her opener at :51. Either keep it as the direct answer or drop it from :51.)

**MJ8. "Seventy-two hours from twenty to eleven" sounds like a range.** `npc_helen.ink:72`. Read aloud, "from twenty to eleven" sounds like twenty-to-eleven as a span. Replace with: `Helen Carver: The ICO's next. We have seventy-two hours from when the on-call manager heard, at twenty to eleven on Monday night.`

**MJ9. Ravi's SIEM-miss bark.** `scenario.json.erb:1893`. "Four were real. Encoded PowerShell, the LSASS read, the SMB write burst, RDP across zones. Run the console again."
- "Four were real" has no antecedent. A bark arrives cold.
- "LSASS" is ambiguous for TTS: it may be spelled out letter by letter or said as one word. Listen to the clip before accepting it.
- "the SMB write burst" is a written noun stack.
- Replace with: `You've run out of time, and four of those alerts were the attack. The encoded PowerShell, the LSASS memory read, the burst of SMB writes, and RDP across zones. Run it again.`

(The bark names the answers. That is a design decision under D173 and is not judged here.)

### Minor

| # | file:line | Finding | Proposed line |
|---|---|---|---|
| mn1 | npc_sharma.ink:81 | Announces the verdict scheme (P10). Fine once, but it makes MJ1 worse | `Priya S.: For each decision I'll tell you how it went and why. Patients first.` |
| mn2 | npc_sharma.ink:112 | Two "and"s make the line hard to say | `Priya S.: Ms Okafor got the wrong rate, and she had naloxone because someone raised the alarm. That alarm was the last check left.` |
| mn3 | npc_sharma.ink:114 | No verdict and no why (the "click through" point was cut) | `Priya S.: Ms Okafor got the wrong rate and needed naloxone. The pump asked if it matched the chart, and nobody checked the chart before saying yes.` |
| mn4 | npc_sharma.ink:167 | "depended on no dual-homed PCs" is awkward | `Priya S.: HC-001 never held. It needed no dual-homed PCs and no exception rules, and both had been there eighteen months. Ward 7 was never even on the new VLAN.` |
| mn5 | npc_sharma.ink:179 | "it sat unread": unclear what "it" refers to | `…no pharmacist's sign-off, and the change sat unread in the audit log.` |
| mn6 | npc_sharma.ink:205 | "waiting for it was the stronger call" gives no reason | `…but the sign-off was the safety control. Without David, nobody checked which links the wards still needed.` |
| mn7 | npc_sharma.ink:241 | "an hour earlier" is invented precision | `…but Article 33 doesn't wait for "contained". What you knew before the isolation was enough to send.` |
| mn8 | npc_sharma.ink:275 | "with your eyes open" is a cliché | `Priya S.: Cloud restore after isolation. Clean, at the cost of eighteen hours on paper, and you knew that when you chose it.` |
| mn9 | npc_sharma.ink:293 | Comma splice. Reads badly and is hard to deliver | `Priya S.: That counts. Tape loses Monday's records. But the bigger question today was whether the copy was clean.` |
| mn10 | npc_sharma.ink:306 → :310 | "wouldn't have got a monitor back faster", then :310 says it again (P2) | `Priya S.: You left the ransom to the Board, with the costs in front of them. That's their call to own, and you gave them what they needed.` |
| mn11 | npc_sharma.ink:366 | The reason went with the cut: the restore doesn't touch the library. If the library was restored later, "the bad library" is wrong | `Priya S.: You backed Helen on the pump console. Paper's a risk too, but the restore doesn't touch the library, so the console could have pushed a bad one straight back out.` |
| mn12 | npc_sharma.ink:368 | Three clauses piled up | `Priya S.: You offered a console with library pushes switched off. That's less risk, once someone proves the pushes really are off.` |
| mn13 | npc_ravi.ink:90 | Repeats the bark that comes just before it (`scenario.json.erb:1884`, "That needed IT and clinical sign-off") | `Ravi Anand: You needed David as well as me. It's in the procedure.` |
| mn14 | npc_ravi.ink:99 | "And the map should've stopped you" is unclear: is the map supposed to block the cut? | `Ravi Anand: Then that's a training gap. The map tells you to get both sign-offs first.` |
| mn15 | npc_ravi.ink:102 | "Process, not blame." A neat antithesis slogan | `Ravi Anand: It's going in the review, as a gap in the procedure. Not against you.` |
| mn16 | npc_ravi.ink:102 and npc_david.ink:85, :91 | A player who bypassed hears "It's going in the review" from both men | Give David: `David Osei: Half a process. I'm writing it up.` |
| mn17 | npc_ravi.ink:118, :254–255, npc_sharma.ink:332 | "This is how it was missed yesterday" is told three times (P2, mild). Keep Ravi's :254–255 confession | Ravi :118: `Ravi Anand: Most of it's migration noise. Look for anything that only makes sense if someone's moving through on purpose.` |
| mn18 | npc_david.ink:63 | He asks both questions up front, then asks the second again at :187. The reply "Go on, then." doesn't fit after questions he has already asked | `David Osei: Before I sign anything, I want you to look at one claim with me. HC-001.` |
| mn19 | npc_david.ink:97 | "Provided I can be reached" sounds like a way out | `David Osei: Anything touching clinical systems comes past me first. I'm one phone call away.` |
| mn20 | npc_helen.ink:113 | "missed it": what did she miss? | `Helen Carver: I waited for "contained" and missed the deadline. It goes now, late, with the reasons in writing.` |
| mn21 | npc_helen.ink:213–214 | "console" twice in two lines, and the answer to "How do we get the EHR back?" is curt | `Helen Carver: From one of three backups. The console by the command board has the status report for each.` |
| mn22 | npc_helen.ink:370 vs :214 | "Every hour on paper is a risk too" is said twice by Helen (P2, mild). Keep :370, because David's choice at npc_david.ink:268 quotes it | Cut the second sentence of :214 |
| mn23 | npc_pharmacist.ink:102 | "I'd still rather that than guess": rather what than guess what? | `Hamza Iqbal: It is. I'll take slow over one wrong keystroke on morphine.` |
| mn24 | npc_pharmacist.ink:58 | "Whoever did that knows how wards work." stops before the point (the warning fatigue) | `Hamza Iqbal: Whoever did that knows how wards work. Nurses clear that warning forty times a shift.` (Or accept it: Priya :126 carries the point.) |
| mn25 | npc_bed5_patient.ink:103–104 | She asks "Someone got into it from outside?" and the only answer ignores the question | Choice: `[Yes, someone outside changed it. By hand is safer for now.]` |
| mn26 | npc_bed5_patient.ink:62, :104 | Both knots are now single-option menus. Fine for a patient, but no choice is being made | Accept, or turn them into a plain line and back to the hub |
| mn27 | npc_sarah.ink:313 | "read it out to me first": "it" is vague after a branch about a pump warning | `Sarah Mitchell: Next time, read me the rate before you start it.` |
| mn28 | scenario.json.erb credits (ransom `board` reason) | Written, not spoken: "the Board owns the call, with each cost in front of it" just repeats the left-hand side | `…; the Board owns a risk this size, and it decided with the costs laid out` |

### What works (keep)

- Ravi's opener and bypass replies (:69–70, :92–93) are tired, specific and his own.
- Mrs Kowalski's trims: "Wait till my daughter hears." and "Slow's fine. I'm not going anywhere." are characterful and short.
- Helen's helen_persuaded split (:158–162) credits whichever evidence the player used. It is a real consequence, written in her voice.
- Priya's hc001_owner verdicts (:149–153), recovery_trade (:291) and risk_review (:350–352) give their reasons cleanly. "none of them was both" is good.
- Sarah's "Then the pump did its job and we didn't." works better without the moral that followed it.
- Choices still matter. Every stance variable the debrief reads (`hc001_verdict`, `ransom_advice`, `pump_console_advice`, `patient_disclosure`, `backup_recovery_source`, ICO timing) still gets its own verdict line. No choice was flattened.

## Concision (2l) counts

- P1 0. P2 5 mild (mn10, mn13, mn16, mn17, mn22). P3 0. P4 1 strong (MJ4). P5 1 strong (MJ5). P8 2 mild (mn8, mn15). P9 0 (Ravi is exempt as a mannerism). P10 1 mild (mn1). P13: none on the new lines.
- Repeated facts across NPCs: "missed yesterday" (3 tellings), "IT and clinical sign-off" (Ravi's bark, Ravi :90, David :80, David :367).
- Mannerism speakers skipped: Ravi (terse), Hartley (formal).

## Worst ten lines

1. `npc_sharma.ink:96` "…Escalating him at half seven was the stronger call." (MJ2)
2. `npc_sharma.ink:332` "An alert nobody passes on is no alert at all." (MJ4)
3. `npc_ravi.ink:270` "It's all on that map. Ask David what the wards lose when we do it." (MJ6)
4. `npc_hartley.ink:64` the reply to "What data are we responsible for?" (MJ7)
5. `scenario.json.erb:1893` "Four were real. Encoded PowerShell, the LSASS read…" (MJ9)
6. `npc_sharma.ink:99` "Saying hours from the start was the stronger call." (MJ3)
7. `npc_helen.ink:72` "Seventy-two hours from twenty to eleven on Monday night…" (MJ8)
8. `npc_sharma.ink:94` "Sarah was told "soon", when escalating him early was the stronger call." (MJ2)
9. `npc_sharma.ink:241` "Sending it an hour earlier was the stronger call." (mn7)
10. `npc_pharmacist.ink:102` "It is. I'd still rather that than guess." (mn23)

## Severity table

| Severity | Count |
|---|---|
| Blocker | 0 |
| Major | 9 |
| Minor | 28 |

## Verdict

**Revise first.** Nothing is broken, and most of the pass is a clear gain: shorter, more in character, fewer morals. But nine majors fall on lines that have not been voiced yet, so fixing them now costs nothing. Two of them are choices that no longer get an answer (MJ6, MJ7). The biggest one, Priya's verdict template (MJ1, MJ2), works against both aims of the pass: it reads as generated, and it often gives a label where the student asked for a reason. After the majors are fixed, a delta review of only the replaced lines is enough. The minors can go in the same edit or be accepted.
