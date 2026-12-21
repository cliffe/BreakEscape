# m02 Ransomed Trust: PX lift plan (MI3)

## Header

- Mission: m02 Ransomed Trust (campaign; m01-m03 owner rules apply).
- Read from: scenario, ink, tests and STORY_FACTS.md at MS2's `fix/m02-r4-minors` HEAD dd8676815d (R4 slice B on top of main with #482 slice A and #491 toast hold). `erb` = `scenarios/m02_ransomed_trust/scenario.json.erb` **in that tree**. Each anchor gives the line and the mapping's event or text, because slice B can still shift lines. Build on main after slice B lands, never before.
- Rows targeted, PX R4 score and cause:
  - **1 No repetition: 3.** Ghost route M4 (debrief "somebody is teaching them" four times) and offline route m8/m9/m10 (HaX repeats in her own thread, relay confirm echo). Source: `tmp/handover/m02_dialogue/reviews/PX_REVIEW_R4.md` row 1, M4, m8-m10.
  - **7 Progressing: 3.** Brisk M1 (three pointers in 17 s at the strike) and M3 (HUD task never met); offline M2 (Reeves gate on a badly named document) and m7 (timed texts landing on other beats). PX_REVIEW_R4.md row 7, M1-M3, m7.
  - **C Coherence: 3.** m1 (Reeves told as news after he confessed), m2 (warning lists a cabinet Gary handed over), m4 (debrief says "your terms" while Ghost is silent). PX_REVIEW_R4.md row C.
- Current row: 3,4,4,5,4,4,3,4,4,4,4,3.

## Diagnosis after slice B

#482, #491 and slice B close every R4 finding behind these three rows (m02-r4b `git log origin/main..HEAD`: b332ae4500, 35b4b26de2, 13b884270a, 839000f6d5, 5e277a69c2, 9e93ae2fe5, b66bdeb9f8, 8bde8c0bcb, a060285323). Read against the three recorded routes:

- **Row 1 reaches 4 on all three recorded routes.** One design-level repeat remains: HaX restates "there is an insider" in three texts before the badge exists. Gary's internal-extension text (erb:1066, `objective_task_completed:talk_to_gary`), the `val_opened_office` text (erb:1164, "Whoever made that call is still in the building...") and the `insider_evidence_partial` text (erb:1276, "Somebody on staff works for ENTROPY..."). The offline recording has all three (09:11, 13:47, 15:11). Change 1 holds the row.
- **Row 7 reaches 4 once PX's live proofs 1, 2 and 4 pass on main.** What remains is the minute after the restore decision. A player with the badge and no name gets two boardroom texts 40 s apart: the naming nudge at 30 s (erb:1036/1044, "Before the comms relay: ...") and the relay pointer at 70 s (erb:1432, "...the comms relay is the last thing you do here"). On the offline route the order is wrong as well. The nudge is held by `holdWhileGlobal: bed4_crisis_live`, which clears on the Bed 4 outcome event itself (erb:1639/1646). A held mapping is released 2 s after its global clears, with delay 0 (`npc-manager.js` `_releaseGlobalHolds`, about :2404-2461). The Bed 4 outcome texts fire at 4 s and 6 s (erb:1478/1484). So today the player gets "name them" before "he's breathing" or before the news that Mr Pryce has died, and the relay clause twice. Change 2 holds the row and fixes that order.
- **C reaches 4 on the three recorded routes.** The weakest route for C is an unplayed debrief cell. All four C findings so far (m1, m4, m15, m16) came from the debrief composing route claims from about twenty globals. `scripts/ink_runtime_check/m02_routes/` already holds 97 fixtures, about 30 of them debrief walks with said/notSaid. They do not cover every cell, and no table states which line owns each claim. Change 3 writes that table, maps it against the existing fixtures, and adds fixtures only for the cells that are missing.

No story-structure, cast or map change is warranted for these rows. The boardroom code comes from Kim's diary or HaX's opt-in hub (`m02_phone_agent0x99.ink:1080-1085`), and the post log, Reeves and the relay share one room. Three changes, no new art, no engine work, and **no voiced line added, changed or cut**: HaX's phone texts are not in `tts_cache/m02_ransomed_trust` (R1 check 3: 2627 sidecars, none for agent_0x99).

## Changes

### Change 1: HaX's insider thread carries only new facts (rows 1, 7; size S; no engine)

Why: each text on the insider thread should add one fact or one next step. The order is: the call came from inside, HaX's read of what the caller wanted kept from the player, then where the badge will be named. As written, two texts open by restating that an insider exists.

What the player sees (all routes): Gary's text unchanged. When Val opens her office, HaX gives her guess at the target and sends the player to the server. When the first insider evidence lands, HaX files it and points at Ghost's files, with no restated premise. HaX states no motive as fact. "My guess" marks it as her read. STORY_FACTS:183-184 has the call made to pull the booking ("Remove their standing"), and the guess sits with that.

Friction: none added. Each text's next step is unchanged.

Edits (erb text only; conditions and delays unchanged):
- erb:1164, `global_variable_changed:val_opened_office`. Old: "That'll hold. Whoever made that call is still in the building, frightened of what's on that backup server. Go and find out why." New: "That'll hold. My guess: someone didn't want you on that backup server. Find out what's on it." (17 words)
- erb:1276, `global_variable_changed:insider_evidence_partial` (the text mapping, condition `!read_handover_board && !insider_badge_id_found`). Old: "That's filed. Somebody on staff works for ENTROPY, with the run of the building at night. Their backup server should name the badge." New: "That's filed with the rest. Ghost's files on the backup server should name the badge." (15 words)
- erb:1066 unchanged.
- The erb:1276 text names Ghost. The player knows the name by then on every route: the briefing's `the_job` knot says "go in the way Ghost did" (`m02_opening_briefing.ink:93`); the briefing can be closed before that knot, but the aim that opens on the same global says "Ghost had help" (erb:515), and all seven `insider_evidence_partial` setters come after it.
- STORY_FACTS.md, Agent HaX: add one line recording the two texts and their order (the file quotes neither old text; grep confirmed no hit for "frightened" or "Somebody on staff").

Tests: grep shows no test or golden holds either old string. Re-run `tools/run-ink-routes.sh --only m02` and re-record `test/js/fixtures/ops_unchanged/validator_and_graph.json` if its diff shows these texts.

### Change 2: one boardroom text after the decision, in the right order on every route (rows 7, 1, C; size M; no engine)

Why: after the restore decision the player has one place to go, the boardroom, where the post log, Reeves and the relay all are. HaX should say so once, after any news about the patients.

What the player sees, by route (badge known and not named = "open"):

| Route | 0-70 s after the decision (sender, s) | Boardroom/relay texts |
|---|---|---|
| Paid, open | Ghost 12 "£150,000 received..." (or the after-deal variant); HaX 20 route text; HaX 30 **nudge**; HaX 40 swap services; HaX about 62 Bay B (only if Doyle is down) | HaX nudge only |
| Ghost keys, open | HaX 20; HaX 30 **nudge**; Ghost 36 "You've used my keys. Now send what you promised." | HaX nudge; Ghost's demand is pressure from the antagonist, not direction (kept, row 11) |
| Combined, open | HaX 20; HaX 30 **nudge**; Ghost 36 "My own key drive..."; Bay B death text about 91 s if off the ward | HaX nudge only |
| Paid / keys / combined, badge unknown or already named | as above without the nudge; HaX 70 **pointer** | HaX pointer only |
| Offline, open | HaX 6 ward text; HaX 20 route text; Ghost 36 "So that's your decision made. Pick up." (or the arrest variant). At the Bed 4 outcome (100-145 s later): HaX +4 "Ward says he's breathing and a nurse has the bag. That was you." or +6 "The ward's told me about Bed 4. I'm sorry."; HaX about +17 **nudge** | HaX nudge only, after the outcome |
| Offline, badge unknown or named | Bed 4 outcome texts as today, with their relay clause | Bed 4 text only |

New nudge texts (the two existing nudges, all routes):
- Post log unread (erb:1036): "Name whoever works SC-4471's post. Its log's in the boardroom, west of handover. Then the comms relay, the last thing you do here." (23 words)
- Post log read (erb:1044): "Name whoever works SC-4471's post. Then the comms relay: that's the last thing you do here." (16 words; the player has just read the log, so the text does not say so)

The nudges no longer restate "is still in the building", the same premise Change 1 cuts. They carry the "last thing you do here" clause that the pointer carried. The pointer's "What goes out is your call" goes on the nudge routes: the relay's own options put that choice to the player.

Edits (erb). Conditions take no `||` (`safeEvaluateCondition`, `npc-manager.js:27-125`, returns false for any term with `||`), so cases split into twins. Every new mapping is appended last on HaX's list with a `_comment` naming this plan, and retired indexes stay in place:
1. erb:1036 and erb:1044 (`global_variable_changed:ransom_decision_made` nudges): message text as above. Condition, hold (`bed4_crisis_live`), delay 30000 and skip `insider_identified` unchanged.
2. erb:1432 (`objective_task_completed:make_ransom_decision`, the pointer). Condition becomes `!globalVars.slow_path_window_open && globalVars.flag_proftpd_submitted && !globalVars.insider_badge_id_found`. Text, delay 70000 and skip `relay_pointer_moot` unchanged.
3. New, the pointer's named twin: event `objective_task_completed:make_ransom_decision`, condition `!globalVars.slow_path_window_open && globalVars.flag_proftpd_submitted && globalVars.insider_badge_id_found === true && globalVars.insider_identified === true`, onceOnly, same delay, skip and text as erb:1432.
4. New setter, no text: event `global_variable_changed:ransom_decision_made`, condition `value === true && globalVars.insider_badge_id_found === true && !globalVars.insider_identified`, onceOnly, `setGlobal: { naming_nudge_due: true }`. No hold, so it runs at the decision on every route. It records that a nudge was owed at the decision, which is exactly when the nudges judge their own condition. Add `"naming_nudge_due": false` and `"bed4_news_settled": false` to `globalVariables`.
5. erb:1639 and erb:1646 (the S8 setters on `bed4_manually_stabilised` / `patient_bed4_deceased`): remove `"bed4_crisis_live": false` from their setGlobal and keep `bed4_window_closed: true`.
6. New timer `bed4_news_settled`: `startOnGlobal: "bed4_window_closed"`, `delayMs: 15000`, no condition, `setGlobal: { "bed4_crisis_live": false, "bed4_news_settled": true }`, `showCountdown: false`, appended last in `timers`. The second key is needed because of how the dispatcher starts up (`public/break_escape/js/ui/scenario-timer-dispatcher.js:91-97`): at init it marks as fired, and never starts, any timer whose `setGlobal` keys all already hold their targets. `bed4_crisis_live` is false at game start (erb:5716), so a timer setting only that key would be skipped and the offline nudges held for good. `bed4_news_settled` starts false, so the timer survives init. Reload cases, from the dispatcher code:
   - Before the decision or before the Bed 4 outcome: `bed4_news_settled` is still false, so not every key matches its target and the timer waits on `startOnGlobal` as normal.
   - After the outcome, before the timer fires: `bed4_window_closed` is true and `bed4_crisis_live` is true, so the init skip does not apply. The timer resumes from its saved running time (`savedStarted`, :99-125), or starts its 15 s again on an older save. Either way the nudge is released 15-17 s later at most.
   - After it fires: the saved `fired` set skips it (:71-75), and the init fallback also skips it, since both keys now hold.

   The held nudge is then released about 17 s after the outcome (15 s plus the 2 s release lead). That is 13 s after the stabilised text and 11 s after the death text. On the death branch the player gets the news and a pause before the next task. The timing is text only, so no difficulty changes.
7. erb:1478 (`global_variable_changed:bed4_manually_stabilised`, text): condition becomes `value === true && globalVars.flag_proftpd_submitted && !globalVars.naming_nudge_due`. Text unchanged.
8. erb:1484 (`global_variable_changed:patient_bed4_deceased`, text): condition becomes `value === true && globalVars.flag_proftpd_submitted && !globalVars.naming_nudge_due`. Text unchanged.
9. New, stabilised named twin: event `global_variable_changed:bed4_manually_stabilised`, condition `value === true && globalVars.flag_proftpd_submitted && globalVars.naming_nudge_due === true && globalVars.insider_identified === true`, onceOnly, delay 4000, today's text.
10. New, deceased named twin: event `global_variable_changed:patient_bed4_deceased`, condition `value === true && globalVars.flag_proftpd_submitted && globalVars.naming_nudge_due === true && globalVars.insider_identified === true`, onceOnly, delay 6000, `deliverWhileTalking: true`, today's text.
11. New, stabilised open twin: as 9 with `&& !globalVars.insider_identified` in place of the identified term. Text "Ward says he's breathing and a nurse has the bag. That was you."
12. New, deceased open twin: as 10 with `&& !globalVars.insider_identified`. Text "The ward's told me about Bed 4. I'm sorry."

Why `naming_nudge_due` and not the badge globals on the Bed 4 texts: an offline player who submits flag 4 after the decision but before Bed 4 resolves is owed no nudge (the nudge judged its condition at the decision). The badge globals would strip the relay clause from that player's Bed 4 text, and no text would carry it.

Exclusivity: the three Bed 4 variants per event split on `naming_nudge_due` and then `insider_identified`, so exactly one fires. The pointer and its twin split on `insider_badge_id_found`. The nudges fire only when the badge is known and not named, so the pointer pair and the nudges never both fire.

Known cells, recorded and not changed:
- Named in the window between the decision (or the Bed 4 outcome) and the nudge: no boardroom text follows. Face to face, the player is beside the relay (`m02_npc_asset.ink:78`). Over the phone, HaX's `badge_named_reeves` ends "He's still there. Your call how you handle him.", and Reeves stands at the relay. Live-proof both paths (items 3 and 4).
- Decision made without flag 2 (`flag_proftpd_submitted` unset; possible because flag 3 unlocks flags 2 and 4 together, erb:1282): the Bed 4 texts and the pointer stay silent, as they do today. The nudge still names the relay, and the press terminal shows its own flag-2 gate (`m02_object_press_terminal.ink:109`).
- The player asks HaX "what's left?" before 30 s: the hub answers "Boardroom. The comms relay." (`m02_phone_agent0x99.ink:1078`), and the nudge's relay clause then repeats once. The skip takes one global, and the nudge's main job (name the post) is new, so this stays.
- Decision between the pump reset and the reset badge text (erb:1955, `bed2_pump_reset`, 30 s, waitUntilIdle): the badge text ("...Whoever works that post.") lands first, then the nudge within 30 s. That is the fact, then the direction. The nudge no longer restates "is still in the building".

Tests:
- New `test/js/m02-px-lift.test.mjs`. It renders the ERB the way `m02-blind-fixes.test.mjs:110-115` does and imports `safeEvaluateCondition` from `public/break_escape/js/systems/npc-manager.js` (add the import to the JS test harness copy lists). It never uses `new Function`. Per cell it models:
  - the trigger-time `condition` on the event's globals;
  - delivery-time `skipIfGlobal`;
  - the `holdWhileGlobal` release: the condition is judged again at release, delay 0, 2 s after the clear;
  - the `bed4_news_settled` timer, through the real `ScenarioTimerDispatcher` init (imported from `scenario-timer-dispatcher.js`, already on the harness copy lists) with the rendered `timers` and `globalVariables`. Asserts: the timer is not skipped at a fresh init; it is started on `bed4_window_closed` and sets both keys 15 s later; on a re-init with a saved `started` entry after the outcome it resumes, not skipped; on a re-init after it fired it is skipped. A guard assert checks that no m02 timer has every `setGlobal` key already at its target in the initial `globalVariables` (this catches the same fault in any later timer);
  - `relay_pointer_moot` as the hub (`m02_phone_agent0x99.ink:1079`) and the press terminal (`m02_object_press_terminal.ink:133`) set it.
  Cells: {paid, paid after deal, Ghost keys, combined, offline stabilised, offline deceased} × {badge unknown; open, post log unread; open, post log read; named before the decision; named inside the window}. Two extra cells: badge found after the decision (flag 4 then fires erb:1727/1734), and decision between the pump reset and erb:1955.
  Assertions:
  - HaX sends exactly one message matching boardroom or relay, except the "named inside the window" and "no flag 2" cells, which are asserted as zero and listed.
  - On both offline branches, the Bed 4 outcome text comes before the nudge.
  - In the erb:1955 cell, the badge text comes before the nudge.
  - Ghost's texts are selected by sender (Ghost's list), never by wording. The cell table shows them alongside HaX's and does not count them.
- Update by name:
  - `test/js/m02-blind-fixes.test.mjs:116-123` (selects maps by "Before the comms relay" and expects 3: the two live nudges plus the retired S9 row at erb:1649-1653, which keeps the old text with `condition: "false"`). New selector: event `global_variable_changed:ransom_decision_made`, `delay: 30000` and a condition other than `"false"`, so the retired row is excluded on purpose. Expect 2, evaluated with `safeEvaluateCondition`. A separate assert checks the retired row is still in place with `condition: "false"` (index drift);
  - `test/js/m02-r4-majors.test.mjs:84` (same selector);
  - `test/js/m02-restore-weight.test.mjs:262-267` (pointer text match: expect two pointer mappings, both with delay greater than the hold and skip `relay_pointer_moot`);
  - `test/js/m02-relay-console.test.mjs:166-174`. The total count of "last thing you do here" mappings goes from three to eight: two pointers, two nudges, the two original Bed 4 texts and their two named twins. The open twins drop the clause. The per-event `by(...).length === 1` asserts at :170-173 become 2 each: the pointer and its named twin on `make_ransom_decision`, the stabilised text and its named twin, and the deceased text and its named twin. A new assert checks that the two nudges carry the clause. Keep the 25-word check;
  - `test/js/m02-r4-minors.test.mjs:96-102` (closers no longer clear `bed4_crisis_live`; assert the timer does, with both keys);
  - `test/js/m02-ghost-strike.test.mjs:379-380, 921` (goldens list `bed4_crisis_live` in the setters' writes);
  - `test/js/fixtures/ops_unchanged/validator_and_graph.json` (re-record).
- `tools/check_mapping_index_drift.rb` (also in `tools/pre-pr.sh`) must show only appended indexes.
- STORY_FACTS.md:108 (the "Order after the decision" sentence), :111 (the hold, "cleared with bed4_window_closed") and the :342 globals-table row (`bed4_crisis_live` "cleared at `bed4_window_closed`") are rewritten to the order in the table above. `bed4_crisis_live` is now cleared by the `bed4_news_settled` timer 15 s after `bed4_window_closed`. Add rows for `naming_nudge_due` and `bed4_news_settled`.

Spoken lines: none.

### Change 3: the debrief's route claims as a checked matrix, plus one unplayed route recorded (row C, with row 1 on the debrief; size M; no engine)

Why: the debrief reads about twenty globals, and four of R4's C/row-1 findings were debrief claims that were wrong or doubled for a cell nobody had played. Each claim should have one owning line, checked across the cells.

What the player sees: nothing new where the debrief is right. Where the sweep finds a wrong or doubled claim, the player hears one line fewer, or the variant that fits their night.

Work:
1. **Claims table in STORY_FACTS.md** (new subsection under section 6, Outcomes). Columns: claim family, owning knot and line, cells where it plays, what it must say, and the fixtures that cover it. Families:
   - (a) how and when the wards came back;
   - (b) Ghost's continued access ("still in that network", `m02_closing_debrief.ink:252`);
   - (c) Reeves's end, and whether the player already heard it from him (confronted, ambushed, named to HaX, never met);
   - (d) Kim's vote and the player's advice (including :226 "Dr Kim paid, on your word");
   - (e) Gary's outcome against exposure and protection;
   - (f) the ENTROPY training / Derek link (`derek_link_made`, :193-196);
   - (g) deaths, matching the credits count;
   - (h) Ghost's deal kept, broken or void.
2. **Map, then fill.** For each family, list the existing debrief fixtures that already assert it: r21, r22, r22b, r30, r31, r35-r38, r46/r46b/r46c, r47/r47b, r48/r48b/r48 noq, r49/r49b/r49 noq, r50, r96, r9c. Add a fixture only for a cell with no coverage. From the fixtures' globals, the likely gaps are:
   - the combined-recovery debrief (r23 and r8a stop at the press);
   - offline with Bed 4 bagged;
   - Kim advised "Pay" or "Time" on the offline route;
   - expose after the named ambush with no confrontation;
   - free keys plus send (deal kept) through the debrief.
   The mapping confirms or removes each. New fixtures carry `said` for the family's owning line and `notSaid` for its other variants and the known doubled phrasings ("still in that network" outside its owner, "on your word" without advice, Reeves introduced as news after `insider_ambushed` or face-to-face naming).
3. **Fixes the sweep finds** are made by cutting or regating voiced lines (a `{flag:}` gate, or a choice hidden once its family is told), never by rewording. A wording change goes back to the plan reviewer as an addition to the spoken-line list before it is built, then through npc-dialog-review and TTS.
4. **One recorded route for PX** (playtest, native Sonnet): combined recovery, Kim advised "Pay", Reeves named to his face, evidence sent, every optional debrief item opened. One run covers four cells nobody has played.

Friction: none for the player.

Spoken lines: none planned. The build report lists each cut or regate the sweep finds with its TTS key, so cached audio is pruned, not regenerated.

### Spoken and text lines this plan changes

| Where | Old | New | TTS |
|---|---|---|---|
| erb:1164 HaX text | "That'll hold. Whoever made that call is still in the building, frightened of what's on that backup server. Go and find out why." | "That'll hold. My guess: someone didn't want you on that backup server. Find out what's on it." | unvoiced phone text, no cache entry |
| erb:1276 HaX text | "That's filed. Somebody on staff works for ENTROPY, with the run of the building at night. Their backup server should name the badge." | "That's filed with the rest. Ghost's files on the backup server should name the badge." | unvoiced |
| erb:1036 HaX nudge | "Before the comms relay: whoever carries SC-4471 is still in the building. The boardroom is west of handover. Read its post log and name them." | "Name whoever works SC-4471's post. Its log's in the boardroom, west of handover. Then the comms relay, the last thing you do here." | unvoiced |
| erb:1044 HaX nudge | "Before the comms relay: whoever carries SC-4471 is still in the building. You've read their post's log. Name them first." | "Name whoever works SC-4471's post. Then the comms relay: that's the last thing you do here." | unvoiced |
| new twin of erb:1478 (open) | (today's stabilised text, with its relay clause) | "Ward says he's breathing and a nurse has the bag. That was you." | unvoiced |
| new twin of erb:1484 (open) | (today's death text, with its relay clause) | "The ward's told me about Bed 4. I'm sorry." | unvoiced |

No voiced (ink or bark) line changes. The retired S9 mapping (erb:1649-1653, `condition: "false"`) keeps its old text.

## Build slices

Build only after slice B (`fix/m02-r4-minors`) has landed on main. Branch from main.

1. **Slice 1: Changes 1 and 2** (Sonnet). Text, condition, setter and timer edits on HaX's list and `timers`, the new JS test, and the named test updates. Static checks:
   - validator, `tools/check_mapping_index_drift.rb`, the scenario renders;
   - `bin/test-js` on every m02 test;
   - grep of tests and goldens for every old string and for `bed4_crisis_live`;
   - ops_unchanged fixture re-recorded;
   - `tools/run-ink-routes.sh --only m02`;
   - STORY_FACTS:108/111 updated in the same commit.
2. **Slice 2: Change 3, parts 1 and 2** (Sonnet). The claims table, the family-to-fixture map, and new fixtures for uncovered cells only. No game edits. Run the fixtures: the failures are the fix list.
3. **Slice 3: Change 3, part 3** (Opus if a fix needs a judgement between two lines; otherwise Sonnet). Cut or regate per failure. Static checks: ink compile, `tools/run-ink-routes.sh`, npc-dialog-review only if an approved reword exists, TTS prune for cut lines.
4. **Slice 4: Change 3, part 4.** The recorded route, then a PX delta on rows 1, 7 and C.

## Live-proof checklist

Paste PROOF_BRIEF_RULES verbatim into the proof brief. Use real tap-to-walk talks from the front. Record every HaX and Ghost text with sender and time from the decision.

1. Paid route, badge open: one boardroom text (the 30 s nudge, post-log-unread wording), no 70 s pointer; Ghost's 12 s text and HaX's 40 s text as in the table.
2. Offline route, badge open, Bed 4 bagged (via Raval and, on a second run, at the bedside), then again with Bed 4 lost. Assert the order on screen: the Bed 4 text without its relay clause first, then the nudge about 17 s after the outcome, and no other relay text.
3. Paid route, naming Reeves to his face within 30 s of the decision: no boardroom text; the relay reachable from that conversation.
4. Paid route, naming Reeves through HaX's phone within 30 s: no boardroom text; HaX's "He's still there" reply; walk to the boardroom and reach the relay.
5. Paid route with the badge unknown at the decision (flag 4 not yet in): the 70 s pointer once. Then submit flag 4: the badge text, and no nudge.
6. Ghost-keys route, badge open: HaX nudge at 30 s, then Ghost's "Now send what you promised" at 36 s, and nothing else about the relay.
7. Val's office opening, then the first insider evidence: read the two Change 1 texts on screen.
8. Both main routes (brisk paid, offline) through to the credits.
9. The recorded combined/Pay/named/send route through to the credits (Change 3, part 4).
10. PX's owed proofs 1, 2 and 4 from PX_REVIEW_R4.md (#482) in the same session if they are not yet done.

## Owner calls

Changes 1-3 need no owner call: they are text trims, ordering fixes and checks, each clearly better than leaving it, with no voiced change.

One story call goes to BE0's form (m02 is m01-m03, and this one is not clearly better or worse):

1. **Ops-log reader in Val's security office as a second way through the naming gate (A24).** Val's office would get an `ops_log_terminal` reading one log source: her saved export of past drill nights, with the post badge's door holds among ordinary swipes. Flagging the anomaly row would count as having the post's record, alongside the boardroom post log.
   - Facts (corrected):
     - Naming Reeves needs `inspected_asset_post` on both paths (`m02_npc_asset.ink:108/112`; HaX `badge_reason_choices`, about `m02_phone_agent0x99.ink:597-637`). The night rota only clears Val, and the safe does not name the post. The post log is a gate, and the reader would be the second way through it.
     - The read side with `seedRows` and anomaly rows ships: `eh_lodge` has 8 readers, 5 seed rows and 6 anomaly rows.
     - The scope limit is one allowlist line, `test/models/break_escape/ops_log_test.rb:50-52`.
     - A door or badge seed row's `as` is an NPC id, and the reader prints that NPC's name (`docs/ACCESS_AND_NETWORKS.md` A24 key fields, about :981-991). A `signin_*` row already accepts a plain username of up to 32 characters. A door row with `as: "reeves"` would print his name and give away the post-to-person step.
   - Option A, take it: door rows tagged with a non-person holder (a post or badge id; only door and badge rows need an NPC id today, so the probe covers those alone) and the anomaly flag setting a new global that the two naming choices accept as an alternative to `inspected_asset_post`. That needs a twin choice in each ink, because there is no `or` in the mapping conditions; ink can use `or`, so it is one condition edit per choice.
     - For: a player stuck on the boardroom post log gets a second way through that teaches reading an access log at the insider beat. Ghost's log (SC-4471) and the building's own record meet on one screen (rows 7 and C; row 2).
     - Against:
       - The building's access control is down tonight (erb:3509, Gary's card is "the only credential in the building that still opens anything"), so the reader must be framed as an export of past drills.
       - The badge-to-post fact gains a third carrier next to Ghost's log and the post log (row 1).
       - The flag is client-set, and it opens a gate step. Best effort is acceptable under the cheat-resistance policy, because naming is an ink step, but it is the gate's only server-blind route.
       - Two engine/test items: the allowlist line, and a non-person `as` on door rows.
   - Option B, leave it: the post log stays the one record, in the room where Reeves and the relay are, so the naming step shares a room with its next step.
   - Recommend B for this cycle. Neither PX R4 nor the recorded routes show a player stuck at the post log since R4 M2 made the gate consistent, and A adds a teller and a framing seam to fix a stall nobody has recorded. If PX's regrade records a stall there, take A, with a probe slice first:
     - (a) run `test_ops_logs` PLAYTEST.md beats 8-19 on main;
     - (b) in a `test_ops_*` copy of the security office, check whether a door seed row accepts a non-NPC `as` (as `signin_*` rows already do) and what IDENTITY then shows;
     - (c) only then add the allowlist line (engine/test item, approval list) and append the anomaly flag's mapping last.
   - Decision (22 Dec): BE0: B, FYI to owner. Trigger to revisit: PX's regrade records a stall at the post log.

Engine items on the approval list: none for Changes 1-3. If call 1 is taken: the `ops_log_test.rb` allowlist line, and a non-NPC `as` on door seed rows if the probe shows the engine lacks it.

## Rows not lifted by this plan

None of the three targeted rows is expected to stay at 3. Rows 1, 7 and C reach 4 with #482, #491 and slice B on the recorded routes. This plan holds them at 4 on the weakest routes: the offline HaX thread, the post-decision minute, and the unplayed debrief cells.

Not targeted, and noted for the next cycle:
- Row 2: Kim's office (about 3 min 20 s, mostly one-way) and the 3-minute debrief.
- Row 11: the field-kit drop has no later effect, and a refused deal costs nothing visible on the offline route. The fix for the drop is a story beat, not a device outage (see "New features considered").

## New features considered

Checked against `tmp/handover/missions/NEW_FEATURES_DIGEST.md` (21 Dec) and the m02 scenario at dd8676815d. Feature ids (A1-A25, N1-N16) are the digest's.

One story fact decides most of the device family. The ransomware took the building's access control. The server-room reader survives only on the isolated controller Gary won in 2019, and his card is "the only credential in the building that still opens anything" (erb:3509). Every other door tonight is a key, a PIN or a lock to pick. A feature built on live readers, card lists or sign-in screens contradicts what the player is told in the first minute.

Result: no new feature is adopted in this cycle. The A24 reader is Owner call 1. The rest are rejected below with reasons.

### Office life

- **Uses.**
  - `officePresets` (erb:713).
  - Gary is pinned at his post: a caffeine need served from his own mug (erb:3470-3473), one copier run after the keycard changes hands (erb:3482-3488), and the watched-picking catch on his cabinet (erb:3476; corridor erb:4883; `catchHint: false` erb:666).
  - The Night Handover pair: needs and breaks (erb:5078-5134), coffee and cooler chatter (erb:5213, 5218), three once-only exchanges keyed to the cover state (erb:5123-5126), and machines that go off once the night staff are attacked (erb:5211-5221).
  - Motion-lit rooms: server room (erb:3756), emergency storage with flicker (erb:4250), security office (erb:4681) and ward approach (erb:5286).
  - Levers: none, by design (`office_life/PLAN.md` section 4).
- **Could use.**
  - A lever on Gary (rows 2, 3).
  - A security window on Gary's copier page (row 2).
  - A staff pointer after the decision (row 7).
  - **PX's suggestion (LIFT_LIST m02 row 7):** a once-only nurse exchange during the pump strike that names the next place, in place of a timed text.
- **Chosen: none.**
  - Gary's lever removes the briefing's lesson ("Don't let staff see you picking locks", `m02_opening_briefing.ink:108`) and moves a fixed NPC. His four routes to the card already carry row 3.
  - The copier page repeats a fact Gary's talk gives (row 1).
  - A staff pointer after the decision would add a third teller in the minute Change 2 cuts to one.
  - The nurse exchange: the strike already sends one ward pointer, HaX's "Ward 3, now..." 2 s after Ghost's strike text (erb:1655-1660, skipped once the port 17 lead is pulled). Doyle and Raval are witness/holding NPCs pinned to the ward, so an exchange can only be heard on the ward, after the player has already followed the pointer. A ward exchange naming the pump would be a second teller to a player who is already there, or would give the deduction the Device Register leaves to the player. Replacing HaX's text with it would leave a player off the ward with no direction, which is the blind-run fault that text fixed. R4 M1 (three pointers in 17 s) is closed by slice B, so the exchange has no row-7 gap left to fill.

### Physical security devices

- **Uses.**
  - Watched lock-picking with the m01 lockpick and field guide (kit is cumulative).
  - One live card reader: the server room, `lockType: rfid`, `requires: server_room_keycard` (erb:3769-3772), with the card in Gary's `itemsHeld` (erb:3503-3512).
  - Social-engineering passes as readable items (erb:2537, 3517, 5197), with HaX's pickup texts at erb:1084-1103 and the take-back at erb:2339-2354. The pass is shown in ink, not worn (not A13).
  - The field kit on the backup segment's patch panel: a bespoke `requiresItem` object (erb:4221-4243) revealing the VM launcher and flag station (erb:3786, 3801).
  - ENTROPY's PIN oracle case (`m02_phone_ghost.ink:332`, erb:2060).
- **Could use, and rows lifted.**
  - A24 ops log with seed rows and an anomaly (rows 7, C; row 2): Owner call 1.
  - A2 access lists and A12 gates and tailgating (rows 2, 5).
  - A3 card copying of Gary's card (row 3).
  - A13 the pass as a wearable (no targeted row).
  - N1 with N5/N7 for the field kit (row 11).
  - A4/A6/A8, A16/A17, A22/A23, A25.
- **Chosen: none.**
  - A2, A12 and A3 need live readers on doors the story has dead. Copying Gary's card would also remove the four routes to it and bring in a tool m01 never issued, along with the gate split (digest section 6).
  - A13 would end Val's lanyard challenge, which R4 names under row 2, before she speaks.
  - N1/N5/N7: an outage sends the player back to re-seat the kit, one walk with nothing learned. The row-11 fix is a story beat.
  - A4/A6/A8: every PC shows a ransom note.
  - A16/A17: no story need; the field kit already teaches the idea.
  - A22, A23 and A25 are taught nowhere before m02 and make no sense at 4 a.m. with the systems down.

### Threat that acts

- **Uses.**
  - Ghost hijacks the Bed 2 pump, cuts the lights, drops the field kit for a second (erb:2063-2065), video-calls with the free-keys offer, hijacks the relay, and re-encrypts pharmacy if the deal is broken.
  - Ghost's post-decision texts press the player by route (erb:2170, 2206-2228, 2256).
  - Reeves rings control and burns the cover (STORY_FACTS beat 3). ENTROPY's handling note, "Remove their standing" (erb:4210), shows he chose that method.
- **Could use.**
  - `revoke_card` for the burn (rows 5, 11).
  - `lock_screen` (row 11).
  - The drop as an outage (row 11).
  - Reeves's drill-night door holds as ops-log rows (rows 5, C).
- **Chosen: none.**
  - `revoke_card` needs a live card system. Revoking Gary's card would shut the server room and the VM steps.
  - `lock_screen` has no unlocked screen to act on.
  - The drop is rejected above.
  - The ops-log rows are Owner call 1.

VM flags stay required on every route, and nothing above would bypass them. Nothing is adopted, so no eventMapping, probe slice or kit item enters this plan beyond Change 2's appended mappings and timer. If the owner takes call 1, that call brings its own probe slice.
