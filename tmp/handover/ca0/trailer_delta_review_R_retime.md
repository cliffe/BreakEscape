# Delta review, re-timed CA trailer scripts (ca20 r8, ca12 r10, ca13 r8, ca15 r11, ca07 r8)

Reviewer: Sonnet 5.5, 27 Nov 2026. Rules: `docs/video/recipes/ca-trailer-rules.md` at HEAD (includes c7aa639d7 and fa2b104db, the M11 bubble ruling). ca07 reviewed at 6713967cf (the caption-ruling commit, which landed while I worked).

Method: every VO-table row (start = cut + lead, end = start + measured clip, tail = cut - end, max clip = window - 0.3, w/s) and every beat sum, close split and ceiling was recomputed by hand from each script's own numbers. Beat/time products were checked against the stated beat period. Tags: B blocker, M major, m minor.

Result in one line: arithmetic is clean in all five (length 70 to 75 s, every cut on the grid, every tail at least 0.8 s, all M3 and M16 gates pass). No blockers. One major (ca20 hook 9:16). The rest are caption-ruling consequences, a few stale lines and small M17/M13 slips.

Counts: ca20 B0 M1 m5; ca12 B0 M0 m5; ca13 B0 M0 m5; ca15 B0 M0 m5; ca07 B0 M0 m3. Total B0 M1 m23.

## Verified clean across all five (not repeated per script)

- Length: ca20 71.035 s (89 beats + 12.749 s close), ca12 73.603 s (108), ca13 74.526 s (118), ca15 74.526 s (118; 2236 frames), ca07 72.472 s (172). All inside 70 to 75 s. Beat sums recomputed and match.
- M17 tails: shortest per script ca20 1.031 (v26), ca12 0.808 (v2), ca13 1.004 (v1), ca15 0.825 (v43), ca07 0.875 (v20). All at or above 0.8 s.
- M13: `only` ceilings (ca20 6.359, ca12 5.797, ca07 5.863, ca13 5.647 by the table) and `cta` ceilings (3.590, 3.589, 3.813, 3.921, ca15 3.633/3.133) are all at or above the measured only.mp3 4.752 s and cta.mp3 3.048 s. Every close has an explicit `ca.timing`.
- M5: every caption, chip and close line counted at 28 characters or fewer (largest 27).
- M3 accepted fast takes: ca12 v26a 3.21 w/s, ca13 v22 3.07 and v26 3.47, ca07 v24 3.09 and v26 3.25, all marked and under the 3.5 cap. ca20 and ca15 have none in the cut.
- W2: no "Break Escape" on screen in any script (mentions are checks only). S2: the trade-word search hits only in "kept out of frame" notes and the episode-text-change tables, never in VO, cards, chips or captions.
- Two-read M3 columns: ca12, ca13 and ca07 show rate and stops reads; ca20 and ca15 show only measured clips (see minors).

## ca20 r8 (docs/video/scripts/ca20_trailer_script_r8.md)

**M1. 9:16 hook crop cuts the game subtitle bar (confirms the known open item).** Line 280: the hook framing is zoom 1.125 at cy 0.444444, a 540 x 960 window (source y 0 to 960), but the bar sits at y 890 to 1080, so about 70 px of it shows and the rest is cut. Line 280's own note concedes this. The window is also only 540 px wide, and the script does not give the bar text's width, so a long subtitle ("A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page.", whole of line 3 per line 324) will also be cut sideways. Fix: set 9:16 cy to 0.555556 (y 120 to 1080, the lowest window that holds the whole bar) and check on t10 that the text fits 540 px wide; if it does not, per M11 the 9:16 hook keeps a burned caption "A password typed into\nthe wrong Wi-Fi page." (21, 21, from the .srt line 171) until the take or framing is fixed. State the decision in the Framing row.

- m1. Chip name conflict. Lines 36 and 63 say the pick shot's chip is `PICK THE NETWORK`; lines 272 and 337 (and R5 row 5) say `THE STRONGER NETWORK`. R5 row 5 is the later ruling. Fix lines 36 and 63 to `THE STRONGER NETWORK`.
- m2. Stale text. "Not checked" line 448 still says "Every VO time for the ten unvoiced lines is the gate's worst case"; all lines are voiced and measured (lines 19, 76). Fix: delete the sentence or say only `only`/`cta` wording is unlistened.
- m3. Hook lead and tail (M17). Clause window is in = clause_start - 0.1 s, 3.275 s long, cached clause 2.60 s (line 320), so lead 0.1 s and tail 0.575 s (0.325 s at the 2.85 s pass limit). M17 asks 0.2 s and 0.8 s. The gap to v1 (0.2 s into the next shot) makes it sound like 0.775 s of air, but it is not stated as an accepted exception. Fix: either state it as accepted (the clause is the sentence's end), or cut the hook at 6 beats (3.929 s; every later time moves +0.655 s, total 71.690 s, still in range, close ceilings unchanged).
- m4. v22 stop is still an estimate (confirms the known open item). The second cue starts "about 22.2 s" (lines 103, 177) and the pick is at beat 34 = 22.267 s: a margin of 0.07 s. The other four two-caption lines (v23, v25, v26, v27) have no stated second-cue start at all, so caption dwell cannot be checked. Fix: run `silencedetect` on v22, v23, v25, v26, v27 and put the measured stop times in the VO table; if v22's stop is later than 22.267 s, set the pick to the take's mark rather than to beat 34 (the pick is not a cut, so it need not be on the grid; the hold after it stays at least 1.96 s).
- m5. M3 table form. The VO table (line 78) drops the rate and stops reads and the slack column that M3 says the table shows. With measured clips the result is unaffected (all slacks pass), so this is a form fix: add the two read columns for the record, as ca12, ca13 and ca07 do.

Open items: "v22 stop estimated at 22.2 s" confirmed (m4). "9:16 hook crop cuts the bar" confirmed (M1).

## ca12 r10 (ca12_trailer_script_r10.md)

- m1. Yusuf's bark shot (`tailgate`) against the new M11 bubble ruling. Lines 216 and 230 treat his speech bubble as "not a game subtitle" and plan to keep a burned caption in every aspect, and to hide bubbles "unless it is his only on-screen text". The rule now says the bubble is the subtitle if it shows the whole line, stays up while the line plays and is at least about 32 output px; otherwise that aspect keeps a burned caption. The script gives no bubble size. Framing is zoom 2 / 1.125 / 2 (output scale 2), so a 16 px bubble font prints at 32; confirm that on t23. Fix: record t23 with Yusuf's bubble visible and log the bubble box, text height and on-time per aspect; drop the burned "Delivery?\nStudio's straight through." (9, 26) only in aspects that pass; keep it in the rest. Reword line 230 to match.
- m2. 9:16 crop on the subtitle bar for `lorna` and `door_reply`. The 9:16 window is y 10 to 970 and x 540 wide (lines 309 to 310), but the bar starts at y 885 and runs to the foot of the frame, and the script's own text says "the frame check decides whether the text is whole". With a bar text of "Nobody's in trouble for slowing a pushy visitor down." a 540 px window may also clip the sides. Fix: in the dry-run frame, if the bar text is cut, either move cy to 600 (y 120 to 1080) for those two shots, or that aspect keeps the burned caption (M11). Put the result in the Framing row.
- m3. Lorna's figures are stale from before the in-point moved. Beat table row 16 (line 60) says `t14_lorna_noblame` 16.12 to 20.21; the Takes table (line 317) says 16.51 to 20.303 plus a 0.296 s hold. Line 177 says her speech is 58.39 to 61.23 in the cut, 0.79 s before the cut and 2.19 s before the fixed line; with the in at 16.51 it is 57.997 to 60.836, 1.18 s before the cut and 2.58 s before the fixed line. The same in-point makes her lead 0.069 s (speech 16.579 against in 16.51), below M17's 0.2 s; the cause is the previous line's subtitle holding to 16.508, so it should be written down as an accepted exception. Fix: update lines 60 and 177 and state the exception.
- m4. `same_trick` and `flip` both at 4.089 s (confirms the known open item as a reading-load risk). `same_trick` shows a card with about 14 words (heading, "Cheers, I'm with them.", the slip-in line) plus chip and caption in 4.089 s, and v25 leads by 0.8 s. `flip` shows one heading and has 1.681 s of tail. Fix, net zero and still on the bar line: `flip` 5 beats (3.408 s, tail 0.998 s), `same_trick` 7 beats (4.771 s). The cuts at b54 and b65 follow; every cut from b65 on is unchanged. Re-lint the window arithmetic for the blue card (now b54 to b58).
- m5. Close timing differs from the tested Probe 2. `ca.timing` is {0.6, 1.0, 1.1, 1.2, 1.4} (line 238), not {0.4, 0.8, 0.8, 0.9, 1.0}; only one 1:1 still at frame 200 was made, and stage 2 and 9:16/16:9 stills are "still to be taken" (line 249). Not a rule fail, but M13's fit claim rests on Probe 2. Fix: still all three aspects at both stages on the real edit list before the first render.

Open item: "ca12 same_trick/flip at 4.089 s" confirmed (m4).

## ca13 r8 (ca13_trailer_script_r8.md)

- m1. Topic change one beat off the music hit (confirms the known open item, accept). The 8.18 s hit is 0.66 s before the cut at 8.842 s. It cannot be fixed without breaking M17: v1 needs 0.2 + 5.112 + 0.8 = 6.112 s, so `open` needs 10 beats, and the hook is 4 beats, so the topic cut cannot land on b13. Leave it, record it as accepted in the changes list (line 13 already says so).
- m2. Two `only` ceilings. The batch-clips paragraph (line 99) says 5.847 s (to `cta`'s start less 0.3 s), the VO table says 5.647 s (to the split, which is where the stage 1 text leaves). 5.647 s governs: `only` is on stage 1, which ends at 70.105 s. Margin is 0.895 s, not 1.095 s. Fix: use 5.647 in line 99.
- m3. Cast shots against the new M11 bubble ruling. Hook and office both use `t06_graham_step_away` with the bubble hidden and no bar in the crop (lines 156, 258), so they keep burned cues; five cues. The retake plan says "retaken with the game's subtitles on", which should now mean the bubble left visible. The script gives no bubble size; framing is output scale 2 for both (zoom 2 / 1.125 / 2), so 16 px bubble text prints at 32, but Graham's office line is 18 words over 7.9 s and may not show whole in a 540 px window. Fix: retake with the bubble on, log bubble box, text height and on-time per aspect; drop the burned cues only in aspects that pass.
- m4. M18 on the two panels that carry the point. The hidden line in `t01` and the assistant's reply print at 26 to 28 px (line 247), under the 32 px floor. The `topic`/`summary` take is new (`t02c`/`t02d`), so set the font to 16 px of source in its injected stylesheet like ca12 and ca20 do; `build` uses existing `t01`, so use an M15 scale-2 inset of the hidden-line text column instead.
- m5. Two fast takes accepted without the conditions recorded. v22 (3.07 w/s) and v26 (3.47 w/s) are accepted "as real takes", but the M3 conditions (transcript matches word for word; sounds unhurried) are not written down as checked, and v26 is 0.03 under the cap. Fix: listen to both; if v26 is hurried, swap in its reserve (6 words; fake_hidden has 2.549 s of tail to take it).

Open item: "ca13 topic change one beat off the music hit" confirmed (m1).

## ca15 r11 (ca15_trailer_script_r11.md)

- m1. v43 lead 0.1 s (confirms the known open item). M17 asks 0.2 s; at 0.2 s the tail would be 0.725 s, so it was cut at 0.1. Fix with no change to length: blue card 5 beats (b81 to b86, 3.158 s: 0.2 + 1.608 + 1.35 tail), inbox 7 beats (b86 to b93, 4.42 s: 0.2 + 2.88 + 1.34 tail). b93 and everything after are unchanged. Start frames for beats 11 and 12 do not move.
- m2. v44 starts 0.1 s before its words are on screen. v44 starts at 0.9 s into the close but `timing.tag` is 1.0 s (lines 148, 157, close table). M13 wants spoken text on screen when the voice starts. Fix: `tag` 0.9 (url and tag together), then re-still stage 1 in the three aspects; or lead 1.0 s and a CTA start of 4.4 s if a 14th beat were available (it is not).
- m3. Chips hold 3.0 s for about 14 words (role line, "Also inside:", three 17 to 21 character chips), about 4.7 words a second for a muted viewer, against 5.9 to 6.9 s in ca12, ca13 and ca20. Fix: if one beat can be freed, shortening the 10-beat consequence shot (v41 tail 2.38 s; 9 beats leave 1.76 s) would give the close a 14th beat and chips 3.6 s; otherwise accept and say so.
- m4. Nilesh (beat 12) and the 9:16 subtitle bar. Line 340: the bar is y 850 to 1080 and the 9:16 window (y 60 to 1020, 540 wide) "cuts it". The script defers to t09c. Under M11 that aspect keeps a burned caption until t09c shows the bar whole. Fix: have t09c log the bar's box and text width; if it does not fit 540 x 960, keep a burned two-cue caption in 9:16 (the line is 18 words, so four 28-character lines; split across two cues at the sentence break) and keep the subtitle only in 16:9 and 1:1.
- m5. Bubbles in `t19` and `t11b`. Lines 14, 34 and section 6 hide the world bubbles and say "retakes hide the speech bubble (M12)". The new M11 makes the bubble the subtitle when whole, held and about 32 px, so for Joanne's hook line (1.63 s of speech) and her 9b line (2.28 s) the takes should keep the bubble visible and log its size. Scale is 2 in every aspect (zoom 2 / 1.125 / 2), so 16 px bubble text passes if the line is whole. Fix: change the bubble-hide to "log, do not hide" for those two lines, keep the hide for beat 2's silent office so the fixed line stays uncluttered, and drop the burned captions in aspects that pass.

Open item: "ca15 v43 lead 0.1 s" confirmed (m1).

## ca07 r8 (ca07_trailer_script_r8.md at 6713967cf)

- m1. Leads. v1 and `cta` start at 0.1 s (line 76 and table); M17 asks 0.2 s and there is room: v1 tail would go 1.108 to 1.008 s, `cta` 1.066 to 0.966 s (ceiling 3.813 to 3.713 s, clip 3.048 s). Fix: set both leads to 0.2 s.
- m2. Hook and office treat Graham's speech bubble as the subtitle ("bubble left on", rows 1 and 10), but there is no per-aspect bubble size. The new M11 test is: whole line, up while the line plays, about 32 output px. Framing is output scale 2 for both (16:9 zoom 2, 9:16 1.125, 1:1 zoom 2), windows 540 wide in 9:16 and 1:1 (x 318 to 858, line 233). G1 is 2.2 s of speech, G2 is 6.1 s and 18 words; a bubble that long may exceed 540 px or time out before the shot ends. Fix: `t01r` logs bubble box, text height and on-time for G1 and G2; an aspect that fails keeps a burned caption (the burned text is already in the 28-character form in the earlier round). Add the figures to the Framing table.
- m3. Pick shot. The game subtitle bar's x extent and on-time are "unmeasured" (framing row `pick`). The 9:16 window is y 100 to 1060 and x 1060 to 1600; the bar reaches y 1080 and may extend left of x 1060. Fix: measure on the dry run; the 9:16 and 1:1 pick keep a burned caption for Graham's 10-word reply if the bar is cut.

## Retakes and measurements needed (take id, reason)

| Script | Take | Reason |
|---|---|---|
| ca20 | `t10_zainab_wifi` (new, not yet recorded) | 9:16 crop must hold the whole subtitle bar (cy 0.555556) and its text width; else 9:16 keeps a burned caption |
| ca12 | `t23_tailgate` (not yet recorded) | Record with Yusuf's bubble visible; log box, text height, on-time per aspect (M11 bubble test) |
| ca12 | `t14_lorna_noblame` (reuse), `t24_studio_door` | Dry-run frame check that the 9:16 crop holds the whole subtitle text; else move cy to 600 or keep burned caption |
| ca13 | `t06_graham_step_away` (hook and office, existing) | Retake with the bubble visible, not hidden; log bubble per aspect; five burned cues drop only in aspects that pass |
| ca15 | `t19_kettle_hook` (beat 1 only), `t11b_drop` (9b) | Keep Joanne's bubble visible, log size per aspect (M11); beat 2's office stays bubble-free |
| ca15 | `t09c_nilesh_tell_it` | Log subtitle bar box and text width; decide 9:16 (burned caption if it does not fit 540 x 960) |
| ca07 | `t01r_graham_call` (hook, office) | Log bubble box, text height and on-time for G1 and G2 per aspect; failing aspects keep burned caption |
| ca07 | `t06_graham_pick` / `t06b_graham_pick_narrow` | Measure the subtitle bar's extent and on-time in the 9:16 and 1:1 windows |

No take outside these needs a retake for the caption rules. ca20's hook subtitle, ca12's `lorna`/`door_reply`, ca13 and ca15 hook shots are the only cast shots with no game subtitle in frame today (ca12 `tailgate`, ca13 hook and office, ca15 beats 1 and 9b); all keep their burned captions until retaken, which is a minor under M12.
