# ca19 trailer script r2: review R2 (silent viewing and timing)

Reviewed 29 Nov 2026: `docs/video/scripts/ca19_trailer_script_r2.md` (71.32 s), against `docs/video/recipes/ca-trailer-rules.md`. Review only; the script is not edited. Finding labels are R2-B, R2-M, R2-m and R2-n, so they do not clash with the rule numbers (M1 to M18, S, T) cited in brackets.

Rulings assumed applied: Niamh stays with a burned caption; a narrow t03c re-take is allowed; card 2 is patched in 9:16; v19 becomes "Two update emails arrive."

Method: `ffprobe` on the VO clips; full-size stills from `~/video-takes-local/ca19/takes/*.trimmed.mkv` (t03 at 4.90, 5.60, 6.40, 7.0, 9.30, 10.0, 11.4, 12.8, 14.2, 15.0, 15.8, 19.4, 20.9, 25.4, 26.0, 30.2; t03b at 5.6, 6.12, 13.4, 21.9, 27.0; t05 at 6.45, 8.5, 9.7, 10.0, 10.3, 10.5; t05b at 6.65, 10.7; t07 at 5.06, 11.28), pixel-row measurements on the t03 montage frame, `silencedetect` on t07. Stills are in the session scratchpad only. No takes, renders or TTS were run.

## Summary

No blockers. The arithmetic and the 0.30 s gates hold. The problems are framing and caption collisions that a muted viewer would hit, plus two clip or cut-point errors that are cheap to fix now: ca19's own v1 reads different words from the script, and Niamh's cut lands 0.035 s after her last syllable.

## VO clips (measured with ffprobe)

| Clip | Folder | s |
|---|---|---|
| v3, v5b, v12 | `ca19/vo/Sulafat_v2/trim/` | 2.616, 3.480, 3.168 |
| v1, ca19 own | `ca19/vo/Sulafat_v2/trim/v1.mp3` | 4.704 |
| v1, shared | `ca16/vo/Sulafat_v2/trim/v1.mp3` | 5.112 |
| only, cta | `ca_batch/vo/Sulafat_v2/trim/` | 4.752, 3.048 |

All match the script's table. Ceilings hold: `only` 4.752 against 5.10, `cta` 3.048 against 3.55.

## Findings

### Major

**R2-M1. Use the shared v1 (5.112 s). ca19's own 4.704 s clip says different words.** `ca19/vo/Sulafat_v2/trim/v1.mp3` is byte-identical (md5 `fb806246...`) to `ca16/vo/Sulafat_v2/trim/v1_old.mp3`. Its sidecar `ca19/vo/Sulafat/v1.json` gives the text "Hacktivity Cyber Aware: Cyber Security training you play." (generated 22 Nov, `reused_from: ca05/v1`), and `ca19/vo/Sulafat/LINES.md` row v1 agrees. The shared clip's sidecar `ca16/vo/Sulafat/v1.json` gives "Hacktivity Cyber Aware: Security awareness training you can play." (generated 24 Nov), which is the script's text and caption. I could not transcribe (no Whisper or Vosk on this machine); the provenance evidence is direct and sufficient. Fit: 3.90 + 5.112 = 9.012, tail 0.388 to the 9.40 cut, which clears the 0.30 gate. Fix: close owner question 5 as "shared 5.112 s", drop "ca19's own 4.704 s read of the same words" (they are not the same words), and keep the 0.39 s accepted tail. The 4.704 s clip would give a 0.80 s tail but would say "Cyber Security training you play" under a caption saying otherwise.

**R2-M2. The 6.2 s topic freeze: window leaks the first option box, and the caption lands on the one line that carries the topic.** Frame t03 12.80 shows "Choice 3 of 4", unpicked, no highlight, so the frame is confirmed (t03b 13.4 is also Choice 3 unpicked). Measured layout in source px: "Choice 3 of 4" y 416, situation text y 445 to 485, "What do you do?" y 512, option 1 box top at y 531. The script's window y 180 to 540 includes about 9 px of option 1, so "options out of frame" is false by a hair. Fix: window y 165 to 525 (cy 0.319, whole source pixels), which keeps "What do you do?" and ends 6 px above the box. Second problem: at 3x the situation text sits at output y 825 to 975, inside the lowest 26% where a two-line v14 caption goes (rule M18). Set `voPos: "top"` for this shot; the top 560 px of output is dark panel frame and room, so nothing is covered. Check the 9:16 and 1:1 stills the same way once t03c exists (R2-M7).

**R2-M3. led_restart in 16:9: window leaks card 2 and the caption covers card 1's consequence text.** On the montage frame (t03 25.4) the panel spans y 218 to 862 and x 582 to 1338; card 1 is y 430 to 578, card 2 starts y 592, "Continue" is y 768 to 812. The script says card 2 starts at y 602 and uses window y 58 to 598, so the top 6 px of card 2 show (592 to 598). Second, at 2x the card 1 text (source y about 470 to 570) lands at output y 824 to 1024, inside the caption footprint, so the script's "card text in the upper two-thirds" claim is wrong for this shot. Fix: window y 40 to 580 (cy 0.287), and `voPos: "top"` (the top 336 output px above the panel are empty dark room). For led_save 16:9 (window y 540 to 1080) card 2 text is at output y 200 to 400 and "Continue" at 456 to 544, so the bottom caption is clear; no change. In 9:16 (1.125 on t03b, 540 x 960 window) the montage panel is about 516 px wide and fits, but the lowest 26% of the window covers card 2 text on led_save and the foot of card 1 on led_restart: set `voPos: "top"` on both and check one still each.

**R2-M4. pick_restart shows "not scored ... the debrief comes back to any worth a second look".** The hook window deliberately excludes this intro paragraph, but pick_restart at 2x, cy 0.5 (y 270 to 810) includes it (it sits at y 340 to 430 on the Choice 1 frame); in 9:16 at 0.5625 and 1:1 at 1 the whole panel, intro included, is in frame. Rule S7 keeps scores and debrief off screen; the script's own Notes list "any score" and "the debrief" as never on screen. Fix in two parts. 16:9: window y 440 to 980 (cy 0.657), which starts below the intro (ends about y 430), keeps "Choice 1 of 4" (about y 462), both options and "Next choice" (about y 735). Narrow aspects: have t03c hide the intro paragraph on beat 1 (CSS, `visibility: hidden`, with a text proof mark as t05 does for the body).

**R2-M5. Niamh's cut lands 0.035 s after her last word.** `silencedetect` on t07 gives speech 6.54 to 8.875 and 8.976 to 11.245; the script's out is 11.28. Her last syllable ("afternoon") is clipped by the cut, and v18 only starts at 43.52. Lead-in to first word is 1.48 s, longer than needed. Fix: in 5.26, out 11.48 (same 6.22 s). Lead 1.28 s, tail 0.235 s, the gap to v18's cue becomes 0.435 s. Gap v12 end (36.27) to Niamh's first word (37.10 + 1.28 = 38.38) is 2.1 s, still clear. In 9:16 and 1:1 the same in and out apply (same take).

**R2-M6. List shot (t05): the pointer travels over the rows before the out point; 16:9 truncates both named subjects; 9:16 and 1:1 framings are wrong.**
- Hover: t05 at 10.0 highlights Fernside, at 10.3 and 10.5 highlights the 13:24 Quayholt Apps row. The pointer starts moving at `list-held` 9.799. The script's out of 10.50 (t05b 10.70) therefore ends on a hovered wrong row. Fix: record the list inside t08 (R2-M8) with the pointer parked off the list for 4.5 s and cut the list from there, or end t05 at 9.75 (3.30 s) and give 0.75 s to the card shot.
- 16:9 truncation: in t05 the list reads "Action needed: allow the requir..." and "Updates installed: restart withi..." and "Quayholt device manage...". The narrow take shows them in full. 16:9 can use t05b at 2x, cx 0.5: the panel is 516 px wide (x 702 to 1218), inside a 960 px window (x 480 to 1440).
- 9:16: the script rules "0.5625 with bars" because "1.125 cuts the time column". 0.5625 zoom is 1x output (s = 1.778 x 0.5625), so the 516 px panel sits in 1080 with bars and the 16 px text stays 16 px. 1.125 is 2x and shows 540 source px: window x 690 to 1230 holds the whole panel (702 to 1218) with 12 px each side, time column included. The cut came from cx 0.453, which is the 1:1 value.
- 1:1: "2 on t05b, cx 0.453" gives window x 600 to 1140, cutting the right 78 px (the time column and the right edge of the subjects). Use cx 0.5.
- Fix: 9:16 1.125, cx 0.5; 1:1 2x, cx 0.5; 16:9 as above. Where the 540 height starts: use y 142 to 682 (rows y 150 to 470 on t05b). That also excludes the "The desk inbox" heading, the "3 Review 4 Result" tabs and "0 of 6 sorted" (t05b at y about 118 to 132), so no mask is needed. On t05 (y 125 to 665, cy 0.366) the count (y 105 to 121) and tabs are also excluded.

**R2-M7. Choices panels at 16 px output in 9:16 and 1:1, now fixable with t03c. Specify the re-take.** Confirmed on t03b stills: the Choices modal is 714 px wide (x 603 to 1317) in both takes, while the montage page in t03b is narrow (about 516 px), so the narrow CSS applied to the montage but not to the Choices modal. At 9:16 0.5625 (1x) and 1:1 zoom 1 the panel text is 16 px, against rule M18's 32. Fix: t03c, same flow as t03b, with the Choices modal narrowed to 520 px (as `BE_NARROW_PX` does for the mail client), the beat 1 intro paragraph hidden (R2-M4), beats 1, 3 and 4 as t03b with the same marks. Then hook, topic and picks go to 9:16 1.125 (2x, 32 px text) and 1:1 zoom 2 (32 px). Re-measure all window rectangles from t03c marks. The montage cuts can stay on t03b (already narrow). Keep t03b as the fallback.

**R2-M8. t08: entry state is complete, actions and hides are not scriptable yet.** Complete: seed, `BE_SPRITE`, `run-take.sh` call, the hold of at least 11.5 s, marks. Missing or wrong, from `tools/video/takes/ca19/t05_inbox_list.mjs` (the base to copy):
1. t05's `CARD_HIDE` sets `.mail-body` to `visibility:hidden`. t08 must not; hide only `.tri-actions` and `.tri-hidden-btn`, and keep `INBOX_HIDE` (verdict hint, red-flag blocks, the "clean" advisory).
2. Click target: `mouseClick(page, '.mail-row', /Updates installed: restart within a day/i, ...)`; the row_open check must assert subject, time 15:30 and the From name "Quayholt device management", as t05 does for 13:24.
3. The proof mark must invert: `bodyTextVisible` true for "Updates have been installed" and false for the verdict buttons.
4. "0 of 6 sorted" (`.tri-progress`) cannot show at the 3x lesson window or the 2x card window unless hidden. Hide it in the take (`visibility:hidden`) and mark a proof, rather than masking in the edit. Also check for the SPF, DKIM and DMARC lines on the card (the item has an `auth` block) and say whether they show; if they do, decide whether they are in frame.
5. Hold the list for 4.5 s with the cursor parked outside the list before the click (R2-M6); the script's "1.5 s" is too short to cut a list shot from t08.
6. Pointer must not rest over the body; park it at the right margin after the click.
7. t08b: use `BE_NARROW_PX=520` as t05b does. The script says "the t05b narrow CSS did not apply"; it did apply to t05b (the panel is 516 px). Only the t03b Choices modal missed it. Wide pane is about 580 px, wider than the 1:1 2x window (540), so t08b is required for 1:1, not optional.
8. The card framing rows give no cx or cy; they cannot be finalised before the take. Mark them "measure after t08" explicitly.

### Minor

**R2-m1. Hook, picks: static time.** Hook is a 3.7 s freeze; the picks land at 1.49 s and 1.43 s into 4.4 s shots, so the highlight is held static for about 2.9 s while the narrator finishes at about 2.7 s. Not a drag on its own, and the cuts are already on the M17 plan; do not lengthen. Hook window verified: y 430 to 790 at 3x shows "Choice 1 of 4" (y 445) to the foot of the panel (y 790), the intro is above it, option 2 is intact.

**R2-m2. Topic freeze and the card plus lesson hold are the two long stills.** The topic is 6.2 s on one frame (VO estimated to end at about 13.6, so about 2 s of still after the line) and card plus lesson is 10.7 s on one email (two crops, 2x then 3x). Does it drag? The topic does a little; the card does not, because the lesson line changes what the viewer reads. Do not shorten the topic before voicing: shortening to 5.0 s would break the gate on the estimate (9.60 + 5.70 = 15.30 against a 14.60 cut). Keep the M17 plan (topic to 5.0 after v14 is measured). Leave the card and lesson unchanged.

**R2-m3. Topic footage is the "Security alerts you allow" beat.** Beat 3 is also the source of the first "Also inside" chip. The two uses overlap (T3). Beats 1 and 2 are taken (hook, macro chip). Accept, but say in the script that the chip's wording stays "Security alerts you allow", not "Threat alerts", to keep the repeat reading as a second angle on the same idea.

**R2-m4. v19 as ruled, "Two update emails arrive."** 4 words: rate read 2.28 s, stops read 1.98 s, so 46.32 + 2.28 = 48.60 and the tail is 1.57 s. Caption fits one line at 25 characters. Drop v19r from the reserves (none was written; the note about 5 words is moot). Owner question 6 is closed. Silent effect: the list shot no longer tells a muted viewer one is fake; v20's "It's real" and the card carry the point. Add "arrive" to the voice list in place of "One is fake" and re-check the truth line (two update-themed emails, 15:10 and 15:30: true).

**R2-m5. Card 2 patch in 9:16 leaves "Continue" showing.** On t03b the montage's "Continue" sits at y about 850 to 895 (display), below card 2 (y about 625 to 823). A page-colour patch over card 2 alone leaves an orphan button under a blank block. Patch from card 2's top down to the panel's inner foot (y about 625 to 920), so card 2 and "Continue" both go. Check the patch edge against the panel border in a still.

**R2-m6. Niamh: the muted viewer cannot tell who is speaking.** Bubbles are hidden and Darren is muted, four sprites are in frame plus the yellow-jacketed colleague. The burned caption has no speaker (rule M6, no prefix). The chip says OFFICE. Fix: chip "NIAMH'S DESK" or "NIAMH, OFFICE" (13 characters, within M15's 20), for the 6.22 s. The seated red-haired sprite at the red-X PC is Niamh until 10.8 s, then she turns away; the red-X PC reads clearly at 2x (about 30 px).

**R2-m7. Arithmetic in the script.** "The restart thread (hook, pick_restart, led_restart, list, card, lesson) 29.35 s" should be 3.70 + 4.40 + 4.50 + 4.05 + 4.50 + 6.20 = 27.35 s. Everything else adds: the shot total is 71.32 s, 3.68 s under 75, picks and consequences 17.50 s.

**R2-m8. On-screen game furniture in the list shots.** The "The desk inbox" heading and the "1 Brief / 2 Sort / 3 Review / 4 Result" tabs show in the t05 window as scripted (T8 lists "the desk inbox" and panel names). The crops in R2-M6 remove them.

### Notes

**R2-n1. Gates re-checked.** v14 9.60 + 5.70 = 15.30, tail 0.30. v15 15.80 + 3.42 = 19.22, tail 0.38. v16 19.80 + 3.42 = 23.22, tail 0.78. v17 28.70 + 3.42 = 32.12, tail 0.78. v18 43.52 + 2.28 = 45.80, tail 0.32. v19 (script text) 46.32 + 3.42 = 49.74, tail 0.43. v20 50.37 + 3.99 = 54.36, tail 0.31. v21 54.87 + 5.70 = 60.57, tail 0.30. Measured lines: v3 ends 2.82 (tail 0.88), v5b 27.68 (0.82), v12 36.27 (0.83), `only` 66.62 (0.65), `cta` 70.52 (0.80). All at or above 0.30. Words per second under 3.0 on every new line.

**R2-n2. Scales.** Every 16:9 and 1:1 value is 1, 2 or 3 and every 9:16 value is 0.5625 or 1.125; no `zoomTo`. The three 9:16 and 1:1 rows in R2-M6 and R2-M7 change to 1.125 and 2, still whole numbers. The t08 9:16 line "1.125 if it records at 540 px or narrower, otherwise 0.5625 with bars and a 2x M15 inset" is consistent with rule M15.

**R2-n3. Cut points checked on the stills.** pick_restart in 4.90 (panel opened at 4.882) to 9.30: "Next choice" lit, not pressed. pick_save out 19.40: "See where they led" lit, not pressed. The montage is static across 20.9 to 30.2 (no scroll, no entry animation), so the two cuts of one page work. t05 and t05b out points sit before `row_open` (10.560, 10.795) but see R2-M6. Hook at 5.60 is an unpicked frame.

**R2-n4. No beat table in the script.** Rule M10 asks for cuts on the track's beat grid; the script gives times but no beat numbers. The edit stage will need them; not checkable here.

**R2-n5. The list's yellow focus ring is on Piledocs (row 1), not the two update rows.** Visible in all list stills; harmless, mention only so it is not read as a pointer to the wrong row. A parked-pointer t08 list with the same ring is fine.

## Silent viewing, shot by shot

| Shot | Reads with no sound? |
|---|---|
| hook | Yes: the panel says "Updates are ready. Restart ... Postponed 3 times." and the caption repeats it. Static for 3.7 s. |
| open, red_card, blue_card | Yes, cards. |
| topic | Mostly: caption states the idea, the footage is an alert prompt with a long hold (R2-m2, R2-m3). |
| pick_restart, pick_save | Yes, the highlight is clear; static after the pick. |
| led_restart, led_save | Yes, if the caption stays off the card text (R2-M3). |
| niamh | The words yes, the speaker no (R2-m6). |
| list | The two emails read in the narrow framing only (R2-M6). |
| card, lesson | Yes, body text is on screen; depends on t08. |
| also, close | Yes. |

## Counts

B 0, M 8, m 8, n 5.
