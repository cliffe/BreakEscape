# ca09 trailer script r2: review R4 (delta of commit 7ca506804)

29 Nov 2026. Delta review of the R3 fixes only. Nothing was taken, rendered or voiced. Frames viewed (scratchpad `ca09r4/`): t04 at 14.0 cropped to the 9:16 list window and to a 1:1 window, and t04b at 22.0 (the narrow take's card) cropped to the 9:16 card window, all scaled to the output size with nearest-neighbour. t06 and t06b are not recorded yet, so the card windows rest on t04b's 08:12 card, which has the same layout.

## R3 fixes: confirmed

- **B1 (asserts).** Correct. The house `visible()` (`tools/video/takes/ca01/_ca01.mjs:10`) tests `offsetParent`, which a `visibility: hidden` element keeps (sticky `.tri-actions-open` included), so it cannot see the hide and must not be used for the asserts. The new text uses computed `visibility`, runs after the elements exist (`.tri-progress` is built with the list, `inbox-triage-minigame.js:255`; `.tri-verdict` and `.tri-actions` only when a card renders, `:699`, `:728`), and needs at least one element. No rule in the minigame or mail CSS sets `visibility: visible`, so the buttons inherit the hide. t04's `waitVisible('.tri-verdict')` still detects the card.
- **M1 (focus ring).** Fixed in principle: the take now focuses the 02:40 row before the pointer arrives and throws unless it holds focus with an outline. Two details tightened in the script (m2 below). The 4.0 s dwell still covers the 3.30 s shot.
- **m1 (empty verdict box).** `.tri-actions` is hidden too; its background, 2 px border and shadow are all `visibility`-hidden with it. Confirmed against `inbox-triage-minigame.css:91`–`:100`.
- **m2 (pointer in the card window).** Parked on the 02:40 row. Fine.
- **m3 (Chidi).** In 10.12, out 17.37 checks: speech 10.657 to 16.479 gives shot 0.537 to 6.359, edit 52.999 to 58.82, so 53.00 and 58.82; page turn 14.6 gives shot 4.48, edit 56.94; Chidi's gap to n5's gate end is 1.23 and to v10 1.09; out 17.37 is inside the silence to 20.04; the shot length is still 7.25. t1's tail of 0.60 is right (16.865 less 16.263).
- **Stale table row.** The "R2 M5" row said 53.02–58.84 and in 10.10, out 17.35. It now says 10.12 and 17.37, edit 53.00–58.82 (fixed this round, finding m3).

## Residuals the reviser accepted: ruled

**9:16 list text "about 25 px" (rows, list): not a residual; the number was wrong.** The 9:16 zoom values are relative to the full frame fitted to 1080 wide (0.5625), so 1.6875 is a real 3x: the stated window x 505–865, y 130–770 is 360 × 640, which fills 1080 × 1920 at exactly 3x. Row text is about 15 px in the source, so about 45 output px (viewed: the row titles are about 48 px, the preview text about 40). It clears M18's 32. Same arithmetic for the other 9:16 shots: 1.125 is 2x, which is why the inset table says "2 (about 28 px)". The earlier "16 px x 1.125 = 18 px" reading treated the zoom as a pixel multiple. Ruling: no residual, no accepted exception; the scale table now says so.

**9:16 card text about 18 px with the "02:40 SIGN-IN" inset as fallback: the text is about 28 px, accepted.** At a real 2x the card title is about 48 px and the Account, Time, Location and Device rows about 28 px (viewed on t04b, 2x). That is the 28 px the owner accepted for the guess list. The decisive facts (02:40, "Unknown location, outside the UK") are in the rows at 28 px, and the n5 line plus its caption carries the meaning. The inset stays as a fallback only if the real t06b still shows the rows under about 24 px; the script now says that.

## Findings

### B

None.

### M

**M1. The 9:16 and 1:1 card windows (x 820–1360) cut the list and show a black strip.** On t04b the narrow panel is x 683–1237, y 22–918 (the take is full-frame on a dark ground). A window of x 820–1360 starts mid-list ("y Sig…" fragments) and ends 123 source px (246 output px) beyond the panel, so the right quarter of the 9:16 and 1:1 card frames is the empty black ground. The script already says to confirm the windows on a still; this one fails the check on the existing layout. Fix, applied: 9:16 window x 700–1240, y 22–982 (the whole panel width, list column whole, card y 150–430 in the top third, above the caption footprint; below y 918 the black ground sits inside the caption footprint) and 1:1 window x 700–1240, y 150–690 (card and its empty button space). Re-confirm on the real t06b still.

### m

**m1. The 9:16 `list` and `rows` window (x 505–865) shows a 22 px sliver "Sel" of the reader's "Select a message to read it."** and cuts into the panel frame (the frame is at x 483, the reader text starts at x 843). Fix, applied: window x 480–840 for both shots. The 1:1 window (x 505–1045) also clips that placeholder ("…to read i"), but a muted line running off the frame edge reads as a normal crop; left as is (n1).

**m2. The M1 focus step was under-specified.** The rows are `<button>`s, so `.focus()` works without a `tabIndex`; but the ring is the `:focus-visible` outline, which a script focus shows only if focus was already visible (the game's own `_focusStep` focus on 08:12 is what makes it show). The text said "its outline is drawn" without saying how it is measured. Fix, applied: `.focus({ focusVisible: true })`, assert computed `outline-style` is not `none`, mark `focus-0240`.

**m3. Stale "R2 M5" changes-table row.** Applied: 10.12 / 17.37 and edit 53.00–58.82. (The first-paragraph text "53.02–58.84" is gone from the script.)

### n

**n1.** 1:1 list at 2x clips the reader placeholder; accepted (see m1).
**n2.** The 08:12 row keeps its own gold selected border in the card frames only if the card is opened from it; in t06 the click is on 02:40, so the ring and the selection coincide. No action.
**n3.** The 9:16 card shot is mostly empty below the card (hidden verdicts, empty reader). The caption footprint covers it; no action.

## Counts

B 0 · M 1 · m 3 (all fixed in the script) · n 3. Open after fixes: B 0, M 0, m 0.
