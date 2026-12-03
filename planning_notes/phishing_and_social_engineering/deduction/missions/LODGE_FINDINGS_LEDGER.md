# Lodge findings ledger (L10 step 0)

Built 3 Dec 2026 from `build/deduction` at HEAD 30b1018a2. One table of every open finding from the lodge reviews, the live-run docs and the plan's open items, each checked against `git log` or the current file. Read-only research: no scenario, ink or code was changed. Ids are for this file only (F-nnn).

## Counts (open findings)

| Severity | Open |
|---|---|
| Blocker | 1 |
| Major | 19 |
| Minor | 62 |
| Nit | 5 |
| **Total** | **87** |

"Open" includes fixes whose live proof is still owed (status says so). Gated work (art, voice, disk, owner forms) is listed separately and not counted.

**Wave 4 sweep (3 Dec, `LODGE_WAVE4_CHECKLIST.md`):** the Status column of the minors and nits was re-checked against the build at 85d2650c7. 21 rows are now marked fixed with a hash, 2 obsolete. The counts table above is the original and has not been recomputed; the checklist has the live counts. Severity for Walkthrough items: its "must fix" maps to Major, "should fix" and "minor" to Minor, except Problem 6, promoted to Major.

## Sources read

Landed and read: `EH_LODGE_R1`, `EH_LODGE_R7_R1`, `L2_R1`, `L3_R1`, `L3S_L3C_R1`, `L4_L5_R1`, `L6_R1`, `L7_R1`, `L7_STAGED_R1`, `L7L_LIGHTING_R1`, `reviews/LODGE_LIVE2_FIXES_R1`, `reviews/L6_LIVE1_FIXES_R1`, `L6_LIVE_RUN`, `L7_LIVE_RUN`, `L7L_LIGHTING_PLAN`, `L8_ART_NEEDS`, `L9_TTS_PLAN`, `L10_PLAN`, the L3 R2 queue in `DEDUCTION_BUILD_LOG.md` (line 393), and the three that landed during this pass: `EH_LODGE_WALKTHROUGH` (7ceed41fe, 13 problems), `reviews/LODGE_DESIGN_R1` (2fa8cecc6, 1 blocker, 8 majors, 10 minors) and `reviews/LODGE_DIALOGUE_R1` (02bb1a5a1, 0 blockers, 5 majors, 14 minors).

**Pending:** `LODGE_BLIND_1` has not landed (no file, no commit). Add its findings when it does. Not read: `EP1_R1` and `EP3_R1` (engine episodes, not lodge reviews; their queued minors R3-1 false time-limit toast and R3-2 silent held swing are noted in the build log) and `reviews/MINORS_BATCH_R1`, plus the 3 Dec "Fun audit" backlog (30b1018a2), which is feature-wide.

## Open findings

Owner key: data = scenario.json.erb, ink = scenarios/eh_lodge/ink, engine = app or public JS or validator, owner = a decision or a doc for the owner or orchestrator.

| Id | Sev | Finding | Source | Who fixes | Status | Note |
|---|---|---|---|---|---|---|
| F-001 | Blocker | Fresh game opens in silence: no brief, no note, no handler call, no tide (show_scenario_brief on_resume, no opening ring; tide waits on eh_briefing_done) | LODGE_DESIGN B1 | data | open | Still `"on_resume"` at scenario.json.erb:34. Also covers Walkthrough 8 (briefing is opt-in). Fix: opening ring or `once`. |
| F-002 | Major | Oduya provable as a Scribe from open rooms: onEarn sets acct_lodge_oduya when lodge_oduya_online is earned; DL8 does not follow onEarn | LODGE_DESIGN M1 | data | open | Fix with the lure landing (F-003); teach DL8 to follow onEarn to unlockedBy. |
| F-003 | Major | Phishing lures land and change nothing; defender toast and MFA debrief line not built; lodge_lure_*_landed never read | LODGE_DESIGN M2; Walkthrough 12 (unread globals) | data | open | erb:4439, 4522, 4701-4702 still set and never read. |
| F-004 | Major | Handler offers an RFID cloner the player does not have (no rfid_cloner in the scenario) | LODGE_DESIGN M3; Walkthrough 1 (must-fix) | ink | open | ded_l_handler.ink:184 still says "Clone Siobhan's". Cut the clone half, or add the item. Merged duplicate: the card-clone hint. |
| F-005 | Major | Pretext call needs no prep: the right claim and the firm name are in the menu; refusals cost nothing and return to the same hub; cold ask offered after the code is read; the route is hard to discover (Walkthrough: only nudges are the phone observation and an opt-in handler topic) | LODGE_DESIGN M4; LODGE_DIALOGUE M2; Walkthrough 2 (must-fix) | ink (SE text to opus48) + data | open | No lodge_alarm_firm_seen global exists; secretary_line.ink:33 unchanged. Fix: gate on a notice-board global, generic claim refused with a teaching line, refusals end the call, hide the cold ask after give_code. |
| F-006 | Major | Ending says the circle was strong when empty: credit, close hint and Codex "TOO FEW" key on deduction_solved, not eh_lodge_missed | LODGE_DESIGN M5 | data | open | erb:2805 still keys on deduction_solved. Keep deduction_solved for the Dreamer tier and the score task only. |
| F-007 | Major | Missed and vouched cultists stay at their posts while the game says they are in the circle (lose_ally leave:false, onClose hides nobody) | LODGE_DESIGN M6 | data | open | One lose_ally leave:true per missed_guilty member at close, same shape for all five. |
| F-008 | Major | Aim "Members' Night" has one task and it is a score ("Get every call right"); stays open and dead after any wrong call; no pointer to board, handler or close | LODGE_DESIGN M7; Walkthrough 11 | data | open | Add brief / decide-on-every-member / tell-your-handler tasks; make the score an optional bonus. |
| F-009 | Major | Guessing is cheap (reveal "now", worst case about 30 s and gentle), so the deduction is easy to skip | LODGE_DESIGN M8; L7_LIVE_RUN Part 5 run 2 note | owner | open | Owner decision via BE0. Design says do not raise finale damage; make a wrong call cost something in the case. |
| F-010 | Major | Three of five suspects (Quayle, Menon, Oduya) cannot be decided from conversation alone; the bag lever is taught only in the opt-in kit menu and one-line tips, objectives say nothing; kit teaching is all opt-in | Walkthrough 3 (must-fix) and 8 | data + ink | open | Make the lever or a hint part of the early flow. |
| F-011 | Major | Favour order contradicts the handler's advice: favours are gated on no verdict, so vouching or naming first kills them; Wrona's tin must be handed over before any call or the sea door never opens, silently; Menon and Oduya favours need where facts with no conversation route | Walkthrough 6 (listed should-fix, promoted: silent loss of the sea door) | ink + data | open | Either reword the advice or keep favours open after a vouch; add a message when the sea door will not open. |
| F-012 | Major | Named-greeting parity leak: only Quayle and Oduya have a right_guilty branch (35 vs 34 spoken lines), readable from the served JSON | LODGE_DIALOGUE M1 | ink | open | Give all five the same two-way branch; re-run dialoguelint counts. |
| F-013 | Major | Desk line is written as a voice call but set up as a text thread; no call knot, no call_is_callback; handler deadpan never heard | LODGE_DIALOGUE M3 | ink + owner | open | Make it a voiced call (recommended), or rewrite as text. Overlaps L9 handler-voice decision. |
| F-014 | Major | Favour hand-overs announce a tip and then say nothing ("Listen." then silence), for all five | LODGE_DIALOGUE M4 | ink | open | Same Narrator beat after each tip. Keep tips server-side (they carry the laptop password). |
| F-015 | Major | No lighting block on the lodge: every lighting_dip (stirs, finale, stage beat) is a no-op; the L7L plan (rev 2, 866df06f9) is plan only | L6_R1 M1 (file claims "fixed, deferred"; wrong, still open); L7L_LIGHTING_PLAN; L7L_LIGHTING_R1 F1-F8 accepted into the plan only | data | open | grep finds no `lighting` block; erb:4873 notes the no-op. L10 step 5. |
| F-016 | Major | No NPC voice blocks and no top-level narrator voice (30 narrator lines, about 280 character lines); handler accent undecided; handler printed-variable lines would play silent | LODGE_DIALOGUE M5; L9_TTS_PLAN; L3_R1 m13 | owner + data | open | Gated on G-VOICE; dialogue freeze first. See Gated work. |
| F-017 | Major | Dreamer exit stalls about 99 px short with the Dreamer adjacent; HP 45 to 15 on the way to the vestry | L7_LIVE_RUN Part 1 step 6b, engine Q2 | engine | open | Not re-run since 932b50bb7 / 9dde63833. |
| F-018 | Major | Finish click gave "The case file could not be closed yet" in a first game; cause not found, fresh game closed | L7_LIVE_RUN Part 1 step 3 | engine | open | Related 6fed71f47 pins two failed Finishes give two reopens; root cause unknown. |
| F-019 | Major | Rite confirm never opens while a suspect is hostile (hub "Go below" unreachable mid-fight; only close() reaches it); close() at full HP mid-fight unproven; Venn leave-room after reload untested | L6_LIVE_RUN run 3 Q2, P4 step 1, Q3; L6_R1 R2-n3 | engine | open | 5025f36e2 and the progress cap (L6_LIVE1_FIXES m1) landed; no run proves the full chain. |
| F-020 | Major | One-mistake "waking" Dreamer fight: not downed in about 30 presses (KO) before the staged finale; not re-run on the staged build | L7_LIVE_RUN Part 3 (run 3) | engine | open | Run 2 of Part 5 passed the worst case only. L10 step 8 / 9. |
| F-021 | Minor | Tide drifts 0.25/min and stops at 35; brief promises "watch the tide" | LODGE_DESIGN m1 | data | fixed 73f0a6d33 (checked wave 4 sweep) |  |
| F-022 | Minor | Board is a fixed foyer object but the handler calls it "your notebook" | LODGE_DESIGN m2 | ink + data | fixed 73f0a6d33 (checked wave 4 sweep) |  |
| F-023 | Minor | Vestry door sign reuses the NPC-only doors' "inner circle only" wording | LODGE_DESIGN m3 | data | open |  |
| F-024 | Minor | Officer's robe grants "carries the sigil" from a robe in a chest; robe text does not describe the sigil | LODGE_DESIGN m4 | data | open |  |
| F-025 | Minor | Credits silent on right vouches, Wrona's sea door, Hargreaves's ward, eh_end_a/_b | LODGE_DESIGN m5 | data | fixed 9645623a2 (checked wave 4 sweep) |  |
| F-026 | Minor | Key safe and both phones have no maxAttempts (plan says 3); prints show four digits (24 orders) | LODGE_DESIGN m6 | data | open | Decide: keep and say so in plan 6.2, or add the cap. |
| F-027 | Minor | Solved finale is two punches (owner chose one wave; note) | LODGE_DESIGN m7 | owner | open |  |
| F-028 | Minor | Handler topics "About the sigil." and "I'm ready to go below." listed last | LODGE_DESIGN m9 | ink | fixed 631cacff4 (checked wave 4 sweep) |  |
| F-029 | Minor | Office, vestry, sea steps, undercroft have no puzzle_graph_unlocks | LODGE_DESIGN m10 | data | open |  |
| F-030 | Minor | Phone PINs are DDMM of the Tidings dates; nothing says so beyond the print kit and a "people use dates" line | Walkthrough 4 | ink | fixed 6f123cade (checked wave 4 sweep) |  |
| F-031 | Minor | AV laptop password is not independent of Menon's bag: other routes are a cultist's favour tip (backfire) or a keylogger needing Menon away | Walkthrough 5 | data | fixed dd50f1ec3 (checked wave 4 sweep) |  |
| F-032 | Minor | Door log has two unnamed rows (s6 vestry 21:21, s7 sea steps 21:22); the sea-steps swipe hints at nothing that pays off | Walkthrough 7 | data | obsolete: plan keeps s6 unnamed; reader line dd50f1ec3 |  |
| F-033 | Minor | "I'm ready to go below" hidden until a call is made; no message for a player who made none | Walkthrough 9 | ink + data | fixed 631cacff4 (checked wave 4 sweep) |  |
| F-034 | Minor | Menon's favour tip names "Kwame never washes his cup", matching no object (prints: hall cup Menon, bar sherry glass Quayle, office mug Siobhan) | Walkthrough 10 | data | fixed dd50f1ec3 (checked wave 4 sweep) | erb:3630. |
| F-035 | Minor | DL12: Siobhan and Gwen have no reports threshold (by design for Gwen) | Walkthrough 12; L2_R1 m8 | owner | open | Accept by name or add; unread lure globals sit in F-003. |
| F-036 | Minor | Kwame's glasses point only at the unowned glass; "rinsed her sherry glass" undercuts the print | LODGE_DIALOGUE m1; L3_R1 trivia-2 | ink | fixed e6a4c4daf (checked wave 4 sweep) |  |
| F-037 | Minor | Gwen's witness line "Only young Mei Lin" falsely clears two who passed elsewhere (truth rule S12) | LODGE_DIALOGUE m2 | ink | fixed e6a4c4daf (checked wave 4 sweep) | Truth-rule defect; fix before the freeze. |
| F-038 | Minor | Lost-property rule said up to twelve times in a sitting | LODGE_DIALOGUE m3 | ink | fixed 0d017e04d (checked wave 4 sweep) |  |
| F-039 | Minor | Circle-warned toast and the knot repeat each other | LODGE_DIALOGUE m4 | ink | open |  |
| F-040 | Minor | Kwame's reporting push does not say he reported; "I've told you what I saw" can be untrue | LODGE_DIALOGUE m5 | ink | fixed 0d017e04d (checked wave 4 sweep) |  |
| F-041 | Minor | Siobhan and Ravi disagree on how the doors were installed | LODGE_DIALOGUE m6 | ink | fixed 0d017e04d (checked wave 4 sweep) |  |
| F-042 | Minor | Repeated jokes and verbatim facts across speakers ("has opinions", third stair, Ravi login, DeepOne) | LODGE_DIALOGUE m7 | ink | fixed 0d017e04d (checked wave 4 sweep) |  |
| F-043 | Minor | Barks identical across five voices (raffle scan, phone) | LODGE_DIALOGUE m8 | data | open |  |
| F-044 | Minor | 17 spoken lines use semicolons (TTS strips them) | LODGE_DIALOGUE m9 | ink | open | Do before the freeze: each rewrite orphans a clip. |
| F-045 | Minor | Close warning "Anyone you haven't named stands in the circle" is untrue of innocents and pushes naming | LODGE_DIALOGUE m10 | ink | open | Plan 8.2 has the same wording in three places. |
| F-046 | Minor | Gwen's keys vanish after a wrong call with no reason given | LODGE_DIALOGUE m11 | ink | fixed 0d017e04d (checked wave 4 sweep) |  |
| F-047 | Minor | Wrona's Polish voice marked in one line only; Kwame least marked | LODGE_DIALOGUE m12 | ink | open |  |
| F-048 | Minor | Off-screen intentions in worry beats (buyer later, harbour office may ring, after the vote of thanks) | LODGE_DIALOGUE m13 | ink | open |  |
| F-049 | Minor | Validator false positive: has_key "read but never set" for Gwen | LODGE_DIALOGUE m14; LODGE_DESIGN phase 1 | engine | fixed fb0d185f1 (checked wave 4 sweep) | Validator owner: treat declared has_<type> as synced from itemsHeld. |
| F-050 | Minor | L3 R2 queue: wary mappings (needsHome now each suspect's bag object; lockpick_used_in_view sets _wary) - data fixed, live bark proof owed | DEDUCTION_BUILD_LOG L3 R2 queue; L3_R1 R2-m1 | data (Haiku live check) | fixed 15ab060c3, proof owed | Verified: erb:661 needsHome is lodge_menon_bag. Not yet live-run. |
| F-051 | Minor | L3 R2 queue: reload restarted ink at start - fixed with VAR <s>_met guards in all eight person inks and eh_briefing_done in the handler; live reload proof owed (L10 step 9) | L3_R1 R2-m2; LODGE_DIALOGUE | ink (Haiku live check) | fixed 15ab060c3, proof owed | Dialogue review confirms the guards in the files. |
| F-052 | Minor | L3 R2 queue: named lines assuming face-to-face accusation - hub greetings fixed; leftovers quayle.ink:100 and wrona.ink:35 still read as said to the face; sigil "act" leaves Quayle in her armchair | L3_R1 R2-m3; LODGE_DIALOGUE known-issues table | ink | fixed c8466723f (checked wave 4 sweep) | Both lines verified unchanged. Reviewer's suggested wording is in LODGE_DIALOGUE_R1. |
| F-053 | Minor | Refused show-me stays on the named member's menu; option (b) validator change (npc_grant_open?) left to the owner | L3_R1 R2-m4 | engine / owner | open |  |
| F-054 | Minor | Favour hand-over has no confirm (irreversible, backfires on a guilty giver) | L3_R1 m7 | ink | fixed 6d5295dcd (checked wave 4 sweep) | Optional. |
| F-055 | Minor | code_in? is case-sensitive (band-name password trap) | L2_R1 m7 | engine | open | Validator owner. |
| F-056 | Minor | Found-account mailbox claim via:mail accepted without a check | L4_L5_R1 m7 | engine (BE0) | open |  |
| F-057 | Minor | Lever dwell 6 s in the build vs 4 in condition 13; aim about 24 s; not measured live | L4_L5_R1 m9 | owner | open |  |
| F-058 | Minor | Menon's raffle carry never measured; drum keeps useSeconds 4 | L4_L5_R1 m10 | owner | open |  |
| F-059 | Minor | Plan conditions 12 and 13 text not written | L4_L5_R1 m13 | owner | open |  |
| F-060 | Minor | Sim: falls-first runs not covered (m2 d skipped) | L6_R1 m2(d) | engine | open |  |
| F-061 | Minor | "Turned early" line can fire for marks crossed before the briefing | L6_R1 m10 | ink | fixed 73f0a6d33 (checked wave 4 sweep) | Recorded for L3; no briefing condition added. |
| F-062 | Minor | Five notices stack on one crossing call (judge from a live screenshot) | L6_R1 m11 | owner | open |  |
| F-063 | Minor | Plan walkthroughs 13.3, 13.5, d4 still carry stale tide numbers (47 now 50) | L6_R1 R2-n1 | owner | open |  |
| F-064 | Minor | Falls-first lone mistake can stir later on a drift tick with no visible cause | L6_R1 R2-n4 | owner | open |  |
| F-065 | Minor | "The water draws back" toast text not captured in the live run | L6_LIVE_RUN run 2 P1 step 7 | data | open |  |
| F-066 | Minor | L6 suspects (Hargreaves, Venn) still follow the player through doors; leash only on undercroft hostiles | L6_LIVE_RUN | data | open |  |
| F-067 | Minor | Passive-player fight time (true time-to-win) not measured | L6_LIVE_RUN run 3 Q1 | owner | open |  |
| F-068 | Minor | Gate minigame refuses Escape under the bridge (Esc path untested) | L7_LIVE_RUN engine Q | engine | open |  |
| F-069 | Minor | Stands tier: no robed figure revealed in run 3; reveal condition unchecked | L7_LIVE_RUN P3 | engine | open |  |
| F-070 | Minor | Stands rings: HP drops 25, 8, then 15 about 6 s later; doc says one ring | L7_LIVE_RUN P3 | engine | open |  |
| F-071 | Minor | "The tide came in early." credit not reached | L7_LIVE_RUN P3 | data | open |  |
| F-072 | Minor | isNPCHostile stays true for a KO'd Dreamer | L7_LIVE_RUN run 2 Q | engine | open |  |
| F-073 | Minor | Nearby-NPC list drops a far Dreamer beyond about 180 px (driver should use ids) | L7_LIVE_RUN Part 5 run 2 | engine | open |  |
| F-074 | Minor | Doorway squeeze check for vestry east / undercroft west only crossed by the enter helper | L7_LIVE_RUN P4b | owner | open |  |
| F-075 | Minor | Worst case now "too gentle"; fallback levers (fb_free_ward, fewer doormen or figures) are the owner's G-FINALE call | L7_R1 M2 residue; L7_LIVE_RUN Part 5 | owner | open | L7_R1 M2 itself is answered: run 2 PASS (9c601a689) on the staged build 9dde63833. |
| F-076 | Minor | Live checks pending on fixes already landed: lodge phone dials the desk line (29569a7d9), sea-door doormen hold the stair foot, figure reveal distance, S4 stair-route patrol (8b711936c) | L7_LIVE_RUN Part 5 run 2 closing notes; L7_STAGED_R1 S2/S3/S4 | owner (Haiku run) | fixed, proof owed |  |
| F-077 | Minor | L7_LIVE_RUN.md:249 says lodge_wrona_online sits behind the Members' portal sign-in. Wrong: it is free from the catalogue PC directory. The favour-gated BLOCKED rows (P2 s3, s7, P4b east door and sea steps) can be run, and the "blocked favour chain" blocker is a doc error | LODGE_DESIGN reachability table (coordinator note) | owner (doc) then Haiku | open | Part 5 run 2 earned the favour for real. |
| F-078 | Minor | Dreamer can be reached with the doormen in tow if outwalked (plan should say "met alone if fought in order") | L7_STAGED_R1 S4 | owner | open |  |
| F-079 | Minor | app-mode-exit.test.mjs fails on a missing utils/conditional-text.js stub (pre-existing at L7 staged review) | L7_STAGED_R1 test-fail | engine | fixed 10e0d422e (checked wave 4 sweep) | Not re-checked now. |
| F-080 | Minor | Capped area-attack wave re-armed by a reload (in memory) | LODGE_LIVE2_FIXES_R1 | engine | open |  |
| F-081 | Minor | Lighting plan details: tour script hardcodes port 3001; provisional closet and hall coordinates; flicker, undercroft darkness and window tint fallbacks; LIGHTING_LOG record; five owner choices | L7L_LIGHTING_PLAN sections 5, 7, 8, 9 | data + owner | open | Closes with the lighting pass (F-015). |
| F-082 | Minor | Stale untracked scenarios/eh_lodge/ink/*.ink.json (nine files) sit in the tree; a freeze must recompile and commit, or confirm they are generated | L10_PLAN section 0; L9_TTS_PLAN; L4_L5_R1 R2-n1 | ink | open | git status shows them untracked now. Never rm. |
| F-083 | Nit | Gwen says "love" twice in her first two lines; Siobhan's "second left" loo line echoes fixture A | L3_R1 trivia-1, trivia-3 | ink | open |  |
| F-084 | Nit | Hargreaves's charm has item type key-ring | L3_R1 R2-trivia-2 | data | obsolete: keepsake sprite choice, not a defect |  |
| F-085 | Nit | Roll: only Oduya's row carries "private address on file" | L4_L5_R1 R3-n1 | data | fixed (verified erb:2268: every roll row says so) | Optional. |
| F-086 | Nit | Lodge suspects have no explicit maxHP (engine default 100) | LODGE_LIVE2_FIXES_R1 | data | open |  |
| F-087 | Nit | completionActions lighting_dip ms 6000 (engine clamps to 4000) | L7L_LIGHTING_PLAN section 5 | data | open | erb:2763; tidy in the lighting commit. |

## The four queued L3 R2 minors, checked

| Minor | Current state | Evidence |
|---|---|---|
| Wary mappings never fire | Fixed in data (L3c, 15ab060c3); live bark proof owed | needsHome on each suspect is now the bag object (erb:661 for Menon); `lockpick_used_in_view` into `caught_bag` sets `_wary` (dialogue review, erb:722-731) |
| A reload restarts ink at `start` | Fixed in ink (15ab060c3); live reload proof owed | `<s>_met` guard at the top of `start` in all eight person inks; handler gated on `eh_briefing_done` |
| Quayle's and Oduya's named lines assume face to face | Mostly fixed; **two leftovers open**: `ded_l_quayle.ink:100`, `ded_l_wrona.ink:35` (the second is Wrona, not Oduya) | both lines read in the current files; plus the sigil "act" case |
| m8 kit tie (lamp, charm read as kit) | Fixed 15ab060c3 (reworded as keepsakes, ids unchanged); only the charm item type remains (nit) | erb:1267 reads as a thank-you |

## Fixed claims checked

Closed rows are not repeated above. Each source's fixes, with the check made:

| Source | Closed | Check |
|---|---|---|
| EH_LODGE_R1 (plan rounds R1 to R4) | B1, M1-M15, m1-m12, R2, R3, R4 rows | Hashes f1316d53e, 9d537aa02, 1f30ddf7c, 1027bb899, 3397e43a7 all exist (2 Dec plan revisions and X11). Plan-level, not re-derived against the build. |
| L2_R1 | M1 (5c3cc927f), M3 (9d5b78c39), m2, m5, m6, m9 | hashes exist; `fightConfirm` now in scenario-schema.json (m4 fixed); stand-in PINs replaced (Walkthrough lists real PINs). |
| L3_R1 | M1-M4 (897c09843), m1-m6, m8, m10, m11, R2-m2 to m9 (15ab060c3), m12 (secretary line, 8e5cfe952) | hashes exist; ink guards confirmed by LODGE_DIALOGUE. m14 band name: password "Brinesong" now exists (L4), no commit pinned. |
| L4_L5_R1 | B1, M1, M2, m1-m6, m8, m11, m12, m14, n1-n3, R2 rows (11fb893bc) | R2/R3 closure in the file; hashless R1 fixes not independently verified. |
| L6_R1 | B1 (5025f36e2), M2-M6 (cdd046d9a, start 23), m1, m3-m9, m12, R2-n2, n5-n7, 75ed20f14 | hashes exist. **Correction:** M1 (lighting) is listed there as fixed by deferral; it is open (F-015). |
| L7_R1 | M1 aim locked, m1-m10, m-r2-1, n1-n4 | erb ~4853 shows `lodge_stop_the_rite` status locked. M2 answered by the staged finale (9dde63833, run 2 PASS 9c601a689); residue is an owner row. |
| L7_STAGED_R1 | S1 accepted; S2, S3, M1, M2 fixed in 29569a7d9; S4 in 8b711936c | hashes exist; live proof still owed (above). |
| L7L_LIGHTING_R1 | F1-F8 accepted into plan rev 2 (866df06f9) | Plan only, nothing applied. |
| LODGE_LIVE2_FIXES_R1, L6_LIVE1_FIXES_R1 | a (5f21b9086) and b (6fed71f47) fixed; L6 m1-m3 and test notes fixed | the two LIVE2 fixes confirmed by commit subjects in `git log`. |
| L7_LIVE_RUN | Arrival, leash, risen numbers, ded_hint display, credits STATUS (932b50bb7); staged finale (9dde63833); lodge phone (29569a7d9); S4 (8b711936c); toast queue; ops-log wording | hashes exist; the per-fix claims have no hash in the doc. |
| LODGE_DESIGN_R1 m8 | schema half fixed: `playerRegen` declared (9312ee41e) | grep finds it in scenario-schema.json. Narrator and spriteTalk halves are F-016 and the art gate. |

## Gated work (not counted above)

| Item | Source | Gate |
|---|---|---|
| Art: Dreamer, robed figures and doormen, five suspects, handler; 20 prompts written, nothing generated; most NPCs lack talk portraits | L8_ART_NEEDS; L10 steps 6-7 | G-ART owner picks |
| Voice: about 333 to 347 clips, about 16 MB, handler accent open, handler printed-variable lines silent, desk-line audio carries the gated code, hostiles and narrator choice | L9_TTS_PLAN decisions 1 to 7 | G-VOICE, G-DISK (1.8 GB free on 3 Dec) |
| Dialogue freeze: handler and foes edited after the TTS audit; every dialogue finding above should land before step 1 | L9_TTS_PLAN; L10 step 1 | the ink rows (F-004, F-005, F-012 to F-014) |
| Finale tuning (punch reach, ring numbers, HP, worst case) | L7_LIVE_RUN questions; L10 | G-FINALE |
| Where the mission lives (testing collection vs a course) | L10 step 15 | G-COLLECT |

## Stale or unverified plan-document items (not counted)

`EH_LODGE_R1` R5 rows (F1 cake plate, f1 to f5) and `EH_LODGE_R7_R1` R2 rows (R2-m1 to R2-m15, nit 13) were open when those files closed; the plan has since moved to rev 8.1 and the scenario was built. They were not re-derived against the build here. Treat the plan-text ones (R2-m3, m12, m14, m15) as closed with the plan rewrite, and the data ones (R2-m1 Siobhan PC route, R2-m5 Menon awareness, R2-m9 gossip flask, R2-m11 print row) as candidates for the freeze review. `L2_R1` M2 (T1 press, Kwame reports threshold) is likely built (Kwame's press exists in the ink), unverified.

## Top 10 open

1. F-001 Blocker: a fresh game opens in silence (no brief, call or tide).
2. F-005 Pretext call needs no prep and is hard to discover (merges Design M4, Dialogue M2, Walkthrough 2).
3. F-002 Oduya provable from the open rooms (mailbox opens from the online fact).
4. F-003 Phishing lures change nothing; defender beat missing.
5. F-004 Handler promises an RFID cloner that does not exist.
6. F-010 Three suspects need a locked fact the objectives never mention.
7. F-008 Aim 1 is a single score task, dead after a wrong call.
8. F-006 and F-007 Ending contradicts the player's calls (circle strength; missed cultists still at posts).
9. F-015 No lighting block: every lighting dip is a no-op.
10. F-011 Favour order contradicts the handler's advice; the sea door is lost silently.
