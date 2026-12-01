# ca05 trailer script r2: review R3 (delta: sell, truth, timing)

29 Nov 2026. Delta review of the changes listed in the script's "Changes since R1/R2" table, against `docs/video/scripts/ca05_trailer_script_r2.md`, R1 and R2, the existing takes in `~/video-takes-local/ca05/takes/` (stills at 1920 x 1080, `ffmpeg -i ... -ss ...`) and the code (`scenarios/ca05_signin_pages/scenario.json.erb`, `triage-kinds.js`, `tools/video/remotion/src/closeLayout.js`). Nothing was taken, voiced or rendered.

**Counts as found: 0 B / 2 M / 4 m / 5 n. After the fixes applied to the script in the same commit: 0 B / 0 M / 0 m open.** The "verify on stills" items for t02b, t05c and t05d cannot close until those takes exist; they are listed at the end as gates, not findings.

## Checked and passing

**Cue arithmetic, recomputed from the stated numbers.**
- Shots sum to 73.50 s (4.40, 6.00, 5.10, 2.958, 3.955, 7.387, 3.16, 3.955, 4.885, 3.30, 4.60, 4.20, 3.95, 6.00, 6.025, 3.625). Source spans agree with shot lengths: topic 9.10 to 14.20, build 3.80 to 11.187, send 43.24 to 46.40, reply 53.40 to 57.355, niamh 11.60 to 16.485, hook 5.72 to 10.12.
- Cue ends and tails: v1 9.712 (0.688), v2 18.10 (0.358), v3 21.202 (1.211), v4 24.941, v4b 27.298, v5 32.016 (0.944), v8a 44.76 (0.34), v8b 51.628 (2.27), `only` 69.502 (0.373), cta 73.123 (0.377). Gaps v4 to v4b 0.389, v4b to n2 0.312. n2 room 29.80 − 0.30 − 27.61 = 1.89. Gate lines: t1 14.59 (0.91), n2 29.32 (0.48), n1 36.34 (0.575), n4 49.29 (0.41), n5 57.52 (0.33), n3 63.18 (0.67). Rate column is 0.57 s per word throughout, word counts correct. All at or over the 0.3 s floor; the three under 0.8 s (v2, v8a, n3) sit on cards or holds, which M17 exempts.
- Cast clearances: Darren shot 0.30 to 4.10 (take 6.016 to 9.822 against in 5.72), v1 at 4.60 (0.50); Niamh 37.215 to 41.425 (take 11.904 to 16.107 against in 11.60), n1 ends 36.34 (0.875), v8a at 42.00 (0.575). t04's next change at 16.933 is 0.448 s past the out point.
- Beat table: all 17 beat times and offsets recomputed (k x 0.6592); the five snaps (18.458, 22.413, 32.96, 36.915, 69.875) sit within 0.001 s of beats 28, 34, 50, 56, 106. Window start 27.183 + 36.915 = 64.098, the lift at 64.10. Window end 27.183 + 73.50 = 100.683, before the drop. The "63.85 not snapped, `only` would lose 0.09 s" reasoning holds (0.373 − 0.09 = 0.28).
- Caption counts: every line at 28 or fewer (n5 28, n3 line 1 27, `only` line 1 27, chip 27).
- Build timing after the snap: take 5.10, 6.80, 9.00 land at trailer 23.71, 25.41, 27.61; v4b 25.33 leads the address pick by 0.08 s; n2 starts on the padlock frame.
- Takes lengths: t05c spec adds to 1.0 + 3.6 = 4.60 (list), 4.4 s still page (fake 4.20), 4.5 s real (3.95), 7.0 s reopen (6.00). All within the specified holds.

**The shot mask (x 398–886, y 164–201) against a re-recorded take: keep the mask.** On the 1920 x 1080 frame of `t03_page_builder_v3` at 12.0 s the step row is five tabs from x 400 to 881 (tab top y 167, bottom y 197) on a flat background. Sampled pixels at y 164 to 201 outside the tabs are (23, 29, 48), exactly #171d30, with a faint (25, 28, 48) at x 886 to 887. The mask hides the tabs fully and leaves no seam above two RGB levels, below video compression noise. Re-recording as a v4 take with `.lpb-steps` hidden would give the same pixels at the cost of a take. It also hides the "2 Build" highlight and the Pretext tick, which the shot does not need (the three picks carry the sequence). Passes; the rectangle is now given as x, y, w, h (m4).

**Research crop at 16:9 and 1:1.** On the t02 frame at 17.5 s the page area starts at y 305 (below the tab row, y 243 to 297) and the news box, "Noted" box and heading all lie inside y 305 to 845. 3x on a 640 x 360 window and 2x on a 540 x 540 window both sit inside the band, which is exactly 540 tall. The narrow take will wrap the news box to more lines but the band still holds it.

## Findings

### Major

**M1. The 9:16 research crop is self-contradictory as written.** The scale table gave "1.125, window 540 x 960 on the news column; the 305–845 band holds the news text". A 540 x 960 window cannot sit inside a 540 px band, and no 960 px window can start at or below y 305 (the frame ends at y 1060, 755 px later). So the owner's "crop y 305–845" cannot be applied literally in 9:16, and a build agent would have to guess.
- Reading adopted: the band is the 16:9 and 1:1 crop. In 9:16 the window is the whole narrow browser panel (about y 90 to 1050, x from the panel edge, 540 wide at 2x). The narrow panel is about 520 px wide (the t02 panel is 1040), so it fills the 1080 frame; the window's top edge falls in the title bar, the address row and the tabs stay in (nothing in them is S2 text: "Browser", "Address quayholt.example", "Quayholt Insurance", "Friendface"), the news text sits mid-window at about 26 px output, and the empty cream page area under it carries the caption. No text line can be cut at the top edge.
- Fixed in the scale table, the t02b hazards cell, and the Changes table. This still needs the owner's nod only if they meant a different 9:16 framing; the alternative (2x on the 540 band, letterboxed in a 1080 x 1920 card) needs a layout the edit list does not have.

**M2. At 1:1 the close block only fits at 24 px, so the lint will warn "under 32 px".** The close JSON copied ca20's `mark_y` 0.14. ca20's name was long (name type 56 px at 1:1); here "Fake sign-in pages" fits at the full 80 px, which lets the 1.25 times rule allow bigger `only` and chip type but costs height. Running `closeLayoutC` with the test's font estimates (VT323 0.40 em, GNF 0.50 em) on this script's close block:
- 1:1 at `mark_y` 0.14: 24 px, block bottom 1006 of 1040, warning. At 0.12: 24 px. At 0.10: 32 px (bottom 1019). At **0.08: 32 px, bottom 997, least clearance 16**. At 0.06: 40 px but bottom 1032 of 1040.
- 16:9 and 9:16: 56 px, clearance 16, bottom 990 of 1040 and 1736 of 1880.
- ca20 r8 rule: "at 1:1 the `only` lines and the chips are about 32 px or more".
- Fixed: `mark_y` 0.08 in the close JSON, with the reasoning in the close-card paragraph.

### Minor

**m1. The build inset overhangs the preview pane.** Output x 372–972 puts a 600 px inset over the dialog's left frame (x 372–386) and the divider (x 962), ending 10 px into the right panel. The preview pane is x 404 to 944 (540 wide). The padlock slot and the address both lie in x 404 to 623, so a 270 px source (x 404–674, 540 out) holds everything and fits the pane exactly. Fixed: source x 404–674, y 228–286, output x 404–944, y 720–836. The empty pane under the copy (y 662 to 975) is clear at that height.

**m2. Row 1's body line is now known to render; the "if it renders" conditionals were hedging against nothing, and the window-bottom risk was unstated.** `triage-kinds.js` `page()` draws `rec.body` as `.tri-page-text` between the heading and the fields; scn `:184` gives the line "Your session has expired for security reasons. Sign in again to carry on. This is a secure page: look for the padlock in your address bar." At the t05 default width (page pane about 520 px, 15 px text) that is about four lines, so row 1's page is roughly 90 px taller than the row 4 page seen in the t05 still (page pane y 143 to 515). The 16:9 window y 110–650 may then clip the Sign in or "Try your password manager" button. Fixed: conditionals removed from the shot row, the v8b tail note, the S6 truth line and the owner-rules note; a window-bottom check added to the S6 line (slide the window down if the buttons are cut).

**m3. The lesson inset at 3x (1260 x 72 out) may not clear the page and the caption together at 16:9.** The free strip under the page in a 540 px tall window is small once row 1's body line is drawn, and the caption takes the bottom. The empty list pane under the rows is only about 600 px wide at 2x, too narrow for a 1260 inset. Fixed: a 2x fallback (840 x 48) in the scale table if the 3x inset and caption cannot both clear.

**m4. The mask had a colour and a source row but no rectangle in the form the edit list takes.** `lint-edit.mjs` wants `x, y, w, h` in source pixels (and `aspects`). Fixed: x 398, y 164, w 488, h 37, aspects 16:9, with the flat-colour finding recorded beside it.

### Notes

**n1.** The build shot at 16:9 (scale 1) shows the right panel's own line "A padlock means the connection is private to whoever owns the address. Fake sites can show one too." at y 865 to 890, 13 px, plus a "What is this? (The padlock myth)" button, the whole time the padlock section is in frame. It is small game text, never spoken, and the lesson stays said once; but it pre-empts the n5 and n3 beats for a viewer who pauses. Leave as is; no crop at scale 1 can hide it.

**n2.** n1 "Her password is yours." plays while Hana has only said she will sign in. It is a prediction, true in the game (scn `:419` follows the capture). Accepted, as in R1.

**n3.** At the default 16:9 panel width the list pane is about 300 px, so row sub-lines truncate ("From an email: 'Your ..."). The script's quoted row text ("From an email: 'Your session has expired'") is the narrow-take wording. n4 only claims the address, which fits ("quayholt-sso.example 08:47"), so nothing breaks. The 9:16 and 1:1 takes (t05d) show the full sub-line.

**n4.** Address width at 17 px: 46 characters at about 9.5 px per character is about 440 px, against about 480 px usable inside the address button in a 522 px page pane. It fits, with room for the 15 px floor if the pane is narrower in t05d. Row 2's 34 characters are comfortable.

**n5.** The 16:9 close chip row is 1718 px of a 1728 px limit at 56 px (estimates). A real font a little wider drops the row to 48 px with all three chips still on one line, and the `only` lines and the name rule stay satisfied. Harmless; look at the 16:9 stage-1 still anyway.

## The 27-character chip

"What your company publishes" is 27 characters. At 56 px it is about 630 px wide, at 32 px about 350 px, against 1728 px (16:9 row), 972 px (9:16 stack) and 972 px (1:1 stack). It is one line in all three aspects: `layoutC` measures each chip and falls back a size, never wraps. The real risk at 1:1 was the block height, not the chip width (M2).

## Gates still open (stills, not findings)

1. t02b: the "Noted" state inside the 3.955 s shot; no text line cut at y 305 or 845 on 16:9 and 1:1; the 9:16 window over the whole panel reads at about 26 px.
2. t05c, t05d: address on one line (nowrap, 17 px, 15 px floor) on rows 1 and 2; row 1 body line in frame; 16:9 window bottom still holds the buttons; fake inset and lesson inset clear of body and caption; rows 1 and 2 look the same apart from address and body (n5 truth line).
3. t03b v3: `.lpb-steps` hidden; the address chooser and padlock chip inside 540 px.
4. The 1:1 and 16:9 close stage-1 stills at `mark_y` 0.08.

## Verdict

Cue arithmetic, beat snaps, the shot mask and the 16:9 and 1:1 research crop all pass. The two majors were a contradictory 9:16 crop and a close block that would have shrunk to 24 px at 1:1; both are fixed in the script. No blocker. R4 is not needed unless the owner contests the M1 reading or the stills for t02b, t05c and t05d open new findings.
