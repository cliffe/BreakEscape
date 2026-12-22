# test_ns_move: C2 probe recipe

Runs the 13 probe items from `scenarios/m08_the_mole/PX_LIFT_PLAN.md` section "C2. Probe slice" against the mechanism in section C1. If an item fails, record it as an engine item (the plan expects none). Do not edit the scenario or the engine; report.

## 0. The scenario

Rooms and doors: `main_lobby` (start; north `trigger_room`, west `cryptography_lab`), `cryptography_lab` (east lobby, west `break_room`), `break_room` (east lab only), `trigger_room` (south lobby only).

NPCs. Nightshade has three records on one sprite: `agent_nightshade` (lab bench), `nightshade_lobby` (lobby, two tiles east of ATHENA, starts hidden) and `nightshade_clearout` (break room, at the locker, starts hidden). ATHENA is `receptionist_ai` (lobby). HaX is `agent_0x99_person` (break room) and `agent_0x99` (the phone, texts only).

Test objects, all taps through `interact <id>`:
- `trigger_room`: `btn_audit`, `btn_clock_timeline`, `btn_clock_excerpt`, `btn_clock_root`, `btn_tip_off`, `btn_found_go_bag`, `btn_found_manual`, `btn_found_comms`, `btn_route_log`, `btn_ko_ns`, and the note `credits_preview` (read it: it shows which Nightshade credit lines the globals would give).
- `main_lobby`: `btn_named` (sets `mole_identified`), `btn_all_flags` (sets `all_flags_submitted`).
- `break_room`: `nightshade_locker_key` (take it), `nightshade_locker` (key lock; holds the go-bag `nightshade_go_bag`, `ns_deep_state_manual`, `ns_architect_comms`; reading each sets its `found_*` global).

The setter (ATHENA) runs on `room_entered` for `trigger_room` and `cryptography_lab`. It sets `ns_move: 'lobby'` when `found_badge_audit` and `clock_known` are true and he is not KO'd, hostile or past the fate. `clock_known` comes from `found_timeline`, `found_access_logs_hint` or `found_access_logs`. The tidy latch listens on `room_entered` for `main_lobby` and `trigger_room`.

Timings from the scenario: lobby walk-in `delayMs` 2500; beats 4000 (`whenPerceivable`); ATHENA barks 1500; `done` walk-in 6000; HaX return 3000; locker tidy 15000; clear-out chat 800.

## 1. Starting a game and the helpers

1. `PLAYTEST_PORT=3002 tools/playtest/new-game.sh test_ns_move --imports=none` (use the port the orchestrator names). Note the game id `<G>`. If it stops with "No mission 'test_ns_move'", the mission row is not seeded: stop and report; do not create database rows yourself. The scenario starts in `main_lobby`.
2. Session at 800x420: `tools/playtest/session-start.sh --url http://127.0.0.1:<port>/break_escape/games/<G> --vw 800 --vh 420`. Drive with `tools/playtest/cmd.sh <G> '<json>'`. Read `.claude/skills/playtest-scenario/SKILL.md` first.
3. After every load or reload: `{"cmd":"eval","fn":"() => window.__test.throttleFps(20)"}` (expect `after` 17 to 20).
4. **Sampler.** Install the probe from step 1 of `docs/agents/NPC_WALK_IN_OUT_PROOF_SCRIPT.md` (the `window.__walkProbe` event listener plus 100 ms position/visibility sampler), with `ids = ['agent_nightshade','nightshade_lobby','nightshade_clearout','agent_0x99_person','receptionist_ai']`. It also logs `npc_arrived:<id>` and `npc_left:<id>` (add `npc_ko:<id>`). Re-install after each reload. Per sample you need `vis`, alpha, world position and `inView`. If the probe does not fit (API changed), build the same from the scene sprites and say so in the report.
   - **Two-Nightshades check:** any sample where two of the three Nightshade ids are visible at once is a fail if both are `inView`; if only one is in view, record it as a note.
5. **Globals.** Write: `{"cmd":"eval","fn":"async () => { const m = await import('/break_escape/js/systems/global-writer.js'); m.writeGlobal('NAME', VALUE); return window.gameState.globalVariables['NAME']; }"}` (this emits `global_variable_changed`; `--set` does not). Read: `{"cmd":"eval","fn":"() => { const g = window.gameState.globalVariables; return { ns_move: g.ns_move, clock_known: g.clock_known, clearout_met: g.clearout_met, clearout_outcome: g.clearout_outcome, ns_archive_seen: g.ns_archive_seen, tipped: g.nightshade_tipped_off, tipoff_source: g.tipoff_source, tidied: g.nightshade_tidied, ko: g.nightshade_ko, hostile: g.nightshade_hostile, hax_ko: g.hax_ko }; }"}`. Call this "read state".
6. **Walk state:** `{"cmd":"eval","fn":"() => window.__test.npcWalk.state('nightshade_lobby')"}` (null when no walk).
7. **Reload:** `{"cmd":"eval","fn":"async () => { await window.stateSync.sync(); location.href = location.pathname + '?skip_resume=1'; }"}`, wait, then `{"cmd":"bootstrap"}` (see the skill for the title screen). Dismiss the Mission Brief popup with `dismiss` unless the item says to leave it. The player spawns in `main_lobby` after a reload: that is intended.
8. **Toasts, texts and barks:** `{"cmd":"toasts"}` for notifications; phone texts are in the phone thread (open `agent_0x99` on the phone); barks show as bubbles over the NPC, so read them from a screenshot and from the `bark` events if the probe logs them.
9. **Fresh game per item** unless the item says to continue. Items 2, 5, 8, 10 and 13 depend on a room never having been loaded.
10. Shortcut for "deduction in hand": write `found_badge_audit` true and `found_timeline` true (read state: `clock_known` must be true). Then entering `trigger_room` (or `cryptography_lab`) fires the setter. The `btn_*` taps do the same thing and may be used where an item says "tap".
11. Screenshots to `tmp/ns-probe/<item>-<step>.png` via `{"cmd":"screenshot","path":"..."}`.
12. Move around with `{"cmd":"enter","room":"<id>"}`. Enter a room, not just a position, so `room_entered` fires.

Report per item: PASS or FAIL, the read-state output, the sampler lines that decide it, screenshot paths. End with `{"cmd":"sync"}` and `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb <G>` pasted in full, as the skill requires. Close the browser session when done.

---

## Visibility pattern (probe fix 2) and engine dependency

The bench copy `agent_nightshade` carries `"hiddenIf": "ns_move !== ''"` (engine field on another branch: evaluated at registration; a recorded setVisible wins). It has no room-entry hide, no delayed hide and no `game_loaded` hide. When `ns_move` becomes `lobby` or `locker` and the lab is loaded he walks out (twin mappings); a walkOut records him hidden at trigger. `room_entered:cryptography_lab` only shows him in `done` when alive and not named-and-all-flags.

Until the hiddenIf branch lands the field does nothing (the validator may warn about an unknown field; left as is). **Items that need hiddenIf to pass: 1b (step 4), 2a, 2b, 13 (steps 1-2, and 4 after reload).** Items 1a, 2d and 12 pass on the current engine.

## Item 1. Hand-over between records: no frame shows two Nightshades

Plan: `agent_nightshade` walkOut `to: main_lobby`, then `nightshade_lobby` walkIn after 2500 ms; walkOut on one record followed by walkIn on another must line up.

**1a, lab loaded and in view (he walks out past the player).**
1. Fresh game. `enter cryptography_lab` (he stands at the bench, visible; `nightshade_lobby` hidden). Install the sampler.
2. Write `found_badge_audit` true and `found_timeline` true. Read state: `clock_known` true, `ns_move` ''.
3. Action: `enter break_room`, then `enter cryptography_lab`. The entry fires the setter (`room_entered:cryptography_lab`).
4. Expect: read state `ns_move: 'lobby'` at once. In the lab, `agent_nightshade` walks out east to the lobby door (the only mapping that acts on the change is his walkOut: no room-entry hide, no delayed hide). `npc_left:agent_nightshade` has `how: 'walked'` when the far room is in view of the camera, or `'faded'` at the end of the walk (not in place) when it is not; either way his position changes during the walk and he is not hidden before it ends. Screenshot while he walks (`1a-mid`). The bench copy is registered hidden after a reload mid-walk (needs hiddenIf, see the engine note below).
5. Within about 2.5 s after the setter, `nightshade_lobby` starts a walk-in from `cryptography_lab` (`__test.npcWalk.state('nightshade_lobby')` non-null, `npc_arrived` after). Both ids are never both visible and in view in one sampler row. Record the gap between the lab record's `npc_left` and the lobby record's first visible row (a gap is fine; an overlap is not).
6. `enter main_lobby`. `nightshade_lobby` is at (7.6, 4.2) or walking there.

**1b, lab never loaded.**
1. Fresh game. Write `found_badge_audit` and `found_timeline` true. `enter trigger_room`.
2. Expect: `ns_move: 'lobby'`. The lab record does not exist yet (never loaded), so only the lobby record acts: `nightshade_lobby` walks in after 2.5 s from offscreen (the lab is not loaded by this: the walk-in names no room).
3. `enter main_lobby`. Expect him at the desk (reload-free backstop: `room_entered:main_lobby` with `ns_move === 'lobby'` walks him in if he is not there yet). One Nightshade only.
4. `enter cryptography_lab`. First load of the lab: the bench copy is created hidden by `hiddenIf` (`ns_move !== ''`), so it is never visible: zero sampler rows. **Needs the hiddenIf engine branch**; on a build without it this shows the old flash (10 rows at 40 ms) and fails. No second Nightshade is visible at any row.

## Item 2. Lab first loaded in the lobby phase and in the locker phase: instant hide, no walk

**2a, lobby phase.**
1. Fresh game; do not enter the lab. Write `ns_move` to `'lobby'` (this is the state a load in the lobby phase leaves).
2. Install the sampler, then `enter cryptography_lab`.
3. Expect: no walk, no fade, no `npc_left` (`npcWalk.state('agent_nightshade')` null throughout) and zero visible rows: `hiddenIf` creates the bench copy hidden at registration, so there is no flash. **Needs the hiddenIf engine branch.** Without it: the old 10-row flash (there is no room-entry hide any more).

**2b, locker phase.** Fresh game, write `ns_move` `'locker'`, repeat steps 2 and 3. Same expected result, same engine dependency. 2d (lab loaded first): enter the lab at `ns_move` `''`, leave to `main_lobby`, sampler on, write `ns_move` `'locker'`. Expect a walk: `agent_nightshade` walks out (`npc_left` how `'walked'` or `'faded'` at the end of the walk, never a pop in place, no hide at 12 s). Then `enter cryptography_lab`: zero visible rows (his hidden state was recorded at walkOut). 2d passes on the current engine.

**2c, contrast.** Fresh game, `ns_move` left at `''`, `enter cryptography_lab`: he is visible at the bench. This shows the hide in 2a and 2b is the mappings and not a broken load.

## Item 3. `whenPerceivable` against the Mission Brief popup on reload: the beat waits

1. Baseline (optional): fresh game, write the audit and timeline globals, `enter trigger_room` (`ns_move: 'lobby'`), `enter main_lobby`, wait 6 s, read state: `ns_move: 'locker'`. Then start a **second** fresh game for the real run.
2. Second fresh game: write the audit and timeline globals, `enter trigger_room` (`ns_move: 'lobby'`), then `enter main_lobby`, then immediately do the reload (item 5 step 7) **before** the 4 s beat can fire (do it within about 1 s; if it fires first, start again, since the expected result needs the beat not to have run).
3. After the reload, bootstrap to the title screen only. Do **not** dismiss the Mission Brief popup. Screenshot `3-brief`. Wait 10 s (a real 10 s, not a rewind). Read state: `ns_move` must still be `'lobby'`, and the lobby record must not have walked out.
4. `dismiss` the Mission Brief. Expect: after the popup closes and up to about 4 s, beat (a) fires: `ns_move: 'locker'`, `ns_archive_seen: true`, `nightshade_lobby` walks out west. ATHENA's bark (1500 ms, `whenPerceivable`) is also held until the popup closes. Record how long after dismissal each happened.
5. If the beat fires while the popup is still open, that is a failed item.

## Item 4. A bark plus walkOut in one mapping; ATHENA's bark ordered before his walk

**4a, not named (ATHENA's bark, then his beat (a)).**
1. Fresh game with the audit and timeline written, `enter trigger_room`, then write `route_log_requested` true (the old bark's trigger), then `enter main_lobby`. Install the sampler.
2. Expect, in order: ATHENA's bark "Agent, your door log for tonight is being read. From this desk." at about 1.5 s; his walkOut (beat (a)) at about 4 s. Read the first bark's bubble in a screenshot at 2 s (`4a-bark`). The old bark ("Placeholder: your server-room entry was read.") never shows (`ns_move !== 'lobby'` in its condition). Beat (a) sets `ns_move: 'locker'` and `ns_archive_seen: true`.
3. Pass: the bark is visible before his first walking row; the walkOut is not cancelled by the bark.

**4b, named (his own bark plus walkOut).**
1. Fresh game, audit and timeline written, `enter trigger_room`, write `mole_identified` true (ns_move stays `'lobby'`: the locker-phase exit does not apply), `enter main_lobby`.
2. Expect ATHENA's named bark ("Agent Nightshade, your access is suspended...") at about 1.5 s, then at about 4 s his bark "I know the way." with a walkOut to the lab, and then `ns_move: 'done'`.
3. Pass: his bubble shows (it is not dropped as stale) and the walk follows. In this build the bark mapping and the `ns_move: 'done'` write are two mappings, because the validator warns (V3b) that a bark whose condition reads `ns_move` is dropped as stale if its own mapping writes `ns_move`. Say whether the bark showed. If it does not show, say so: the plan's single-mapping shape (bark plus `setGlobal ns_move` plus walkOut) is not safe and the plan must move the write.

## Item 5. Visibility after a reload in each phase, including a reload inside the 6 s `done` walkIn

For each phase below: start a fresh game, reach the phase, run the reload (step 1.7), dismiss the Mission Brief, install the sampler, then check the table. After a reload, **lab** means `enter cryptography_lab` and look at the bench; **break** means `enter break_room`.

| Phase to reach | How | Expected after reload |
|---|---|---|
| `lobby` | audit, timeline, `enter trigger_room`; reload before the beat fires (before `enter main_lobby`) | Lobby: `nightshade_lobby` walks in on the spawn in `main_lobby` (`room_entered:main_lobby` backstop) and stands near ATHENA. Lab: bench empty. Break: `nightshade_clearout` hidden. |
| `locker` | as above, then `enter main_lobby`, wait 6 s for the beat, reload | Lobby: `nightshade_lobby` not visible. Lab: bench empty. Break: `nightshade_clearout` walks in from the lab (`room_entered:break_room` backstop), `clearout_met` becomes true, HaX hidden (`setVisible false`), the chat opens after 800 ms. |
| `done` (settled) | reach `locker`, enter the break room, take choice B, wait 10 s, reload | Lobby: not visible. Lab: bench visible (`room_entered:cryptography_lab` shows him). Break: `nightshade_clearout` not visible; HaX visible. |
| `done` (inside 6 s) | reach `locker`, break room, choice B, then reload within 6 s of the chat closing, before the lab walk-in could finish | Lab: bench visible on entry (the `room_entered` show mapping backstops the lost delayed walkIn). Report whether he is there at once or walks. |
| named + all flags in | write `mole_identified` true and `all_flags_submitted` true, reload | Lab: bench empty. Lobby, break: his records not visible. |

Pass: each row matches. Report the sampler row for the first frame in each room.

## Item 6. KO and hostile on the new records: latch, HaX's texts, credits, exits

Use a real punch (`pressKey f`; jab, jab, cross on separate presses) for hostile and KO where the NPC is in reach. Where a real KO takes too long, write `nightshade_ko` true for the **exits only** (the `npc_ko:<id>` texts need the real event, so say which route you took).

**6a, `nightshade_lobby`, hostile.** Reach the lobby phase with him standing at the desk (item 1b steps 1 to 3, then act within 4 s of `enter main_lobby`, before beat (a) walks him out). Punch him once.
- Expect: `nightshade_hostile` true (the latch on `npc_hostile_state_changed`), `ns_move` `'done'` (ATHENA's exit, `ns_move === 'lobby'`), a phone text "Nightshade's coming for you." about 1 s later (open the phone thread), and `credits_preview` reads "Struck, and left standing."
- Then end the fight (Respawn or step away) and check the latch: after a reset the global clears (`nightshade_hostile` false).

**6b, `nightshade_lobby`, KO.** Fresh game, same setup, keep punching until down. Expect `npc_ko:nightshade_lobby`, `nightshade_ko` true, `ns_move` `'done'`, the neutral KO text after about 2 s ("You put Nightshade on the floor. (neutral text)"), `credits_preview` reads "Knocked down." Repeat with `mole_identified` written first: expect the named text instead.

**6c, `nightshade_clearout`, hostile and KO.** Reach `locker` (item 5 `locker` row), enter the break room, and punch him **before** the chat opens (within the 800 ms) or after choosing A (stopped), while he is still in the room. Expect the same latch, texts and `ns_move: 'done'` (ATHENA's exit for `locker`). A KO'd clear-out record is not walked out.

**6d, HaX's texts.** In each of 6a to 6c, record the text and the thread it landed in. The same two texts (opener, KO) must arrive for each of the three ids and not twice for one event.

**6e, exits.** After each, read state and check: `ns_move: 'done'`; the lab bench stays empty while he is KO'd or hostile (the `done` walk-in conditions need `nightshade_ko !== true && nightshade_hostile !== true`); no second Nightshade appears.

## Item 7. KO and hostile in the lobby: ns_move goes to `done`, ATHENA's bark does not replay, HaX comes back

**7a, lobby phase.** Fresh game. Audit and timeline written, `enter trigger_room`, `enter main_lobby`, let ATHENA's bark show (1.5 s) and punch or KO him within 4 s (or write `nightshade_ko` true at 2 s). Expect `ns_move: 'done'`. Now `enter trigger_room`, then `enter main_lobby` again.
- Expect: ATHENA's bark does **not** replay (it is onceOnly, and `ns_move === 'lobby'` no longer holds). The lab bench is not refilled: `enter cryptography_lab` shows the bench empty while he is KO'd or hostile.

**7b, locker phase.** Fresh game. Reach `locker`, `enter break_room` (HaX leaves toward the lab when `ns_move` goes `'locker'`, or is hidden by the room-entry mapping), then write `nightshade_hostile` true (or punch him) so ATHENA's exit sets `ns_move: 'done'`.
- Expect: about 3 s after `done`, HaX walks back in (`walkIn`), or on the next `room_entered:break_room` she is shown. She is visible in the break room again. Report which of the two happened, and whether she was ever visible twice.

## Item 8. The locker searched before the lobby: a (c) beat, he walks back to the bench, no tip-off credit

1. Fresh game. `enter break_room` (via the lab: this loads the lab, which is fine), take `nightshade_locker_key`, open `nightshade_locker`, read `nightshade_go_bag` (reading sets `found_go_bag`; read state to confirm). Do not tap `btn_found_go_bag` here: the real read is the point.
2. Write `found_badge_audit` and `found_timeline` true, `enter cryptography_lab` (the setter fires; `ns_move: 'lobby'`), then `enter main_lobby`. Install the sampler.
3. Expect: ATHENA's bark at 1.5 s; at about 4 s his beat (c1) sets `ns_move: 'done'` only and he walks out west toward the lab. About 6 s after `done` the bench copy walks back in (`agent_nightshade` walkIn). The lobby record stays out of view.
4. Read state and `credits_preview`: `tipped` false, `tipoff_source` '', `tidied` false, `ns_archive_seen` false. The preview says "No Nightshade state set."
5. Pass: a (c) beat ran, he ended at the bench, nothing recorded as a tip-off.
6. Variant for the other three terms: repeat from a fresh game with `btn_found_manual`, then `btn_found_comms`, then (after the locker's tidy, item 11b) `nightshade_tidied`, each in its own game: same result.

## Item 9. Two "searched" terms true at once: one (c) fires, the other fails its re-check

1. Fresh game. Write `found_go_bag` true and `found_deep_state_manual` true (taps `btn_found_go_bag` and `btn_found_manual`, or writes). Then audit and timeline, `enter trigger_room`, `enter main_lobby`. Sampler on; also clear the console error list first (`{"cmd":"eval","fn":"() => { window.__errs = []; window.addEventListener('error', e => window.__errs.push(String(e.message))); return 1; }"}`).
2. At about 4 s, both (c1) and (c3) are due. Expect: exactly one walkOut (one `npc_left:nightshade_lobby`), `ns_move: 'done'`, and no second walk, no restart of the walk, no errors in `window.__errs`.
3. Pass: one beat visible. Report the console warnings that name the second mapping failing its re-check, if any are printed.

## Item 10. `game_loaded` mappings on ATHENA fire (clock_known and the suite exit)

**10a, clock_known.**
1. Fresh game. Write `found_timeline` true. Read state: `clock_known` true (change mapping). Now write `clock_known` false (simulating a save made before the build) and run `await window.stateSync.sync()`.
2. Reload (step 1.7). Read state before touching anything.
3. Expect: `clock_known` true again, set by the `game_loaded` twin (`found_timeline === true && clock_known !== true`). Repeat once each for `found_access_logs_hint` and `found_access_logs` (fresh game each).

**10b, suite exit.**
1. Fresh game. Write `mole_identified` true and `all_flags_submitted` true (ns_move becomes `'done'` by the change mapping). Now write `ns_move` to `'lobby'` (the "save made in that state") and sync.
2. Reload. Read state.
3. Expect: `ns_move: 'done'` after the load (`game_loaded` twin: `mole_identified && all_flags_submitted && ns_move !== 'done'`). The lobby record is not visible; entering `cryptography_lab` shows an empty bench (item 13).

## Item 11. The tidy at the locker with `delayMs` 15000: entering the break room inside the window stops it

Setup shared by 11a and 11b (fresh game each): audit and timeline written, `enter trigger_room`, `enter main_lobby`, wait for beat (a): read state `ns_move: 'locker'`, `ns_archive_seen: true`, `tipped` false.

**11a, inside the window (tidy stopped).**
1. At the moment you call `enter trigger_room` (a tidy room: its `room_entered` starts a 15 s tidy timer because `ns_move === 'locker'` and `clearout_met !== true`), start a stopwatch.
2. Go `enter main_lobby`, `enter cryptography_lab`, `enter break_room` as fast as you can; note the elapsed time on entering the break room. Entering the lobby also starts a second 15 s timer. Both must fail.
3. Expect, when entering `break_room` inside 15 s: `clearout_met` true at once, the chat opens after 800 ms, and 15 s after the first entry `nightshade_tidied` is still false and `ns_move` is still `'locker'` (read state at 16 s and 31 s).
4. If the walk takes longer than 15 s, record the time and use the throttle off / `speed` command or start the stopwatch later by re-entering `trigger_room` from `main_lobby` right beside the lab door; the window is meant to be reachable by a real player. Say so if it is not.

**11b, outside the window (tidy fires).**
1. Same setup. `enter trigger_room`, then stay out of the break room for 20 s (do not enter any room).
2. Expect at about 15 s: `nightshade_tidied: true` and `ns_move: 'done'`, then the archive tip-off record: `nightshade_tipped_off: true`, `tipoff_source: 'archive'` (the mapping on `global_variable_changed:nightshade_tidied` with `ns_archive_seen`), and `credits_preview` shows the tip-off line.
3. Then `enter break_room`: no clear-out record visible (`nightshade_clearout` stays hidden, or walks out, per mapping 5), no chat opens, and the go-bag (open the locker) reads the tidy text ("unzipped and empty... Someone got here first"). The lab bench record walks back in about 6 s after `done`.
4. Never in the `done` phase: after 11b, `enter trigger_room` and `enter main_lobby` again and confirm `nightshade_tidied` and `ns_move` do not change.

**11c, early tidy unchanged.** Fresh game. Write `nightshade_tipped_off` true (tap `btn_tip_off`), `enter main_lobby`: `nightshade_tidied` true at once (no delay) because `ns_move` was not started. Then write the audit and timeline and `enter trigger_room`: the setter still starts the walk (a tidied man is a (c4) case, so at the lobby beat he goes back to the bench, `ns_move: 'done'`, no new tip-off record).

## Item 12. The suite exit while the lobby record is in view: he hides; note how it looks

1. Fresh game. Audit and timeline written, `enter trigger_room`, `enter main_lobby`. Sampler on.
2. As soon as `nightshade_lobby` is visible at the desk (about 2.5 s plus the walk; before the 4 s beat), write `mole_identified` true and `all_flags_submitted` true (taps `btn_named` and `btn_all_flags` in the lobby).
3. Expect: `ns_move: 'done'` (the suite exit) and `nightshade_lobby` hidden by the `setVisible: false` mappings on `all_flags_submitted` / `mole_identified`. He stays hidden: exactly one `npc_arrived:nightshade_lobby` in the whole run (the delayed 2500 ms walk-in re-checks `ns_move === 'lobby'` when it fires, so the suite exit cancels it; run 3 saw a second fade-in about 1 s after the hide). This is a pop in view, since it is `setVisible` not a walk. Screenshot before (`12-before`) and after (`12-after`) and describe how it looks: a vanish in one frame, or a fade.
4. Report whether the sampler shows one frame with him visible after `all_flags_submitted` was written, and whether any walk started. Also report if the beat (e) walkOut fired as well (it should not: the `ns_move === 'lobby'` guard fails once `done`).

## Item 13. The lab entered after the suite move: no copy at the bench

1. Fresh game; the lab never loaded. Write `found_badge_audit`, `found_timeline`, `mole_identified` and `all_flags_submitted` true, in the lobby (the suite exit sets `ns_move: 'done'`). Install the sampler, then `enter cryptography_lab`.
2. Expect: the bench is empty from the first frame of the room: `agent_nightshade` is never visible (`hiddenIf` hides him at registration; the room-entry show needs `all_flags_submitted !== true` and `mole_identified !== true`, so it does not run. **Needs the hiddenIf engine branch**), `npcWalk.state('agent_nightshade')` is null, and the `done` walk-in did not run (its conditions need `all_flags_submitted !== true` and `mole_identified !== true`).
3. Variant (lab loaded first): fresh game, `enter cryptography_lab` (he is at the bench), `enter main_lobby`, write the four globals, `enter cryptography_lab`: the bench is empty again, and no walk is seen.
4. Reload and `enter cryptography_lab`: still empty (item 5 last row).

---

## Report format

Per item: PASS, FAIL or NOT RUN, with the evidence. Then a short list of engine items found (the plan expects none) and any item you could not run as written, with the reason. Include the session log path and the verifier output.
