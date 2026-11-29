# ca11 t06/t06b capture: handover (28 Nov 2026, stopped at ~150k tokens)

## Done
- Rewrote tools/video/takes/ca11/t06_inbox_list.mjs and t06b_inbox_list_narrow.mjs (r5 timeline). Pre-roll lives in setup() (open kiosk, Open the inbox, Start, wait for bark audio/bubbles to be quiet 1.5 s, >=4 s after Start); body t=0 is rec_start.
  Marks: rec_start, bark_end, list, row_boxes, row_0852_box, click_0852, card_0852, line_tell_anyone_box, click_0935, card_0935, priya_line_box, from_box, bark_late, end. Hidden: .aw-team-tally, .tri-progress ("0 of 6 sorted"), verb buttons, .tri-actions, focus ring (blur).
- Old t06/t06b footage moved to ~/video-takes-local/ca11/takes/old_r3/ (22 files). Never delete.
- Dry runs passed (t06, t06b at 520, t06b at 920, 880). t06 first real record: pass, dropPct 0.56, offset -81 ms const-corrected, len 15.64 (trimmed), marks ok on frames (card appears ~0.06 s after mark). That file is superseded (see Open).
## Measured findings (for CA0 / the edit)
- t06 (960 client): list rows x522 w285 h52 y180+56n, six rows, nothing selected, pane "Select a message to read it.", tally hidden, no row focus ring. Read pane x825 y170 w583; subject y180, From y220.
- Tell-anyone sentence box at 960: 556-564 x 42 (2 lines, line 1 starts x~1206-1250): EXCEEDS the 540 spec by 16-24 px. Priya line 516-525 x 42; From box 421-428 x 18 (one line).
- SPEC FAIL at the specified 520 cap for t06b: read pane only 228 px wide: From wraps to 3 lines, tell-anyone 211x66 (3 lines), Priya 197x90 (4 lines), title truncated "Care Laundry de...". So t06b script now caps .mail-client at 920 (BE_NARROW_PX also overrides): tell-anyone 520x42, Priya 516x42, From 421x18 one line, 920*1.125 = 1035 fits 1080. Needs CA0 sign-off (spec said 520).
- Game body text has an extra "Forwarded from Sam Whitlow, Hollinsbrook House: 'This wasn't meant for me, so I've deleted it. Sorry for the confusion.'" block that the script's body quote omits.
- Header-below-152 check: needs the edit's crop; source coords: client top y20, read-pane top y170, subject y180-212, From/To/Time y220-278 (960 and 920 clients).
- No bark audio or bubbles were seen in pre-roll in either dry or real run (keyless server :3456 has no TTS), so bark_end is null and gapToRecStartS null; the 1.5 s quiet margin plus ~0.4 s lead applies. No Yusuf bark under the list on this server; real-voiced barks could not be proven here.
- No cursor-travel beat: clicks are real mouse clicks at row centres but -draw_mouse 0 hides the cursor; the hover highlight of the row appears one frame before the click (visible).
- First recording click_0852 -> click_0935 = 5.347 s (spec 5.274): clickRow takes ~72 ms. Fixed in script (CLICK_LAG_MS = 72), NOT yet re-recorded for t06.
## Open
1. t06b record was queued (pid 1954564 at time of writing, waiting on ca0_browser.lock; log scratchpad/cap11c/rec_t06b.log). If it finished: check log "exit t06b... 0", pass/dropPct, dt click_0935 in trimmed markers (~5.27), stills at marks. It includes the CLICK_LAG fix and the 920 cap.
2. Re-record t06_inbox_list (script now fixed): `unset DISPLAY; nohup flock <scratchpad>/ca0_browser.lock timeout 1500 <scratchpad>/cap11c/rec.sh t06_inbox_list > ...` (rec.sh sets VIDEO_STATE_DIR, FOOTAGE_ROOT=~/video-takes-local, BE_DISPLAY=161, BE_PORT=3456, NODE_PATH main checkout node_modules; no BE_SPRITE). Verify dt ~5.27 and frames.
3. Update docs/video/takes_ca11.md rows t06/t06b (length, drop %, offsets, marks, dry values above); check `git diff -- docs/video/takes_ca11.md` shows only those rows; commit by explicit path.
4. Tear down display 161: kill Xvfb 1903594 by number; pw node 111 (pw-cli destroy 111); state in scratchpad/cap11c/state/env-161.pids.
## Gotchas
- Worktree has no node_modules: NODE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules.
- flock queue behind other agents is long (minutes); poll with bounded loops.
- Game must be fresh per take (run-take makes it); dry runs need a new game each (new-game.sh with the --set state).
