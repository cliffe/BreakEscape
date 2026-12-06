# ca13 trailer script r4: R3 timing and silent-viewing review

Reviewed: `docs/video/scripts/ca13_trailer_script_r4.md` at d9b91ba4a (117 beats, 73.895 s), against `docs/video/recipes/ca-trailer-rules.md` at b071fcc8f. The script was written to M1 to M15; M16 to M18 arrived after it and are applied here. Method: arithmetic on the beat grid and the M3 gate, `ffprobe` on the batch clips, `silencedetect` on `t06`, frame grabs cropped to each aspect's window from `~/video-takes-local/ca13/takes/`, a rebuilt close probe (lint, then nine stills), and the caption geometry read from `CaSeats.tsx`, `CaVo.tsx` and `ca.tsx`. The writer's scratch folder `ca13r4/` was gone, so the probe was rebuilt from the script's close-card table. Scratch: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca13r4R3/`.

Count: **0 Blocker, 1 Major, 7 minor.** Length, rows, gates, captions, the close layout and every R2 timing finding check out. The Major is the `reply` framing in 16:9, which the conversation view's real geometry does not allow at zoom 2.

## Results at a glance

| Check | Result |
|---|---|
| 117 beats, 73.895 s, 13 rows | Pass. Each row's beats and seconds recomputed; hook 2.526, halves 31.58 and 29.05, close 10.737, cards 23.37 s (32%) |
| VO gates, 12 lines | Pass. Every row recomputed to the millisecond; tightest v22 at 0.331 s; all reserves re-gated (slack 1.00, 2.61, 1.59, 1.53, 1.09) |
| 3.0 words a second | Pass. Governing reads are 1.75 w/s; measured clips 1.76 (v1), 2.08 (v2), 2.31 (`only`), 0.98 (`cta`) |
| Batch clips | `only.mp3` 4.752 s against a 6.447 s ceiling; `cta.mp3` 3.048 s against 3.29 s, ends 73.353, 0.542 s clear. Pass, but not cited (minor 1) and the CTA tail is under M17's 0.8 s (minor 2) |
| v29 forecast 2.8 to 3.0 s | Real clip is 3.048 s, 0.05 s over the forecast, 0.24 s under the ceiling |
| Split at 6.947 s | Valid: beat 111, after `timing.tag` 1.0, lint 0 errors. Better one beat earlier (minor 2) |
| M13, v28 0.6 s before its text | Needs no extra beat: start v28 at 1.0 s into the card (minor 3) |
| Captions at most 28 characters | Pass for all 17 broken captions, reserves, chips, card titles, tagline lines and the plate (longest 27) |
| Close stills, 3 aspects x 2 stages | Pass. No overlap. 1:1 stage 1: last chip ends about 50 px above the foot |
| `t09` take spec timing | Arithmetic holds (list 2.92 s, glide to 3.72, hover 1.6, click 5.316 s = 62.158 s). Framing does not (Major 1) |
| 9:16 office caption at cy 600 | The 3-line cue covers the keyboard and the foot of the screen; its second cue also lags the words (minor 4) |
| Hook and office crops on `t06` | Pass. Monitor, desk and Graham in frame in all three; no black strip at x 328 |
| `build` crops on `t01`/`t01b` | Pass. Settled composer at the in-point, mask boxes hold, "It landed" outside 16:9 and 1:1 |

## Major

### Major 1. The `reply` shot cannot be framed at zoom 2 in 16:9 as written, and the framing note about Graham's portrait is wrong in every aspect

No `t09` exists yet, but the conversation view is a fixed layout and `t04_gwen_flip` (12.5 s) shows it at 1920 x 1080. Measured there:

- The text bar runs from about y 900 to 1060. Its text column, the speaker's name (yellow) and the line, spans about **x 360 to 1355**, roughly 1000 px. A "Skip (space)" button sits at about x 1380 to 1560, y 975 to 1040.
- The portrait stands right of centre: body about x 1120 to 1620, **face about x 1220 to 1400, y 120 to 340**.

What follows for the script's windows:

- **16:9 at zoom 2** (x 480 to 1440, y 540 to 1080): the column is 120 px wider than the window on the left, so reply text is cut. The script's own rule then sends 16:9 to "zoom 1, whole frame", where the reply list prints at about 16 output px. M18 asks about 32 px for text that carries the point, and here the reply list is the point. The Skip button's left 60 px would also be in the zoom-2 window.
- **"Graham's portrait fills what is above it"**: at zoom 2, bottom-aligned on the bar, the window starts at y 540, so his face (y 120 to 340) is out in 16:9 and 1:1; only the torso shows. In 9:16 (x 690 to 1230) the face is horizontally outside the window as well, and the slice of torso is at the right edge. If the take ever does put his face in the 9:16 window, `voPos: "top"` puts v27's 3-line caption (about output y 80 to 270, source y 160 to 255) across it.

Check 8 ("Graham's portrait is recognisably the man at the desk") cannot pass on a face that is out of frame. The bar's yellow name label does the same job for a muted viewer, and better.

Fix:

1. Give `t09` the same column stylesheet as `t09b` (`.person-chat-dialogue-text` and `.person-chat-choices-container` at 520 px, centred on x 960), or render 16:9 from `t09b`. Then 16:9 at zoom 2, cx 0.5, cy 0.75 holds the name, the question and all three replies at 32 px. Keep zoom 1 out of the fallbacks.
2. Add to the `t09` hide list: the Skip button (log its box under `hidden`), as the countdown already is.
3. Rewrite the framing note: at zoom 2 the window shows the bar, the replies and Graham's torso; his face is above the window; the bar's name label "Graham Whitfield" names him. Change check 8 to "the name label and the cardigan match the man at the desk".
4. Add `portrait-box` and the name label's box to the acceptance test: the label must be whole in every aspect's window.

Graham's portrait position is inferred from Gwen's view (same component). If `portrait-box` puts his face somewhere else, items 1 and 2 stand and item 3 is re-read from the take.

## minor

1. **M16: the batch clips are not cited.** The VO table has v28 and v29 as "to voice", the status line says ten to voice, and line 77 says "two cached clips (v1, v2) and ten to voice". Both exist: `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s, 2.31 w/s) and `.../cta.mp3` (3.048 s, 0.98 w/s). Fix: cite those paths, mark both measured, recount (four cached, eight to voice), replace the v29 forecast paragraph with the measured 3.048 s (0.24 s under the 3.29 s ceiling), and keep question 9 as the fallback if the owner's listen rejects the brand word and a spare (`cta_c`, 2.880 s) comes in. Rename the ids in the table to `only` and `cta` so they cannot be confused with per-episode v28/v29 files.
2. **M17: the CTA's tail is 0.542 s.** With the measured clip, stage 2 is 0.2 s lead + 3.048 s + 0.542 s tail. M17 asks for at least 0.8 s. Stage 1 has the slack: with the `only` clip at 4.752 s, the printed line stays up 1.2 s after the voice (1.8 s on the script's 0.4 s start). Fix, keeping 117 beats: move `stages.split` to 6.316 s (beat 110, 69.474 s); `cta` at 69.674 s ends 72.722 s, tail 1.173 s. Stage 1 text is then on 5.3 s (64.158 to 69.474), enough for three lines and three chips. With minor 3 applied, `only` ends 68.910 s, 0.764 s before `cta`. The lint still passes (split 6.316 is after `tag` 1.0 and before the end). Alternative: question 9's extra beat (118 beats, 74.526 s, inside M10), which leaves the split where it is.
3. **M13: v28 starts 0.6 s before its text, and does not need the extra beat.** The rule says spoken text should be on screen when the voice starts. Stage 1 comes on at `tag` 1.0 s; the script starts the voice at 0.4 s on the grounds that the halves meet then. With the 4.752 s batch clip there is no need: start `only` at 1.0 s into the close (64.158 s). Ceiling to `cta` at 70.305 s is 5.847 s (or 5.216 s with the split moved one beat), both over 4.752 s. The voice then lands with the words, as ca06 r6 does (+1.20 s). Update line 81 and the close timeline.
4. **Office captions: the 3-line cue covers Graham's keyboard in 9:16 and 1:1, and "for a recall." lags its words by about 0.8 s.** Geometry from `CaSeats.tsx`: a 3-line cast caption is 258 px tall (56 px type). In 9:16 it sits 96 px off the foot, top at output y 1566. The monitor is at output 1490 to 1630 in the cy 600 window (screen 1490 to 1580, keyboard 1590 to 1620), so the box covers the keyboard and the bottom 14 px of the screen. 1:1 top is 768 against a keyboard at 750 to 784. 16:9 top is 779, which touches the keyboard's last 5 px. A 2-line cue is 70 px shorter and clears it in all three (9:16 top 1636). `silencedetect` (-32 dB, 0.05 s) on `t06` 10.34 s on: speech 0.40 to 5.20 (word gaps at 0.75, 1.53, 2.17, 2.42, 3.46, 4.75), pause 5.20 to 5.84, "Reply's drafted." 5.84 to 7.15, "Just send it?" 7.27 to 8.28. The script's second cue shows "for a recall." at 5.96 s, after it has been said. Fix, four 2-line-or-less cues, every line at most 28: 0.45 to 2.45 "Assistant says\nPennine Oat Mills" (14, 17); 2.50 to 5.50 "need our customer list\nfor a recall." (22, 13); 5.84 to 7.20 "Reply's drafted." (16); 7.27 to 8.70 "Just send it?" (13). Confirm the 2.45 s boundary on a still. The `.srt` takes the same four cues.
5. **`topic` glide times do not add up.** The take spec gives hold 9.0, glide 1.9, rest 0.6, click, and a window ending 0.3 s before the click. The glide then starts at click minus 2.5 s, which is **6.011 s** into the window (14.222 s in the trailer), not 5.7 s (13.9 s); it ends 7.911 s in, and the pointer rests on the button for the last 0.3 s. The beat table's "over the last 2.5 s" is 2.2 s. Fix: correct the three figures (6.01 s, 14.22 s, last 2.2 s), or lengthen the glide to 2.2 s if 13.9 s is the wanted start (then rest 0.6 s and nothing else moves).
6. **M18 text sizes are not stated, and two fallbacks print game text at about 14 px.** M18's check wants the framing table to give each panel's output text size. Measured: the hidden line in `t01` is about 13 to 14 px type (cap height 10 to 11 px), so at scale 2.0 it prints at 26 to 28 px in every aspect; the assistant's reply in `t02b` is the same size. That is close to "about 32" and readable, but say so. Two fallbacks go under it: `topic`/`summary` 1:1 "zoom 1 at cy 0.5 if title bar to reply foot is over 540 px", and `fake_open`/`fake_hidden` 1:1 "otherwise cx 0.5, cy 0.5, zoom 1". Both print at about 14 px. Fix: state the sizes; replace the zoom-1 fallbacks with "zoom 2, centred on the reply (or revealed line), title bar allowed out; the chip names the window". On `t02b` the title bar top (y 40) to the reply's foot (about y 380 after the click, disclaimer line included) is about 340 px, so the zoom-2 window fits; give its centre as a number, cy 0.287037 (310) for a window y 40 to 580, instead of "540 px tall from the top of the title bar". Optional: `summary` 16:9 can go to zoom 3 (window 640 x 360): the reply box is about 530 px wide, so it fits and prints at 39 to 42 px. It is a cut from `build`, not a push-in.
7. **Small items.** (a) The music paragraph says "the open ... change" lands on the 8.18 s hit; that cut is `topic` (the open card ends there). (b) The 9:16 and 1:1 amber patch has no colour; R2 sampled `#161d30` beside it on `t01b`. (c) The 16:9 `build` window cuts the "Send as" label in half at its top edge (source y 100 to 115), and the 16:9 hook window shows a pair of feet and a sign's lower edge along its top edge. Neither can move without losing the foot of the frame; leave them and look on the render.

## R2 timing findings: status

| R2 finding | Status in r4 |
|---|---|
| Major 1, complaints task in `topic`/`summary` | Fixed in plan: re-take `t02c`/`t02d` hides it by stylesheet, logs the boxes before and after the click, and has the reply text as an acceptance test. Patch boxes kept as the fallback with the right numbers. Window timing checked: 8.511 s needed before the click against 11.5 s held, 5.484 s after against 6.5 s |
| Major 2, 9:16 crop misdescribed | Fixed. `t02d` at 520 px; 540 x 960 window x 690 to 1230, y 0 to 960 holds the title bar (y 40 to 70 on `t02b`). Fallback note on `t02b` corrected |
| Major 3, close fails M13 at 1:1 | Fixed. My rebuilt probe (open plus close, the script's fields, `only` and `cta` hidden on the card at the batch lengths) lints with 0 errors. Stills at close +1.0 s, +3.0 s and +9.0 s in each aspect: stage 1 shows name, three `only` lines, "Also inside:" and three chips (one row at 16:9, stacked at 9:16 and 1:1); stage 2 shows name, two tagline lines and the plate. Nothing overlaps. 1:1 logo top at y 152 (`mark_y` 0.14) |
| minor 1, v29 forecast | Fixed, now superseded by the 3.048 s clip (minor 1 here) |
| minor 2, music grid | Fixed |
| minor 3, red card on the quietest point | Fixed: beat 26, 16.421 s. v20 (slack 1.27), v2 (start 16.621, slack 0.558) and v21 (start 19.679, 0.431 to v22) re-gated correctly. Build marks recomputed: hidden line 21.117 / 21.097, Send 24.609 / 24.342 |
| minor 4, hook misses the PC | Fixed. cy 810 puts the monitor at output y 650 to 784 in 16:9, above a 2-line caption (top 849); see minor 4 for the 3-line office cue |
| minor 5, black sliver | Fixed. x 328 is the room's left wall; no black in the frame grab |
| minor 6, 7.6 s still | Fixed by the glide, with the arithmetic slip in minor 5 |
| minor 7, static build tail | Not taken, with a sound reason (v22's gate) |
| minor 8, patch boxes | Fixed, except the missing colour in minor 7(b) |
| minor 9, 9:16 build shows Send | Noted in the framing table |

## Sound-off sense

In order, muted: Graham at his desk with his caption and chip; the open card; the assistant's window with one task and a pointer moving to the button; the red card; the email being built, the hidden line appearing under "HIDDEN FROM THE READER", Send, the sent panel; the assistant's reply naming the contact list; the blue card; the same email arriving and its hidden line revealed; Graham with the alert marker and four short captions (with minor 4); the reply list with one answer picked; the close. The story reads without sound from the build on. With the `t02c` clean-up the first 18 s now reads too. The reply shot is the weakest silent picture if it falls to zoom 1 in 16:9 (Major 1).

## Not checked

- `t02c`/`t02d`, `t08`/`t08b` and `t09`/`t09b` do not exist. Their crops, the hover state, card movement, the reply list's height and Graham's portrait position are untested; Major 1 rests on `t04`'s view.
- No gameplay still rendered (the ca13 takes are not in the Remotion manifest), so the caption boxes on gameplay shots are arithmetic from `CaSeats.tsx`, `CaVo.tsx` and `ca.tsx` (56 px type, `unit` 2 at 1080), set against frame grabs.
- v20 to v27 are not voiced; their gates are the estimate.
- The owner has not yet listened to the brand word in `only.mp3` and `cta.mp3` (M16).
- No SecGen or exploit file was opened.
