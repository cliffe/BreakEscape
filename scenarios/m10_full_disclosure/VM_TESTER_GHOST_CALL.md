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
