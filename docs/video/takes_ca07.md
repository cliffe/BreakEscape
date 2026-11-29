# ca07 takes (Cloned voices, Brightwell Foods): scripts and dry runs, 23 Nov

Six scripts in `tools/video/takes/ca07/` (`_ca07.mjs` holds the shared helpers and the hide/narrow CSS; kiosk, bubble and subtitle helpers come from `../ca05/_ca05.mjs`). Scenario folder `ca07_voice_ceo` (the `_defend` twin is not used). Dry-run only so far (headless, no capture, keyless server on :3452, worktree b-ca-trailers-next, player shows `female_hacker_hood_v2` because BE_SPRITE is not set in dry runs; the recording sets `BE_SPRITE=female_office_worker_v2`). Nothing recorded yet.

Step-away flags (t01), `kit_quiet=true` is needed: G1's mapping is gated on it and `--set` does not fire the mapping that sets it:
`--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip","defend"]} --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true` (keep the percent under 85: 85 and over sets `kit_caught`).

Defend flags (t03, t04, t04b): `--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip"]} --set phish_ceo_voice_target_attempts=1` (the kiosk opens on the Defend panel; Agnieszka's first line is A1 only when the attempts global is above 0 and defend is not done).

t02 and t02b: fresh game, no flags.

Pass `--set` as separate words in the run-take command line (the JSON value has no spaces).

| take | entry state | actions | marks to log | used by | hides and hazards |
|---|---|---|---|---|---|
| t01_graham_call | step-away flags | open the kiosk (opens on "Before the debrief"), press `Look up`; never click in the room, never open the chat or examine the PC; hold to G2 end + 0.4 s (the ask is a world bubble, no menu appears) | look_up, bubble-start/end (text), bark1_start, bark2_start, bark2_end, audio-start/end per NPC, tts (status, bytes, content-length), end | hook (G1), office (G2) | World bubbles, not person-chat. Barks from the same NPC queue: G2 waits for G1 to finish. The bubble for G1 stays up until G2 starts. Graham sits at his desk (seated frame), the bubble is above him. The kit's ask opens no chat in the take; do not click or the choice menu ("Hang up" / "Go ahead", 45 s timer) opens |
| t02_attack_run | none | kiosk Start, `Open the browser`: note Ravinder on Leadership, Friendface, his profile, note the Leeds post, Our team (Tom noted), Finance update (payment noted), close; mail client, Compose, From slots (name, address), Pretext set with the drop-down closed, payment slot, Send, result panel, close the mail client about 4.4 s after Send; never press Continue, never open Tom's reply | start, browser-open, note-ceo, ff-open, ff-profile, note-post, note-tom, note-payment, browser-closed, mail-open, compose, slot1, slot2, pretext-set, slot3, redflags:n, build-held, send, landed, landed-held, mail-closed, flip-up, flip-held, end | research, build, lands, flip | CSS hides (ATTACK_HIDE): Red flags list, sub line, advice line and clean line (the counter box and number stay), the Ask row text ("keep it between us"), the result panel's Advisory line (it quotes the ask), the flip body under the heading. The script throws if "keep it between us" is visible at the build or landed marks. The closed pretext drop-down shows "I need the supplier payment due this week pushed through today while I'm off-site. It's signed off at my end, ..." (accepted: the drop-down is closed and the text is cut off). The result panel still shows "Their reply is on its way" and "In real life a reply to this would land in Ravinder Sandhu's own inbox": crop or accept |
| t02b_attack_run_narrow | none | t02_attack_run with NARROW_MAIL and NARROW_BROWSER (560 px) | same as t02 | 9:16 and 1:1 cuts of research, build, lands | Browser frame is `.osint-browser-game-container` (1100 px; `.ob-root` is the content inside it); narrowed to 560 px with `min-width: 0` and `max-width: 100%` on its children it stacks cleanly (site tabs, Friendface profile and post fit, noted banner visible). The mail client narrows with the ca05 recipe; the mail toolbar needs `flex-wrap` (otherwise the Compose button hangs outside the frame at the top right) and the X and `.se-overlay-close` are hidden (the X is placed against the 960 px frame and floats outside the 560 px one). The script closes with `bridge.minigame.close()`, so hiding the X changes nothing |
| t03_agnieszka_flip | defend flags | walk to Agnieszka (key legs), interact; A1 plays, the script stops and closes the chat before the menu; never opens the kiosk | start-hold, player-sprite, walk-start, leg:*, walk-end, talk, frame:npc-portrait-up, a1-subtitle-start, a1-audio-start, a1-audio-end, tts, chat-closed, end | agnieszka_flip | The script throws if the first line is not A1. The person-chat shows the full A1 text on screen from the start (both sentences), so the cut at +2.80 s into the audio still has sentence one on screen: frame it as audio only, or accept. The black background is the chat view with no room background in the headless run: look again in the real capture |
| t04_finance_line | defend flags | kiosk, `Open the voicemail`, Start. Run A (`CA07_LIST_ONLY=1`): hold the five-row list 8 s, open nothing. Run B (default): hold the list 3.5 s, click the genuine Ravinder 13:05 voicemail row, hold the card 5.5 s; press nothing | kiosk-open, defend-panel (buttons), intro, list (rows), row_open (cloned false), card-held, list-held, end | topic (run A), triage (run B) | Transcript hidden by CSS (`.tri-transcript` and `.tri-call-transcript`, plus a wildcard on "transcript"; the "Transcript" heading stays, the body is empty). The tally badge and the "Phish stopped for the team" text are hidden. The cloned row (07700 900771) and the "Need this paid today" email are never opened. The card shows the four verb buttons (Trust, Report, Delete, Verify) unpressed |
| t04b_finance_line_narrow | defend flags | t04 with NARROW_MAIL | same as t04 | 9:16 and 1:1 cuts of topic and triage | Stacks as list over card; all five rows fit, the card with the waveform and the four verb buttons fits. A faint empty box sits at the top right of the header (the old close-box position): crop or ignore |

## Dry-run results (23 Nov)

**t01_graham_call** (game 12393). G1 bubble at look_up + 1.59 s (look_up 3.35, bubble 4.94), audio start +1.81 s, ends +4.50 s (clip 2.68 s, not the 2.74 s the script assumed; the fixed 3.34 s hook window becomes G1 start - 0.3 to G1 end + 0.3 = 3.28 s). POST /tts 200, `audio/mpeg`, content-length 22773. G1's bubble stays up until G2 begins (bubble end at +6.75 s). G2 bubble at +7.13 s (10.48), clip 6.76 s, audio ends +13.87 s, bubble clears at about +15.0 s (18.35). POST /tts 200, content-length 55941. The ask bark is a world bubble (no person-chat, no person-chat-opened mark, no menu in the take); at the end `kit_ca07_asked=true` and `call_choice` is empty. Same-NPC barks queue (G2 starts 5.5 s after G1 as planned). Office in-point = G2 audio start - 2.1 s. Frames checked: Graham seated at his desk, bubble above him, Agnieszka and Brightwell room visible, no "playtest" portrait, no HUD.

**t02_attack_run** (fresh game). Ran clean after two script fixes (below). Marks, seconds from take start (run to run within about 1 s; the first two runs were within 0.5 s of this):

| mark | t | | mark | t |
|---|---|---|---|---|
| start | 3.6 | | compose | 23.3 (redflags 4) |
| browser-open | 5.1 | | slot1 (sender name) | 27.0 |
| note-ceo | 7.3 | | slot2 (address) | 30.2 (redflags 3) |
| ff-open | 8.9 | | pretext-set | 31.8 (redflags 4) |
| ff-profile | 10.2 | | slot3 (payment) | 34.9 (redflags 3) |
| note-post | 11.5 | | build-held | 37.1 |
| note-tom | 15.9 | | send | 37.8 |
| note-payment | 18.8 | | landed | 37.8 (2 to 4 ms after Send) |
| browser-closed | 20.1 | | landed-held | 40.8 |
| mail-open | 21.1 | | mail-closed | 42.3 (4.46 s after Send) |
| | | | flip-up | 42.3, flip-held 44.8, end 44.8 |

Research: note-ceo to note-post is 4.3 s (the script plan said about 3.5 s: cut at note-ceo + 3.5 s lands on the Friendface profile before the post is noted, so the v3b line "His post says he's in Leeds all week" has its picture at +4.3 s; cut there instead). Red flags counter: 4 on opening, 3 after the address (the From line forged flag drops out), 4 after the pretext, 3 after the payment slot; slot options were single entries ("Ravinder Sandhu", "ravinder.sandhu@brightwellfoods.example", "the supplier payment due this week"). The result panel appears at the moment of Send (no delay), so "Send click" and "He would take the call" are within 0.1 s. Tom's reply did not show before the close (no reply-seen mark). Hides proven in the frames: the Ask row empty, the Red flags box shows only the heading and the number, the result panel shows three green ticks and no Advisory line, the flip screen shows the Security Awareness frame, strip (Brief, Research, Write ticked, 4 Your message) and the heading "Now it lands on you" with nothing under it.

Script fixes made (in `_ca07.mjs`, committed with this doc): the Red flags line is `.mail-redflag-advice` (and `.mail-redflag-clean`), not only `.mail-redflag-list`; the result panel's Advisory (`.mail-checklist-advisory`) quotes "keep it between us" and had to be hidden (the first run tripped the script's own check).

**t02b_attack_run_narrow** (fresh game). Same marks as t02 (within 0.5 s). Browser narrowed to 560 px stacks cleanly with `NARROW_BROWSER` (new constant, wired into t02's narrow path); mail narrowed 560 px with the toolbar wrapped. Frames checked: Friendface profile with the noted post, composer with all slots filled (Ask empty, counter only), result panel (no Advisory), no stray close controls after the fix.

**t03_agnieszka_flip** (defend flags). A1 is the first line (walk 1.5 to 2.4 s, line starts 8.79 s, the first `interact` attempt reported `no-effect-confirmed` but the chat had opened: harmless). Audio 8.79 to 18.36 s (9.57 s). POST /tts 200, `audio/mpeg`, content-length 77181. In-point 2.80 s into the audio (a1-audio-start + 2.80 = 11.59 in the dry run). Sentence-2 subtitle mark is logged at the same time as sentence 1 (the whole text is on screen at once). The chat is closed at 18.8 s, before any menu, and the take ends at 19.8 s. Frame: Agnieszka's portrait on the right, name and the full A1 text, Skip button; no kiosk.

**t04_finance_line** (defend flags). Launch button is "Open the voicemail" (the panel has only the X and that button). After Start: five rows, "0 of 5 sorted": Ravinder Sandhu 13:05 Voicemail (0:24); 07700 900771 (not in your contacts) 14:48 Voicemail (0:38); Lindiwe Mokoena 15:20 Voicemail (0:31); Ravinder Sandhu 15:31 "Need this paid today"; Adaeze Okafor 15:44 "Marsh End Eggs: new bank details (confirmed by phone)". Run A (list only): kiosk-open 2.3, defend-panel 3.5, intro 5.7, list 6.9, held to 14.9 (8 s). Run B: row_open 11.1 (`cloned: false`), card at 12.6, card-held 16.6, end 16.6. The row selector was tightened to `/Ravinder Sandhu.*13:05.*Voicemail/i` (the old pattern matched the 15:31 email row too). The card is "VOICEMAIL / Ravinder Sandhu / Ravinder (mobile), in your contacts, 13:05, 0:24" with the waveform and an empty transcript area; the genuine card only. Verdict buttons are visible and untouched.

**t04b_finance_line_narrow** (defend flags). Same marks as t04 run B (within 0.1 s); list and card stack in the 560 px frame, five rows and the four verb buttons fit.

## Take plan changes

- Hook window: G1 clip is 2.68 s, so 3.28 s (not 3.34 s) if the window is G1 start - 0.3 to G1 end + 0.3.
- Research cut: note-ceo to note-post is 4.3 s, not about 3.5 s.
- Agnieszka's A1 clip is 9.57 s in the capture (the script doc says 9.62 s); the sentence-2 audio window 3.00 to 9.23 s assumes the cached clip, re-check against the real take.
- The result panel's "Their reply is on its way" and "In real life ..." lines stay on screen (they are not tells); the Advisory line is hidden.
- No game change needed for any take. Run the real capture with the BE_SPRITE avatar and re-check the t03 background and the t02b narrow frames at 1x.

## Recorded results (23 Nov)

Recorded on display 147 and a keyless server on :3456 (worktree b-ca-trailers-next), player `female_office_worker_v2` (`player-sprite` mark in every take; blonde office worker in frame in t01 to t03). All seven passed `check-take.mjs` first time (both slates found, `fullFrame` true, no problems, constant A/V offset corrected). No retakes. Files in `$HOME/video-takes-local/ca07/takes/` (`<take>.trimmed.mkv`, `.trimmed.markers.json`, `.check.json`, `.contact.jpg`). The two t04 runs are named `t04_finance_line.listonly.*` (run A, `CA07_LIST_ONLY=1`) and `t04_finance_line.*` (run B, card); the paths inside `t04_finance_line.listonly.*.json` still say `t04_finance_line.trimmed.mkv`. Times are trimmed-file seconds. Speech bounds are silencedetect at -40 dB on the trimmed audio (0.15 s minimum gap): they sit 0.2 to 0.3 s after the `audio-start` marks and the bubble marks, and the `audio-end` marks run 0.4 s late (they include the clip's tail).

| take | file | length | drop % | key marks and speech bounds | checked against frames / notes |
|---|---|---|---|---|---|
| t01_graham_call | t01_graham_call.trimmed.mkv | 19.97 | 0.45 | look_up 3.92; G1 bubble 5.54 to 10.69; **G1 speech 6.24 to 8.43**; G2 bubble 11.08 to 18.91; **G2 speech 11.59 to 17.74** (pauses at 12.73, 13.16, 15.29, 16.73); tts 200 audio/mpeg, content-length 22773 and 55941; end 19.44 | Hook in = 5.94 (G1 speech - 0.3), out 8.73: 2.8 s of speech plus margin (the 3.28 s window planned from the bubble marks is G1 bubble start to bubble end + 0.3, measure from speech instead). Office in-point = G2 speech start - 2.1 = 9.49, out about 18.0. G2 bubble opens (11.08) after G1 speech ended (8.43) and G1's bubble closed (10.69): no overlap. **"!" ask cue appears at about 18.9 to 19.0 (when G2's bubble clears) and stays to the end: cut out before 18.5.** The kiosk panel "Before the debrief" is on screen 0.9 to 3.9: in-point must be after 4.0. Graham seated, bubble above him, no HUD, no "playtest" portrait, no menu. Contact sheet read |
| t02_attack_run | t02_attack_run.trimmed.mkv | 48.54 | 0.20 | start 4.26, browser-open 5.85, note-ceo 8.12, ff-open 9.99, ff-profile 11.33, note-post 12.84 (note-ceo to note-post 4.7), note-tom 17.66, note-payment 20.90, browser-closed 22.30, mail-open 23.44, compose 25.70 (redflags 4), slot1 29.61, slot2 32.91 (3), pretext-set 34.63 (4), slot3 37.98 (3), build-held 40.24, **send 41.09, landed 41.16**, landed-held 44.16, mail-closed 45.60, **flip-up: panel on screen at 45.40** (mark 45.61), end 48.11 | Intro panels on screen 0.9 to 5.4 (two: briefing 0.9 to 3.9, "Look around" 3.9 to 5.4) and "Write" panel 21.5 to 23.0: in-points after those. Hides held (checked at 40.5 and 43 s at full size): Ask row empty, Red flags box shows only heading and number, result panel has no Advisory line and shows "Their reply is on its way" and the "In real life ..." line. **Flip stepped at 30 fps from 44.4 to 45.6: the result panel goes straight to the "Now it lands on you" card with nothing under the heading; no debrief or verdict panel flashes.** Tom's reply not seen. Contact sheet read |
| t02b_attack_run_narrow | t02b_attack_run_narrow.trimmed.mkv | 46.10 | 0.07 | start 3.93, browser-open 5.45, note-ceo 7.64, ff-open 9.30, ff-profile 10.55, note-post 12.01, note-tom 16.42, note-payment 19.35, browser-closed 20.61, mail-open 21.63, compose 23.76, slot1 27.48, slot2 30.60, pretext-set 32.29, slot3 35.46, build-held 37.73, **send 38.55, landed 38.56**, landed-held 41.56, mail-closed 43.11, **flip-up: panel on screen at about 42.9** (mark 43.14), end 45.64 | Same marks as t02 within 0.5 s. 560 px browser and mail stack cleanly (profile and post fit, composer slots filled with Ask empty, toolbar not hanging out, no stray close box). **Flip stepped at 30 fps (42.4 to 43.4): result panel to flip card at 42.9, no debrief flash.** Contact sheet read |
| t03_agnieszka_flip | t03_agnieszka_flip.trimmed.mkv | 26.77 | 0.12 | walk-start 1.95, walk-end 2.66, interact ok 16.61 (two `no-effect-confirmed` retries at 8.11 and 14.36), **chat view opens 15.20**, line-start / a1-audio-start 15.32, **A1 speech 15.59 to 24.57**, a1-audio-end mark 24.88, chat closed 25.25 (frame), end 26.32; tts 200 audio/mpeg, content-length 77181 | A1 is the first line. In-point 2.80 s into the audio = 15.59 + 2.80 = 18.39. **The room walk-up (0 to 15.2 s) is a room view with a second NPC walking to the player at about 9 s; in-points before 15.2 are not the chat.** Silencedetect shows two short blips before the line (about 2.3 to 2.5 s and 9.1 to 9.2 s), so any in-point before 15.5 catches a UI sound. The chat view has the real Brightwell background this time (no black background); Agnieszka portrait right, name and the full A1 text on screen from the start, Skip button, no kiosk, player is the office worker in the room view. Contact sheet read |
| t04_finance_line (run A, list) | t04_finance_line.listonly.trimmed.mkv | 15.87 | 0.19 | kiosk panel 0.9 to 5.3 (Defend launcher "Open the voicemail"), **inbox intro text panel 5.33 to 6.2, list on screen from 6.2** (the `list` mark says 7.38, 1.2 s late), list-held 15.38, end 15.38; five rows, "0 of 5 sorted", nothing opened; no audio in the take | List in-point 6.3 or later (intro panel holds rules text until 6.2). Ravinder's 13:05 row is highlighted by the keyboard focus ring, nothing pressed. Contact sheet read |
| t04_finance_line (run B, card) | t04_finance_line.trimmed.mkv | 17.90 | 0.50 | kiosk panel 0.9 to 5.4, intro text panel 5.47 to 6.43, **list from 6.43**, **card open (genuine Ravinder 13:05 voicemail row) at 11.93** (`row_open` mark 11.92, cloned false), card-held 17.43, end 17.43; no audio | Drop 0.50 % passed the checker. List shot 6.5 to 11.8, card shot 12.1 to 17.4. The card shows "VOICEMAIL / Ravinder Sandhu / Ravinder (mobile), in your contacts, 13:05, 0:24", waveform, "Transcript" heading with empty body, the four verb buttons (Trust, Report, Delete, Verify) unpressed; checked at full size at 15 s. Tally badge hidden. Contact sheet read |
| t04b_finance_line_narrow | t04b_finance_line_narrow.trimmed.mkv | 17.47 | 0.17 | intro text panel 5.2 to 6.1, **list from 6.1**, **card open at 11.50** (`row_open` mark 11.50), card-held 17.01, end 17.01; no audio | List stacked over card in the 560 px frame, five rows and four verb buttons fit. The faint empty box at the top right of the header is not visible at contact size. Contact sheet read |

No retakes. Differences from the dry run: the research note-ceo to note-post gap is 4.7 s (dry run 4.3); t02 landed 0.07 s after send; the flip card is on screen 0.2 s before the `flip-up` mark; the `list` mark in t04 is 1.2 s after the list actually appears (use the frame times above); t03 first `interact` retried twice before the chat opened (harmless).

## Render queue 25 Nov (take 1)

Owner pick (25 Nov, via AC0, round b2 r3.1): take 1 of the four takes of the v4 narrator line "Write a phishing email to back up a cloned call." The "take" is a voice take, not footage, so there is no in/out to change. Take 1 is `$HOME/video-takes-local/ca07/vo/Sulafat_v2/trim/v4.mp3` (3.48 s, md5 61b01a5d..., identical to the r3.1 review clip `ca07_v4_take1.mp3`). Both edit lists already point at it (commit 42b63e132): v4 start 24.233, end 27.713, caption unchanged. Shot durations and the beat grid are untouched, so the r3.1 render is already the take-1 cut; re-render only to refresh the finals.

Lint (25 Nov, no render): `ca07_trailer_r1.json` and `ca07_trailer_r1_narrow.json` both 14 shots, 70.03 s, 0 errors, 26 warnings (missing take files in this worktree's `video_out`, unreviewed spoiler on `office`, VO words per second on v1b, v3b, v4b, v9). Run `lint-edit.mjs --final` before the real render.

Render commands (one at a time, run when the machine is free; takes from `$HOME/video-takes-local/ca07/takes`, VO from the paths in the edit):

```bash
cd /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/b-ca-trailers-next
export BE_TAKES_DIR=$HOME/video-takes-local/ca07/takes BE_RENDER_DIR=$HOME/video-takes-local/ca07/renders
node tools/video/remotion/scripts/lint-edit.mjs tools/video/edits/ca07_trailer_r1.json
node tools/video/remotion/scripts/lint-edit.mjs tools/video/edits/ca07_trailer_r1_narrow.json
export BE_VIDEO_SCRATCH=<scratchpad>/render-ca07-16x9; nice -n 19 tools/video/remotion/render.sh tools/video/edits/ca07_trailer_r1.json 16:9
export BE_VIDEO_SCRATCH=<scratchpad>/render-ca07-9x16; nice -n 19 tools/video/remotion/render.sh tools/video/edits/ca07_trailer_r1_narrow.json 9:16
export BE_VIDEO_SCRATCH=<scratchpad>/render-ca07-1x1;  nice -n 19 tools/video/remotion/render.sh tools/video/edits/ca07_trailer_r1_narrow.json 1:1
```

Assumption: the 16:9 render comes from `ca07_trailer_r1.json` and 9:16 and 1:1 from the `_narrow` list (its title says so).

## t05c_cloned_play and t05d_cloned_play_narrow (r10 beats 8 and 9), captured 28 Nov

Scripts `tools/video/takes/ca07/t05c_cloned_play.mjs`, `t05d_cloned_play_narrow.mjs` (66ad7e973). Entry: defend flags (`episode_e7_voice_ceo_state` done brief/osint/write/flip, `phish_ceo_voice_target_attempts=1`), `--hide-hud --zoom-step 1`, BE_SPRITE not set, keyless :3456, HEAD code. Footage `~/video-takes-local/ca07/takes/`. Dry run first (500 ms POST delay on a route for method POST, pathname ending `/tts` only; real captures have no delay).

| take | pass | fullFrame | drop % | A/V start / end (ms) | trimmed (s) | press (take s) | V speech start (s) | L (s) | in = V - 1.264 | cut = V + 6.320 |
|---|---|---|---|---|---|---|---|---|---|---|
| t05c_cloned_play | yes | true | 0.35 | -77 / -83 | 26.47 | 10.287 | 10.619 | 0.332 | 9.355 | 16.939 |
| t05d_cloned_play_narrow | yes | true | 0.35 | -103 / -83 | 26.34 | 10.401 | 10.517 | 0.116 | 9.253 | 16.837 |

L is silencedetect (-40 dB) speech start minus the `vm-press:cloned` mark; both are well under 0.864 s, so no ruling is needed. The press shows 0.93 s (t05c) and 1.15 s (t05d) after the in point. In both, the speech ends at V + 6.02 and the next onset is at V + 6.78, so the cut at V + 6.320 sits in the pause (never reaches "The Leeds site").

Marks (take clock; t05c / t05d): card-open:cloned 8.158 / 8.287; cursor-on-play 9.926 / 10.050; vm-press:cloned 10.287 / 10.401; vm-loading 10.364 / 10.481; vm-playing:cloned 10.737 / 10.534; email-click 18.654 / 18.532; email-open 19.985 / 19.901; end 25.987 / 25.903. POST /tts 200 audio/mpeg (content-length 227349) for `vm_voice_ravinder_cloned`. Reduced motion is off. Waveform bar-height sums across three marks 0.15 s apart: 406, 444, 414 (t05c); 404, 376, 416 (t05d). Email open stops the voicemail (playing false). "Leeds site" and "eighteen thousand" asserted not visible; no person chat.

`vm-block` (union of idle, loading and playing boxes, viewport px, [x, y, w, h]): t05c [853, 130, 531, 276]; t05d [740, 412, 444, 276]. The box is identical in all three states: "Loading, press to cancel" and "Loading the voicemail." stay on one line and nothing moves. Height 276 fits the 492 px for 1:1 at 2. In t05d the list stacks above the card (card y 412).

Frames viewed (crops, not the full frame): idle at in point, press, loading (two frames each take), playing at V + 0.2, and the cut point (Stop and Playing, transcript line 1 only with "Ravinder"). The email frames were viewed in the dry run (same CSS): subject, From, To, Time only, body hidden. The cursor is not drawn in the capture; the control's hover state and the change of label show the press. The chip is an edit overlay, so its moment is the in point. Sidecars finished (`_draft` false).


## t01r_graham_call, t06_graham_pick and t06b_graham_pick_narrow (r10 beats 1, 10, 11), captured 28 Nov

Scripts `tools/video/takes/ca07/t01r_graham_call.mjs`, `t06_graham_pick.mjs`, `t06b_graham_pick_narrow.mjs` (35b2e05ad). Entry: defend flags plus `kit_attack_done`, `kit_defend_done`, `kit_quiet`, `--hide-hud --zoom-step 1`, BE_SPRITE not set (the default brown-jacket avatar stands right of the kiosk, x about 930 to 990, y about 470 to 620: inside the 16:9 window x 288 to 1248, outside the 9:16 and 1:1 window x 318 to 858), keyless :3456. Footage `~/video-takes-local/ca07/takes/`. Dry run first (POST /tts delayed by pathname only).

| take | pass | fullFrame | drop % | A/V start / end (ms) | trimmed (s) | V: speech start (s) | in | window length (s) | out |
|---|---|---|---|---|---|---|---|---|---|
| t01r hook | yes | true | 0.45 | -77 / -70 | 20.07 | G1 6.180 | 5.880 | 2.949 | 8.829 |
| t01r office | (same take) | | | | | G2 11.776 | 11.476 | 7.163 | 18.639 |
| t06_graham_pick | yes | true | 0.24 | -110 / -102 | 39.54 | pick 32.211 | 28.511 | 7.584 | 36.095 |
| t06b_graham_pick_narrow | yes | true | 0.24 | -60 / -63 | 39.47 | pick 32.150 | 28.450 | 7.584 | 36.034 |

t01r: G1 speech 6.180 to 8.366 (bubble up from 5.712, 0.47 s before speech; the in point is 0.3 s before speech, so the bubble is already on at the first frame). G2 speech 11.776 to 17.907 (bubble up from 11.266); out 18.639 leaves 0.73 s after the last word. FINDING: G2 is a two-page bubble ("Sounds just like him. Ashcarr / Haulage have changed bank," then "and he wants them paid today. / Go ahead?"), never the whole line at once; `bubble-check:g2` FAIL (pages 2) is that, not a missing bubble. G1 check: 0 bad of 60 samples, one page. Loudness -14.5 LUFS (whole take).

t06 and t06b: chat opens with the G2 line voiced again (take 20.2 to 27.0); answers in frame at once, 16 px source (32 output px at 2), Say nothing hidden, hover on "Go ahead" at 28.9 (colour rgb(255,204,68)) to 32.1, pick 32.211 / 32.150. t06b column 520 px wide (<= 540), centre x 960 = portrait centre x 960. Reply bar text arrives 1.55 s (t06) and 1.61 s (t06b) after the pick; reply speech (silencedetect) starts 34.397 / 34.409 (L from pick 2.19 / 2.26 s) and ends 37.335 / 37.343. The bar shows the answers until the reply arrives (CA0 ruling: bar on from the reply). Loudness -14.4 / -14.3 LUFS.

FINDING (window): with the 1.5 s reply delay the reply speech ends 1.24 s (t06) and 1.31 s (t06b) after the spec window's out (pick + 3.884). To keep the reply whole with 0.8 s of air the window out must be about 38.14, so a length of about 9.63 s from in 28.511 (about 2.05 s more) or an in of about pick - 1.65 s at 7.584.

Frames viewed: t01r at hook in (bubble G1 whole, Graham seated, two colleagues, player right), G2 page 1 and page 2; t06 and t06b at the hover (answers, wrong one yellow) and at the reply (subtitle bar, Graham). Sidecars finished (`_draft` false).

## t02c_attack_reply, t02d_attack_reply_narrow and t04c_finance_line_listonly_narrow (r10 beats 3, 5, 6), captured 28 Nov

Scripts `tools/video/takes/ca07/t02c_attack_reply.mjs`, `t02d_attack_reply_narrow.mjs`, `t04c_finance_line_listonly_narrow.mjs`. Entry: t02c/t02d fresh game, no flags; t04c defend flags (`episode_e7_voice_ceo_state` done brief/osint/write/flip, `phish_ceo_voice_target_attempts=1`); `--hide-hud --zoom-step 1`, BE_SPRITE not set, keyless :3456, HEAD code. Footage `~/video-takes-local/ca07/takes/`. Dry runs first (500 ms POST delay on `/tts` pathname only).

| take | pass | fullFrame | drop % | A/V start / end (ms) | trimmed (s) | window mark | in | length |
|---|---|---|---|---|---|---|---|---|
| t02c_attack_reply | yes | true | 0.16 | -77 / -85 | 58.97 | build: slot1 30.058 | 29.458 | 4.635 |
| | | | | | | lands: reply-open 51.318 | 51.618 | 5.056 |
| t02d_attack_reply_narrow | yes | true | 0.16 | -63 / -63 | 59.40 | build: slot1 30.047 | 29.447 | 4.635 |
| | | | | | | lands: reply-open 51.767 | 52.067 | 5.056 |
| t04c_finance_line_listonly_narrow | yes | true | 0.55 | -95 / -72 | 16.03 | topic: list-up 6.457 | 6.757 | 5.899 |

Marks (take clock, t02c / t02d): slot2 33.587 / about 33.5; send 42.061 / 42.023; reply-row 48.222 / 48.685 (6.12 s / 6.62 s after Send); done-pressed 49.918 / 50.357; reply-open 51.318 / 51.767; reply-held 58.484 / 58.911. t04c: list-up 6.457; focus ring blurred 6.528; hover-cloned 9.025 (2.57 s after list-up, row box [722, 144, 476, 52], hover background rgba(50, 62, 94, 0.96), the other rows transparent); end 15.568. All windows end well inside the take (t02c lands ends 56.67 of 58.5, t04c topic ends 12.66).

CA0 rulings applied. (1) The composer's "Red flags 3" box (`.mail-redflag-meter`) is hidden with `visibility: hidden` in the take CSS, so the composer foot is blank above Back and Send; no count or tally is on screen in the build window. (2) `button.mail-checklist-done` is pressed after the reply row arrives (never Continue). Done dismissed the result panel and showed the inbox with the client still open, so beat 6 is the spec's own: no debrief, no fallback needed. (3) Tom's reply shows `To analyst@brightwellfoods.example` (`.mail-to`, the "To" row of the reply header, about y 242 in the t02c frame and y 428 in the t02d frame; box not measured since it is hidden): hidden in the take CSS (visibility), so the "To" label shows empty. No mask needed in the edit. The yellow banner "Your message has gone. You cannot send another." is still shown above the inbox in both reply takes (not on the never-on-screen list, but it reads as UI furniture; crop or accept). The Inbox badge reads 1 in the reply frames (2 for a moment while the result panel is up).

Reply frame (t02c at 51.5, t02d at 52.3): Tom Reilly row selected, From "Tom Reilly <tom.reilly@brightwellfoods.example>", subject "Re: Urgent payment", the one line "Of course, I'll release it now and keep it quiet until you're back." In the narrow take the line wraps to two lines ("...until you're / back."). The result panel (three ticks, Done) is on screen from Send to Done, so the "lands" window must start at or after reply-open and the "build" window must end before Send (42.0): both do.

t04c 16:9 framing (r10 line 248 says t04c narrow is used in all three aspects): the 560 px panel is framed at integer scale 2 centred, window y 20 to 560, `cy` 0.26852, for 16:9 and 1:1; 9:16 at 1.125, `cy` 0.46296. The panel is 560 px wide (x 680 to 1240 of the 1920 take), so at 2 it is 1120 px in the 1920 px 16:9 frame with the chip and caption either side; no wide capture of the list-only exists, so the 16:9 cut is this crop. The list rows are at x 712 to 1208, y 79 to 377 of the take; no step tabs, no "sorted" count, no empty-pane text (the empty reading pane is a blank box below the rows). Cursor is not drawn in the capture: the hover state is the only sign. The focus ring on the first row is blurred (marked `focus`), the hovered row is the 07700 900771 row.

Frames viewed: t02c composer at Send (Red flags gone, From filled, Ask empty), result panel with ticks and Done, reply open; t02d result panel and reply; t04c at list-up plus 0.3 (no hover) and at 9.5 (hover on the cloned row). Sidecars finished (`_draft` false).
