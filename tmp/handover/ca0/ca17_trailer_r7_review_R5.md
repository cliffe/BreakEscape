# ca17 trailer script r7: delta review R5

Reviewed: `docs/video/scripts/ca17_trailer_script_r7.md` (d42c4a826) against r6 (972a2797d), with `shared-desk-week-minigame.js:120`, `shared-desk-minigame.css` (`.shd-line` max-width 64ch, 16 px, line-height 20 px, GNF font), `CaInset.tsx`, ca-trailer-rules M15 and M18. Delta only; the takes doc is deliberately not updated and was not checked.

Result: **B0, M0, m3.** All four R4 findings are fixed.

## R4 findings

- **M1 (inset geometry): fixed.** The source is now a span around the one sentence, the other three sentences hidden by take CSS, the card capped at 480 source px, and the take logs `getClientRects()` and the card width as marks. Both fallbacks are stated (an aspect-specific line break, never below `scale: 2`).
- **m1 (absolute scale): fixed.** Line 162 now says `scale` is absolute output px per source px and is independent of zoom; `from` 0.2, `to` 4.10 and an `at` per aspect are given.
- **m2 (17 words): fixed.** Exception 5 reads 17 words and 4.25 words a second. Arithmetic: 17/4.0 = 4.25.
- **m3 (inbox ranges): fixed.** The list is 4.4 to 4.5 s and the card 3.0 to 3.1 s, the 7.50 s total is fixed, v8 stays at click + 0.2, and the take holds at least 3.1 s after card-open.

## Checks

- **Total.** 4.91 + 5.70 + 3.20 + 4.80 + 5.21 + 3.20 + 7.00 + 3.00 + 4.10 + 2.10 + 2.60 + 3.40 + 3.00 + 7.50 + 5.33 + 6.30 + 3.60 = 74.95 s. The shot table rows are unchanged (week 37.02 to 41.12, inbox_list 52.22 to 56.62, inbox_card 56.62 to 59.72). Nothing moved.
- **Wrap estimate.** The sentence is 63 characters (the brief says 64). GNF is a proportional pixel font, so assume 8 to 10 px a character at 16 px: 500 to 630 px on one line. A card capped at 480 px minus the panel's 8 px padding and 2 px borders leaves about 456 px of text width. That gives 2 lines, 3 at worst. Height at 20 px line-height and `scale: 2` is 80 px (2 lines) or 120 px (3 lines), width at most 912 px. The plan is plausible.
- **Frame fit.** Widest inset is 912 to 960 px. 16:9 at x 480 ends at x 1440 of 1920. 9:16 and 1:1 at x 60 end by x 1020 of 1080. All vertical extents (to y 400 at most, 450 with the label tab above) sit well above the v13 band (lowest 26%: y 799 in 16:9 and 1:1, y 1421 in 9:16). The 32 px output text holds at `scale: 2` from 16 px source.
- **Inset timing.** `from` 0.2 and `to` 4.10 sit inside the 4.10 s shot and match v13's cue at 0.2.
- **Truth check (line 208).** Honest that the hiding is take-only and that the viewer sees one real sentence, a crop. It does not name the narrowed card or the changed line wrap (see m3).

## Findings

### m1. Line 156 still says "`scale` 2 or 3 ... `scale: 2`" in one cell

The week row of the scale table reads "an inset (`scale` 2 or 3, label TUESDAY) of the sentence span ..., `scale: 2`, 32 output px". The "2 or 3" is left over from r6 and contradicts the fixed `scale: 2`. Fix: delete "`scale` 2 or 3," so the cell reads "an **inset** (label TUESDAY) of the sentence span ..., `scale: 2`, 32 output px".

### m2. Inset size and placement figures are a little off

(a) Line 168: "two or three lines, about 100 to 150 px tall" should be 80 to 120 px (2 or 3 lines at 20 px, doubled), plus the label tab above the box. The conclusion (clear of the band) is unchanged. (b) Line 164: "at most 960 output px" is 912 from a 456 px text box; 960 only if the card is 480 px of text. (c) The 9:16 and 1:1 `at` x 60 leaves 60 px on the left and about 100 px on the right of a 912 px box; x 80 centres it. Cosmetic. (d) The 32 px claim holds only if the take's source pixels equal CSS pixels. `shared-desk-minigame.css` notes the monitor screen is drawn at a whole-number scale by `pc-monitor.css`. Add to the t09 marks: log the span's rendered text height in take-frame pixels, and set `scale` so output text is at least 32 px (`scale: 2` assumes 16 px in the take).

### m3. Hiding mechanism and truth line are loose

Line 232 says the other three sentences are hidden "with take CSS". They are bare text nodes in the same `<p class="shd-line">`, which CSS can only reach by wrapping them or by setting `font-size: 0` on the paragraph and restoring it on the span. State which (the `font-size: 0` route is the shorter edit). Extend line 208 to say the card is also narrowed and the sentence wraps at a width the game does not use, so the line breaks are the take's and the words are the game's.

## Capture

Nothing new blocks t09 beyond the marks above. The takes doc needs the r7 span, hide, narrow-card and marks text when it is updated.
