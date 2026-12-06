# takes_ca20 handover 2 (28 Nov, context guard)

DONE
- t10 sidecar finished (`~/video-takes-local/ca20/takes/t10_zainab_wifi.take.json`, `_draft:false`, five highlights, quality usable). t10 trimmed markers patched with the measured marks and cy 0.514815 (backup in scratchpad t10.markers.bak). `t10_zainab_wifi.mjs` now measures the line-3 last frame from the subtitle swap (syntax-checked only, not re-recorded).
- Rulings recorded in docs/video/takes_ca20.md (end of file).
- t09 script: card-pane-only assertions. t09 and t09n dry-run pass (frames viewed: fake, hotel, genuine, narrow hotel).
- t08_wifi_choice.mjs and t08n_wifi_choice.mjs written. DOM verified: .epr-sbx-root/.epr-sbx-heading/.epr-sbx-situation/.epr-sbx-options/.epr-sbx-legend/label.epr-sbx-option/button.epr-sbx-confirm/.epr-sbx-hint; panel .minigame-game-container 720x485 (root 640). Montage: .aw-montage-headline wraps/overlays li cafe_wifi (same box 608,248,704,176): keep the headline and the cafe_wifi li, hide the other li beats.
- First t08 dry run failed (safe-option class not applied because innerText is empty under visibility:hidden; solo card count 0). Both fixed (textContent; keep headline). Second dry run was started in the background (task brhtxprsb, gated by scratchpad ca20-takes/gate.sh) and may have finished: read /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20-takes/dry_t08_wifi_choice/ (.dry.json, PNGs) to see.

OPEN (in order)
1. Check the t08 dry result; fix; dry-run t08n (check panel-box/root-box/text-box <= 520 for the text column, per the M15 note in r8); view frames c4-text, c4-unpicked, c4-picked, led.
2. Capture t09, t09n, t08, t08n for real, one at a time, with env-up display :147 (see HANDOVER 1 run line; seeds for t09/t09n: `--set episode_e20_remote_and_mobile_working_state={"done":["brief","mistake","flip"]} --set kit_quiet=true`; t08/t08n fresh game ""). Check each (.check.json), view contact sheet, check marks against frames, finish sidecars (_draft:false), add rows to docs/video/takes_ca20.md.
3. Commit by path: tools/video/takes/ca20/t08_wifi_choice.mjs t08n_wifi_choice.mjs t09_wifi_defend.mjs t10_zainab_wifi.mjs docs/video/takes_ca20.md (this handover with git add -f). Nothing is committed yet by this agent.
4. env-down :147 at the end (VIDEO_STATE_DIR as in HANDOVER 1).

GOTCHAS
- Machine is busy: other agents run ca0_proofs/playtest-session/ca03 proofs on :3456 and elsewhere. Use scratchpad ca20-takes/gate.sh (polls 60 s for no other run and load < 24) before every browser run. I ran one headless dry run (t08 first) while other chromes were up: my slip, not a capture.
- pkill -f was refused by the classifier; kill own PIDs only.
- Dry runner: scratchpad ca20-takes/dry.sh <take> [new-game args]; probe: ca20-takes/probe.sh.
- The 'player-sprite' mark in t10 reads cliffe_schreuders (no BE_SPRITE); not visible in chat shots.
