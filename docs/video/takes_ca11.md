# ca11 takes (Misdirected data, Carrholme Services): scripts and dry runs, 23 Nov

Take scripts in `tools/video/takes/ca11/` (`_ca11.mjs` holds the shared helpers, which re-export the ca03 and ca15 ones). Dry-run headless on a keyless server (:3451, worktree b-ca-trailers-next), no capture. Nothing is recorded yet; the recorded-results table at the foot is empty. The dry-run player is the hooded default sprite (BE_SPRITE not set), expected; the real run sets `BE_SPRITE=female_office_worker_v2`.

Step-away flags (t07, t07b, t07c; percent under 85, 85 and over sets `kit_caught`; `kit_quiet` must be true):
`--set episode_e11_misdirected_data_state={"done":["brief","mistake","flip","defend"]} --set episode_e11_misdirected_data_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set kit_quiet=true --set episode_e11_misdirected_data_defend_percent=60`

Inbox flags (t06, t06b): `--set episode_e11_misdirected_data_state={"done":["brief","mistake","flip"]}` (the kiosk opens on the Defend intro; `Open the inbox`, `Start`).

Hook flag (t01): `--set kit_defend_done=true`. t03 and t03b: no flags.

| take | entry state | actions | marks to log | used by | hides and hazards |
|---|---|---|---|---|---|
| t01_yusuf_hook | `kit_defend_done=true`, fresh game, kiosk untouched (Yusuf's thirst sends him to the cooler about 30 s in, so walk at once) | walk to Yusuf, talk; line 1 "Handovers go out fast when it's busy." starts; close the chat at audio start + 2.61 s, before sentence 2 | start-hold, player-sprite, walk-*, talk, h1_audio_start, h1_cut, bar-box, chat-closed, end | hook | The dialogue bar prints BOTH sentences at once (box x360 y950 w1000 h90; skip button x1385-1555 y975-1035). The edit crops everything below y~905 in every format and burns sentence 1 as the caption. The name plate "Yusuf Demir" (y~915-940) sits inside the crop zone; the edit adds its own name plate, so nothing is done in the take (decision 4). |
| t03_choices_reveal | none (fresh game) | interact `training_kiosk`, Start, `Make the choices`; card 1 hold 3 s unpicked, pick the unsafe option by label, hold 3.2 s, Next; card 2 pick + Next; card 3 hold 1 s, pick, hold 2.5 s, Next; card 4 pick, `See where they led`; montage held 13.5 s, mouse still; Continue; Defend intro held 3 s | tab:*, c1_shown, c1_pick, c2_pick, c3_shown, c3_pick, c4_pick, reveal, continue_click, strip_defend, end | choices, led_caller, led_export, led_redaction | Montage: `li.aw-montage-beat[data-beat=overtime_sheet]` renders first and is hidden (display none), so the visible order is caller (y299-475), export (y485-661), redaction (y671-871), x608 w704; the "Your call" labels are hidden and card borders neutralised. The Defend intro body (the DPO rule, and "a new contact number is ordinary work: do it", which gives away the 11:15 card) is hidden by `hideLong`; only the heading and strip are framed (heading y~440-470, strip y~380-410, panel x583-1337). |
| t03b_choices_reveal_narrow | none | as t03, with `.epr-kiosk-bezel` and the montage panel capped at 560 px by injected CSS | as t03 | 9:16 and 1:1 | Same hides. Dry run: the montage shows caller, export and redaction cards at 545 px wide with the verdict labels blank at the top of each card. |
| t06_inbox_list | inbox flags | `Open the inbox`, `Start`; hold the six-row list 4.4 s (mouse parked bottom-right); click the 11:15 row (found by sender + subject, not position); hold 5.2 s (the edit uses 5.05 s) | tab:*, kiosk-buttons, list, row_boxes, row_1115, card-box, end | inbox | Hidden: `.aw-team-tally`; the selected ring and focus outline on the 08:52 row (it opens selected); the four verb buttons (Trust/Report/Delete/Verify) and the sticky `.tri-actions` bar behind them (visibility hidden); the 08:52 row preview "I think this wasn't meant for me?" (font-size 0, row height kept, sender and time stay; decision 3). The 10:48 row's attachment icon stays (decision 3). Row order: 08:52 Sam Whitlow, 09:20 DC Rowley (Call tag), 09:35 Carrholme Payroll, 10:04 Gareth Hale, 10:48 Wychbourne Court (attachment icon), 11:15 Sam Whitlow (last). Card 11:15: From, To, Time, body in frame. |
| t06b_inbox_list_narrow | inbox flags | as t06, with `.mail-client` capped at 560 px | as t06 | 9:16 and 1:1 | The title "Care Laundry desk inbox" truncates to "Care Laundry des..." and the chips wrap to two rows; the full body fits only because the `.tri-actions` bar is hidden (before that fix the bar's background faded the last body lines). |
| t07_printout_beat | step-away flags | open the kiosk (opens on the step-away panel), hold 1 s, press `Look up`; the printout appears at the press, Yusuf walks to the tray and barks; hold to bark start + 7 s. Nothing is clicked after Look up | player-sprite, bubble-hidden-on, kiosk-open, press, printout-visible, yusuf-pos, bubble-start/end, audio-start/end, bark_start, bark_minus_press, frame:t+N, bark2-blocked, audio-log, tts-proof, end | printout beat | Bark 1 "This printout isn't ours. It's a care home's resident list, with health notes on it. Someone sent it here by mistake." (8.56 s clip; the edit uses sentences 1 and 2, 0.27 to 5.86 s, plus 0.2 s). The game's bubble prints all three sentences, so it is hidden from the start (box.setVisible forced false) and sentences 1 and 2 are burned as captions. See "Bark 2" below. Yusuf walks (100,185) to (130,103) and is at the tray in the bark window; no cooler trip seen in 16 s. |
| t07b_stepaway_panel | step-away flags | open the kiosk, hold about 3.3 s, then stop; "Look up" and "Carry on" are never clicked | kiosk-open, kiosk-buttons, panel-box, strip, heading, body-text, frame:panel, end | stepaway panel | Panel box x580 y367 w760 h346. The edit's tab chip ("THE TRAINING ROOM" in the script) is its own overlay. The game's own names are below. Both buttons ("Look up", "Carry on") are in frame. |
| t07c_stepaway_panel_narrow | step-away flags | as t07b, `.epr-kiosk-bezel` capped at 560 px | as t07b | 9:16 and 1:1 | Wraps the strip to two rows; both buttons still in frame (Look up x708-805, Carry on x807-911, y650-693). |

## Plan changes and decisions (23 Nov)

1. Tab chips. The edit's chips are its own overlay labels, not game DOM; the takes change nothing. The game's real names, for reference: kiosk strip `Brief`, `Choices`, `Where it led`, `Defend`, `Debrief` (a tick and "(done)" on finished ones, the live one numbered); panel headings `Choices` (card 1), `Six months later` (montage), `Defend` (intro), `Before the debrief` (step-away). The script's "A BUSY MORNING", "SIX MONTHS LATER" and "YOUR TURN" do not exist in the DOM. The inbox panel is titled "Care Laundry desk inbox" with chips `1 Brief`, `2 Sort`, `3 Review`, `4 Result`.
2. Bark 2. See below.
3. 08:52 row preview blanked, 10:48 attachment icon kept (in t06 and t06b).
4. Hook name plate: inside the crop zone, the edit adds its own, nothing done in the take.
5. t06: the 5.2 s card hold is 0.15 s longer than the edit's 5.05 s; the edit trims.

## Bark 2 (t07)

Yusuf's second bark ("You'll want this today. In the wrong hands it's a shortlist of vulnerable people, with their addresses, handed over for free.", 7.6 s) is set 5000 ms after `kit_ca11_at_tray` and fires, re-measured with the throttle off (`--no-throttle`), 4.93 s after bark 1 starts (throttled dry run: 4.99 s). Bark 1's sentence 2 ends at 5.86 s, so bark 2 started 0.93 s too early. Both barks share one `TTSManager` audio element, and `play()` calls `stop()` first, so bark 2 does not just overlap bark 1: it cuts it off. Muting bark 2's audio (the ca03 t05 Darren method) would therefore not save sentence 2; bark 1 would still stop at 4.93 s.

Fix in the take: wrap Yusuf's `TTSManager.play` so a call with bark 2's text returns a resolved duration and never touches the audio element, and keep both bubbles hidden. Dry run, unthrottled, with a 50 ms sampler on the element: bark 1 plays to currentTime 7.1 s with no backwards jump (0 cuts), no second `audio-start`, no second `POST /tts` (one 200 audio/mpeg, 76437 bytes), `blocked` 1, element never muted (it is bark 1), bubble 2 hidden in the frame at bark + 5.7 s. The bark's other effects still run (`kit_ca11_done` is set by the same rule). Marks `bark2-blocked` and `audio-log` log this on every run. If the real run shows bark 1 still cut, fall back to ending the shot at 4.9 s.

Edit rule: in = the later of press and bark_start - 1.8 s; out = bark_start + 5.86 + 0.2. In the dry run the press came 2.45 s before bark start (unthrottled), so in = press + 0.65 s. The frame at press + 1.05 s (about bark - 1.4 s) shows the printout on the tray beside the copier and Yusuf walking up.

## Dry-run results (23 Nov)

- t01: ok (earlier agent). `/tts` 200 audio/mpeg for "Handovers go out fast..."; voice start to chat-closed 2.73 s (close lands 0.25 s before sentence 2 at 2.98). Not re-run this session.
- t03: ran ok (earlier agent). Tab names and montage geometry as in the table.
- t03b: ok, 22 marks, 39.7 s; frames 01 and 05 viewed (card 1 and the montage at 545 px wide). Frames 02 to 04, 06 and 07 not viewed.
- t06: ok after the edits (08:52 ring and preview gone, 11:15 card with From, To, Time, body, no verb buttons, no tally); list and card frames viewed.
- t06b: ok; card frame viewed (body fits after the `.tri-actions` hide).
- t07: ok unthrottled; bark 2 blocked, bark 1 plays through (above); frames at press + 1 s and bark + 5.6 s viewed. Marks: press 3.33 s, printout visible 3.39 s, bark start 5.78 s.
- t07b: ok; kiosk-buttons `["×","Look up","Carry on"]`; heading "Before the debrief"; strip Brief, Choices, Where it led, Defend (all done) and 5 Debrief; frame viewed.
- t07c: ok; frame viewed, both buttons in frame.

Unverified: no real-fps run of t01, t03 or the walking shots on the capture display; t07's printout position was only seen in the headless frame; `check-take.mjs` has not run (no capture).

## Recorded marks

### Captures (25 Nov, serial, display :147, keyless server :3456, `female_office_worker_v2`)

Nine takes, one attempt each, all `pass: true`, full frame (1920x1080), no retries. Output in `~/video-takes-local/ca11/takes/` (`video_out/ca11/takes` symlinked to it, as ca18). Gate figures are the constant-offset-corrected residuals (`residualStartMs`/`residualEndMs` in `check.json`); the raw `offsetOk*` flags read false before correction and are not the gate. Sidecars are drafts (`_draft:true`): Step 6 was not in this brief.

t08 dry run (25 Nov): failed once on the script (`checkSprite` is not exported by `_ca11.mjs`); fixed by renaming to `spriteCheck`, the name the other ca11 takes use; passed on the second run (scratch footage, 34.6 s, 0.27% dropped, residual -15 / +15 ms).

| take | length (s) | drop % | residual A/V start / end (ms) | POST /tts | contact sheet and notes |
|---|---|---|---|---|---|
| t01_yusuf_hook | 8.10 | 0.33 | +9 / -9 | 1 line, 200 audio/mpeg ("Handovers go out fast...", 58533 bytes in cl) | Yusuf at the desk, then his portrait; line 1 reads in the bar. Chat closes before sentence 2, per script. `tts-response` 3.88 s, `h1_audio_start` 4.10 s |
| t03_choices_reveal | 41.40 | 0.23 | +12 / -13 | none | Choices cards, montage (caller, export, redaction), Defend intro. Frames read as the script says |
| t03b_choices_reveal_narrow | 41.14 | 0.23 | -3 / +3 | none | Same beats at 560 px |
| t06_inbox_list | 15.54 | 0.56 | +4 / -4 | none | Six-row list, then the 11:15 card |
| t06b_inbox_list_narrow | 15.44 | 0.57 | +1 / -2 | none | Same at 560 px |
| t07_printout_beat | 13.60 | 0.21 | -12 / +11 | bark 1 200 audio/mpeg (76437 bytes); bark 2 not requested (blocked by design) | `audio-log`: blocked 1, cutsBackwards 0, anyMuted false, bark 1 plays to 7.04 s. Yusuf walks to the tray during the bark |
| t07b_stepaway_panel | 7.30 | 0.35 | +1 / -1 | none | "Before the debrief" panel, both buttons in frame |
| t07c_stepaway_panel_narrow | 7.44 | 0.34 | -10 / +10 | none | Same at 560 px |
| t08_yusuf_cooler | 34.57 | 0.27 | -8 / +8 | none | Yusuf walks from his post to the cooler (right of frame), stays, walks back; camera follows him and returns to the player |

Seated NPCs: none of the nine takes has an NPC meant to sit. Yusuf is the only NPC in frame in the walking and dialogue shots and stands in them. The contact sheets are too small to confirm his stance at the desk in t01 and t07.

Not checked: the trimmed `.mkv` files were not viewed at full size; the take `.take.json` sidecars still need Step 6.

## Movement shots (25 Nov)

Survey: `docs/video/CA_MOVEMENT_B4.md`. Helper `tools/video/takes/lib/camlib.mjs`. **Proposed script written, not yet dry-run.** Never click in the room; refuse in `setup()` if the entry state is wrong.

| take | entry state | actions (follow-cam) | marks to log | serves | hazards |
|---|---|---|---|---|---|
| t08_yusuf_cooler (new, not yet dry-run) | fresh game, `--set kit_defend_done=true`; `kit_ca11_out` not set | read his settled post (near (96,224)); `followNpc(kit_yusuf_demir, lerp 0.08)`; `triggerNeed(thirst, 5)`; he walks to the water cooler (use point about (262,219), about 166 px), drinks 20 s, walks back; `followPlayer` | post-set, follow-on, need-set, walk-start, arrive, trip-distance, return-start, back, cam-summary, end | optional office insert near `panel` (v9); the existing `office` shot keeps his tray walk | His natural trip fires about 30 s after load, so a late start finds him mid-trip (the script refuses if he is not near home). After Look up his needs are suspended and he walks to the copier tray: record before the press. Trip length is an estimate from tiles |


## Re-check after the rework (28 Nov, dry runs on fresh games, keyless :3456)

Stage ids are now brief, play, flip, defend, debrief (the old `mistake` is gone), so every old entry state in this doc is stale. Scratch: `<scratchpad>/ca11-takes/dry_<take>/`.

| take | verdict | reason |
|---|---|---|
| t01_yusuf_hook | needs re-take (CA0 line choice) | "Handovers go out fast when it's busy." is gone from `ink/yusuf_demir.ink`. With `kit_defend_done=true` Yusuf's first line is now "Next time I won't ask. I'll walk it over to Tomasz the same day, whatever Sam says he's done." (or the "I'd have left it at Sam's delete..." variant when kit_key_caught). Script throws "hook line never started". Needs a new hook line and cut times, and a check of whether the line has cached audio |
| t03_choices_reveal, t03b_choices_reveal_narrow | needs re-take (script rewrite) | the Choices cards and the Where-it-led montage no longer exist. Stage 2 is now "The notepad" (sheet-marker taker play, launch button "Open the notepad"), stage 3 "Wednesday". Both dry runs fail at `Make the choices` |
| t06_inbox_list, t06b_inbox_list_narrow | needs re-take (script edit, more than a selector) | with `{"done":["brief","play","flip"]}` the kiosk opens the sheet-marker practice ("Open the sheet"), not the inbox. With `{"done":["brief","play","flip"],"practice":{"done":true}}` t06 dry-runs OK (game 14326, `Open the inbox`, Start, list, card), but the list is a new seven-item set starting "Fwd: Sam says he's deleted it" (Yusuf 08:52) then Payroll 09:10 and 09:35, Wychbourne 10:48...; the script's row order, the 11:15 row lookup and the 08:52 preview blanking are for the old set. Frames not re-viewed; rows must be re-chosen. t06b follows t06 (not dry-run, same entry state) |
| t07_printout_beat | needs re-plan, script runs | dry run ok with the step-away flags (`done` list now `["brief","play","flip","defend"]`). Yusuf's bark is now split into one bubble page per clip: "This printout isn't ours. It's a care home's resident list." (4.08 s, 200 audio/mpeg), "It has health notes on it. Someone sent it here by mistake." (3.66 s), then "You'll want this today. It's a shortlist of vulnerable people." appears at 12.71 s (bark 2 block shows blocked 1 but audio-log reports cutsBackwards 1, maxCur 3.56). The old cut (sentences 1 and 2 from one 8.56 s clip, 0.27 to 5.86 s) and the bark-2 hack need re-deriving from the new clips. Press at 3.30 s, bark start 5.73 s (2.44 s after the press); Yusuf walks (100,185) to (134,99) |
| t07b_stepaway_panel, t07c_stepaway_panel_narrow | still valid | dry runs ok with the new `done` list; panel "Before the debrief", Look up and Carry on both in frame (frame viewed for t07b), panel box x580 y367 w760 h346 unchanged. Strip chips now read Brief, The notepad, Wednesday, Defend, Debrief (were Choices, Where it led); the edit's own chips are overlays so only a caption check is needed |
| t08_yusuf_cooler | still valid | dry run ok (34.2 s): post (100,185), trip 171 px to (271,197), back at 32.2 s, camera follows. The 25 Nov capture stands unless Yusuf's routine changed; not re-captured |

Takes not re-recorded in this pass; the dry-run items above are for CA0 to schedule.

## Captures 28 Nov (script r5): t01b and t09

Recorded on display :161 (since torn down), server :3456, fresh game each, no flags, no BE_SPRITE (player is the default avatar, key `cliffe_schreuders`; he stands right of Yusuf in frame, report to CA0). Both are bridge-write takes (`window.stateSync.writeGlobal`), shared body `tools/video/takes/ca11/_yusuf_room.mjs`. Files in `ca11/takes/` (`.trimmed.mkv` is the one to use). Nothing replaced, so nothing moved to `old_r3/`.

| take | trimmed length | dropped | residual A/V (start / end) | write since load | marks (trimmed clock) | result |
|---|---|---|---|---|---|---|
| t01b_yusuf_monday_bark | 9.67 s | 0.85% | +13 / -14 ms | 1.63 s | state_set 2.04, bark_start 2.354, s1_end 4.144, s2_start 4.854, yusuf_pos (write +3.5) seated at (100,185), end 9.18 | pass: audio onset measured 2.344 s (mark 2.354); bubble hidden, Yusuf seated, camera static (-128, 18.4); `/tts` 200 audio/mpeg "That Monday email was mine. Could you resend those figures, properly?", dur 5.52 s |
| t09_yusuf_finished | 16.70 s | 0.53% | +8 / -9 ms | 1.58 s | global_set 2.025, audio_start 3.815 (+1.79 after write), s1_end 6.985, s2_start 7.785, speech_end 8.165, audio-end 8.551, yusuf_pos at write +8 / +10 / +12.7 all (100,185), end 16.22 (14.19 s after write) | pass: audio onset measured 3.816 s (mark 3.815); stills at write +12.9 s and +14 s show Yusuf still seated, so t08 fallback not needed; `/tts` 200 "Sam said he'd deleted it, so it felt finished. It isn't." dur 4.72 s |
| t03n_notepad_run | 32.77 s | 0.29% | -73 / -62 ms (constant offset corrected, drift 11 ms) | n/a | first_screen 4.007, row_pick 14.942, jot_1..4 15.556 / 16.218 / 16.760 / 17.406, ring_1 18.963, scroll_set 152 at 19.213, scroll_set 60 at 22.648, swap_off 22.930, swap_on 23.631, ring_2 24.276, landed 24.302 (swap_off + 1.372 s, limit 2.1), landed_top 424, finish_click 28.561, flip_shown 29.318, end 32.319 | pass: stills at 4.2, 19.5, 22.7, 24.9 s show the pinned bezel, the call log with the three stall lines, the land swap and the landed block; wait-until offsets within 0.07 s of the table; "Stop calling" never pressed |

Note: the mark times above are from the trimmed marker files; the dry run showed the s1/s2 offsets as scripted from bark start. The silence detector puts the sentence gap of t01b at 4.21 to 4.84 s (marks s1_end 4.14, s2_start 4.85), so s1_end is about 0.07 s early against the audio; cut on the audio if it matters. Dry runs are not throttled (`--no-throttle`).


## t03n_notepad_run: dry-run values (28 Nov, 1920x1080, bezel pinned at y 20, game :3456)

Take-page styles: `.minigame-container{justify-content:flex-start}` plus `.minigame-container .minigame-game-container{margin-top:20px}` (the container is a column flex, so `align-items`/`padding-top` do nothing; the first dry run left the bezel centred at y 131, then 91, then 40) and `.smk-end-line,.smk-reveal{max-width:520px}`.

- Bezel x 370 w 1180, y 20 in every state (h 838 first screen, 918 with four jotted, 1040 after call 1). Pinned y values: Priya row y 294-326 (cells and cursor), sheet y 248-520, pad y 582-738 (five lines), Ring Payroll y 826 with four jotted (746 on the first screen), goal line y 110-128, title y 59-86.
- Call shot: `ring()` does not scroll after call 1 (scrollTop 0 at +0.14 s); the take writes the bottom, 152. Then sheet y 96-368, pad y 430-586, Ring 674, Stop calling 726-770, log y 780-1002 with the stall lines at y 921-991 (Home postcode? 119 wide, Give me a second... 309 wide, Ring back... 187 wide: all 540 or less).
- Land swap: scrollTop 60 gives Priya row y 234-266, Rate cell x 682-731, Home postcode cell x 1408-1496, Ring y 766 (738 while Rate is un-jotted, 28 px less pad), Stop calling 818. Un-jotting Rate drops `scrollHeight` 1084 to 1056 but `scrollTop` stays 60 (no clamp); the re-render at swap_off and swap_on does not reset `scrollTop`, so no re-apply is needed.
- Landed: `ring()` scrolls itself to the bottom, `landed_top` = 424 (stable 4 s later, no second write). Landed paragraph x 430-945, y 773-839 (515 wide, three lines, inside the 520 cap), "What Payroll asked" y 853, rows y 881-939 (<= 281 wide), See what happened y 958-1002. The sheet is off the top (y -176 to 24).
- table_fit (window x 412-1492): title text rect x 412 (first dark glyph pixel x 413 on the recorded frame, so the T is not clipped; the fallback 408-1488 is not needed), goal x 416, Name cell text x 429, Home postcode header x 1393-1462, values max right 1461 (all inside, 31 px to spare on the right; the earlier x 1476 figure does not hold at this width). The Home postcode cell frame (x 1408-1496) is clipped by 4 px at x 1492 as the script accepts.
- Timeline hit: row_pick = first_screen + 10.935 (plan 10.915), ring_1 = row_pick + 4.021 (plan 3.955, click latency), scroll 60 at ring_1 + 3.685 (plan 3.655), swap_off = ring_1 + 3.967 (plan 3.955), ring_2 = swap_off + 1.346 (plan 1.3), landed = swap_off + 1.372 (limit 2.1), hold after landed 4.2 s.
- Caption clearance: Priya row at y 234-266 (centre 250) at scrollTop 60, as the script assumes; it clears the top caption only if v6 is two lines (about y 190). Not checked against a caption render.
- Cursor: the capture draws none (-draw_mouse 0), so the cursor travel to the Priya row and the hover on the Rate and postcode cells are invisible; only the row pick, the jotted frames and the log lines show. The goal shot (k33) that says the cursor travels to the row therefore shows a still panel until the pick at 0.3 s of the pad shot.
- Below the bezel (y 858 on the first screen, 938 at pad) the dimmed game world shows through in the 9:16 and 1:1 crops (visible at y 858-1080 on the first screen).

## Captures 28 Nov (script r5): t06 and t06b (inbox list, two clicks)

Display :161, server :3456 (keyless, no TTS), fresh game each, no flags beyond the take's own state, no BE_SPRITE. Stale r3/r4 files moved to `ca11/takes/old_r3/` (t06 r4 as `t06_inbox_list.r4stale.*`). Use the `.trimmed.mkv`. Body t=0 is rec_start (pre-roll, Open the inbox and Start, is in setup, bark quiet 4.06 s). No bark audio exists on this keyless server (bark_end null), so the Yusuf bark under the list was not proven here. The capture draws no cursor; the hover highlight appears one frame before each click. Tally, "0 of 6 sorted", verb buttons and focus ring are hidden.

| take | trimmed length | dropped | residual A/V (start / end) | marks (trimmed clock) | boxes (source px, 1920x1080) | result |
|---|---|---|---|---|---|---|
| t06_inbox_list (client 960 wide at x480 y20) | 15.64 s | 0.56% | -83 / -92 ms (constant offset corrected) | rec_start 0.424, list 0.569, click_0852 5.619, card_0852 5.800, line_tell_anyone_box 5.825, click_0935 10.932 (dt 5.313), card_0935 11.099, priya_line_box 11.106, from_box 11.133, end 15.148 | rows x522 w285 h52, y 180/236/292/348/404/460; read pane x825 y170 w583 h718; tell-anyone line x835 y341 w556 h42 (2 lines, line 1 starts x1250); Priya line x835 y317 w525 h42; From x881 y220 w428 h18 (one line); "Forwarded from Sam Whitlow, Hollinsbrook House: 'This wasn't meant for me...'" block on the 08:52 card approx x835-1370 y437-477 (read off the frame, not measured in the DOM) | pass: list frame shows six unread rows, "Select a message to read it.", no selection; 08:52 card shown with the Forwarded block (not in the r5 script quote, so quote the game text); 09:35 card with the Priya Nair line; no focus ring |
| t06b_inbox_list_narrow (client capped at 920 wide at x500 y20) | 15.60 s | 0.56% | -92 / -87 ms (constant offset corrected) | rec_start 0.425, list 0.624, click_0852 5.619, card_0852 5.784, line_tell_anyone_box 5.819, click_0935 10.932 (dt 5.313), card_0935 11.091, priya_line_box 11.113, from_box 11.139, end 15.159 | rows x542 w271 h52, same y; read pane x831 y170 w557 h718; tell-anyone line x841 y341 w520 h42 (2 lines, line 1 starts x1289); Priya line x841 y317 w525 h42 (marker box; the dry run read 516, so allow 525); From x887 y220 w428 h18 (one line); Forwarded block about 6 px right of t06's, same y | pass: all three frames clean, no truncation of the title, From on one line; cap 920 px (CA0 accepted, 520 gave a 228 px read pane); at scale 2 the tell-anyone inset is 1040 px wide and the Priya inset 1050, both inside 1080 |

Timing: click_0852 to click_0935 is 5.313 s in both takes against the spec 5.274 (+39 ms, about 1.2 frames, after the 72 ms click-lag correction). Cut the 09:35 card on the card_0935 mark, not on the click, if the 0.04 s matters.

## r2 edit: departures from the r5 script

Edit lists `tools/video/edits/ca11_trailer_r2.json` (16:9, t06) and `ca11_trailer_r2_narrow.json` (9:16 and 1:1, t06b), written by `tools/video/edits/gen/ca11_r2_gen.py`. Length 74.113 s. Music: Quietly Cinematic from 26.992 s, so film 0.19 s lands on beat 41 (27.182 s, the downbeat per `quietly_cinematic_75.json`).

| item | departure | reason |
|---|---|---|
| blue card join | `seam`, not `flip` | lint allows flip only between gameplay shots |
| insets | no label | CA0 ruling |
| t06b framing | 9:16 zoom 0.5625, 1:1 zoom 1 (client 920 wide); key, fake and list text read from scale-2 insets | CA0 ruling; 16:9 key/fake use t06 zoom 2 (window y170-710), no inset |
| t03n goal inset source x | 408 / 422 | first glyph clipped at 416 / 430 |
| take audio | -60 dB under notepad, list, key, fake shots | CA0 ruling |
| land caption (v6) | bottom at 16:9, top at 9:16 and 1:1 | at 16:9 the top plate clipped the right of the Priya row; the bottom plate clips the "What Payroll asked" answers instead, which the landed-block inset already shows |
| 1:1 end card | `mark_y` 0.04 (was 0.14) | tagline, "Also inside" and chips were 22-24 px; now about 32 px |
| source ins | t01b 2.144, topic 4.094, goal 10.027, pad 14.642, call 18.663, land 22.65, list 0.805, key 5.419, fake 10.732, end t09 3.615 | |
| pace warnings | v5, v7, v8 (3.0 to 3.4 words/s) | accepted by r5 |
