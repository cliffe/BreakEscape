# takes_ca20 handover (28 Nov, context guard at ~150k)

DONE
- Env: display :147 up (env-up.sh 147, VIDEO_STATE_DIR=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20-takes, pids in /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20-takes/env-147.pids). Leave up for the next take; stop with tools/video/capture/env-down.sh 147 (VIDEO_STATE_DIR same). Run line that worked (plain relative path, env prefix):
  VIDEO_STATE_DIR=/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20-takes FOOTAGE_ROOT=/home/cliffe/video-takes-local BE_DISPLAY=147 BE_PORT=3456 NODE_PATH=<main repo>/node_modules BREAK_ESCAPE_STANDALONE=true nice -n 19 tools/video/takes/run-take.sh ca20 <take> "<new-game flags>" "--hide-hud --zoom-step 1"
- t10_zainab_wifi recorded and checked (first attempt pass). Results and two findings are in docs/video/takes_ca20.md (new section at the end).
- t09_wifi_defend.mjs and t09n_wifi_defend.mjs written (d1339b035) and dry-run once (game 14203, ok). Edited after the dry run (address text transparent, focus outline off, tarrowby check) and NOT re-dry-run.
- Dry runner: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20-takes/dry.sh <take> [new-game args] (load gate, new game on :3456, _dry.mjs; output /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20-takes/dry_<take>/ with .dry.json and PNGs).

OPEN
1. Re-dry-run t09 (seed: --set 'episode_e20_remote_and_mobile_working_state={"done":["brief","mistake","flip"]}' --set kit_quiet=true). Check: fake card address text invisible but "Not secure" and bar kept; yellow heading outline gone on hotel/fake/genuine; hotel card shows both network rows plus "Already selected for you"; card-lines has no tarrowby/exercise. Then record t09 and t09n (t09n also needs a dry run; narrow = .mail-client capped 560).
2. t08_wifi_choice and t08n_wifi_choice: scripts NOT written (spec: r8 script "New takes", copy t03_choices_reveal.mjs; hide option list, counter, "What do you do?" label, Next button via opacity 0; t08n narrows the choices panel to 520; hold 10.8 s then unsafe option only: unpicked 3.0 s, pick, 2.5 s picked; then the montage with the cafe_wifi card alone, hold 7.3 s). Selectors unverified: log boxes. Dry-run first.
3. Finish t10 sidecar (t10_zainab_wifi.take.json: title, description, characters [Zainab Hussain], shot_type, spoiler, quality.status, highlights, _draft:false). Contact sheet for t10: ~/video-takes-local/ca20/takes/t10_zainab_wifi.contact.jpg.
4. CA0 to rule: (a) line 4 hold at 9.10 s not 9.19 (tail 0.72 s of picture, rest frozen); (b) 9:16 cy 0.514815 (window y 76..1036) because the head top is y 84 in the real take; (c) t08/t09 scope accepted as part of this task.
5. t10 check PNGs: /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca20-takes/t10/ (bars.png, fs.png, h916.png, full_*.png).

GOTCHAS
- No .claude/settings.local.json exists in this worktree, but env-up.sh and run-take.sh ran without a refusal.
- BE_SPRITE not used (brief): player is the hooded default; invisible in chat shots.
- Display :97 is in use by someone else; :147 is mine.
