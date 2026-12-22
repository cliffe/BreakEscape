# m02 PX lift: build review R1

Reviewer: Opus, fresh, read-only on game files. Diff reviewed: 0dfea91b41..HEAD on build/mi3-m02-px-lift.
Tags: blocker (B), major (M), minor (m).

## Findings

Counts: B0, M0, m8. Verdict at the end.

### Check 1-3: mappings, mechanics, the Bed 4 timer 

- Condition then hold, verified: `npc-manager.js:2524-2551` runs `_mappingWouldFire` (condition) before the `holdWhileGlobal` check, and `_releaseGlobalHolds` (:2404-2460) re-runs `_handleEventMapping` with delay 0 against current globals. So the nudge is held only if it passed at the decision, and is re-judged at release. The plan's reasoning for `naming_nudge_due` holds.
- `sendTimedMessage` delay does not re-check the condition (`npc-manager.js:2965-2981`: only skipIfGlobal and holdWhileGlobal at delivery). Only mapping-level `delayMs` re-checks (:1209). The pointer pair (erb:1430, erb:2016) is therefore judged once, at the decision: correct split on `insider_badge_id_found`.
- Timer init (`scenario-timer-dispatcher.js:89-98`): `bed4_news_settled` starts false (erb:5770), so the new timer (erb:5528-5535) is not skipped at a fresh init; after it fires both keys hold and the saved `fired` set (:71-75) or the fallback skips it; mid-wait reload resumes from `savedStarted` (:100-125). Correct.
- `bed4_crisis_live` is set true only on the offline decision (erb:1401) and now cleared only by the timer, which starts only on `bed4_window_closed`, set only by the S8 setters on the slow path (erb:1636-1647). Other routes never hold the nudge. No path leaves `bed4_crisis_live` stuck true once Bed 4 resolves.
- Exclusivity of Bed 4 texts per event: erb:1476/2032/2046 (stabilised) and erb:1482/2039/2053 (deceased) split on `!naming_nudge_due`, then `naming_nudge_due === true` with `insider_identified === true` or `!insider_identified`. Exactly one fires. No `||` used. New mappings are at HaX indexes 160-165, last (validator fixture lines 5735, 5751, 5763-5765).
- Conversation overlap: the held nudge is released as a timed text without `deliverWhileTalking`, so it waits out a Raval or Reeves conversation; the death twins keep `deliverWhileTalking: true` as the originals do. Nothing new talks over a conversation.

### Check 1: every order and reload

- Pointer pair, judged once at the decision: badge unknown, the pointer (erb:1430); badge found and named, its twin (erb:2016); badge found and not named, the nudge (erb:1033/1041) only. Exactly one boardroom text per route. Flag 4 after the decision: the pointer was already scheduled, then the badge text (erb:1724/1731), no nudge. Correct.
- Offline: flag 4 during the Bed 4 window. The nudge failed its condition at the decision so it was never held; `naming_nudge_due` stays false (erb:2024-2028) and the original Bed 4 text keeps the relay clause. Named during the window: the held nudge is dropped at release and the named twin (erb:2030-2042) carries the clause. Post log read during the window: the unread nudge is dropped at release and the read twin passes. Correct.
- KO or combat on Reeves before the decision changes none of the new conditions; the nudge wording "Name whoever works..." matches the old "name them" step. No regression.
- Reload: `naming_nudge_due` is a saved global; held mappings are saved (`npc-manager.js:299`, restored :2347-2370); the timer reload cases are above. No reload step loses or doubles a text.
- **m1 (accepted cell, confirm in live proof).** Named between the decision and the 30 s nudge (paid, keys, combined), or in the about 13 s between the Bed 4 outcome and the nudge (offline): no boardroom text at all. Before this build the 70 s pointer covered the first case. The player still has a next step: `decide_hospital_exposure` ("Decide what goes out on the comms relay") unlocks at the decision (erb:1438-1443), and HaX's reply names "the boardroom comms post... He's still there" (`m02_phone_agent0x99.ink:635-637`). Live proofs 3 and 4 must show the HUD task on screen.

### Check 2: mechanics

- No new timer is skipped at init (test guard at `m02-px-lift.test.mjs:283-289` covers every m02 timer). No `||` in any new condition. New mappings are last on HaX (indexes 160-165); `tools/check_mapping_index_drift.rb 0dfea91b41` reports 0 failures. `value` is used only in event-time conditions. No issue.

### Check 3: bed4_news_settled and the single boardroom text

- Right on all six recovery routes (see check 1). The nudge release is a normal timed text (not `deliverWhileTalking`), so it never lands inside a conversation. No issue.

### Check 4: debrief claims and findings

- Fixtures r100-r110 assert real owning lines with `said` and real variant phrasings with `notSaid` (e.g. r100 asserts "Ghost is still in that network" and notSaid "Ghost is gone"; r106 asserts "Reeves told you himself, then walked" and notSaid "standing at that relay"). All pass: `tools/run-ink-routes.sh --only m02`, 719 routes, 0 failed.
- Finding 1, fixed: right. `m02_closing_debrief.ink:337-340` gates "Ghost is gone" on `not ghost_keys_used`; the paid branch is first, so a paid route never reaches it. The free-keys branch then has one HaX line before the choice; it reads fine. `final_reflection`:966 "Ghost is in that network with a grievance" adds the grievance, so it is not a repeat.
- Finding 2, withdrawn: right. 91cef15457 added the line on purpose so a confronted player who raises the call hears something; without it `q_the_phone_call` has no HaX line before the choice (ink:556-570).
- Finding 3, deferred: right. `insider_status` (ink:362-380) reaches `insider_unnoticed`/`insider_missed_wrong` only with no KO, arrest, escape, ambush or naming, and the press terminal either completes the mission for those cases or sets `awaiting_ambush`, with a backstop that sets `insider_asset_escaped` (`m02_object_press_terminal.ink:458-476`). Suggest a comment on both knots saying so.
- **m5.** The claims table row (c) says a confronted or ambushed player "is never told it as news", but the kept `q_the_phone_call`:565 line plays exactly for a confronted player. Record the exception in the row. Row (b) cites `entropy_funding_discussion`:329; the owning line is :337 (now :339).

### Check 5: slice 2b wording

- V3 SSH text (erb:1214): true to the game as the build notes describe it, gives a next step ("another weak service on that server") and does not name the exploit. **m3:** 27 words, over the 25-word rule STORY_FACTS states for HaX texts (other HaX texts already break it, so minor), and "Field guides if you want them" does not say where; "Ask me for the field guides" would.
- V3 phone line (`m02_phone_agent0x99.ink:661`): natural. **m4:** it is spoken while handing over the privilege escalation guide, whose description is about sudo rights, so the line and the item contradict each other. Noted in the build; worth a one-line description change on the item.
- **m2.** V4 (`m02_phone_agent0x99.ink:832`) plays whether or not the player found the manifesto (`lore_ghosts_manifesto_found`), so it can point at a document the player has never seen; "paper manifesto" also reads oddly when said aloud. Gate the sentence on `lore_ghosts_manifesto_found`, or say "Ghost's manifesto" and keep it gated. The manifesto's figures (erb:4240, harm avoided across hospitals) are close enough to "casualty figures".
- V5 (erb:656): true (the invoice sits in Ghost's folder on the backup server, STORY_FACTS ZDVM line) and consistent with the Change 1 text. No issue.
- Change 1 texts: natural and true. **m6:** STORY_FACTS says "The office text comes first in play order", but `insider_evidence_partial` can come first (boardroom proposal erb:4679, lockbox erb:4198). The texts read fine in either order; fix the sentence. The same edited paragraph still says the pointer carries `skipIfGlobal: relay_closed`; it is `relay_pointer_moot` (erb:1432, erb:2020).
- **m8.** PX_LIFT_BUILD.md says the three HaX lines need new TTS clips. `tts_cache/m02_ransomed_trust` has no agent_0x99 entries (matches the plan's R1 check 3), so no clip is stale. Correct the note, or state that the phone ink is voiced live if it is.

### Check 6: tests

- All `test/js/m02*.test.mjs` pass (px-lift 43/43). No existing test weakened: restore-weight moves from `>= 1` to `=== 2` and checks both pointers; blind-fixes and r4-majors add a count and drop `new Function` for the real `safeEvaluateCondition`; r4-minors and ghost-strike offsets and goldens follow the six appends and the setter change; relay-console keeps its 25-word check and counts per event.
- **m7.** `m02-px-lift.test.mjs` runs the real `safeEvaluateCondition` and the real `ScenarioTimerDispatcher`, but models the hold, release and timed-text queue itself (:64-98). "News before the nudge" and the talk holds are not run through NPCManager. Live proof 2 has to carry the order on screen.

## Verdict

No blockers or majors. The Change 2 logic is right on every route and reload I traced, and the tests, ink routes and drift check pass. Fix the minors in one small slice (m2, m3, m5, m6, m8 are text or doc edits; m4 is an item description), then run live proofs 2-4 with the HUD task in view for m1.
