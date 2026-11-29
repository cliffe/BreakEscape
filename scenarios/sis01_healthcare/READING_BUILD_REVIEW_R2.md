# sis01 reading and clarity build: review R2 (dialogue and build)

Reviewer: fresh round 2 reviewer (read only). Subject: the fix commits `9bc62741d..HEAD` on branch sis01-reading (ad11f7dd9, c4bc3780b, 066d31334, 141b4d258, 6141384df, 2fb7d3847, 366399468, 0867005ca). Line numbers are at HEAD.

While I was reviewing, four more commits landed on the branch (1acd83e50, ea7566536, 6729402f9, 5fff6b328: counting tools, the mn28 credits fix, the regenerated dungeon graph, and measured counts). They change no ink. I re-ran the mapping check and all routes at `5fff6b328`, and the results are the same.

Findings are tagged **blocker**, **major** or **minor**.

## Checks run

- `ruby tools/check_mapping_index_drift.rb main`: `MAPDRIFT-CHECK 1 scenarios, 0 failures` (at 2050b0559 and at 5fff6b328). The only erb mapping edit is the bark text of Ravi's mapping 8, with no mapping added, removed or moved.
- All 164 route files in `scripts/ink_runtime_check/sis01_routes/`: **164 pass, 0 fail**, at both HEADs. 45 routes end at a hub with "[stopped: no pick]", which is how those routes are designed to end, not a failure. The longest run without a choice anywhere is 9 (Sarah's arrival in r01 and r70, exactly at the limit). Priya's longest run is 7.
- All 11 ink files recompiled to scratch with `bin/inklecate`, and every compiled JSON equals the committed one.
- `dialoguelint.mjs` and `inklint.mjs` on sis01: no findings (Priya's longest line is 30 words).
- `node --test` on all six `test/js/sis*.test.mjs`: 61 pass, 0 fail (this includes `sis-debrief-misses`, which asserts the D173 pair).
- `tagdiff.mjs --ref 9bc62741d` for each changed NPC, compared with the commit messages: see section 3.
- No banned words and no "not X, it's Y" in the added lines.

## 1. Round 1 findings, one by one

### Dialogue review majors

| # | Status | Where |
|---|---|---|
| MJ1 template | Fixed. "the stronger call" and "a trade you can defend" are gone from every ink file. Each verdict now ends on its reason | `npc_sharma.ink` throughout |
| MJ2 Bed 4 death | Fixed. Both branches give the reason (obs borderline at half six, needed escalating at half seven). This matches the handover (`scenario.json.erb:1587`) and Amy (`npc_patrol_nurse.ink:49`) | `npc_sharma.ink:94-97` |
| MJ3 "hours from the start" | Fixed, using the proposed line | `npc_sharma.ink:100` |
| MJ4 aphorism | Withdrawn. **The withdrawal is sound**: D173 is owner-approved, and `test/js/sis-debrief-misses.test.mjs` asserts the line. Now that Ravi's :118 telling is cut, "missed yesterday" can be heard at most once per run: Ravi's confession (`npc_ravi.ink:254-255`) needs `siem_escalated`, and Priya's (`npc_sharma.ink:336`) needs `siem_missed_alerts` | `npc_sharma.ink:335-336` |
| MJ5 long run | Fixed as far as the locked lines allow. The ALARP line (`:360`) has to stay under C10. The "same kind of call" line is folded into each branch, and "One last thing" is folded into the closing line. The run from the risk answer to the closing choice is now at most 7 | `npc_sharma.ink:360-398` |
| MJ6 Ravi on isolation | Fixed, and it is a real answer: what the cut stops, then what it costs (EHR copy, pump console). See m2 and m3 | `npc_ravi.ink:270-271` |
| MJ7 Hartley on data | Fixed, and it is a real answer: "Everything on the EHR. Diagnoses, medicines, home addresses, next of kin." It no longer repeats "half a million". "Home addresses" sets up Priya's point about scams at `:258` | `npc_hartley.ink:64` |
| MJ8 "from twenty to eleven" | Fixed: "Their seventy-two hours started at twenty to eleven", which matches "Their clock started" two lines above | `npc_helen.ink:72` |
| MJ9 SIEM bark | Fixed. It works on its own: "That's time" is only ever true, because `siem_missed_alerts` is set only when the timer reaches zero (`siem-dashboard-minigame.js:377-378`, `:898`). The other finish path (`:752`) needs every critical alert escalated. See m4 on the LSASS wording | `scenario.json.erb:1893` |

### Dialogue review minors

mn1 to mn16, mn18 to mn25 and mn27 are fixed at the lines the commit messages name (checked: `npc_sharma.ink:81,113,115,168,180,207,245,279,297,310,370,372`; `npc_ravi.ink:90,99,102,118`; `npc_david.ink:63,85,91,97`; `npc_helen.ink:104,213-214`; `npc_pharmacist.ink:58,102`; `npc_bed5_patient.ink:104`; `npc_sarah.ink:312`). mn6 was fixed with a different line, and that line has a fault (M1 below). mn17: Ravi's half is fixed, and withdrawing Priya's half is sound (see MJ4). **The mn26 withdrawal is sound**: in a patient chat a single option holds the line on screen, and nothing hangs on it. mn28 was deferred but is now fixed in ea7566536 (`scenario.json.erb:625`, the proposed wording).

### Build review R1

- **The major (process) is resolved.** The route set is tracked (164 routes plus the driver), section 1.2 of the plan has measured after-figures (`READING_CLARITY_PLAN.md:44-72`), the tools are committed under `tools/reading_count/` with a README, and the dungeon graph has been regenerated (6729402f9, 19 tasks). Not adding a sis01 entry to `missions.json` is explained (`READING_CLARITY_PLAN.md:76`) and holds up.
- Fixed: 3b (the rehearsal is now named, `npc_sharma.ink:397`; "yearly" and "nineteen months" match the extract at `scenario.json.erb:2962`), 3c (`:81`), 3d (both halves), 3h (form dates), Hartley's data question and the repeated law (`npc_hartley.ink:64`, `:80-84`), Helen's "the one" (`npc_helen.ink:214`), and "counting on" said twice (`npc_sharma.ink:125`).
- Not addressed and not recorded anywhere (all minor, as in R1): the 6.3 standards line has no recorded yes; the handover alarm line and the audit's fix lines are cut; the unplanned cuts are unrecorded; room names are still mixed (`scenario.json.erb:454` "Major Incident Room" against "incident room" elsewhere); the "(Board at nine)" bracket (`:477`); the unused locals (`npc_helen.ink:38,40` `asked_exception`, `asked_dual`; `npc_sarah.ink:40` `topic_ransomware`). See m12.

## 2. The new lines

### Major

**M1 (major). Priya blames the missing sign-off on David even when David signed.** `npc_sharma.ink:207`: "You isolated without both sign-offs. … Without David, nobody checked what the wards would lose before the link went." This branch covers every cut without `network_isolation_authorised`, and that includes a player who holds David's sign-off but not Ravi's. That case can happen: David signs once HC-001 is assessed, the SIEM is triaged and the cost question is answered (`npc_david.ink:164-181`, `:213-224`), and he never waits for Ravi's sign-off. Ravi's needs the VPN find as well (`npc_ravi.ink:233`), so a player who escalates the SIEM but has not yet found the VPN login can hold David's form alone and cut. For that player the reason is wrong: David *did* check what the wards would lose, and it was Ravi's attacker-side check that was skipped. The fix pass wrote this line, and the old one ("waiting for it was the stronger call") never named who was missing. No route covers a David-only bypass (`r54b` and `r71` set neither form).
- Fix A, one line that fits every case: `Priya S.: You isolated without both sign-offs. It came out right, but the sign-off was the safety control. Each signature checks something the other can't, and one was missing when the link went.`
- Fix B: declare `VAR clinical_eng_authorised = false` in `npc_sharma.ink`, branch on it, and give the Ravi-missing case its own line, for example `Without Ravi, nobody confirmed the link you cut was the one the attacker was using.` Add a route with `clinical_eng_authorised: true, network_isolated: true`.

### Minor

| # | file:line | Finding | Suggestion |
|---|---|---|---|
| m1 | npc_david.ink:63 then the start of `safety_case_hc001` | "…one claim in the safety case with you. HC-001." [Go on, then.] "HC-001. Claim: …" says the claim ID twice in a row | End :63 at "…with you." or drop "HC-001." from the start of the next knot |
| m2 | npc_ravi.ink:271 | "Every ward loses the cloud EHR copy": Ward 7 lost it last night (`npc_hartley.ink:131` "Every other ward can still read the vendor's cloud copy"). "Cloud" also brings to mind the "Vendor Cloud Backup" restore source | `Every other ward loses the EHR copy, and the pump console goes dark.` |
| m3 | npc_ravi.ink:271 vs npc_david.ink:187-194 | Ravi's restored answer hands over the answer to David's last sign-off question ("What do the wards lose?"). This is acceptable as scaffolding, since the player has to ask Ravi and still has to pick, but the David quiz is easier for those who did | Accept, or have Ravi name only the pump console and leave the EHR to David |
| m4 | scenario.json.erb:1893 | "Something reading passwords off the domain controller" is a fair plain-English gloss of LSASS memory access (credential dumping: LSASS holds hashes, tickets and sometimes plaintext). "Off" suggests reading from outside, though, and the student has to match the bark to the row "DC01 / LSASS memory access by non-system process" before running again | `Something on the domain controller reading passwords out of memory.` That keeps the match to DC01 and teaches what LSASS access means |
| m5 | npc_ravi.ink:90 | "You needed David as well as me." It is true, but the emphasis is wrong when David had already signed (the same case as M1). Ravi's knot does not read `clinical_eng_authorised` | `You needed both of us. It's in the procedure.` |
| m6 | npc_helen.ink:213-214 | "the command board" and then "the Board" in two lines in a row. Spoken, the two "boards" run together | `The console by the incident board…`, or `…defend to the directors.` |
| m7 | npc_sharma.ink:277 | "so you won those hours on a risk" is an odd idiom | `…so you bought those hours with a risk. Write it down.` |
| m8 | npc_sharma.ink:379-383 | "Isolation was the same kind of call" has to look back for what "kind" means. When `pump_console_advice` is empty, the line before is the ALARP line, so the comparison is vague. The old line had the same weakness, and the fold has copied it into three lines | `Isolation traded one risk for another.` as the first sentence of each branch |
| m9 | npc_bed5_patient.ink:104 | She asks "Someone got into it from outside?". "Someone changed it, yes" answers a slightly different question | `[Someone got in, yes. By hand is safer for now.]` |
| m10 | npc_sharma.ink:94-107 | On the Bed 4 death branch three lines in a row start "His… / He… / His monitor…" | Optional: `Mr Ahmed's obs were borderline…`, or start :107 with `The monitor went dark…` |
| m11 | scripts/ink_runtime_check/sis01_routes/r30d_hartley_law_then_data_no_repeat.json | The route asserts only `said`, so it would still pass if Articles 33 and 34 came back. I checked by hand that they don't | Split into two talk steps and put `notSaid: ["Article 33"]` on the second |
| m12 | see section 1, build review R1 | The R1 minors that were not fixed or recorded | Fix them, or record them in plan section 8 as accepted |

### Specific questions

- **Do the debrief verdicts say why?** Yes, every one, except M1, which gives a reason that is wrong in one reachable case. The trades name what was bought and what it cost (NAS `:277`, cloud `:279`, tape `:283`, Board `:310`, the three console stances `:368-372`). The clearly better calls say what should have happened (Bed 4 `:95-100`, ICO `:245`, disclosure `:258`, reinfection `:275`, early cloud `:281`, pay `:308`). Nothing reads as a rubric any more.
- **Bed 4 death:** handled with care. The line states the death plainly, gives the clinical reason from the handover, and avoids blame: "Sarah was told 'soon'" (not "you told her") fits Priya's "not here to blame anyone". "Monitors or not" in the other branch is good. The death leads straight into the incident point (`:107`), and the ending (`:418-420`) comes back to the family. No further change needed beyond the optional m10.
- **The restored answers:** both are real answers (MJ6, MJ7 above).
- **`patient_data_law`:** sound. All three `patient_data` choices divert to it. It goes back to `hub` when `topic_disclosure` is set and to `disclosure_law` otherwise, and `disclosure_law` sets `topic_disclosure` (`npc_hartley.ink:92`), so the hub option at `:252` hides afterwards. In both orders each article is heard once (r30, r30d, plus a manual run). A three-line knot is fine. An inline conditional in each branch would do the same.
- **SIEM bark:** it makes sense cold (MJ9) and the LSASS gloss is accurate (m4 is a wording nit).
- **No AI tells** in the new lines. Short sentences, character voices kept: Ravi ("Costs them, mind."), Hamza ("A busy nurse taps yes."), David ("I'm one phone call away."). The one trace is Priya's "That's the trap." (`:125`), which is terse but fine.

## 3. Structure

- **Tagdiff against the commit messages:** they match. Sharma shows exactly the two listed changes (the divert `isolation_review -> regulatory` removed, and the condition `not network_isolated` added at L220). Hartley's 16 differences are the new knot `patient_data_law` and its three choice diverts. Ravi, Helen, David, Sarah, Hamza and Mrs Kowalski show "structure unchanged", as their messages say ("no tag, knot or global changed"). 0867005ca touches 42 route files, which fits "39 gain the pick" plus the six `said` edits overlapping.
- **The never-isolated debrief now asks "Who should decide on isolation?"** That is right for a player who never isolated. The likeliest reason they never cut is that they never got both sign-offs, so HC-007 is the lesson they missed. The answers make sense without a cut ("Isolating takes the EHR copy off every ward…" is a general point), and the empty branch at `:220-221` correctly skips the printouts verdict. It also breaks what used to be a 10-12 line run. A lead-in such as "Next time, who should decide?" would make it plainly forward-looking for this player, but that line is shared with every branch, so I don't press it.
- **eventMappings:** still append-only, with 0 drift failures.
- **Routes:** 164/164 pass, maxRun ≤ 9 everywhere.

## 4. Fun and learning (read as a student)

- **Priya, strong path (r50):** 44 lines, 10 choices, about 5 minutes. It reads as an assessor who has done her homework. Each verdict says what happened and why, and the quizzes come every 4-7 lines. The "known risk someone accepted" quiz followed by the normalisation-of-deviance closing is the high point and lands well. The longest stretch is the end (risk answer, ALARP, console, isolation, closing: 7 lines), which is acceptable but is the place a student will skim.
- **Priya, weak path (r54):** 36 lines, 8 choices. For a student who did little it is fair rather than punishing. Each "nobody did X" line is followed by what it cost ("they can walk back in the same way", "the recovery clock starts from now"). The new isolation question gives this player something to learn instead of a skipped section. It is engaging enough, and short enough.
- **Ravi (r24f):** short, tired and specific. The isolation answer now gives the student the trade in two lines and sends them to David, which shapes the next step.
- **David (r20):** the best teaching conversation here. It sets out claim, argument and evidence, judges the claim against the network, then asks the sign-off question, which is a real check. The repeated "HC-001" (m1) is the only snag.
- Overall: the pass did what it set out to do. The debrief no longer sounds generated, and the NPCs answer what they are asked.

## Severity table

| Severity | Count | Items |
|---|---|---|
| Blocker | 0 | |
| Major | 1 | M1 Priya's "Without David" is wrong when only Ravi's sign-off was missing (`npc_sharma.ink:207`) |
| Minor | 12 | m1 David says HC-001 twice; m2 Ravi's "every ward"/"cloud"; m3 Ravi pre-answers David's quiz; m4 LSASS gloss wording; m5 Ravi's "David as well as me"; m6 command board / Board; m7 "won those hours"; m8 "same kind of call" antecedent; m9 Mrs Kowalski choice; m10 His/He rhythm; m11 r30d lacks notSaid; m12 R1 minors still open |

## Verdict

**Fix M1, then ship.** Every round 1 major is fixed or soundly withdrawn, the R1 process major is closed, the mapping check is clean, and 164/164 routes pass. The one major is a single unvoiced line, and Fix A needs no new variable. Add a David-only bypass route with the fix. The minors can go in the same edit or be accepted. After that, a delta check of the changed lines is enough; no round 3 is needed.

## Fixer response

| Finding | Outcome | Reason |
|---|---|---|
| M1 Priya blames David when only Ravi's sign-off is missing | Fixed | Fix A, shortened to fit the 30-word cap: "Each signature checks something the other can't, and one was missing." New route r54c (David signed, Ravi not, bypass) asserts it and that neither "Without David" nor "Without Ravi" appears |
| m1 HC-001 said twice | Fixed | Dropped "HC-001." from the end of npc_david.ink:63 |
| m2 Ravi "every ward"/"cloud" | Fixed | "Every other ward loses the EHR copy, and the pump console goes dark."; r24f assertion updated |
| m3 Ravi pre-answers David's quiz | Fixed in d99f5f45d | Ravi now names only the pump console; the EHR copy is left to David |
| m4 LSASS gloss | Fixed | "Something on the domain controller reading passwords out of memory." (bark text only, no mapping moved) |
| m5 Ravi "David as well as me" | Fixed | "You needed both of us. It's in the procedure." |
| m6 board/Board | Fixed | Helen: "defend to the directors" |
| m7 "won those hours" | Fixed | "bought those hours with a risk" |
| m8 "same kind of call" | Fixed | "Isolation traded one risk for another." in all three branches |
| m9 Mrs Kowalski choice | Fixed | "[Someone got in, yes. By hand is safer for now.]" |
| m10 His/He rhythm | Fixed | "Mr Ahmed's obs..." and "The monitor went dark..." (the single-line else branch left as is) |
| m11 r30d notSaid | Fixed | Split into two talks, notSaid "Article 33" on the second |
| m12 R1 minors still open | Fixed in d99f5f45d | Room names unified, ransom bracket, audit fix lines and unused VARs done; the rest recorded in plan section 8 (Accepted during build) |

Update: m3 and m12 fixed in d99f5f45d.
