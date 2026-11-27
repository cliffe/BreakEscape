# ca01 trailer script r7: R4 delta timing and silent-viewing review

Reviewer: independent read, 27 Nov 2026, of `ca01_trailer_script_r7.md` as a delta on `ca01_trailer_script_r6.md`, against `docs/video/recipes/ca-trailer-rules.md` and the R3 findings in `ca01_trailer_script_r6_review_R3_timing.md`. Evidence: the diff, `tools/video/remotion/src/timeline.js` and `components/Gameplay.tsx`, `CaVo.tsx`, `lint-edit.mjs`, the take marks and frames in `~/video-takes-local/ca01/takes/` (`t02`, `t04`, `t05`), and the probe stills below. Stills only; nothing encoded. The script was not edited.

Tally: 0 Blocker, 1 Major, 7 minor.

## R3 findings: status

All 15 R3 findings (4 Major, 11 minor) are fixed or properly accepted. Checked individually:

| R3 | Status | Evidence |
|---|---|---|
| M-1 v1 caption | Fixed | Three-line caption (23, 27, 13) in the burned list. `CaVo.tsx:17` header comment is still stale; the request to CA0 is logged |
| M-2 1:1 close | Fixed | Probe stills re-viewed: 16:9 stage 1 at 48 px, 9:16 at 56, 1:1 at 32, three chips, no overlap. I rendered stage 2 (frame 260) in 16:9 and 9:16 and viewed the existing 1:1 one: logo, name, two tagline lines, rule and plate, nothing overlapping in any aspect. 1:1 frame 24 (the v30 start frame) already shows the full stage 1 |
| M-3 9:16 widths | Fixed, maths re-derived | `visibleRect` (`timeline.js:83`): 9:16 base 1920/1080 = 1.7778, zoom 1.125 gives scale 2.0, window 1080/2 = 540 wide and 1920/2 = 960 tall; `cy` clamps to 480..600 as the script says. 1:1 zoom 2 gives scale 2, window 540x540. Panel 520 centred on x 960 is x 700..1220; the 540 window is x 690..1230, 10 px of ground each side. The narrow-take claim holds |
| M-4 "Red team lead" | Fixed | Whole row, account label and a text sweep; the throw list and "Never on screen" carry them |
| m-1 send window | Fixed | `t02`: `send` 38.843, last builder frame 38.867, panel frame 38.900. Window end `send` + 0.03 = 38.873 keeps 38.867 and drops 38.900. Start 36.873. Build window (`slot2` 32.233 - 2.4 to + 6.5 = 29.83..36.33) ends 0.54 s before the send window starts, so Send cannot light inside it |
| m-2 centre x 960 | Fixed | |
| m-3 pointer | Fixed | The script says the capture has no pointer and relies on the button's hover glow, with a still as fallback |
| m-4 v30 | Fixed | `timing.tag` 0.8 equals `text` 0.8; v30 at 60.80 is the frame the words appear |
| m-5 onCard | Fixed in script; rule sentence still a request to CA0 (`CaVo.tsx:31,39,41` confirm cards and the close suppress the cue) |
| m-6 to m-8, m-10, m-11 | Fixed | Lesson times re-derive: 10/6/8 of 24 words over 6.776 s from 0.296 s gives 0.30, 3.12, 4.81, 7.07 |
| m-9 | Accepted, reasoning sound | |

## Rechecks

- **Beats.** 10+11+13+6+7+13+4+10+7+18+6+15+21 = 141 beats = 70.50 s. Every start and end in the beat table re-derives. M10 met. Hook 5.00 s.
- **VO gates.** All 14 lines re-run (words, stops, both reads, longer governs, cached clips at measured length). Every gap is 0.30 s or more; every words-per-second figure is 2.7 or under. Tightest: v20 0.34, v24 0.34, v1 0.338, v25 0.48.
  - **v24** (8 words, 1 stop): rate 4.56, stops 4.26, governs 4.56. Max clip 4.60, margin 0.04 s. It passes M3 as the rule is written. The estimate is the gate and the real clip should land well under it: cached Sulafat clips run 0.41 to 0.57 s per word (v4 0.41, v1 0.568), which gives 3.3 to 4.6 s. Only the top of that range reaches the maximum, so the reserve (gap 1.48 s) is unlikely to be used. No change needed; measure it first after voicing.
  - **v25** (6 words): 3.42 s against a 3.60 s maximum, margin 0.18 s. Pass. Its start (45.60) is pinned by the underline at 5.10 s into `calm`, so the neighbour cannot give time; the reserve is the only move, and it is written.
  - v30 6.27 s against 6.60, v31 1.71 against 2.50 (the "Hacktivity.co.uk" read may run long, as ca16 found; 0.79 s of allowance).
- **Captions.** Every caption line, chip, corner chip, card line and tagline part is 28 characters or fewer (script count, longest 28: "on a number you already hold"). Corner chips are upper case.
- **Cast timing.** Adaeze 14.946 to 21.722 in `t05`; window 14.65 to 22.15; start 0.296 s in, 0.43 s clear at the end. No narrator over her (v25 ends 49.02, her line starts 52.80). `choice` is the only silent shot, 3.0 s.
- **Close timing.** v30 60.80 to 67.07 estimate, 67.40 at its maximum clip, inside stage 1 (ends 67.50). Stage 2 on at 67.50, v31 at 67.70. Linted probe `probe.json` matches the table.
- **Take feeds.** `t07` first hold (14 s) holds hook (4.2 s after the click), define (6.5 s) and calm (9.0 s) only by reusing frames of the static card, as the script says. `choice` uses 1.5 s before and 1.5 s after `trust-hover`, inside the 2.5 s holds. Build underline at 5.10 s of `calm` is 45.60 s; `to` 9.0 matches the shot length.
- **Chip count and width.** 16:9 chips 48 px (viewed). `Fake requests from the boss` and `The only security awareness` at 27 are the longest.

## shot.masks and "hyphen-box": feasible

- `shot.masks` exists and does timed bars: `Gameplay.tsx:37` draws `<Masks masks={shot.masks} localSec=...>` inside the scaled picture; `Gameplay.tsx:46-62` (`Masks`) takes `{x, y, w, h, from, to, rows, gap, color}` in source pixels, `from`/`to` in shot-local seconds, default colour `#1f2933`. The lint accepts it (`lint-edit.mjs:269-273`: numeric x, y, w > 0, h > 0, `to > from`). `CaInset.tsx:31` draws the same masks in insets. A 2 px bar with `from` 5.10 and `to` 9.0 is valid as written.
- `hyphen-box` is feasible. The From address is one text node: `mail-reader.js:296` draws `el('span', 'mail-from-address', '<address>')`. A DOM Range over `pennine-oatmills` is already done in other takes (`tools/video/takes/ca18/t04_defend_list.mjs:42`, `ca13/t01_attack_run.mjs:24`, `sis01/t02_ransom_station.mjs:22`). The take frame is 1920x1080 full frame with the canvas at (0, 0) (`t04.record.json`), so client rectangles equal source pixels with no offset.

## Findings

### M-1 (Major). The lesson shot's subtitle-bar mask has no geometry, and the first 0.3 s of the shot shows the previous line

The beat table says "the game's subtitle bar masked (M11)". Nothing else in the script gives the mask: no rectangle, no time, nothing in the framing table or the `t05` row. The rule M11 wants it masked or the caption dropped, and the cast cue is burned (M12).

What is in frame at 16:9 zoom 1 (`t05` frames at 14.65, 17.0, 22.1): the bar is the foot of the frame, about y 895 to 1060 for the two-line text (y 940 to 1060 for one line), with the speaker name, the text, a "Skip (SPACE)" button at x 1383 to 1557, and a close X at the top right (x 1876 to 1904, y 18 to 42). At 14.65, the first frame of the shot, the bar still shows the previous line, "You stopped the bank-change email, so Harlow got paid the right way." (line-end of that line 14.106, `a3-subtitle-start` 14.691, so the old text stays until the new one is drawn, about the first 0.05 to 0.3 s). That is Adaeze reporting the viewer's defence outcome, three seconds after a shot that never showed them defend. A muted viewer reads it before the burned caption starts at 52.80.

Fix, in the lesson row: `masks: [{"x": 0, "y": 890, "w": 1920, "h": 170, "from": 0, "to": 7.5}]` on the whole shot (covers name, both text rows and Skip; flat `#1f2933` reads as a letterbox band), plus a small bar over the close X (x 1870, y 14, w 40, h 32) or a note that the X is accepted. In the 9:16 edit at zoom 1.125 the window shows y 60 to 1020, so the bar appears as a 125 px band under the caption plate; check one still in each aspect. The mask is source-pixel and scales with each aspect.

### m-1 (minor). Underline bar must use whole source pixels, and it underlines the whole domain

`Masks` draws at `left: m.x, top: m.y` with no rounding, and a DOM Range rectangle is fractional. At scale 2 or 3 that gives a blurred edge. Round x, y and w to integers, and h to 2, in the take's mark (the ca18 precedent uses `Math.round`). Two smaller points: the bar underlines all 16 characters of `pennine-oatmills`, not the hyphen the line names (for an exact mark, use the Range over the single `-`: about 8 source px wide, 16 output px at scale 2, still visible), and the `+1` below the box must be checked on the first still so it does not touch the To line when the address wraps at 520 px.

### m-2 (minor). Narrow `t07n`: the hook and the later shots may need two layouts, and the marks must say which

The script plans, for a panel 520 px wide, to "hide the list column once the hook section is over" if the From address wraps or is cut. The hook (9:16 and 1:1) is specified as "list and reading pane both in frame". If the throw fires, the hook layout (list shown) and the define/calm/choice layout (list hidden, reading pane at full 520 px) differ, and `body-box`, `card-box`, `hyphen-box` and `buttons-box` have to be measured after the hide. I could not confirm the narrow layout from the CSS (`inbox-triage-minigame.css:338` is a viewport query, so it does not fire). Fix: add one line that the three marks and the underline are recorded in the post-hide state, and a `list-hidden` mark, so `calm` and `define` do not take numbers from the hook layout.

### m-3 (minor). `narrowPanel` is not in the helper chain

`_ca01.mjs` re-exports from `../ca15/_ca15.mjs`, which re-exports `../ca12/_ca12b.mjs`; neither exports `narrowPanel`. It lives in `tools/video/takes/ca08/_ca08.mjs:28` (and ca03). The takes plan calls `narrowPanel(page, '.mail-client', 520)`. Say "copy `narrowPanel` from ca08" so the writer of `t07n` and `t08n` does not hit an import error. `BE_NARROW_PX=520` is read by that helper.

### m-4 (minor). `choice` shows the answer on the button faces

`t04` at 12 s (same layout as `t07`): the four buttons are 180 px tall cards with text; Verify reads "I would check this by ringing a number I already hold." At zoom 2 (16:9 window y 164 to 704, buttons y 508 to 692) the words are readable, about 28 px output. A muted viewer reads the lesson 3 s before Adaeze says it. It reinforces rather than spoils, and the script's reading (the wrong button is lit and Adaeze answers) still stands, but say so, or let the sell reviewer decide. Not a timing fault.

### m-5 (minor). The `calm` shot needs a note that the underline shows no `hyphen` word until v25's last word

v25 says "The address has one extra hyphen." The underline appears at 45.60 under the whole domain and "hyphen" is spoken near 48.3 s, about 2.7 s later. Sound-off the viewer reads the caption pair (15, 17) and sees the bar for 3.9 s, so it works. Nothing to change; logged because the writer asked for the silent-viewing read of the new mark.

### m-6 (minor). Lesson shot at 9:16: state the centre

"zoom 1.125, centre on the portrait" has no number. The portrait body is x 1130 to 1570 in `t05` frames; a 540 wide window centred on x 1350 gives x 1080 to 1620, which holds her with 50 px spare. Put cx 0.703 (1350/1920) in the row. No push-in is involved.

### m-7 (minor). `ca.stages.split` 7.5 leaves stage 1 7.5 s on a 6.27 s line

Stage 1 shows from 60.80 to 67.50 (6.7 s) for a line of about 6.3 s, so there is little time to read the three chips after the line ends. Not a defect for a muted viewer (the card carries the words from the first frame, and the chips are on from 60.80). Accepted. If the owner wants longer on the chips, `split` 8.0 pushes the plate 0.5 s later and still leaves 2.5 s of stage 2.

## Sound-off walk

Hook caption (v20), chip THE PAYMENTS INBOX, `ca-open` with the three-line brand caption, define with its three-line caption, red card, research, build, send, reply captions, blue card, `calm` captions with the underline from 45.60, `choice` with chip WHAT WOULD YOU DO? and Trust lit, three captions for Adaeze (once the bar is masked, M-1), then the staged close card. No shot is silent over 4 s. The only gap in narration is 49.02 to 52.80 (3.78 s, across `choice`), under the 4 s limit.

## Not checked

- No `.srt`, render or encode. The three-line v1 plate over `ca-open`, the plate over each crop and the `calm`/`choice`/reply windows are computed from take frames, not rendered.
- `t07`, `t07n`, `t08` and `t08n` do not exist, so every narrow-take number and the `hyphen-box` position rest on `t04` and `t02` frames.
- Music, beat-grid alignment of the edit list and loudness.
- Sell, S1 to S7 and T1 to T11 judgements.

Probe stills (not committed): `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca01r7/r4_16x9_260.png`, `r4_9x16_260.png`, `r4_t05_14.65.png`, `r4_t05_17.png`, `r4_t05_22.1.png`, `r4_t04_12.png` in the same folder.
