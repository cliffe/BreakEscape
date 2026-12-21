# m02 PX lift plan: review R2 (Sonnet delta, worker sonnet-cvp-mi3-m02-r2-747)

Written by the worker in plan mode; copied here by MI3. Blocker B1 checked by MI3 at public/break_escape/js/ui/scenario-timer-dispatcher.js:91-97 (confirmed).

# Plan: write and commit the R2 findings file (read-only review is done)

## Context
R2 delta review of `scenarios/m02_ransomed_trust/PX_LIFT_PLAN.md` v2 (df706e6b3c). Plan mode blocked writing the findings file during the review, so the checks below were read-only. After approval: write `scenarios/m02_ransomed_trust/PX_LIFT_PLAN_REVIEW_R2.md` in the mi3 worktree with this content, then `git -C <worktree> add <f> && git -C <worktree> commit -m "MI3: m02 lift plan review R2" -- <f>` (retry on index.lock; no stash/reset). Report in 10 lines or fewer.

## Findings (to go into the file)

**B1 blocker. The `bed4_news_settled` timer never runs. Plan Change 2 edit 6; `public/break_escape/js/ui/scenario-timer-dispatcher.js:93-96`.**
At init the dispatcher marks a timer fired and skips it when every `setGlobal` key already equals its target. The timer's only key is `bed4_crisis_live: false`, and the default is `false` (erb:5716), so at game start it logs "skipped at init (setGlobal keys already set)" and is never started. After edits 5 (closers stop clearing the hold) nothing clears `bed4_crisis_live`. The two nudges then stay held for good on the offline route. That is worse than today: the nudge is lost, not mistimed. Fix: give the timer a second key that starts at the other value, e.g. `{ "bed4_crisis_live": false, "bed4_news_settled": true }` with `"bed4_news_settled": false` added to `globalVariables`. The new test must run the real dispatcher init (or assert not every key matches the defaults), so it would catch this.

**Confirmed OK (M1 mechanism).**
- Held mappings release on the global clearing (`npc-manager.js:2395-2461`): 2 s lead, re-judged through `_handleEventMapping`, delay 0, `skipIfGlobal` honoured. So the nudge lands about 17 s after the outcome, after the +4 s and +6 s texts: 13 s after the stabilised text, 11 s after the death text.
- Hold is taken at the decision on the offline route (the erb:1401 row sets `bed4_crisis_live` with `ransom_decision_made`; r4-minors.test:270-277 asserts the order).
- startOnGlobal timers survive a reload (dispatcher saves `started`; init resume ~lines 100-130), provided B1 is fixed.
- Twin conditions: Bed 4 variants split on `!naming_nudge_due`, then `due && identified`, then `due && !identified`, so exactly one fires; none uses `||`, every term is one the evaluator supports (`npc-manager.js:27-125`). The pointer pair and the nudges are exclusive on `insider_badge_id_found`. On both branches the order is outcome text, then nudge, and the relay is mentioned once (named twin carries the clause and the nudge drops on `skipIfGlobal`; open twin drops it and the nudge carries it).
- New mappings and the timer are appended last (`check_mapping_index_drift.rb` header confirms appends are fine).

**M-level check of other claims.**
- m1 (Ghost's 12 s and 36 s texts): the quoted texts exist at erb:2170, 2206, 2214, 2221, 2256. Confirmed.
- m3 (anchors): 1036, 1044, 1066, 1164, 1276, 1432, 1478, 1484 match r4b. Confirmed.
- m5/m6 (tests): relay-console:166-174 has `by(...).length === 1` asserts for the pointer and both Bed 4 events at lines 170-173. These become 2 each (pointer and twin; stabilised and named twin; deceased and named twin). The plan names only the "eight" total. **minor**. blind-fixes:116-123 selector "by event and delay 30000" would still pick up the retired S9 row (erb:1649-1653, delay 30000, condition false). The plan must say it expects the retired row to be counted or excluded. **minor**.
- m4: STORY_FACTS:111 holds the old hold clause ("cleared with bed4_window_closed", also :342 table row). The plan lists :108/:111 but not :342. **minor**.

**M2 owner call (A24): facts now right, with one gap.**
- Right: the post log is the gate (asset:108 deflection, :112 naming; HaX `badge_reason_choices` :621 is the only route into `badge_named_reeves`); `ops_log_test.rb:50-52` allowlist already admits eh_lodge; seed-row `as` is an NPC id.
- Gap **minor**: `docs/ACCESS_AND_NETWORKS.md` A24 key fields says `as` is "an NPC id, or for a `signin_*` event a plain username (32 chars)". The plan says a non-person `as` needs a probe and might not exist. A `signin_*` row already takes a free-text holder, so the probe scope is narrower: only door/badge rows need an NPC id. Say so in Option A.

**Texts (six HaX changes).** None voiced: tts_cache/m02_ransomed_trust (2627 sidecars) has no hit for any new string and none for `agent_0x99`.
- erb:1164 "My guess: someone didn't want you on that backup server. Find out what's on it." Natural; the motive is marked a guess and fits the booking being pulled. OK.
- erb:1276 "That's filed with the rest. Ghost's files on the backup server should name the badge." OK, one new fact.
- erb:1036 nudge: OK. Tells the player the post log is in the boardroom (as before), no answer given.
- erb:1044 nudge: "You've read SC-4471's post log." restates the player's own action. **minor**: open with "Name whoever works that post..." instead.
- Open twins ("Ward says he's breathing... That was you." / "The ward's told me about Bed 4. I'm sorry."): natural, relay not repeated. On the death branch the next task text lands 11 s after "I'm sorry." Acceptable; note only.

## Severity table
| # | Severity | Item | Where |
|---|---|---|---|
| B1 | blocker | `bed4_news_settled` skipped at init, nudges never release | scenario-timer-dispatcher.js:93-96; erb:5716 |
| m1 | minor | relay-console by-pattern asserts need 2 each | relay-console.test:170-173 |
| m2 | minor | blind-fixes selector still counts retired S9 | blind-fixes.test:116-123; erb:1649-1653 |
| m3 | minor | STORY_FACTS:342 not in the rewrite list | STORY_FACTS:342 |
| m4 | minor | A24 note omits `signin_*` plain-username `as` | ACCESS_AND_NETWORKS A24 key fields |
| m5 | minor | nudge 1044 restates the player's action | erb:1044 |

Counts: B1 / M0 / m5. R1: M1 mechanism fixed in design but broken by B1; M2, m1-m7 fixed as claimed.

## Verdict
Revise. Fix B1 (second timer key plus a test that runs the real init) before building Change 2. The minors can go in the same revision.

## Planner response

All six findings are fixed in plan v3. BE0's owner-call decision line is kept as written.

- **B1, fixed** in Change 2 edit 6 and the new test. The timer now sets `{ "bed4_crisis_live": false, "bed4_news_settled": true }`, and `bed4_news_settled` is added to `globalVariables` as false. Its start value differs from its target, so the init skip at `scenario-timer-dispatcher.js:91-97` no longer applies at a fresh start. Reload cases, checked against the dispatcher:
  - before the outcome, the timer waits on `startOnGlobal`;
  - after the outcome but before it fires, the timer resumes from `savedStarted` (or restarts its 15 s on an older save);
  - after it fires, the saved `fired` set skips it, and so does the init fallback, because both keys now hold.
  `m02-px-lift.test.mjs` now runs the real `ScenarioTimerDispatcher` init on the rendered timers for all three cases. It also guards against any m02 timer whose `setGlobal` keys all start at their targets.
- **m1, fixed**: relay-console:170-173 becomes 2 per event (the pointer and its twin, each Bed 4 text and its named twin). The total is 8, and a new assert covers the nudges' clause.
- **m2, fixed**: the blind-fixes selector excludes rows with `condition: "false"` and expects 2. A separate assert keeps the retired S9 row (erb:1649-1653) in place.
- **m3, fixed**: STORY_FACTS:342 is added to the rewrite list, with rows for `naming_nudge_due` and `bed4_news_settled`.
- **m4, fixed**: the A24 facts and Option A say that `signin_*` rows already take a plain username. The probe is narrowed to door and badge rows.
- **m5, fixed**: the erb:1044 nudge is now "Name whoever works SC-4471's post, then the comms relay. That's the last thing you do here." (16 words, unvoiced).
- **Ghost check, confirmed**: the erb:1276 text names Ghost, and the briefing's compulsory `the_job` knot says "go in the way Ghost did" (`m02_opening_briefing.ink:93`). Every `insider_evidence_partial` setter (erb:4156, 4637, 4724) comes after that, so the player knows the name by then. The plan records this under Change 1.

Spoken lines changed: none voiced. Of the six unvoiced HaX texts, only erb:1044 changed wording since v2.
