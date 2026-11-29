# ca08 trailer script r5: review R4 (delta of r4 to r5)

Script: `docs/video/scripts/ca08_trailer_script_r5.md` (1c84fe361), compared with r4 (`ca08_trailer_script_r4.md`) and review R3 (`ca08_trailer_r4_review_R3.md`). Checked on the probe stills (`scratchpad/ca08-probe/hour/_04_after_rule`, `_05_after_reply`, `_09_end`, `anj_set/_02_eaef_playing`), a frame of `t01_niamh_hook.trimmed.mkv` at 3.2 s, and the VO figures in the brief. Crops in `scratchpad/r4rev08/`. Script not edited.

Counts: **B 0, M 0, m 5.** Every R3 M, m and figure update is fixed in r5; no edit broke its neighbours.

## R3 findings, status in r5

| R3 | Status |
|---|---|
| M1 scroll target | Fixed. Target set at act-reply + 2.1, inside the gap (hour_b out + 1.964, hour_c in + 2.36). Take: hold 2.1, set, hold 0.77, hover 0.8 = act-reply + 3.67, click at act-copy. Line 54, 135, 221 agree. |
| M2 I3 hides reply | Fixed. I3a/I3b at y 36 (16:9 x 420, 1:1 x 0, 9:16 y 140). On the probe stills (scrollTop 0) the reply button is y 655 to 717 and the clock row y 365 to 405; I3b ends at 360. Rule and reply buttons stay in view while hovered and clicked. |
| m1 read click | Fixed. hour_a in = act-read − 1.965, click at shot 1.965 = 20.43 = beat 31 (20.427), on "her". Hover 1.165 = act-read − 0.8. Topic out H + 5.539, hour_a in H + 5.835 (0.30 s clear). I2 from 2.0 leaves 1.93 s. |
| m2 I3 cut text | Fixed. I3a y 478 to 548 holds only the rule row (stills: row y 482 to 544; next action row starts 555; the read row above ends 477). I3b y 478 to 640 holds the rule and reply rows (reply row y 550 to 630 at scrollTop 0), clear of the next action row (645). |
| m3 9:16 landed buttons | Fixed in the framing row (line 174), with a colour caveat: m1 below. |
| m4 band vs three-line cue | Rule added (line 185), provisional 787. 9:16 branch is short: m3 below. |
| m5 t06 close | Fixed (line 227). Shot ends audio start + 9.909 (in + 9.824). |
| m6 t04d | Fixed (lines 183, 225, 274). |
| m7 hook 9:16 rectangle | Stated (line 172, 181). The reuse claim is wrong in part: m2 below. |
| Figure updates | All applied. VO 3.768 / 2.448 / 3.240 / 2.928 / 1.800 / 1.296 / 1.464; tails 1.27 / 1.28 / 1.14 / 1.46 / 2.58 / 1.78 / 0.96 recompute from slot − 0.2 − clip. "M3 on paper" and the two exceptions are gone; exceptions renumbered 1 to 7, and the only in-script references (lines 23, 99, 107, 187, 196: exceptions 1, 2, 6) point at the right items. t04b is a re-take with its own marks; counts (3 new or re-taken, 2 changed, 3 valid) agree in the status line, Takes, and the owner question. "60 min" and "55 min" left the dry-run list. |

## Checks that pass

- **Sum and grid.** Shot lengths sum to 74.607 (74.61). Cumulative cuts land on beats 14, 22, 28, 34, 41, 48, 55, 70, 75, 81, 88, 95, 99 within 3 ms (beat k = 0.124 + 0.6549 k; the 4.086 and 113.7 end figures also agree). Clicks: 20.43 (31), 23.70 (36), 25.01 (38), 28.28 (43). Lift 23.046, drop 59.721 and lift 64.96 recompute.
- **Gates (next cut − cue − 0.30 against measured VO).** t1 4.74 vs 3.768; v2 3.43 vs 2.400; n1 3.43 vs 2.448; n2 4.09 vs 3.240; n3 4.09 vs 2.928; n4 4.08 vs 1.800; n5 2.77 vs 1.296; v8 3.43 vs 2.472; v10 3.79 vs 3.168; n6 2.12 vs 1.464. All pass. Tails all at least 0.8 (v10 0.92, n6 0.96); only Anjali 0.45 and the close 0.35 are below, both listed. Clearances (n4 ends 33.56, 2.78 to Anjali; Anjali 45.52 to n5 46.17; n5 ends 47.47; v10 ends 56.84, Darren 58.64) recompute.
- **Windows and scales.** Every window is inside 1920 x 1080 and the right size: 16:9 960 x 540 at 2, 640 x 360 at 3; 1:1 540 or 1080 square at 2 or 1; 9:16 540 x 960 at 1.125 and 1080 at 0.5625. Insets at 540 source px (620 for I1/I2 in 16:9) land inside 1080 / 1920 output. 9:16 lesson: I8 output y 140 to 410 sits above the room at 420. 1:1 I8 x 85 to 995, y 10 to 280 clears Anjali's head.
- **Hook 9:16 window x 1090 to 1630, y 30 to 990.** Niamh's hair spans x 1140 to 1510 and starts about y 45, face x 1180 to 1460: inside. Skip (x 1383 to 1557, y 977 to 1037) is inside the window's last 13 px and is under a band that runs to y 990. The close X (x 1875 to 1905) is outside the window.
- **Anjali 9:16 window.** Her hair top is about y 35 and spans x 1215 to 1450: inside, 5 px from the top edge.
- **9:16 I3a/I3b at y 140.** Output y 140 to 280 and 140 to 464; the panel context starts at 840. Nothing overlaps.
- **Landed button patch (16:9 window).** Buttons are y 676 to 719 (x 658 to 910); "Real cases..." ends y 661, the inner box's bottom border is y 729, the patch ends 724. It covers the buttons and clears the line. (Colour and border issue: m1.)
- **Anjali cue boundaries.** Pauses in shot time 1.66 to 1.847, 5.013 to 5.658; the cues change at 1.75 and 5.34, inside them. All lines at most 28 characters. Out 45.644 is 0.12 s after her last word.
- **Office, lesson, close figures** recompute (7.116 + 4.584 = 11.70; last word at shot 4.364; 2.536 + 0.084 = 2.62; split 71.009; cta ends 9.298, tail 0.35).

## Major

None.

## Minor

- **m1. The landed button patch cuts two borders and sits on two colours (line 162, 174).** Patch x 640 to 1280, y 668 to 724 "in the panel's own colour, sampled". On the end-panel still the inner box has its own 2 px border at x 646 and x 1272 (74, 97, 118) and a fill (29, 46, 61); outside it the panel is (20, 32, 43). A flat patch from x 640 erases the inner box's left and right border for 56 px (112 px at scale 2 in 16:9) and leaves a (29, 46, 61) strip against (20, 32, 43) at x 640 to 646 and 1272 to 1280, a visible step. Fix: patch x 648 to 1270, y 668 to 724, flat (29, 46, 61) (the buttons end x 910 and the second button's right edge is inside 1270 at x 910 to 1270 with room). Same rectangle in 9:16 and 1:1. The inner bottom border (y 729) is already clear.
- **m2. The hook's bar is not in the same place as Anjali's (line 181), and the hook 16:9 and 1:1 mask boxes are unstated (line 172).** Measured: Niamh's bar top edge is y 894 to 895 (two-line text), Anjali's is y 850 (three lines). Line 181 says "the same person-chat frame ... portrait and bar in the same places" and sets the mask from "about 848". At 848 the band would sit 46 source px (92 output px in 9:16) above Niamh's bar and cut her jacket. Also, the 1:1 hook row ("1, close X patched, x 1850 to 1920") needs a window that reaches x 1920, which is never stated (x 840 to 1920 would hold Niamh, x 1090 to 1620, and the patch), and no row gives the 16:9 or 1:1 mask box for the hook bar. Fix: line 181, bar top "about 894 on the t01 frame (Anjali's is 850)", band top 894 or the two-line caption's top less 12 px, whichever is higher; hook 16:9 and 1:1 mask: x 0 to the Skip button's left edge (about 1370) and y 894 to 1060, opaque, in the bar's colour, leaving Skip where it is in 16:9; 1:1 window x 840 to 1920, y 0 to 1080, mask over the same box, Skip patched or under the mask. Add the hook mask box to the dry-run list.
- **m3. The 9:16 Anjali band is 9 px short of its own rule (line 185).** The rule demands the three-line cue (281 px) plus 12 px = 293 px. The 9:16 band is 284 px (y 848 to 990 at 2 px per source px), so A2 and A3 would start 9 output px above it (3 px of spare against 12 px of clearance in 16:9). Fix: apply the rule in 9:16 too: band top = 990 − 293 / 2 = y 843 (source), 293 output px; or state that the 9:16 caption box sits lower than the 16:9 one and its measured height decides. Add to the dry-run still list.
- **m4. The layout paragraph is stale after the m1 change (line 133).** "hour_a: after-read layout" now holds only after the click at shot 1.965; the first 1.965 s are the starting layout (line 52 says so). The effect is on the X patch (line 168): the union x 1235 to 1285, y 195 to 260 already covers both layouts, so no patch moves; only the sentence is wrong. Fix: "hour_a: starting layout until the read click at shot 1.965, then after-read".
- **m5. A3 is not slower than A2 (line 125).** "A3 is 67 characters in 4.16 s (16.1 a second), slower than A2 (16.5)". A2 is 57 characters in 3.59 s (15.9 a second; 16.4 counting the spaces between lines), A3 is 67 in 4.16 (16.1; 16.6 with spaces). A3 is the faster, and the harder to read. Fix: "A3 is 69 characters with spaces in 4.16 s (16.6 a second), a little faster than A2 (59 in 3.59 s, 16.4); both are at the upper end for a muted reader, so check A3 in the dry-run still." No timing change needed.

## Rubric (CA, trailer-observable, r5 as written)

F1 2, F4 2, O1 3, O2 2, O4 3, A1 3, A2 3, P1 3: **21 of 24**, unchanged from R3. Fun: the hour now reads as a heist against a clock with every click visible, since the reply click is no longer under the inset and the read click lands on the narrator's "her". Accuracy: sound. USP: the attacker's seat runs 14.5 to 36.1 s, in imperatives.
