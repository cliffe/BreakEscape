# ca12 trailer script r8: R5 combined delta check (sell, truth, silent viewer, timing)

Reviewed: `docs/video/scripts/ca12_trailer_script_r8.md` (d0295d6aa) as a delta on r7 (`git diff dc43df6c2 d0295d6aa -- docs/video/scripts/`), against `docs/video/recipes/ca-trailer-rules.md`, `ca12_trailer_script_r7_review_R4_sell.md` and `ca12_trailer_script_r7_review_R4_timing.md`, 27 Nov 2026. The script was not edited. No game was run, nothing was captured or rendered. Code was read in the worktree under `public/break_escape/js/`.

**Counts: 0 Blocker, 0 Major, 5 minor.** Nothing here would visibly break the cut.

## Verdict

All 12 R4 findings are closed by their dispositions rows (table below). The silent-MP3 route for Delphine does what the script says in the engine: no beep, and no toast text on screen. The M14 and M18 arithmetic holds. The VO gates, frame boundaries and 28-character limit all recompute exactly. The five minors are spec gaps in the take instructions, not problems with the cut as scripted.

## R4 dispositions: does each row close its finding?

| R4 finding | r8 row | Closed? |
|---|---|---|
| Timing M1, Delphine mute leaves a beep and a toast | Silent MP3, `#npc-speech-container` hidden, pathname match, dry-run logs | Yes, with minor 1 (a take check that contradicts the mechanism) |
| Timing M2, panel text under 32 px (M18) | 520 px column, 16 px source type, 2 / 1.125 / 2 on `same_trick`, `choice`, `flip`; M18 table; M15 inset fallback; `kit_a` accepted with reason | Yes. Arithmetic below. Minor 2 on the caption footprint |
| Timing m1, `door_walk` motion under a second | 5 tiles, 160 px, 1.07 s; test 0.85 s | Yes (160 / 150 = 1.067 s; a 540 px window is 16.9 tiles) |
| Timing m2, door shuts in the last second | Tolerance paragraph; take kept | Yes |
| Timing m3, `door_reply` may end on the world view | Out is the earlier of in + 2.726 s and `chat-closed`; hold under 0.15 s; dry run logs the lag | Yes |
| Timing m4, `door_reply` 9:16 centre | cy 490, window y 10 to 970 | Yes (490 +/- 480) |
| Timing m5, X mask notch at 1:1 | `{x: 1874, y: 0, w: 46, h: 60}` | Yes for 1:1. Minor 5 on 16:9 |
| Sell minor 1, leaving heard not seen; v26b reads as correction | Wording in owner question 3; no beat change | Yes (the fix the review asked for) |
| Sell minor 2, chip repeats caption | `SHE GOES TO RECEPTION` (21) | Yes. Minor 4 on the overlap that remains |
| Sell minor 3, thread sentence says "follows" | Now "walks to the door she left by" (line 17) | Yes |
| Sell minor 4, second timed chip fixed at 1.5 s | Keyed to `visitor-visible`, 1.0 s floor | Yes. Minor 3 on the other end of it |
| Sell S6 note, introduction in no shot | One sentence in the S6 paragraph (line 58) | Yes. True: `door_ask` ends 0.1 s before her line, `door_reply` opens on her reply |

No finding is missing a row; the "12 findings" in the commit message is right.

## Delphine's bark: silent MP3 and hidden container

Path of the request, all under `public/break_escape/js/`:

- `api-client.js:360`–`:372` posts `/tts`; `:374`–`:377` returns null only on a non-ok status, `:379`–`:385` returns the blob. A fulfilled 200 with an audio body takes the success path.
- `systems/tts-manager.js:100`–`:102` takes the blob and builds the object URL; `:113`–`:118` resolves the duration from `loadedmetadata` as `Math.ceil(audio.duration * 1000)`; `:152` plays it and `:155` returns the duration.
- `systems/npc-barks.js:166`–`:182` (`_speakBark`): the beep (`:178`–`:181`) fires only when `duration` is falsy and `beep` is true. A clip with a positive duration returns at `:182` with no beep. `:547` passes `beep: !handle`.
- Route: `routeBark` (`:27`–`:31`) gives `'toast'` when the speaker is not in the player's room, and the bubble handle is then null. Delphine is in the lobby, the learner on the studio floor. The bark is a speech toast (`:562`–`:563`), built in `#npc-speech-container` (`:75`–`:80`, text at `:605`).
- Hold and release: `:330` holds while the person-chat is open; `:432` releases at close. So the request lands at `chat-closed`, the `door_walk` in, as the script says.

Conclusion: with a silent clip of any valid, non-zero length, no beep fires and no voice is heard. The toast element is still built, but `#npc-speech-container` hidden by the take stylesheet hides it, and `#npc-bark-container` (the phone route, if `_isSpeech` were false) is already hidden by `HUD_CSS` (`tools/video/capture/launch.mjs:49`–`:59`). So no text is visible by either route. The script's cites (`:178`–`:181`, `:547`, `:27`–`:31`, `:560`–`:600`, `:330`, `:432`, `npc-behavior.js:1233`–`:1236`, `door-gates.js:815`, `:833`, `:927`, `:945`) all land on the code described.

### minor 1. Check 3 of the `t24` mute contradicts the mechanism, and the clip and the hide need two details

`t24` step 3 passes only if "no toast child was in `#npc-speech-container` at `chat-closed` or during the shot". With the silent clip the bark still renders its toast (the code above), so the child exists, hidden. The check as written fails the take that is working. Say instead: the toast child may exist, but it is not displayed (computed `display: none`) and no frame of the window shows bark text.

Two details for the same step, so the first run does not beep or show:

- The silent MP3 must report a duration above zero (`tts-manager.js:117`, `npc-barks.js:178`): a header-only file reads as 0 ms and plays the phone beep. Use 0.2 s or longer, status 200, `audio/mpeg`.
- Say `display: none !important`. `hud-lanes.js:1087` and following write inline position and size on that container, which an unmarked stylesheet rule does not beat reliably.

## Framing arithmetic (M14, M18)

Output scale = max(outW / sw, outH / sh) x zoom, with a 1920 x 1080 source. Recomputed:

| Aspect | Zoom | Scale | Window (source px) |
|---|---|---|---|
| 16:9 | 1 / 2 | 1 / 2 | 1920 x 1080 / 960 x 540 |
| 1:1 | 1 / 2 | 1 / 2 | 1080 x 1080 / 540 x 540 |
| 9:16 | 0.5625 | 1 | 1080 x 1920 (bars) |
| 9:16 | 1.125 | 2 | 540 x 960 |
| 9:16 | 1.6875 | 3 | 360 x 640 |

The script's window table matches, and "1:1 at 2 and 9:16 at 1.125 are both 540 px wide" is right. A 520 px column fits all three scale-2 windows (20 px to spare). Text at scale 2: 16 px gives 32, 24 gives 48, 30 gives 60, so every row of the M18 table holds, and the 16 px floor meets M18's 32. `kit_a` at 14 px gives 14 at scale 1 and 28 at 16:9 scale 2; the script says so and gives the reason, which M18 allows when the text is not the point. `lorna` windows: 9:16 x 1060 to 1600, y 10 to 970; 1:1 x 790 to 1870. Both hold.

### minor 2. Crop centre against the caption footprint is not stated for `same_trick` and `flip`

M18 asks that must-read content sit above the lowest 26% of the frame (the caption). At 1:1 that is the lowest 140 source px of the 540 window; at 9:16 about 250 of 960. The table centres `same_trick` and `flip` on `card-rect` and `rect:aw-flip`, so a card taller than about 400 px at 1:1, or a panel with its heading in the lower half, puts text under v25's or v24's two-line caption. `choice` is silent and has no caption, so it is clear. The script defers this to "stills confirm" (Framing, fallback paragraph). Add one line to the take specs: the crop centre for `same_trick` and `flip` is set so the heading and the two lines end above the footprint, or `voPos` goes to top for the shot.

## Timed chips and the `door_walk` chip

### minor 3. The second timed chip has no floor at its own end, and the 9:16 check still reads "first 1.5 s"

The first chip now runs to `visitor-visible` (V, at least 1.0 s). The take accepts a visitor who is in the crop for under 3 s of the 4.771 s, so V can be 1.8 s or later, and then `A VISITOR YOU DON'T KNOW` shows for under 3 s at best and for as little as 1 s at worst, while v26a ("Ask: can I help you find someone?") plays over an empty floor for the first part. Add to the `door_ask` point: V is 2.5 s or less (else slide the in later, as for `door_gate_opened`), so the second chip holds at least 2.0 s. Also change "checked at 9:16 over the first 1.5 s" to "across V", since the overlap window moved with the key.

### minor 4. The `door_walk` chip and caption now share a word

`SHE GOES TO RECEPTION` over the caption "Walk them to reception." is three words against four. It does say something different (the outcome, against the advice), and R4 asked for exactly that chip, so this is not a reopening. A muted viewer reads "reception" twice in 2.7 s. If the owner wants the outcome without the repeat, `SHE SIGNS IN` (12) is true to the game (Delphine's bark; Lorna's recap "to Delphine's desk to sign in", att `ink/lorna_easton.ink:39`) and says nothing the caption says. Optional. The line "the caption and the chip say different things" (line 184) can stay.

## The X mask

### minor 5. A sliver at 16:9 if the X's box starts at 1870 to 1873

The mask `{x: 1874, y: 0, w: 46, h: 60}` clears the 1:1 window (x 790 to 1870) by 4 px, so no notch at 1:1, and it is outside the 9:16 window. The widen rule is "if it starts left of x 1870". An X button whose border or shadow starts at 1871 to 1873 passes that test but shows a 1 to 3 px sliver in 16:9, where the window runs to 1920. Make the test "left of 1874" for 16:9, and keep the 1:1 notch note for "left of 1870". Same for the `door_reply` masks.

## VO gates, frames, captions

Recomputed by script (`time = beat x 60 / 88.04`, `frame = round(time x 30)`):

- Frame boundaries: 0, 102, 266, 429, 511, 613, 675, 797, 981, 1124, 1186, 1329, 1431, 1574, 1656, 1738, 1861, 2085, 2208, as the table. 108 beats is 73.6029 s, 27 bars.
- Gates, with the governing read (the longer of 0.57 s per word and 0.495 s per word + 0.3 s per internal stop):

| id | Governs (s) | End (s) | Slack (s) | Words/s |
|---|---|---|---|---|
| v19 | 2.850 | 2.950 | 0.458 | 1.75 |
| v20 | 4.560 | 13.520 | 0.792 | 1.75 |
| v21 | 2.850 | 19.988 | 0.457 | 1.75 |
| v22 | 3.420 | 26.010 | 0.569 | 1.75 |
| v23 | 2.850 | 29.529 | 0.614 (to Yusuf, 30.143) | 1.75 |
| v24 | 3.420 | 36.232 | 1.251 | 1.75 |
| v25 | 3.420 | 43.747 | 0.551 | 1.75 |
| v26a | 3.990 | 51.796 | 0.680 | 1.75 |
| v26b | 2.280 | 57.582 | 0.346 | 1.75 |

- All at or above 0.3 s clear, all under 3.0 words a second. Measured clips: v1 0.340, v2 0.326, v7 0.412, the fixed line 1.34 (63.417 + 4.752 = 68.169 against 69.514), the CTA 0.84. Every reserve row recomputes to the stated slack (1.60, 1.36, 1.03, 1.18, 2.39, 1.12, 1.82, 0.92).
- Starts: each is the cut plus 0.1 s, except v25 (+0.8 s) and the batch clips, as stated.
- Captions, chips, card and close lines: the longest is 27 ("Pull on a courier's hi-vis.", "The only security awareness"). `SHE GOES TO RECEPTION` is 21. None over 28, including the reserves.
- S2 words (audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment) are absent from every VO line, card, chip and caption in r8.

## Sell and truth

No new finding. The studio-door scene is true to the ink and scenario as the R4 table found it (att `:1674`, `:1688`–`:1704`, `:2162`, ink `:33`–`:39`); the r8 edits add wording only. The chip `SHE GOES TO RECEPTION` is true: she walks to the door tile and is hidden (att `:1688`–`:1704`), and Lorna's recap names the sign-in. The lesson is still said once (v26a, v26b), and the thread sentence no longer implies an escort. The S6 sentence on the missing introduction is correct against the shot windows.

## Not checked

- No game was run. Door and chat timing in the `t24` tolerance paragraph are readings of the code and old marks, as in R4.
- Whether 16 px source type in a 520 px column reflows the cards cleanly is for the take's frame check; the script has the fallback.
- The 1:1 and 9:16 stage-2 close stills wait for the edit list, as noted since R3.
