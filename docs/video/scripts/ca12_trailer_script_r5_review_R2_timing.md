# ca12 trailer script r5: R2 timing and silent-viewing review

Reviewed: `docs/video/scripts/ca12_trailer_script_r5.md` (2c118b3e8), against `docs/video/recipes/ca-trailer-rules.md`. Reviewer: Sonnet 5.5, 27 Nov 2026. Script not edited.

Result: 0 Blocker, 3 Major, 13 minor.

How it was measured (no renders, no encodes): ffprobe and `silencedetect` on the cached VO clips and on `t14_lorna_noblame.trimmed.mkv`; single frames pulled from `t14` at 16.12, 16.5, 18.0 and 20.2 s; `lint-edit.mjs` on probe edits (open card plus one close shot of 11.586 s, in the scratchpad `probe/`); eleven single stills of the close card and the open card through `renderStill` (one bundle, nice 19) at 9:16, 1:1 and 16:9; `timeline.js` (`closeFrames`, `closeStages`, `visibleRect`), `CaClose.tsx` and `CaVo.tsx` read for the layout rules; the music analysis `tools/video/edits/music/gently_decaying_75.json`.

## Majors

### M1. The 9:16 window is 540 source pixels wide, not 960, so four wide shots clip

The script says "9:16 at 1.125 is 960 wide" (Framing per aspect, line 172). `visibleRect` computes the output scale as `s = s0 x zoom`, and for 9:16 `s0 = max(1080/1920, 1920/1080) = 1.7778`. So the M1 values are zoom values, and they give output scales of 1, 2 and 3:

| 9:16 zoom | Scale | Source window (w x h) |
|---|---|---|
| 0.5625 | 1 | 1080 x 1920 (the source is only 1080 high, so bars above and below, as ca16 `t04b`) |
| 1.125 | 2 | 540 x 960 |
| 1.6875 | 3 | 360 x 640 |

16:9 and 1:1 are as the script says (`s0` is 1, so zoom 2 is 960 x 540 and 540 x 540).

Shots the script puts at 9:16 zoom 1.125 that are wider than 540 source pixels:

- `kit_a`: dialog 840 px.
- `flip`: panel 736 px.
- `same_trick`: card about 560 px.
- `choice`: the card and the four buttons (width not yet known; it is at least the card).

All four clip at 540. The script's own reason for putting them at 1:1 scale 1 (they do not fit 540) applies equally to 9:16 at zoom 1.125.

Fix: 9:16 at zoom 0.5625 (scale 1, 1080 wide) for `kit_a`, `flip`, `same_trick` and `choice`, with the bars the ca16 `t04b` shot accepted. Correct line 172 to "9:16 at 1.125 is 540 wide (960 tall)". The 540 x 540 fit tests the script already writes for 1:1 at 2 also decide 9:16 at 1.125 (same width, taller), so `hook`, `topic`, `watch` and `kit_b` need no extra test. `lorna` at 9:16 1.125: window 540 x 960 centred on x 1330 is [1060, 1600]; Lorna's body spans 1100 to 1560 in the frames, so she fits with 40 px each side.

### M2. 1:1 close, stage 1: the v28 caption covers the episode name and the chips

Measured with a probe edit (script's close, `ca.timing` tag 1.0, v28 start 0.1 s into the close, three-line caption). 16:9 and 9:16 are clean. At 1:1 the caption box starts at y 802 and the name sits at y 795 to 860, so the box overprints "Visitors and tailgating", the "Also inside:" label and two of three chips; the chips drop to the 24 px fallback size because nothing fits above the caption (`blockLayout` falls through all sizes). Moving the mark up with `ca.layout["1:1"].mark_y` does not rescue it: at 0.14 one chip is visible, at 0.08 two, the third is still behind the box (stills `F14_1x1_f279.png`, `F08_1x1_f279.png`).

At 9:16 (stills `B_tag1_9x16_f279` and `_f288`) the chip block is the same at the cue's last frame and after it ends, so there is no resize jump. At 16:9 the chips end 25 px above the caption box: tight, clear. The v28 cue ends at 65.661 s, 0.445 s before the split, so it cannot meet the plate at any aspect; if the voiced clip overran the split, `CaVo` lifts the caption above the plate.

Fix, in order of preference:

1. Component: let `CaClose` lay the chips out in a row at 1:1 when the stacked layout does not fit at 32 px. Three chips at size 32 are about 890 px wide (the 16:9 row at 56 is 1560), inside the 972 px limit, and one row is about 50 px high instead of 200. With `ca.layout["1:1"] = {"mark_y": 0.08}` the room above the caption is about 137 px, enough for the label and the row. Not built or rendered; needs a frame check.
2. Edit-only fallback: a 1:1 edit file with `ca.vo_caption: false` and the three lines in `ca.only` (the caption is then off, so the words are printed once, not twice). Still needs the same space, so it only works with the row layout.
3. If neither is wanted, drop to two chips at 1:1 (not supported per aspect) or accept 24 px chips. Not recommended: M5 exists so the course page reads muted.

### M3. `lorna`: the game's subtitle bar is in frame at 1:1, and shows the previous line at the start

Frames at 16.12 s show the bar still holding the previous line ("That's the desk done...", two lines, bar top at y 895) until Lorna's line starts at 16.508 s (marker). From then the bar carries "Nobody's in trouble for slowing a pushy visitor down.", the same words as the burned caption. The Skip button (x 1385 to 1555, y 975 to 1035) and the close X (top right, y 18 to 42) are also in frame.

The script (line 139) masks the bar in 16:9 only. At 1:1 scale 1 the window is the full 1080 height, so the bar and Skip button are in frame (x window [790, 1870]); at 9:16 zoom 1.125 the window is 960 tall and a strip of the bar top is visible unless cy is set to put the window at y 0 to 960. M11 says the bar is never doubled in any aspect.

Fix: one source-level mask in the take's `masks` list, as the ca16 hook did: `{x: 0, y: 885, w: 1920, h: 195, color: "#000000"}`, which covers the bar in every aspect, both bar states and the Skip button; add `{x: 1850, y: 0, w: 70, h: 60}` for the X in 16:9. At 9:16 also set cy so the window ends at or above y 885 (or rely on the mask).

## Minor

### m1. Beat grid offset 0 holds
`gently_decaying_75.json`: period 0.6815 (88.04 bpm), `beat_offset` 0.21, `first_downbeat` 0.891 in track time. The in-point 88.123 gives (88.123 - 0.21) / 0.6815 = 128.999 beats and (88.123 - 0.891) / 2.726 = 32.0 bars, so it is on a beat and on a downbeat; the analysis bar list has a bar at 88.122. Offset 0 from the in-point is right. Drift over 104 beats between 0.6815 and 60/88.04 is 0.0008 s. The 70.877 s end falls on a bar line (26 bars). In the edit list write `beat: {bpm: 88.04, period: 0.6815, offset: 0}`.

### m2. Cuts are on the grid but not on frames
Every cut is `n x 60 / 88.04` for a whole `n` (checked for all 17 boundaries). At 30 fps the boundaries are 0.07 to 0.49 frames off a frame line (beat 55: 1124.49). Round each cumulative boundary, not each duration, so the total stays 2126 frames (70.867 s). The close then is 348 frames (11.6 s) and the split 204 frames (6.8 s). The tightest VO slack is v2 at 0.326 s and stays 0.32 s or more after rounding (every start on a cut moves with it).

### m3. VO gates and reserves reproduce
Recomputed: v20 4.56 s (slack 0.79), v21 2.85 (0.46), v22 3.42 (0.57), v23 2.85 (0.61), v24 3.42 (1.25), v25 3.42 (1.25), v26 6.84 (0.56), v28 6.27 (0.45), all at 1.75 words a second. Reserves: v20 3.99 (1.36), v21 2.28 (1.03), v23 2.28 (1.18), v24 2.28 (2.39), v25 2.85 (1.82), v26 3.99 (3.41). No negative slack, none under 0.3 s. Clips: v1 5.112 s (same file as ca16's: identical md5; slack 0.34), v2 2.400 (0.33), v7 1.632 (0.41); all three trimmed tight (speech runs to within 0.05 s of the end). `ca12/vo/Sulafat_v2/LINES_v2.md` still says v1 is 4.704 s: stale, do not quote it. v29: ca16 `v30` (9 words, 4.992 s) and ca15 `v11` suggest about 2.5 to 2.6 s for "Learn on Hacktivity.co.uk."; 1.97 s of tail leaves room for 3.5 s.

### m4. Lorna's words a second
"Nobody's in trouble for slowing a pushy visitor down." is 9 words. `silencedetect` at -40 dB: speech 16.579 to 19.415 s, 2.836 s, 3.17 words a second (3.28 at -30 dB; the game's marker `durMs` 3240 gives 2.78). The script's 3.17 is right, and over the 3.0 limit; owner question 1 stands. The caption is up the whole 4.089 s, so a muted viewer has 4.09 s for 9 words. Window 16.12 to 20.21 is clear: the line ends 0.14 s before the previous line's end marker plus the gap, `chat-closed` is 20.303, and the frame at 20.2 s still shows the chat.

### m5. Hero beat holds
v23 ends 29.529 s, Yusuf's room entry is at 30.143 s: 0.614 s clear (limit 0.3). Yusuf's clip (2.568 s) ends at 32.711 s and his speech at 32.415 s, 0.30 s before the cut; v24 starts 32.812 s. Jo's first sound at 33.03 s is 0.32 s after the out. The 8-beat fallback: tailgate in 27.260 s, v23 reserve ends 29.64 s, entry 30.142 s, 0.50 s clear. Two things the take must prove, neither checkable until it exists: Yusuf's line is only "Delivery? Studio's straight through." when `pretext_merrin_front_desk_outcome` is not `got_it` (att `:2325`; otherwise he says "Morning. Mind the step."), so the setup conversation must end on "leave it at the desk"; and Jo's 0.32 s margin is the sum of `barkDelay` 2600 and 0.289 s of clip, so run `silencedetect` on the take rather than trust the sum.

### m6. Close card: `ca.timing` has to be explicit, and lint will not warn if it is missing
Without `timing`, `closeFrames` puts the tagline (and so stage 1) at frame 64/90 of the shot: 247 frames at 11.6 s, after the split at 204. Probe `A_default`: lint is clean (0 errors; its stage-1 warning only fires when there are no chips) and the still at 6.3 s into the close shows the halves still sliding, no name, no chips (`A_default_9x16_f279.png`). The script is right to set it. Lint's own check is `split > timing.tag`, so nothing catches the missing `timing`. Suggest a lint error when `stages.split <= default tag time`.

### m7. Proposed `ca.timing` values (all five keys are required, rising order)
Lint results: both lint with 0 errors; the shot has `ca.alsoInside` (3 chips of 20, 16, 25 characters), `ca.stages {split: 6.815}`, `ca.cta`, no `ca.only`, no `ca.tagline`, v28 captioned, v29 `onCard: "hide"`.

- Script as written (tag 1.0): `{"slide_end": 0.3, "shrink_end": 0.6, "text": 0.7, "url": 0.8, "tag": 1.0}`. Stage 1 is 1.0 to 6.815 s, 5.8 s. The halves, the shrink and the name all land inside one second, against 3 s in the house default. Rendered at 9:16 f108 (0.6 s in): mark formed, text not yet.
- Recommended: `{"slide_end": 0.6, "shrink_end": 1.0, "text": 1.1, "url": 1.2, "tag": 1.4}`. Stage 1 is 5.4 s, plenty for three short chips; the entrance still reads as a motion. Lint-clean, not rendered.
- Stage 1 is non-empty with either (shown at 9:16 and 16:9; 1:1 see M2). `url` is only used by unstaged cards (staged cards show the plate at the split), so its value only has to keep the order.

### m8. Music against the cut
From the analysis file the track is quiet (rms 0.04 to 0.06 against 0.15 elsewhere) from cut time 13.63 to 19.08 s (topic end, red card, `kit_a` start) and from 43.61 to 51.79 s (end of `same_trick`, the whole silent `choice` shot, the start of the lesson card). Lifts land at 19.08 and 21.81 s (`kit_a`, `kit_b`) and at 51.79 s, about where "Then walk them to reception" is spoken. Strong hits at 27.26 and 28.62 s sit under the hero. So the note "Keep the music up in both [silent shots]" cannot be met for `choice` with this in-point: it is the quietest bar of the piece. That quiet bar is a decent hush before the lesson. Decide it (accept, or gain-automate that stretch) in the edit list; do not leave the note as written.

### m9. Silence is long across `same_trick` and `choice`
S1 passes per shot (`choice` is 3.408 s), but the narrator is silent from v25's end at 43.047 s to v26's start at 47.806 s: 4.76 s, in the quietest music (m8). Options: start v25 later (it has 1.25 s of slack; starting at 40.5 s leaves 0.3 s clear and shortens the gap by 0.9 s), or give `choice` a pointer sound. Not a rule breach; mention it to the owner with the answer.

### m10. `tailgate` at 9:16 "following the courier" conflicts with line 187
Line 187 says `watch` and `tailgate` share one static camera and one scale. Line 181 has the 9:16 `tailgate` following the courier. The only pan mechanism in `framingAt` is `pushin` (focus moving), which M1 forbids on gameplay. State one crop. If the wait spot and the door are more than 540 source px apart (the 540 x 960 window), use 0.5625 for both shots at 9:16.

### m11. Sound-off reading
Each shot has a caption, a chip or a card that carries it. The one thing a muted viewer cannot get is the cost in v24 ("You're in, among the client plans."): its caption is up over the flip panel for 4.77 s and the panel says "The door held, so nobody had to say yes", so the cost is in text only. Fine. `kit_b` (2.045 s) is the only shot with nothing but a chip; the figure turning yellow is the point. The lesson card's body is revealed at 4.4 s, 3.1 s before the end; v26's "Then" falls at about 4.1 to 4.3 s into the card, so the reveal should be set from the clip (script already says so).

### m12. Captions, chips and card lines
Counted every caption, chip, card title and body, plus the 6 reserve captions: the longest line is 28 ("Can I help you find someone?"); then 27 (v21, v28 line 1, the lesson body), 26 and 25. None over 28. The v1 caption on the open card was rendered at 1:1 (`G_open_1x1_f100.png`): clear of the title plate and the seat tabs.

### m13. Scale vocabulary
M1 in the rules gives 9:16 values as 0.5625, 1.125 and 1.6875 without saying they are zoom values (scales 1, 2, 3). That caused M1 above. Add one line to the rules and to the script's framing paragraph.

## What was checked and found fine

- Integer scales: every row in the script's table is in the allowed set; the only fault is the window arithmetic in M1. `lorna` is 1 / 1.125 / 1 as M2 asks.
- Cuts on the grid: all 17, m1 and m2.
- Close as one `ca_close` of 17 beats (11.586 s) with `stages.split` 6.815: accepted by lint, no `ca.only`, no tagline (the component draws the tagline only if the edit sets one, in stage 2 only), `onCard: "hide"` suppresses v29 (the plate shows the same words), v28 captioned at the foot in stage 1.
- `t14` frames fit their crops at 16:9 (whole frame, Lorna at x 1210 to 1560) and 9:16 (M1); 1:1 window [790, 1870] holds her with the bar to mask (M3).

## Not checked

- The new takes (`t22`, `t23`, `t17r`, `t21r`, `t12r`, `t11r`) do not exist, so every fit test, mark and audio margin that depends on them is untested: the 540 x 540 and 540 x 960 fits for the lobby, the hook's tap and door order, Jun's speech end against the tailgate in, `choice` card width, and the hero's room-entry timing.
- The join effects (seam, dissolve, glitch) at the cards were not modelled; the script gives no joins, so VO starts on card cuts could overlap a join's frames.
- No encode or full render, so loudness, ducking and the music's fade were not measured.
- 9:16 bars (zoom 0.5625) were not rendered; M1's fix relies on the ca16 precedent.
- The proposed row layout for 1:1 chips is a code change that was not built.
- Probe files: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/probe/` (edits `A_default`, `B_tag1`, `C_rec`, `F14`, `F08`, `G_open` and the stills). Not committed.
