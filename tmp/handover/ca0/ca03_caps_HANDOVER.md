# ca03 caps (t04, t04b, t06) handover, 28 Nov

## Done
- Scripts committed: 37826614a (t04 edit, t04b, t06 new), 77ccfbfa9 (t04b narrow 640 px). Row for t04 in docs/video/takes_ca03.md (e83ad60ab, section "r6 re-takes (28 Nov 2026)").
- **t04_service_queue real take PASS**: ~/video-takes-local/ca03/takes/t04_service_queue.trimmed.mkv, 29.50 s, drop 0.32 %, offsets -97/-58. Marks: list 6.21, card1_open 12.73, card2_open 21.05, card2_hold_end 28.78, end 29.08 (holds list 6.5, card1 8.3, card2 8.0 s, no sweep). Frames 12.0 and 28.2 checked clean (no hover, no hints). Boxes in the row.
- Old takes copied to ~/video-takes-local/ca03/takes/old_r6/ (t04, t04b old) and old_r6/r6_560/ (the 560 px t04b r6 take, rejected).
- t04b at 560 px FAILED the lesson check: claims wrap ("Gordon/McLeis/h", staff ref "QH-/20719" x1118 y564-636, clipped under the buttons, verdict buttons squeezed, pane scrollbar). Script now uses 640 px (BE_NARROW_PX overrides).
- t06 dry run PASS (game 14407, scratchpad dry_t06): walk start 1.83 (Anjali in view 1.8 s), sub-start 4.93, tts 200 audio/mpeg 41589, line-start 5.19, bar prints both sentences, Skip hidden, bar box x360-1360 y950-1040 (30 px, line 2 at y~1008-1027), Anjali portrait fills 1920 wide (figure x1130-1520).

## Open
1. t04b 640 px real run was queued (flock) at /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/cap03a/real_t04b2.log (pid file real_t04b2.pid); check log, then Read frames at card2 (about 24 s) for: "Gordon McLeish" whole, "QH-20719" whole, no button row in the lesson window (card 2 buttons start about y640), tally x748-973?? (re-measure from measure:* marks), then add the row to takes_ca03.md and commit.
2. t06: real capture not run. Fix first in the script: mark portrait_up from the 'frame:npc-portrait-up' mark (5.10), not talkTo's return (6.42). World framing PROBLEM: the room is cut off at the top in the world view (top wall decor at y0, wall lines run off frame); camera not changed yet; spec asks "room not cut off at the top". Try camlib (tools/video/takes/lib/camlib.mjs, used by ca13 t06/t07/t09, ca07 t01r) to scroll the camera up before the walk, or report as unframeable and fall back to t05 lead-in. Darren (top, x910 y215) is clear of Anjali (bottom right, x1115 y620); no "..." icon in the pre-walk frame. The chat's X close button shows at x1877-1903 y17-43 (outside the 9:16/1:1 crops). Player sprite key is the default (BE_SPRITE not set).
3. Then run t06 for real (run_t04.sh in scratchpad takes id and new-game flags: --set kit_defend_done=true --set kit_attack_done=true), check-take, silencedetect for speech onset, Read frames (world start, portrait up, vs +1, +3.3), 9:16/1:1 Anjali position, add row, commit.
4. env-down: tools/video/capture/env-down.sh 181 (VIDEO_STATE_DIR=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/cap03a/state). Not yet done.

## Gotchas
- Everyone shares ca0_browser.lock: runs queued 10-15 minutes. Poll the PID with a bounded loop.
- run_t04.sh in scratchpad/cap03a wraps run-take.sh (FOOTAGE_ROOT, BE_PORT=3456, BE_DISPLAY=181, NODE_PATH main checkout, RBENV/BUNDLE_PATH).
- run-take.sh overwrites same-id files in takes/: copy old ones to old_r6 first.
