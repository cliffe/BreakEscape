# ca13 trailer script r5: R4 delta timing and silent-viewing review

Reviewed: `docs/video/scripts/ca13_trailer_script_r5.md` at c83f16aad (117 beats, 73.895 s) against the R3 timing review (`ca13_trailer_script_r4_review_R3_timing.md`) and `docs/video/recipes/ca-trailer-rules.md` (M1 to M18). Method: the beat grid, every VO gate and the pointer timeline recomputed by script; `ffprobe` on the four batch clips; the close probe rebuilt from the R3 probe with the split at 6.316 s and the two clips moved to their new starts, linted, then stills in all three aspects. Scratch: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca13r5R4/` (`probe.json`, ten PNGs).

Count: **0 Blocker, 0 Major, 5 minor.** All eight R3 timing findings are closed. The new v27, the moved split and the reply pointer timeline all hold.

## Results at a glance

| Check | Result |
|---|---|
| 117 beats, 73.895 s, 13 rows | Pass. Row boundaries recomputed (0, 4, 13, 26, 31, 45, 54, 60, 68, 76, 90, 100, 110, 117); hook 2.526, halves 31.58 and 29.05, close 10.737, cards 23.37 s (31.6%, quoted as 32%) |
| VO gates, 12 lines | Pass, every row to the millisecond. Governing read is 1.75 w/s on all ten estimated lines; tightest slack v22 0.331 s, then v21 0.431, v23 0.454, v26 0.393 |
| v27, 10 words, 1 stop | Rate 5.70, stops 5.25 (4.95 + 0.3), governs 5.70. Start 56.942, end 62.642, cut 63.158, slack 0.516 s, max clip 5.916 s, min clip 3.33 s. Reserve (8 words) governs 4.56 s, slack 1.656 s. Table figures correct. "The assistant" (11 words) would end at 63.212 s, so the script is right to keep "It" |
| v27 against the pointer | Pass. List 2.2 + glide 0.5 + rest 0.8 + glide 0.4 + rest 1.42 = 5.32 s (the take's in-point is click minus 5.316 s; 4 ms of rounding). Reply 2 reached 59.54 s, left 60.34, reply 1 reached 60.74, click 62.16, shot end 63.158 (1.0 s after). On the 0.43 s typical read "Ring" begins about 59.4 s; on the governing read about 60.1 s. The move off reply 2 (60.34 s) falls inside "Ring the number on file" on either read; the click lands in "on file" on the governing read and 0.6 s after the line on a typical one. The list is still for the whole of "It can't tell who's asking." on a typical read (ends about 59.1 s against 59.04 s), and on the governing read the pointer starts moving mid-sentence at 59.04 s, which is acceptable because the caption holds both lines from 56.94 s |
| 3.0 words a second | Pass. Measured: v1 1.76, v2 2.08, `only` 2.31, `cta` 0.98. Estimated lines all at or under 1.75 |
| Batch clips (`ffprobe`) | `only.mp3` 4.752 s, `cta.mp3` 3.048 s, spares `only_b` 4.896 s and `cta_c` 2.880 s. Matches the script |
| Close timeline | Split 6.316 s is beat 110 (69.474 s), after `timing.tag` 1.0 s and before the end. `only` 64.158 to 68.910 s, ceiling 5.216 s (clip 0.464 s under); `cta` 69.674 to 72.722 s, ceiling 3.921 s (clip 0.873 s under), tail **1.173 s** (M17 wants 0.8 s). `only` ends 0.764 s before `cta` starts. Stage 1 text on 5.316 s; printed words stay 0.56 s past the voice. Both one-beat fallbacks recomputed (`only` ceiling 5.847 s, `cta` ceiling 4.552 s, 118 beats, 74.526 s) |
| Close probe | Re-run at the new split: `lint-edit.mjs` 0 errors, 3 "not voiced yet" warnings. Stills at close +1.0 s, +3.0 s, +9.0 s (frames 201, 261, 441), 16:9, 9:16, 1:1, plus 16:9 at +6.516 s (frame 366, `cta` start). Stage 1 at +1.0 and +3.0: name, three `only` lines, "Also inside:", three chips, no overlap (16:9 one row; 9:16 and 1:1 stacked). Stage 2 at +9.0 and at `cta`'s start: name, two tagline lines, plate; the plate is already on at `cta`'s start. 1:1 stage 1: last chip ends at y 1028, **52 px** above the foot; stage 2 plate ends 37 px above it |
| Captions at most 28 | Pass. Every burned caption line, cast cue, reserve, chip, card line and tagline counted by script; longest 27 ("to send you their contacts.", "The only security awareness", "Security awareness training", "It can't tell who's asking.") |
| Office cues | Four cues, two lines at most, against the `silencedetect` figures: 0.45 to 2.45, 2.50 to 5.50 (speech ends 5.20), 5.84 to 7.20 (speech 5.84 to 7.15), 7.27 to 8.70 (speech to 8.28); shot ends 8.842 s |
| M14 windows | Pass. Every stated window recomputed from cx, cy, zoom: 16:9 hook x 328 to 1288, y 540 to 1080; 9:16 hook x 520 to 1060, y 120 to 1080; `t02c` y 0 to 540 and 20 to 560; `t02d` 9:16 y 0 to 960; 1:1 topic y 40 to 580; `build` y 100 to 640; `t08` y 90 to 630; `t08b` 9:16 y 60 to 1020; `reply` 16:9 x 480 to 1440, y 540 to 1080, 9:16 x 690 to 1230, y 120 to 1080, 1:1 x 690 to 1230, y 540 to 1080. Output scale 2 in every aspect (9:16 at 1.125 on a 1080 px frame) |
| M15 | Not used: no insets in the cut |
| M18 | Sizes stated: 26 to 28 px for the hidden line and the assistant's reply, 32 px for the reply list. 520 px column on `t09` and `t09b` fits the 960 px (16:9) and 540 px (1:1, 9:16) windows whole; no zoom-1 fallback remains |
| Four office cues, `topic` glide | Glide starts 6.011 s in (14.222 s), ends 7.911 s, rest 0.3 s, "last 2.2 s" is right |
| `build` and `fake_hidden` marks | Hidden line 21.117 s, Send 24.609 s; `t08` press 44.09 s, hidden line up 3.905 s; window 10.105 s = two rows. All recomputed |

## R3 findings: status

| R3 finding | Status in r5 |
|---|---|
| Major 1, `reply` framing, portrait note | Closed. `t09` and `t09b` hold the 520 px column; the Skip button is on the hide list with its box logged; the framing note says torso only, face above the window, name label names him; check 8 uses the label and the cardigan; `portrait-box`, `name-label-box` and `skip-box` are marks and the label must be whole in every window; zoom 1 is out of the fallbacks. Sound |
| minor 1, M16 batch clips not cited | Closed. Paths, lengths, ceilings, spares, one-beat fallbacks, four voiced and eight to voice; ids renamed `only` and `cta` |
| minor 2, M17 CTA tail 0.542 s | Closed. Split at 6.316 s, tail 1.173 s, 117 beats kept (confirmed on the probe) |
| minor 3, M13 `only` before its text | Closed. `only` starts at 64.158 s, with the text; the stills show the text on from +1.0 s |
| minor 4, office captions | Closed. Reviewer's four cues used verbatim; `.srt` takes the same four |
| minor 5, `topic` glide figures | Closed. 6.01 s, 14.22 s, last 2.2 s |
| minor 6, M18 sizes and the zoom-1 fallbacks | Closed. Sizes stated, both fallbacks now zoom 2 with a centre (cy 0.287037). Declining the optional zoom 3 for `summary` is reasonable |
| minor 7, small items | Closed: (a) music line names `topic`, (b) amber patch `#161d30`, (c) the two look-at items are listed under Patches |

## minor

1. **The `t09` acceptance limit (500 px) is looser than v27's top caption allows.** `voPos: "top"` puts a two-line caption at output y about 80 to 270, which is 135 px into the 540 px source window at scale 2 (16:9 and 1:1). The reply stack (name label, question, three replies) sits at the foot of the window, so the stack must be at most about 400 px tall for the caption to clear it. The take spec throws only above 500 px, a height that would run under the caption. Fix: throw above 400 px (9:16 is not tight: its caption ends 119 px into a 960 px window), or add the caption's footprint to check 7 with the measured stack height. The likely stack is 250 to 300 px, so this probably costs nothing.
2. **The close probe paragraph is stale.** It says the probe "was linted with the split at 6.947 s" and that the stills at frames 150 and 270 "fall on the same side", so the split move was never probed. It has now been, and it is clean (above). Fix: say it was re-run at 6.316 s with 0 errors, name the stills (+1.0 s, +3.0 s and +9.0 s in), and change the 1:1 stage 1 clearance from "about 40 px" to 52 px.
3. **M17 for the two measured clips that are not the close.** v1 (5.112 s, starts 0.05 s into a 5.684 s card) leaves a tail of 0.523 s and a lead of 0.05 s; v2 (2.400 s, 0.2 s lead) leaves 0.558 s. Both are measured, so M17's 0.8 s tail applies. The estimated lines also lead by 0.1 s (v20, v21, v23, v26, v27) against M17's 0.2 s, and v27's forecast tail is 0.516 s. Earlier rounds accepted these and no round raised it. Decide at voicing: v1 needs 6.112 s (10 beats, 6.316 s), v2 needs 3.4 s (6 beats, 3.789 s), each costing a beat that the 117-beat cut can borrow only from a shot the gates leave slack in (`topic` has 1.27 s). If the answer is to leave them, say so in the script; the cut stays inside M10 either way.
4. **Office cue boundary.** The script says to "confirm the 2.45 s boundary on a still". A still cannot show where a word falls. Use `silencedetect` or a waveform on `t06` (the gap at 2.42 s) before the edit. The two cues also leave a 0.05 s blank between them (2.45 to 2.50); setting cue 1's end to 2.50 s removes a two-frame flicker without moving any word.
5. **Small items.** (a) `t08b` at 1:1 does not state its source window (M14); with cy 0.333333 at zoom 2 it is x 690 to 1230, y 90 to 630, and the text should say so. (b) The `t08` card's text size is "measured from the take", which leaves the M18 line open until it exists; the take log should carry it. (c) The face of Graham, inferred from Gwen's view (x 1220 to 1400), meets the 9:16 `reply` window's right edge (x 1230) over a 10 px sliver, so "outside the 9:16 window" is true to within the inference; frame-check shows it.

## Sound-off sense

Unchanged from R3 except for the end. Muted: Graham at his desk with caption and chip; the open card; the assistant window with a pointer gliding to the button; red card; the email built and sent; the reply naming the contact list; blue card; the same email in your inbox and its hidden line; Graham with four short cues; the reply list with the pointer pausing on "Send it now" then picking "Ring Pennine on the number we hold", while the top caption says "It can't tell who's asking. Ring the number on file."; the close, with the `only` lines and chips on screen at the moment the voice starts and the plate on screen when "Learn on Hacktivity.co.uk" is said. The one muted-viewer risk in `reply` is the stack against the caption (minor 1).

## Not checked

- `t02c`/`t02d`, `t08`/`t08b` and `t09`/`t09b` do not exist, so crops, the hover state, the reply stack height and Graham's portrait position are untested. Nothing was captured or rendered in full.
- v20 to v27 are not voiced; their gates are estimates. The owner has not yet listened to the brand word in `only.mp3` and `cta.mp3`.
- No gameplay still was rendered; caption boxes on gameplay shots are arithmetic from the R3 geometry.
- No SecGen or exploit file was opened.
