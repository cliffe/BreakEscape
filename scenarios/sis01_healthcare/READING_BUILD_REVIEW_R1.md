# sis01 reading and clarity build: implementation review R1

Reviewer: fresh implementation reviewer (read only). Subject: `27d19742a..HEAD` on branch sis01-reading. Spec: `READING_CLARITY_PLAN.md`, section 8 overrides.

Findings are tagged **blocker**, **major** or **minor**.

## Checks run

- `ruby tools/check_mapping_index_drift.rb main`: `MAPDRIFT-CHECK 1 scenarios, 0 failures`.
- All 11 ink files recompiled to scratch with `bin/inklecate`: every compiled JSON equals the committed one.
- `dialoguelint.mjs`, `inklint.mjs`: no findings (max line 30 words, Priya).
- `tagdiff.mjs --ref 27d19742a`: no tag added or removed in any file. Structural changes are the planned ones (Hartley `patient_data` now diverts to `disclosure_law`; Helen, Sarah, Mrs Kowalski options cut; Priya `hc001_valid` quiz and two closing questions cut; Priya `risk_review` loses its `sarah_given_soon_estimate` line).
- `validate_scenario.rb`: 0 errors, 18 warnings (all pre-existing suggestions). It regenerates the dungeon graph: the committed `dungeon_graph.md/.html` are stale (19 tasks, 6 optional; ICO action now on `authorise_isolation`). I reverted the regenerated files so the tree is as I found it.
- `node --test` on `sis-debrief-misses`, `sis-gate-items`, `sis01-ui-minors`: all pass. Rails tests not run (they touch the test DB).
- Rendered mapping counts: Sarah 23 -> 29, Ravi 8 -> 9, Helen 6 -> 7, Hartley 2 -> 3; every other NPC unchanged. Matches the brief.

## 1. Build against the plan

Every change-list row C1 to C40 is present. Spot checks against the plan:

- C2 keeps `:106` word for word (`npc_sharma.ink:106`); C4 keeps `:191-192`; C8 keeps the Q5 line (`npc_sharma.ink:310`); C9 keeps the owner-approved SIEM pair (test passes); C10 keeps the quiz and the ALARP line (`npc_sharma.ink:348-356`); C11 one closing question (`npc_sharma.ink:399-401`).
- C12 to C19 in `scenario.json.erb` (ICO tablet ~2932, IG briefing ~2950, Safety Case Extract ~2962, status report ~2684, cards ~2624-2681, timeline ~2198, register/audit ~2971-2980, forms ~1815 and ~2263, handover ~1587). Form `name` strings unchanged, so `puzzle_graph_and_with` still matches.
- C20 observation cap: only two strings over 15 words remain, the monitoring station (21, an allowed exemption) and the Bed 2 pump (16).
- C35 to C40 objectives and mappings as specified; `severReadyHint` and David's `topic_dual_auth` both say "should" (`npc_david.ink:368`).

Learning coverage (6.1, 6.2): every row still has a live line. Q1 `npc_sharma.ink:347-350`, `:401`; Q2 `:185` plus audit item 2; Q5 `:310`; Q8 `npc_ravi.ink:73-75`, `npc_david.ink:367-368`; Q9 status report RTO/RPO header plus `npc_helen.ink:224-225`; Q10 `npc_hartley.ink` `disclosure_law`; Q11 `npc_sharma.ink:106`; Q14 `:191`; Q15 `npc_helen.ink:243-244` plus credits plus audit item 4; Q16 `npc_pharmacist.ink:106`; Q17 `npc_david.ink:137`; E6 `npc_helen.ink:327`; RMG `npc_ravi.ink:259`; F hashing `npc_david.ink:254` plus extract HC-003 evidence; Tools and Standards now has the extract header line.

- **minor** The 6.3 standards line went in (`scenario.json.erb` Safety Case Extract text). The plan says "only on a yes" and section 8 records no yes; the builder brief (`tmp/handover/sis01_reading/BUILDER_A_HANDOVER.md:18`) told the builder to add it. Confirm the owner said yes, or note it in section 8.
- **minor** C19 also cut "Note: bedside alarm is the ONLY alert we have. No remote notification." from the handover notes. It is Bed 4 evidence; the monitoring station observation and Bed 4 monitor ("Nobody at the desk can see it") still carry it, so nothing is lost, but it went beyond "lines Sarah says aloud".
- **minor** C17 dropped the audit's fix lines ("Replace persistent VPN with time-limited brokered access", "add immutable or air-gapped recovery path"). Not in any coverage row, but they were the only in-play statement of the remedy.
- **minor** Unplanned cuts: Priya's `risk_review` "soon" line and Hamza's alarm-fatigue line ("You see a warning forty times a shift, you stop reading it", `npc_pharmacist.ink:58`). Both are covered elsewhere (Bed 4 verdict; Sarah `npc_sarah.ink:233` and Priya's pump quiz). Record them in the plan or log.
- **major (process)** Build checks in plan 7.2 are not done: `scripts/ink_runtime_check/sis01_routes/` holds only an untracked `route.js` with no route files, `missions.json` has no sis01 entry, `tools/reading_count/` is untracked, section 1.2 has no measured after figures, and the dungeon graph is stale. The memory rule "Ink routes before hash" applies: no hash should go to AC0 until the routes run, above all the deadline-fires-while-aim-3-locked and reload-between-answer-and-cut routes.

## 2. eventMappings

All nine new mappings are appended last (rendered indices: Sarah 23-28, Ravi 8, Helen 6, Hartley 2), with the guards, `onceOnly` and `game_loaded` twins exactly as plan 5.5. Sarah index 2 and the two C40 mappings keep their position, pattern, condition and `onceOnly`.

Open-task walk, per required task:
- `helen_ico_advisory` (now aim 3): completes on early, after-isolation and late sends (`npc_helen.ink` `helen_persuaded`, `ico_send_after_isolation`, the deadline branch); skipped by Sarah 27/28 when the debrief starts unsent. `debrief_started` is set by both Sharma relays and by Sarah 16 / Sharma 3-4 on the deadline. No branch leaves it open.
- `ravi_signoff`, `david_safety_case` on the bypass: skipped by Sarah 7/8 (unchanged). `authorise_isolation_panel`: Ravi 5 on any `network_isolated`.
- Aim 4 unlocks on `network_isolated` through Sarah 3/5 whatever aim 3 shows, so the contain-first branch never blocks.
- `advise_helen_ransom`, `tell_hartley_disclosure`: optional, so they cannot hold aim 4. Before-cut answer -> Sarah 23/24; after-cut answer -> Helen 6 / Hartley 2 (registered because the player is in the incident room); reload -> 25/26. Sound.

No findings beyond the untested route noted above.

## 3. Builder questions

**3a. Helen's joint-decision lines cut (bypass branch).** The lesson still lands. On the bypass the player gets Ravi's bark ("I never signed for it", Ravi mapping 6), Ravi's `bypassed_isolation` knot (`npc_ravi.ink:87-109`, now naming David: "David would've known which"), David's bypass knot (`npc_david.ink:79-97`), Priya's verdict ("waiting for it was the stronger call", `npc_sharma.ink:205`), and the credits ("Joint sign-off skipped"). Helen's version sat behind an optional HC-007 question, so few bypass players heard it. No change needed.

**3b. "the overdue rehearsal" in the closing.** Not explained for every player. The 19-month lapse now lives only in Helen's optional HC-007 answer, the Safety Case Extract, audit item 4 and the credits, which roll after the closing. A player who skipped all three hears an unexplained reference. **minor** `npc_sharma.ink:393`: make it self-explaining, for example "the isolation rehearsal nobody had run for nineteen months" (+6 words, re-voice one line).

**3c. Framing line in `main_debrief`** (`npc_sharma.ink:81`). It is an announcement, and the debrief does not keep the promise: many branches give no verdict in those terms ("Good" at `:118`; "that was luck" at `:103`; "done properly" at `:239`; "gets Article 34 backwards" at `:256`; the NCSC lines; the `pump_dose_error` branches). **minor**: cut the sentence (leave "Patients first.") and let the verdicts speak. If the owner wants the signpost, keep it but make every verdict use one of the two phrases.

**3d. "right" for correct answers, "stronger call" for the weaker ones.** Clear in most places: "right" means you chose well, "the stronger call" names what you should have done. Two weak spots. **minor** On the death branches "stronger call" reads as a euphemism: "Sarah was told 'soon', when escalating him early was the stronger call" (`npc_sharma.ink:94`) is also awkward to say. Suggest "He should have been escalated at half seven, not given 'soon'." **minor** The phrase "a trade you can defend" appears in four sections back to back (`:273,275,279,306,364,368`); a thorough run hears it two or three times. Acceptable as a signpost, but vary one of them.

**3e. Sarah mapping index 2 with no action.** Safe. The server never runs eventMappings (`lib/break_escape/declared_grants.rb:37` `NEVER_RUN_KEYS`); task completion is validated by id in `Game#complete_task!` (`app/models/break_escape/game.rb:5731-5732`, "Task not found"), so even the old dangling id would only have returned an error. On the client the mapping builds with no action (`npc-manager.js:1495-1530`), opens no conversation (`:1774-1777`) and only records its once-only trigger, which is what keeps later indices stable. The validator accepts it (0 errors). Old games keep their frozen `scenario_data` with the old task and mapping, which still work.

**3f. New audit owners.** No clash. "H. Carver (CIO)" matches `CAST_DESIGN.md:21` and the timeline's "(H. Carver)"; "D. Osei (Clinical Engineering)" matches `CAST_DESIGN.md:20` and David's own line "Audit told us to build a medical device risk register, and we never did" (`npc_david.ink:151`). "IT Infrastructure" and "Emergency Planning" are departments, not people, and match the information pack's "infrastructure team". Fine.

**3g. Invented lines.** Hamza's "Right. I've six charts to get through." (`npc_pharmacist.ink:135`) fits his numbers-and-checks voice and the six-bed ward; but it replaced his last reminder of the pump rule, so Hamza now states it only in the optional override answer (`:78-80`). Plan C31 wanted Hamza once, and that is once, so acceptable. Mrs Kowalski's "Wait till my daughter hears." (`npc_bed5_patient.ink:51`) is in voice (her daughter was already in the old line) and gives her some humour. Both fine.

**3h. Signed-form times** (Tue 4 Nov 2025, 08:05 and 08:12). Consistent with the story clock: brief at 07:30, Bed 2 bag at 07:45, Helen's "isolating within the hour", Board at nine, VPN log dated Tue 2025-11-04. The ICO countdown runs fast and shows hours left, not a time of day, so no on-screen contradiction. **minor**: the times are fixed, so a player who gets David's sign-off first still holds a form saying Ravi signed seven minutes earlier. Harmless; could drop the minutes ("Tue 4 Nov 2025, morning") if wanted.

## 4. Clarity walk (new player)

Aim 1 now says why and where. Aim 2 tasks name the laptop and terminal. Aim 3 lists Ravi, David, Helen, then the map, each with a room. Aim 4 names the console and room.

- **minor** On the contain-first branch the player has decided with Helen, yet "Decide with Helen when the ICO hears" stays open after the cut. Helen did say "come back", so it works, but the title could read as "you haven't done this". Acceptable; a playtest will tell.
- **minor** Room names are mixed: "incident room" in four titles, "Major Incident Room" in `verify_drug_library` (unchanged). Make them one.
- **minor** "Advise Helen on the ransom (Board at nine)": the bracket is flavour, not a place, unlike every other bracket. Consider "(incident room)".
- **minor** Hartley's hub choice "[What data are we responsible for?]" now gets "The ICO will ask whether it was taken, or only locked." (`npc_hartley.ink:64`): the answer to the question (half a million records, diagnoses, next of kin) moved into her intro, so the reply no longer answers what was asked. Either relabel the choice ("Was patient data taken?") or start the knot with a short answer.
- **minor** After C32, `patient_data` always diverts to `disclosure_law` (`npc_hartley.ink:67,71,76`), so a player who already asked "[What do we have to tell the ICO, and when?]" hears Articles 33 and 34 a second time. Divert to `hub` when `topic_disclosure` is already set.
- **minor** Helen's `backup_advisory` ends "Pick the one you can defend." (`npc_helen.ink:214`) but the line naming the three sources was cut, so "the one" has no antecedent. "Pick the source you can defend."

## 5. Tone

Most rewrites read as people talking. Ravi is clearly tired and northern ("That's us cut.", "SIEM's on my laptop. Only clean machine in here."); David hedges ("Provided I can be reached..."); Hartley cites articles formally; Sarah gives orders ("Next time, read it out to me first."); Mrs Kowalski is funny and self-centred. The aphorism endings named in 4.2 are gone.

- **minor** Priya's two wrong pump answers both turn on "counting on" ("That's what the attacker counted on", "That's the habit they were counting on", `npc_sharma.ink:124,126`). Vary one.
- **minor** Helen's "The Board's waiting on me." as her introduction (`npc_helen.ink:64`) is in voice but drops what she does; a first-time player learns she runs the response only from context. Fine for her, noting it.
- Nothing reads as confusing beyond the items in section 4.

## 6. Anything broken

- No tag removed (tagdiff). Every mapping trigger global is still set: `monitoring_station_viewed` (onRead), `ransom_advice` and `patient_disclosure` (ink `#set_global`), `siem_missed_alerts` (SIEM minigame), `debrief_started` (relays).
- Locals left unused after cuts: `asked_dual`, `asked_exception` (Helen), `topic_ransomware` (Sarah). Harmless; remove if wanted (**minor**).
- No document an NPC points to was cut. Helen's "The status report's in the console" and "The report gives both for each source" stay true (the report now gives RTO and RPO per source). The ICO tablet points to the IG briefing, which is beside it.
- `TESTING_WALKTHROUGH.md:47,127,319` still describe `check_monitoring_station`; planned for 7.3 (last).

## Severity table

| Severity | Count | Items |
|---|---|---|
| Blocker | 0 | |
| Major | 1 | Plan 7.2 build checks not done: no sis01 route files, no measured after-counts, stale dungeon graph, scripts untracked |
| Minor | 18 | Standards line without a recorded yes; handover alarm line; audit fix lines; unrecorded cuts; overdue-rehearsal reference; framing line; death-branch "stronger call"; repeated "trade you can defend"; fixed form times; ICO task after contain-first; room naming; ransom task bracket; Hartley data question; Hartley repeat of the law; Helen "the one"; "counting on" twice; Helen intro; unused locals |

## Verdict

The build matches the plan and section 8. Mappings, counts, guards and twins are correct; no task can stay open; every lab sheet question and CyBOK topic still has its line. No blockers. Fix the small text items (3b, 3c, Hartley's data question and repeat, Helen's "the one") in one pass, then run the sis01 route set and regenerate the graph before a hash goes to AC0.
