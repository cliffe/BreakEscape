# ca10 trailer script r3: review R2, timing and silent viewing

Reviewed 27 Nov 2026: `docs/video/scripts/ca10_trailer_script_r3.md` (99d53f1df, 176 beats, 74.146 s) against `docs/video/recipes/ca-trailer-rules.md` (including M12 to M15, added after the script was written), `CaClose.tsx`, `CaVo.tsx` and `lint-edit.mjs`. Probes and single frames only: no render, no encode. The script was not edited.

**Result: 0 Blocker, 5 Major, 11 minor.**

What was probed: ffprobe on the cached and shipped clips; ffmpeg `silencedetect` and a 10 ms energy envelope on D1 and D2 (`tts_cache/ca10_downloads_and_fake_checks/`); single frames from `~/video-takes-local/ca10/takes/` (`t02`, `t02b`, `t03`, `t03b`) at the shot windows; arithmetic over the three components. Frames were cropped with the script's own windows and looked at.

## What passes

| Check | Result |
|---|---|
| VO gates, all 12 lines, both reads | Recomputed from the script's words, stops and starts: every gate is within 0.01 s of the table. Thinnest: v21 0.320, v23 0.320, v5 0.325 (measured), v26 0.419. No negative slack. All 7 reserves also pass (smallest 0.89 s). |
| 3.0 words/s on cached clips | Re-probed. v1 (`ca16/vo/Sulafat_v2/trim/v1.mp3`) 5.112 s, 9 words, 1.76. v4 3.408 s, 8 words, 2.35. v5 2.424 s, 7 words, 2.89 (3.7% under the cap, no spare). Shipped v4b 2.376 s, 8 words, 3.37 (correctly dropped). D1 speech 0.35 to 3.68, 2.70 words/s. D2 speech 8.79 s, 17 words, 1.93. |
| Cast clips | D1 4.104 s and D2 9.528 s confirmed. D2 speech runs 0.33 to 9.09 and ends 0.63 s before the shot ends; D1 ends 0.58 s before its cut. Neither overlaps a narrator line (v25 ends 47.161, D2 speech starts 47.905; D2 ends 56.665, v26 starts 57.495). |
| Beat grid | Every row's beats sum to 176 and every duration is beats x 0.4213. The script's cut times are the grid times truncated, so they sit 0.2 to 2.8 ms early (74.146 against 74.149). Against the music's bar list (period 0.42134 from the 100 bars) the cuts drift from 0 to 9 ms early over the film, under half a frame. Pass (see m6). |
| Length, hook | 74.146 s in 70 to 75; hook 4.213 s. Music window 72.891 + 74.146 = 147.04 of 168.56 s. |
| Caption widths | Every narrator, cast, card and chip line counted: the maximum is 28 (office line 1, v26 line 1). The two reserve captions and all seven chips pass. Counts in the script are correct. |
| Integer scales | All stated zooms are in the allowed sets. Centres are whole source pixels (0.35 = 672, 0.435185 = 470, 0.645833 = 1240, 0.657407 = 710, 0.672222 = 726, 0.444444 = 480, 0.487037 = 526). |
| Window y 456 to 996 (`send`, 16:9) | Checked on `t02` at 40.80 and 43.70. Clear of "Send as" (y 107), the To line and the "Pretext" label (y 396). The cover-story box ends at y 453, so the top edge is 3 px below its border: nothing of it shows. The Ask line is at y 473 and Send at y 822 to 868. Pass. |
| Masks, 9:16 and 1:1 | Checked on `t02b` at 43.35. "Send as" (y 107) and "Red-team analyst <analyst@quayholt.example>" (y 131, x 730 to 1086) sit inside x 720 to 1190, y 96 to 142. The "Pretext" label (x 730 to 788, y 528 to 544) sits inside x 720 to 800, y 524 to 546. Pass. |
| Sound-off, overall | The captions and chips alone carry the story: attacker's program, build the trap, trusted site, bookmark, now you're the one browsing, the three steps, the real tick box, Darren's question, "Close it. Report it.". No shot is more than 1.0 s without a caption. |

## Majors

### M1. The D2 caption cues are not resolved, and cue 2 (4.31 s) fits no consistent reading

`silencedetect` at -30 dB, 0.12 s minimum, on D2 (clip time): speech 0.33 to 1.075, 1.326 to 3.70, 4.337 to 6.014, 7.007 to 8.193, 8.787 to 9.089. Gaps 0.25, 0.64, 0.99, 0.59 s. The script's cues are the block starts minus the 0.03 s in-point: 0.30, 4.31, 6.97, 8.75. Three of four are safe on any reading. The second is not.

The text is 20 syllables: "It says press Windows and R" (7), "then paste and press Enter" (6), "It's off my bookmarks" (5), "Shall I" (2). The blocks are 0.74, 2.37, 1.68, 1.19 and 0.30 s. For cue 2 (4.31) to be right, block 1 and block 2 (3.1 s plus a 0.25 s gap) would have to be the 7 syllables of phrase 1 while block 3 (1.68 s) is the 6 of phrase 2. That puts phrase 1 at 0.44 s a syllable and phrase 2 at 0.28. The reading that fits the block lengths better has block 2 as "Windows and R, then paste" and block 3 as "and press Enter", with phrase 2 starting inside block 2 at about 2.4 s (an energy dip at 2.36 to 2.48 s, clip time). The envelope peak counts do not decide between them (no ASR is installed here). The script already says to confirm by ear; two R1 reviews disagreed and the cache has no word timings.

Fix. Do not depend on the ear. Use three cues whose boundaries are the same on every reading: **0.30 to 6.97**, both lines, `"It says press Windows and R,\nthen paste and press Enter."` (28, 27); **6.97 to 8.75** "It's off my bookmarks." (22); **8.75 to the cut (9.690)** "Shall I?" (8). The boundaries 6.97 and 8.75 are the 0.99 s and 0.59 s gaps, which are full-stop pauses on both readings. If the owner wants one cue per phrase, the readings give 0.30, 4.31, 6.97, 8.75 (as written) or 0.30, 2.42, 6.97, 8.75; settle it with one listen to `dd36fb9c...mp3` from 2.0 to 4.6 s before the take edit. Either way the `.srt` keeps the cues as chosen.

### M2. `send` in 1:1 at scale 1 puts the only readable line below legibility

The script frames `send` at "1 (`t02b`) with masks". In `t02b` the panel is 555 px wide inside a 1920 x 1080 frame; at zoom 1 in 1:1 the 1080 output shows the whole take height, so the panel fills 51% of the width and the rest is black. The Ask line wraps to two lines at about 14 px. On a 390 px phone that is about 5 px text: v5's whole point, the sentence with no link, cannot be read. Every other 1:1 shot is at 2.

Fix: 1:1 `send` at zoom 2, window x 690 to 1230, y 540 to 1080 (cx 0.5, cy 0.75). The window shows the Ask label (y 606), the Ask line (y 637 to 660), the buttons (y 822 to 870) and the dark world below the panel. The cover-story box (y 551 to 594) and the "Pretext" label's last 4 px (y 540 to 544) are inside the window's top 60 px: put one mask over x 690 to 1230, y 540 to 600 in panel colour. The "Send as" rows are outside, so their mask is not needed in 1:1. Same integer scale as the other 1:1 shots.

### M3. `build_page` in 16:9 puts 180 px of game world and a clipped text column in a hero shot

Window x 192 to 1152, y 200 to 740 on `t03` (frames at 10.25, 12.5, 14.35). The modal starts at x 372. The left 180 px of the window is the dark game world with sprite icons ("SEE", "LOCK") at x 322 to 370, which is game furniture (T8) in the shot that carries the topic. The preview is x 403 to 944 and sits in the left third. The window's right edge (1152) cuts the "What Leo is expecting" column mid-line.

Fix: x 372 to 1332, y 200 to 740 (cx 0.44375, cy 0.435185). It drops the world strip, keeps the tab row (y 168 to 197) out, and keeps the preview, the column heading "Where does the check sit?" and the picked options in frame. The right edge still cuts column text, as any UI crop does. `build_host` (x 760 to 1720, y 440 to 980) is fine: the picked row "The real Fernside order page (orders.fernside.example), after someone has broken into it" is in frame at 5.45, 6.4 and 9.55 (it scrolls up about 24 px by 9.55), with a small sliver of the preview's corner at the top left (x 760 to 944, y 440 to 487), which is only a minor tidy.

### M4. The primary close puts the call to action on screen for 1.27 s, after the voice has finished starting

Beat 13 is 8 beats, 101 frames. With no `ca.timing`, `closeFrames` uses the 90-frame default scaled by 101/90: slide end 27, shrink 34 to 59, wordmark 58 (1.93 s), plate 63 (2.1 s), tagline 72 (2.4 s). v29 starts at 0.3 s and ends about 2.7 s. The plate holds for 38 frames, 1.27 s. v29's caption is "suppressed on the plate", so before 2.1 s a muted viewer sees halves sliding in and no words, and then a plate they have 1.27 s to read. M13 says to give an explicit `ca.timing` and to have spoken text on screen by the time the voice starts; this close does neither. M13 also asks for the logo wordmark `["HACKTIVITY","CYBER AWARE"]` and `layout {"1:1": {"mark_y": 0.14}}`. The script names neither.

The default tagline "Play the attack · Learn to stop it" also draws on the primary close (two lines, from 2.4 s). The script's card table does not list it. It passes the 28 limit and the banned-word check; list it or set `ca.tagline` deliberately.

Fix: set `shot.ca.timing = { slide_end: 0.4, shrink_end: 0.9, text: 0.9, url: 0.9, tag: 1.0 }` (non-decreasing, the order the lint demands), so the plate is up at 0.9 s for 2.47 s, before the voice has said "Hacktivity". Keep v29's caption off the plate only if the plate is up first: with `url` 0.9 and v29 starting at 0.3, either leave the caption on (it sits above the plate once the plate shows) or set `onCard: "hide"` on v29 alone. Do not use `shot.ca.vo_caption: false` in the fallback close (see M5): it would hide v28 as well.

### M5. The fallback close does not work as written: stage 1 never shows, and 1:1 collides with the v28 caption

`stages.split 7.162` with no timing: the default tagline frame for a 316-frame close is round(64 x 316/90) = 225 (7.5 s), after the split at 215 (7.162 s). `stage1 = f >= cf.tag && f < split` is never true, so the "Also inside" chips never draw. The script says only "set `shot.ca.timing` so stage 1 is up by 0.5 s" with no numbers. A tag at 0.5 s squeezes the 30-frame slide and shrink into 15 frames; the lint (`split` must exceed `timing.tag`) passes it, but it will look like a jump cut.

Numbers: `timing = { slide_end: 0.4, shrink_end: 0.9, text: 0.9, url: 1.0, tag: 1.0 }`. Stage 1 then runs 1.0 to 7.162 s under v28 (which starts at 0.2 s and ends 6.47 s), and stage 2 (the plate) from 7.162 s, 0.3 s before v29, for 3.37 s: better than the primary close's 1.27 s.

The 1:1 check (arithmetic from `CaClose.tsx` with `u` = 2, logo wordmark, `mark_y` 0.14, name about 100 px, no still rendered): the v28 caption is 3 lines at 60 px, so `capH` is about 261 px and `blockBottom` is about 779. `blockTop` is about 724. That leaves about 55 px for the label and three stacked chips, which need about 170 px at the smallest size, so the chips run to y 892 and overlap the caption at y 805 to 1015. 9:16 has room (about 560 px) and 16:9 fits at size 40 (about 107 px free against 104 needed). Fix for the fallback: print the "The only..." line on the card with `ca.only` = `["The only security awareness", "training where you play", "the attacker first."]` and put `onCard: "hide"` on v28 so the card, not the plate, carries the words (the `.srt` keeps the cue). With the caption gone the 1:1 block has about 316 px and fits at size 32. Confirm with one still per aspect, as M13 asks; this review did not render one.

## Minor

**m1. v4 caption splits a quoted phrase.** `"Build a fake 'verify\nyou are human' check."` breaks inside 'verify you are human' (M5: breaks fall between phrases). Use `"Build a fake\n'verify you are human'\ncheck."` (12, 22, 6). v20 and its reserve break cleanly.

**m2. The 9:16 column states no source rectangles, and the "whole height" claim is wrong (M14).** The script says that at 1.125 "the whole height of the take is in frame". 1.125 is scale 2, a 540 x 960 window of the 1080-row take. For the `t02b` and `t03b` panels (x 683 to 1238, y 20 to 920 and 78 to 1000) the window at cy 0.444444 (y 0 to 960) is enough, but it shows 78 px (156 output px) of dead dark band at the top of `t03b`. Use cy 0.5 (y 60 to 1020) for `t03b`; the tab-row mask stays at x 700 to 1230, y 220 to 256 in take coordinates (the tab row is at y 224 to 252), whichever cy is used. State the rectangle on every 9:16 row: for example `build_page` 9:16, x 690 to 1230, y 60 to 1020.

**m3. A "pose" fragment shows at the right edge.** The Compose button behind the modal starts at x 1205; the 9:16 window (x 690 to 1230) shows its first 25 px (a "po" and the button edge) at y 62 to 110. Mask it, or take the window at x 683 to 1223 (cx 0.4964), which shows 18 px. The 1:1 window in M2 has the same edge.

**m4. `build_host` in 1:1 loses the picked row.** The script centres 1:1 `build_host` on "a frame at 6.2 s" at the `build_page` centre (cy 0.487, y 256 to 796). At 6.2 s the picked host row is at y 716 to 790, 6 px inside the bottom edge, and it sits lower earlier in the shot, so at 5.4 to 6.0 s it is outside. Use x 683 to 1223, y 440 to 980 (cx 0.4964, cy 0.657407), the same band as 16:9.

**m5. The last "Also inside" shot is the hardest to read and the shortest.** Beat 12 splits 6, 6, 5 beats (2.528, 2.528, 2.107 s). The third shows "Fernside_pricelist.pdf.exe has finished downloading. Open file?" at zoom 2, with 0.5 s of the take already used by the `card` offset. Rebalance to 5, 5, 7 beats (2.107, 2.107, 2.949 s); the cuts stay on the grid: 63.614 + 2.107 = 65.721, + 2.107 = 67.828, + 2.949 = 70.777.

**m6. The cut times are grid times truncated.** Written values are 0.2 to 2.8 ms early (21.064 for 21.065, 74.146 for 74.149). Frames are identical at 30 fps except one: 63.614 is frame 1908.42 (rounds to 1908) but 1908.65 on the bars' own period (1909). It makes no difference to a viewer. Round the table to three decimals from n x 0.4213, or add a line saying the cuts are truncated and the edit stage snaps to frames.

**m7. The lint does not check narrator captions.** `lint-edit.mjs` checks `lines[].text` (line 297), chips, `ca.only`, `ca.alsoInside` and `ca.tagline` at 28, but not `vo[].caption` (there is no `.caption` check in the vo block, lines 430 to 450). M5 says "the lint passes at 28" and M7 relies on it. The counts in this script are right (verified above), but a later edit could overrun with no warning. Add the check (about three lines) before the batch is built.

**m8. "Leo" has no antecedent in 16:9.** The To line is dropped from the 16:9 `send` window, so v5 and its caption ("Remind Leo to order from his bookmark.") name a person the viewer has never seen. In 9:16 the whole composer is in frame and the To line reads "Leo Brennan (Operations colleague)"; the 1:1 window proposed in M2 (y 540 to 1080) drops it too. Change the `NO LINK NEEDED` chip to `LEO, IN OPERATIONS` (18) or add a second chip; v5 is voiced and cannot change.

**m9. Frame facts for the `send` shot.** (a) The script says Send is greyed until `pretext-set` at 0.61 s. At 40.80 s (0.015 s in) Send looks identical to Back: there is no visible greyed state to hide or to show. (b) "Pressed on the last frame": at 43.70 s Send shows a hover glow, not a pressed state; the take's `send` mark is the click, so the last frame is the glow. (c) The window has a 76 px dead band at the bottom (the world below the modal, y 920 to 996). None needs action; (b) means the "Send, pressed" wording should be "Send, highlighted". `t02b`'s `pretext-set` is at 0.774 s into its window (41.203 - 40.429), not 0.61 s.

**m10. D1 could carry two cues.** D1's one internal gap (2.04 to 2.12 s clip time) falls after "asking me", matching the script's line break. Two cues, 0.30 to 2.07 ("Supplier portal's asking me") and 2.07 to 4.213 ("to prove I'm human now."), would follow the speech. Optional; the single cue is acceptable.

**m11. Beats 3 and 8 are the same static page for 14.7 s of a 74 s film.** Stage A and stage B come from one take, both held. A muted viewer gets 7.6 s of one still crop and then 7.2 s of the same crop with three lines added. S1 passes (a voice is over both). If there is slack after the retakes, cut stage A to stage B inside beat 8 at the start of "Its three steps run it" (about 4.0 s into the shot, from the v24 timing), so the steps appear as they are named. Only worthwhile if `t06` is recorded as one continuous take with both marks.

## D2 and D1 timing, for the take edit

Probe at -30 dB, 0.12 s minimum. Clip times; shot time is clip time minus the in-point (0.03 s for D2, 0.05 s for D1).

| Clip | Speech blocks (s) | Gaps (s) |
|---|---|---|
| D1 (4.104 s) | 0.358 to 3.579 (one 0.08 s dip at 2.04 to 2.12) | tail 0.46 |
| D2 (9.528 s) | 0.332 to 1.075; 1.326 to 3.700; 4.337 to 6.014; 7.007 to 8.193; 8.787 to 9.089 | 0.25, 0.64, 0.99, 0.59; tail 0.39 |

Proposed D2 caption cues (shot time, 9.690 s shot): see M1. With the lesson card following at 57.295 s, the "Shall I?" cue holds to the cut as the script has it.

## Takes and frame notes

- `t03` marks: `host-chosen` 6.165, `pretext-chosen` 7.854, `urgency-chosen` 9.514, `step-chosen` 11.565, `hold-end` 14.565. The `build_page` window 10.2 to 14.413 and the `build_host` window 5.4 to 9.613 both fit inside the take and the host pick lands 0.765 s into the shot, as the script says.
- `t02` marks: `pretext-set` 41.396, `send` 43.734; `t02b`: 41.203 and 43.378. Windows 40.785 to 43.734 and 40.429 to 43.378 end on `send` and the sent panel (`landed` 37 ms later) is outside the window.
- At 9:16, `t03b`'s title wraps to two lines with the close box under it (y 118 to 200), so the window's top 60 to 200 px carry the title, the box and the tab row. The tab-row mask covers the "Pretext" tab and "3 Score" (script) and also "2 Build" and "4 Send", which are harmless.
- The hook and office beats cannot be frame-checked: `t07d` is not recorded and `t07` is retired.

## Not checked

- No still of any close card, caption plate or chip over the real footage: M4 and M5's 1:1 overlap are arithmetic from `CaClose.tsx` and `CaVo.tsx` (text width of the VT323 and GNF fonts was estimated, not measured). One still per aspect at stage 1 and stage 2 is the check.
- The three unrecorded takes (`t06`, `t05c`, `t08` and their narrow twins) and `t07d`: their windows, the hook and office framing, the room's bubble and the Anjali walk are unseen.
- D2's word-to-block mapping (M1): no ASR on this machine; the proposed cues avoid needing it.
- The scenario and ink citations in the script's "Sources" list were not re-read; the "Also inside" topics were not re-checked.
- Voiced lengths of v20, v21, v4c, v23, v24, v25, v26, v28 and v29: only the rate read exists. Re-run the gates after voicing.
- `t01`, `t04`, `t05`, `t07*`, `t09` (unused takes) were not opened.
