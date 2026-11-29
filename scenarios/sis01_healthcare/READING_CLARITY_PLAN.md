# sis01 Northgate General: reading and clarity plan

Status: plan only. Nothing in the scenario, ink or engine has changed.

## 0. Why this pass

sis01 is a Security-Informed Safety serious game: education first, no VMs, no combat. Its aim is arguable decisions, professional voices that sound like the job, facts that match `information_pack.md`, and a debrief that gives students something to reflect on.

A real cohort left 20 comments. About 15 were positive. Of the rest, 7 found the objectives or in-game instructions hard to follow, 4 said there was too much reading, 2 wanted to know why an answer was right or wrong, and 2 found the NPC dialogue confusing or AI-sounding.

This pass cuts reading and fixes clarity without losing a learning outcome. Every CyBOK topic in `mission.json`, every lab sheet reflection question's moment in play, all seven branches (`bed4_escalated_early`, `bed4_missed`, `drug_tamper_caught`, `drug_tamper_missed`, `ico_notified_early`, `ico_notified_after_isolation`, `ico_deadline_missed`) and every decision point stay. Section 6 maps each question and topic to the line that teaches it after the cuts.

There is no word target. The cuts are the ones that remove a repeated telling, a recap or boilerplate; the result is about a fifth less reading (20.6% on all branches, 19% on a thorough run) and about half on the debrief (section 1.2). The plan's own cuts stop there. A deeper tier, some of which would remove a lab sheet question's moment in play, is a separate user decision (D7).

## 1. Reading audit

### 1.1 Method

Three scripts produce every figure in this plan. They are kept in `tmp/handover/sis01_reading/` (gitignored) and write their output beside themselves; the builder commits them under `tools/reading_count/` with the build so the after-count can be rerun.

- `ink_count.py`: displayed words per knot over the 11 `.ink` files, all branches. Speaker lines and choice text are counted; code, tags, conditions and comments are not.
- `pathcount.mjs`: runs the compiled ink with inkjs (loaded as `reopencheck.mjs` loads it). Each NPC is played twice, once with every global at its default (the first visit) and once with the strongest run's end state (isolated with both signatures, HC-001 judged invalid, ICO told early, cloud restore, "don't pay", pump held). The end state also sets `helen_met`, `david_met`, `ravi_met` and `hartley_met`, so no introduction is counted twice. At every menu it takes the first option not yet taken, so it tries each option once: a thorough player. Choice text is counted each time a menu is shown, because the player reads it again. The debrief is played once, in the end state.
- `walk.py`: every player-visible string in the rendered scenario (`sis01.json` rendered from the ERB): document `text`, observations and their variants, barks, minigame data. The hidden `puzzle_graph_*` labels (about 37 words nobody sees) are skipped, and each string falls in exactly one category: observations with variants 1,040, document text 1,959, barks 435, minigame and other 1,365. Objectives, the brief and the credits are counted from the same JSON; the credits on one run are those whose `condition` is true in the strongest end state.

The Bed 2 and Bed 4 patients and the patrol nurse open on state knots rather than `start`, so `pathcount.mjs` skips them (Mrs Kowalski at Bed 5 is played, and her cuts count on the run); their all-branch speech total is 529 and one run meets one state each, about 150 words. Minigame chrome written in engine JS (the 24 SIEM alerts, log filter rows) is out of scope: it is shared engine content and part of the puzzle. Reading speed for the time figures is 200 words a minute.

### 1.2 Totals

Before is measured. After is the before figure less the per-change counts in section 5; on a thorough run, about 70% of each hub cut falls on the path (the rest is in options a thorough player still skips on one of the two visits). The builder reruns `pathcount.mjs` and `walk.py` on the built files and records the real after figure.

| Source | All branches before | After | One thorough run before | After |
|---|---|---|---|---|
| Debrief (Priya), speech and choices | 2,649 | about 1,420 | 1,250 (980 + 270) | about 660 |
| Other ink speech | 6,564 | about 5,630 | 3,974 | about 3,360 |
| Other ink choice text (as shown) | 1,163 | about 990 | 2,232 | about 2,070 |
| Scenario strings: documents, observations, barks, minigame screens | 4,799 | about 3,705 | about 4,260 | about 3,270 |
| Objectives, brief, credits | 1,010 | about 1,103 | 548 | about 580 |
| **Total** | **16,185** | **about 12,850 (−20.6%)** | **about 12,260** | **about 9,940 (−19%)** |

Notes on the run column. The thorough run tries every hub option once, so it is an upper figure for a single run; a student who goes straight for the tasks reads less, and the cuts fall on that student's path in about the same proportion. The "about 4,260" scenario figure is the all-branch 4,799 less the alternatives one run cannot see (observation and text variants, two of the three restore outcome sets, the "at risk" fleet outcome, and the barks for branches not taken).

At 200 words a minute the thorough run's speech and documents (about 9,760 words, menus aside) take about 49 minutes of a 75-minute mission, which matches the comments. After the cuts (about 7,725 words) that is about 39 minutes. The debrief, read in one sitting at the end, drops from about six minutes to a little over three.

### 1.3 Largest blocks

Ink, all branches (file:line is the knot start):

| Knot | Words | Notes |
|---|---|---|
| `npc_sharma.ink` (all) | 2,649 | Debrief. 1,250 on the scripted run, in one sitting, at the end |
| `npc_sharma.ink:89` patient_outcomes | 435 | Two patients, five pump branches, then a quiz |
| `npc_sharma.ink:352` risk_review | 383 | Quiz, ALARP, pump console recap, residual risk recap: four topics |
| `npc_sharma.ink:238` regulatory | 251 | ICO, NIS, NCSC and Article 34 recaps |
| `npc_sharma.ink:204` isolation_review | 234 | |
| `npc_sarah.ink:260` hub | 579 | Twelve options, most short; fine as a hub |
| `npc_helen.ink:59` start | 180 | Introduces Helen, NIS, the ICO clock and her view in one go |
| `npc_sarah.ink:166` post_drug_tamper | 180 | |
| `npc_david.ink:108` safety_case_hc001 | 166 | Core decision; keep |
| `npc_helen.ink:315` post_backup | 160 | |
| `npc_david.ink:189` isolation_cost / `:236` safety_case_hc003 | 160 each | Core decisions; keep |
| `npc_ravi.ink:40` start | 158 | |
| `npc_sarah.ink:53` arrival_briefing | 155 | Already cut once; keep |
| `npc_helen.ink:361` post_drug_tamper | 130 | |
| `npc_pharmacist.ink:54` arrival_choices | 200 | Repeats Sarah's pump rule |

Documents (`scenario.json.erb`):

| Object | Line | Words | Notes |
|---|---|---|---|
| ICO notification tablet | 2856 | 217 + 32 obs | The HUD clock and how fast it runs, the law, the fine, a checklist, NIS and NCSC, Art. 33(3), and a note on encryption |
| Safety Case Extract | 2886 | 195 + 21 | Three claims in full; David reads HC-001 aloud anyway |
| Backup Status Report (inside the console) | 2630 | 165 + 34 | Says what the three console sources already say |
| Clinical sign-off form (David's notes item) | 2198 | 144 + 19 | Form boilerplate nobody needs to read |
| IT change form (Ravi's notes item) | 1759 | 106 + 15 | Same |
| Incident Timeline (draft) | 2133 | 125 + 15 | Overlaps the VPN printout and the command board |
| Nursing Handover Notes | 1531 | 124 + 8 | Useful; overlaps Sarah's briefing |
| Internal Audit Follow-Up | 2904 | 121 + 22 | Overlaps the exception register and Priya's closing |
| IG Breach Briefing | 2874 | 100 + 20 | Needed: reading it sets `ico_guidance_read` |
| Exception Register | 2895 | 91 + 19 | |
| Bed 4 monitor, all states | `bed4_monitor` | 266 | Long observations on top of the screen text |

Observations: many run 25–50 words and describe what the art already shows (`bed4_monitor` 49, `command_board` 53, `ward_monitoring_station` 42, `it_security_office` infected workstation 37).

### 1.4 The same fact, told many times

These are the main source of the cut. Each row lists every place the player can meet the fact.

| Fact | Where it is told | Count |
|---|---|---|
| Isolation needs both Ravi's and David's sign-off (HC-007) | Ravi start option 2, Ravi "What does isolating do", David hub "How does the dual sign-off work", Helen `safety_case_hc007` + `hc007_choices`, Safety Case Extract, map `severReadyHint`, objective tasks | 7 |
| If the pump disagrees with the chart, keep the chart and ring pharmacy | Sarah `post_drug_tamper`, Sarah hub "Bed 2's infusion", Hamza `arrival_choices` (twice), Hamza hub (twice), binder, MAR chart note, Amy | 8 |
| ICO 72 hours run from awareness, not containment | Helen start, Hartley `disclosure_law`, Hartley `ico_timing`, ICO tablet, IG briefing, Hartley sign-offs, Helen sign-offs | 7 |
| Contractor account had no MFA, accepted on the register | VPN printout, timeline, Ravi `vpn_briefing`, Ravi hub MFA answer, Ravi bark, Priya `root_cause` | 6 |
| Vendor VPN exception is overdue for review | Exception register, Helen hub, David `hc001_questions`, Priya `root_cause`, Priya `risk_review`, audit note | 6 |
| Ward 7 never moved to the new VLAN | David `hc001_verdict_given`, Ravi `post_isolation` (cut, C34a), Priya `hc001_valid`, safety case evidence line | 4 (3 after) |
| Restore source trade-offs (NAS fast, cloud slow, tape days) | Console sources, console post-it, Backup Status Report, Helen `backup_advisory`, Helen `post_backup`, Priya `recovery` + `recovery_trade` | 7 |
| What isolation costs the wards | Map rule consequences, map default and sever consequences, Ravi "What does isolating do", Hartley `isolation_concern`, David `isolation_cost` | 5 |

Rule for the rewrite: **one owner per fact, plus at most one reminder where the player acts on it.** The owners are in section 5.

### 1.5 Exposition no decision needs

- Self-introductions that state a job description: David "My job is to stop cyber incidents turning into clinical ones" (`npc_david.ink:54`), Hartley "I speak for patients' confidentiality…" (`npc_hartley.ink:45`).
- Form boilerplate in the two signed forms (250 words). Students need to know they hold two signed forms, not the change reference and risk classification.
- Priya's recaps of facts the player already got back in play (NIS report "on time" at `npc_sharma.ink:252`, HC-007 rehearsal, the recovery source restated after Helen restated it).
- Optional patient chatter in Mrs Kowalski's `start` and `monitoring_discussed` (175 words) that leads to no decision. Her Bed 2 warning is the part that matters.

### 1.6 Monologues before the player can act

- Helen `start` (`npc_helen.ink:59`): five lines before the first choice, mixing the NIS report, the ICO clock and her containment view.
- Priya `main_debrief` to the first question: about 150 to 200 words of outcomes before the player says anything.
- Ravi `start` (`npc_ravi.ink:40`): three lines, then a three-line answer, then the SIEM briefing (three more) with no break.
- David `start` plus `safety_case_hc001`: five lines plus a narrator line before the HC-001 question.

## 2. Objectives and instructions

### 2.1 Trace

The objective panel shows five aims in order. The problems a player meets:

1. **Assess Ward 7.** The description says "The monitoring station shows what the ward has lost", which is not an instruction. Two optional tasks (`check_monitoring_station`, `bed4_estimate`) and one required (`collect_mar_charts`) sit side by side, and the Bed 4 estimate, the first real decision, is optional and worded as a chore. The pump task is optional, but Ms Okafor dies or suffers if it is ignored. Players cannot tell what matters.
2. **Investigate the Attack.** "Identify the VPN credential anomaly" uses a term the player has not met. Neither the SIEM task nor the VPN task says where the console or log terminal is.
3. **Authorise Network Isolation.** The description says "Get both signed change forms" but the tasks call them "sign-off". David's task does not hint that he will ask about HC-001 and the cost of the cut, so a player who goes to him for a signature is surprised by a quiz. The SEVER button can still be pressed without the forms (open item in `TODO.md:160-178`), which contradicts the objective.
4. **Restore Safe Clinical Operations.** Four things in one aim: restore, drug library, ICO, NCSC. Helen does offer early ICO notice in her first conversation while the network is still up (`npc_helen.ink:74-89`), and she is in the incident room the player visits for David. What the panel gets wrong is that it never sends the player to her during aim 3: the ICO task only appears once the network is cut, so a player who follows the panel has no reason to talk to Helen before the cut, which is when early notice is on offer. The risk is medium, not high: saved games keep their old panel.
5. **NCSC Debrief.** Clear.

Also: Hartley's patient disclosure decision and Helen's ransom question are scored in the debrief and credits but appear in no objective. Students who skip them lose part of the debrief's feedback without knowing they missed anything.

How the server treats these changes. A game's `scenario_data` (objectives, tasks, eventMappings) is rendered once, when the game is created (`game.rb:49`), so games already in progress keep the old panel. Ink is read from the current files. Aim completion ignores optional tasks when an aim has a required one (`game.rb:7643-7650`), so a required task that never completes and is never skipped holds its aim open for ever. Every required task below therefore has a completion or a skip on every branch.

### 2.2 Proposed wording

Short titles with a place, and descriptions that say why in one sentence. Words before → after: about 245 → 260; the text grows a little, because titles now say where to go.

| Aim / task | Now | Proposed |
|---|---|---|
| assess_ward desc | Speak to the charge nurse and collect the paper medication charts. The monitoring station shows what the ward has lost. | Ward 7 has lost its central monitors. Find out which patients are at risk and what Sarah needs from you. |
| check_monitoring_station | Check the ward monitoring station | Remove the task and the station's `completesTaskOnOpen` (`scenario.json.erb:1432`). The station keeps its observation and `onRead` |
| bed4_estimate | Tell Sarah when the monitors will be back (Bed 4) | **Required:** "Look at Bed 4's monitor, then tell Sarah when the monitors will be back". It keeps the old task's plain question, sends the player to the evidence first and gives no answer away. (Sarah's briefing ends "look at Bed 4's monitor and come back to me", `npc_sarah.ink:66`; she asks "Minutes, or hours?" only later, in `bed4_options`, `:115`.) On the `bed4_missed` branch the task is skipped by two new mappings (section 5.5) |
| pump_dose_check | Set Bed 2's morphine infusion from the paper chart | Stays **optional**: "Set Bed 2's morphine from her paper chart (Sarah has no one free)". It has a branch where nothing is ever set, so no global exists to skip it on |
| investigate_attack desc | Talk to Ravi Anand for a briefing, triage the SIEM alerts, identify the VPN credential anomaly, then report back. | Find how the attackers got in. Ravi needs evidence before he will sign an isolation. |
| collect_mar_charts (required) | Collect the paper medication charts | Collect the paper drug charts (Sarah's desk drawer). The new aim description no longer mentions the charts, and Sarah names the drawer only in optional hub answers (`npc_sarah.ink:212,355,363`) |
| Ravi briefing task | Get a briefing from Ravi Anand (IT Security) | Get a briefing from Ravi Anand (IT Security office, your pass opens it). Matches Sarah (`npc_sarah.ink:356`) |
| access_siem | Triage alerts on the SIEM console | Escalate the real attack alerts (SIEM laptop, IT office) |
| vpn_anomaly | Identify the VPN credential anomaly | Find the suspicious VPN login (log terminal, IT office) |
| authorise_isolation desc | Get both signed change forms and confirm the isolation at the network map. | If the SEVER bypass is closed (D4): "Cutting the network is a safety decision. IT and clinical must both sign before anyone cuts it. Helen also needs a decision on the ICO." If it stays: "Cutting the network is a safety decision. IT and clinical should both sign before anyone cuts it. Helen also needs a decision on the ICO." |
| map task (aim 3) | Confirm the isolation at the network map | Confirm the isolation at the network map (IT office). The map is the `network_map_screen` object in `it_security_office` |
| david_safety_case | Get Clinical Engineering sign-off (David Osei, Major Incident Room) | Check the safety case with David Osei, then get his sign-off (incident room) |
| helen_ico_advisory | In aim 4, required | Moves to aim 3, stays **required**, and is listed before the map task so the panel reads as "decide this before you cut": "Decide with Helen when the ICO hears (incident room)". The title is neutral, so it does not give the answer away |
| restore_operations desc | Start the recovery, verify the drug library, and get the ICO notified within 72 hours. Asking the NCSC for help is optional. | Bring systems back without bringing the attacker back, and make sure the pumps are safe. |
| restore task (aim 4) | Initiate backup recovery | Choose a restore source at the backup console (incident room). The console is the `backup_console` object in `major_incident_room`; Helen points to it only in optional answers (`npc_helen.ink:83,301,409`) |
| new optional tasks in aim 4 | — | `advise_helen_ransom`: "Advise Helen on the ransom (Board at nine)", and `tell_hartley_disclosure`: "Tell Dr Hartley when patients should hear". Both complete through new eventMappings guarded on `network_isolated`, not ink tags, so they cannot reveal aim 4 early (section 5.5) |

Why the ICO task can be required in aim 3: every branch completes or skips it. Helen sends early (`npc_helen.ink:165`), after isolation (`:173`) or late (`:116`), but the late send happens only if the player talks to her after the deadline, and a player who never does would leave aim 3 open at the debrief. A new Sarah mapping on `debrief_started` skips the task when `ico_notified` is still false (section 5.5). `debrief_started` is set both by the normal path and by Sarah's relay when `ico_deadline_missed` fires (`scenario.json.erb:921-925`), so it covers the deadline-missed branch and the player who reaches the debrief with the ICO still unsent. A skipped task can still be completed later, so Helen's late send still ticks it. Aim 4 opens regardless, through Sarah's relay on `network_isolated` (`scenario.json.erb:831-836`), so the isolation aim waiting on the ICO on the after-isolation branch does not block the player. On the contain-first branch the task stays open after the SEVER, which is right: Helen says "Isolate the network, then come back and I'll send it" (`npc_helen.ink:150`).

Moving the task also fixes a leak. Today an early ICO notice completes a task in aim 4 while aim 4 is still locked, and completing a task in a locked aim reveals it (`objectives-manager.js:995`, `:1154-1165`). In aim 3 the early notice shows only the sign-off tasks.

### 2.3 Staging and hints

- Ravi's sign-off reply already lists what is missing. Keep it.
- David's new opener sits after his `{network_isolated or drug_library_compromised}` divert (`npc_david.ink:59-64`), so a late visit after a bypass or a found tamper does not hear it. It promises nothing, because he also gates on the SIEM (`:177-179`): "Before I sign anything, two questions. Does HC-001 still hold, and what do the wards lose if you cut?" It replaces his two-line safety case preamble.
- The SEVER bypass is the user's call (D4): the bypass branch (`bypassed_isolation` in Ravi and David, `network_isolation_authorised` false in the credits) is a teaching branch today. The aim description follows the decision (table above). If the bypass stays, two other lines that state the rule as fact are softened with it: David's "If Ravi and I haven't both signed, nobody cuts anything" in the `topic_dual_auth` answer (`npc_david.ink:371`) and the map's `severReadyHint`, which says SEVER checks for both signed forms although `_confirmSever` sets `network_isolated` whatever it finds (`network-segmentation-map-minigame.js:292-317`).
- A player who has not told Sarah when the monitors will be back sees "Assess Ward 7" stay open until Sarah hears an answer or Mr Ahmed dies, up to 22 minutes later (`scenario.json.erb:658-665`). That is intended nagging. "Investigate the Attack" unlocks only when "Assess Ward 7" completes (`aimCompleted: assess_ward`), so aim 2 stays hidden until then, or until Ravi's briefing completes a task in it and reveals it. A player who talks to Ravi first sees aim 2 appear part-way through aim 1.
- The lab sheet's hint stages (`#hints-ravi-signoff`, `#hints-hc001`, `#hints-isolation`) compensate for the objective gaps above. Once the objectives are fixed, those hints can shrink.

## 3. Feedback on answers

### 3.1 Every scored choice and what the player hears now

| Decision | Where | Immediate reaction | Debrief / credits | Gap |
|---|---|---|---|---|
| Bed 4: minutes or hours | `npc_sarah.ink:113` | Sarah acts on it; no judgement | Priya patient_outcomes, risk_review; credits | None in the moment, by design: the consequence plays out. Debrief verdict is clear |
| Bed 2 pump: keep prescribed rate or change it | pump minigame; `npc_sarah.ink:223` | Sarah "You did right to stop"; pump outcome text | Priya patient_outcomes + quiz; credits | Fine |
| SIEM triage | minigame | Ravi bark on success (`scenario.json.erb:1769-1776`) | Priya root_cause only if missed (`npc_sharma.ink:336-339`) | A player whose timer ran out (`siem_missed_alerts`) hears nothing in play about the four real alerts |
| VPN anomaly | minigame | Ravi bark "Marcus Blake…" | Credits | Fine |
| HC-001 verdict | `npc_david.ink:108` | David says right or wrong with the reason | Priya hc001_owner; credits | Fine. Model for the rest |
| Isolation cost | `npc_david.ink:189` | David corrects the wrong answer | Credits | Fine |
| Compensating controls (printouts) | `npc_hartley.ink:126` | Hartley states the cost | Priya isolation_review; credits | Fine |
| ICO: argue for early notice | `npc_helen.ink:133` | Helen persuaded or not | Priya regulatory; credits | The player who agrees with Helen hears "Good" from her and only finds out at the debrief that it was the weaker answer |
| Backup source | console, `npc_helen.ink:315` | Helen restates the trade | Priya recovery + quiz; credits | Adequate, but told three times |
| Ransom advice | `npc_helen.ink:269` | Helen reacts, no verdict | Priya ransom_review; credits | The player does not hear in play whether their view was the stronger one |
| Pump console advice | `npc_david.ink:292` | David reacts, no verdict | Priya risk_review; credits | Same |
| Patient disclosure (Art. 34) | `npc_hartley.ink:151` | Hartley agrees or objects | Priya regulatory; credits | Hartley already gives a reason with each answer (`npc_hartley.ink:157,161,165`) but not which was the stronger call |
| NCSC: ask directly | Helen | Helen acts | Priya regulatory; credits | Fine |
| Debrief quiz (7 questions) | `npc_sharma.ink` | Priya answers each | — | Every right answer already carries its reason (`:131,163,173,188,221,299,356`). The reasons are buried in about 1,250 words read at the end |

### 3.2 What to change

The game already tells the player what happened, and the debrief already says why. Two things go wrong. The reasons sit at the end of long debrief sections, read in one sitting after the mission; and in play, Helen, David and Hartley react to the player's advice without saying whether it was the stronger view. Students asked for one plain statement: **"this was the stronger call, because…"**. The debrief is where it belongs, because several decisions are meant to feel arguable in the moment.

1. **Verdict-first debrief.** Each Priya section opens with what you did (one clause), whether it was the stronger call, and why (one sentence). Example for the ICO after-isolation branch: now 2 lines, 43 words; proposed: "The ICO heard after the isolation. Inside the window, but Article 33 doesn't wait for 'contained'. You could have sent what you knew an hour earlier." (27 words). Most branches get shorter.
2. **Two kinds of verdict.** Where the decision has a better answer, Priya names it. Where it is a real trade, she names what each choice bought and what it cost, and does not pick a winner. This keeps the lab sheet's "There is no hidden right answer to find" (`sis01_healthcare.md:855`) true where it matters (D2).
   - **Stronger call:** Bed 4 escalation, the Bed 2 pump, the HC-001 verdict, the isolation cost, ICO timing, Article 34 disclosure, the ransom (pay or don't pay), SIEM triage, the VPN anomaly.
   - **A trade you can defend:** the backup source, the pump console advice, and the ransom "leave it to the Board" option.
3. **Fewer quiz questions.** Keep the three that teach something the player did not already decide in play: the pump question (`:125`), "who checks the claim" (`:148`) and "who decides on isolation" (`:204`). The others become statements: `hc003_review`, `recovery_trade` and `root_cause`; the `risk_review` "common factor" question (Q1's quiz) is dropped, because the closing already carries its point (`npc_sharma.ink:402,411`; D1, and D6).
4. **Credits reasons, only where missing.** Many credits entries already give a reason (`scenario.json.erb:563-571,579-581,587-589,610-616`). Add a short "why", eight to twelve words, to the entries that lack one: the pump console (three entries), Article 34 (three), the ransom (three), ICO after isolation, NCSC, and HC-001 reviewed or not reviewed. About +90 words, read once, at the end.
5. **SIEM on the miss path.** There are four critical alerts: NG-002 PowerShell, NG-008 LSASS, NG-013 SMB write volume and NG-018 cross-zone RDP (`siem-dashboard-minigame.js:75,81,86,91`). Ravi's success bark stays as it is. A new Ravi bark plays on `siem_missed_alerts`, names all four and sends the player back to the console, which allows a fresh start: "Four were real. Encoded PowerShell, the LSASS read, the SMB write burst, RDP across zones. Run the console again." (19 words). Priya's owner-approved SIEM-miss lines (`npc_sharma.ink:337-338`) stay word for word.

Hartley already offers the ICO counter-argument whenever `helen_ico_view_heard` is set (`npc_hartley.ink:236`), and that is set the first time Helen speaks, so no extra in-play nudge is added for the contain-first branch.

Net cost of feedback items: about +110 words (credits and the SIEM bark); the debrief cut (section 5.1) is about −1,230 on all branches and −590 on the run.

## 4. Dialogue quality

### 4.1 What reads as AI-written

An earlier dialogue pass fixed most attribution, line length and choice wording. What is left is a pattern more than a set of bad lines:

1. **Aphorism endings.** Many exchanges end on a neat moral in the shape "An X nobody Y is no X". Students notice these because everyone uses them.
2. **Everyone speaks in the same clipped, balanced register.** Sarah, Ravi, David, Helen and Priya all use short declaratives with a turn at the end. Only Ravi's tiredness and Mrs Kowalski's "love" mark anyone apart.
3. **Job-description introductions.** Characters say what their role is for, which real people rarely do.
4. **Lines that explain the lesson after the scene already showed it.**

### 4.2 Worst lines, with rewrites

| File:knot | Now | Proposed | Why |
|---|---|---|---|
| `npc_sharma.ink:116` patient_outcomes | "She needed naloxone. A check you click through isn't a check." | Cut. `:115` already says "The pump asked if it matched the chart, and someone said yes"; the naloxone fact moves into `:115`'s verdict line | Aphorism, and the next line would only repeat `:115` |
| `npc_sharma.ink:129` patient_outcomes | "That habit is what they turned against you. A warning everyone clears has stopped being a warning." | "That's the habit they were counting on. Clear it, and she gets ten times her dose." | Same shape again; "ten times her dose" explains itself on the wrong-answer path |
| `npc_sarah.ink` hub (told_rate) | "Then the pump did its job and we didn't. A warning's only any good if somebody reads it." | "Then the pump did its job and we didn't." | Stop at the point |
| `npc_sarah.ink` hub (told_rate) | "Everyone misreads a chart once. Next time, read it twice, out loud, with someone watching." | "Next time, read it out to me first." | Sarah is busy; she gives an order, not a lesson |
| `npc_david.ink` start | "David Osei. Head of clinical engineering, and the Trust's clinical safety officer. My job is to stop cyber incidents turning into clinical ones." | "David Osei, clinical engineering. I'm the one who signs for clinical safety." | Job description |
| `npc_david.ink` start, after the `:59-64` divert | "Our safety case is a list of claims, and every one has a 'provided that' in it. If that stops being true, so does the claim." + narrator line + "Before anyone isolates anything, I want you to look at one claim with me." (49 words) | "Before I sign anything, two questions. Does HC-001 still hold, and what do the wards lose if you cut?" (19 words) | Sets up both of his questions without promising a signature (he also checks the SIEM); the "provided that" idea is in HC-001 itself |
| `npc_david.ink` hc001_verdict_given | "We signed that claim off for a hospital we didn't actually have." | "Ward 7 never moved to the new VLAN. Nobody went back and checked the claim." | Writerly flourish |
| `npc_david.ink` start (skip) | "Ten minutes now is cheaper than a review later." | Cut | Moral after a clear line |
| `npc_hartley.ink` start | "I speak for patients' confidentiality. When their records are at risk, I want to know who's telling them, and when." | "Half a million patients' records are on that system. I'd like to know who's telling them." | Job description; also absorbs `patient_data`'s first line |
| `npc_helen.ink` helen_persuaded | "Fine. I'd rather be early and incomplete than late and tidy." | "Fine. Fiona's right, I suppose." (or the IG-briefing variant: "Fine. It's in our own briefing.") | Tidy antithesis; also credits the evidence the player used |
| `npc_helen.ink` ncsc_choices | "Your call to advise. Mine to make." | "Then we wait for NHS England." | Slogan |
| `npc_ravi.ink` post_isolation | "The firewall let them through because we told it to." | "Our own exception rules let them through." | Same fact, plainer |
| `npc_bed5_patient.ink` hub | "Somebody has to say when something doesn't feel right. Even from a bed." | Cut the option | Patient delivering the theme |
| `npc_bed5_patient.ink` drug_safety_concern | "I suppose a person can see what they're doing. A machine just does what it's told." | "Slow's fine. I'm not going anywhere." | Same |
| `npc_pharmacist.ink` protocol_choices | "It is. The alternative is one keystroke and a dead patient." | "It is. I'd still rather that than guess." | Melodrama |
| `npc_sharma.ink` closing_questions | "Every trust that's been through this says 'never again'. Some of them mean it." | Cut | Closing flourish |

### 4.3 Principles for the rest of the rewrite

- End on the fact or the instruction, not on the moral. If the moral is the point, Priya says it once in the debrief.
- One moral per person (the playbook rule), and no two people state the same moral.
- Give each voice a habit: Sarah gives orders and asks direct questions; Ravi is tired, admits fault, uses technical shorthand; David is careful and conditional ("provided"); Helen is about the Board, time and money; Hartley is formal, Scottish, and cites the law by article; Hamza is practical and talks in checks; Priya asks, then rules; Mrs Kowalski talks about herself and her daughter, not policy.
- No line explains a term the player is about to see on screen.
- Keep the 30-word cap and the no-dash rule for new text.
- Vary the rhythm. Most of the rewrites above are still two short declaratives; some lines should be one longer sentence, a question, or a fragment.
- Owner-approved lines stay word for word: Priya's SIEM-miss pair (`npc_sharma.ink:337-338`, D173) is one, and it is the only "why it mattered" line on that path.

**Per-line voice checklist.** The writer ticks each new or changed spoken line against it, and the `npc-dialog-review` skill runs on the new lines before anything is voiced.

| Speaker | The line should | It should not |
|---|---|---|
| Sarah | Give an order or ask a direct question | Explain a principle |
| Ravi | Sound tired, admit fault, use shorthand (RDP, LSASS) | Sound polished |
| David | Hedge with conditions ("provided", "if") | State a verdict without its condition |
| Helen | Talk about the Board, time or money | Agree with the player's ethics unprompted |
| Hartley | Cite the law by article, formally | Use slang or reassure |
| Hamza | Talk in checks and numbers | Moralise |
| Priya | Ask, then rule, in one sentence each | End on a slogan |
| Mrs Kowalski | Talk about herself and her daughter | Talk about policy |

## 5. Change list

Word counts are displayed words for the affected knot or object, all branches, before → after, from `ink_count.py` and `walk.py`. "Run saving" is the saving on the scripted thorough run. Risk: L = text only; M = touches choices or a branch's structure but no global; H = touches a global, task, eventMapping or server-checked objective. "Protects" names what the change must keep.

### 5.1 Debrief (`npc_sharma.ink`)

Knot names stay as they are: `test/js/sis-debrief-misses.test.mjs` plays `root_cause` by name.

| # | Where | Change | Before → after | Run saving | Protects | Risk |
|---|---|---|---|---|---|---|
| C1 | `:56` start, `:78` main_debrief | Fold the intro into two lines | 89 → 45 | 40 | — | L |
| C2 | `:89` patient_outcomes | One verdict line per patient branch. Keep `:106` ("His monitor went dark because of the attack. So when it would come back was an incident question, and the honest answer had to come from your team."), merged into the Bed 4 verdict where it reads naturally, otherwise word for word. Cut `:116`; rewrite `:129` as in 4.2. Keep the pump question (`:125`) with a reason on all three answers | 435 → 275 | 75 | Q11, Q13; branches bed4_*, drug_tamper_* | M |
| C3 | `:148` hc001_owner, `:166` hc001_valid | Keep the "who checks the claim" question; `hc001_valid` becomes one verdict line for players who skipped David (no second quiz) | 265 → 140 | 50 | Q12; safety cases, patching with safety cases | M |
| C4 | `:182` hc003_review | Replace the question with statements. Keep `:191` ("A random fault doesn't pick the one drug that kills, or the hour the pharmacy's gone home. This one did.") and `:192` (the risk register) word for word, then one verdict line by library state (change outside the window, nobody read the log) | 198 → 90 | 55 | Q14, Q2; CPS accidents; HC-003, misuse detection | M |
| C5 | `:204` isolation_review | Keep the "who decides" question, every answer with its reason; cut the HC-007 rehearsal line. The rehearsal lapse stays in Helen's optional `safety_case_hc007` and in the credits on every isolation path (`scenario.json.erb:598-600`), so a player who never asks Helen still reads it once, at the end | 234 → 150 | 45 | Q8, Q15; architecture | M |
| C6 | `:238` regulatory | One line per ICO branch with its reason; cut the NIS "on time" line (`:252`; Helen's `start` `:65` owns NIS); NCSC and Art. 34 at one line each | 251 → 150 | 40 | Q10; LR data protection; branches ico_* | L |
| C7 | `:273` recovery, `:296` recovery_trade | One verdict line per source that names both sides of the trade (time against cleanliness), as `:280-287` do now; drop the quiz | 262 → 110 | 70 | Q9; resilience | M |
| C8 | `:306` ransom_review | Keep `:317` ("Put it as risk. Paying might raise the odds of getting a key. It does nothing to the harm on Ward 7 this morning, because decrypting takes days either way.") word for word. Cut the second sentence of each branch's first line instead | 113 → 85 | 15 | Q5; RMG elements of risk; payment methods | L |
| C9 | `:326` root_cause | Statement, not quiz: both entry routes, the vendor VPN third door, MFA in the DSPT. Keep `:337-338` (D173, owner-approved) word for word, inside this knot | 182 → 90 | 40 | Q6; AAA, infection vectors | M |
| C10 | `:352` risk_review | Drop the "common factor" quiz (`:354-357`). Keep ALARP in one line (`:362`, the line every player hears; the other, `:370`, plays only when `helen_tamper_view_heard` and `safety_claim_hc003_assessed` are both set), the pump console verdict in one line and the residual risk owner (`:386`). Add no closing statement: `:402` already says "Almost everything that failed today was known before Monday" and `:411` asks for the accepted risks to go to the Board every quarter with a name against each, which is the quiz's answer | 383 → 150 | 110 | Q1; RMG residual risk, ALARP | M |
| C11 | `:400`–`:425` closing, closing_questions, debrief_end | Keep normalisation of deviance (`:403`, one line), keep `:402` and `:411` as they are, keep the three closing questions at one line each, cut the flourish | 233 → 130 | 50 | Organisational culture | L |

Debrief subtotal: 2,649 → about 1,420 on all branches; about 1,250 → about 660 on the run (the run column sums to 590). The run sees under half of each knot's branches, so its savings are smaller than the all-branch ones.

Globals read by the debrief stay read (`sarah_given_soon_estimate`, `hc001_verdict`, `pump_console_advice`, `ransom_advice`, `patient_disclosure`, `backup_recovery_source`, `isolation_*`, `ico_*`, `ncsc_notified`, `siem_missed_alerts`, `siem_escalated`). `debrief_complete` and `#complete_task:attend_debrief` stay at the end. `closing_asked` loop logic stays.

### 5.2 Documents and observations (`scenario.json.erb`)

| # | Object (line) | Change | Before → after | Protects | Risk |
|---|---|---|---|---|---|
| C12 | ICO tablet (2856) | Keep the deadline, the checklist, and the NIS and NCSC lines. Replace the "Obligation" paragraph (29 words) and the Art. 33(3) list (26 words) with one line, "The rules: IG briefing, beside this tablet." (7 words): the IG briefing (`:2874`) already covers Art. 33(1), (3) and (4), and the line sends more players to the document whose `onRead` sets `ico_guidance_read`. Cut the encryption note: the checklist already says "Assess whether data was taken, or encrypted in place only", and Hartley's "taken, or only locked" exchange stays whole (C32). Cut the game-time paragraph to one sentence: "The clock runs fast: the 63 hours pass in about 45 minutes of play." It is the only place that says how fast the HUD clock runs (`timerRate` 84). The fine line is D5 | 217 → about 136 (about 117 if D5 cuts the fine) | Q10 (the IG briefing, Hartley and Helen's `start` keep it); LR data protection, NIS | L |
| C13 | IG briefing (2874) | Keep; trim the signature line. Keep its `id` and the `onRead` that sets `ico_guidance_read` (Helen's argument branch needs it, `npc_helen.ink:140`) | 100 → 94 | ico_notified_early | L (H if `onRead` is touched) |
| C14 | Safety Case Extract (2886) | Keep the three claims, their conditions and HC-003's evidence line on the signed library hash (with David `npc_david.ink:257`, the only hashing in play). Cut the argument lines and the explanatory header. David reads HC-001 aloud. Optional: one standards line in the header (section 6.3) | 195 → about 122 (+24 if the standards line goes in) | Q12; F cryptographic hashing; safety cases | L |
| C15 | Backup Status Report (2630) | Cut to a three-line summary, one line per source giving its RPO and RTO in those terms, plus the report's closing "isolate first" line. This puts the two terms on the screen where the decision is taken, and keeps Helen's "The status report's in the console" (`npc_helen.ink:209`) and "The report gives both for each source" (`:220`) true | 165 → about 55 | Q9; resilience, RPO/RTO | L (stays a contents item of the console) |
| C15a | Backup console cards (`:2546,2558,2587,2607`) and their NAS and tape outcomes | Remove "Reinfection risk: high unless the network is already isolated." from each card (9 words, on four cards, three shown per run) and "If the network is still connected..." from the NAS and tape outcomes (13 words each). Add one 7-word line to the console `postitNote` instead; the report keeps its closing "isolate first" line (C15), and the engine's confirm dialog already warns (`backup-recovery-minigame.js:378-390`). The console has no header field to put it in | 62 → 7 (net −55 on all branches; run saving about 33) | Q9; resilience | L |
| C16 | Incident Timeline (2133) | Keep the five Monday timestamps that matter (08:47, 08:52, about 15:00, 22:15, 22:38); cut the rest | 125 → 60 | Q6, E4; SOIM incident management | L |
| C17 | Exception Register + Internal Audit (2895, 2904) | Keep both objects and their order; cut each to its risk, its owner and its status | 212 → 100 | Q1, Q2; RMG, vendor access | L |
| C18 | Two signed forms (Ravi's `itemsHeld` 1759, David's 2198) | Cut to title, signatory, time, and one line of what it authorises. Keep each `name` string exactly: `puzzle_graph_and_with` names them (`:1762,2201`) | 250 → 80 | Q8; HC-007 | L |
| C19 | Handover Notes (1531) | Cut the lines Sarah says aloud; keep Bed 4 obs and the Bed 2 chart warning | 124 → 85 | Bed 4 decision | L |
| C20 | All `observations` and variants | Cap at 15 words (document text is counted in C12 to C19, not here); describe what to do or notice, not the art. A cap of 15 gives about 655; two exemptions bring it to about 670. The monitoring station keeps "no central view" and "The bedside alarm from Bed 4 is audible" (`:1416`; the second is eight words): it is evidence for the Bed 4 answer and the lab sheet's first hint sends players to it | 1,040 → about 670 | Bed 4 decision | L |
| C20a | Console and report observations (`:2630` area, 22 + 34 words) | Cap at 10 words each, beyond C20's 15. Both list the three sources the post-it and cards already name | 56 → 20 (about 10 beyond C20) | Q9 | L |
| C21 | Ransom notes, VPN printout, binder, MAR chart | Leave: short, and each is evidence for a decision | — | — | — |

Builder notes for this file: `ig_breach_briefing` is the only document with an `id`; the others are found by text. `test/unit/scenario_schema_test.rb:225-227` pins `it_security_office/objects/1` by index, so no object in that room is removed or reordered. No object is removed anywhere by this plan.

Documents and observations subtotal: 4,799 → about 3,705 on all branches (with the Ravi miss bark and the bark cuts in 5.4); about 4,260 → about 3,270 on the run.

### 5.3 NPC ink (one owner per fact)

Fact owners: dual sign-off → David (Ravi mentions it once, in his answer to "What's stopping you isolating?"). Pump rule → Sarah once, Hamza once. ICO law → Hartley; Helen holds the opposing view only. NIS → Helen's `start` (`npc_helen.ink:65`), heard by every player. PSIRF → Helen's `post_backup` (`:334`). MFA exemption → Ravi. Vendor VPN → the exception register plus David. Restore trade-offs → the console and its status report; Helen reacts to the choice and names RPO and RTO.

| # | Where | Change | Before → after | Run saving | Protects | Risk |
|---|---|---|---|---|---|---|
| C22 | `npc_ravi.ink` hub "What does isolating actually do?" | Cut to one line pointing at the map; the cost belongs to David and the map | 60 → 15 | 30 | — | L |
| C23 | `npc_ravi.ink:40` start, `:118` siem_briefing | Two-line opener, one-line SIEM steer, one-line VPN pointer. Keep the answer to `[What's stopping you isolating?]` (`npc_ravi.ink:73-75`): it is Ravi's only mention of the two signatures in `start` (Q8) | 219 → 120 | 60 | SOIM analysis | L |
| C24 | `npc_helen.ink:59` start | Three lines, then the choice: who she is; `:65` word for word ("NHS England had our NIS incident report at eleven last night. That one's statutory, and it's done."); "ICO after containment, that's my view" | 180 → 115 | 40 | NIS; Q10 | M (`helen_ico_view_heard` set stays) |
| C25 | `npc_helen.ink:235` safety_case_hc007, `:251` hc007_choices | Cut to the rehearsal fact and the executive-override answer; remove "So the dual sign-off is a safety control?" (David owns it). Keep `safety_claim_hc007_assessed` set | 148 → 70 | 55 | Q15 | M |
| C26 | `npc_helen.ink:206` backup_advisory, `:212` backup_choices | Keep the RPO/RTO answer (`:217-220`) and `:209`; both stay true because the status report stays as a summary (C15). Cut her summary of the three sources | 157 → 90 | 45 | Q9 | L |
| C27 | `npc_helen.ink:315` post_backup, `:340` post_backup_ncsc | One line per source. Keep the PSIRF line (`:334`) word for word: it is the only PSIRF mention in play, and lab sheet E6 asks about PSIRF | 207 → 130 | 55 | E6; HF incident management | L |
| C28 | `npc_helen.ink:361` post_drug_tamper | Three lines: Hamza sent, patient safety incident, "I want the console back; David won't" | 130 → 70 | 40 | Q4 | L (`helen_tamper_view_heard` set stays) |
| C29 | `npc_david.ink:54` start, `:108` hc001, `:143` hc001_questions | As in 4.2. Keep the vendor VPN answer (`:160-162`); the condition at `:364` (`not asked_register or not asked_vendor`) stays valid | 411 → 320 | 55 | Q12, Q17 | M |
| C29a | `npc_helen.ink:419-423` hub | Cut Helen's vendor VPN answer; it duplicates David's and ends on an aphorism | about 40 → 0 | 30 | — | L |
| C30 | `npc_sarah.ink:166` post_drug_tamper, hub Bed 2 answer | State the pump rule once (in whichever she says first) | 250 → 180 | 50 | Q13 | L |
| C31 | `npc_pharmacist.ink:54` arrival_choices, `:120` hub | Remove the second and third pump-rule restatements. Keep `:107` ("IT will call it restored before I call it safe.") | 286 → 180 | 80 | Q16 | L |
| C32 | `npc_hartley.ink:60` patient_data, `:82` disclosure_law | Merge into one knot: records, Art. 33 timing, Art. 34. Keep the "taken, or only locked" exchange (`:63-74`) whole, and the `topic_*` guards | 148 → 110 | 25 | Q10; LR data protection | M |
| C33 | `npc_bed5_patient.ink` start, `:65` monitoring_discussed, `:114` drug_safety_concern | Cut each to one line and one reply; keep every Bed 2 warning path untouched | 251 → 120 | 90 | HF employees (patients) | L (Bed 2 alarm path must not change) |
| C34 | Lines in 4.2 not covered above | Rewrite | about −60 | 40 | — | L |
| C34a | `npc_ravi.ink:172-180` post_isolation | Cut `:173` (16 words) and replace the two pump branches (`:175-179`) with one 11-word line. Cut `:180` ("Don't let anyone tell you segmentation saved us, either. Ward 7 was never on the new VLAN."), the fourth telling of the VLAN fact; David (`:140`), Priya (`:173`) and the Safety Case Extract keep it | about 75 → 34 | 41 | Q17 | L |
| C34b | `npc_sarah.ink:335-339` hub `[What happened to the monitoring station?]` | Drop the option: it restates her briefing. The GBP 1.2m stays on the ransom notes (`:1436,2111,2846`); `topic_ransomware` is used nowhere else | 32 → 0 | 31 | — | L |
| C34c | `npc_hartley.ink:134` isolation_choices | Cut "I'll get Helen to send the print order out now." The cost line before it stays (Q3) | 10 → 0 | 10 | Q3 | L |

NPC ink subtotal (not the debrief): 7,727 → about 6,620 on all branches; about 6,206 → about 5,430 on the run, speech and menus together.

### 5.4 Objectives and feedback

| # | Where | Change | Words | Protects | Risk |
|---|---|---|---|---|---|
| C35 | `scenario.json.erb:293-500` objectives | Wording from 2.2, including the place in the charts, map, backup and Ravi titles | 245 → about 260 | Clarity | L for text |
| C35a | `check_monitoring_station` | Remove the task (`:307-312`) and the station's `completesTaskOnOpen` (`:1432`). Leave Sarah's eventMapping index 2 (`:818-823`) in place and unchanged: a client `completeTask` on an unknown id returns early (`objectives-manager.js:788-789`). If the validator flags the dangling id, change only that mapping's content, never its position. Keep the `monitoring_station_viewed` global and the `onRead` | −10 | Mapping indices | H |
| C35b | `bed4_estimate` | Required, new title, skip mappings (5.5) | — | Bed 4 decision; `bed4_missed` | H |
| C35c | `pump_dose_check` | Stays optional; new title | — | `drug_tamper_missed` | L |
| C35d | `helen_ico_advisory` | Move from aim 4 to aim 3, stays required, listed before the map task. Update the two `puzzle_graph_actions` entries that say `"unlocks_aim": "restore_operations"` for it (`:2283`, `:2361`) so the dungeon graph matches | — | ICO branches | M (saved games keep their old panel) |
| C35e | Two new optional tasks in aim 4 | `advise_helen_ransom` ("Advise Helen on the ransom (Board at nine)") and `tell_hartley_disclosure` ("Tell Dr Hartley when patients should hear"), both type `manual` with `optional: true`, completed by mappings guarded on `network_isolated` (5.5), no new ink tags | +16 | Ransom and Art. 34 feedback | H |
| C35f | `helen_ico_advisory` skip | Two appended Sarah mappings skip the task when the debrief starts with the ICO still unsent (5.5), so aim 3 completes on the deadline-missed branch and for a player who never speaks to Helen again | — | `ico_deadline_missed` | H (new mappings) |
| C36 | credits (`scenario.json.erb:555`) | Add a short reason only to the entries listed in 3.2 item 4 | +90 | Feedback | L |
| C38 | Ravi SIEM-miss bark | New bark on `siem_missed_alerts` naming the four real alerts (3.2 item 5); the success bark is unchanged | +19 | SOIM analysis | H (new mapping) |
| C37 | Scenario brief (`scenario.json.erb:130`) | Cut "Ward 7's central monitoring has been dark since 22:30, and the IT team has been up all night." (18 words, not voiced): the narrator and Sarah tell it a minute later | −18 | — | L |
| C40 | `network_isolated` barks | Delete only the `bark` and `barkDelay` fields of Sarah's console mapping (`:877-881`, 12 words) and of Ravi's authorised-path mapping (`:1815-1820`, 10 words). Both mappings stay in place, with their pattern, condition and `onceOnly`, so no index moves and the drift check passes; the builder confirms the validator accepts a mapping with no action. Four voices at once (Ravi 0.5 s, Helen 8.0 s, Sarah 11.6 s, David 16.1 s) send the player to four people; Helen's and David's stay, and David's `isolation_cost` already tells the pump console loss (`npc_david.ink:197,208`). The bark-timing comment at `:882` stays where it is, and loses Ravi's and Sarah's `network_isolated` entries. Removes clips, no re-voicing | −22 | — | M (two mappings lose their barks) |
| C39 | SEVER bypass | Close it, or keep it as a teaching branch (D4). If kept, soften David's `topic_dual_auth` answer (`npc_david.ink:371`) and the map's `severReadyHint` with the aim description. If closed, the map needs a new engine parameter (`requiresGlobal` on the NSM minigame, `TODO.md:160-165`) with unit tests, a test scenario and live proof | — | Governance-failure branch | H |

### 5.5 New eventMappings

All new mappings are appended at the end of their NPC's `eventMappings` array. None is reordered or removed, and no existing mapping moves. `tools/check_mapping_index_drift.rb main` must pass.

An NPC's mappings register only when its room loads (`npc-lazy-loader.js:58-103`); only the start room's NPCs register before `game_loaded` is emitted (`game.js:2244-2246`, `:2663`). Sarah is in the start room, Ravi, Helen and Hartley are not. So every mapping that must catch a reload, or an event that can happen before the player has visited a room, is hosted on Sarah, whose mappings always listen (as her relays at `scenario.json.erb:831-848` do). Only the mappings triggered by an answer given in conversation sit on Helen and Hartley, where the player is standing. The Ravi bark is one-shot and needs no twin.

| NPC (array starts) | New index | Trigger | Condition | Action |
|---|---|---|---|---|
| `sarah_mitchell` (`:804`, 23 mappings now) | 23 | `global_variable_changed:patient_bed4_deceased` | `value === true` | `skipTask: bed4_estimate` |
| `sarah_mitchell` | 24 | `game_loaded` | `globalVars.patient_bed4_deceased === true && !globalVars.bed4_escalated && !globalVars.sarah_given_soon_estimate` | `skipTask: bed4_estimate` (reload twin, the same shape as Sarah's bypass pair at `:857-867`) |
| `sarah_mitchell` | 25 | `global_variable_changed:network_isolated` | `value === true && globalVars.ransom_advice !== ""` | `completeTask: advise_helen_ransom` |
| `sarah_mitchell` | 26 | `global_variable_changed:network_isolated` | `value === true && globalVars.patient_disclosure !== ""` | `completeTask: tell_hartley_disclosure` |
| `sarah_mitchell` | 27 | `game_loaded` | `globalVars.ransom_advice !== "" && globalVars.network_isolated === true` | `completeTask: advise_helen_ransom` |
| `sarah_mitchell` | 28 | `game_loaded` | `globalVars.patient_disclosure !== "" && globalVars.network_isolated === true` | `completeTask: tell_hartley_disclosure` |
| `sarah_mitchell` | 29 | `global_variable_changed:debrief_started` | `value === true && !globalVars.ico_notified` | `skipTask: helen_ico_advisory` |
| `sarah_mitchell` | 30 | `game_loaded` | `globalVars.debrief_started === true && !globalVars.ico_notified` | `skipTask: helen_ico_advisory` (reload twin) |
| `ravi_anand` (`:1768`, 8 now) | 8 | `global_variable_changed:siem_missed_alerts` | `value === true` | Bark: "Four were real. Encoded PowerShell, the LSASS read, the SMB write burst, RDP across zones. Run the console again." |
| `helen_carver` (`:2285`, 6 now) | 6 | `global_variable_changed:ransom_advice` | `value !== "" && globalVars.network_isolated === true` | `completeTask: advise_helen_ransom` |
| `dr_hartley` (`:2363`, 2 now) | 2 | `global_variable_changed:patient_disclosure` | `value !== "" && globalVars.network_isolated === true` | `completeTask: tell_hartley_disclosure` |

Eleven mappings are appended in all: Sarah 8 (indices 23 to 30, her array grows from 23 to 31), Ravi 1, Helen 1, Hartley 1.

The ransom and disclosure tasks wait for `network_isolated`. Completing a task in a locked aim reveals that aim (`objectives-manager.js:995`, `:1154-1165`), and aim 4 unlocks on aim 3 completing, not on a story gate. Helen's ransom question has no gate beyond `not ransom_discussed` (`npc_helen.ink:417-418`) and Hartley's disclosure question none beyond `patient_disclosure == ""` (`npc_hartley.ink:240`), so a thorough player can answer either before the cut. Without the guard, those answers would show "Initiate backup recovery" and the drug library task early, the same leak the pump task's comment at `scenario.json.erb:341-346` describes. Sarah's `network_isolated` mappings (25, 26) complete the task for a player who answered first, and her `game_loaded` mappings (27, 28) cover a reload at any point after the cut. A player who answers before the cut, reloads, and then cuts without revisiting Helen or Hartley is still caught, because Sarah's mappings listen from the start of the session.

The ICO skip (29, 30) closes the one branch where the required `helen_ico_advisory` task would stay open. `debrief_started` is set when the ICO deadline fires (Sarah's relay at `:921-925`) or when the drug library and backup are done. A skipped task can still be completed, so Helen's late send still ticks it.

The Bed 4 death timer always fires when Mr Ahmed is not escalated, so with mappings 23 and 24 every branch either completes or skips `bed4_estimate`. Bed 2 has a branch where nothing is ever set, so `pump_dose_check` has no global to skip on and stays optional.

### 5.6 What stays as it is

The minigame screens (backup sources, network map, pump, drug library) are left alone apart from the Backup Status Report summary. They are where students read evidence to make a decision. The pump button labels in the scenario ("KEEP MY ENTRY", "ENTER A NEW RATE", `scenario.json.erb:1491-1492`) are the shipped ones; the lab sheet is corrected to match (section 7.3). Totals for the whole change list are in section 1.2.

## 6. Learning coverage after the cuts

Each lab sheet reflection question (`HacktivityLabSheets/_labs/security_informed_safety/sis01_healthcare.md:1025-1085`) and each CyBOK topic in `mission.json` is mapped to the line or object in play that teaches it once the change list is applied. "Kept" means the line survives word for word.

### 6.1 Lab sheet questions

| Q | Subject | Taught in play by |
|---|---|---|
| Q1 | Three accepted risks | Exception Register and Internal Audit (C17); Priya's closing (`npc_sharma.ink:402,411`: known before Monday, a name against each risk, C10). Loses its quiz (D6) |
| Q2 | Medical device risk register | Priya `npc_sharma.ink:192`, kept (C4); Internal Audit (C17) |
| Q3 | Isolation trade, compensating controls | David `isolation_cost` (`npc_david.ink:189`); Hartley printouts (`npc_hartley.ink:126`); network map consequences |
| Q4 | Helen against David on restoring | Helen `post_drug_tamper` (C28); David `console_advice` (`npc_david.ink:292`) |
| Q5 | Ransom, likelihood and impact | Priya `npc_sharma.ink:317`, kept (C8), if the ransom was discussed (the line sits inside `{ransom_advice != "":`, `:316`); the new optional ransom task sends players to Helen |
| Q6 | Entry and spread | VPN printout, SIEM console, Incident Timeline (C16), Priya `root_cause` statement (C9) |
| Q7 | Decisions in order | Credits, with the added reasons (C36) |
| Q8 | Dual authorisation | David hub; Ravi `start`; the two signed forms (C18); Ravi's `[What's stopping you isolating?]` answer (C23); map `severReadyHint`; Priya "who decides" question (C5) |
| Q9 | Backup source trade | Console source cards; Backup Status Report summary with RPO and RTO (C15); Helen `:209`, `:217-220` (C26); Priya per-source verdict (C7) |
| Q10 | Article 33 timing | Hartley `disclosure_law` (C32); IG briefing (C13), which the ICO tablet now points to (C12); Helen `start` (C24) |
| Q11 | Bed 4 as incident response | Priya `npc_sharma.ink:106`, kept (C2); Sarah's Bed 4 question; the new Bed 4 task title |
| Q12 | A safety case claim | Safety Case Extract (C14); David `safety_case_hc001`, `safety_case_hc003`; Helen `safety_case_hc007` (C25) |
| Q13 | Raised minimum | Pump minigame; Hamza `arrival_choices`; Sarah `post_drug_tamper` (C30); Priya pump question `:125` (C2) |
| Q14 | Random faults against an adversary | Priya `npc_sharma.ink:191`, kept (C4) |
| Q15 | HC-007 and the isolation hazard | Helen `safety_case_hc007` (C25); credits `scenario.json.erb:598-600` |
| Q16 | "Safe", "contained", "restored" | Hamza `npc_pharmacist.ink:107`, kept (C31); Helen "contained" (`npc_helen.ink:76,123`) |
| Q17 | Defence in depth, segmentation | David `hc001_verdict_given` (`npc_david.ink:140`, 4.2 rewrite); Priya `npc_sharma.ink:173`; Safety Case Extract HC-001 |
| E6 | PSIRF | Helen `npc_helen.ink:334`, kept (C27) |

### 6.2 CyBOK topics (`mission.json`)

| KA: topic | Taught in play by |
|---|---|
| TGSIS: Language and Concept Alignment | Hamza `:107`; Helen "contained" |
| TGSIS: Incident Response and Resilience | The whole run; Priya recovery verdicts (C7) |
| TGSIS: Requirements Reconciliation (ALARP) | David `npc_david.ink:155`; Priya's ALARP line (`npc_sharma.ink:362`, C10) |
| TGSIS: Patching of Systems with Safety Cases | David HC-001 and HC-003; Priya `:192` |
| TGSIS: Architecture | Safety Case Extract HC-001; David `hc001_verdict_given`; network map |
| TGSIS: Organisational Culture | Priya closing, normalisation of deviance (`:403`, C11) |
| TGSIS: Tools and Standards (IEC 62443, IEC 80001-1, ISO 14971, DCB0129) | **Nothing in play, before or after this plan.** Optional addition in 6.3 |
| SOIM: Monitor, data sources | VPN log terminal; SIEM console |
| SOIM: Analyse, analysis methods | SIEM console; Ravi `siem_briefing` (C23); new Ravi miss bark (C38) |
| SOIM: Human Factors, incident management | Helen HC-007 and PSIRF; Incident Timeline; debrief |
| RMG: Risk assessment, elements of risk, residual risk | Priya `:317` (C8); residual risk owner `:386` (C10); Ravi MFA "low likelihood, medium impact" (`npc_ravi.ink:269`) |
| RMG: Risk governance, risk communication | Helen ransom and Board; Priya ransom verdict |
| LR: Data Protection (UK GDPR breach notification) | Hartley (C32); ICO tablet (C12); IG briefing |
| LR: Other Regulatory Matters (NIS 2018) | Helen `npc_helen.ink:65`, kept (C24); ICO tablet NIS line; Hartley `:96` |
| CPS: protection against natural events and accidents | Priya `:191`, kept (C4) |
| CPS: medical devices | Pumps, Bed 4 monitor, drug library checker |
| NS: firewalling, segmentation | Network map rules; Ravi `post_isolation` ("Our own exception rules let them through") |
| AAA: MFA | VPN printout; Ravi `vpn_briefing` and MFA answer; Priya `root_cause` (C9) |
| MAT: ransomware, integrity, availability | Ransom notes; encrypted systems; tampered drug library |
| AB: cyber-dependent organised crime | Ransom notes (`ransomBitcoin`, `scenario.json.erb:1437`) |
| AB: infection vectors, payment methods | Priya `root_cause` (C9); ransom notes |
| HF: Stakeholder Engagement, employees | Sarah, Hamza and the ward staff; Mrs Kowalski's Bed 2 warning |
| F: cryptographic hashing | David `npc_david.ink:257`; Safety Case Extract HC-003 evidence line, kept (C14) |

### 6.3 Optional addition: Tools and Standards

Nothing in play names the four standards today; the lab sheet and information pack carry them. If the user wants an in-play moment, the cheapest is one line in the Safety Case Extract header (a document, so nothing to voice):

> "Prepared to DCB0129 by the clinical safety officer. Hazards follow ISO 14971. Ward 7 network risks: IEC 80001-1 file. Device zones and conduits: IEC 62443." (24 words)

Optional. It adds reading, so it goes in only on a yes.

## 7. Build checks and knock-on work

### 7.1 Re-voicing

Every NPC and narrator line in sis01 is voiced: 617 clips in `tts_cache/sis01_healthcare/`, keyed by a hash of the exact text. Choice text, documents, observations, objectives and credits are not voiced. About 180 spoken lines change or are new (most of Priya's, about 25 of Helen's, 15 of David's, 10 of Ravi's plus the new bark, and about 8 each for Hartley, Hamza, Sarah and Mrs Kowalski), about 29% of the cache. The standing TTS rule covers voicing them. The builder writes the old → new list as a file (`tmp/handover/sis01_reading/revoice_lines.tsv`: speaker, knot, old text, new text) so the `tts-audio` run voices exactly those lines and moves the old clips to `tmp/delete/`. `npc-dialog-review` runs on the new lines first.

### 7.2 Checks the build needs

- Compile all 11 ink files; run `scripts/ink_runtime_check/dialoguelint.mjs`, `inklint.mjs`, `loopcheck.js` and `reopencheck.mjs` on sis01.
- `scripts/ink_runtime_check/tagdiff.mjs` against the last commit: every changed tag, knot, variable, divert and choice condition explained in the commit message.
- New route file set `scripts/ink_runtime_check/sis01_routes/`, plus a sis01 entry in `missions.json` (it has none). Routes: the strongest run; Bed 4 "soon" then corrected; Bed 4 missed, Mr Ahmed dies and `bed4_estimate` is skipped; pump error with and without the alarm; pump override; ICO early via the IG briefing; ICO early via Hartley; ICO after isolation; ICO deadline missed (the ICO task shows as skipped, aim 3 completes, and a late send from Helen still ticks it); the debrief reached with the ICO never sent; SEVER bypass; each backup source; the four-alert SIEM miss, the miss bark and a console retry; every kept debrief quiz answer; the debrief re-entry after "Give me a few minutes"; and asking Helen about the ransom and Hartley about disclosure before the cut (aim 4 stays hidden, and both tasks tick only after the SEVER), including a reload between the answer and the cut and a reload after it; a reload after the ink change on a game started before it (ink is live while `scenario_data` is frozen). Run every route before sending a hash.
- Validator (`validate-scenario`), the lock/key diff (`scripts/lock_key_diff.rb`) and a regenerated dungeon graph for the objective changes.
- `tools/check_mapping_index_drift.rb main`: the eleven new mappings in 5.5 are appended last; Sarah's index 2 stays and none of the existing mappings changes position, including the two whose barks C40 deletes.
- `scripts/ink_runtime_check/wordcap_audio_exempt.json`: sis01 has no entries today; confirm the build adds no line over the cap.
- `test/js/sis-debrief-misses.test.mjs` passes unchanged (it plays `root_cause` and expects `:337-338`), as do `test/js/sis-gate-items.test.mjs` (timer settings), `test/unit/scenario_schema_test.rb` and `test/controllers/break_escape/format_deployed_scenarios_test.rb`.
- Live checks: objectives advance through all five aims on the strongest run and on the ICO-early run; the ICO task completes from aim 3 on all three ICO branches; on `bed4_missed` the Bed 4 task shows as skipped and "Assess Ward 7" completes; the two new optional tasks tick after the SEVER and not before; the credits render with the new reasons.
- Playtests: one scripted run of the strongest path, then a blind playtest (Sonnet) that records reading time per room and whether the tester knew what to do next at each stage.
- Rerun `pathcount.mjs`, `ink_count.py` and `walk.py` on the built files and put the measured after figures into section 1.2.

### 7.3 Walkthrough and lab sheet (last)

- `TESTING_WALKTHROUGH.md:47,127,319,383`: objective names, the removed monitoring station task, the moved ICO task, the status report summary, the debrief questions.
- Lab sheet `sis01_healthcare.md`: the hint stages tied to objective wording (`#hints-start`, `#hints-ravi-signoff`, `#hints-hc001`, `#hints-ico`, `#hints-backup`); the monitoring station and Bed 4 hints (`:490,501,520`); the Backup Status Report lines (`:426,783,794`), which stay true with the summary; the pump button labels at `:562`, corrected to the scenario's "KEEP MY ENTRY" and "ENTER A NEW RATE"; the ICO clock warning (`:770`); and the line "There is no hidden right answer to find" (`:855`), squared with the two kinds of verdict in 3.2.

## 8. Decisions for the user

**D1. Debrief shape.** Today Priya asks seven quiz questions across about 1,250 words. Proposed: verdict-first sections with three questions (the pump at `:125`, "who checks the claim" at `:148`, "who decides on isolation" at `:204`); the others become statements. That takes the run's debrief to about 660 words. The alternative keeps all seven questions and only shortens them, which saves about 350 words instead of 570. *Recommendation: three questions.* Every lesson in the dropped questions survives as a statement (section 6), and the debrief was the block the cohort read last and longest.

**D2. How plainly the debrief says "right".** Proposed: two kinds of verdict (3.2 item 2). "Stronger call" for Bed 4, the Bed 2 pump, HC-001, the isolation cost, ICO timing, Article 34, the ransom, SIEM and VPN; "a trade you can defend" for the backup source, the pump console and the ransom "leave it to the Board" option. The alternative keeps today's softer framing everywhere. *Recommendation: the split.* It gives students the plain "why" they asked for and keeps the lab sheet's "no hidden right answer" true for the real trades.

**D3. Bed 4 required.** Today `bed4_estimate` is optional, worded "Tell Sarah when the monitors will be back (Bed 4)", because a required task with no way to finish would hold the aim open on `bed4_missed`. Proposed: required, titled "Look at Bed 4's monitor, then tell Sarah when the monitors will be back", with two appended skip mappings so the death branch ends it (5.5). A player who has not answered sees "Assess Ward 7" stay open until Sarah hears an answer or Mr Ahmed dies, up to 22 minutes (`scenario.json.erb:658-665`); that is intended nagging, and the user should know it. A second effect: "Investigate the Attack" unlocks only when "Assess Ward 7" completes, so aim 2 stays hidden for that time unless Ravi's briefing reveals it first. Bed 2's pump stays optional, titled "Set Bed 2's morphine from her paper chart (Sarah has no one free)". Required tells the panel's reader that Bed 4 matters; optional keeps the earlier "noticing is the test" design. *Recommendation: Bed 4 required, Bed 2 optional.* Noticing the pump conflict is the Bed 2 lesson, and it has a branch nothing can skip on.

**D4. SEVER bypass.** Today the map's SEVER button works without both signed forms (`TODO.md:160-178`); Ravi and David react to `bypassed_isolation` and the credits record `network_isolation_authorised` false. Closing it makes the map refuse, but the map has no gate today, so it needs a new engine parameter (`requiresGlobal` on the NSM minigame, `TODO.md:160-165`) with unit tests, a test scenario and live proof under the standing rule for engine features; it is not a scenario edit. Keeping it leaves a governance-failure branch, and the aim description then says IT and clinical "should" both sign (2.2). *Recommendation: keep it, with the "should" wording.* It is a branch three places already react to, and the plan promises to keep every branch.

**D5. The fine figure on the ICO tablet.** The tablet says "Failure to notify: up to £8.7 million or 2% of turnover. For public bodies the ICO usually issues a published reprimand." (19 words). Hartley gives the same figure, but only behind the optional `[What if we miss the ICO deadline?]` (`npc_hartley.ink:89-91`). Cutting it saves 19 words on every run; keeping it leaves the only always-seen statement of the penalty, and the reprimand point, which is the realistic outcome for an NHS Trust. *Recommendation: keep it.* NIS and PSIRF are both kept, so this is the only named term still in question.

**D6. The Q1 quiz.** Priya's `risk_review` asks "The contractor's MFA exemption, the vendor's VPN, Ward 7's old segment. What did they have in common?" (`npc_sharma.ink:354`); the right answer is "Each one had a name against it and a date to look at it again. The dates came and went." (`:356`). Lab sheet Q1 asks about the same three accepted risks. Dropping the quiz saves about 110 words on the run. The closing already carries the answer: `:402` says almost everything that failed was known before Monday, and `:411` asks for the accepted risks to go to the Board every quarter with a name against each. Keeping it gives Q1 an active moment, at the cost of a fourth question in a debrief D1 trims to three. *Recommendation: drop the quiz; the existing closing carries it.* The Exception Register and Internal Audit still put the three risks in front of the player during play.

**D7. A deeper cut.** Everything above keeps every coverage row in section 6. The thirteen candidates below cut about 1,107 more words from a thorough run. The ones marked "none" leave every lab sheet question's moment in play intact; the others thin or remove a source for the row shown. Savings are on a thorough run. DC6 to DC8 would remove an object, which the plan otherwise never does, so the builder would first check `test/unit/scenario_schema_test.rb` for pinned indices.

| # | Where | Cut | Run saving | Coverage row at risk | In the recommended subset |
|---|---|---|---|---|---|
| DC1 | Observations | Cap at 10 words, not 15 (1,040 → 453 words); the two monitoring station lines C20 keeps fit in ten words, so the exemption stays | about 150 beyond C20 | none, while the two exemptions stay (the Bed 4 decision, Q11) | yes |
| DC2 | `npc_bed5_patient.ink` | Mrs Kowalski keeps the Bed 2 warning only | about 235 | none | yes |
| DC3 | `npc_sarah.ink:340`, `:345` | Drop two hub options | 70 | none | yes |
| DC4 | `npc_sharma.ink` | Debrief with no quiz questions at all | 110 | Q8, Q12 and Q13 lose their active moment | no |
| DC5 | `npc_sharma.ink` closing_questions | One closing question | 50 | none | yes |
| DC6 | Backup Status Report | Remove the object | 55 | Q9; Helen's `:209` and `:220` point at it | no |
| DC7 | Nursing Handover Notes | Remove the object | 85 | Bed 4 and Bed 2 evidence | no |
| DC8 | Incident Timeline | Remove the object | 60 | Q6 and the timeline lab question (E4) | no |
| DC9 | Safety Case Extract | Drop the HC-007 block | 47 | Q15 is held by the credits and Helen | yes |
| DC10 | Signed forms | Titles only | 60 | Q8 loses one of its five sources | yes |
| DC11 | `npc_helen.ink` backup_advisory, post_backup | One line each; keep `:217-220` and `:334` | 80 | Q9, E6 if the kept lines slip | maybe |
| DC12 | `npc_david.ink` hc001_questions | Drop the register answer | 60 | Q1 and Q2 stay covered by the Exception Register. Also drop `not asked_register or` from the "Back to HC-001 for a minute" condition (`npc_david.ink:364`), or the option never leaves the hub | yes |
| DC13 | `npc_pharmacist.ink` hub, `:129`, `:133` | Drop two answers | 45 | none | yes |

The recommended subset (every "yes") saves about 717 words and takes the run from about 9,940 to about 9,220 words, about 25% below the 12,260 before. The full set saves about 1,107 and gives about 28%. At 200 words a minute the subset is about four minutes of reading. *Recommendation: the subset.* Four in twenty students said "too much reading", so a fifth off is a modest answer, and none of these removes an argument a student is meant to weigh. The three removals and the debrief quiz (DC4, DC6 to DC8) take away a place where a lab sheet question is answered, so they wait for a stronger complaint.
