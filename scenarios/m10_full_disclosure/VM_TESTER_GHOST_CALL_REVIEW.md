# Review of 24e7ed87b7 (phone resume: finished call falls back to resumeKnot)

Branch fix/m10-ghost-second-call. Read-only review of the logic, by reading the code, scanning every compiled ink file in scenarios/*/ink with the real `savedCallPositionFinished`, and running node tests. Verdict: the fix is correct for the reported bug. No B, no M. Four minors.

Counts: B 0, M 0, m 4.

## Findings

m1. `phone-chat-minigame.js:706`: the new fallback does not check that the open is for the NPC the call was made for. The startKnot branch just above (line 591) requires `!safeParams.npcId || safeParams.npcId === npcId`; this one does not. Failure case: a ring for Ghost answered with `resume: true, resumeKnot: ghost_hold`, restored mid-menu (not finished, so `_startKnotUsed` stays false). The player taps Back to the contact list (the 2524 ring has no `disableClose`) and opens Victoria, whose saved story is parked on `start` ("(Put the phone away.)", finished-shaped). The fallback fires for Victoria, and `goToKnot('ghost_hold')` runs on her story. That knot does not exist there, so the thread opens blank. Not a softlock (Back still works), but wrong. Fix: add `(!this.params.npcId || this.params.npcId === npcId)` to the condition.

m2. `phone-chat-minigame.js:706` with `phone-ringer.js:704` and `:929`: the fallback also fires for ring calls that were not `resume: true` mappings. The ringer sets `resume` for a forced call re-ringing after a hit (`o.resumeCall`, row 26) and for a forced call restored after a reload. If the saved story is parked on a knot whose choices all exit (a lone "Got it." or "Understood." closer, or a menu where every option ends the call), the call now replays from `offer.knot`; before it restored the closer. Failure case: a forced ring call hit by a guard while on its closer replays the whole call. Not a softlock, and many call knots open with a done guard (`{ghost_call_done: -> ghost_after}`), which makes the replay land on the resting knot. I did not enumerate every forced ring call. Scan: 396 knots across scenarios/*/ink/*.json are finished-shaped, 107 of them with two or more choices; most are not ring-call knots. The helper's doc says "finished"; a lone closer before the done flag is set is the one shape it cannot tell from a finished call. Acceptable; note it in the helper comment.

m3. `phone-resume-finished-call.test.mjs:66-72`: the glue is tested only by regex on source text. Nothing runs the `openConversation` branch, so the `!explicitStartKnot`, `!this._startKnotUsed` and npc guards (m1) are unchecked. The helper tests also miss two cases that matter: a hub with an exit choice plus others (the knot-wide check is what keeps Vance and Elena's `cut_2.cut_2_go`, a lone "[On it.]" exit choice inside a knot with non-exit choices, restoring); and the `start`-parked story (the reason the fix also helps Victoria, Vance and Elena). Add `savedAt('cut_2.cut_2_go')` on m10_vance_phone.json expecting false, and `savedAt('start')` on m10_victoria_line.json expecting true.

m4. `phone-chat-minigame.js:614` and `:630`: `isPreloadedOpening` and `_drawOpenedHistory` run before the fallback sets `explicitStartKnot` (line 708). A resumed call that falls back is therefore drawn as a returning visit (old thread rows shown on a non-ringer call) and skips the preloaded-opening check. Cosmetic only: the knot still plays. Moving the fallback block above line 614 would fix it, but it needs `this.conversation.storyJson`, which loads later (line 659), so leave it and accept the draw.

## Logic check (question 1)

The test is: every saved choice's knot has every `c-N` container carrying `^exit_conversation`. Checked against the cases asked:
- Forced call hit mid-menu: restored. A menu with any non-exit choice in the knot answers false. A lone exit choice inside a larger knot (Vance/Elena `cut_2_go`) answers false because the check covers the whole knot, so it restores.
- Reload mid-menu: same. The m10 `ghost_hold_menu`, `selling_menu` and `kept`/`refused` menus have non-exit choices; the helper test covers two of them.
- Hub with one exit choice plus others: false (restore).
- Diverts and tunnels: knot name is the first path segment of the choice's original path, so stitches resolve to the knot. A tunnel or shared knot used by several calls is judged by its own choices (see m2). A choice at the story root, not in a named knot, answers false.
- Over-eager case: a knot whose every option exits is judged finished even when the call is mid-way (m2). Under-eager cases (unknown shape, no choices, ended story, tag format not matching) answer false and resume as before, which is the safe side.

## resume:true calls in every scenario (question 2)

Found with `git grep -n '"resume"'` on scenarios/*/scenario.json.erb, plus `resume:` in m09's `call_map` helper. Other `"resume"` hits in scenarios are `"needs": "resume"` values (unrelated). "Changed (right)" means: only if the saved story is parked on an exit-only knot; otherwise unchanged. For every call below, the fallback is the call's own targetKnot.

| Scenario | Line | Contact / knot | Result |
|---|---|---|---|
| m10 | 2520 | ghost_phone / ghost_call (Duty Handset) | changed (right): a saved story parked on `start` now opens the call, not the silent hang-up; mid-call restore unchanged. After the first call the condition is false, so no re-ring. |
| m10 | 2524 | ghost_phone / ghost_hold (flag3 ring) | changed (right): the reported bug. |
| m10 | 2525 | ghost_phone / ghost_hold (game_loaded ring) | changed (right): same. |
| m10 | 2542 | victoria_line / victoria_call (mercer_fighting) | changed (right) when parked on `start`; otherwise unchanged. Parked on `call_after`/`vic_close_und` never re-rings (`victoria_line_done` is written before the closer). |
| m10 | 2543 | victoria_line / victoria_call (game_loaded) | same as 2542. |
| m10 | 2544 | victoria_line / victoria_call (flag2_submitted) | same as 2542. |
| m10 | 2545 | victoria_line / victoria_call (conversation_closed:agent_0x99) | same as 2542. |
| m10 | 2563 | vance_phone / cut_call (room_entered:power_room) | unchanged mid-call (cut_0_menu, cut_1_menu, cut_2_menu, cut_2_go all restore); changed (right) if parked on `start`. |
| m10 | 2565 | vance_phone / cut_call (Shutter Isolator) | same as 2563. |
| m10 | 2584 | elena_phone / cut_call (room_entered:power_room) | same as 2563 (identical ink shape). |
| m10 | 2586 | elena_phone / cut_call (Shutter Isolator) | same as 2563. |
| m09 | 207 | agent_0x99 / start (dock call, game_loaded) | unchanged: the dock choices sit in `dock`, a knot with non-exit choices. A story parked on HaX's `start` "[Right.]" cannot meet this condition (recruiter call pending). |
| m09 | 560 | recruiter / call (room_exited re-ring 1) | unchanged: `call` is not finished-shaped; only `start` is (changed (right) if parked there). |
| m09 | 561 | recruiter / call (game_loaded re-ring 1) | same as 560. |
| test_finale_calls_credits | 113 | agent_0x99 / forced_call | unchanged: hax_call.ink has no finished-shaped knot. |
| test_phone_call_notes | 87 | agent_0x99 / note_call | changed (wrong, test scenario only): `note_call` has one choice, "[Go on.]", with an exit tag, so a story parked there is finished-shaped; a re-ring would replay the call from the top. In the normal path "[Go on.]" ends the story (no choices, restores as before), so the change shows only if closed while parked. No test scenario case relies on it (no test under test/ loads this scenario's resume path; test/js/m09-e0-engine-probe.test.mjs only names it). |

No mission (m01-m08, CA, labs) has a `resume:true` call. A "resumed call would now jump to its targetKnot when it used to restore" occurs only for: m10 ghost_call/victoria_call/cut_call when parked on `start`, m10 ghost_hold (the bug), m09 recruiter `call` when parked on `start`, and test_phone_call_notes `note_call` when parked on "[Go on.]". Plus the ring-call case in m2, not tied to a mapping's `resume` key.

## Does the new test fail on the old code, for the right reason? (question 3)

Read, not run on a copy. On the old code `savedCallPositionFinished` is not exported, so tests 1-5 throw "not a function" at the first call, and test 6's regexes find nothing. They fail because the feature is absent, not because the second call showed the wrong menu: the test does not reproduce the bug. It does use the real compiled ink and a real inkjs state for `ghost_after`, `ghost_close_got`, `ghost_close_und`, `ghost_hold`, `ghost_hold_menu` and `selling_menu`, which is good evidence for the helper. See m3.

## Static imports and harness copy lists (question 4)

No new static import. `phone-call-voice.js` gains an export only; `phone-chat-minigame.js` adds a name to an existing import. Harnesses that stub the import list by name (keyboard-enter-contacts, phone-call-button-refresh, phone-call-rows-not-conversation) lack `savedCallPositionFinished`, but it is only called when `params.resume === true && params.resumeKnot`, so those tests do not reach it. The copy lists need no change.

## Test runs (question 5)

TMPDIR=/tmp/claude-1000/s/024506476995/scratchpad.
- `node --test test/js/phone-resume-finished-call.test.mjs`: 6 of 6 pass.
- `node --test test/js/phone*.test.mjs`: 1118 of 1119 pass. The one failure, `phone-defer-combat.test.mjs`, passed 46 of 46 when run alone straight afterwards: a timing flake under the parallel run, unrelated to this change (the file was last touched by f0ce8191e6).
