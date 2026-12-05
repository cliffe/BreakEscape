# ca02 trailer script r2: R2 timing and rules review

Independent read, 27 Nov 2026, same method as `ca01_trailer_script_r5_review_R2_timing.md` (check script in its appendix). Tally: 0 Blocker, 3 Major, 4 minor.

## What passes

- Beats: 113 x 0.6592 s = 74.49 s, every range re-derived and correct; within 70 to 75 s but only 0.51 s under the cap (see M-1).
- VO gates for the new lines at both reads: all gaps 0.30 s or more (v3 0.35, v23 0.38, v26 0.39, v30 0.53). Reserves for v23 and v26 pass. Nothing over 3.0 words a second. No dashes. One "The only" line.
- Cached v2, v3, v5 exist, lengths match to the millisecond and the JSON text equals the script. Cached v4 correctly dropped (3.3 words a second).
- Captions, chips, cards: all at 28 or fewer; counts right. No S2 word in trailer text. All scales in the allowed sets.
- Take windows against `*.trimmed.markers.json`: `t02_attack_run` research (careers-open 12.50, note-vacancy 14.805 = 2.85 s in), build (slot1 27.671 = 1.27 s in, slot2 31.307 = 4.9 s, attach-set 34.348 = 7.95 s), lands (send 37.365, landed 37.397, reply 43.705); `t07_chidi_prompt` bark 1 audio 6.157 to 8.466, bark 2 audio 11.528 to 17.066, Fatima's bark at 20.508 (2.62 s after the out). All as stated.

## Findings

### M-1 (Major). Cached v1 is the wrong line, and the right line fails its gate

Evidence: `~/video-takes-local/ca02/vo/Sulafat/v1.json` text is "Hacktivity Cyber Aware: Cyber Security training you play." (4.704 s, reused from ca05). W4 requires "Security awareness training you can play." and says it is the 5.112 s clip. The table cites `ca02/vo/Sulafat_v2/trim/v1.mp3` at 4.704 s as that line; the words and length are the old ones. The correct clip is 5.112 s (identical file in ca00, ca03 to ca05, ca07 to ca09, ca11, ca12, ca14 to ca18). At 5.112 s the gate fails: v1 starts 3.40, ends 8.512, cut 8.57, gap 0.058 s (M3 needs 0.30).

Fix: copy the 5.112 s v1 from `ca16/vo/Sulafat_v2/trim/v1.mp3`; give `open` 9 beats (5.93 s, cut 9.23, gap 0.72 s) and take one beat from `close` (14 beats; v31 at 7.0 s into the card still ends 1.2 s before the cut, gap 0.52 s). Total stays 113 beats, 74.49 s. Update the "4 reused" note and the caption (the same words either way).

### M-2 (Major). The `define` shot shows the tally

Evidence: frame of `t05_inbox_list_runA` at 9 s shows "0 of 7 sorted" at about (510 to 615, 105 to 122). The 16:9 window (zoom 2, centre 800, 360) covers x 320 to 1280, y 90 to 630, so the tally is inside. S7 forbids tallies. The script says "if it is not [out], patch ... or use t10's list hold", but the `t10` plan holds the list 1.5 s and `define` needs 7.25 s. For 9:16 and 1:1 the alternative `t05n` window (5.57 to 12.82) does not hold either: `card-open` is at 10.339 s, so a genuine PDF card opens 4.8 s into the window (this is the item T4 says round 1 got wrong).

Fix: change the `t10` spec to hold the unopened list for 8 s with `visibility: hidden` on the tally, and cut `define` from `t10`/`t10n`; remove the `t05` runA/`t05n` define windows.

### M-3 (Major). The edit layer cannot build the close card

Same evidence as ca01 M-1: no "Also inside" row exists in `CaClose.tsx` (S5); the tagline splits in two only when stacked, so 16:9 shows "Play the attack · Learn to stop it" at 34 characters (M5); `CaVo` returns null on `ca_close`, so the captions for v30 (the S4 line) and v31 are never burned. Fix as ca01 M-1.

### m-1 (minor). Chidi's first bubble overlaps the start of `chidi_end`

Bark 1's bubble ends at 11.397 s and bark 2's starts at 11.502 s; the window opens at 11.30. The first 0.1 s shows bark 1's bubble. Fix: open at 11.40 and end at 17.99 (still before bubble-end 18.125). Keep 10 beats.

### m-2 (minor). Bark bubbles and burned captions double the words

In `hook` and `chidi_end` the game draws Chidi's words in a speech bubble; the script burns the same words. M11 covers the subtitle bar only, but the doubling is the same fault. Not mentioned in the script. Fix: state the crop or that the caption stays and the bubble is outside the crop.

### m-3 (minor). Needs-stand re-record is not needed

Zainab's thirst need fires at 4.20 s and she sits again at 5.28 s, before the hook window; nobody uses a machine in either `t07_chidi_prompt` window. Say so and drop the NS flag (keep one frame check).

### m-4 (minor). Red-flags counter in the build window

`redflags:1` at 27.684 and `redflags:0` at 34.349 fall inside 26.40 to 35.63. ca01 lists the counter under "Never on screen"; ca02 does not. Add it.

## Takes and edit layer

`item` and `choice` use new take `t10`: in the `ca02` runB frame the card runs from about y 170 and the verdict cards start near y 540, so a 540 px window cannot hold the whole body without the button tops. Use zoom 3 for `item` as in ca01 M-2 and record `buttons-box`.

Lesson card: `ca` chapter with a bullet line and `reveal.at [3.6]` is supported (`chapterRevealFrame`). VO v26 starts 0.2 s into the card, "One" lands about 3.2 s in, so 3.6 s is slightly late; use 3.2. The narrator caption would repeat the card text; set `onCard: "hide"` as the script says.
