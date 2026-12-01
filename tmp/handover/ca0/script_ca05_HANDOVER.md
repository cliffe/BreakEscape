# Handover: ca05 trailer script r2 (29 Nov, after R1/R2 revision)

State: `docs/video/scripts/ca05_trailer_script_r2.md` revised against R1 (B0 M1 m5 n7) and R2 (B0 M4 m8 n7) with the owner's rulings, commit 4776118b9. The file has a "Changes since R1/R2" table at the end. Length 73.50 s. **R3 run and fixed** (review `ca05_trailer_script_r2_review_R3.md`: B0 M2 m4 n5, all M/m fixed in the script). R4 only if the owner contests the 9:16 research reading or new takes' stills open findings.

Next agent: run R3, a delta review of the changed parts only (sell, truth, timing), into `docs/video/scripts/ca05_trailer_script_r2_review_R3.md`. Fix what it finds in r2 in place. R4 and R5 only while B/M remain (Sonnet deltas from R4). Commit explicit paths: `git add -- <paths>`, `git diff --cached --stat` (the shared index often holds other sessions' staged files: commit with `git commit -m ... -- <paths>` so only yours go in), no -A, amend, stash, reset or checkout.

## Done in the revision
- Padlock line: R1's order. n4 over the list (cursor rests on row 1 by shot 1.0), v8b over the opened fake page with a 2x browser-bar inset (Padlock button). t05c spec updated.
- Build: v4b 25.33, n2 27.61, drop threshold 1.89 s. Build in-point kept at 3.80 after the beat snap, so n2 starts on the padlock frame (27.61).
- Research: new take **t02b_research_narrow** (no ca05 t02b existed; "b" = narrow sibling). Entry state fresh game, no flags, setup as t03's up to Company news. 3x / 2x / 2x, band y 305–845. The 9:16 window (540 x 960) cannot sit inside the band: written as "band holds the news text, top edge must not cut a line, verify on stills". R3 should check that reading of the owner's "crop y 305–845".
- Address nowrap for t05c and t05d (17 px, 15 px floor), checked on a still.
- "3 Score": topic windows start at y 200 (crop). Build at 16:9 is scale 1 (no crop possible: windows clamp to the source), so the step row gets a shot mask (x 398–886, y 164–201, #171d30, 16:9 only). t03b v3 hides `.lpb-steps` by CSS. This mask is my choice, not an owner ruling: flag it.
- Chips, fills claim dropped, row 1 body text (t05c no longer hides `.tri-page-text`), `only` +0.9, send in 43.24 / out 46.40, letterbox windows, attach 44.667, beat table with five snaps (18.458, 22.413, 32.96, 36.915, 69.875), close split 6.025, hook and build-inset rectangles.
- Timing pinned from full decodes (ffmpeg -ss after -i) plus pixel diff; frames viewed: t03 v3 6.5/8.0/9.2, t02 44.70/46.50/54.27, t07 8.0. Result panel 46.500, flip panel 57.467, reply opens 54.233, Niamh next change 16.933, bubble 5.533–11.133.

## Open for R3
- Re-check the cue table arithmetic after the snaps (red card 2.958, research 3.955, build 7.387, send 3.16, reply 3.955, niamh 4.885, also 6.025, close 3.625).
- The fake inset placement, lesson inset and row 1 body line are "verify on stills" (t05c/t05d not recorded).
- "What your company publishes" (27 chars) on one line in the 1:1 close still.

## New TTS (unchanged)
t1, n2, n1, n4, n5, n3. Reserves t1r, n1r, n4r, n5r, n3r.

## New takes
t02b_research_narrow, t03b_page_builder_narrow_v3, t05c_pages_sso, t05d_pages_sso_narrow (entry states in the script's Takes table).

## After R3
Gates left: stills for t02b, t05c, t05d, t03b v3 and the close at mark_y 0.08 (list in R3 'Gates still open'). Next stage: owner picks, then voice the six new lines, record the four new takes.
