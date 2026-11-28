# ca20 takes (Working away from the office, take scripts and dry runs, 23 Nov)

Scripts in `tools/video/takes/ca20/` (`_ca20.mjs` holds helpers, seeds, HIDE_BUBBLES). Dry-run headless on a keyless server on :3452 (worktree b-ca-trailers-next), nothing recorded. BE_SPRITE not set (hooded sprite expected in dry runs). Real run line: `tools/video/takes/run-take.sh ca20 <take> "<flags>" "--hide-hud --zoom-step 1"`. Script retimed after voicing (ca0c574fc): blue_card 3.3, list 4.4, card 4.0, total 74.4.

Seeds (`SEEDS` in `_ca20.mjs`): defend = `--set episode_e20_remote_and_mobile_working_state={"done":["brief","mistake","flip"]}`; room and Chidi end = `--set kit_defend_done=true --set kit_attack_done=true --set kit_quiet=true` (never kit_key_caught or kit_caught).

## Take table (proven so far)

| take | entry state | actions | marks | used by | hides and hazards |
|---|---|---|---|---|---|
| t01_zainab_hook | fresh game | talk to `zainab_hussain`; lines 1 and 2 auto-advance (no Continue; only button "Skip [SPACE]"); line 3 is the hook; chat closed at l3 + 4.3 s | l1_start, l2_start, l3_start, h_in (l3 - 0.1), h_out (l3 + 3.89), bar-box, name-box, frame:hook-mid, tts-proof, chat-closed, end | hook | Bar prints the whole line 3 (box x360 y950 w1000 h90; dark band from y about 895): crop the picture to y 20 to 895 and burn the caption. POST /tts 200 audio/mpeg for all three lines. Chat opens with line 1 already playing (l1 start precedes the talk mark by about 1.3 s). |
| t02_brief (+ t02n narrow 560) | fresh game | open the kiosk, hold 7.2 s after kiosk-open | kiosk-open, brief-boxes, para-box, para-visibility (asserted hidden), frame:brief (+3 s), hold-end (+7.2 s), end | topic | Paragraph hidden (visibility). Frame: tab, heading, strip = bezel x580 y235 w760, crop to y 235 to 410. A dashed scope box ("Authorised exercise at Tarrowby Logistics, a fictional company...") sits at y 590 to 722, below the crop; Start at y 750 to 790. Narrow (560): the strip wraps to three rows ("5 Debrief" on its own row), heading y 373. Edit in = kiosk-open mark, out = +6.9 s. |
| t03_choices_reveal (+ t03n narrow 560) | fresh game | Start, "Make the choices"; five picks by label (unsafe each); beats 1 to 3 held (unpicked 0.9 s, pick, picked frame at +1.0 s, +1.3 s more), beats 4 and 5 picked and run through; hide CSS; "See where they led"; hold; "Continue"; Defend launch held | c1_shown, cN_shown, frame:cN-unpicked, cN_pick, frame:cN-picked (mid-hold), cN_card (option box), reveal, beat-boxes, led-crop, hidden-cards-proof, labels-left-visible, continue_click, flip, strip-box, para-visibility, defend-launch, frame:flip, end | pick_train, pick_call, pick_laptop, led_page, led_train, led_call, led_laptop, flip | Pick cards show BOTH options unmarked (the safe option of beat 3 reads "Thank them, and take the laptop and tablet with you": names the tablet; a viewer reads it, accept or crop). Montage: cafe_wifi (headline) and lost_tablet cards and .aw-montage-headline display:none; the tags hidden; borders neutral; the three cards are contiguous. Paragraph on the Defend launch hidden (visibility). Beats 4 and 5 never held. The Choices panel is the dark skin and is not the bezel: the 560 cap changes nothing on the pick cards, only the montage and flip panel. |
| t05_inbox_list (+ t05n narrow 560) | seed `defend` plus kit_quiet | open kiosk (Defend launch "Open the pages"), Start, list held, DOM click on the Wi-Fi page row, card held | kiosk-open, launch-panel, inbox-open, start, list-up, row-boxes, row-style, hidden-proof, frame:list, row_click, card-open, card-box, card-text, card-lines, card-state, frame:card, card-end | list, card | Team tally, progress, brief text, flags, verdict hints, .tri-actions hidden; pointer parked at (40,40), no hover. Row 0 had a focus background: neutralised by CSS (:focus background transparent). Frame the page card only (https bar, Padlock/Certificate buttons are visible, "I accept the terms", Connect). Fake, evil twin, hotel list and lost-device rows never opened. |
| t06_room | seed `room`, no kiosk | hold up to 40 s, mark the first walk to the drinks machine, stop 6 s after | player-start, bubbles-hidden-on, npc-home, walk_start (who), frame:walk-in/mid/out, pos-track, vending-box, mute-log, end | room | HIDE_BUBBLES on, all bark audio muted (none played: kit_quiet). Chidi walks first (thirst), Fatima did not within the 6 s tail. Camera frozen at the start scroll (stopFollow + setScroll), player parked at (242,101) top right (pathfinder, pointer false), over 64 px from Chidi's whole route (nearest 97 px) and from Zainab (67 px); every NPC `interactionIndicator` (the "..." talk icon, systems/interactions.js) held invisible as a belt. Marks add cam-lock, player-parked and `proof` every 0.5 s across the walk (icons, machine on-screen, Chidi-player distance). The kiosk beside the parked player shows its blue interaction highlight tint (cosmetic, part of the room). |
| t07_chidi_end | seed `room` | interact('kit_chidi_okeke') at once; line plays; closed about 5.6 s after | player-sprite, chidi-pos, talk-start, l_start, s1_est, s2_est, bar-box, frame:mid, chat-end, tts-proof, end | chidi_end | Else branch plays (kit_key_caught unset); the line is one game entry "Half my week's out of the van. You forget what's sat on that tablet if you leave it somewhere." (bar box x360 y950 w1000 h90; crop and burn timed captions). The line starts before the interact mark (about 1.3 s, as t01). |

## Dry-run measurements (23 Nov)

- Strip labels: `1 Brief`, `2 Choices`, `3 Where it led`, `4 Defend`, `5 Debrief`. Tab: `TARROWBY` (blue). Brief buttons: `x`, `Start`.
- Zainab line starts (start to start): l1 to l2 7.0 s (l1 audio 6.44 s), l2 to l3 5.47 s (l2 audio 4.93 s), so l3 starts about 12.5 s after l1. Script estimate "about 12 to 13 s": matches. Line 2's game text is "Working on the road is normal and fine. It's the small things that catch people." (period, not semicolon).


## Dry-run measurements (continued, 23 Nov)

- t03 buttons: Brief `x`, `Start`; then `Make the choices`; pick panel buttons `Next choice` (regex /^Next/ works); montage `Continue` (the montage's "See where they led" button was pressed from the last pick card and the heading is "Later that day"); flip panel button `Open the pages` (heading "Defend", strip ticks Brief, Choices, Where it led, then 4 Defend current). Timeline of one dry run: c1 pick at 6.1 s, c2 at 11.2, c3 at 16.2, reveal at 23.4, Continue at 29.4, end at 33.0.
- t03 montage layout (1920x1080 dry): the three cards at x 608 w 704, y 347 / 509 / 671, h 152 each, 10 px gaps; crop rect x 608, y 347, w 704, h 476. Narrow (560): x 708 w 504, y 344, h 548. Laptop card shows both consequence sentences ("The stranger was lovely and touched nothing. The couple at the next table, though, could read your open inbox for the whole four minutes you were at the counter."), tag hidden, no "Your call" left (asserted), no tablet or Wi-Fi-trap words visible (asserted). Each card also prints its situation question above the consequence in lighter text: the punch-in must crop to the dark consequence lines or accept the question (it matches the card "On the 07:42, you open the client list... Where do you work on it?").
- Strip on the flip panel: box x 592 y 407 w 736 h 46 (wide); narrow x 692 y 374 w 536 h 112 (wraps to three rows at 560 px: Brief, Choices, Where it led, Defend on two rows, Debrief on the third). Paragraph hidden asserted.
- t05: launch button `Open the pages`, then `Start`; list-up 4.3 to 4.6 s into the take, list held 5.15 s to the row click, card held 4.6 s from the click (frame mid-card at +2.4 s). Panel `.mail-client` x 480 y 20 w 960 h 900; narrow x 680 w 560. Row boxes x 522 w 285 h 52 at y 114, 170, 226, 282, 338, 394 (the Wi-Fi page row is the 4th). The page card: Padlock/URL/Certificate bar y 135 to 189, title y 218, text y 254, "I accept the terms" y 313, Connect y 344 to 384, all inside x 836 to 1358, y 120 to 397. Edit windows: list in = list-up (4.4 s fits in the 5.15 s hold), card in = row_click (4.0 s fits in the 4.6 s hold).
- t06: Chidi starts walking at about 15 to 16.5 s after the take starts (thirst 60 at 30/min, urgent at 50: 20 s on paper, observed about 15 to 16 s; headless, unthrottled), reaching the machine about 5 s later. In = walk_start - 0.5, out = in + 3.8. Fatima did not leave within the 6 s tail. Machine at room px (222, 239). Parking the player alone shifts the follow camera and cuts the machine out (corner and top-right tried), and the reachable floor band y 190 to 215 lies on Chidi's route, so no park point works with a following camera (option 1 failed). Fixed with a take-local camera freeze plus a park at the top right (see Script changes 1). Dry runs: walk_start 12.5 and 13.1 s after the take's body starts (the 2.5 s park is at the start); Chidi ends at (241,197).
- t07: TTS 200 audio/mpeg (44565 bytes), line start 0.73 s into the take, line end 6.24 s (durMs 5515): in = l_start - 0.1, out = l_start + 5.43 holds. Sentence estimates (0.32 to 1.98, 2.47 to 5.23) not separately measured: the game and the bar carry one entry.

## Crops (for the edit)

- t01: crop y 20 to 895 (bar band dark from y about 895 hidden below), hook at about +12.5 s after line 1; see the t01 row.
- t02: crop y 235 to 410 (tab, heading, strip); the dashed scope box sits below at y 590 to 722; narrow: strip wraps to three rows at 560 px, heading y 373.
- t03 led page: crop x 608 y 347 w 704 h 476 (all three cards); per-card punch-ins at y 347 to 499, 509 to 661, 671 to 823 (x 608 w 704); narrow 560: x 708 w 504, y 344 h 548.
- t05 card: page card x 836 to 1358, y 120 to 397; list: x 512 to 816, y 105 to 440.

## Script changes

1. t06 room (fixed, take-local, no engine edit): the player used to stand on Chidi's route inside talk-icon range. Option 1 (a park point off the path with a following camera) fails: the camera follows the player and moves the room (machine cut out), and the reachable floor is on the route. Done instead: the script freezes the camera at the start scroll (`window.game.cameras.main.stopFollow()` + `setScroll`) and walks the player to the top right (about (242,101)); it also holds every NPC `interactionIndicator` invisible (the talk icon is `sprite.interactionIndicator` from interactions.js; NPCTalkIconSystem is never instantiated, so there is no handle to stub). Proof, two dry runs, samples every 0.5 s from walk_start to +3.3 s plus frames at +0.1, 1, 2, 3, 3.8: 0 icons visible in all, machine fully on-screen in all, Chidi-player distance 162 down to 97 px (never under 97, so no overlap), camera scroll constant (-128, 18.4). Frames viewed (both runs).
2. t03: the Choices panel and the pick cards are not the narrow bezel, so t03n differs from t03 only on the montage and flip panel (this is expected).
3. Montage cards print their situation question above the consequence: the punch-in crops to the dark consequence lines or keeps both. v5b to v5d match the consequence text.
4. Timings: blue_card 3.3, list 4.4, card 4.0 are met by the take holds (list 5.15 s, card 4.6 s). Chidi's line 5.52 s measured (script 5.43 + 0.1 in): fits.
5. Otherwise none.

## Recorded-results table

Recorded 25 Nov 2026 on display :147, keyless server :3456, BE_SPRITE=female_office_worker_v2. Footage in `~/video-takes-local/ca20/takes/`. All nine passed on the first attempt (no retries). A/V start and end are the residual offsets in ms from the check.

| take | length s | drop % | A/V start / end ms | /tts | status |
|---|---|---|---|---|---|
| t01_zainab_hook | 26.40 | 0.12 | +11 / -11 | 200 x3 (audio/mpeg) | pass, sprite female_office_worker_v2 |
| t02_brief | 11.90 | 0.24 | +11 / -11 | none | pass |
| t02n_brief | 11.94 | 0.24 | -3 / +2 | none | pass |
| t03_choices_reveal | 34.67 | 0.27 | +12 / -12 | none | pass |
| t03n_choices_reveal | 34.24 | 0.27 | +7 / -8 | none | pass |
| t05_inbox_list | 15.74 | 0.56 | +9 / -9 | none | pass |
| t05n_inbox_list | 15.34 | 0.58 | +2 / -3 | none | pass |
| t06_room | 20.87 | 0.14 | -6 / +5 | none | pass, sprite female_office_worker_v2 |
| t07_chidi_end | 8.57 | 0.31 | +7 / -7 | 200 (audio/mpeg) | pass, sprite female_office_worker_v2 |
| t08_wifi_choice | 41.44 | 0.08 | -50 / -55 | not checked | pass, wide; led window from 33.7 s |
| t09_wifi_defend | 27.64 | 0.11 | -35 / -30 | none | pass, wide 960 px; source for 9:16 and 1:1 |
| t09n_wifi_defend | 27.87 | 0.11 | -38 / -75 | none | pass, 560 px; hotel card only, if used |
| t08n_wifi_choice | 40.44 | 0.16 | -30 / -90 | not checked | pass, 520 px; re-record, scrollbar gone |

Open items: none of the drops is near 1%. The t01 check flags the `interact:zainab_hussain` mark (informational, not a failure). The t01 hook bar prints the full line, so the caption and crop rule in the t01 row still applies. The t03 and t05 pick and list cards are unmasked: the t03 safe option names the tablet and the t05 card shows the page text, which the edit should accept or crop.

## Unverified

- A real recording with BE_SPRITE (the dry runs use the hooded sprite); Fatima's first walk; the room shot's static fallback (Chidi walked every time); t03n was dry-run once. t05n re-run after the row-0 focus fix: row 0 background rgba(0,0,0,0), list and card frames viewed. The t06 park uses the hooded dry-run sprite; check the real sprite stands acceptably at the top right.

## Open decision: v1b drop (taken by default, 25 Nov)

The script keeps v1b ("Two days on the road.") with v1c; its only fallback is to drop v1b if the voiced take runs long. Default taken: keep v1b. This affects only the narration, not any take: t02_brief (1 to 7.9 s) serves either wording, so no take script changes. Revisit at the edit if v1b + v1c overruns the 6.9 s topic shot.

## t10_zainab_wifi (recorded 28 Nov 2026, display :147, keyless :3456, no BE_SPRITE)

File `~/video-takes-local/ca20/takes/t10_zainab_wifi.trimmed.mkv` (31.40 s), contact sheet `.contact.jpg` beside it. Check pass, fullFrame true, drop 0.30% (dup 2, drop 1, max gap 34 ms), constant A/V offset -70 ms corrected, residual +8 / -8 ms. TTS 200 audio/mpeg x4 (lines 1 to 4 plus the chat close line).
Marks (trimmed clock): l1 8.078, l2 15.098, l3_start 20.563, window_in (est) 26.156, hold_frame (est) 29.753, line 4 line-start 29.713, l3_audio_end 29.198. From silencedetect on the take: "minute," ends 26.061, clause_start 26.337 (gap 0.276 s, passes 0.2), clause_end 28.944 (2.607 s, passes 2.92). Real in = 26.137, out = 30.066.
Finding 1 (line 4): its subtitle replaces line 3's at frame 29.700 (last line-3 frame 29.667 = l3_start + 9.10 s, not 9.19); line 4's voice onset is 29.940. Hold frame must be at or before 29.667 (window +3.53 s); tail clause_end to 29.667 is 0.72 s (below 0.8 s, covered by the freeze). Fade take audio out by 29.75 (before 29.94); the window end 30.066 otherwise holds 0.13 s of line 4's voice.
Finding 2 (9:16 centre): hijab top is at y 84 in this recording (constant over the window), not 92. cy 0.5185 (window y 80..1040) leaves 4 px: FAIL the 8 px rule. cy 0.514815 (window y 76..1036) gives 8 px clear and keeps the bar text (glyph bottom y 1033) inside with 3 px spare.
Fits: 16:9 bar text whole (x 360..1286, 926 px): PASS, drop burned caption and mask. 1:1 (x 795..1875) and 9:16 (x 1066..1606): text not whole: keep burned caption and the y 890-1080 mask. Skip button hidden (visibility hidden, bar kept): PASS. 9:16 window cuts her right arm (accepted earlier).

### CA0 rulings on t10 (28 Nov, recorded by the take agent)

1. Line-4 hold: hold the picture at or before the last line-3 frame, trimmed 29.667 s (window +3.53 s). The freeze covers the rest of the window; the take audio fades out by 29.75 s (line 4's voice starts 29.940). The hold point is a mark computed from the measured subtitle swap (`l3_last_frame` / `hold_frame` in `t10_zainab_wifi.mjs`, one frame before line 4's subtitle replaces line 3's), not a fixed offset: it moves by about 0.1 s between runs. The recorded take's trimmed markers carry the measured values (`hold_frame` 29.667, `l3_last_frame`, `window_in_measured` 26.137, `clause_start_measured` 26.337, `clause_end_measured` 28.944, `window_out_measured` 30.066, `audio_fade_out_by` 29.75).
2. 9:16 centre for t10: cy 0.514815 (window y 76..1036). Supersedes 0.5185 and 0.5278. Script mark `centre-9x16` and the trimmed markers updated.
3. t08, t08n, t09, t09n are in scope.

### t09 and t09n dry runs (28 Nov, display-less, :3456)

Both pass (games 14206, 14207). Fake card: the address text is transparent (bar and "Not secure" kept), no focus outline on the hotel, fake or genuine card, hotel card shows both network rows and "Already selected for you", no tell text. The card-pane check is now tight: the "tarrowby" / "exercise" assertions cover the card pane only (x >= pane left edge, 825 wide, 940 narrow), because the row list (out of frame at the 836..1358 crop) lists `tarrowby-wifi.example` and "Tarrowby IT Service Desk". The narrow panel (560) lays out cleanly (card pane x 940, hotel card wraps to a taller card). The fake page's own button "Try your password manager" is on screen (page element, not a verdict button).

### CA0 rulings on t08, t08n, t09, t09n (28 Nov)

1. t09n stays at 560 px. At 520 the card pane wraps, scrolls and breaks the address bar (genuine page's address bar goes one letter per line; fake page's becomes a large empty box). 9:16 and 1:1 crop from the wide t09 take (cy crop, card pane 522 px). t09n is used for the hotel card only, if at all.
2. t08n stays at 520 px, because it fits. Its horizontal scrollbar was removed by `overflow-x: hidden` on the minigame container; the re-record (40.44 s, drop 0.16%) shows no scrollbar at the picked frame (28.00 s).
3. t08: the led window opens at 33.7 s or later, because all five cards show from 33.14 to 33.66 s. Use 33.7 s to the end (40.97 s).
4. t08 text hold (10.6 s) and unpicked hold (2.9 s) are short of target by 0.1 to 0.2 s. The edit's freeze covers it.
