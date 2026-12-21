# m02 PX lift plan: review R3 (delta)

Plan v3 at aaecbbc828, delta since 68f02d76fd. Anchors: MS2 worktree m02-r4b scenario.json.erb; engine public/break_escape/js/.

## Findings

### 1. B1 fix: the `bed4_news_settled` timer

Traced in `public/break_escape/js/ui/scenario-timer-dispatcher.js` against MS2's erb (m02-r4b).

- Fresh start: init skip (:91-97) needs every `setGlobal` key at its target. `bed4_news_settled` starts false and targets true, so the timer is not skipped. It registers a `global_variable_changed:bed4_window_closed` listener (:122-131). OK.
- Reload before the outcome: `bed4_window_closed` false, so `alreadySet` is false and the listener is registered again. `bed4_crisis_live` may be true (offline row erb:1401) or false; either way `bed4_news_settled` is false, so no skip. OK.
- Reload between outcome and firing: `bed4_crisis_live` is true (no closer clears it now) and `bed4_news_settled` false, so no skip. `alreadySet` true; resumes from `savedStarted` (:104-119) or restarts at `now` if the trigger fired after the last sync. Held nudges persist across reloads (npc-manager.js:299-303 `held` export). Worst case 15 s plus 2 s lead after the reload. OK.
- Reload after firing: saved `fired` (:71-75); if the fire happened after the last sync but globals did sync, both keys now hold and the init skip catches it; if neither synced, it fires again, which is idempotent. OK.
- Older in-flight save (closers already cleared `bed4_crisis_live`, no `bed4_news_settled` key): undefined is not true, so no skip; it fires once and writes values that are already harmless. OK.
- Trigger on both branches: erb:1639 (stabilised) and erb:1646 (deceased) both set `bed4_window_closed: true`; the plan's edit 5 keeps that key and only drops `bed4_crisis_live`. Both are gated on `slow_path_window_open === true`, which only the offline row (erb:1401) sets, together with `bed4_crisis_live: true`. So `bed4_window_closed` cannot come true without the hold having been taken, and the timer always has a hold to clear. The death branch's setter is reached through the `bed4_death_window` timer's `patient_bed4_deceased` write (erb:5355-5360), which emits through `_executeSetGlobal` (:488-490) as today. OK.
- Release: `_releaseGlobalHolds` (npc-manager.js:2403-2461) polls `_skipGlobalSet` every tick and does not wait for an event, so the timer's write clears the hold whatever the emit order. 2 s lead, then re-judged through `_handleEventMapping` with delay 0 and `skipIfGlobal` honoured. OK.
- Other readers of `bed4_crisis_live` (git grep across the r4b tree, excluding .md): only the two `holdWhileGlobal` rows (erb:1034, 1042), the setters (erb:1401, 1639, 1646), the default (erb:5716) and tests (ghost-strike:379-380, 921; r4-minors:96-102, 270-277; all already on the plan's update list). No engine, ink, ending, credits or chatter reader. Holding it 15 s longer delays only those two nudges. No new gating.
- Test: the real dispatcher is already imported by ten JS tests (`m02-ghost-strike`, `timer-restore-elapsed` and others), so the harness copy list already covers it and its imports. The four planned asserts and the all-defaults guard match the dispatcher's real branches. The erb's own timers header (erb ~5328, "No timer here may set only default values") states the same rule, so the guard should pass on today's timers.

No blocker or major.

- **minor m1** (PX_LIFT_PLAN.md:74): the paragraph opens "The held nudge is then released The held nudge is then released". Delete the duplicate.
- **minor m2** (PX_LIFT_PLAN.md:70): "neither key matches" is wrong before the decision, when `bed4_crisis_live` is false and so already at its target. The conclusion stands, because the skip needs every key and `bed4_news_settled` is false. Say "`bed4_news_settled` is still false, so not every key matches". Also (PX_LIFT_PLAN.md:97): the dispatcher is already in the harness copy lists, as ten tests import it, so "added to the harness copy lists" needs no action. It does no harm.

### 2. R2 minors

- R2 m1 (relay-console:170-173), fixed. Per event the clause-bearing rows become: pointer and named twin on `make_ransom_decision` (both keep `!globalVars.slow_path_window_open`, so the `[0].condition.includes` assert at :171 still holds for either); the original stabilised text (edit 7) and its named twin (edit 9); the same pair for the deceased text. The open twins drop the clause, so `by()` does not count them. 2+2+2 plus two nudges = 8. Both nudges are at or under 25 words (23 and 16). Correct.
- R2 m2 (blind-fixes:116-123), fixed. In r4b, `ransom_decision_made` mappings with `delay: 30000` are exactly erb:1036, 1044 and the retired erb:1653; excluding `condition: "false"` leaves 2. The r4-majors:84 test (marked "same selector") would otherwise match only the retired row once the new texts drop "Before the comms relay", so the selector change has to go there too. The plan's wording covers it. Correct.
- R2 m3 (STORY_FACTS:342), fixed. The row is at r4b STORY_FACTS.md:342 ("cleared at `bed4_window_closed`") and is now on the rewrite list with the two new globals. Correct.
- R2 m4 (A24 `as`), fixed. `docs/ACCESS_AND_NETWORKS.md:983` and validator note :987 say `as` is an NPC id, or a plain username on a `signin_*` row. The plan now scopes the probe to door/badge rows. Correct.
- R2 m5 (erb:1044 restating the read), fixed in the text. See check 3.

### 3. New erb:1044 text

"Name whoever works SC-4471's post, then the comms relay. That's the last thing you do here."

- No answer given: it names neither the person nor the post, only the badge the player already has from flag 4 (the condition needs `insider_badge_id_found`). It matches erb:1036's "whoever works SC-4471's post", so the two variants read as one voice. The text no longer restates the read.
- Fits what is left: at the decision the player has the badge and has read the post log but has not named anyone (`!insider_identified`), so naming and then the relay are the two steps left on this route. `skipIfGlobal: insider_identified` drops it if they name first. The "last thing you do here" claim is the one the pointer already made and R1/R2 accepted, so it is not reopened here.
- **minor m3** (PX_LIFT_PLAN.md:59 and :155, erb:1044): "Name whoever works SC-4471's post, then the comms relay" leaves "Name" governing "the comms relay" (read quickly: name the relay). erb:1036 avoids this by giving the relay its own sentence. Suggest: "Name whoever works SC-4471's post. Then the comms relay: that's the last thing you do here." (16 words, same facts.) Also :59 says the player "has just read the log": the condition only needs `inspected_asset_post` at the decision, which can be long before. The text is right either way; the rationale should say "has read".

### 4. Ghost check (briefing `the_job`)

- Inside the ink, `the_job` is compulsory. `start` (m02_opening_briefing.ink:41-46) offers three choices: two lead to `briefing_hub` (:54, :69) and one straight to `the_job`. The hub's only non-question exit is the sticky "What do you need me to do?" (:85-86 → `the_job`). `the_job` (:88-103) is the only way on to `first_step` → `arrival` → END (:111-151). :93 "go in the way Ghost did" plays unconditionally there, and :91 / :68 name Ghost earlier on some routes.
- The cutscene itself can be closed. `opening_briefing_cutscene` (erb:730-757) has no `disableClose`, so the chat shows its X, and `setGlobalOnStart: briefing_played` with `skipIfGlobal` means it never replays. A player who closes it at `start` never reaches :93.
- The text is still safe. The "Someone On The Inside" aim unlocks on `insider_evidence_partial` (erb:515-518), the same global that fires erb:1276, and its description opens "Ghost had help." So erb:1276 arrives with Ghost named on screen in any case. No impact on the change.
- **minor m4** (PX_LIFT_PLAN.md:37): two facts in the note are off. (a) "compulsory": true within the ink, not of the briefing, since the player can close it. Cite the aim description (erb:515) as the guarantee. (b) "every `insider_evidence_partial` setter (erb:4156, 4637, 4724)": there are more. erb:4800 (night rota), 5004, 5155 (handover board, excluded by erb:1276's own condition) and `m02_npc_security_guard.ink:716, 738` (Val), matching the "seven" in the erb:1260 comment. All come after the briefing, so the conclusion holds, but the list should be complete or say "for example".

## Severity table

| # | Severity | Item | Where |
|---|---|---|---|
| m1 | minor | duplicated phrase "The held nudge is then released" | PX_LIFT_PLAN.md:74 |
| m2 | minor | "neither key matches" wrong before the decision; harness-list note not needed | PX_LIFT_PLAN.md:70, :97 |
| m3 | minor | erb:1044 text: "Name ..., then the comms relay" can read as naming the relay; "just read" rationale | PX_LIFT_PLAN.md:59, :155; erb:1044 |
| m4 | minor | Ghost note: briefing closable (aim erb:515 is the real guarantee); setter list incomplete | PX_LIFT_PLAN.md:37; erb:730-757, 4800, 5004, 5155; security_guard.ink:716, 738 |

Counts: B0 / M0 / m4.

R2 B1 is fixed and traced through all four init/reload cases; the trigger is set on both Bed 4 branches; release is polled; `bed4_crisis_live` has no reader beyond the two nudge holds, so the 15 s extension gates nothing else (no chatter, ending or credits reader). R2 m1-m5 are all in correctly.

## Verdict

Clean (no blocker or major). The four minors can be folded in at build time.
