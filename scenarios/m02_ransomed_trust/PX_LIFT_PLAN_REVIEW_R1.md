# PX_LIFT_PLAN R1 adversarial review (MI3)

Plan: `scenarios/m02_ransomed_trust/PX_LIFT_PLAN.md` at 55b9e934f8. Code checked: m02-r4b worktree (`fix/m02-r4-minors`, HEAD dd8676815d). `erb` = `scenarios/m02_ransomed_trust/scenario.json.erb` in that tree.

## Check 1: do rows 1, 7 and C reach 4 once slice B lands?

Verified closed in the r4b tree: M4 (debrief `derek_link_made` at `m02_closing_debrief.ink:193-196`, the :516 option hidden, :617 gated, :909 is a callback), m1 (:446-452), the m4 paid line (:690-691) and Ghost's "You paid, and you sent it" fix. The strike pointer exists (erb:1655-1660). The badge text no longer says "first". The plan's reading of slice B is right on those items.

**MAJOR 1 (Change 2 rests on a wrong timing premise). erb:1033-1044, `public/break_escape/js/systems/npc-manager.js` ~2398-2461.** The plan says that on the offline route the held nudge "is released by Bed 4's outcome and lands seconds after erb:1478/1484". It doesn't. A mapping held by `holdWhileGlobal: bed4_crisis_live` is re-judged on release and runs with `delayMs: 0` and `sendTimedMessage.delay: 0` after the release lead (the phone-text gap, about 2 s; :2417). The Bed 4 outcome texts fire at 4 s and 6 s (erb:1474-1484). So once the relay clause moves into the nudge, the offline order becomes: "Whoever carries SC-4471 ... name them ... then the comms relay", and only then "Ward says he's breathing ... That was you" (or, on the death branch, the line about Pryce). On the death branch, a "go and name them" order arriving four seconds before the death news reads callous, which is a row C (coherence) regression on the route the plan calls weakest.
Fix: on the offline route keep the relay clause in the Bed 4 texts and leave the nudge relay-free, or give the release an explicit delay longer than the 6 s outcome text (if the engine has no such option, condition the nudge on a global the Bed 4 text sets). Add a proof item that asserts the order of the three texts on both Bed 4 branches.

**MINOR 1 (busiest-minute inventory misses Ghost).** The plan's inventory of the minute after the decision lists HaX texts only. Ghost's post-decision texts at 12 s and 36 s (erb Ghost list ~2125-2275) also land in that window. On ghost_keys, "You've used my keys. Now send what you promised." is a second pointer from a second teller, and the plan's twin conditions don't account for it.
Fix: add Ghost's 12 s and 36 s texts per route to the inventory and to the new test's cell table.

**MINOR 2 (row 7: PX's own suggestion not addressed).** The LIFT_LIST row 7 new-feature candidate is a once-only nurse exchange during the pump strike that names the next place, replacing a timed text. The plan rejects a different feature (a post-decision staff pointer) and never mentions this one.
Fix: either adopt it or give a reason against it in the rejected-features table.

Still unverified after slice B (not checked in time): the combined route's `bay_b_cr_death` timing against the relay pointer, the gating of debrief :226 "Dr Kim paid, on your word", and whether :252 "still in that network" repeats another teller's line. Neither is evidence that a row stays at 3.

## Check 2: Changes 1-3

**MINOR 3 (Change 1 anchors off).** The plan cites erb:1061, :1161 and :1273. In r4b the texts are at :1066 (Gary's internal-extension text), :1164 (val_opened_office) and :1274-1276 (insider_evidence_partial). The anchors 1036, 1044, 1432, 1478 and 1484 match.
Fix: correct the anchors, or anchor by mapping id or text, since slice B may still shift lines.

**MINOR 4 (Change 1 wording claims a motive HaX can't know).** The new :1164 text "That call was meant to keep you off the backup server. Go and find out why." asserts ENTROPY's intent. STORY_FACTS:183-184 says the call was made to pull the booking, and ENTROPY's own note reads "Remove their standing". "Go and find out why" then asks the player to find out something HaX has just stated. STORY_FACTS:108 and :111 quote the old texts and also need updating.
Fix: something like "That'll hold. Someone wanted you off the backup server. Their files there should say who." Update STORY_FACTS:108/111 in the same commit.

**MINOR 5 (Change 2 twin conditions).** The no-`||` rule is right: `safeEvaluateCondition` (`npc-manager.js:27-125`) splits on `&&` only and returns false for any term containing `||`; ringConditionHolds (:735) and _heldCallRingWhile (:1704) bail the same way, and erb:1437-1438 says so. No pair can both fire, because `insider_identified` implies `insider_badge_id_found` (both naming routes need the badge: `m02_npc_asset.ink:112`, `m02_phone_agent0x99.ink:183`). Even so:
- The twins should repeat the trigger conditions in full: `!slow_path_window_open && flag_proftpd_submitted` (pointer, :1432) and `value === true && flag_proftpd_submitted` (Bed 4, :1478/:1484). The plan writes them as deltas.
- Add `insider_badge_id_found === true` to the identified twins so they don't depend on that implication.
- The neither-fire cell (offline with flag_proftpd not submitted gets no relay text) is pre-existing. The plan should list it as known rather than claim full coverage.
- New mappings go last in eventMappings. Twins are new mappings, so they cannot sit beside 1432/1478/1484 in the file. Run `tools/check_mapping_index_drift.rb` (also in `tools/pre-pr.sh`).
- Tests that break: `test/js/m02-blind-fixes.test.mjs:116-123` expects exactly three maps containing "Before the comms relay", one of them the retired S9 (erb:1649-1653, still holding that text with `condition: "false"`). `test/js/m02-r4-majors.test.mjs:84` filters on the same string. `test/js/m02-restore-weight.test.mjs:262-267` matches the pointer text and asserts delay > hold and skip `relay_pointer_moot`. `test/js/fixtures/ops_unchanged/validator_and_graph.json` may also need a refresh.
Fix: write out the full conditions, add the badge term, list the neither-fire cell, and name these tests in the plan's test list.

**MINOR 6 (the new JS test could pass while the live path fails).** `m02-blind-fixes.test.mjs` evaluates conditions with `new Function`, not the engine evaluator, so a `||` slip would pass there and fail live. The plan's new `test/js/m02-px-lift.test.mjs` must:
- import `safeEvaluateCondition` from npc-manager.js (add it to the JS harness copy lists) and render the ERB the way the existing tests do;
- model trigger-time `condition` against delivery-time `skipIfGlobal`, and the `holdWhileGlobal` release (delay 0 after the lead);
- set `relay_pointer_moot` as the hub does (`m02_phone_agent0x99.ink:1079`, `m02_object_press_terminal.ink:133`);
- if it counts pointers by a "boardroom|relay" keyword, exclude Ghost's texts by sender rather than by wording.
It should also add two cells the plan misses:
- badge found after the decision (flag 4 submitted post-decision fires :1727/:1734);
- decision made between the pump reset and the :1955 badge text (+30 s, waitUntilIdle). Here "Whoever works that post" and "Whoever carries SC-4471" can land within seconds.
Fix: state these requirements in the plan.

**MINOR 7 (Change 3 premise partly wrong).** `scripts/ink_runtime_check/m02_routes/` already holds 97 fixtures, about 30 of them for the debrief with said/notSaid checks. They cover handover (r50), hostile (r48/r49), the deal cells (r46*/r47*), paid (r22/r22b, r96), combined (r23/r8a), ghost keys (r9d), send everything (r9e) and offline Pryce (r9c). "No route held to each claim told once" overstates the gap.
Fix: map the claims table against the existing fixtures first, and add fixtures only for cells that are truly unplayed.

## Check 3: spoken lines

Verified. `tts_cache/m02_ransomed_trust` holds 2627 files. By the sidecars' `npc` field none is agent_0x99, and no sidecar holds any string the plan edits (the erb phone texts and the nudges are unvoiced). "0 voiced lines change" holds.

## Check 4: rejected features and owner call 1 (A24)

**MAJOR 2 (owner call 1 rests on three wrong facts).** The plan recommends "no" to the A24 ops-log route on these grounds:
- (a) "Rota and safe are alternative naming routes; this is one of four routes, not a gate." After R4 M2 that is false. Naming Reeves needs `inspected_asset_post` on both paths: `m02_npc_asset.ink:108` ("Then bring me that post's log") and :112, and the HaX path in `m02_phone_agent0x99.ink` badge_reason_choices (~:597-637, Reeves ~:620). The rota (erb:4795-4800) only clears Val, and the safe doesn't name the post. The post log is a gate, so an ops-log route would be the second way through it. That makes the call more useful than the plan says, and makes the client-only standing of the flag matter more.
- (b) "Needs engine and validator work." The read side with `seedRows` and anomaly rows is already shipped: `eh_lodge` has 8 ops_log_terminal readers, 5 seedRows and 6 anomaly rows. The only scope limit is a test allowlist at `test/models/break_escape/ops_log_test.rb:50-52`, which already admits eh_lodge, showcase_deduction_kit and several test_pq_* scenarios. Adding m02 is one line.
- (c) "`showCardHolder` could print Reeves's name." Seed rows don't pass through the card-holder rule; each row's `as` is an NPC id and always shows that name (`docs/ACCESS_AND_NETWORKS.md` A24 seed rows, ~:981-991). The spoiler risk is certain, not conditional, and the design answer is a seed row whose `as` is a badge or post rather than the NPC.
Fix: rewrite the owner call's For/Against with these facts before it goes to BE0. The recommendation may stay "no", but on correct grounds.

No other missed design change found. The rejected post-decision staff pointer is reasonably rejected, as it would add a third teller to the busiest minute.

## Check 5: solvability, VM flags, kit

Unchanged. Changes 1-3 edit phone text, conditions and tests. They don't touch locks, keys, items, rooms or the flag submissions (`submit_ghost_log_flag` erb:1310-1313, flag_proftpd). VM flags stay required and the kit stays cumulative. Card SC-4471 still gates the single `lockType: rfid` (erb:3770), with Gary's card as the only credential (erb:3509).

## Severity table

| # | Severity | Item | Where |
|---|---|---|---|
| M1 | major | Held nudge lands before the Bed 4 outcome, not after | erb:1033-1044, npc-manager.js ~2417-2461 |
| M2 | major | Owner call 1 For/Against built on three wrong facts | ink asset:108/112, hax ~620; ops_log_test.rb:50-52; ACCESS_AND_NETWORKS A24 |
| m1 | minor | Ghost's 12 s / 36 s texts missing from the inventory | erb ~2125-2275 |
| m2 | minor | PX nurse-exchange suggestion not addressed | LIFT_LIST m02 row 7 |
| m3 | minor | Change 1 anchors off | erb:1066/1164/1276 |
| m4 | minor | Change 1 text asserts motive; STORY_FACTS not updated | erb:1164, STORY_FACTS:108/111/183 |
| m5 | minor | Twin conditions partial; affected tests unnamed; append order | erb:1432/1478/1484/1649; blind-fixes:116, r4-majors:84, restore-weight:262 |
| m6 | minor | New test must use the engine evaluator and model holds; two cells missing | npc-manager.js:27; erb:1727/1734/1955 |
| m7 | minor | Change 3 duplicates existing debrief fixtures | scripts/ink_runtime_check/m02_routes/ |

Counts: B0 / M2 / m7.

## Verdict

Revise. Fix M1 before building Change 2 and correct the owner call before it reaches BE0. The minors can go in the same revision.

## Planner response

All nine findings are fixed in plan v2. One sub-claim is withdrawn.

- **M1, fixed** in Change 2, edits 4-12. The setters on the Bed 4 outcome no longer clear `bed4_crisis_live`. A new timer, `bed4_news_settled` (startOnGlobal `bed4_window_closed`, 15 s), clears it, so the held nudge arrives about 17 s after the outcome, after the 4 s and 6 s outcome texts, on both the recovery and death branches. A setter with no hold, `naming_nudge_due`, records at the decision whether a nudge is owed. The two outcome texts are split three ways on it (today's text; a named twin with today's text; an open twin with the relay clause cut), so the relay is mentioned once. The pointer is split on `insider_badge_id_found` and gets a named twin. All conditions are written in full and contain no `||`.
- **M2, fixed (kept as an owner call with corrected facts)** in Owner calls, item 1. The post log is a gate (asset:108/112, HaX badge_reason_choices), and the reader would be the second way through it. eh_lodge ships the read side. The scope limit is one allowlist line (ops_log_test.rb:50-52). A seed row's `as` prints the NPC's name, so option A needs a probe of a non-person `as`. Recommendation B this cycle: no recorded player has stalled at the post log since R4 M2, and A adds a third teller, a framing seam (access control is down, erb:3509) and a client-set route through a gate. Option A is taken if PX's regrade records a stall there, with a probe slice first and the allowlist line on the approval list. It is not clearly better or worse, and m02 is m01-m03, so it goes to the owner.
- **m1, fixed** in the Change 2 route table: Ghost's 12 s and 36 s texts are listed per route, and the Ghost-keys cell is kept as antagonist pressure.
- **m2, fixed (rejected with reason)** in New features considered, Office life. The strike already sends one ward pointer (erb:1655-1660). A ward exchange is only heard by a player already on the ward, and replacing the text would bring back the blind-run fault.
- **m3, fixed**: every anchor names its event or text as well as its line, and the header pins HEAD dd8676815d.
- **m4, fixed in part and withdrawn in part.** The erb:1164 text is now HaX's guess ("My guess: ..."). Withdrawn: the claim that STORY_FACTS:108/111 quote the Change 1 texts. Grep of r4b STORY_FACTS.md finds neither "frightened" nor "Somebody on staff". Change 1 adds one STORY_FACTS line. :108 and :111 are rewritten under Change 2, because they hold the post-decision order and the hold.
- **m5, fixed**: the twin conditions are written in full (Change 2 edits 2-12). The new mappings are appended last and retired indexes stay. The tests are named with line ranges (blind-fixes:116-123, r4-majors:84, restore-weight:262-267, relay-console:166-174, r4-minors:96-102, ghost-strike:379-380/921, ops_unchanged).
- **m6, fixed**: the new `m02-px-lift.test.mjs` imports `safeEvaluateCondition` (harness copy lists updated) and models trigger-time conditions, the hold release (re-judged, delay 0, 2 s lead), the timer and `relay_pointer_moot`. It adds the badge-after-decision cell (erb:1727/1734) and the reset-window cell (erb:1955), and selects Ghost by sender.
- **m7, fixed**: Change 3 maps each claim family to the existing debrief fixtures first and adds fixtures only for cells with no coverage (likely combined, offline with Bed 4 bagged, Kim's Pay/Time on offline, ambush then expose, keys kept).

Spoken lines changed: none voiced. Six HaX phone texts change (erb:1164, 1276, 1036, 1044, and the two new open twins of 1478/1484). The old and new text of each is in the plan's table. None is in tts_cache.
