# sis01 reading and clarity build: review R3 (delta)

Reviewer: round 3 delta reviewer (read only). Subject: `git diff 5fff6b328..HEAD` (a2a3ab606, d99f5f45d, 9396a4d8a). Line numbers are at HEAD. Findings are tagged **blocker**, **major** or **minor**.

## Checks run

- Routes: `for f in scripts/ink_runtime_check/sis01_routes/*.json` gives **165 pass, 0 fail** (164 plus the new r54c). r54c prints Priya's bypass debrief, 6-line longest run, all four assertions pass.
- `ruby tools/check_mapping_index_drift.rb main`: `MAPDRIFT-CHECK 1 scenarios, 0 failures`.
- Validator on `scenario.json.erb`: 0 errors, 18 warnings. It rewrote no tracked file (`git status` shows no dungeon_graph change, so no `git checkout --` was needed).
- `node --test test/js/sis*.test.mjs`: 61 pass, 0 fail.
- Side note: `git status` shows six untracked files under `tts_cache/sis01_healthcare/` (three json/mp3 pairs). I did not create them with any command I ran on purpose, and I did not touch them. Check they are not meant for a commit by someone else.

## 1. R2 findings

| R2 | Status | Where and notes |
|---|---|---|
| M1 | Fixed, with one imprecision (m1 below) | `npc_sharma.ink:207`. The branch is `else` of `not network_isolated` / `network_isolation_authorised` (`:198-207`). New line: "Each signature checks something the other can't, and one was missing." Neither names David nor Ravi, so it is true for only-David-signed and only-Ravi-signed. For neither-signed, "one was missing" understates (both were). r54c (`r54c_priya_bypass_david_signed_ravi_not.json`) covers David-only and asserts neither "Without David" nor "Without Ravi" |
| m1 (R2) | Fixed | `npc_david.ink:63` now ends "...with you." and `safety_case_hc001` opens with "HC-001. Claim:" once |
| m2 | Fixed | The "cloud" wording is gone from `npc_ravi.ink:271`; r24f asserts "pump console goes dark" |
| m3 | Fixed | `npc_ravi.ink:271`: "The pump console goes dark. Ask David what else it hurts." David's `isolation_cost` (option 2: "other wards lose the EHR copy") is still a real pick. Voice is good, and it no longer gives away the quiz. The pump console is itself one of David's three options, but it is a wrong-but-partial answer there ("They'll stop running when the console goes" sets `told_to_look`), so a player who repeats Ravi's line gets sent back to the map, not handed the sign-off. That is fair scaffolding |
| m4 | Fixed | `scenario.json.erb:1893`, bark text only; mapping index check clean |
| m5 | Fixed | `npc_ravi.ink:90` "You needed both of us. It's in the procedure." |
| m6 | Fixed | `npc_helen.ink:212` "defend to the directors". "the command board" remains one line above (`:211`) and is now the only "board" in the pair |
| m7 | Fixed | `npc_sharma.ink:277` "bought those hours with a risk" |
| m8 | Fixed | `npc_sharma.ink:379,381,383` "Isolation traded one risk for another." in all three branches |
| m9 | Fixed | `npc_bed5_patient.ink:104` |
| m10 | Fixed | `npc_sharma.ink:95` "Mr Ahmed's obs...", `:107` "The monitor went dark..." |
| m11 | Fixed | r30d now splits into two talks, with `notSaid: "Article 33"` after the data question |
| m12 | Fixed | Room names, ransom bracket, audit fix lines, dead VARs, and the plan's "Accepted during build" section (`READING_CLARITY_PLAN.md:512-520`) |

## 2. Specific checks

1. **M1 trace.** Only-David-signed: `network_isolated` true, `network_isolation_authorised` false, so the `else` line plays, and it blames no named person. Only-Ravi-signed: same. Neither: same, with "one was missing" slightly low. Both: the authorised line plays. Never isolated: the first branch. All three cases read as true except the small count issue.
2. **Voice.** New lines read plainly. "Isolation traded one risk for another" and "bought those hours with a risk" are short, concrete and in Priya's voice. Ravi's "Ask David what else it hurts" keeps his clipped manner. No banned words and no "not X, it's Y". The bark "Something on the domain controller reading passwords out of memory" is accurate and matches the DC01 / LSASS row.
3. **"Major Incident Room".** All five task titles (`scenario.json.erb:409,417,447,454,477`), the Priya task description (`:517`) and the door sign (`:2215`) use it. Remaining lowercase "incident room" is in NPC speech (`npc_ravi.ink:75,158,186`, `npc_sarah.ink:234,356`), one bark (`scenario.json.erb:941`) and comments. Spoken, that is natural and not a defect; see m2.
4. **Removed VARs.** `grep -w` for `asked_dual`, `asked_exception` and `topic_ransomware` over the whole worktree (ink, json, scenario, engine, tests) hits only planning and review markdown files. Nothing reads them. (`asked_dualhomed` in David's ink is a different variable and is untouched.)
5. **Audit "Fix:" lines** (`scenario.json.erb:2980`): item 2 "Fix: time-limited brokered vendor access." and item 3 "Fix: an immutable or air-gapped backup." Both are short. Item 3 is accurate. Item 2 is the risk line's vendor-access half, but the finding itself is "no register", so see m3.

## 3. Findings

### Minor

**m1 (minor). `npc_sharma.ink:207`: "one was missing" is wrong when neither form was held.** The same else branch serves r54b (neither signed). The player was told Ravi's and David's signatures were both absent, and "one was missing" reads as a miscount. Fix: "and at least one was missing", or `and one or both were missing.` (Word count stays under the 30-word cap: the sentence is 12 words.)

**m2 (minor). Room name in speech and the one bark.** `scenario.json.erb:941` ("They want you in the incident room, now") and the Ravi/Sarah lines say "incident room" while the door and tasks say "Major Incident Room". NPC speech shortening is fine, so accept this, but the bark is the line a student sees right beside the sign. Optional.

**m3 (minor). `scenario.json.erb:2980` audit item 2.** The finding is "No medical device cyber risk register"; the Fix line names vendor access brokering, which fixes the second half of the Risk line, not the missing register. A student reading the card might take the fix as the answer to "no register". These two lines restore the audit's original remedies (R1 minor, `READING_BUILD_REVIEW_R1.md:30`), so they are faithful; the mismatch is in the source text. Optional: `Fix: a register with an owner and a review date for each exception.`

**m4 (minor). `r54c` file ends without a newline** (and r30d too). Cosmetic; the JSON parses and runs.

### Not findings

- The R2 point that a never-isolated player gets "Who should decide on isolation?" stays accepted.
- `tagdiff` was not re-run; no ink structure changed in this diff (only line text, two VAR declarations removed, one choice label).

## Severity table

| Severity | Count | Items |
|---|---|---|
| Blocker | 0 | |
| Major | 0 | |
| Minor | 4 | m1 "one was missing" when neither signed (`npc_sharma.ink:207`); m2 "incident room" bark vs sign (`scenario.json.erb:941`); m3 audit item 2 Fix line vs finding (`scenario.json.erb:2980`); m4 no trailing newline on r54c and r30d |

## Verdict

**Ship.** Every R2 finding marked fixed is fixed at the stated line, M1 included (true whether David only, Ravi only or both are missing; only the neither-case count is soft). 165/165 routes pass, mapping drift is clean, the validator has 0 errors and the 61 JS tests pass. The four minors can go in a single optional edit; none needs another round.
