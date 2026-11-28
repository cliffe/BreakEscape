# ca12 takes (trailer pilot)

Recorded 2026-11-22, keyless :3447, display :147, `FOOTAGE_ROOT=$HOME/video-takes-local` (footage in `~/video-takes-local/ca12/takes`, outside the repo; not committed). 1920x1080 full frame, 30 fps, `--hide-hud --zoom-step 1`, `--music 0`. t10 dropped.

| take | trimmed s | drop % | A/V offset start/end ms | retakes | notes |
|---|---|---|---|---|---|
| t01_studio_wide | 12.94 | 0.66 | -78/-92 | 0 | |
| t02_two_rooms | 8.4 | 0.95 | -103/-90 | 0 | BE_SPRITE female_office_worker_v2 |
| t03_kiosk_strip | 11.0 | 0.25 | -43/-38 | 0 | |
| t04_osint_note | 11.0 | 0.77 | -73/-75 | 0 | |
| t05_pretext_card | 9.84 | 0.84 | -93/-93 | 0 | |
| t06_the_call | 23.5 | 0.39 | -97/-112 | 2 | D3 played in setup, unheard by the watcher; script now presses Approach in the take body. Pretext-card panel is on screen for the first moment (cut before frame:npc-portrait-up) |
| t07_flip | 24.3 | 0.38 | -93/-85 | 0 | player not the avatar (bust view) |
| t08_triage | 10.57 | 0.79 | -73/-70 | 0 | |
| t09_step_away | 54.94 | 0.18 | -85/-87 | 1 | BE_SPRITE; retake: the `--set` JSON must be passed without inner single quotes (run-take splits the flags unquoted) |
| t11_defend_queue | 15.97 | 0.19 | -52/-60 | 0 | 2026-11-22 recaptured after visitor-tag fix (rows tagged Visitor, heading VISITOR AT RECEPTION; old take in old_call_tags/; re-check CA12_T11_MASKS.md geometry); card1 5.64, courier click 7.45 / card2 8.35, colleague click 10.18 / card3 11.08, hover 12.30 to 15.1, end 15.5; `--set episode_e12_visitor_tailgater_state={"done":["brief","osint","write","flip"]}` (no inner quotes); no avatar; masks needed (real geometry in CA12_T11_MASKS.md); nothing pressed, no verdict on screen once masked |
| t12_tailgater_card | 18.27 | 0.32 | -103/-107 | 0 | 2026-11-22 recaptured after visitor-tag fix (old take in old_call_tags/); same `--set` as t11; Visitor card (09:12) open from 5.63 s (text readable at 1x), hold to 11.63 s, hover pass to 15.8 s, end 17.8 s; no masks (Cyber Aware), nothing pressed; "Let them in" shows a default highlight until the mouse moves |
| t13_lorna_flip | 10.34 | 0.8 | -77/-77 | 0 | no flags; setup plays the call, reloads (as t07). L1 bubble/subtitle from 2.69 s, audio 2.71 to 8.35 s (5.64 s); chat closed 8.87 s (L4 would start 0.5 s after L1, so it is never heard), last second is the studio wide (player and Lorna); no choice menu. Lead-in 0 to 2.69 s is the studio wide |
| t14_lorna_noblame | 16.7 | 0.53 | -110/-117 | 0 | `--set episode_e12_visitor_tailgater_state={"done":["brief","osint","write","flip","defend"]} --set episode_e12_visitor_tailgater_defend_complete=true` (kit_defend_done NOT set: it routes Lorna to the look-up recap). Her first line "That's the desk done..." plays 3.57 to 10.54 s, L5 audio 11.39 to 14.72 s (3.33 s), chat closed 15.23 s (the hub choice menu opens about 0.47 s after L5 ends), studio wide to 16.2 s. The lead-in before L5 is the tail of her first line (only 0.85 s gap); no verdict or debrief on screen |

Voice: every voiced line played (t06 D3/D2/D1, t07 L1); no 503s on the server. t06 shows the reply choice menu and "Last change" reason lines in the meter panel by design (script holds 1.1 s on the choices).


## Re-capture 24 Nov (visemes / Lorna facing)

Lorna's portrait sheets were mirrored (commit 0f9fb5843), so t13 and t14 were re-recorded 24 Nov on display :147, keyless :3456 (worktree b-ca-trailers-next, served `lorna_easton_visemes.png` md5 9bf2b324e7748ac655ba11c42f8939e4, identical to the commit's file), player `female_office_worker_v2`. Old files are in `~/video-takes-local/ca12/takes/pre_visemes_2411/`. **Lorna now faces LEFT on screen** (portrait on the right of the frame, turned towards the dialogue text and the player side; before she faced right, off screen). Checked in frames at 5 s (t13) and 12 s (t14). No verdict or debrief on screen. Same flags as the first capture (t13 none; t14 as in its row). Delta = new minus old.

| take | file | length | check | dropped % | A/V offset (ms) | marks (new, old, delta) |
|---|---|---|---|---|---|---|
| t13_lorna_flip | `t13_lorna_flip.trimmed.mkv` | 10.30 s (old 10.34) | pass, fullFrame | 0.27 | -12 / -18 | line-start/L1 2.65 (2.71, -0.06); frame:npc-portrait-up 2.71 (2.69); line-end 8.29 (8.35, -0.06); chat-closed 8.84 (8.87, -0.03); end 9.84. Speech by silencedetect 2.85 to 8.01. Essentially the same timing |
| t14_lorna_noblame | `t14_lorna_noblame.trimmed.mkv` | 21.77 s (old 16.70) | pass, fullFrame | 0.14 | -58 / -62 | first line "That's the desk done..." start 8.96 (3.56, **+5.39**), end 15.97 (10.54); L5 start 16.51 (11.39, +5.12), L5 end 19.75 (14.72, +5.03); chat-closed 20.30 (15.22, +5.08); end 21.30. Speech: first line 9.27 to 15.65, L5 16.58 to 19.42. Gap first line to L5 is 0.54 s (old 0.85). The lead-in is 5.4 s longer this time (the chat opened later), so the edit's in point for L5 moves by about +5.1 s |

In-game live proof (read-only `page.evaluate` at +0.4 s and +1.5 s into the line, via a temporary wrapper take, same server, same flags, not committed): `portraitRenderer.visemeSheet.image.src` = `http://127.0.0.1:3456/break_escape/assets/characters/lorna_easton_visemes.png`, natural size 896x128 (7 columns of 128 px); `ttsManager.lipSync.timeline` set (41 entries, `lipSync.text` equals the spoken line); `portraitRenderer.flipped` = true (engine flips per speaker, as the portrait convention says). Note: `visemeSheet` is a plain object `{image, frameSize, columns, columnFor}`, so the src is under `.image`.
Probe values for Lorna (t13): `npc` lorna_easton, src `.../lorna_easton_visemes.png`, 896x128, timeline 41 entries, flipped true. The engine flips per speaker, so the sheet orientation fixed in 0f9fb5843 decides which way she faces.


## R10 retakes (28 Nov)

Captured on display :151, keyless :3456 (worktree b-ca-trailers-next), `--hide-hud --zoom-step 1`, 1920x1080 full frame, 30 fps. **No BE_SPRITE** (CA0 ruling 1: it rewrites the shared demo avatar in the database), so the player is the default avatar (sprite `cliffe_schreuders`). Footage in `~/video-takes-local/ca12/takes/` (not committed). Sidecars finished (`_draft:false`).

| take | trimmed s | drop % | A/V offset start/end ms | check | notes |
|---|---|---|---|---|---|
| t11r_colleague_card | 11.13 | 0.75 | -77 / -87 | pass, fullFrame | game's own width (CA0 ruling 2); card 960x900 at x480,y20; marks: queue open 1.94, brief 3.33, list 4.90, card up (frame:card3) 5.86, card-clean 6.06, hover Let them in 6.76 / Turn away 7.54 / Check first 8.38, hold-check pass (4.81 s from card up), end 10.67 |
| t17r_kit_bag | 12.80 | 0.67 | -97 / -73 | pass, fullFrame | walk 1.76 to 3.11, kit dialog up 5.53 (840x519 at x540,y281), click Put it on 9.23, wear-confirmed 10.04, sprite cliffe_schreuders to male_telecom_v2 10.07, end 12.34. Toast "Added Authorisation letter to your notes" hidden (1 hit) |
| t12r_tailgater_card | 12.24 | 0.70 | -85 / -95 | pass, fullFrame | 520 px column, card 520x900 at x700,y20; card up 5.89, clean 6.00, hold-check pass (5.85 s vs 5.17 needed), end 11.74. Re-taken 28 Nov with the scrollbar fix (see below): the first capture's scrollbar finding is closed |
| t21r_flip_tailgated | 10.10 | 0.27 | -62 / -30 | pass, fullFrame | flip panel 520x186 at x700,y500 up 3.67, clean 3.82, hold 6.0 s (window 3.408 + 0.1 needed, pass), end 9.67; second line, tabs and Close hidden by design (frames at 4.0, 5.0, 6.5, 8.5 show heading and Continue only) |
| t14_lorna_noblame | 23.37 | 0.39 | -107 / -80 | pass, fullFrame | Skip hidden at source. Line 1 "That's the desk done..." 10.14 to 17.13, L5 "Nobody's in trouble..." 18.03 to 21.28 (3.25 s), chat closed 21.93, end 22.93. Portrait up 9.73. Lorna on the right, facing left. Replaces the 24 Nov take (marks +2 s later) |

Frames checked: t11r at 6.1 and 10.5 (heading over four buttons, "Check first" highlighted at 10.5), t17r at 6.0 (dialog) and 10.4 (hi-vis courier at the kit bag), t12r at 7.0, t21r at 4.0 to 8.5, t14 at 3.0 and 14.0 (the t14 3.0 frame is the studio wide before the portrait).

Voice: t14 both lines play (`tts-test.mjs`, game 14259 on :3456): Lorna line 1 200 audio/mpeg 7.06 s, L5 200 audio/mpeg 3.29 s, control line refused 403. t11r, t17r, t12r and t21r are silent shots (no voiced lines).

### Aspect fits (card in capture px, house integer zooms 0.5625 / 1.125 / 1.6875, 16 px margin means width at most 1048 in 1080)

| take | native card | 16:9 (1.0) | 9:16 (1080x1920) | 1:1 (1080x1080) |
|---|---|---|---|---|
| t11r | 960x900 | fits (margin 90 top and bottom) | 0.5625 only: 540x506. 1.125 gives 1080 wide, no margin | 0.5625: 540x506 |
| t17r | 840x519 | fits | 1.125: 945x584 (margin 67 each side) | 1.125: 945x584 |
| t12r | 520x900 | fits | 1.6875: 878x1519 (margin 101 each side) | 1.125: 585x1012 (height margin 34) |
| t21r | 520x186 | fits | 1.6875: 878x314 | 1.6875: 878x314 |
| t14 | full frame chat | fits | crop the right half (Lorna and subtitle) at 1.125, 960 wide | same crop |

### CA0 rulings (28 Nov)

1. t11r: the game's own width (960) is the capture. The 520 column squeezes the verdict buttons to 48 px wide and clips the hints (same as ca20 t09n), so it is not used. For 9:16 and 1:1 crop the card from this take: the card is 960 px wide natively and 1.125 would need 1080, so **0.5625 is the only house zoom with a 16 px margin** (540 px wide, small: the 16 px button text becomes 9 px). If a larger card is wanted in 9:16, the 1.125 crop touches both edges (0 margin) and the border art would clip; ask the edit stage to accept that or to use 16:9 for this card.
2. t17r (not t11r) is the one shot where the default avatar shows. The player is `cliffe_schreuders` until "Put it on", then `male_telecom_v2`: the frame at 10.4 shows a yellow hi-vis jacket and dark cap, which reads as a courier. Before the click the default avatar is a small figure at the kit bag; it reads as a generic player, not a courier or visitor.
3. t11r (CA0, 28 Nov): 9:16 does not show the whole t11r card. At edit time, crop the button area at 1.125 or use t12r in its place. (0.5625 makes the button text about 9 px, too small for 9:16.) t11r is not re-taken.

### Job C captures (28 Nov): t22, t24 pass; t23 failed

| take | trimmed s | drop % | A/V offset ms | check | notes |
|---|---|---|---|---|---|
| t22_door_holds | 42.47 | 0.22 | -93 / -83 | pass, fullFrame | static studio door. The usable pass is at the start: topic window in 1.32, out 6.78; Jun through 2.15, door shut 5.16 (margin 1.62 s, needs 0.5). The script's own window-check reads the second cycle (shut 40.09) and reports a false fail; ignore it. Tail 8 to 42 s waits on a second Jun pass, cut at edit time. Jun bark hidden (jun-barks empty). Courier (hi-vis) waits at the desk end, 261 px from the reader |
| t24_studio_door | 21.14 | 0.43 | -108 / -80 | pass, fullFrame | portrait chat opens 5.81, pick "Reception's just through there" 10.47, Camila reply 12.30 to 14.24, chat-closed 14.59 (use as the end; the tail to 20.7 is Delphine's toast and spare). Warn "Camila never became hidden within 6 s" is in the tail, irrelevant |
| t23_tailgate | 32.94 | 0.09 | -43 / -48 | pass, fullFrame | Captured 28 Nov (game 14303 dry, real). Waits for Jun's next pass: gate opens 20.1, courier follows, room_entered:training_room (E) 26.5, courier x 223 y 56. NOTE: Yusuf's "Delivery? Studio's straight through." (on 26.5, off 31.8, 5.3 s) and Jun's "Morning, Yusuf." are BANNERS in the game's own subtitle lane (npc-barks routeBark: bubble only when the NPC is in the player's room), not world bubbles; M11 bubble metrics do not apply. Banner box 1080 wide, text 18 px source at 1:1 screen. 0 to 20 s is idle waiting, cut at edit time (hook_in 23.0 and tailgate_in 22.9 marks are from E) |

TTS (t24, from the tts-status marks): Camila "Hi, I'm Camila..." 200, Camila "Oh, of course. I'll do that." 200, Delphine "Pop your name in the book..." 200. Frames viewed: contact sheet, 0.8 and 14.8 s; t22 at 0.4 to 6.7 and 33.5 to 40.8 s.

Aspect fits: t22 and t24 are static full frames: 16:9 fits; 9:16 and 1:1 need a crop at edit time (t22: the door and reader column around x700-1100; t24: the portrait chat is full frame, so crop to the speaker at 1.125, and the studio wide to the Camila/learner area).

Avatar (default `cliffe_schreuders`, bearded man, glasses, brown blazer): in t24 he is the staff member answering Camila, not the visitor. World view 0 to 3.3 s and 14.0 to 20.7 s (small figure beside Camila at the chairs, frame 0.8 s and 14.8 s); his bust shows as speaker "playtest" at about 9.7 to 11.8 s. He reads as office staff, which fits the role. In t23 the player is the courier after Put it on (male_telecom_v2: yellow hi-vis, dark cap), which reads as a courier (frame 25 s of the failed take, and the t22 lobby corner); t22 shows the same hi-vis figure waiting bottom right the whole take.

### t23 diagnosis (28 Nov); resolved: captured, banner accepted (CA0)

Cause of the failed capture: not Jun. The player body sits low in the sprite, so at the old target y of 84 (and at the 69 to 94 the nudges wandered over) the courier pressed against the wall beside the door tile (blocked.left true, x stuck at 361) while the gate was open and bodyOff true. Jun passes at y 53 to 54. Fix in `t23_tailgate.mjs` (take only): the up leg now targets the gate's own cy minus 26 (cy 80, so y 54), read from `window.doorGates` at run time; the nudge loop repeats up and left for up to 30 s across gate cycles; gate holdMs 6000 kept; a `gate-state` sampler (open, bodyOff, player blocked flags, every 0.7 s) logs the door while he walks. Dry 3 (game 14302): gate opened 1.37 s, room_entered:training_room at 4.46 s (E logged, courier at x 220, y 53), frames viewed (at-door and E).

Still failing in dry: "Yusuf's bubble was never visible". The line does fire at E (screenshot 05_E), but as a bark banner ("Yusuf Demir: Delivery? Studio's straight through.", the speech lane above the caption), not a world bubble. `routeBark` (npc-barks.js) gives a bubble only when the NPC's room equals the player's room; Yusuf stays in the lobby while the courier is in the studio, so it routes to the banner. The script's bubble watcher (npcWorldBubbles) never sees it, and the M11 text-height numbers cannot be read from a bubble. Jun's "Morning, Yusuf." is also a banner at 2 to 5 s. Not changed (take scripts only, no scenario edits). CA0 decision (28 Nov): accept the banner, scenario untouched. The script now reads the banner DOM node (`#npc-speech-container .npc-bark`) for text, box, on and off marks (`banner-on:<who>`, `banner-off:<who>`). Dry 4 (game 14303) passed, real capture passed (drop 0.09%). Earlier options, now moot: either accept the banner as the subtitle (change the script to read the banner DOM node for on-time and text size, drop the bubble requirement) or put Yusuf in the studio, which is a scenario change and needs CA0's say. Then one real capture. The failed real take's earlier footage was not trimmed.

### t12r scrollbar fix (28 Nov)

The 520 px narrow version showed a thin horizontal scrollbar under the right pane. Fix, as ca20 t08n: `.mail-client *, .triage-client * { overflow-x: hidden !important; }` added to the COLUMN style in the take script only. Re-taken in job F: check pass, fullFrame, drop 0.7%, offStart -73 / offEnd -93 ms, trim `$HOME/video-takes-local/ca12/takes/t12r_tailgater_card.trimmed.mkv`, 12.2 s. CA0 checked the frame at 7.0 s: the scrollbar is gone.
