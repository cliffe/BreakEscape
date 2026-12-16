# Live proof: Ghost's second call (m10, refused deal)

For a Haiku driver. One browser, one game you create, closed when done. Never touch another game row (game 130 included). Do not print passwords, PINs, codes or flag values.

Bug fixed on branch `fix/m10-ghost-second-call`: Ghost's second call rang, but answering it (or the callback, or a banner answer after a reload) opened `ghost_after`'s "(Put the handset down.)" instead of `ghost_hold`, because `resume: true` restored the first call's saved story position. The Gallery Stair door stayed locked (needs `ghost_second_done` after a refused deal).

## Seed

Run from the worktree (the engine JS is served from there):

```
tools/playtest/new-game.sh m10_full_disclosure \
  --start-room security_office --unlock security_office --unlock server_hall \
  --set m02_ghost_deal_refused=true \
  --set flag2_submitted=true --set flag3_submitted=true \
  --set gallery_shutter_cut=true
```

Leave `ghost_call_done` and `ghost_second_done` unset (false). The first call must be played for real: that is what parks Ghost's saved story on `ghost_after`, the state the tester was in. Setting `ghost_call_done` by seed would skip it and prove nothing. Add `BE_SPRITE=<key>` as the other recipes do. If a room or task blocks the walk, add `--unlock <room>`; `--complete-task bogus` aborts and lists the task ids if one is needed.

Start the keyless server on the port your brief gives you (never 3000, 3001, 3085, 3086, 3098). Open the game.

## Steps

State A, the first call (sets up the tester's state)

1. In security_office, interact with the Duty Handset. The first call opens by itself, cannot be closed, and speaks the "stopped" route (deal refused). Click through to the end. It closes itself. Check `ghost_call_done` is true and `ghost_second_done` is still false.
   Nothing rings now: the ring fires on a change of `flag3_submitted` (already true from the seed) or on game load.

State B, the second ring times out, then the callback

2. Reload the page. About 6 s after the game loads, Ghost's incoming-call banner appears (the `game_loaded` twin ring).
3. Do not answer. Wait for the ring to time out (about 20 s) and the banner to go. A missed-call row appears in Ghost's thread.
4. Open the phone, open Ghost's thread, press the call button (the callback).
   PASS: the call opens on the second-call speech ("You turned me down once. I'm holding the stair lock from the duty desk.") with a two-option menu: "Open it." and "Keep your lock. HaX will open it."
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

10. Pick "Open it." (or in a second game "Keep your lock. HaX will open it.").
11. PASS: after the pick Ghost speaks one line and a single "Got it." / "Understood." choice appears; pick it and the call ends. Globals: `ghost_second_done` true, `ghost_second` is "opened" (or "declined"); with "Open it." `lock_guard_known` is true and the line names who carries the code card. No ring again after another reload.
12. Walk to server_hall and use the Gallery Stair door (server_hall to gallery). PASS: it opens (the unlock fires about 1.5 s after the flag). Before the call, the bark "Ghost's on your phone. Answer it." must appear on this door; after it, no bark.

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
