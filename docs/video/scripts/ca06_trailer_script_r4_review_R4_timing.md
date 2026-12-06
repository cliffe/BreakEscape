# ca06 trailer script r4: review R4 (timing and silent viewing, delta)

27 Nov 2026. Reviewer: Sonnet 5.5, delta read of `ca06_trailer_script_r4.md` against `ca06_trailer_script_r3.md`, the R3 dispositions table, and the findings in `ca06_trailer_script_r3_review_R3_timing.md`. Checked against `ca-trailer-rules.md` (M13, M14, M15), `tools/video/remotion/src` and `lint-edit.mjs`, the t07 and t08 takes, and probe stills. Stills only (no renders, no encodes, no servers). The script was not edited.

Result: 0 Blocker, 2 Major, 3 minor.

## Recomputed, no finding

| Check | Result |
|---|---|
| Grid | 108 beats x 60/88.04 = 73.603 s. Shot starts at beats 0, 6, 15, 24, 30, 38, 43, 51, 56, 61, 69, 77, 86, 91 (0, 4.09, 10.22, 16.36, 20.45, 25.90, 29.31, 34.76, 38.16, 41.57, 47.02, 52.48, 58.61, 62.02). All table values match. |
| VO gates (max of 0.57 s/word, 0.495 s/word + 0.3 s per stop; measured clips as measured) | v1 gap 0.82, v20 0.80, v21 0.47 (reserve 1.04), v22 0.69, v2 0.81, v4 0.43 (measured), v4b 0.50, v26a 0.50, v26b 0.53, v23 0.93, v24 0.69 (8 words, reserve 1.83), v25 0.80, v30 0.53, v31 0.63 (working 2.96 s). Every gap is 0.30 s or more; max clips match the table (5.63, 5.63, 3.59, 4.95, 2.91, 2.00, 2.65, 1.34, 1.37, 2.91, 4.95, 5.63, 6.50, 3.29). |
| Words per second (cached clips) | v1 1.76, v2 2.08, v4 2.14, v4b 2.86. All under 3.0. |
| Word counts | v24 is 8 words (Same, trick, taped, to, the, car, park, barrier). R3 M1 is fixed. v21 reserve 5 words, v24 reserve 6 words. |
| Caption and chip widths | All at 28 or fewer. Longest: `TO: KAYLEE, WAREHOUSE STAFF` 27, `Security awareness training` 27, `KAYLEE: "SCANNING IT NOW"` 25. |
| Writer's close numbers | Close starts 62.017. v30 at +1.2 (63.22) is the `tag` frame (36 at 30 fps): the words are on screen when the voice starts. v30 ends 69.49 on its gate; split 7.8 (69.82) is 0.33 s after v30 and 0.20 s before v31 (70.02); v31 ends 72.98, 0.63 s before the cut. Stage 1 readable 6.60 s, stage 2 3.78 s. v30 max 6.50 s (7.18 s on 109 beats). All as written. |
| `ca.timing` lint | A probe edit (open + close, all fields from the script) passes `lint-edit.mjs` with 0 errors: five positive keys that do not fall, `tag` 1.2 under 11.59, split 7.8 over `tag`. |
| Close stills | Rendered stage 1 (close +6.0 s) and stage 2 (close +9.5 s) in 16:9, 9:16 and 1:1 with `nice -n 19 node tools/video/remotion/scripts/still.mjs`, probe at `.../scratchpad/ca06_probe_close.json` (stills `close_{16x9,9x16,1x1}_{s1,s1a,s2}.png` in the same folder). Stage 1: name, "The only..." three lines, "Also inside:" and three chips fit in all three aspects with no overlap (chips in a row at 16:9, stacked at 9:16 and 1:1; 1:1 chip bottom 1027 of 1080). Stage 2: wordmark, name, two-line tagline and the plate fit in all three. At close +1.27 s (1:1) the stage 1 text is already up. |
| Fallback numbers (edit-only) | wide `write` 28.10 to 34.23 and narrow 28.85 to 34.98 are 6.13 s (9 beats); `lands` 36.97 to 39.70 and 36.84 to 39.57 are 2.73 s (4 beats); total stays 108; v26b at +0.30 ends 1.44 of 2.73. All as written. See m2 for v4b. |

## Support in the edit layer (the question the brief asked)

- **Timed chip start: supported.** `seat.chips = [{ from, to, text }]` in shot-local seconds: `src/components/CaSeats.tsx:23-24`, `src/timeline.js:116-117` (`chipTextAt`), lint at `scripts/lint-edit.mjs:245-251` (from < to, inside the shot, text 28 characters or fewer). The `lands` chip is `chips: [{ "from": 1.74, "to": 3.41, "text": "KAYLEE: \"SCANNING IT NOW\"" }]`. When `chips` is present the plain `seat.chip` is ignored, so `lands` must not also set `chip`.
- **Sprite inset: not supported.** `src/components/CaInset.tsx:8-12, 29-31`: `shot.insets` magnifies a rectangle of the shot's own take video frame (a second `OffthreadVideo` at the same `startFrom`). There is no image or sprite-file source. See M1.
- `onCard: "hide"` is read at `CaVo.tsx:31, 39, 41`; `ca.vo_caption` false at `CaVo.tsx:39`. See M2.

## Majors

### M1. The sticker inset cannot be built as written, and as a take-frame inset it adds little at zoom 3

The script specifies "the sprite file `aw_notice_qr_parking1.png`, 16 x 21 px, drawn at 12x ... 192 x 252 output px in all three aspects". The edit layer only has rectangle insets from the take's own frame (`CaInset.tsx:8-12`), with these constraints (`lint-edit.mjs:269-290`): `src` numeric and inside the take frame; `at["<aspect>"]` = `{ x, y, scale }` per aspect; `scale` from 1.5 to 4 (`:286`); `label` upper case, 20 characters or fewer (`:282`); the whole inset inside the output frame.

Measured on `t08`: the wall notice is 42 x 56 source px at first frame (x 660 to 702, y 500 to 555), so 2.6x the sprite. A rectangle inset at the cap of 4x gives 168 x 224 px, which is 10.5x the sprite, not 12x, and not a whole multiple of the sprite grid (the take already scales the sprite non-integer; pixel edges in the inset will be uneven, though the scale on the frame is an integer, which is all M15 asks). Against the picture it magnifies:

| Aspect | Notice size in frame | Inset at 4x of take px | Gain |
|---|---|---|---|
| 16:9 zoom 3 | 126 x 168 | 168 x 224 | 1.33x |
| 1:1 zoom 3 | 126 x 168 | 168 x 224 | 1.33x |
| 9:16 zoom 1.6875 | 71 x 95 | 168 x 224 | 2.4x |
| 16:9 zoom 2 (not allowed by the script) | 84 x 112 | 168 x 224 | 2x |

At 16:9 and 1:1 the inset would be a 1.33x copy of something already large: a sound-off viewer gets a second poster, not a closer look. The inset is also a copy of the same frame, so Zainab or the player passing through the `src` rectangle appears in it.

The script's own fallback ("if the edit layer cannot place an inset") drops the inset and keeps zoom 3, but it was written for "cannot place", not "cannot use a sprite file", so the spec as it stands will fail at the build step.

Fix, owner or writer choice, in order of preference:

1. Rewrite the inset spec as a take-frame inset: `src` = `notice-box` padded to a whole multiple (from the `t13` dry run), `scale` 4, `from` 0.6, `label` at most 20 characters upper case (`STICKER ON THE CODE`, 19), `at` per aspect. Pair it with zoom 2 for the shot in 16:9 and 1:1 (inset 2x the in-frame notice), and reverse the script's "no zoom 2 version" rule for this shot only. 9:16 stays at 1.6875 (2.4x).
2. Keep zoom 3 and drop the inset (the script's fallback): then v22 and the chip `A STICKER OVER THE CODE` ride on a poster that shows a yellow code panel and nothing else (R3 m2 stands). Do not call it a sticker shot.
3. Add a sprite-file source to `CaInset.tsx` (engineering change, then re-lint). Not recommended for one trailer.

Also check the sprite itself in the dry run: `aw_notice_qr_parking1.png` is a blue header, a grey bar and a yellow code panel. The only "sticker" cue is the yellow panel against a white ground; make sure the `src` rectangle includes the header and grey bar so the panel reads as stuck over a notice.

### M2. The close card text shrinks when v30 and v31 do not carry `onCard: "hide"`

The script suppresses the close card's caption with `ca.vo_caption: false` only. `CaClose.tsx:91` finds the active cue with `c.onCard !== 'hide'` and reserves caption space (`capH`, `:97`) without reading `shot.ca.vo_caption`, so the stage 1 block is sized for a caption that `CaVo.tsx:39` then does not draw. Probe still (1:1, close +6.0 s, v30 without `onCard`): the three "The only..." lines and the chips are at about 24 px instead of about 32 px, with a blank band at the foot (`close_1x1_noonc.png`); with `onCard: "hide"` on v30 (`close_1x1_s1.png`) the block is full size. M13 already says the VO cue has `onCard: "hide"` for stage 1; the script's Cards table and Notes for the edit say only `ca.vo_caption`.

Fix: the edit list's `vo` entries for v30 and v31 carry `"onCard": "hide"` as well as `ca.vo_caption: false`. Add it to the Cards table row and to the "Close card" note; keep both lines in the `.srt`. v2 and v23 already say `onCard: "hide"` and are on `card` shots, so `CaVo.tsx:31, 41` apply.

## Minor

### m1. Hook geometry in 9:16 and 1:1: the notice numbers are wrong and the room edge shows

Measured on `t08` at 6.465 s and 10.5 s (frames in the scratchpad: `h_6.465.png`, `h_10.5.png`, crops `h11_*.png`):

| Item | Script | Measured, first frame | Measured, 10.5 s |
|---|---|---|---|
| Notice left edge | 685 | 660 (right edge 702) | 783 (right edge 825) |
| Bubble right edge | 1187 on last | 1166 | 1187 |
| Room's left wall | not mentioned | x 615 | x 738 |

At cx 935 (window 665 to 1205) the first frame cuts about 5 px off the notice, not 20 px of margin. From about 8.1 s the room wall passes x 665 and the left 0 to 72 px of the 540 px window is black void for the rest of the shot (13% of the frame at the end). The same black shows in 16:9 (135 px of 960 at the start, 257 px at the end) as shipped in r1. `ca16` dropped a shot over the same black band (see its r1 edit brief, item 7).

A static window cannot hold the notice at the start (660) and the wall at the end (738) and the bubble (1187): 660 to 1187 is 527 px. Proposal: cx 925 (window 655 to 1195): notice margin 5 px on the first frame, bubble margin 8 px on the last, about 82 px of black at the end. Accept the black for 9:16 and 1:1 (owner call; the picture is a viewer's first 4 s), or take the hook from the 16:9 framing only and start 9:16 and 1:1 with the `open` card.

### m2. Fallback `write`: v4b is spoken before the ask appears

In the edit-only fallback v4b stays at write +2.5, which is take time 30.60 to 33.05 on the wide take and 31.35 to 33.80 on the narrow one. The ask is set at 33.58 (wide) and 33.45 (narrow) per R3, so v4b "Ask her to scan the parking code" is over a picture with no ask in the wide take, and ends before it appears. Fix for the fallback only: v4b at write +3.0 (ends 5.45 of 6.13, gap 0.68; take time 31.10 to 33.55 wide, 31.85 to 34.30 narrow). v4 at +0.2 ends 2.07, so v4 to v4b gap is 0.93 s. The default (re-record) is unaffected: the ask is set 3.30 s in, inside v4b (2.50 to 4.95).

### m3. Chip and label limits to write into the edit list

- Inset label: 20 characters, upper case (`lint-edit.mjs:282`). `A STICKER OVER THE CODE` is 23, so it cannot be the inset's own label; use it as the shot's `seat.chip` (28 limit) as the script says, and a 19 character label only if a label is wanted.
- All other chips pass the 28 limit and upper-case rule (`seat.chip` must be upper case, `:260`).

## R3 timing findings: status

| R3 finding | Status in r4 |
|---|---|
| M1 v24 nine words | Fixed. Eight words, 4.56 s, gap 0.69, reserve gated. |
| M2 "Red-team analyst" in frame | Fixed by plan (re-record with `hideText` and an assert). Not yet recorded; the fallback keeps the narrow `write` in-point clear of it and the wide window cuts it off (R3). |
| M3 status line text and wrap | Fixed in text; wrap planned and to be measured in the dry run (unproven). |
| M4 `lands` out on the next panel | Fixed by plan (result held 4.5 s, windows cut from marks). Fallback numbers check (see above). |
| m1 hook at 9:16 and 1:1 | Taken, but the notice numbers are wrong (m1 above). |
| m2 sticker shows no sticker | Not fixed in a buildable way (M1). |
| m3 v30 before its words | Fixed (+1.2 equals `tag`). |
| m4 `ca.timing` | Fixed, lint clean, stills fit (M2 adds one edit-list field). |
| m5 chapter caption repeats title | Fixed (`onCard: "hide"` on v2, v23). |
| m6 t13 hazards | Taken; still unproven by design. |
| m7 smaller notes | Taken. |

## Not checked

- Takes `t11`, `t12`, `t13` and the re-recorded `t02` do not exist, so the status-line wrap, `narrowMail(520)`, the `t13` string seed, the walk time and the re-recorded pacing are untested, as the script says.
- I did not render the film, check the audio mix, or measure the ten lines to voice.
- Selling and truth are R2's.
