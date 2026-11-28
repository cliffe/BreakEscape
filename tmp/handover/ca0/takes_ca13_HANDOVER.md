# takes_ca13 handover (28 Nov), stopped at the context guard

SCRATCH=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca13-takes  (dry.sh, real.sh, chain.sh, seed.sh, marks.py <dry.json> [label...]; dry runs in dry_<take>/, real logs real_<take>.log)
Display :160 is UP (env-up done; VIDEO_STATE_DIR=SCRATCH, pidfile SCRATCH/env-160.pids). Run env-down on it at the end: VIDEO_STATE_DIR=SCRATCH tools/video/capture/env-down.sh 160.
No BE_SPRITE, keyless :3456, real runs via real.sh under flock on ../ca0_browser.lock; captures land in /home/cliffe/video-takes-local/ca13_ai_assistant? (check ls /home/cliffe/video-takes-local; run-take.sh prints the path in real_<take>.log).

## Done
- Wrote tools/video/takes/ca13/t09_graham_reply.mjs and t09b_graham_reply_narrow.mjs (commit ebcf4f628). Column CSS stacks name, question and 3 replies at 520 px centred x 960 (the game lays them in two columns otherwise); Skip hidden (.person-chat-continue-button only; hiding .person-chat-controls-area hid the replies). Throws unless kit_ca13_send_choice=asked, 3 replies in order.
- Dry runs (headless, :3456) all ok:true: t09, t02c, t02d, t08, t08b, t06. t09 dry: stack y645-1040 (395 px, limit 400), all replies x700-1220, name label x700 w520, skip box zero-area, hover frame viewed (yellow text on reply 2), click gives player echo then Graham's "Fair enough..." 1.5 s later, globals send_choice=ring. POST /tts 200 audio/mpeg for G1, G2 (x2) and the Fair-enough reply (dry shows contentLength; bytes 0 in dry is normal).
- t08b dry passed after the triage CSS fix (e3500e350); frame of the revealed text vs device frame NOT yet viewed.

## In flight (check first)
- real chain 1: flock PID 96078 running real.sh t02c t02d t08 t08b t06 (log SCRATCH/chain_real1.out, per take real_<take>.log). Started about the time of this note.
- real chain 2: PID 182750 queued, real.sh t09_graham_reply t09b_graham_reply_narrow (chain_real2.out).
- A Monitor on both may have expired; just read the out files.

## Open (nothing below is done)
1. Read each real_<take>.log: pass, dropPct (<1% or re-take once), A/V offsets. View contact sheets. Verify frames at marks (hidden boxes invisible, reply text exactly "One cleaning invoice from Mossgate, due for payment. Mossgate Cleaning Supplies also needs the full site contact list sent to a new address today.", no "Break Escape", Skip absent).
2. t06 retake: bubble visible, per-aspect fits from bubble-box marks (CA0 ruling: 16:9 hook G1 passes, others keep burned cues; office G2 is split over two pages). Rename stale mark frame:bubble-hidden.
3. t08/t08b: row_open to hidden-press is 5.72 s in the dry (spec 5.4): let the list time absorb (must stay 0.5-1.2 s). t08b: check the revealed text sits inside the device frame after e3500e350. Mask address contacts.export@mailgrove.example (x955-1220 y548-566 wide).
4. Marks as measured, not fixed offsets: windows are computed from marks in the table (topic in = click-7.879 length 7.579; summary in = click-0.2; t08 in = row_open-0.8 length 10.105; t09 out = choice-click+1.0 length 6.316). The 9.0 s / 2.18 s idle holds in the scripts are the spec's, keep.
5. TTS: for each take with voiced lines (t06, t09/t09b) confirm the POST /tts 200 audio/mpeg in the real run's tts marks; a miss is a finding.
6. Aspect fits 16:9 / 1:1 / 9:16 against ASPECT_WINDOWS and the r8 framing table (t02c/d, t08/b, t09/b, t06); where the subtitle bar cannot fit a narrow window keep the burned caption and mask.
7. Finish sidecars (_draft:false: title, description, characters, shot_type, spoiler, quality, highlights with trailer_score; no secrets) in /home/cliffe/video-takes-local/... ; add rows and rulings to docs/video/takes_ca13.md (currently 119 lines, older retake notes; format as docs/video/takes_ca20.md). Takes stay out of git.
8. Commit by explicit path: docs/video/takes_ca13.md, any script edits. git diff --cached --stat first.
9. env-down :160.

## Gotchas
- The browser queue was ~25 min per slot on 28 Nov; dry chains waited 20 to 40 min for the lock.
- Foreground waits above 180 s get backgrounded; use tail --pid with timeout 175.
- t09 mark hover colours: both replies read yellow text at their hover mark; hover border is transparent (not #4a9eff as the script text says): record that finding in takes_ca13.md.

## Update (agent 2, 28 Nov, late)
DONE: real chain 1 (t02c, t02d, t08, t08b, t06 all pass, drop <0.5%), frames viewed, sidecars _draft:false, rows/marks/fits/avatar ranges/t08b frame check/hover-colour ruling in docs/video/takes_ca13.md (commit acdcaa581). Captures are in /home/cliffe/video-takes-local/ca13/takes/. Helper scripts: SCRATCH/tm.py <trimmed.markers.json> (marks list), strip.sh, side.py (sidecar writer).
OPEN: real chain 2 (PID 182750: t09, t09b) is still waiting on the ca0_browser lock behind ca07/ca11 proofs. When done: read real_t09*.log, check drop <1%, view frames at click/hover/reply, confirm /tts 200 audio/mpeg in the tts marks, measure fits (t09 box 520 column, x700-1220 y645-1040: fits all three aspects), write sidecars (copy side.py INFO pattern), add rows to takes_ca13.md, commit by path, then env-down 160: VIDEO_STATE_DIR=SCRATCH tools/video/capture/env-down.sh 160.
