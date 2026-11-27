# ca07 trailer script r3: R2 timing and silent-viewing review

Reviewed `docs/video/scripts/ca07_trailer_script_r3.md` at 7a27307f4, 27 Nov 2026, against `docs/video/recipes/ca-trailer-rules.md`, the ca07 takes, cached audio and the `CaClose` / `CaVo` / `lint-edit.mjs` code in this worktree. Probes and single frames only: no render, no encode, nothing on :113.

**Verdict: 0 Blocker, 5 Major, 9 minor.** The arithmetic is sound (beats, gates, caption counts, speech windows all re-derive). The Majors are about what the film looks like and whether the close card draws at all, not about the numbers in the VO table.

CA0 ruling applied: Graham's cast shots get burned captions (M5), bubble hidden in the retake. Script r3 still says "no burned caption" (its owner question 3 default), so finding M1 below is the ruling applied, with the cue timings.

Assumption: the close card uses the HACKTIVITY / CYBER AWARE logo wordmark, as `ca07_trailer_r1.json` does; the script does not say. It matters for M3.
Assumption: the new takes (`t02c`, `t04c`, `t05`, `t06`, `t01r`) lay out like their 23 Nov ancestors; I measured the ancestors.
Assumption: M3's overflow is computed from the `CaClose` layout formulas, not seen in a render. It needs one single-frame render to confirm.

## What re-derived cleanly

| Check | Result |
|---|---|
| Beat grid | 175 beats at 142.4 bpm; 60/142.4 = 0.421348 s; 175 beats = 73.736 s. All 14 shots are whole beats and every start/end time in the beat table matches to the millisecond. Close shot is 26 beats = 10.955 s; the stage split at 17 beats = 7.163 s |
| VO gates (all 11 lines) | Recomputed with the longer of 0.57 s/word and 0.495 s/word + 0.3 s per stop. Words, stops, governing read, end, gate and max clip match the script's table. No negative slack. Tightest: v25 0.421 s, v24 0.469 s, v21 0.470 s, v4 0.533 s. All at least 0.3 s |
| Reserve lines (6) | Words, stops, governing read and gate all re-derive: v20r 1.263, v21r 1.039, v23r 1.139, v24r 0.964, v25r 2.701, v26r 1.733 s |
| Cached clips | `v1` 5.112 s, 9 words, 1.76 w/s (`ca07` and `ca16` copies are byte-identical, text matches W4). `v4` 3.480 s, 10 words, 2.87 w/s, under 3.0. Its sidecar `Sulafat/v4.json` carries "Write a phishing email to back up a cloned call." (24 Nov); the older "Write his email..." text is in `old_v4/` and is not the clip used |
| Hook speech windows (`silencedetect` -40 dB on `t01_graham_call.trimmed.mkv`) | G1 speech 6.243-8.436 s (2.193 s). G2 speech 11.593-17.731 s (6.138 s). Internal silences start 12.720, 13.160, 15.297, 16.735 s. All identical to the script's table. A 0.22 s blip at 0.605-0.828 s is clear of both windows |
| G2 phrase offsets | From the cached clip (`tts_cache/ca07_voice_ceo/f8c4c7fb...mp3`, speech 0.282-6.411): phrases start at +0.00, +1.29, +3.88, +5.59 s. Script says +0.00, +1.30, +3.90, +5.60. Within 20 ms |
| Cast clear of cut | Hook: speech ends 2.493 s into a 2.949 s shot, 0.456 s clear. Office: 6.438 s into 7.163 s, 0.725 s clear. Neither overlaps a narrator line (nearest: v26 ends 41.963 s, G2 starts 42.856 s) |
| Caption lines at 28 | All 68 lines checked (VO captions, reserve captions, cast captions, chips, card lines, close lines). Longest is 27. Counts in the script are right. The one 29-character string ("and he wants them paid today.") is already broken into 17 + 11 |
| Narrator vs buttons, dashes | No narrator over a cast line or over the verdict buttons; no dash in any VO text |

## Findings

### Major

**M1. CA0 ruling not applied: burned captions for Graham's three shots have no cue table, and the pick shot's subtitle bar will double them.**
The script (lines 131 and 231) puts nothing burned on hook, office or pick and relies on the game bubble and subtitle bar. Under the ruling and M5 every voiced line is burned in all three aspects, the bubble is hidden in `t01r`, and (M11) the subtitle bar in `t06` must be hidden too, or it is the second subtitle layer. With `lines[]`, `caption_breaks: true`, no `speaker` (M6), the timing that fits, from the measured speech (each shot opens 0.3 s before speech):

| Shot | Cue | Lines (chars) | On (s into shot) | Off | Note |
|---|---|---|---|---|---|
| hook (2.949) | G1 | "Ravinder's on the line," / "from his mobile." (23, 16) | 0.30 | 2.90 | 39 chars. Speech ends 2.49; holding to 2.90 gives 2.6 s = 15 chars/s. Ending at speech end gives 17.8 chars/s, too quick |
| office (7.163) | G2a | "Sounds just like him." (21) | 0.30 | 1.55 | speech 0.30-1.43 |
| office | G2b | "Ashcarr Haulage" / "have changed bank," (15, 18) | 1.59 | 4.10 | speech to 3.99 |
| office | G2c | "and he wants them" / "paid today." (17, 11) | 4.18 | 5.85 | speech to 5.37; hold to 5.85 so it does not overlap G2d |
| office | G2d | "Go ahead?" (9) | 5.89 | 7.05 | speech 5.89-6.44; the 0.6 s tail is deliberate so a 9-character cue is not a flash |
| pick (5.478, or as M5 below) | reply | "You're right. I'll hang up" / "and ring them both myself." (26, 26) | pick + 0.31 | cut - 0.3 | speech pick+0.31 to pick+3.25 (measured, see m4) |

The script's `.srt` cue "and he wants them\npaid today. Go ahead?" must not be one burned cue: "Go ahead?" would show 1.7 s before it is spoken (+5.59 s against +3.88 s). Split it as G2c and G2d above. Also correct the script's "the bubble is about 430 px": measured at 460 x 90 source pixels (x 358-818, y 455-545), now moot because it is hidden. Update owner question 3 to "decided by CA0" and the cast-shot row of the notes.

**M2. The close card as scripted lints clean but would draw an empty stage 1: the chips cannot start at 0.0 s, and with no `ca.timing` they start after the split.**
- Lint result for the scripted close (`alsoInside` with 20, 23, 21 characters; `stages.split` 7.163; `cta` set; 10.955 s shot): 0 errors, 0 warnings. Chip limit 28 passes; `split` is over 1.5 s; stage 2 lasts 3.792 s, over 1 s.
- But `CaClose` reads `closeFrames(cfg.timing, frames, fps)`. With no `timing` the default is written for 90 frames and stretched: `tag = round(64 x 329 / 90) = 234 frames = 7.80 s`. Stage 1 is `f >= tag && f < split` and `split = round(7.163 x 30) = 215 frames`. Tag is after split, so **stage 1 is never drawn**: no chips, no label, and the card jumps from the intro animation to the plate. The lint only compares `split` to `timing.tag` when a `timing` block exists, so nothing warns.
- The script's "chips from 0.0 s" (line 143) is not possible in any case: the halves slide in, meet and shrink first.
- Fix: write `ca.timing` in seconds from the close's start, no later than the card's own 3 s design: `{ "slide_end": 0.8, "shrink_end": 1.73, "text": 1.73, "url": 1.87, "tag": 2.13 }` (the original 90-frame values, 24/52/52/56/64 frames at 30 fps). Stage 1 then runs 2.13 to 7.163 s (5.03 s). Lint requires `split` after `tag` (7.163 > 2.13 passes) and non-decreasing keys (they are). Change "chips from 0.0 s" to "from 2.13 s". The voice starts at 0.2 s, so for 1.9 s the viewer hears the line while the halves close; the burned caption (16:9, 9:16) carries it. If that lag is not wanted, see M3's option.
- Also state `cta: "Learn on Hacktivity.co.uk"`, the wordmark/logo choice and `"layout": {"1:1": {"mark_y": 0.14}}` (as the r1 close) in the script's close row; the edit list depends on all three.
- As scripted, v28 ends 69.251 s and the plate starts 69.944 s (0.693 s later), so the voice is clear of the split; that changes only if v28 moves (M3).

**M3. 1:1: the v28 caption and the chip stack collide (computed, to be confirmed by one single-frame render).**
v28's three-line caption is drawn at the foot over stage 1 (CaVo `isClose`, no `onCard: "hide"`). `CaClose` keeps its block clear of it by shrinking the chips, but at 1:1 it runs out of room. `CaClose` formulas at 1080 x 1080 (u = 2, stacked, logo wordmark, name "Cloned voices" at 80 px):

| Quantity | 16:9 (1920 x 1080) | 9:16 (1080 x 1920) | 1:1 (1080 x 1080) |
|---|---|---|---|
| block top (below mark, logo, name) | 673 | 1150 | 725 |
| caption height, 3 lines + gaps | 261 | 311 | 261 |
| block bottom (h - 40 - caption) | 779 | 1569 | 779 |
| room for the block | 106 | 419 | **54** |
| needed: label + chips at the smallest size (24 px) | 72 (one row) | 296 at 56 px (stacked) | **168** (stacked) |
| result | fits at 40 px | fits at 56 px | **overflows by 114 px into the caption** |

At 1:1 the chips stack (S5) and no size in the code's list (56 to 24) fits; the fallback branch draws at 24 px anyway, so the chips overprint the caption from the first stage-1 frame until the caption ends (v28 ends 6.47 s into the close; stage 1 ends at 7.163 s). With no logo (text wordmark only) the block starts at 593 and 168 px fits at 24 px, tight and small. Moving the mark up does not rescue the logo version (it needs `mark_y` of about 0.02).
- Fix, uses only existing props: set `onCard: "hide"` on v28 and put the line on the card as `ca.only`: `["The only security awareness", "training where you play", "the attacker first."]` (27, 23, 19; same breaks as the burned caption). By the same formulas that fits at 1:1 with 32 px type (total 304 of 315), at 9:16 at 56 px (472 of 730), at 16:9 at 56 px (312 of 367). The sound-off viewer then reads the line from the card, not a caption.
- Because `only` appears at `tag`, not at the voice start, line up the two: set `tag` to 1.2 s (`slide_end` 0.5, `shrink_end` 1.0, `text` 1.0, `url` 1.1, `tag` 1.2), start v28 at close + 1.0 s (63.781 s), so it ends 70.051 s, and move the split to 18 beats (7.584 s, 70.365 s). v29 then starts 70.465 s (0.1 s after the plate) and ends 72.865 s on the planning read; gate 0.871 s; max clip 2.971 s (current limit 3.192 s). v28 gate to the split: 0.314 s. Everything before 62.781 s is unchanged.
- M3 and M5 both move the tail. If both are taken the card is 25 beats (10.534 s), v28 starts 64.202 s and ends 70.472 s, the split at 18 beats is 70.786 s, v29 starts 70.886 s and ends 73.286 s on the plan: gate 0.450 s, max clip 2.550 s against the 2.40 s plan (tight). Redo the table if so.
- If the owner prefers the burned caption, keep it and accept that 1:1 needs the logo off; either way run a single frame at 66 s for each aspect before the render.

**M4. Graham's room shots at 16:9 and 1:1 scale 1 put a 960-px room in a 1920 x 1080 frame.**
In `t01_graham_call` the game canvas is x 288-1248 (960 wide), y 78-1038, with black either side (left 288 px, right 672 px), and the take is 1920 x 1080. At scale 1 the 16:9 window is the whole source, so it cannot be "centred on Graham": the room is a square stamp left of centre in black, Graham about 40 px wide. The 1:1 window (1080 x 1080 centred on Graham, x about 48-1128) shows a 240 px black strip on the left and cuts off 120 px of the room on the right. At 9:16 1.125 with the r1 centre (cx 0.305) the window is x 106-1066: 182 px black on the left and the room's right 182 px cropped.
- Fix: hook and office at 16:9 scale 2 (window 960 x 540, exactly the room's width; centre on Graham at about x 588, y 640: includes Graham, the desk, the player and kiosk, and the hidden bubble's position), 1:1 at 2 (540 x 540; Graham plus the 460 px bubble area fits with 40 px margin), 9:16 at 1.125 with `cx` = 768 / 1920 = 0.40, so the window is exactly the room (x 288-1248). The 9:16 vertical fill (window 1707 px tall over a 1080-px source) depends on the engine's layout and I did not check it. Scales stay on the M1 sets (2, 2, 1.125).
- The take is recorded again (`t01r`), so check its frame for the same canvas position before fixing numbers.

**M5. The pick shot shows two 57 to 78-character answers for 1.5 s before one is clicked.**
`t06` holds the options 1.5 s, then the click (script line 210). The two answers are 78 and 57 characters, 135 in all. A viewer with the sound off cannot read them in 1.5 s (about 90 characters a second), so the wrong answer, the whole point of S6, is never read; only the reply caption and the lesson card carry the idea. Reply speech is measured (see m4), so the room to move is known.
- Fix, no change in total length: hold options 2.5 s before the click, so the pick shot is 15 beats (6.320 s) with the reply speech at 2.81-5.75 s (clear of cut 0.57 s). Fund the two beats from office (17 to 16 beats = 6.742 s; G2 clear of cut falls from 0.725 to 0.304 s, still over 0.3) and close (9 to 8 beats = 3.371 s; v29 gate 0.671 s, max clip 2.771 s against the 2.40 s plan). Lesson, also and close then start 0.421 s later than now with v27/v28 gates unchanged. Beat table: 7, 14, 17, 7, 10, 14, 7, 15, 10, 16, 15, 18, 17, 8 = 175.
- If a 3.0 s hold is wanted (16 beats, 6.742 s, reply speech 3.31-6.25 s, 0.50 s clear), a third beat has to come from somewhere with no gate to spare (every other shot's slack is under 0.7 s); that is an owner call, not a fix. 2.5 s still lets the viewer read one answer and see the other; say so in the S6 note.

### minor

**m1. Beat period.** The r1 edit list has `beat.period` 0.4213. Use 0.42135 (60/142.4 = 0.421348). At 0.4213 the lint's grid drifts 8 ms by beat 175; it still passes (half a frame is 16.7 ms), but the script's times are 0.42135-based, so write the same number.

**m2. Cards repeat their captions.** v21 ("First, you're the scammer.") plays over the red card titled "You're the scammer" and v24 over the blue card "Now it's your phone"; the card and the caption plate say the same words. Add `onCard: "hide"` to v21 and v24 as the script already does for v27 and v29. The `.srt` keeps both.

**m3. v27's reveal time is a guess.** The body reveals at 2.6 s into the card (`reveal.at: [2.6]`), timed to the estimate (0.2 s + 4 words at 0.57 s). The cached Sulafat clips (46 clips, ca07 and ca16, v1 excluded) read at a median 0.393 s/word (min 0.285, max 0.624), so the first sentence is likely to end near 1.8 s and "Ring back" start near 2.2 s. Re-set `reveal.at` from the voiced clip's silence after "nothing" before the render.

**m4. Pick reply, measured.** Cached clip `tts_cache/ca07_voice_ceo/b3a015ec...mp3` ("You're right. I'll hang up and ring them both myself."): file 3.624 s, speech 0.312-3.245 s (2.933 s), a 0.35 s pause after "You're right." (0.954-1.307 s). Script estimate was 3.3 s speech in 1.8-5.1 s. If the audio starts at the click (pick at 1.5 s), speech is 1.81-4.75 s and clear of the 5.478 s cut by 0.73 s (script: 0.38 s estimated). That is 10 words in 2.93 s = 3.41 w/s, over the 3.0 cap for narrator clips; it is a cast line, so the cap does not apply and the game audio cannot change, but the burned caption must hold from speech start to the cut (about 3.4 s, 15 chars/s), not to the speech end (17.7 chars/s). Replace the estimate row in the cast table with these numbers; keep "check by `silencedetect` on the take".

**m5. Dead air after voicing.** The budgets use 0.57 s/word; real clips run about 0.39. Predicted ends against their cuts (cut in brackets): v20 13.37 s (16.01), v23 26.91 (29.07), v25 36.15 (38.34), v27 60.11 (62.78), v28 67.30 (69.94). That is 2 to 2.7 s of silent still list, reply, voicemail or card after the voice, which is fine under music, but the burned caption must not go with it. Set each `vo[].end` to the shot end minus 0.1 s (audio length comes from the file; the lint's 3.0 words/s check then reads a longer window, which is safe) so the caption stays up for the whole shot.

**m6. Topic scale.** The five rows in the narrow take are 496 x 293 source px (x 712-1208, y 147-440), not "about 250 tall" as the script says. At 16:9 scale 3 (640 x 360 window) the list fills 78% x 81%, with margins of 72 px each side and 27 / 33 px top and bottom, so scale 3 fits and shows only the rows. At scale 2 (960 x 540) the same rows fill 52% x 54% and the window also takes in the panel title and the top of the empty reading pane (both hidden by the retake, so scale 2 shows an empty dark panel round them). Use 3 at 16:9, 1.6875 at 9:16 (window 640 px wide), and 2 at 1:1 (3 does not fit: 360 < 496; at 2 the list leaves 22 px each side). If `t04c` hides the tabs and count line with `display: none` the list moves up by about 62 px; centre by the list's own box (mark `frame:list`), not by a fixed `cy`.

**m7. v28 and v29 are batch lines.** Neither exists. The script's bounds hold only if the clips come back under 6.663 s and 3.192 s (as scripted) or under 6.27 s read and 2.971 s (as M3 repositions). Voice them first, and gate the other 12 trailers against the tighter figure.

**m8. Silent walk (sound off, all three aspects).** A viewer reads: hook (caption, with the ruling), the open card and v1, v20 over the voicemail list, the red card, v4 over a From line that fills with a name and then an address, Tom's reply (the words "keep it quiet" match v23), the blue card, the voicemail's first line "Hi, it's Ravinder" under v25, the email subject "Need this paid today" under v26, Graham's four captions, the pick (see M5), the lesson card, then the close. The thread holds with the sound off. Weak points: the address row fills at about 3.9 s, after v4 ends (3.68 s), so the caption is gone when the picture lands (hold the v4 caption to the cut, see m5); the topic list never shows which row is the "copied voice", so the sentence carries the claim alone.

**m9. Not clear in the script: music end.** 91.43 s + 73.736 s = 165.166 s against a stated track length of 168.56 s (3.39 s spare). I did not open the track; the figure is the script's own.

## Sound-off check on the rules

| Rule | Result |
|---|---|
| S1 (no shot over 4 s without narrator or cast) | Pass at shot level. Longest voice-free stretch inside a shot is the pick options (M5) |
| M3 / M4 | Pass. Every unvoiced line below v27, v28, v29 has a counted reserve. v27 has none; if it comes back over 7.084 s a beat has to be found (script says so). v25's gate (0.421 s) is the least comfortable |
| M5 | Fail until the ruling is applied (M1). Lines are all at or under 28 |
| M6 | To do with M1: `caption_breaks: true`, no `speaker` on hook, office, pick |
| M7 | Pass: every narrator caption with breaks is in `vo[].caption` |
| M9 | Pass |
| M10 | Pass: 175 beats, 73.736 s |
| M11 | Pass for hook and office once the bubble is hidden; pick needs the subtitle bar hidden in `t06` (M1) |

## Fix list in order

1. Add `ca.timing` and write the close's props out in the script (M2); decide the v28 route (M3).
2. Add the cast caption cue table, hide the `t06` subtitle bar and the bubble (M1).
3. Re-scale hook and office to 2 / 1.125 (cx 0.40) / 2 (M4).
4. Rebalance beats for a 2.5 s options hold: office 16, pick 15, close 8 (M5).
5. Minor edits m1 to m7; after voicing re-run every gate on the real clips and set `reveal.at` and `vo[].end`.

## Not checked

- Any render, contact sheet or frame of the new takes (none exist). `t01r`, `t02c`, `t04c`, `t05`, `t06` are unrecorded; their geometry is taken from the 23 Nov takes.
- How the 9:16 output fills a 1080 x 1920 frame from a 1080-px-tall source at 1.125 (the engine's layout, not the script).
- The 1:1 overflow in M3 by a render; it is from the code's formulas.
- Whether the chat view in `t06` hides "[Say nothing]" or shows the subtitle bar at 9:16 (script's own dry run covers it).
- The music track's length and bpm; loudness; `.srt` output.
- Whether Tom's reply (beat 6) frames cleanly; the script has its own fallback.
- Sell, truth and wording against S2 to S7, T1 to T11 (not this review's brief). Scenario and ink files were not opened except the Graham lines in `graham_whitfield_ambient.ink`.
