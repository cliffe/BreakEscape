# ca20 trailer script r3: review R2, timing and silent viewing

27 Nov 2026. Script reviewed: `docs/video/scripts/ca20_trailer_script_r3.md` (97482462c). Rules: `docs/video/recipes/ca-trailer-rules.md`. Method: probes, ffmpeg single frames and arithmetic only, no renders or encodes. The close-card geometry was computed from `CaClose.tsx` and `CaVo.tsx` (formulas re-implemented in Python with the real VT323 and GNF font files); it matches the ca12 r5 R2 probe (1:1 caption top y 802 in stage 1), but no Remotion still was rendered for this review. Calibration of clip lengths: 252 distinct voiced Sulafat lines in the `ca*_trailer_r*.json` edits (ffprobe on the trimmed clips).

**Result: 0 Blocker, 3 Major, 12 minor.**

## What passes

- **Gates (M3).** All 13 lines re-computed: rate read and stops read, window, slack. Every figure in the VO table reproduces. Smallest slack is 0.33 s (v20a, v20b, v29), none negative. Reserve reads are right (v20a 2.85, v20b 2.28, v21 1.71, v22 2.85, v23 5.70, v6n 1.71, v25 5.70, v26 2.85, v27 3.42, v28 3.42), and each is shorter than its primary.
- **v1.** `ca16/vo/Sulafat_v2/trim/v1.mp3` probes at exactly 5.112 s. 3.325 + 5.112 = 8.437 s, 0.73 s clear of the cut at 9.169 s.
- **Beat grid.** All 11 boundaries sit within 0.0005 s of beats 5, 14, 29, 36, 48, 53, 66, 75, 85, 92 and (stage split) 98 at 0.6549 s. The beat counts sum to 92. `buildTimeline` rounds cumulative time to frames, so every start is within half a frame of the grid and passes the lint tolerance.
- **Total.** 92 beats = 60.251 s, plus 14.149 s = 74.400 s. Headroom 0.60 s under 75.0.
- **Captions.** Every caption, reserve caption, chip and card line is 28 characters or fewer in the script text. The longest are 28 ("you play the attacker first.") and 27 (seven lines). Nothing wraps: the widest caption (28 characters, VT323 at 60 px) is 740 px including padding against 972 px (9:16 and 1:1) and 1421 px (16:9).
- **`ca.timing` against the lint.** {0.5, 1.0, 1.0, 1.1, 1.2}: all positive, non-falling, `tag` 1.2 is not past the 14.149 s close. `stages.split` 3.929 is after `tag`, before the end, at least 1.5 s, and stage 2 lasts 10.2 s. `alsoInside` has 3 chips of 28 or fewer; `cta` is set, so there is no W. In frames, split = round(3.929 x 30) = 118, stage 2 starts at about 64.20 s, 0.02 s after beat 98 (invisible).
- **`stages.split` with `ca.only` unset.** Works. `onlyLines` is `[]`, the block is the "Also inside:" label plus chips, the lint warns only when both `alsoInside` and `only` are missing. No voice cue falls inside stage 1 (v28 ends 59.86 s, v29 starts 64.38 s), so `capH` is 0.
- **Integer scales (M1).** 16:9 and 1:1 use zoom 1, 2 and 3. 9:16 uses 1.125 (source-to-output scale 1.778 x 1.125 = 2.000). All centres are whole source pixels (for example cx 0.695833 = 1336, cy 0.444444 = 480, `t05` fallback 1120/258, 1096/500, 1096/370). No `zoomTo`.
- **Hook clause (t10).** Cached clip `tts_cache/ca20_remote_and_mobile_working/e961b33f...mp3` is 8.688 s. `silencedetect` at -40 dB: "minute," ends 5.516 s, onset of "a password" 5.793 s, clause ends 8.396 s. Clause length 2.603 s, under the 2.85 s limit by 0.25 s. The window opens 0.177 s after "minute," ends, so no earlier word is in it. It runs 0.28 s past the clip end, inside the 0.5 s hold. The gap from "page." (2.70 s into the window) to v1 at 3.325 s is 0.63 s. Passes, subject to the cold listen the script already asks for.
- **Shots over 4 s without a voice (S1).** Longest quiet run inside any shot is 2.7 s (list, page_real). Only the close card is quiet for more than 4 s, which S1 allows.
- **Stage 2 plate timing.** Plate arrives 0.2 s before v29 and 6.8 s before v30, as stated.

## Major

### M1. The three-line v29 caption covers the tagline at 16:9 and 1:1 (stage 2 of the close)

Geometry from `CaClose` and `CaVo` (u = 2; caption 60 px VT323, three lines = 214 px tall; stage-2 caption bottom sits 164 px above the foot at 16:9 and 132 px at 9:16 and 1:1; tagline 96 px, two lines = 192 px):

| Aspect | Tagline box (y) | v29 caption box (y) | Overlap | v30 caption box (y) |
|---|---|---|---|---|
| 16:9 | 661 to 853 | 702 to 916 | 151 px: lower 55 px of "Make the choices" and all of "See where they lead" hidden | 822 to 916: 31 px over the foot of line 2 (baseline about 834) |
| 9:16, logo | 1108 to 1300 | 1574 to 1788 | none (274 px clear) | clear |
| 1:1, logo, `mark_y` 0.14 | 683 to 875 | 734 to 948 | 141 px: all of line 2 and the lower half of line 1 | 854 to 948: 21 px over line 2 |

The caption plate is opaque and drawn above the card, so the tagline would be half hidden. It cannot be nudged clear in 16:9 (the mark would have to move up 150 px).

**Fix.** Take the script's own fallback now rather than after a frame check: leave `ca.tagline` unset (a staged close then shows the tagline in neither stage) and keep both captions. Name-to-caption clearance becomes 61 px at 16:9 (name 553 to 641, caption top 702), 67 px at 1:1 (605 to 667, caption top 734) and 482 px at 9:16. Delete "Make the choices · See where they lead" and the two tagline lines from the card description, the 28-character list and "Not checked". The thread is still told by the VO and the chips.

### M2. The close JSON omits `wordmark` and the 1:1 `mark_y`; at 1:1 the name and chips then fail

The script's `ca` block has no `wordmark` and no `layout`. Every comparable close (`ca20_trailer_r1.json`, `ca15_trailer_r5.json`, `ca16_trailer_r1.json`) carries `"wordmark": ["HACKTIVITY","CYBER AWARE"]` and `"layout": {"1:1": {"mark_y": 0.14}}`. The wordmark brings in the logo, which is 165 px tall in the stacked layouts. At 1:1 with the logo and the default `mark_y` 0.3:

- the name sits at y 778 to 840, under the v29 caption (top 734): 106 px overprinted;
- stage 1: the three chips only fit at the 24 px fallback (`blockTop` 868, bottom 1036 of a 1040 limit), against 56 px at `mark_y` 0.14 (`blockTop` 695, bottom 991);
- with the tagline kept, it would also run behind the CTA plate (tagline 856 to 1048, plate top 948).

At 16:9 the chips fit at the full 56 px: row 1522 px against 1728 px available (206 px spare). At 9:16 they stack at 56 px, bottom 1416 of 1880.

**Fix.** Write the full close block into the script: `"wordmark": ["HACKTIVITY","CYBER AWARE"]`, `"layout": {"1:1": {"mark_y": 0.14}}`, plus the existing name, cta, alsoInside, timing and stages. Without the logo (plain wordmark) the 1:1 numbers also pass at the default (`mark_y` 0.3: name 646 to 708, caption 734; chips 56 px, bottom 1032 of 1040, 8 px spare), but 0.14 is the batch standard.

### M3. `snap: true` on the close shot fails the lint

Line 34 says every shot has `snap: true`. The close ends at 74.400 s, which is beat 113.6 (0.40 beat, 0.26 s off the grid). `lint-edit.mjs` checks both start and end of every snap shot, so shot 11 would give "snap: end 74.400 s is off the beat grid". No other close in the batch sets `snap`.

**Fix.** `snap: true` on shots 1 to 10 only; say the close has no cut after it. Do not move the end to beat 114 (74.659 s): it works for the default layout but pushes the owner-question-1 variant to 75.21 s.

## minor

1. **v30 window is tighter than the script says.** The script cites 2.4 to 2.8 s for "Learn on Hacktivity.co.uk." Measured: in `ca16/vo/Sulafat_v2/trim/v30.mp3` the phrase runs 2.20 to 4.99 s (2.79 s); in `ca15/vo/Sulafat/trim/v11.mp3` it runs 2.80 to 5.76 s (2.96 s). Against the 3.10 s window that leaves 0.14 to 0.31 s, with no reserve (fixed wording). It still fits and the film end absorbs up to 0.60 s, but record 2.8 to 3.0 s as the expectation, and say a read over 3.10 s moves the end by the difference (as the script already does).
2. **v29 will probably leave 1.6 to 2.0 s of dead air before v30.** The product trailer's 12-word line ("The only security awareness training where your staff play the attacker first.") measures 4.61 s; v29 (11 words) should be about 4.4 to 4.6 s, ending near 68.9 s, against a gate of 6.27 s and a v30 start of 70.98 s. The same fact makes the 0.60 s and 0.05 s headroom irrelevant in practice: nothing reaches 75 s unless v29 runs 1.8 s over its measured analogue. Suggest the script says: after measuring, start v30 about 0.5 s after v29 ends and let the close shorten (stay at or above 70 s; the cuts do not move). Optional.
3. **Pace cap (3.0 w/s) is covered only for four lines.** In the 252-line corpus 13% of 4-word lines, 14% of 6 to 7-word lines and 17% of 8 to 10-word lines exceed 3.0 w/s. Monosyllabic lines run fastest: "Now it's your turn." 3.55 w/s (1.13 s), "Some of them open." 3.47, "Send it to Kaylee." 3.03. v21 (five syllables) and v6n (four, plus a comma) are comparable: expect 1.3 to 1.5 s, roughly even odds of falling under the 1.33 s floor. v26 (9 words, floor 3.00 s, estimated 3.0 to 3.2 s) and v27 (10 words, floor 3.33 s, estimated 3.4 to 3.6 s) are also near it, and v20b (floor 1.67 s, estimated 1.6 to 1.8 s). The lint's 3.0 w/s warning is computed on the cue window, so it fires if cues are set to the clip length. **Fix.** Extend the "pace cap, measured after voicing" paragraph to every line. The remedy for a fast read is a re-roll (a ca16 v21 re-roll went from 2.832 to 3.768 s, so variance is large), not the shorter reserves, which make v21 and v6n faster still.
4. **Reserves for v21 and v6n point the wrong way.** They are shorter (3 words), so they only help if the clip is too long, which for a 2.39 s and 2.77 s window is very unlikely (the estimate is 1.4 s). The real risk is "too fast"; see 3.
5. **v28 reserve changes the claim.** "No Wi-Fi page needs your password." drops "work". A hotel or station portal can ask for a room number or an email, and the card keeps "work". Reserve wording that keeps the word: "No Wi-Fi page wants your work password." (7 words, 3.99 s, same gate as the primary).
6. **`t05` fallback crop shows the step tabs.** The script says the 16:9 window (x 800 to 1440, y 78 to 438, zoom 3) holds "none of the six-row list or step tabs". Frame at 12.964 s: the tab row spans y 59 to 89 and the close button y 52 to 96, so the top 33 output px show the lower halves of "3 Review", "4 Result" and the cross. The 9:16 fallback (1096/500, y 20 to 980) shows "4 Result", part of "3 Review" and a sliver of the cross; the 1:1 fallback (y 100 to 640) is clean. The card itself (x 836 to 1358, y 120 to 397) is whole and readable, the box is unticked, and no verdict button, tally or tell is in frame. **Fix.** 16:9: cy 280 (0.259259), window y 100 to 460; 9:16: cy 580 (0.537037), window y 100 to 1060; 1:1 unchanged. All still whole pixels at 3, 2 and 2 times scale. The freeze arithmetic is fine: `freezeAt` 12.964 rounds to frame 12.9667 s, inside 9.1 to 15.7, source span 6.6 s is at least 6.549 s, 15.7 s is before the take's end (15.74 s), the card is static from 10.84 to 15.26 s, and the -60 dB gain mutes the 10.49 s click.
7. **v1 caption touches the SPOT THE FAKE tab at 1:1.** The v1 plate (three lines, 214 px) bottoms out 65 px above the foot (y 1015); the bottom-left seat tab sits at y 1008 to 1064. In the r1 1:1 render the plate and the DEFENDER tab already touch; `SPOT THE FAKE` is 13 characters, about 350 px wide, so the overlap grows to x 184 to 364. **Fix.** `voPos: {"1:1": "top"}` on the `open` shot (plate at y 75 to 289, clear of the card at about 350). Not checked in a render.
8. **Stacked captions rest on the CTA plate.** At 9:16 and 1:1 `CaVo` assumes a 32 px plate font, the plate really uses 72 px (the 25-character address fits 864 px at 72), so the caption bottom (h - 132) equals the plate top: no gap, and the divider line is hidden. 16:9 has 24 px of gap. This is engine behaviour shared by the batch, not ca20; note it for the frame check, not for this script.
9. **v6n caption is hidden although M5 says every voiced line.** The card carries "Now it's your turn" and the tab `SPOT THE FAKE`; "Next, spot the fake." is only in the `.srt`. A sound-off viewer gets the idea from the tab, so this is defensible, but the card has room above the CYBER AWARE plate for the 20-character caption. Either show it, or say in the script that the tab carries it. (v28 hidden is fine: the card prints the same words.)
10. **Caption dwell on the short second cues.** "It's a fake." (12 characters) and "Nothing else." (13) will be on screen for about 0.8 to 0.9 s if the cue is set to the voice; "That's the scammer's trick." (27 characters) for about 1.4 s, 19 characters a second. Cues may run past the voice end (the lint only warns when the voice outlasts the cue): set `end` to the clip end plus the slack minus 0.1 s (v21 +0.3, v26 and v27 second cues +0.4).
11. **Sound-off and the topic shot.** For 9.8 s the viewer reads a 31-word situation card ("The café Wi-Fi list shows two networks...") while the captions run in the scammer's voice ("Name a hotspot after the café."). Both are readable in 9.8 s, but the two texts compete and the card is in the victim's voice. Frame check at 16:9 zoom 2 that the two-line caption plate (154 px, y 861 to 1015) does not sit over the situation text; not checkable without the take.
12. **Not verified because the takes do not exist yet:** the `t08` option-list selector, the lead-card element, whether a triage card can be left without a verdict, the hotel and sign-in card heights against the zoom-2 window (540 px at 1:1, 960 px at 9:16 source), and "exercise" and "Break Escape" in any panel. All stay in the script's "Not checked".

## Answers to the specific questions

- **Three-line v29 caption against the tagline:** collides at 16:9 (151 px) and 1:1 (141 px); clear at 9:16. See M1; fix is to leave the tagline unset.
- **Three chips in 16:9:** fit in one row at 56 px (1522 of 1728 px). Stacked at 9:16 and at 1:1 with `mark_y` 0.14 they also fit at 56 px; at 1:1 with the logo and default `mark_y` they fall to 24 px.
- **Full `ca.timing` against the lint:** passes (listed above). Needs `wordmark` and `layout` added (M2) and `snap` removed from the close (M3).
- **`stages.split` with `ca.only` unset:** works.
- **v1:** 5.112 s confirmed, 0.73 s slack.
- **Headroom:** 0.60 s is more than the film can use; the realistic v29 and v30 are 2 s and 0.1 to 0.3 s short and over their windows respectively (minor 1 and 2). The 74.95 s variant has 0.05 s, but is safe for the same reason (v29 12 words at about 4.6 s against a 6.87 s maximum).
- **t05 freeze:** works; crop fix in minor 6.
- **t10 window:** passes (hook section above).
- **Integer scales:** pass.
- **Sound-off:** reads in order hook, title, three scammer-voice lines, pick, outcome, tab-labelled turn, three pages, lesson card, chips, plate. v6n and v28 are carried by the card; see minor 9 to 11.

## Not checked

- No Remotion still was rendered: close-card collisions are computed, not seen. The ca12 r5 R2 probe agrees with the arithmetic at 1:1.
- The ca13 clips that "could serve both" v29 and v30: ca13 is being re-scripted separately.
- New takes (`t08`, `t09`, `t10`) are unrecorded; every frame claim about them is the script's.
- Whether a plain `ca` card with `seat: "defend"` passes the lint (the component supports it).
- Colour and contrast of the chips and the CTA plate; the music duck and loudness.
