# sis01 reading pass: Fix R1 delta review

Range: `git diff d5ba52c67..HEAD` (HEAD 7731d5945) in the sis01-reading worktree. Uncommitted nurse ink edits in the tree are outside the range and were not reviewed.
Brief: `tmp/handover/sis01_reading/FIX_R1_BRIEF.md`. Notes: `fix_r1_A_handover.md`, `fix_r1_B_handover.md`.

## Re-run results

- `ruby tools/check_mapping_index_drift.rb main`: 1 scenario, 0 failures. Every new mapping is appended last (Sarah 29 to 33 and the two A10 twins; Helen 7).
- All 167 routes in `scripts/ink_runtime_check/sis01_routes/` exit 0 (the handovers say 165/166; r21d and r56g are the new ones).
- `node --test test/js/dli-source-button-label.test.mjs test/js/sis-debrief-misses.test.mjs`: 6 pass, 0 fail.
- No banned vocabulary in the added ink lines. No added line over 30 words (longest 27, Helen's PSIRF line). The "alert nobody passes on" line is intact at `ink/npc_sharma.ink:339`.
- Every new global condition resolves to a declared and set global: `ico_deadline_missed` (timer, erb:691), `network_isolated`, `ncsc_notified` (Helen ink 192/334), `sarah_pump_warned` (set only in `pump_override_report`, so only after the override), `network_rules_reviewed` (the map minigame), `drug_library_restored`, `patient_bed4_state` (timer sets `critical`, erb:665).

## Reading delta (tools/reading_count, base d5ba52c67 vs HEAD)

| Measure | Base | HEAD | Delta |
|---|---|---|---|
| Ink, pathcount thorough, speech + choice words | 6208 | 6182 | -26 |
| Objectives (titles + descriptions) | 285 | 295 | +10 (three room names) |
| Credits, all branches / strongest run | 816 / 196 | 848 / 196 | +32 / 0 |
| Barks (walk.py) | 445 | 473 | +28 (only when fired) |
| Documents | 1448 | 1425 | -23 |
| Observations | 549 | 551 | +2 |
| Minigame and other | 1310 | 1318 | +8 |
| walk.py total | 3752 | 3767 | +15 |

Net on a strongest run: -26 ink, +10 objectives, +15 scenario text, about flat (roughly 0). The brief asked for flat or lower, so this passes, narrowly. The debrief saving (-27) is real. Hub filler adds a little in Sarah, David and Hartley early visits (+12, +9, +3).

## Findings

### Blocker

**B1. Aim 4 still appears before the sever on the NCSC answer.** `ink/npc_helen.ink:194` (`ncsc_choices`, "Ask them now. They can help.") runs `#complete_task:notify_ncsc` with no `network_isolated` guard. The hub option that reaches it (`npc_helen.ink:401`, "Should we bring in the NCSC?") is offered before isolation. The engine reveals a locked aim whenever one of its tasks completes (`objectives-manager.js` `revealAimForTask`, called from `completeTask` at line 565), so `notify_ncsc` (in `restore_operations`) opens aim 4 early exactly as before. The A1 fix guarded only the eventMapping (erb:2398), and the ink tag bypasses it. Routes can't catch this because the route harness runs ink only. `npc_helen.ink:336` (`post_backup_ncsc`) has the same tag, but a backup that reaches it has already completed `initiate_backup`, so that one is lower risk.
Fix: delete both `#complete_task:notify_ncsc` tags. Helen's mapping 0 completes it once isolated, and Sarah's mappings 30/31 cover an earlier answer. Or, less cleanly, wrap each in `{network_isolated: #complete_task:notify_ncsc}`. Then prove it live: ask the NCSC before the sever and check the Objectives panel shows no aim 4.

### Major

**M1. A1, A2 and A10 have no proof.** The handover says A2 is "logic note only", and A1 and A10 have no route or test either. B1 shows why that matters. Add a small scenario-mapping test, or a live check on :3002, for: NCSC answered pre-isolation (aim 4 hidden), then isolation (task completes, aim shown); backup and library done before talking to Helen (ICO task still active); forced debrief with no isolation (only `ncsc_debrief` opens). The mapping logic itself reads right on inspection. I traced it:
- erb:1022-1042: the skip needs `ico_deadline_missed`.
- Sarah 29 (erb:1039) covers a deadline after the debrief started.
- erb:852-870 and the two A10 twins (about erb:1064-1076) split the debrief relay by `network_isolated`.

**M2. Priya's isolation verdict can name the wrong person.** `ink/npc_sharma.ink:371-372` ("The gap went on David's form with his name against it") keys on `isolation_risk_accepted`. Hartley's "The attacker's still in. We isolate now and catch up." choice also sets it (`npc_hartley.ink:145`), and it is the only source on the SEVER-bypass path where David never signs. Then Priya credits David's form for a gap the player gave to Hartley. This is the exact "claims only what the player did" fault B2 was meant to remove. Fix: split on who set it. Either add a `isolation_risk_owner` global, or word the line neutrally ("The gap was written down as an accepted risk. That's the minimum.") with no name.

### Minor

**m1. The engine test is a source-text check only.** `test/js/dli-source-button-label.test.mjs:9-13` greps the JS and ERB for strings. Backward compatibility holds in the code (`source.buttonLabel || 'REFERENCE'` at `drug-library-integrity-minigame.js:628`; `escapeHtml` and `displayDashes` are imported at lines 2-3; the label is escaped), so a source with no `buttonLabel` renders `[REFERENCE]` as before. But no test renders a source, with or without a label. Fix: render the source row (or the exported helper) and assert `[REFERENCE]` for a bare source and `[READ MAR CHART]` for a labelled one. `.dli-source-btn` has `white-space: nowrap` and no fixed width, so the longer label is safe.

**m2. Pharmacy wording still doesn't match the pump.** Sarah now says "keep your entry and let pharmacy check it" (`npc_sarah.ink:192, 337`; choice at 321). Priya's Q (`npc_sharma.ink` "Keep the prescribed rate and query it with pharmacy" and the answer "ask pharmacy") still asks for a phone call the pump never makes. B's handover admits no global separates a real call from KEEP MY ENTRY. The weaker-call verdict is built on "didn't tell Sarah", so the logic holds, but "let pharmacy check it" promises a check nobody does. Fix: say what the pump does ("keep your entry; the pump will log it for pharmacy"), or have Hamza set a global.

**m3. Hub filler is state talk, not a reply.** Sarah's "On paper now.", "Phones and paper.", "Link's down." (`npc_sarah.ink:279`) and "Her bag's not hung." (282) are not answers and the last is unclear without context. David's "Two names. What else?" (`npc_david.ink`, `topic_dual_auth`) is cryptic. Amy's "Walk with me, I'm mid-round." (`npc_patrol_nurse.ink:44`) invites a walk that can't happen. Hartley's "Patients are mine. What else?" reads oddly after disclosure. They are short and distinct in voice, which was the main ask, but a few don't read as a response. Suggested: "Her morphine bag's not hung." / "Paper and phones now. What next?" / "Dual sign-off, two names. What else?" / "Obs to finish down the bay." / "Disclosure's mine. What else?"

**m4. Helen's ransom reply for "don't pay" is still agreement.** `npc_helen.ink:267-268`: "I'd have said the same. It makes the restore our only way back..." gives her a view and ties in the cost, but the tone is "you're right". The "pay" and "Board" replies push back properly. Acceptable; consider a short reason of her own on the don't-pay branch ("Paying doesn't guarantee a key, so everything rides on the restore.").

**m5. The credits SIEM line is unchanged.** A4 found no global counts decoys, so "Critical alerts escalated" can stand even if decoys were escalated as well. The handover says "true as worded" and leaves it. Defensible, but the brief asked for the smallest honest wording; say so or add a global later. Open item for the minigame.

### Nit

- n1. `scenario.json.erb:899` (the bark-timing comment) doesn't list the new Bed 4 "critical" Sarah bark (500 ms), which lands near Mr Ahmed's 4.3 s bark. Add it to the timing note.
- n2. `npc_helen.ink:322`: the PSIRF line ("...nobody's hung out to dry") now plays unconditionally in `post_backup` where it used to be an opt-in answer. At 27 words it is the longest new line, and it is the only line in the cluster that tells rather than answers. Consider offering it as a question again, or cut "The point is to learn from it".
- n3. The route r56g and r21d notes are fine. r61a-c flipped `said` to `notSaid`, which is correct for a cut line, not a weakening.
- n4. A10: `meet_ravi` active inside a locked aim and `pump_programmed_at` set without a confirm are left alone with reasons given (data convention; pump engine). Agreed.
- n5. The credits Okafor lines (erb:578-579) are accurate against their globals. The second ("never told Sarah; one confirm was all that stood between her and twenty", 28 words) is long for a credits line but within the cap.

## Checks against the owner's fixed points

- Seven debrief questions: unchanged.
- Two verdict kinds, varied wording: the new Bed 2 verdicts use "A defensible call" and "A weaker call", plus "That counts, but it's half the trade". Pass.
- "An alert nobody passes on is no alert at all": intact, test passes.
- SEVER bypass with "should" wording: untouched by the diff.
- Task titles name a room (A5): done. SEVER claim gloss (A6): done. VPN printout (A7): facts match the terminal (w.price 08:44, 91.108.14.4, 50 entries); it no longer holds the answer. The printout's own hint ("Filter it. Who logs in from somewhere odd?") names the method but not the anomaly.

## Verdict

**Fix first.** B1 is a one-line fix in `npc_helen.ink` and then needs a live check. Fix M2 in the same pass. M1 and the minors can follow.
