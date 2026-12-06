# ca17 narrow takes handover (28 Nov)

Scratch: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/cap17n/ (run.sh <FOOTAGE_ROOT> <take>, state/, dry/, fr/ frames). Xvfb display :183 (env-up done, NOT yet env-down: run `VIDEO_STATE_DIR=<scratch>/cap17n/state tools/video/capture/env-down.sh 183`). Wrap runs: `unset DISPLAY; nohup flock <scratch>/ca0_browser.lock timeout 1500 <scratch>/cap17n/run.sh <root> <take> > log 2>&1 &` then poll the PID (queue is long, 10+ minutes wait).

## t05b_inbox_narrow: DONE
Script tools/video/takes/ca17/t05b_inbox_narrow.mjs (880 px client, 30 px card text, runs t05's setup/run, extra mark narrow-text). Real capture passes, row added to docs/video/takes_ca17.md.

## t08b_dispatch_desk_narrow: IN PROGRESS (dry runs only, two done)
Script tools/video/takes/ca17/t08b_dispatch_desk_narrow.mjs. Findings:
- The monitor draws the desk at pc-ui-scale 2, so the game's own 16 CSS px text is already 32 take px (t08 original: panel 1068 x 232 take). Only width is the problem. Do NOT override font sizes (try 1 at 30 CSS px = 60 take overflowed and the Send click missed: summary-up-missing).
- Try 2 CSS: .pc-monitor left 490 / width 940 / top 40 / height 1000, .pc-monitor-screen width 896 / height 914 (inline styles beaten by !important). Panel 844 wide (<= 900), line text 32 take px, 2 lines, 37 px rects, monitor fits 960. Marks/timing as t08 (click:customers t0+2.94, send-down t0+6.82, send-up t0+7.05).
- STILL FAILS: the narrow desk wraps icons one per row (the .shd-notes yellow note column steals width from .shd-icons), so content is ~1012 take tall; Send (y 990 to 1062) is below the screen bottom (998), the mouseup misses, no summary (summary-up-missing, frame check useless).
- Next step: cut >= 40 take px of height (about 20 CSS): e.g. `.shd-desk{flex-direction:column}` is worse; try `.shd-icons{gap:2px}`, `.shd-desk{gap:2px}`, `.shd-root{gap:2px}`, `.shd-item{min-height:30px}` (check the glyph/border), and monitor top 20 / height 1040 (screen content = h - 86; need total content <= h - 82). Or make the monitor 960 wide so Customers_all + Rota (328 + 270 take + gap) fit beside the note (needs icons col >= ~610 take). Keep decoys visible. Re-run dry; require summary-up (not -missing) and sendInScreen true in the narrow-text mark; then real capture to ~/video-takes-local, move nothing (no old t08b exists), check frames at the mouseup frame (no .shd-summary), add the row (panel box, line text px 32, rects), commit.
- Assertions to add if wanted: scale 2, fontTakePx >= 29, panel w <= 900.

## Commits
Scripts + t05b row committed by explicit path (see git log). t08b script committed as WIP.

## Report notes
Brief said text was 14 to 16 px in the 1920 frame: false, those are CSS px; the t05 mail client is scale 1 (16 px text, hence the 30 px override), the t08 desk is scale 2 (32 take px already).

## t08b UPDATE (28 Nov, later): DONE
Fixed with take CSS (icons flex 100%, notes as a row below, 4 px gaps, monitor 940x1040 top 20). Real capture passes (12.87 s, summary-up present, Send bottom 984 vs screen 1018). Row in docs/video/takes_ca17.md. Env torn down.
