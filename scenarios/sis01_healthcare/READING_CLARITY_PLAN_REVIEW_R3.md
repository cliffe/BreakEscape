# sis01 reading and clarity plan: delta review, round 3

Subject: `scenarios/sis01_healthcare/READING_CLARITY_PLAN.md` (490 lines, on disk 2026-11-29). Compared against the round 2 findings, the handover note and the Planner response in `READING_CLARITY_PLAN_REVIEW_R2.md`. Read only; nothing staged or committed.

## Check 1: round 2 fixes

All present and correct unless listed under "Problems" below.

- **N1.** Present: plan 5.5 (`:353-361`), C35e (`:340`), route in 7.2 (`:444`, covers Helen and Hartley both). Appended after existing mappings; array sizes confirmed from the rendered scenario: Sarah 23, Ravi 8, Helen 6, Hartley 2 (starts `:804`, `:1768`, `:2285`, `:2363`). Indices 23-24, 8, 6-8, 2-4 are right. Every ransom and disclosure mapping carries `network_isolated`. See P2 for the reload twins.
- **N2.** Present: `:142` (drug charts, Sarah's desk drawer), `:147` (map, IT office), `:151` (backup console, incident room). The drawer is named in `npc_sarah.ink:212,355,363`; checked.
- **m1** `:154` (116, 165, 173). **m3** `:383`. **m4** `:312` and Q8 `:386`. **m5** `:277` and `:404`. **m6/X10** `:277,278,470`. **m7** `:162`, `:345`. **m8** `:183`. **m9** D8 `:472-490`. **m10** `:139`, D3 `:464`. **m11** `:143`. **m12** `:146,149`. **m14** `:345`, D6 `:466`. **m2** `:19-23`, C20 now observations only (`:297`).
- **X1** `:288`. **X2** `:292` (reworked to the post-it; the "console header" wording withdrawn, correctly: there is no such field). **X3** `:298`, **X4** `:325`, **X5** `:325`, **X6** `:343`, **X7** `:326`, **X8** `:327`, **X9** `:344`. X4/X5 line numbers check against `npc_ravi.ink:172-180` (`:173` is the 16-word "won't bring Sarah's station back" line; `:175-179` the pump branches; `:180` the VLAN line; the `:185` NS line is untouched).

## Check 2: mapping count

**The right number is nine**, as the plan says. The handover's 11 was a miscount. Count from the plan's table (`:353-361`) and from the handover items:

| NPC | New indices | Count |
|---|---|---|
| Sarah | 23 (`patient_bed4_deceased`), 24 (`game_loaded` twin) | 2 |
| Ravi | 8 (`siem_missed_alerts` bark) | 1 |
| Helen | 6 (ransom answer), 7 (`network_isolated`), 8 (`game_loaded`) | 3 |
| Hartley | 2 (disclosure answer), 3 (`network_isolated`), 4 (`game_loaded`) | 3 |
| **Total** | | **9** |

The handover's own item list gives 2 + 1 + 3 + 3 = 9; "11" does not match any listing. All nine are appended, none reordered (the plan's rule at `:349`, build check at `:446`). Twin coverage: Sarah's skip has its twin; Helen's and Hartley's three-mapping sets each have the `network_isolated` and `game_loaded` twins; the Ravi bark needs none (a one-shot bark must not replay on reload). Nothing else needs a twin. The ICO move and the C35a task removal change no mapping's position.

But C40 contradicts the rule (P1), and the Helen and Hartley twins may not fire on reload (P2).

## Problems

**P1 (major). C40 deletes two whole mappings, which the plan forbids elsewhere.** Plan `:344` says "Drop Sarah's console bark (`scenario.json.erb:877-881`) and Ravi's authorised-path bark (`:1815-1820`)". Each of those is an entire eventMappings entry (pattern, condition, onceOnly, bark, barkDelay and nothing else; checked at `:874-882` and `:1815-1820`). Deleting an entry before other entries shifts their index. `check_mapping_index_drift.rb` documents that the engine keys once-only records by index, so saved games would re-fire later once-only texts. This contradicts `:349` ("None is reordered or removed") and the check at `:446` would fail. Fix: C40 should say "delete only the `bark` and `barkDelay` fields and keep the mapping in place" (an inert mapping with a pattern, condition and `onceOnly`), and the risk column stays M. The bark-timing comment at `:882` sits inside Sarah's mapping and must move to a neighbour, not be deleted with it.

**P2 (minor, with a false claim). The `game_loaded` twins for Helen and Hartley probably never fire.** NPCs register their eventMappings when their room loads (`npc-lazy-loader.js:58-103`; `game.js:2246` registers only the start room before `game_loaded` is emitted at `game.js:2663`). Sarah is in the start room, which is why the aim relays at `scenario.json.erb:831-848` always listen. Helen and Hartley are not. Consequences: (a) mappings 8 and 4 can't catch a reload, though `:363` says they do; (b) after a reload, mappings 7 and 3 listen only once the player has re-entered Helen's or Hartley's room, so "answer before the cut, reload, cut without going back" leaves the optional task open for good. Both are optional tasks, so the cost is small. Fix: host the two `network_isolated` mappings and the two `game_loaded` twins on Sarah's array (indices 25-28 after the Bed 4 pair, count still nine in total with Ravi's), keep the answer-triggered mappings (6, 2) on Helen and Hartley where the player is standing, and add a reload route to 7.2. Alternatively say in `:363` that the twins are best-effort and test it live.

**P3 (minor). A required ICO task in aim 3 can stay open at the end on the deadline-missed branch.** Plan `:154` says every branch completes it. Helen sends late at `npc_helen.ink:116`, but only when the player talks to her after the deadline; nothing skips the task, so aim 3 shows as open in the panel at the debrief. Today the same gap sits in aim 4. Aim 4 and aim 5 still open (Sarah's relays), so play is not blocked, but `:129` promises "a completion or a skip on every branch". Fix: an appended Sarah mapping on `debrief_started` that skips `helen_ico_advisory` when `!ico_notified`, with a `game_loaded` twin; or loosen the sentence. (Adds two to the count; ask before taking it.)

**P4 (minor). D3 hides a side effect.** Making Bed 4 required keeps "Assess Ward 7" open for up to 22 minutes, and "Investigate the Attack" unlocks only on `aimCompleted: assess_ward` (`scenario.json.erb:~357`). The panel shows the next aim only when a task in it completes (Ravi's briefing), so a player who does Ravi first sees aim 2 appear mid-way. That is acceptable, but `:163` and D3 should say aim 2 stays hidden until then. This is the stall the earlier tidy round fixed by making the station task optional (`scenario.json.erb:~311` comment).

**P5 (minor). C15a's figures are inconsistent.** `:292` says "about 100 → 30" but also "all branches about 55". The components: 4 cards x 9 words + 2 outcomes x 13 = 62, plus 7 added = net 55. Use "62 → 7" or "net −55".

**P6 (minor). DC1 says "none" but contradicts C20's exemption.** `:476`. C20 (`:297`) exempts the monitoring station's "no central view" and the bedside alarm line because they are the evidence for the Bed 4 answer (`scenario.json.erb:1416`) and the lab sheet's first hint sends players there. DC1 "no exemptions" removes that protection. The row at risk is the Bed 4 decision (Q11), not "none". It fits in ten words ("The bedside alarm from Bed 4 is audible" is eight), so DC1 can keep an exemption and stay in the subset.

**P7 (minor). DC12 leaves a dead loop.** Dropping David's register answer (`npc_david.ink:151-154`) means `asked_register` is never set, so `{hc001_assessed and (not asked_register or not asked_vendor)} [Back to HC-001 for a minute.]` (`:364`) never goes away. C29 notes the condition stays valid with the register answer present. DC12 must also drop `not asked_register or`. Say so in the row.

**P8 (minor). The plan stands alone, with three nicks.**
- D numbering runs D1, D2, D3, D6, D7, D8 and an unnumbered "Q1 quiz" (`:460-470`). Renumber so there are no gaps.
- `:207` "Three review rounds fixed most attribution" refers to earlier dialogue reviews. Harmless, but "A previous pass fixed..." is plainer.
- `:470` "No new closing line is needed" reads as a change note; say what the closing does.
No finding IDs, round numbers or "reviewer said" text survive (grep for N1-N2, m1-m14, X1-X10 found none).

**P9 (minor). Two small gaps in 5.5 and 1.1.**
- The mapping table says "completeTask on the new ransom task" and "the new disclosure task" without task ids, types or the `optional` flag. Name them (for example `advise_helen_ransom`, `tell_hartley_disclosure`, both `manual`, `optional: true`) so the mapping and the objectives edit agree.
- `:25` says the bed patients are skipped by `pathcount.mjs`. `pathcount_out.txt` shows `npc_bed5_patient` is played (early 163 + 104, late 130 + 78); only Bed 2, Bed 4 and the patrol nurse are skipped. C33 and DC2 run savings are therefore valid. Fix the sentence.

## Check 3: arithmetic

Recomputed from the change list.

| Block | Plan | My sum |
|---|---|---|
| Debrief all-branch cut (C1-C11) | −1,230; 2,649 → about 1,420 | −1,230; 1,419. Holds |
| Debrief run saving | 590; 1,250 → about 660 | 590. Holds |
| NPC ink all-branch (C22-C34c) | 7,727 → about 6,620 | −1,110; 6,617. Holds |
| NPC ink run | 6,206 → about 5,430 | −777; 5,429. Holds |
| Documents and observations, all-branch (C12-C20a, plus bark rows C38, C40) | 4,799 → about 3,735 | −1,094; about 3,705 (30 words below the plan's figure) |
| Objectives, brief, credits (C35, C35a, C35e, C36, C37) | 1,010 → about 1,095 | +93; 1,103 (8 above) |
| 1.2 columns | 16,185 → 12,870; 12,260 → 9,940 | before columns sum to 16,185 and 12,264; after columns sum to 12,870 and 9,940 |
| Headline percentages | −20.5%, −19% | 3,315 / 16,185 = 20.5%; 2,320 / 12,260 = 18.9%. Hold |
| All-branch total from the change list | 12,870 | 12,844 (0.2% lower). Holds within rounding |

The X rows are in. The ink X rows (C34a, C34b, C34c) and the document X rows (C12 includes X1, C15a, C20a), the brief cut (C37) and the bark cut (C40) are all counted in the totals; C10 carries X10 (no new line, 383 → 150). The scenario run saving (4,260 → 3,270, about 990) cannot be derived: 5.2 has no run column. The listed document cuts give about 720 on a run before C20, so C20's run share would be about 270 of its 370; plausible given the observation variants a run cannot see. Ask the builder to add a run column.

Reading time: run before 4,954 + 4,260 + 548 = 9,762 words, 48.8 minutes; after about 7,725 words, 38.6 minutes. Holds.

**D8.** The thirteen rows sum to 1,107; the "yes" subset (DC1, DC2, DC3, DC5, DC9, DC10, DC12, DC13) sums to 717. 9,940 − 717 = 9,223 (24.8% under 12,260); 9,940 − 1,107 = 8,833 (27.9%). The "about 25%" and "about 28%" hold. DC2 on top of C33 still leaves the Bed 2 warning (bed5 run before 475, less 90, less 235, leaves 150).

## Check 4: the plan stands alone and the coverage rows match

- No finding IDs or review references (P8 for the three nicks).
- Coverage rows against the cuts: Q1 (C10, C17, closing), Q5 (conditional wording), Q8 (C23 answer), Q9 (C15, C26), Q10 (C12 pointer, C13, C24, C32), Q17 (C34a drops Ravi `post_isolation` from the row; David `:140`, Priya `:173`, Extract stay), NS row (`:185` line untouched) all match what the cuts leave. Section 0 and D1 wording match C10 and C11.
- D8 rows each name the row at risk (DC4, DC6, DC7, DC8, DC9, DC10, DC11, DC12). Gaps are DC1 (P6) and DC12's side effect (P7). DC3 (Sarah's "Is anything else affected?" and "What about the infusion pumps?", `npc_sarah.ink:340,345`) and DC13 (`npc_pharmacist.ink:129,133`) are used by no other knot and carry no coverage row: "none" holds.

## Severity table

| Severity | Count | Findings |
|---|---|---|
| Blocker | 0 | none |
| Major | 1 | P1 (C40 deletes two mappings, against the plan's own no-removal rule and the drift check) |
| Minor | 8 | P2 (Helen and Hartley reload twins), P3 (ICO task open on deadline-missed), P4 (aim 2 hidden under D3), P5 (C15a figures), P6 (DC1 exemption), P7 (DC12 loop), P8 (D numbering and wording), P9 (task ids, bed patient sentence) |

## Verdict

**Build after one fix.** Every round 2 finding marked fixed is in the plan and checks out against the code. The count is nine appended mappings, not 11. The arithmetic holds to within 30 words in any block and the headline figures stand. P1 is a one-line change to C40 (delete the bark fields, keep the mapping) and has to be made before the build, because the plan's own drift check would reject it. P2 to P9 are small and can go in as the builder reaches them; P2 deserves a live reload check. No further full round is needed.

## Planner response

Plan edited in place (`READING_CLARITY_PLAN.md`). Nothing staged or committed.

| Finding | Outcome | What changed |
|---|---|---|
| P1 (C40 deletes two mappings) | Fixed | C40 now deletes only the `bark` and `barkDelay` fields of Sarah's console mapping and Ravi's authorised-path mapping. Both mappings stay in place, so no index moves. The `:882` timing comment stays and loses the two `network_isolated` entries. The builder confirms the validator accepts an action-less mapping. |
| P2 (reload twins) | Fixed, claim confirmed | `npc-lazy-loader.js:58-103` registers an NPC's mappings when its room loads, and `game.js:2244-2246` loads only the start room before `game_loaded` (`:2663`). The two `network_isolated` mappings and both `game_loaded` twins for ransom and disclosure moved to Sarah (indices 25-28). The answer-triggered mappings stay on Helen (6) and Hartley (2). 7.2 gains reload routes. |
| P3 (ICO task, deadline-missed) | Fixed | The global is `ico_deadline_missed`, and Sarah's relay already sets `debrief_started` when it fires. Two appended Sarah mappings (29, 30) skip `helen_ico_advisory` on `debrief_started` when `!ico_notified`, with a `game_loaded` twin. This also covers a player who reaches the debrief with the ICO unsent. A skipped task can still be completed (`objectives-manager.js:1034`), so Helen's late send still ticks it. New row C35f and a deadline-missed route in 7.2. |
| P4 (aim 2 hidden under D3) | Fixed | Stated in 2.3 and D3. |
| P5 (C15a figures) | Fixed | "62 → 7, net −55; run saving about 33". |
| P6 (DC1 exemption) | Fixed | DC1 keeps C20's two monitoring station exemptions (both fit in ten words); the coverage column says so. |
| P7 (DC12 loop) | Fixed | DC12 also drops `not asked_register or` from the `:364` condition. |
| P8 (numbering, wording) | Fixed | Decisions renumbered D1 to D7 with no gaps (the Q1 quiz is D6, the deeper cut D7), references updated. "Three review rounds" became "An earlier dialogue pass". The closing sentence in D6 now says what the closing carries. |
| P9 (task ids, bed patients) | Fixed | Tasks named `advise_helen_ransom` and `tell_hartley_disclosure`, both `manual` and `optional: true`. 1.1 now says Bed 5 is played and only Bed 2, Bed 4 and the patrol nurse are skipped. |
| Arithmetic: scenario strings 30 under | Fixed | Scenario subtotal 3,735 to 3,705 (5.2 and 1.2). |
| Arithmetic: objectives 8 over | Fixed | Objectives 1,095 to 1,103 (1.2). |

Net effect. Appended mappings: 11, not 9 (Sarah 8 at indices 23-30, Ravi 1, Helen 1, Hartley 1). The two extra are the ICO skip pair. All-branch total after: about 12,850 (was 12,870), so −20.6% (was −20.5%). The run column is unchanged at about 9,940 (−19%).
