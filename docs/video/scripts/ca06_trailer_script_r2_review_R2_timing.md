# ca06 trailer script r2: R2 timing and rules review

Independent read, 27 Nov 2026, same method as `ca01_trailer_script_r5_review_R2_timing.md` (check script in its appendix). Tally: 0 Blocker, 3 Major, 4 minor.

## What passes

- Beats: 105 x 0.6815 s = 71.56 s, all ranges correct, inside 70 to 75 s. Hook 4.09 s.
- VO gates at both reads: all gaps 0.30 s or more (v26 0.35, v20 0.40, v4 0.43, v21 0.50, v4b 0.51). Reserves for v20 and v26 pass. Cached v4 (1.872 s) and v4b (2.448 s, 2.86 words a second) are under the 3.0 cap. No dashes; one "The only" line.
- Cached v2, v4, v4b exist, lengths match and the JSON text equals the script. Cached v5 correctly dropped.
- Captions, chips, cards at 28 or fewer, counts right; no S2 word in trailer text; scale values all in the allowed sets.
- Take windows against marks: `t02_attack_run` write (pretext-set 28.04, slot3 31.442 = 3.34 s in, ask-set 33.58 after the out), lands (send 36.928 = 0.33 s in, landed 38.428 = 1.83 s in, mail-closed 40.079); `t07_notice_beat` 0.15 to 5.60 (bubble at 5.632, after the out) and 10.59 to 16.04 (bark 2 audio 10.687 to 15.526, take end 16.152). All as stated.

## Findings

### M-1 (Major). Cached v1 is the wrong line, and the right line fails its gate

`ca06/vo/Sulafat/v1.json` text is "Hacktivity Cyber Aware: Cyber Security training you play." (4.704 s, reused from ca05), not the W4 line. The 5.112 s W4 clip exists (for example `ca16/vo/Sulafat_v2/trim/v1.mp3`). At 5.112 s, v1 starts 4.19, ends 9.302, cut 9.54: gap 0.238 s, under 0.30. Fix: copy the 5.112 s clip and give `open` 9 beats (6.13 s, cut 10.22). Total becomes 106 beats, 72.24 s, still in range; the other gates are unchanged (they are relative to their shots).

### M-2 (Major). The `choice` and `reveal` shots depend on buttons the takes hide

`docs/video/takes_ca06.md` line 17: the `t05_work_phone` script hides the tally, the verdict row and `.tri-qr-where` ("HIDE_PHONE") and throws if Trust, Report, Delete or "Where does this code go?" is visible; lines 93 and 133 repeat "canteen notice, no verdict row". Frames of `t05_work_phone_runB` at 18.0 s and 21.9 s confirm it: card, QR and caption only. So `choice` ("verdict buttons in frame") cannot come from `t05_work_phone_runB` 16.60 to 20.01. The script makes `t12_canteen_choice` "only if needed"; it is needed. For the new `t11`, the script copies the runB script, which hides the "Where" button, so `reveal` (button pressed 0.4 s in) cannot be recorded without changing the hide list: keep the tally, advisory and verdict row hidden, but unhide `.tri-qr-where` for the reveal hold. No existing take has ever shown that button.

Fix: make `t12` a required take (verdict row visible, tally hidden, pointer near the buttons, none pressed); amend the `t11` take row to unhide only `.tri-qr-where`; add a live proof of the press (no ca06 footage contains it), and show the result line only after the press.

### M-3 (Major). The edit layer cannot build the close card

As ca01 M-1: no "Also inside" row in `CaClose.tsx`; the two-line tagline is stacked-only, so 16:9 draws it at 34 characters; `CaVo` skips `ca_close`, so v30 (the S4 line) and v31 are never captioned.

### m-1 (minor). The hook's line timing is not in the marks

`t08_zainab_to_notice` has no audio marker and `take.json` lists no voiced lines; the script's "lines run 0.15 to 3.58 s" comes from an older edit list. The bubble starts 6.197, before the 6.465 window opens. The audio length of that bark is 3.96 s (`t07_notice_beat`), so the clip would run to about 10.58 s from a 6.62 s start, a hair past the 10.554 out. Fix: check the take's audio track at the out; if it clips, end at 10.55 and rely on the captions.

### m-2 (minor). Sticker shot unverified

`sticker` at zoom 3 shows a notice a few game pixels wide; nobody has checked a frame. The script has the fallback (zoom 2). Fix: frame-grab before the edit and decide; if neither shows the sticker, give the 5.45 s to `write`, as owner question 2 offers.

### m-3 (minor). Needs-stand re-record is not needed

In both `t07_notice_beat` windows and `t08` the only NPC moving is Zainab, to the notice; no NPC uses the vending machine. Drop NS and keep a frame check.

### m-4 (minor). Red-flags counter and bubbles

`redflags:2` at 28.04 and `:1` at 31.44 sit inside the `write` window; the script does not mention the counter. Zainab's bubble text is drawn by the game and doubled by the burned caption (hook and `zainab_end`); state the crop.

## Edit layer

Same as ca01: chapter cards, chips, cast captions and VO captions are supported; the "Also inside" row, 16:9 tagline split and `ca_close` captions are not. A 10.22 s close card works with `ca.timing`.
