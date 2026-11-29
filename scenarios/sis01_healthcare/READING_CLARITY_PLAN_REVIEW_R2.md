# sis01 reading and clarity plan: adversarial review, round 2

Subject: `scenarios/sis01_healthcare/READING_CLARITY_PLAN.md` (452 lines, as on disk 2026-11-29).
Reviewer: fresh, read-only. Findings tagged blocker / major / minor with file:line evidence. Round 1 is not redone; its outcomes are spot-checked.

Checks 1-5 below; severity table and verdict at the end.

## Check 1: round 1 closure

Spot-checked against the code. All of these hold:

- **B1, monitoring station.** Task at `scenario.json.erb:307-312`, `completesTaskOnOpen` at `:1432`, Sarah's mapping index 2 at `:818-823`. The plan (C35a) removes the first two and leaves the mapping unchanged. A client `completeTask` on an unknown id returns early (`objectives-manager.js:788-789`, confirmed). Correct.
- **O1, Bed 4 skip.** Sarah's array starts at `:804` and holds 23 mappings (counted), so the new indices 23 and 24 are right and appended last. The `game_loaded` twin has the same shape as the bypass pair at `:857-867`. `skipTask` does nothing to a completed task (`objectives-manager.js:1037-1039`), so the first mapping needs no extra guard on the "soon" path. The death timer is unconditional on `!bed4_escalated` (`:658-665`). Correct.
- **O2, ICO move.** Every completion tag exists: late `npc_helen.ink:116`, early `:165`, after isolation `:173`. Sarah's relay opens aim 4 on `network_isolated` (`:831-836`), and the `debrief_started` relay (`:837-848`) opens aim 5 even if the ICO task is still open. The move is also an improvement the plan doesn't claim: today an early notice completes a task in the locked aim 4 and reveals that aim before the cut (`objectives-manager.js:995`, `:1154-1165`). In aim 3 the early reveal only shows the sign-off tasks.
- **L1-L3 and Q5, Q11, Q14 lines.** `npc_sharma.ink:106` (Q11), `:191-192` (Q14, Q2) and `:317` (Q5) are the lines named. All are kept.
- **B5, D173.** `:337-338` are kept word for word inside `root_cause` (C9, 4.3).
- **F2, the four SIEM alerts.** NG-002, NG-008, NG-013 and NG-018 are the only `critical: true` entries in `northgate_2025_11` (`siem-dashboard-minigame.js:73-98`). A retry that succeeds resets `siem_missed_alerts` to false (`:893-894`), so a player who reruns and wins does not get D173 in the debrief. Correct.
- Mapping counts in 5.5 (Ravi 8 from `:1768`, Helen 6 from `:2285`, Hartley 2 from `:2363`) and the two `puzzle_graph_actions` lines (`:2283`, `:2361`) match.

**N1 (major). The two new optional aim 4 tasks will reveal aim 4 early.** Completing a task in a locked aim makes that aim visible (`objectives-manager.js:995` calls `revealAimForTask`, `:1154-1165`). Aim 4's unlock is `aimCompleted`, not a story gate, so nothing holds it back. Both new tasks complete on globals the player can set during aim 3, in the room they visit for David. Helen's `[Is the Board thinking of paying?]` has no gate beyond `not ransom_discussed` (`npc_helen.ink:417-418`), and Hartley's `[When do we tell patients?]` has none beyond `patient_disclosure == ""` (`npc_hartley.ink:240`). A thorough player who asks either before the cut sees "Initiate backup recovery" and "Verify drug library integrity" ahead of time. This is the failure the tidy round fixed for the pump task (`scenario.json.erb:341-346` comment). Fix: add `&& globalVars.network_isolated === true` to both `global_variable_changed` mappings. Append a mapping on `global_variable_changed:network_isolated` that completes each task when its global is already set, and give the `game_loaded` twins the same `network_isolated` guard. That makes six appended mappings in place of four. Add a route that asks Helen about the ransom before the cut.

## Check 2: new problems in the rewrite

**m1 (minor).** plan:150 cites `npc_helen.ink:118` for the late send. The `#complete_task` is at `:116`.

**m2 (minor). Counting method.** Three small faults, all in the same direction:
- `pathcount.mjs` plays each NPC's `start` in both the early and the late state, and the late state does not set `helen_met`, `david_met`, `ravi_met` or `hartley_met`. Every intro is counted twice on the run, so the run "before" figure is high, and so are the savings from cuts to `start` knots (C23, C24, C29).
- `walk.py` counts the `puzzle_graph_*` labels and `puzzle_graph_and_with`, about 60 words nobody sees.
- C20's "all observations, 1,040" also contains the document observations already counted in C12-C19 (about 205 words before the cut). The change list sums to about 3,600 for the scenario row, not 3,650.

The headline percentages survive within a point or so, but fix the scripts before the builder's after-count. I reproduced the before figures: ink 8,923 + 1,453, path 5,105 + 2,515, scenario 4,836.

**m3 (minor). Q5's line is conditional.** `:317` sits inside `{ransom_advice != "":` (`npc_sharma.ink:316`), so a player who never discussed the ransom with Helen gets no Q5 moment. The new optional ransom task helps. The coverage table should say "if the ransom was discussed".

**m4 (minor). Q8's "Ravi start" depends on C23.** Ravi's only `start` mention of the two signatures is the answer to `[What's stopping you isolating?]` (`npc_ravi.ink:73-75`). C23's "two-line opener, one-line SIEM steer, one-line VPN pointer" does not say whether the three opening choices survive. Name that answer in C23.

**m5 (minor). ALARP.** C10's "keep ALARP in one line" should name `npc_sharma.ink:362`, which every player hears. The other ALARP line (`:370`) only plays when `helen_tamper_view_heard and safety_claim_hc003_assessed` are both set.

**m6 (minor). C10's new closing statement repeats the closing.** `:402` already says "Almost everything that failed today was known before Monday", and the closing question at `:411` says "Put the accepted risks in front of the Board every quarter, with a name against each". Q1 keeps its moment without the new line, which saves about 20 more words.

**m7 (minor). Other lines still state a rule the map does not enforce.** The plan softens the aim description to "should" if D6 keeps the bypass. David's hub answer still says "If Ravi and I haven't both signed, nobody cuts anything" (`npc_david.ink`, the `topic_dual_auth` answer in `hub`). The map's `severReadyHint` says "SEVER checks for both signed forms", but `_confirmSever` sets `network_isolated` whatever it finds (`network-segmentation-map-minigame.js:292-317`). Soften both alongside the aim description.

**m8 (minor). The 3.1 row for Article 34 understates what Hartley already says.** Each disclosure answer gets its reason in play (`npc_hartley.ink:157,161,165`). The plan does nothing different because of this; the gap column should just be accurate.

## Check 3: is the cut big enough?

The arithmetic holds: the 1.2 rows sum to their totals (16,222 → 12,905, −20.4%; 12,613 → 10,230, −18.9%), and the C1-C11 and C22-C34 columns sum to the subtotals within a few words. On the plan's own figures a thorough run still has about 40 minutes of reading in a 75-minute mission. The cuts the plan does make are the right kind: repeated tellings and recaps. But four in twenty students said "too much reading", and a fifth off is a modest answer to that. The bigger gain is probably clarity, because lost players re-read. So the reading-time measure in the blind playtest (7.2) matters more than the count.

**m9 (minor). The user is not offered a deeper option.** Section 0 says deeper cuts "would start removing the arguments". Some of the candidates below remove no argument. Offer them as a block the user can take or leave.

Extra candidates. Each keeps every coverage-table row. Savings are on a thorough run unless marked.

| # | Where | Cut | About |
|---|---|---|---|
| X1 | ICO tablet `scenario.json.erb:2856` | The "Obligation" paragraph and the Art. 33(3) list repeat the IG briefing's items 1, 2 and 4 (`:2874`). Replace them with "The rules: IG briefing, beside this tablet." This also sends more players to the document whose `onRead` sets `ico_guidance_read`. Q10 keeps both objects | 50 |
| X2 | Backup console cards (`:2546,2558,2587,2607`; outcome bullets on the NAS and tape cards) | "Reinfection risk: high unless the network is already isolated." is on every card, and "If the network is still connected..." is on two outcomes. Say it once in the console header (the report already says it, `:2630`) | 35 |
| X3 | Console and report observations (`:2630` area, 22 + 34 words) | Both list the three sources the post-it and cards already name. Cap at 10 words each (beyond C20's 15-word cap) | 30 |
| X4 | Ravi `post_isolation` (`npc_ravi.ink:180`) | "Don't let anyone tell you segmentation saved us, either. Ward 7 was never on the new VLAN." The fourth telling of the VLAN fact (plan 1.4 lists it, and no C row cuts one). Q17 keeps David and the Extract | 17 |
| X5 | Ravi `post_isolation` (`:172-179`) | Cut to the first line and one of the pump branch lines | 20 |
| X6 | Scenario brief and narrator (`scenario_brief`; `npc_sarah.ink:57-58,60`) | The brief tells the 22:15 ransomware and the dark monitors, then the narrator and Sarah tell both again a minute later. Cut the brief's middle sentence or the narrator's third line | 25 |
| X7 | Sarah hub `[What happened to the monitoring station?]` (`npc_sarah.ink:335-339`) | Restates her briefing (ransom note, countdown). Drop the option | 30 |
| X8 | Hartley `isolation_choices` (`npc_hartley.ink:134`) | "I'll get Helen to send the print order out now." The cost line before it stays (Q3) | 10 |
| X9 | `network_isolated` barks (Sarah `scenario.json.erb:877-881`, Ravi `:1815-1820`, Helen `:2315`, David `:2222-2245`) | Four voices at once send the player to four people. Keep Helen's and David's; drop Sarah's console bark and Ravi's authorised-path bark. This is a clarity fix as much as a cut (see Check 4) | 22 |
| X10 | Priya closing (m6) | Don't add the new Q1 statement | 20 |

Total for X1-X10: about **260 words on a thorough run** (about 300 on all branches), another 2-2.5%, which brings the run to about 21%. None is voiced except X4, X5, X8, X9 and X10, and those cuts remove clips.

## Check 4: instructions clarity, as a new player

Walked in panel order with the plan's titles applied.

1. **Assess Ward 7.** The new description is good. "Look at Bed 4's monitor, then answer Sarah: minutes or hours?" sends the player to the evidence first. But "minutes or hours?" quotes a question Sarah has not asked yet: her briefing ends "look at Bed 4's monitor and come back to me" (`npc_sarah.ink:66`), and she asks "Minutes, or hours?" only in `bed4_options` (`:115`). **m10 (minor):** "Look at Bed 4's monitor, then tell Sarah when the monitors will be back" keeps the old task's plain question and still gives no answer away.
2. **N2 (major). Three required tasks still give no place, and the plan's own rule (2.2: "short titles with a place") is not applied to them.**
   - "Collect the paper medication charts" (`scenario.json.erb:328`). The plan's new aim description drops the only other mention of the charts. Sarah says "my desk drawer" only in two optional hub answers (`npc_sarah.ink:212,355,363`). Proposed: "Collect the paper drug charts (Sarah's desk drawer)".
   - "Confirm the isolation at the network map" (aim 3) does not say the map is in the IT office. Proposed: "Confirm the isolation at the network map (IT office)".
   - "Initiate backup recovery" (aim 4) names no object or room. Helen points to the console only in optional answers (`npc_helen.ink:83,301,409`). Proposed: "Choose a restore source at the backup console (incident room)".
   These are the exact "where do I go" gaps seven of the twenty students reported.
3. **Investigate the Attack.** Good. The SIEM and VPN titles now name the machine and the room. **m11 (minor):** "Get a briefing from Ravi Anand (IT Security)" is unchanged. "(IT Security office, your pass opens it)" matches what Sarah says (`npc_sarah.ink:356`).
4. **Authorise Network Isolation.** **m12 (minor):** the plan doesn't say where in the list the ICO task goes, and the aim description doesn't mention it. Put it before the map task, so the panel reads as "decide this before you cut", and add a clause to the description ("Helen also needs a decision on the ICO"). Otherwise an ICO task inside an isolation aim looks misfiled. On the contain-first branch the task stays open after the SEVER, which is correct: Helen says "Isolate the network, then come back and I'll send it" (`npc_helen.ink:150`).
5. **After the SEVER.** **m13 (minor):** this is the main "what now" moment left. Four barks fire within 16 seconds (Ravi 0.5 s, Helen 8.0 s, Sarah 11.6 s, David 16.1 s, `scenario.json.erb:882` comment), and each asks the player to come to a different person. See X9.
6. **Restore Safe Clinical Operations** and **NCSC Debrief** are clear once N2's backup title is fixed. Priya's bark says when to come (`dr_sharma` bark).

## Check 5: user decisions

- **D1 (three questions).** Fair, and the recommendation is sound. The three kept questions are the ones that test reasoning the player did not already show in play.
- **D2 (two kinds of verdict).** Sound, and the list is specific enough for a writer to follow. Putting ransom "pay" under "stronger call" and "board" under "trade" matches Helen's own replies (`npc_helen.ink:276-287`).
- **D3 (Bed 4 required).** Sound, and the mechanics now work (Check 1). The context could add that a player who hasn't answered sees "Assess Ward 7" open until Sarah hears an answer or Mr Ahmed dies (up to 22 minutes, `scenario.json.erb:658-665`). That is intended nagging, but the user should know. Title: see m10.
- **D6 (SEVER bypass).** The recommendation is fair. **m14 (minor):** the context leaves out the cost of closing it. The map has no gate today; `TODO.md:160-165` needs a new engine parameter (`requiresGlobal` on the NSM minigame), which needs unit tests, a test scenario and live proof under the standing rule for engine features. "Closing it makes the map refuse" reads like a scenario edit. Also see m7 for the lines that need softening if it stays.
- **D7 (the fine).** Sound. The figure matches the UK GDPR standard maximum, and the reprimand line is the realistic outcome for an NHS body. Keep it.
- **Q1 quiz.** Sound. Dropping the quiz costs Q1 nothing, because the closing already carries the accepted-risks point (m6), so the new closing statement can go too.

## Severity table

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | — |
| Major | 2 | N1 (new optional tasks reveal aim 4 early), N2 (three required tasks still have no place) |
| Minor | 24 | m1-m14; X1-X10 (extra cut candidates) |

## Verdict

**Build after two fixes.** Round 1 is properly closed: every blocker and major I checked holds against the code at the lines cited, and the ICO move fixes an early reveal the plan didn't mention. The two majors are small to fix. Guard the ransom and disclosure mappings on `network_isolated` (six appended mappings in place of four), and give the charts, map and backup tasks a place in their titles. A delta check of those two edits is enough; a full round 3 is not needed. The cut (about 19% on a run) is honest and well aimed but modest for the feedback. X1-X10 add about 260 words on a run with no coverage loss, and I'd offer them to the user as a block.

Note: running `ink_count.py` from the repo root writes `ink_counts.json` into the current directory. I removed the one my run created (untracked). The builder should change the script to write to its own folder.

## Planner handover (context limit reached before the plan was edited)

Status: counting scripts fixed and rerun. `READING_CLARITY_PLAN.md` and the Planner response table are NOT yet written. Nothing else touched. Nothing staged or committed.

### Done
- Scripts in `tmp/handover/sis01_reading/`: `ink_count.py` writes `ink_counts.json` beside itself; `walk.py` reads `sis01.json` beside itself (rendered from the ERB with `BreakEscape::ScenarioBinding.render`, command in the script header), skips `puzzle_graph*` keys, writes `rows.json` beside itself and prints disjoint categories; `pathcount.mjs` late state now sets `helen_met`, `david_met`, `ravi_met`, `hartley_met` true. Outputs: `ink_count_out.txt`, `pathcount_out.txt`.
- Corrected before figures. Ink unchanged: 8,923 speech + 1,453 choice (debrief 2,649). Scenario strings 4,836 -> 4,799 (37 hidden label words removed). Observations incl. variants 1,040, document text 1,959, barks 435, minigame and other 1,365 (disjoint). Run: speech 4,954 (debrief 980), choice 2,502 (debrief 270), total ink 7,456; other speech 3,974 (was 4,270), choice 2,232 (was 2,245). All-branch total 16,222 -> 16,185. Run total 12,613 -> about 12,260 (scenario run about 4,260, objectives 548).
- Draft after figures (to put in the plan): all branches about 12,870 (-20.5%); thorough run about 9,940 (-19%). Debrief after about 1,420 all / 660 run (C10 no longer adds a closing statement: 383 -> 150, run saving 110). Start-knot run savings halved for the double count: C23 70->60, C24 45->40, C29 65->55; NPC ink run savings sum 695 (not 720). Documents restated text-only (C12 217->184, C13 100->94, C14 195->122, C15 165->55 keeping its closing "isolate first" line, C16 125->60, C17 212->100, C18 250->80, C19 124->85); C20 is all observations 1,040 -> about 670 (cap 15 gives 655; two exemptions). Reading time on a run: about 49 minutes -> about 39 (speech and documents 9,760 -> 7,725 words); debrief 6.25 -> a little over 3 minutes.

### To do in the plan (verified facts)
- N1: six appended mappings for ransom/disclosure, all with `network_isolated` guard. Helen (6 now; new 6,7,8): `global_variable_changed:ransom_advice`, `value !== "" && globalVars.network_isolated === true`, completeTask ransom task; `global_variable_changed:network_isolated`, `value === true && globalVars.ransom_advice !== ""`, same; `game_loaded`, both globals. Hartley (2 now; new 2,3,4) the same with `patient_disclosure`. Sarah 23,24 and Ravi 8 as before: 11 appended in all. Mechanism confirmed: `objectives-manager.js:995` calls `revealAimForTask`; `:1154-1165` reveals a locked non-story-gated aim. Helen's `ransom_talk` has no gate beyond `not ransom_discussed` (`npc_helen.ink:417-418`), Hartley's `:240` only `patient_disclosure == ""`. Add a route: ask Helen about the ransom before the cut and check aim 4 stays hidden.
- ICO move benefit: an early ICO notice today completes a task in locked aim 4 and reveals it (`:995`, `:1154-1165`); in aim 3 it no longer does.
- N2 titles: need real names from `scenario.json.erb` (collect_mar_charts task `:328`; map is in `it_security_office` object `network_map_screen`; console is `backup_console` in `major_incident_room`; Sarah's drawer `npc_sarah.ink:355,363`). Proposed: "Collect the paper drug charts (Sarah's desk drawer)", "Confirm the isolation at the network map (IT office)", "Choose a restore source at the backup console (incident room)".
- m1 `:116` not `:118`. m3 Q5 row "if the ransom was discussed" (`:316`). m4 C23 keeps Ravi's `[What's stopping you isolating?]` answer (`npc_ravi.ink:73-75`, only start mention of two signatures). m5 C10 names `npc_sharma.ink:362`. m6/X10: C10 adds no closing statement; `:402` and `:411` carry it; update Q1 row (6.1), section 0, Q1 quiz decision and C11. m7 soften David `npc_david.ink:371` and the map `severReadyHint` with the aim description (`network-segmentation-map-minigame.js:292-317`). m8 3.1 Article 34 gap: Hartley already gives a reason per answer (`npc_hartley.ink:157,161,165`). m10 title "Look at Bed 4's monitor, then tell Sarah when the monitors will be back"; D3 context: open until Sarah hears an answer or Mr Ahmed dies (up to 22 minutes, `:658-665`). m11 "Get a briefing from Ravi Anand (IT Security office, your pass opens it)". m12 ICO task goes before the map task in aim 3, description gains "Helen also needs a decision on the ICO". m13 see X9. m14 D6 context: closing needs a new engine parameter (`requiresGlobal` on the NSM minigame, `TODO.md:160-165`) with unit tests, test scenario, live proof. m2 done in scripts; fix C20 scope, the scenario sum and 1.1 method text (mention hidden labels skipped, started-state flags).
- X rows (all checked, coverage holds unless noted): X1 ICO tablet `:2856` Obligation para 29 + Art. 33(3) block 26 -> 7 words, net -48 (C12 then keeps neither; IG briefing `:2874` covers Art 33(1),(3),(4); Q10 keeps IG briefing, Hartley, Helen start). X2 reinfection bullet at `:2546,2558,2587,2607` (9 words each; 3 shown per run) and outcome lines (13 words) on NAS and tape outcomes: remove, add one line to console `postitNote` (7 words) and keep the report's closing "isolate first" line (C15); the engine confirm dialog already warns (`backup-recovery-minigame.js:378-390`); there is no console header field, the review's "header" does not exist; run saving about 33, all-branch about 55. X3 console and report observations to 10 words: only -10 beyond C20. X4 `npc_ravi.ink:180` -17; Q17 row drops "Ravi post_isolation", keep David `:140`, Priya `:173`, Extract; NS row cites `:185`, unaffected. X5 `npc_ravi.ink:173` cut (16 words) and the two pump branches `:175-179` replaced by one 11-word line: about -24. X6 cut the brief's sentence "Ward 7's central monitoring has been dark since 22:30, and the IT team has been up all night." (18 words, unvoiced; `scenario.json.erb:130`). X7 Sarah `:335-339` option (26 + 6 choice words; `topic_ransomware` used nowhere else; GBP 1.2m stays on the ransom notes `:1436,2111,2846`): -31. X8 `npc_hartley.ink:134` -10. X9 drop Sarah's bark (`scenario.json.erb:877-881`, 12 words) and Ravi's authorised bark (`:1815-1820`, 10 words); David's `isolation_cost` already tells the pump console loss (`npc_david.ink:197,208`); builder updates the bark-timing comment at `:882`; removes clips, no re-voice: -22. X10 folded into C10.
- Deeper tier (m9), run savings, for a user decision (all keep every row except where noted): DC1 observations cap 10 not 15 (all 1,040 -> 453 with no exemptions; about -150 beyond C20, none); DC2 Mrs Kowalski to the Bed 2 warning only (`npc_bed5_patient.ink`, about -235, none, yes); DC3 Sarah hub drop `:340` and `:345` (-70, none, yes); DC4 debrief with no quiz questions (-110; Q8, Q12, Q13 lose their active moment; no); DC5 Priya `closing_questions` to one question (-50, none, yes); DC6 remove Backup Status Report (-55; Q9, Helen `:209,:220` point at it; no); DC7 remove Handover Notes (-85; Bed 4 and Bed 2 evidence; no); DC8 remove Incident Timeline (-60; Q6, E4; no); DC9 Safety Case Extract drop the HC-007 block (-47; Q15 held by credits and Helen; yes); DC10 signed forms to titles only (-60; Q8 loses one of five sources; yes); DC11 Helen `backup_advisory` and `post_backup` one line each (-80; keep `:217-220` and `:334`; maybe); DC12 David register answer in `hc001_questions` (-60; Exception Register covers Q1, Q2; yes); DC13 pharmacist hub `:129`, `:133` (-45, none, yes). Sum all about 1,107, giving about 28% on a run; the "yes" subset about 717, giving about 25%.
- Section 5.5 table, 5.3 tables, C20 row, 1.2 totals, section 0 percentages ("about a fifth" stays true), section 7.2 route list (add the ransom-before-cut route), and the Q10/Q17/Q1/Q5 rows in section 6 all need the edits above.

### Then
Append the Planner response table (every finding: N1, N2 fixed; m1 to m14 fixed; m2 fixed in scripts and plan; m9 added as a user decision; X1 to X10 added with X3 reduced to -10, X2 reworked to the post-it, X10 folded into C10, X6 as the brief sentence; nothing withdrawn except X2's "console header" wording; nothing deferred).

## Planner response

All findings are dealt with in `READING_CLARITY_PLAN.md`. Nothing is deferred. One piece of finding wording is withdrawn (X2's "console header"), and the other fixes are made as the review asked, with the adjustments noted. The counting scripts were fixed first and rerun; the plan's before figures are the corrected ones (16,185 words on all branches, about 12,260 on a thorough run), and the headline after figures are about 12,870 (−20.5%) and about 9,940 (−19%).

| Finding | Outcome |
|---|---|
| N1 | Fixed. Six appended mappings for the ransom and disclosure tasks, all guarded on `network_isolated`: for each task, one on the answer's global, one on `network_isolated`, one `game_loaded` twin. Nine mappings are appended in all with Sarah's two and Ravi's one. A route that asks Helen about the ransom before the cut is added to the build checks |
| N2 | Fixed. Titles: "Collect the paper drug charts (Sarah's desk drawer)", "Confirm the isolation at the network map (IT office)", "Choose a restore source at the backup console (incident room)" |
| m1 | Fixed. `npc_helen.ink:116` for the late send (and `:173` for after isolation) |
| m2 | Fixed in the scripts (no double-counted introductions, hidden labels skipped, observations counted once) and in the plan: C20 now covers observations only, and the scenario figures use the corrected sums |
| m3 | Fixed. The Q5 row says "if the ransom was discussed" |
| m4 | Fixed. C23 keeps Ravi's `[What's stopping you isolating?]` answer |
| m5 | Fixed. C10 names `npc_sharma.ink:362` |
| m6 | Fixed. C10 adds no closing statement; `:402` and `:411` carry it. Q1 row, C11, section 0 wording and the quiz decision updated |
| m7 | Fixed. David's `topic_dual_auth` answer and the map's `severReadyHint` are softened with the aim description if the bypass stays (2.3, C39) |
| m8 | Fixed. The 3.1 Article 34 gap says Hartley already gives a reason with each answer |
| m9 | Fixed by adding the deeper cut as a new user decision, D8: 13 candidates, the coverage row each puts at risk, a recommended subset (about 25%) and the full set (about 28%) |
| m10 | Fixed. Title "Look at Bed 4's monitor, then tell Sarah when the monitors will be back"; D3 now says the task stays open for up to 22 minutes |
| m11 | Fixed. "Get a briefing from Ravi Anand (IT Security office, your pass opens it)" |
| m12 | Fixed. The ICO task is listed before the map task in aim 3, and the aim description gains "Helen also needs a decision on the ICO" |
| m13 | Fixed through X9 (two of the four barks dropped) |
| m14 | Fixed. D6 and C39 state that closing the bypass needs a new engine parameter, unit tests, a test scenario and live proof |
| X1 | Added (C12): the Obligation paragraph and Art. 33(3) list become a one-line pointer to the IG briefing. Net about −48 |
| X2 | Added as C15a, reworked: the review's "console header" does not exist, so the single statement goes on the console post-it (7 words); the report keeps its closing "isolate first" line and the engine's confirm dialog already warns. The "console header" wording is withdrawn. About −33 on a run |
| X3 | Added as C20a, reduced: the observations are capped at 10 words, worth only about −10 beyond C20 |
| X4 | Added in C34a (`npc_ravi.ink:180`, −17). The Q17 row no longer cites Ravi `post_isolation` |
| X5 | Added in C34a (`:173` cut, the two pump branches replaced by one line), about −24 |
| X6 | Added as C37: the brief's sentence "Ward 7's central monitoring has been dark since 22:30, and the IT team has been up all night." is cut (−18) |
| X7 | Added as C34b: Sarah's monitoring station option dropped (−31) |
| X8 | Added as C34c: Hartley `:134` (−10) |
| X9 | Added as C40: Sarah's console bark and Ravi's authorised-path bark are dropped (−22); no re-voicing, the bark-timing comment is updated |
| X10 | Folded into C10 (no new closing statement), with the Q1 row, section 0 wording, the Q1 quiz decision and C11 updated |

Also done from the handover: the ICO move is listed as a benefit (an early notice no longer reveals the locked aim 4), and the corrected reading time is about 49 minutes before, about 39 after.
