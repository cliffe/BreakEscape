# ca20 trailer script r9, review R1 (timing and silent read)

Reviewed: `docs/video/scripts/ca20_trailer_script_r9.md`, 4 Dec 2026. Read-only; measured with ffprobe and checked against `docs/video/recipes/ca-trailer-rules.md` (M, W). Line refs are to the script file.

Verdict: one Blocker (the attacker shot cannot hold its three lines), three Majors, ten minors. Everything else passes (arithmetic, captions, scales, take points).

## What passes

- **Beat grid.** Shot starts re-add: 0, 6, 16, 22, 37, 48, 53, 65, 73, 82, 89 beats x 0.6549 give 0 / 3.929 / 10.478 / 14.408 / 24.231 / 31.435 / 34.710 / 42.569 / 47.808 / 53.702 / 58.286 s. Close 12.749 s, total 71.035 s, inside M10 (70 to 75). Split at beat 101 = 66.145 s, `stages.split` 7.859 s = 12 beats exactly.
- **Music.** `PeaceFolk/Gently Decaying Again.mp3` is 191.640 s. Window 35.541 to 106.576 s, well inside; fade-out 2.5 s as in the r1/r8 edits.
- **Measured clips match the script.** v1 (ca16) 5.112, v2 (ca13) 2.400, v26 4.008, v27 4.272, v28 2.976, only 4.752, only_b 4.896, cta 3.048, cta_c 2.880. The ca20 `v1.mp3` is 4.704 s (old wording), as the script says.
- **Measured voiced lines.** v1, v2, v26, v27, v28, only, cta each end at least 0.3 s before the next cut or cue (smallest tail: cta 0.887 s). No voiced line is cut mid-word. No narrator overlaps the hook cast line (v1 starts 4.129, hook ends 3.929).
- **Captions.** Every caption line recounted: all at most 28 (longest 27, v1 line 2). Chips and card lines at most 28 (`Working away from the office` is exactly 28). Counts in the script match.
- **Scales.** 16:9 and 1:1 use 1 or 2; 9:16 uses 1.125. Hook windows are inside 1920x1080: 9:16 x 1066..1606, y 76..1036; 1:1 x 766..1846. Centres land on whole source pixels (1336, 1306).
- **REUSE take.** `t10_zainab_wifi.trimmed.mkv` exists, 1920x1080, 31.436 s. The r8 hook in/out (26.233 to 29.766) is inside it; markers `window-in` 26.248, `hold_frame` 29.763, `centre-9x16` are present. t11 to t15 do not exist, as the script says.

## Findings

### B1. The attacker shot cannot hold its three cues (shot 4, lines 28, 52 to 54, 118 and 119)

Shot 4 `attack` is 9.823 s (14.408 to 24.231). Applying the script's own gate (0.2 s lead, rate read, 0.3 s air) gives 0.2 + 3.42 + 0.3 + 2.85 + 0.3 + 2.85 + 0.3 = 10.22 s. That is 0.4 s more than the shot.

- Chained at the script's estimates: va1 14.608 to 18.028, va2 18.328 to 21.178, va3 21.478 to 24.328. va3 ends 0.097 s after the cut, not 0.3 s before it.
- The VO table hides this: it prints va1 end "~17.5", va2 start "~18.0", va3 start "~20.9". va1 really ends at 18.028, so va2 at "~18.0" starts 0.03 s before va1 finishes. The "~0.5 s gaps" are not real.
- va1's own Max clip (3.07 s) is below its estimate (3.42 s). The row fails its own column.
- The reserves do not help: va1 reserve is still 6 words (3.42 s), va3 reserve 5 words (2.85 s). M4 needs a reserve that is shorter.

Real reads run faster than the estimate (v26 0.445 s/word, v27 0.427, v28 0.425, v2 0.48), so the voiced lines will probably fit. But the gate is the script's job, and a failing gate is a B under M3/M4.

Fix (pick one):
1. Give `attack` 16 beats (22 to 38, 14.408 to 24.886, 10.478 s). At estimates: va1 14.608 to 18.028, va2 18.328 to 21.178, va3 21.478 to 24.328, tail 0.558 s. Everything after shifts +0.655 s: caught 24.886, blue card 32.090, cafe_list 35.365, page_fake 43.224, page_real 48.463, lesson 54.357, close 58.941 (split beat 102 = 66.800 s, `only` 60.141, `cta` 67.100 unchanged), total 71.690 s. Inside M10; the "under the 72 s target" line stays true. Update the beat table, the VO table and the Notes for the edit. `stages.split` stays 7.859 s from the close start, so stage 1 keeps its 5.86 s.
2. Or shorten the lines: va1 "Plant a box." (3 words, 1.71 s), caption "Plant a box." Then 0.2 + 1.71 + 0.3 + 2.85 + 0.3 + 2.85 + 0.3 = 8.51 s, fits 9.823 s. Keep "Hide a box in the plant." as the long form only if option 1 is taken.
3. Whichever you take, rewrite the va rows with chained starts (previous end + 0.3 s) and give each reserve a lower word count than the primary (a reserve for va1 and va3 of at most 4 words).

### M1. vc fails the rate gate (shot 5, line 55)

Shot 5 is 7.204 s; vc starts 24.431, 12 words, rate read 6.84 s, so it ends 31.271 and the cut is 31.435, a tail of 0.164 s (gate: 0.3 s). The row's Max clip is 6.70 s, below its own estimate 6.84 s. The table shows End "~30.0", tail "~1.4", which neither read produces. The stops read (6.54 s) passes, but M3 says the longer read governs.

Fix: use the reserve (10 words, 6.00 s, tail 0.80 s), or give `caught` one more beat (8 beats, 7.859 s: tail 0.82 s at 6.84 s; total becomes 71.690 s alone, or 72.345 s with B1 option 1, still inside M10 but over the script's own "72 s target" line, so reword that line). Correct the End and tail cells either way.

### M2. "Stepping to zoom 2" inside one gameplay shot (framing row `attack`, line 169)

The 16:9 attack entry says "zoom 1 (room) stepping to zoom 2 for the console panel". M1 allows no push-ins and no animated scale on a gameplay shot. A hard step mid-shot is a jump, not a cut on the grid, and it lands mid-cue (the console opens around va2).

Fix: say which it is. Either keep one fixed scale for the whole shot (zoom 1 room, and rely on an M15 inset for the console, integer scale, labelled by the chip), or split `attack` into two shots on beats (for example 22 to 29 room, 29 to 38 console) and re-time the cues across them. State the choice so the edit list has no `zoomTo`.

### M3. 9:16 and 1:1 source windows are not stated (framing table, lines 168 to 173; M14)

M14 requires each 9:16 window to state its source rectangle. The attack, caught, cafe_list, page_fake and page_real rows say "narrow", "as 16:9" or "from the marks" and give no numbers. Two hazards follow from the geometry:

- 9:16 at 1.125 shows 540 x 960 of source, so the window can only move vertically between cy 0.4444 and 0.5556 (y 480 either side of centre). Any panel sitting higher or lower than that cannot be centred.
- 1:1 and 16:9 at zoom 2 show 540 x 540 and 960 x 540. Clamp: cx in [0.25, 0.75] and cy in [0.25, 0.75] for 16:9; cx in [0.1406, 0.8594] and cy in [0.25, 0.75] for 1:1. A centre taken straight from `log-box` or `list-box` near an edge leaves the source.
- The 9:16 attack entry ("narrow/1.125") is a world view of the café; a 540 px wide window may drop the plant or the box. Use 0.5625 (1080 px wide) for the room frame, 1.125 only for the console inset.

Fix: add a column or line per shot stating the source rectangle in all three aspects, and a "clamp to source" note for every centre taken from a mark.

### m1. VO table end and gap cells are wrong for four lines (lines 52 to 58)

Using the script's own rate read: va1 ends 18.028 (table ~17.5), va2 ends 21.178 from a chained start (table ~20.4), va3 ends 24.328 (~23.3), vc ends 31.271 (~30.0), vl ends 41.750 (table ~40.6, tail 0.82 s not ~1.9 s). vl still passes (tail 0.82 s, Max clip 7.36 s against 6.84 s), but the cell is wrong, and 0.82 s is only just above the M17 0.8 s tail. Recompute the End, Cut/next and Tail cells from the estimates.

### m2. Half durations are wrong (line 69)

"First half (red card to caught) 20.3 s": 3.929 + 9.823 + 7.204 = 20.956 s. "Second half (blue card to lesson) 23.6 s": 3.275 + 7.859 + 5.239 + 5.894 + 4.584 = 26.851 s. Fix both numbers (they move again if B1 or M1 is taken).

### m3. `cta` ceiling wording does not match its number (line 65)

"`cta` 3.64 s (67.100 to 1.0 s before the 71.035 s end)": 1.0 s before the end gives 2.935 s, below the measured 3.048 s clip. 3.64 s is the ceiling for 0.3 s air (3.935 - 0.3). Say "0.3 s before the end"; the measured clip leaves 0.887 s, which meets M17.

### m4. The hook's in, out and hold are not stated (shot 1, line 42; Takes table)

The script says "the last clause of her third line" but gives no in or out. From the r8 edit and the take's markers: in 26.233, out 29.766 (3.533 s), then a freeze to 30.162 s (0.396 s) with the take audio faded by 29.84 s, so line 4 ("I'll walk you through...", voice from 29.83 to 29.94 s) is never heard or seen. Without the hold the 3.929 s window runs 0.1 s past the `frame:window-out` swap (30.078 s) onto line 4's subtitle. Put in, out and hold in the Takes table, with the frame-check note.

### m5. The hook's game subtitle may show the whole third line (line 42, 63; M11)

The take's line 3 is "A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page." The `.srt` carries only the last clause. A muted 16:9 viewer, with the mask dropped, reads whatever the game's bar shows at 26.2 s. If it shows the full sentence, the first thing read is four topics, and the thread (Wi-Fi) arrives last. Check the `frame:window-in` still; if the bar shows the full line, keep the mask and burned caption in 16:9 too, or accept it and say so.

### m6. v2 and vb repeat the card on screen (lines 40, 43, 111)

The blue card title is "Now you're the customer" and the vb caption is "Now you're the customer." at the same moment, 3.275 s. The red card says "You play the attacker" under the caption "First, you play the attacker." A muted viewer reads the same sentence twice. v28 already uses `onCard: "hide"` for this. Set `onCard: "hide"` on vb; for v2 keep the caption (it adds "First,") but drop the card title or the caption's duplicate wording.

### m7. Three-line captions (v1 and only; lines 111, 119)

v1 is a three-line caption (23, 27, 13). It cannot be two lines at 28 characters ("Hacktivity Cyber Aware: Security awareness training you can play." is 66), and W4 fixes the wording, so this is an accepted exception shared by every episode; note it. The `only` `.srt` cue is also three lines but the card carries it on screen (`onCard: "hide"`), so it is fine.

### m8. Take count mismatch (Takes section)

"Five to seven recordings" but the list names t11, t12, t13, t14, t15 plus narrow t13n, t14n, t15n: five wide and three narrow, eight files. Say "five wide plus three narrow".

### m9. Silent read: the box has no stated purpose until va2 (shots 4 and 5)

A muted viewer meets "Hide a box in the plant." before they know what the box does. The chip `THE ROGUE BOX` says rogue, not Wi-Fi. By "Copy the café's Wi-Fi name." it lands, but the first caption sits 3 to 4 s on a box nobody has explained. Fix: chip `THE ROGUE WI-FI BOX` (19) or `THE FAKE WI-FI BOX` (18).

### m10. Silent read: "your box" versus "yours" (shots 5 and 7)

Shot 5 says "yours" (the box you planted). Shot 7 says "The stronger one is your box" while the narration has just turned the viewer into the customer. A muted viewer may read it as "you will be caught by your own box", which is the intended jolt, but nothing on screen says the box was left from the first half. Fix: the page-fake caption or the cafe_list chip could carry it, for example chip `THE BOX YOU PLANTED` (19) on one row. Optional; the story reads without it.

## Silent read

Reading only captions, cards, chips and tabs, in order:

1. Hook: Zainab's subtitle about a password in the wrong Wi-Fi page (see m5 for what the bar shows).
2. Card: "Working away from the office / Tarrowby Logistics" with the course line. Clear.
3. Red card "You play the attacker", caption "First, you play the attacker." Clear (duplicate text, m6).
4. "Hide a box in the plant." / "Copy the café's Wi-Fi name." / "Make yours the stronger signal." Makes sense as a trap being built, once the Wi-Fi word arrives (m9). "Stronger signal" reads as a lure, which is the intended note.
5. "A regular joins yours and signs in." / "His work password is yours." Clear; the Log row ("Jun's laptop") backs it.
6. Blue card "Now you're the customer", tab `SPOT THE FAKE`. The pivot works. The tab introduces "fake" before the viewer has seen a fake page; fine, the next shots deliver it.
7. "Two networks carry the café's name. The stronger one is your box." Makes sense, see m10.
8. "This page wants your work password. It's a fake." The fields "Work email" and "Work password" on screen carry it.
9. "The café's real page asks for a tick. Nothing else." Clear against shot 8.
10. Card "No Wi-Fi page needs / your work password". The rule lands.
11. Close: the fixed "The only..." line, name, three "Also inside" chips, then the plate. Clear.

The story survives mute. The only places it wobbles are the three above (m5, m9, m10); none breaks it.
