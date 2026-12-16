# Live proof: Ghost's second call (m10, refused deal)

For a Haiku driver. One browser, one game you create, closed when done. Never touch another game row (game 130 included). Do not print passwords, PINs, codes or flag values.

Bug fixed on branch `fix/m10-ghost-second-call`: Ghost's second call rang, but answering it (or the callback, or a banner answer after a reload) opened `ghost_after`'s "(Put the handset down.)" instead of `ghost_hold`, because `resume: true` restored the first call's saved story position. The Gallery Stair door stayed locked (needs `ghost_second_done` after a refused deal).

## Seed

Run from the worktree (the engine JS is served from there). The m02 choice is an imported global, so it must go in through `--imports`; a `--set m02_ghost_deal_refused=true` is overwritten with the import default (false) when the game loads (`apply_imported_globals_to_state`, app/models/break_escape/carry_over.rb:231). The first live proof used `--set` and silently got a game where the deal was never refused.

```
mkdir -p tmp/handover/missions/m10_ghostcall/proof
echo '{"m02_ghost_deal_refused": true, "m02_completed": true}' > tmp/handover/missions/m10_ghostcall/proof/imports.json
tools/playtest/new-game.sh m10_full_disclosure \
  --imports=tmp/handover/missions/m10_ghostcall/proof/imports.json \
  --start-room security_office --unlock security_office --unlock server_hall --unlock power_room \
  --complete-task submit_flag_2 --complete-task submit_flag_3 \
  --set flag2_submitted=true --set flag3_submitted=true \
  --set gallery_shutter_cut=true
```

Both `--complete-task` lines are required for the Gallery Stair check (step 12). The stair door has `npcUnlockRequires: submit_flag_2 and submit_flag_3`, and the server refuses HaX's unlock unless those tasks are completed in the stored state; the globals `flag2_submitted` and `flag3_submitted` alone do not complete them (live proof 3 seeded globals only, so the door stayed locked after a correct call). `--unlock power_room` is needed to walk from security_office to server_hall.

The output's `IMPORTS=` line must show `m02_ghost_deal_refused=true`. If it shows false, stop: the seed is wrong, not the fix.

Leave `ghost_call_done` and `ghost_second_done` unset (false). The first call must be played for real: that is what parks Ghost's saved story on `ghost_after`, the state the tester was in. Setting `ghost_call_done` by seed would skip it and prove nothing. Add `BE_SPRITE=<key>` as the other recipes do. If a room or task blocks the walk, add `--unlock <room>`; `--complete-task bogus` aborts and lists the task ids if one is needed.

Start the keyless server on the port your brief gives you (never 3000, 3001, 3085, 3086, 3098). Open the game.

## Steps

State A, the first call (sets up the tester's state)

1. In security_office, interact with the Duty Handset. The first call opens by itself and cannot be closed. It must open with "I hoped it would be you leading the raid. I said so at the time, and here you are." then "You turned me down. Why?" (the refused route). If it opens with "Two hours' head start on everything in that bunker", the refusal did not seed: stop and fix the seed. Pick "I don't buy from people who hold hospitals." (not "I didn't trust you to keep it.", which would set `lock_guard_known` early and blur step 11). Ghost gives a four-digit lock code note; pick "Got it." The call closes itself. Agent HaX may then say "Stair's open. Workshop floor's below you." That is the workshop stair, not the Gallery Stair: expected. Before reloading, check in the console/state: `ghost_call_done` true, `ghost_second_done` false, `m02_ghost_deal_refused` true, `flag3_submitted` true, `hax_jammed` and `mercer_fighting` not true (either blocks the ring).
   Nothing rings now: the ring fires on a change of `flag3_submitted` (already true from the seed) or on game load.

State B, the second ring times out, then the callback

2. Reload the page. About 6 s after the game loads, Ghost's incoming-call banner appears (the `game_loaded` twin ring).
3. Do not answer. Wait for the ring to time out (about 20 s) and the banner to go. A missed-call row appears in Ghost's thread.
4. Open the phone, open Ghost's thread, press the call button (the callback).
   PASS: the call opens on the second-call speech ("You turned me down at St. Catherine's, so this isn't a deal. I want nothing from you." ... "I control the lock on the Gallery Stair.") with a two-option menu: "Open it. I'll take your help." and "No. HaX can open it without you." The choices appear only once Ghost has finished speaking, which takes 25 to 40 s; this is not a hang.
   (Wording from the plain-talk rewrite, train T980. Builds before it show the older speech "You turned me down once. I'm holding the stair lock from the duty desk." and the menu "Open it." / "Keep your lock. HaX will open it.")
   FAIL: the only choice is "(Put the handset down.)". Stop and report. (The callback names its knot itself, so the console fallback line does not show here.)
5. Do not pick yet. Reload the page (State C) with the menu showing, or pick now and skip to step 10.

State C, reload then answer from the banner

6. Reload the page. Ghost's ring banner comes back about 6 s after load (a callback may also still be offered).
7. Answer from the banner.
   PASS: the same menu as step 4 (`ghost_hold`). Browser console shows `the saved story is a finished call's end; opening at ghost_hold`.
   FAIL: "(Put the handset down.)" only.

State D, answer live without the ring timing out

8. Reload, wait for the banner, answer inside 20 s. PASS: the same menu.
9. Check the call cannot be closed mid-menu (no Decline, no close).

Finish

10. Pick "Open it. I'll take your help." (or in a second game "No. HaX can open it without you.").
11. PASS: after the pick Ghost speaks one line and a single "Got it." / "Understood." choice appears; pick it and the call ends. Globals: `ghost_second_done` true, `ghost_second` is "opened" (or "declined"); with "Open it. I'll take your help." `lock_guard_known` is true and the line names who carries the code card. No ring again after another reload.
12. Walk to server_hall and use the Gallery Stair door (server_hall to gallery). PASS: it opens (the unlock fires about 1.5 s after the flag). Before the call, the bark "Ghost's on your phone. Answer it." must appear on this door; after it, no bark. On the walk, HaX's earlier call and the server_hall guard ("Hall's closed. Turn around.") may interrupt. Answer HaX and pick "Back off." for the guard; neither is part of this check.

Case a (second game, same seed): reload at the first choice of the first call.

13. Interact with the Duty Handset, and with the first menu ("I don't buy from people..." / "I didn't trust you...") showing, reload the page. PASS: the first call rings or reopens at that unanswered choice, not at the top and not on "(Put the handset down.)". Pick "I don't buy from people who hold hospitals.", then "Got it.". Then continue from step 2 (reload, banner, answer): the second call must still open on the `ghost_hold` menu.

Case b (the reload at the menu, steps 5 to 7) must show the console line `the saved story is a finished call's end; opening at ghost_hold` when you answer from the banner. Its cause: a reload mid-call resets the thread to its home knot without continuing it (`_resumeMidCallStory` then `PhoneChatConversation.resetToHome`), and the fallback did not recognise that unplayed home position as a finished call (fixed in `savedCallPositionFinished`). Also check what a callback does after such a reload: the callback names its knot, so it should open on the menu too; if it shows only "(Put the handset down.)", report the console lines.

Also check, once, the earlier state in the real report: after step 1 (first call ended) open Ghost's thread from the phone. It shows the quiet "(Put the handset down.)" and closes. That is unchanged and correct.

## Cases that must not regress

- First call interrupted mid-way (a hit, or reload during the call) still resumes at the unanswered choice, not the top. Cheapest check: in step 1, reload after the first choice; the call rings again at that choice.
- The second call interrupted mid-menu (reload while the menu shows) comes back on the menu, not on `ghost_after`.

## Reports

Say per step PASS or FAIL, with the console line for steps 7 and 11 and a screenshot of the menu. Report anything else odd (voice missing, banner not shown, door bark wrong). Close the browser and the server by the PIDs you started.

## Live proof

Run 16 Dec 2026 on branch `fix/m10-ghost-second-call` at `e3596f7ec0` (worktree `m10-ghostcall`), keyless server on :3888 (puma PID 876676, stopped). Headless driver, one game per driver. Seed as written above, no BE_SPRITE (neutral default sprite `female_office_worker_v2`).

Games: **24641** (main run, steps 1 to 12) and **24650** (interrupted-menu case). Both are m10_full_disclosure rows created by this run and listed in `tmp/handover/missions/m10_ghostcall/proof/games.txt`. No other game was driven.

Result: the second call was never reached. The ring did not fire in either game, so there was no missed call, no callback and no `ghost_hold` menu to test. The fix itself is not proven on this seed. Blocked at step 2.

### Steps

| Step | Result | What the phone showed |
|---|---|---|
| 1. First call, played for real (game 24641) | PASS | Opened from the Duty Handset. First line: "Two hours' head start on everything in that bunker. Five buyers. One of them wants the hospitals." First choice menu: "1. You want your last job to be a hospital's worst day?" / "2. Sell it, then. I want to see who's buying." Picked 1. Ghost then offered "1. Understood." Picked it. Agent HaX then opened a call: "Stair's open. Workshop floor's below you." with "1. On my way." Picked it. Afterwards `ghost_call_done` true, `ghost_second_done` false. |
| 1b. Ghost thread after the first call | PASS | Transcript, then only "1. (Put the handset down.)". No call button, no missed-call row. |
| 2. Reload, banner about 6 s after load | FAIL | Reload 1: "RESUME SESSION?" prompt, then the title screen "Continue?", then the Mission Brief popup. No banner on screen. Reload 2: same, no banner. Reload 3 (brief left up while the ring window passed, then closed): no banner. Ghost's thread still ends at "You: Understood." with no missed-call row. |
| 3. Do not answer, ring times out, missed-call row | NOT RUN | Blocked by step 2. |
| 4. Callback opens on `ghost_hold` menu | NOT RUN | Blocked by step 2. Ghost's thread has no call button to press. |
| 5. Do not pick, reload with menu up | NOT RUN | Blocked. |
| 6 to 9. Reload, answer from banner or live, `ghost_hold` menu, no close | NOT RUN | Blocked. Console line for step 7 not captured. |
| 10 to 11. Pick "Open it.", `ghost_second_done` true | NOT RUN | Blocked. |
| 12. Gallery Stair door opens; bark before and none after | NOT RUN | Blocked. |

### No-regression cases

| Case | Game | Result | What the phone showed |
|---|---|---|---|
| First call interrupted at its first choice, then reloaded, then resumed | 24650 | PASS | Mid-menu reload at "1. You want your last job..." / "2. Sell it...". No banner after reload. Ghost's thread then showed the same two unanswered options. Agent HaX's thread had three unread messages, the first being "Duty line. The handset on the desk is ringing." with HaX replies "1. What's still live?", "2. Where are we?", "3. That's all." Picking Ghost option 1 continued the call to "1. Understood." Afterwards `ghost_call_done` true, `ghost_second_done` false. |
| Second call interrupted mid-menu | - | NOT RUN | The second call never rang. |

### Observations

- **Ring did not fire on reload (step 2).** Three reloads in game 24641 and one in game 24650 gave no banner. Game 24650 showed a HaX thread line that the phone was ringing instead. The engine's load hook is `phone-ringer-dom.js` (game_loaded handler, line 784), which calls `nudge` in `phone-ringer.js` (line 1229). I did not trace further why no offer was queued in these seeded states. The seed is the likely cause, since the recipe's ring depends on a state I did not confirm.
- **HaX said "Stair's open. Workshop floor's below you." straight after the first call** (game 24641). `stair_open` was true at that point. The brief expects the Gallery Stair door to stay locked until `ghost_second_done`, so this may be a different stair. Worth a look, not verified.
- **The seed printed a NOTE**: the `voltage_power_captured` mapping on `gallery_shutter_cut` is not evaluated by `--set`, so its effects are not replayed. Not relevant to the ring, but the seed will not match a real run on that point.
- **Reload path**: a normal reload shows "RESUME SESSION?", then the title's "Continue?" (Enter), then the Mission Brief (the Continue button). Each needs one input. The Mission Brief is intentional per the memory note.

### Screenshots

In `tmp/handover/missions/m10_ghostcall/proof/`:
- `01-first-call-open.png` (game 24641, first call open)
- `02-after-reload-banner-check.png`, `03-reload2-banner-check.png`, `04-reload3-after-enter.png`, `05-reload3-after-brief.png` (game 24641, no banner)
- `06-first-call-menu-before-reload.png`, `07-after-reload-mid-first-call.png` (game 24650, first-call menu, before and after reload)

### Processes

Drivers closed by the `quit` command: game 24641 driver (node PID 897260, wrapper 897265, tail 897259), game 24650 driver (node PID 1127874, tail 1127873). Server stopped by PID 876676, port 3888 confirmed free. A peer session's driver on :3880 (game 24652) was left running; it is not this run's.

### Diagnosis

Cause: the recipe's seed, not the fix. The engine imports `m02_ghost_deal_refused` from the m02 save and re-applies the import default (false) over any `--set` when the game loads (app/models/break_escape/carry_over.rb:224-233; the client also treats imported names as read-only, public/break_escape/js/core/game.js:1996). So game 24641 had `m02_ghost_deal_refused` false. Evidence in the proof itself: the first call opened on the `selling` knot ("Two hours' head start on everything in that bunker", the "You want your last job to be a hospital's worst day?" choice is `selling_menu`), where the `refused` knot would have opened "I hoped it would be you leading the raid". The second-call mappings both need `m02_ghost_deal_refused === true` (scenario.json.erb:2524 flag3 ring, :2525 game_loaded twin), so with the global false neither fires and no ring, banner or missed-call row can appear. No engine bug: phone-ringer-dom.js (game_loaded, ~784) and phone-ringer.js (nudge, ~1229) never got an offer to deliver.

The route taken (non-refused, hospital line) has no second call by design. Gallery Stair on that route: the `gallery` unlock (scenario.json.erb:1939) is `gallery_base && !m02_ghost_deal_refused`, so it opens once flags 2 and 3 and the shutter cut are in, without any second call. HaX's "Stair's open" after the first call is the workshop_floor stair (`ghost_call_done` unlocks `workshop_floor`, scenario.json.erb:1837-1840; HaX line in m10_phone_agent0x99.ink, `- ghost_call_done: Stair's open.`). It is correct on every route and says nothing about the Gallery Stair. On a refused route the Gallery Stair stays shut until `ghost_second_done`.

Also changed after this proof (commit 99d1483d02, review minors): the finished-call fallback now needs the same NPC, and the ring path passes `resumeKnot` only for a mapping-level `resume`, so a forced call re-ringing after a hit restores its saved story as before.

## Live proof 2

Run 16 Dec 2026 on `fix/m10-ghost-second-call` at `c0f5b7bca7`, keyless server on :3888 (puma PID 1593853, stopped), one game (24661). Seed as written above, with `--imports` and the imports file in `tmp/handover/missions/m10_ghostcall/proof2/`. The IMPORTS line shows `m02_ghost_deal_refused=true`. The first call opened on the refused route ("I hoped it would be you leading the raid..."), confirmed in Ghost's thread.

Result: the second-call menu is live-proven. The callback ring, answered from the banner after a reload, opened on the `ghost_hold` menu, and "Open it." set `ghost_second_done` true with `ghost_second` "opened". Step 12 (Gallery Stair) was not reached: from security_office the only route to server_hall runs through the power room, whose door is locked (rfid) and which this seed does not unlock. The no-regression cases were not run in a second game.

| Step | Result | What the screen showed | Game |
|---|---|---|---|
| Seed, IMPORTS line | PASS | `m02_ghost_deal_refused=true` in the IMPORTS line | 24661 |
| 1. First call (refused route) | PASS | Opener "I hoped it would be you leading the raid...", then "You turned me down. Why?"; picked the hospitals answer; "Got it." closed it. `ghost_call_done` true, `ghost_second_done` false, `m02_ghost_deal_refused` true, `flag3_submitted` true, `hax_jammed` and `mercer_fighting` false. |  24661 |
| 1b. Ghost thread after first call | PASS (seen at step 4) | Transcript, then only "1. (Put the handset down.)" |  24661 |
| 2. Reload, banner | PASS | Reload, "RESUME SESSION?" (Resume), title "Continue?" (Enter), Mission Brief. The Ghost "Incoming call" banner with Answer and Decline showed once the brief was closed (`04-reload1-after-brief-closed.png`). |  24661 |
| 3. Ring times out, missed-call row | PASS | After about 25 s without answering, Ghost's thread has a "Missed call" row with a "Call back" button (`07-step4-ghost-thread.png`). The banner was not checked on screen at this point. | 24661 |
| 4. Callback opens on `ghost_hold` menu | NOT CONFIRMED | "Call back" connected the call (`08-step4-after-callback.png`). A menu read with `converse` and `maxTurns: 2` hit the turn cap and the harness closed the call. That was a driver error. The menu was not seen on this press. The thread later showed the `ghost_hold` speech. | 24661 |
| 5. Reload with menu up | NOT RUN | Blocked by the step 4 probe. | 24661 |
| 6. Reload, banner returns | PASS | Banner after reload (`10-reload2-banner.png`). | 24661 |
| 7. Answer from banner, `ghost_hold` menu | PASS (menu); console line NOT CAPTURED | Speech "You turned me down once. I'm holding the stair lock from the duty desk." Menu "1. Open it." / "2. Keep your lock. HaX will open it." (`12-step7-ghost-hold-menu.png`). The harness gives no console access, so the "opening at ghost_hold" line was not captured. | 24661 |
| 8. Reload, answer inside 20 s | NOT RUN as a timed step | Answered from the banner after a reload, but not timed against the 20 s window. | 24661 |
| 9. No close mid-menu | NOT RUN | The call screen shows a red end-call button. It was not pressed. | 24661 |
| 10. Pick "Open it." | PASS | Chose "Open it.", then "Got it." | 24661 |
| 11. Globals, no ring after reload | PASS | `ghost_second_done` true, `ghost_second` "opened", `lock_guard_known` true. A further reload showed no incoming-call banner after 12 s. | 24661 |
| 12. Gallery Stair opens, bark before and none after | NOT RUN (blocked by seed) | security_office has no door to server_hall. The route is workshop_floor, then the power room (locked, rfid), then server_hall. The seed does not unlock power_room. Adding `--unlock power_room` to the seed should allow the walk. | 24661 |
| No-regression (a): first call interrupted, resumes at its unanswered choice | NOT RUN | Needs a second game. Not started. | none |
| No-regression (b): second call interrupted mid-menu | NOT RUN | Needs a second game. Not started. | none |

Observations:
- The Mission Brief popup came back after every reload. The "Mission Brief on reload" note says this is intended. It was closed with the bridge's `mg close`, which worked.
- Screenshots are in `tmp/handover/missions/m10_ghostcall/proof2/`. Those showing the call include the on-screen code note, so do not publish them as they are.
- Only game 24661 was created and driven. Its id is in `tmp/handover/missions/m10_ghostcall/proof2/games.txt`.

Next run: re-seed with `--unlock power_room` added and the same `--imports` file. Drive steps 4 and 5 with DOM reads of the menu, not `converse` with a low `maxTurns`. Then run step 12 and the two no-regression cases.

## Live proof 3

Run 16 Dec 2026 on `fix/m10-ghost-second-call` at `87a0432e1a`, keyless server on :3888 (puma PID 2198702, stopped). Seed as in Live proof 2 plus `--unlock power_room`, with `--imports` (`tmp/handover/missions/m10_ghostcall/proof3/imports.json`). The IMPORTS line shows `m02_ghost_deal_refused=true` in both games, and the first call opened on the refused route. Menus were read from the DOM (`button.choice-button` / `.choice-button`), not `converse`.

Result: the second-call menu opens on the callback (game 24665), but a reload while the menu is up leaves Ghost's saved story at `ghost_after`, so the menu does not come back (case b FAIL). The Gallery Stair door stays locked after a successful "Open it." (stair FAIL). Case a was not run.

| Check | Result | What the screen showed | Game |
|---|---|---|---|
| Seed, IMPORTS line | PASS | `m02_ghost_deal_refused=true`, refused opener on the first call | 24662, 24665 |
| A. Step 1, first call | PASS | "I hoped it would be you leading the raid..." then "You turned me down. Why?"; hospitals answer, "Got it.", HaX "On my way." | 24662 |
| A. Step 2, reload, banner | PASS | Reload, Resume, Continue, Ghost "Incoming call" banner about 6 s after load (`02-step2-reload-banner.png`) | 24662 |
| A. Step 3, ring times out, missed-call row | PASS | Banner gone after about 28 s; thread "Missed call, 1 unread" with a "Call back" row (`03-step3-ghost-thread-missed.png`) | 24662 |
| A. Step 4, callback menu (DOM read) | PASS | "1. Open it." / "2. Keep your lock. HaX will open it." (`04-step4-callback-menu.png`). Console line for step 7 NOT CAPTURED (no console access in the harness). | 24662 |
| A. Step 4, same check in game 2 (no reload before callback) | PASS | "1. Open it." / "2. Keep your lock. HaX will open it." (`11-game2-step4-callback-menu.png`) | 24665 |
| A. Step 5, State C: reload with menu up, answer from banner | FAIL (case b) | After reload and banner answer the call showed only "1. (Put the handset down.)" (`07-step5-menu-after-banner-answer.png`). A later callback from the thread also showed only that quiet end. The `ghost_hold` menu did not come back. Globals: `ghost_second_done` false, `ghost_second` "". | 24662 |
| A. Steps 6 to 9 | NOT RUN | Blocked by the step 5 fail in game 24662 | 24662 |
| A. Step 10, "Open it." | PASS | Picked; "Got it." offered and picked | 24665 |
| A. Step 11, globals | PASS | `ghost_second_done` true, `ghost_second` "opened", `lock_guard_known` true; call ended on the quiet choice | 24665 |
| A. Step 12, Gallery Stair opens | FAIL | Walked workshop_floor, power_room, server_hall (`enter`). Door `door:server_hall->gallery` ("Gallery Stair", rfid, requires `tg_story_lock_gallery`) stayed `locked: true` after a real move to the front and an interact, rechecked after about 6 s (`13-game2-step12-server-hall.png`, `14-game2-step12-door-after.png`). `tg_story_lock_gallery` was never set. The pre-call bark check was not run: game 24665 had already answered before reaching the door. | 24665 |
| B. Case a, reload at first choice | NOT RUN | Not started. Budget ran out after the case b and stair results. | none |

Observations:
- The menu and the callback are fine on a fresh callback. The fail is the reload while the menu is up (step 5). The fix's "saved story is a finished call's end" path does not appear to reach `ghost_hold` here.
- The Gallery Stair gate is not set after `ghost_second_done` true and "opened". The door needs `tg_story_lock_gallery`, which is unset, so the chain that should set it did not run. Not yet traced: check which mapping sets `tg_story_lock_gallery` (scenario_grep on the name returned no hits, so it may be built from a prefix or set in a file not searched).
- A popup (`person-chat`) was open when walking to server_hall in game 24665. The move was refused with "minigame-active" until `dismissBlockingUi` cleared it.
- Screenshots are in `tmp/handover/missions/m10_ghostcall/proof3/`. The call screens do not show the lock code note (the code was not read or printed).
- Games: 24662 (driven, steps 1 to 5, then closed) and 24665 (driven, steps 1 to 12). Recorded in `tmp/handover/missions/m10_ghostcall/proof3/games.txt`.

Next run: trace why the reload while the menu is up lands on `ghost_after` (the case b fix), and why `tg_story_lock_gallery` is not set after `ghost_second_done`. Then run case a and the steps 6 to 9 timing.


### Diagnosis of live proof 3 (16 Dec 2026)

Stair FAIL (game 24665): a seed artefact, not an engine bug. `tg_story_lock_gallery` is a phantom key by design (scenario.json.erb:23, :4093; the door opens only by HaX's `unlockDoor` mapping), so it is never set. The ghost_gate mappings (scenario.json.erb:2078-2084) are correct: `ghost_second_done` true with `gallery_base` true fires `unlockDoor: gallery`. The server then validates the NPC unlock against the door's `npcUnlockRequires` (`[{task: submit_flag_2}, {task: submit_flag_3}]`, scenario.json.erb:4094; app/models/break_escape/game.rb:5870-5881) and refuses it unless both tasks are completed in `objectivesState`. The seed set only the globals. Check with the real `BreakEscape::ServerEvidence`: globals only gives `met? == false` (unmet `task:submit_flag_2`, `task:submit_flag_3`); tasks completed gives `true`. A real run completes the tasks by submitting the flags. Fix: the seed above adds `--complete-task submit_flag_2` and `--complete-task submit_flag_3`.

Case b FAIL (game 24662): a real bug. A reload while the call is open runs `_resumeCallState` (npc-manager.js, `_resumeMidCallStory`): the non-forced second call is gone after the reload, so the thread's saved story is moved to its home knot, `start`, with `PhoneChatConversation.resetToHome` (phone-chat-conversation.js:1590), which calls `goToKnot` and saves without continuing. The saved story therefore has no `currentChoices`. The banner answer opens with `resume: true` and `resumeKnot: ghost_hold`, and the earlier fix (`savedCallPositionFinished`) answered false for a story with no choices ("resume as before"), so the saved `start` was restored and showed only "(Put the handset down.)". Fix: `savedCallPositionFinished` now judges a choiceless story by the knot it is parked on (top of the saved callstack), so an unplayed home knot of exit-only choices counts as finished and the banner falls back to `ghost_hold`. Tests: test/js/phone-resume-finished-call.test.mjs ("a call reset to its home knot by a reload mid-menu..." and "an unplayed finished-call knot is finished..."). The callback-after-reload symptom is not explained by this path (a callback opens with an explicit knot) and is to be checked in the next live proof.

## Live proof 4

Run 16 Dec 2026 on `fix/m10-ghost-second-call` at HEAD `93809b792f`, keyless server on :3888 (puma PID 3221352, stopped). Seed as written above, with `--imports` (`tmp/handover/missions/m10_ghostcall/proof4/imports.json`). Menus read from the DOM (`.choice-button`), screenshots in `tmp/handover/missions/m10_ghostcall/proof4/`. Console lines captured through the harness `--console-log` (`console-g1.txt`, `console-g2.txt`). Only the two games below were created and driven.

Games: **24675** (game 1: steps 1 to 12) and **24682** (game 2: case a, step 13). Listed in `tmp/handover/missions/m10_ghostcall/proof4/games.txt`.

Result: the second call now opens on the `ghost_hold` menu after a reload mid-menu (the case proof 3 failed). "Open it." sets `ghost_second_done`. Step 12 is a PASS for the unlock; the walk to server_hall was interrupted twice (see step 12).

| Step | Result | Evidence |
|---|---|---|
| Seed, IMPORTS line | PASS | `m02_ghost_deal_refused=true` in both games. Opener on the refused route. |
| 1. First call | PASS | Hospitals answer, "Got it.". After it: `ghost_call_done` true, `ghost_second_done` false, `m02_ghost_deal_refused` true, `flag3_submitted` true, `hax_jammed` and `mercer_fighting` false. HaX then opened a call with "1. On my way." (not picked at this stage, see step 12). |
| 1b. Ghost thread after first call | PASS | Thread shows "1. (Put the handset down.)" and no call button before the ring. |
| 2. Reload, banner | PASS | Reload, Resume, Enter on title, Mission Brief closed with `mg close`. Banner `incoming-call` with Answer and Decline about 9 s after load (`g1-03`). |
| 3. Ring times out, missed row | PASS | Banner gone after about 30 s. Ghost thread: "Missed call" row with "Call back" (`g1-05`). |
| 4. Callback opens on menu | PASS | Speech "You turned me down once. I'm holding the stair lock from the duty desk." Choices render 25 to 40 s after connect (reads at 12 s and 24 s returned none). DOM: "1. Open it." / "2. Keep your lock. HaX will open it." (`g1-07`). |
| 5. Reload with menu up (State C) | PASS | Reload, banner answer, same menu. Console: `ghost_phone: the saved story is a finished call's end; opening at ghost_hold` (`1797463553485`). |
| 6. Reload, banner returns | PASS | Banner back after reload (`g1-08`). |
| 7. Answer from banner, `ghost_hold` menu | PASS | Same menu as step 4 (`g1-09`). Console line as step 5. |
| 8. Answer inside 20 s, no timeout | NOT RUN | Answered from the banner after a reload, not timed against the 20 s window. |
| 9. Cannot close mid-menu | NOT PRESSED | Brief says not to force it. On the call screen a red end-call button is shown; it was not pressed. Not counted. |
| 10. Pick "Open it." | PASS | Ghost: "Done." and names the card carrier (no code shown). One choice, "1. Got it.", picked. |
| 11. Finish, globals | PASS | `ghost_second_done` true, `ghost_second` "opened", `lock_guard_known` true. Call ended. "No ring after another reload" not checked. |
| 12. Gallery Stair opens | PASS (unlock), walk blocked twice | See the note below. Console: `door_unlocked` emitted for `door:server_hall->gallery` (method unlocked) at `1797463780897`. Door reads `locked: false` on a later interact. Pre-call bark NOT RUN (the call was already answered when the door was reached). Post-call: no bark seen in the interact reply or the toasts. Door was not walked through. |
| Callback check after the call ends | NOT RUN | No callback is offered once the second call has finished. Thread shows "1. (Put the handset down.)" and an "Incoming call" log entry, no call button. The proof 3 callback symptom cannot be reached in this state. |

Step 12 detail. Two things stopped the walk, neither in the brief:
- HaX's call from step 1 ("1. On my way.") was still open. Movement returned `minigame-active`. A player would answer it. I picked "On my way.", then HaX's next call began: "Up the stair, along the walkway, the lock's at the far end. He's jamming me. ... I'll be at the door." with "1. Understood." (`gallery_open` was true by then). Picked it.
- A guard in server_hall opened a person-chat during the walk: "Hall's closed. Turn around." Choices "I'm going to the core. Let me through." / "2. Move.". Picking the first led to "The guard squares up, baton out." then "One more step and we put you on the floor." with "(Back off.)" and "(Go through him anyway.) (Fight him.)". Picked "(Back off.)", the scene closed, and the door interact then unlocked it. "Fight" was not taken.

Case a (game 24682):
- 13a. Reload at the first menu: no banner in 9 s. Ghost's thread still shows "1. I don't buy from people who hold hospitals." / "2. I didn't trust you to keep it." (not the top, not the quiet end). PASS for the reopen-at-choice check. The reload did not ring the phone.
- 13b. Picked the hospitals answer, "Got it.". Reload, banner, Answer. Second call opened on `ghost_hold`: "1. Open it." / "2. Keep your lock. HaX will open it." Console: `ghost_phone: the saved story is a finished call's end; opening at ghost_hold` (`1797463988823`). PASS.

No-regression cases (first call interrupted, second call interrupted mid-menu): case a covers the first. The second-call mid-menu reload is covered by steps 5 and 7 in game 1.

Observations:
- Long speech before the menu (25 to 40 s on the callback). A tester who reads the screen early may think the call is stuck. Not a softlock, but it looks like one.
- HaX's briefing text says "He's jamming me." while `hax_jammed` is false. Story text, not checked against the flag.
- Movement is blocked while any phone call is open. HaX's "On my way." and "Understood." have to be answered before the walk works.
- The server_hall guard is not in this route's notes. It needs a choice, or a fight, before the door is reachable. Back off clears it.
- Step 2 reload asks for Resume, then Enter on the title, then closes the Mission Brief. Both are intended per the memory note.

Screenshots in `tmp/handover/missions/m10_ghostcall/proof4/`: `g1-01` to `g1-13`, `g2-01` to `g2-03`. The call screens show no lock code.

Processes: session 24675 driver (node PID 3234106) closed by `quit`. Session 24682 closed by `quit`. `ps` shows no playtest-session left. Server PID 3221352 stopped, port 3888 free.
