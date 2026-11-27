# Take prep: ca20 and ca12 (27 Nov). NO capture was run. HANDOVER at ~150k tokens: ca20 done, ca12 only t21r done.

Setup used: keyless server :3456, node with NODE_PATH=/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/node_modules (the worktree has no node_modules; without it _dry.mjs fails on `playwright`).
Game per dry run: `PLAYTEST_PORT=3456 BREAK_ESCAPE_STANDALONE=true tools/playtest/new-game.sh <scenario id> [--set k=v ...]` then
`BE_DRY=1 BE_SPRITE=female_office_worker_v2 node tools/video/takes/<ep>/_dry.mjs <take.mjs> http://127.0.0.1:3456/break_escape/games/<id> <outdir> --hide-hud --zoom-step 1`.
Screenshots (scratchpad): /tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/tp/{ca20,ca20b,t21r}/ (dry screenshots are async, so a 'frame:' PNG can be taken a few hundred ms late).

Commits (all on video/ca-trailers-15-01): db8119cab ca20 t10_zainab_wifi + tools/video/takes/ca20/_dry.mjs; b28f5dd76 t10 logs bar text at window_out; 0ee0be406 ca12 t21r_flip_tailgated.

## ca20 t10_zainab_wifi (new): script tools/video/takes/ca20/t10_zainab_wifi.mjs (b28f5dd76). Dry run OK twice (games 13941, 13950), TTS 200 audio/mpeg.
Audio figures below are from the CACHED clip e961b33f (the game plays this same file), not from a take's audio: a take-audio silencedetect is "needs capture".
| Measure | Value | Verdict |
|---|---|---|
| Clause "a password..." in cached clip (silencedetect -40 dB) | clause_start 5.793 s, clause_end 8.396 s (clip 8.688 s); silence before it 5.516-5.793 = 0.277 s | gap >= 0.2: PASS (clip); take audio: needs capture |
| clause length | 2.603 s <= 2.92 | PASS (clip) |
| Bar (class person-chat-dialogue-text), 16:9 source | x 360..1308 text (948 px wide, 2 lines, y 955..1034), box 1000x90 at (360,950); font 30 px GNF; caption panel x0..1920, y 900..1060 | |
| 16:9 (x 0..1920) | text whole | PASS: drop burned caption and mask |
| 1:1 (x 795..1875 at cx 0.680208) | text x 360..1308 not inside (left 435 px outside) | FAIL: keep burned caption and the y 890-1080 mask |
| 9:16 (x 1066..1606) | text 948 px in a 540 px window | FAIL: keep burned caption and mask |
| Zainab at 9:16 (y 120..1080) | hijab top is at y ~92 (teal pixels from y 92), figure x ~1110..1640, head x 1256..1447 | FAIL on y: window y 120 cuts about 28 px of her head top. Suggest cy 0.5278 (window y 90..1050); bar text still inside (to y 1034). Right arm is cut by x 1606 either way |
| Corner chip box | an edit overlay, not in the game | needs render |
| Skip button | "Skip [SPACE]" is in frame at x 1383..1557, y 977..1037, inside the 9:16 and 1:1 windows | NEW FINDING: a game UI button in the shot; CA0 to decide mask/hide |
| **Line 4 overlap (new finding)** | Line 4 ("I'll walk you through two days...") auto-advances: its subtitle replaces line 3 in the bar at l3_start + 9.22 s (dry 1) / 9.22 s (dry 2); its audio onset is +0.234 s later (9.45 s). window_out = clause_start - 0.2 + 3.929 = 9.522 s from l3_start (6-beat window). Bar-at-window_out logged: shows "I'll walk you through two days..." | FAIL: last 0.31 s of the window shows line 4's subtitle and 0.07 s of its voice. Clause end + 0.8 s tail (M17) = 9.196 s, 0.02 s before line 4's subtitle, so a 0.8 s tail leaves no margin; the 1.129 s tail is not possible without line 4. CA0 to choose: shorten the window to about 3.6 s (out 9.19), or accept the fallback |
| l3 audio end event | l3 voice end at l3_start + 8.64..8.67 s (clip 8.688 incl. 0.29 s tail silence) | info |

## ca20 v22/v23/v25/v26/v27 stops (silencedetect -40 dB, d 0.12, on the clip files ~/video-takes-local/ca20/vo/Sulafat_v2/trim/vNN.mp3; these are the narrator files used in the edit, so it is a file measurement, not a capture)
Clip starts are from the r8 script table; second-sentence start = silence_end.
| Line | Stop in clip (s) | Second sentence starts at (clip) | Edit time (clip start + onset) | Verdict |
|---|---|---|---|---|
| v22 | 1.597-2.283 (0.686) | 2.283 | 20.502 + 2.283 = 22.785 s | stop ends at 22.785 <= 22.922 (the pick on beat 35): PASS. "You sign in." on screen 22.785 to 24.886 = 2.10 s. (A second short gap 3.019-3.278 is the tail.) |
| v23 | 1.636-2.127 (0.491) | 2.127 | 25.086 + 2.127 = 27.213 s | measured; second caption 27.213 to 31.435 = 4.22 s |
| v25 | 2.298-2.780 (0.482) | 2.780 | 34.910 + 2.780 = 37.690 s | measured; second caption 37.690 to 43.223 = 5.53 s |
| v26 | 2.742-3.187 (0.445); file also has 0.18 s leading silence | 3.187 | 43.423 + 3.187 = 46.610 s | measured; second caption 46.610 to 48.463 = 1.85 s |
| v27 | 2.819-3.378 (0.559; two segments split by 0.4 ms) | 3.378 | 48.663 + 3.378 = 52.041 s | measured; second caption 52.041 to 54.357 = 2.32 s |
All five have a measured second-cue start. Audio "listen" checks: needs capture.

## ca12 rows
| Item | Script / hash | Dry run | Result |
|---|---|---|---|
| t21r_flip_tailgated (flip) | tools/video/takes/ca12/t21r_flip_tailgated.mjs, 0ee0be406 | OK (game 13953) | Heading "In behind a member of staff": computed font 32 px (>=16 PASS), rect x716 y516 w488 h40 in a 520 px column (x 700..1220). Second line p.aw-defender-line 16 px (hidden, visibility). Tab strip = li.aw-step "5 Defend" and "6 Debrief" only (x 1008..1212, y 460) hidden; **tabs 1 to 4 of the strip were not looked at: open the PNG scratchpad/tp/t21r/t21r_flip_tailgated_02_flip_clean.png and check no "1 Brief".."4" steps remain**. "Close with X" = span.epr-kiosk-hint hidden. hide-check: door/defend/debrief/closeX text all absent. Hold from frame:flip-up 6.02 s >= 3.508 s: PASS. |
| t12r_tailgater_card (same_trick) | NOT WRITTEN | | Spec: ca12 r10 line 343: as t12_tailgater_card.mjs, 520 px column, hide "0 of 6 sorted", the team badge, four verdict buttons (visibility hidden), hold 5.8 s, pointer off panel, marks card-rect, frame:card-tailgater, hidden, computed font of heading and two lines. Window 4.771 s from in = frame:card-tailgater + 0.3, so hold must be >= 5.171 s from the in. Pass: font >= 16 px, no font rule. Copy t21r's structure (hideText, rectOf, hold-check) |
| t23_tailgate (new) | NOT WRITTEN | | Spec: r10 lines 337 and 216: lobby entry state (brief+osint done, hi-vis from kit bag, desk conversation played in setup via t06w steps), Jun's second loop, courier walks through the held door; leave Yusuf's bubble visible, hide Jun's; log bubble box, text height, on-time from line-start to bubble removal; per aspect (16:9 960x540, 9:16 and 1:1 540 wide at scale 2/1.125/2): whole line, up >= 1.5 s, text >= 16 px source at scale 2. Hide toasts matching /first layer/ and /held door beat both/ via MutationObserver. Needs BE_SPRITE=female_office_worker_v2 |
| t14_lorna_noblame, t24_studio_door (door_reply) | t24 NOT WRITTEN; t14 exists (tools/video/takes/ca12/t14_lorna_noblame.mjs, take file in ~/video-takes-local/ca12/takes) | not run | Still to do: Lorna frame 496 (16.533 s) vs 495 on the existing trimmed take via ffmpeg (no capture needed); 9:16 bar width vs x 1060..1600; head at cy 600 (window y 120..1080: use the same teal/pixel check as ca20: ca20's finding that y 120 can cut a head top applies); t24 door_reply per r10 lines 347-366 (large scene: write the dry run first) |
| ca12 close stills (ca.timing) | | | needs render (Remotion edit list) |
| t21r / t12r window holds | t21r PASS (above); t12r open | | |

## Open for the next agent
1. Look at t21r_flip_clean PNG (tabs 1-4).
2. Write and dry-run t12r, t23, t24; analyse t14's existing take frames 495/496 and bar box; record rows here; commit each script before its dry run.
3. Assumptions: the worktree's `_dry.mjs` is episode-agnostic (copied to ca20 with only the comment renamed); I did silencedetect on cached clip files and narrator clip files because that is file analysis, not a capture; the corner chip is an edit overlay so it is "needs render"; the bar at window_out showing line 4 came from my own bar-text readback (class person-chat-dialogue-text), run twice.

## CA0 rulings on the ca20 t10 findings (27 Nov)
- **Line 4 overlap:** keep the 6-beat window (3.929 s; 5 beats leaves a tail under 0.8 s, which breaks M17). In the edit, hold the frame at window time 9.19 s (just before line 4's subtitle) for the last 0.33 s, and fade the take audio out by 9.19 s. Tail stays 1.124 s to the cut. Record the hold frame time as a mark in t10.
- **Zainab at 9:16:** move the 9:16 centre to cy 0.528 (or whatever gives at least 8 px above her head), provided the subtitle bar region and the corner chip box still fit inside the window; if they don't, keep 0.5556 and say so.
- **Skip button:** hide it in the take (HUD CSS, as the other takes hide HUD), not with a mask. Check that the CSS hides "Skip [SPACE]" and leaves the subtitle bar.
- These go into the ca20 trailer script (r8) after the measurements are complete, in one CA0 edit.
