# ca03 trailer script r7: delta review R6 (final delta, against R5 findings)

Reviewed: `docs/video/scripts/ca03_trailer_script_r7.md` against r6 (44-line diff), `ca03_trailer_r6_review_R5.md` (8546bc1a5). 28 Nov 2026. Script not edited.

**Counts: B 0, M 0, m 3.** All R5 findings (M1, m1, m2, m3) are applied as specified. The three minors below are consistency edits; none changes a cut, a beat or a clip.

## R5 findings: status in r7

| R5 | Status |
|---|---|
| M1 hold re-anchor | Applied verbatim: hold row (l. 48), hold bullet (l. 78), clearances (l. 109), t02 take row and dry-run list (l. 205). "In = the earlier of (click − 0.75) and (PO − 3.41 − 1 frame), out = in + 3.41", pass gap at least 1.39 with no upper limit, L 0.9 to 1.3, click 1.5 s after the menu, DOM mark on rAF with no sleep, research in = PO. The 2.5 s tolerance, "dwell before the click", "re-take the click timing", "0.3 s or later", "last frame before pages_open" and "at least 1.2 s after" are all gone (grep clean). |
| m1 windows | Applied: topic and lesson x811–1451 at l. 46, 55, 161, 163 (y ranges unchanged). No x790 or x800 left except the Anjali 1:1 window at l. 141 and l. 160, which is unrelated. |
| m2 VS onset | Applied at l. 38 and in the t02 dry-run list (l. 205). |
| m3 estimate wording | Applied at l. 87 and l. 111. |
| optional v14 tail 1.10 | Not applied: see m3 below. |

## Arithmetic (re-run)

- 4.10 + 104 x 0.6815 = 74.976 (74.98). Beat column sums to 104 (9+8+5+5+5+6+14+13+4+3+9+8+9+6). Hold 19.09 to 22.50 = 5 beats, on the grid.
- Hold rule. Let click-to-VS = L, gap = VS to PO, so PO = click + L + gap. Click-anchored when L + gap ≥ 2.69 (click shot 0.75); otherwise PO-anchored (click shot 3.443 − gap − L, VS shot 3.443 − gap).
  - Expected (gap 1.53): L 1.0 gives PO-anchored, click 0.91, VS 1.91. L 1.1 gives PO-anchored, click 0.81, VS 1.91. L 1.2 gives click-anchored, click 0.75, VS 1.95. Matches R5's table and the text.
  - Grace timer (gap 3.03), L 1.1: click 0.75, VS 1.85 (the 1.85 end of the quoted range).
  - Speech end = VS + 1.16: click-anchored 1.91 + L, PO-anchored 4.603 − gap. Tail under 0.2 exactly when gap < 1.393 or L > 1.31. So the fail thresholds (1.39, 1.3) are right.
  - Latest speech end under the pass rule: shot 3.21, trailer 19.09 + 3.21 = 22.30. v15 at 22.70 leaves 0.40. Hold line end "by 22.30" is correct. v15 gate (25.61), cut 25.91 and research in = PO unchanged.
  - Menu up before the in-point: click 1.5 s after the menu, click at most shot 1.15, so at least 0.35 s (rule says 0.3). Holds.
- Everything else (v14 gate 4.95, v15 gate 2.91, tails, clearances 0.28, 0.41) unchanged and as in R5.

## Minor

**m1. The click, VS and speech-end ranges are narrower than the pass rule lets them be.**
Location: l. 48 (hold row), l. 78 (bullet), l. 109 (clearances).
Evidence: the quoted ranges (click 0.75 to 0.91, VS 1.85 to 1.95, speech end 22.10 to 22.20, bullet "3.07 to 3.11") hold at the expected gap 1.53 with L 1.0 to 1.2, but the pass rule (gap at least 1.39, L 0.9 to 1.3) admits more. Pass limits: gap 1.39, L 0.9 gives click 1.15, VS 2.05 (21.14), end 3.21 (22.30). Click-anchored L 0.9 gives VS 1.65 (20.74), end 2.81 (21.90). The bullet's "3.07 to 3.11" and the row's "22.10 to 22.20" (shot 3.01 to 3.11) also disagree with each other. Every downstream clearance still holds (v5 to VS 2.31 or more; v15 0.40 or more), so this is wording, not a re-cut.
Replace, l. 48 click clause: "at shot 0.75 to 0.91" with "at shot 0.75 to 0.91 at the expected gap (up to 1.15 at the pass limits)".
Replace, l. 48 game-voice cell: "VS at shot 1.85 to 1.95; speech ends 22.10 to 22.20" with "VS at shot 1.65 to 2.05 (1.91 to 1.95 at gap 1.53, L 1.0 to 1.2); speech ends 21.90 to 22.30 (22.10 to 22.20 at gap 1.53)".
Replace, l. 78: "The click is then at shot 0.75, or up to 0.91 when PO caps the out-point (short gap, fast latency). Leila's line (VS + 0.00 to 1.16) ends at shot 3.07 to 3.11," with "The click is then at shot 0.75, or later when PO caps the out-point: up to 0.91 at gap 1.53 and L 1.0, up to 1.15 at the pass limits (gap 1.39, L 0.9). Leila's line (VS + 0.00 to 1.16) ends at shot 2.81 to 3.21 (3.07 to 3.11 at gap 1.53, L 1.1 to 1.2),".
Replace, l. 109: "hold VS 20.94 to 21.04 (2.51 or more)" with "hold VS 20.74 to 21.14 (2.31 or more)".

**m2. Two older sentences still say the hold's in-point follows a 1.1 s latency.**
Location: l. 40 ("Where the take's click-to-voice latency differs from 1.1 s, the click moves in the shot and the lead or menu dwell absorbs it.") and l. 76 ("The in-points assume 1.1.").
Evidence: the hold now anchors on the click or PO, not on L, and the click does not move with L when click-anchored. The sentences are right for accept, dodge and lands only.
Replace l. 40: "...the lead or menu dwell absorbs it." with "...the lead or menu dwell absorbs it (the hold is the exception: its in-point follows the click or `pages_open`, see the hold bullet)."
Replace l. 76: "The in-points assume 1.1." with "The in-points assume 1.1 (the hold's follow the click and `pages_open` instead)."

**m3. The optional v14 tail cell was not applied.**
Location: l. 92 (table, Tail s column "1.108") and l. 102 ("a 1.108 s tail").
Evidence: 1.108 comes from the rounded cut (15.69); with the unrounded cut (4.10 + 17 x 0.6815 = 15.6855) it is 1.103. R5 gave this as optional and it changes nothing, but the other tails in the table are on unrounded cuts (v15 1.554 and v16b 1.336 are within 0.001 of R5's 1.552 and 1.337; those are fine).
Replace l. 92 cell: "1.108" with "1.10". Replace l. 102: "with a 1.108 s tail" with "with a 1.10 s tail".

## Checks that pass

Sum and grid; hold arithmetic and thresholds (above); clearances v5 to hold and hold to v15; research rule (in at PO to PO + 0.15) consistent with the hold's PO anchor; window sizes 640 x 360 at x811–1451 on both stills, integer scale 3, inside 1920 x 1080; no stale 1.91 to 2.01, 1.4 to 1.5, x790, x800 (outside Anjali), 2.5 s, 21.07, 22.23, 2.64, 0.47; t02 take row, hold row, hold bullet and dry-run list state the same rule and the same numbers.
