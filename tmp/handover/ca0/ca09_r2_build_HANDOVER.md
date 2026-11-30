# ca09 r2 build, handover 1 (29 Nov, stopped at the context guard)

## Done
1. **TTS** (Sulafat, gemini-3.8-flash-tts, en-GB, ca16 style; narrate.rb then trim_vo.py, no preroll). Clips in `~/video-takes-local/ca09/vo/Sulafat_v2/trim/`: t1 3.480 s (gate 5.13, pass), t2 2.088 (2.85, pass), n5 4.056 (5.70, pass), f1 3.096 (gate 2.85, FAIL, tail would be 0.10 s). **Use f1r "Now it's yours." 1.248 s** (pass; caption "Now it's yours."). Manifest section "ca09 r2" in `docs/video/ca_final5_vo_manifest.md` (commit 9f85922e2 + dedupe). t1r/t2r/n5r not needed. Raw clips in `.../vo/Sulafat/`. Helper JSONs in SCR/ca09/ (vo_new.json, vo_r.json).
2. **Takes recorded and checked** (take scripts committed 74af9a78c; recorded to `~/video-takes-local/_v3stage/ca09/takes/`, copied to `~/video-takes-local/ca09/takes/`; no same-name old files existed): `t06_push_unstarted` (trimmed 25.47 s), `t06b_push_unstarted_narrow` (trimmed ~26.27 s). Both: check pass, drop 0.12%, all asserts passed, `player-sprite` marker = female_office_worker_v2. (Not yet viewed for owner-sprite beyond the marker; frames show the panel only, no player.)
3. **Pins on real frames** (decoded at 10 fps, viewed):
   - t06 (wide): ring moves to 02:40 at 10.9, pointer on it by ~11.4. **list in 11.50, out 14.80** (3.30). Click about 15.5. Card first shows at 15.6, drawn by 15.9. **card in 16.00, out 22.59** (6.59; take runs to 25.47).
   - t06b: marks run about 0.7 s later than t06 (focus 11.44, hover 12.11, click 16.38, card-open 16.94, hold-end 25.47 on the take's clock): PIN list/card on frames of t06b (not done; 9:16 list uses t06 wide, so only the card needs t06b: card shows from about 16.6, check, in = shown + 0.3, out = in + 6.59; take ends 26.27).
   - t02b = t02 + 0.3 s: guess list up 30.2 (t02 29.9), first "did not work" 36.3 (t02 36.1), red row 43.8 (t02 43.5), flip panel 49.9 (t02 49.6). Research (t02b about +0.3 too, not pinned).
   - t01 hook: bar background sample #191a1d (mask x 0, y 892, w 1920, h 168, `color #191a1d`; the letterbox below y 1060 is black). Close X at x 1876-1902, y 18-42 stays (accepted).
   - Card windows on real t06b still (frame at 20 s): panel x 683-1237, y 22-918; card x 952-1196, y 165-450; Time/Location rows about 26 px source pitch, text about 14 px, so 28 px at 2x (>= 24): **no "02:40 SIGN-IN" inset needed**. 9:16 window x 700-1240, y 22-982 and 1:1 x 700-1240, y 150-690 both contain the card (panel left edge 683 is 17 px outside the window: accepted in the script).
4. Framing arithmetic: cx = window centre x / 1920, cy = window centre y / 1080; zoom 2 on 16:9, 1.125 (2x) / 1.6875 (3x) on 9:16, 2 on 1:1 (zoom 1 = 1080 px window). See `tools/video/edits/gen/ca08_r2_gen.py` for the generator pattern (masks, insets with `at`, lines/caption, dlg audio, vo list, music block, close card JSON). ca09_trailer_r1.json has `beat` {offset must become 0.3856}, `duck`.

## Not done
- Generator `tools/video/edits/gen/ca09_r2_gen.py` (script table has every shot, in/out, cue, caption, inset, scale; use f1r in place of f1; hook audio needs `"post": 0.3`; music start 1.088, length 74.875, fade_out 2.5, gain -5; beat offset 0.3856; Chidi two burned cues; "REUSED PASSWORD" inset; close layout C JSON in the script).
- Lint (both lists, 0 errors), commit, three renders (wide edit 16:9; narrow edit 9:16 and 1:1), checks (duration, loudness -14 LUFS 13.9-14.1 / TP < -1, contact sheet, frames, no owner sprite, no banned phrases), review copies under 14 MB at SCR/review/ca09_r2_*_review.mp4.
- Mixed-take note: the narrow edit uses t06 (wide) for `list` at 9:16 (zoom 1.6875, window x 480-840, y 130-770) and 1:1 (zoom 2, x 505-1045, y 130-670), t06b only for `card`; `rows` uses t04 wide in all aspects.

## Gotchas
- A parallel agent's commit swept my first manifest append into its own commit (ca00); I removed the duplicate section. Check `git diff --cached --stat` every time.
- Display 147, port 3456, lock SCR/ca0_browser.lock; recording script was SCR/ca09/rec.sh (not needed again).
- Frames and strips from the pins: SCR/ca09/f/.

# Handover 2 (30 Nov, stopped at the context guard)
## Done
- `tools/video/edits/gen/ca09_r2_gen.py` written; makes `ca09_trailer_r2.json` and `ca09_trailer_r2_narrow.json` (74.875 s, music start 1.088, beat offset 0.3856). Lint `--final --takes-dir ~/video-takes-local/ca09/takes`: 0 errors both, 3 warnings (red_card heading over 28 chars: one text[] entry with a "\n", lint demands exactly one entry; 1:1 close layout C shrinks to 24 px; v9 3.2 words/s, 1.56 s clip).
- Pins taken on frames this round: t02b = t02 + 0.3 (research page identical, confirmed by pixel diff; red row jump t02 43.533, t02b 43.833); t06b card first drawn 16.433, so card in 16.733 (out +6.592); t06 card drawn 15.6-15.7, in 16.00. Inset rects: t02 x668 y689 w584 h97 (3x); t02b red row x716 y652 w474 h127 (2x). Inset starts at shot 1.60.
- Framing choices in the gen (check on render frames): t02b 9:16 centre (960,540) zoom 1.125, 1:1 (960,509) zoom 2; research 9:16/1:1 centre x 726 (window x 456-996 clips the ends of the long post lines, because the Friendface browser is wide in t02b too: accepted, captions carry it); flip 16:9 (960,430), 9:16 (870,540), 1:1 (870,440); Chidi 16:9 (580,540) z2, 9:16 (610,600) z1.125, 1:1 (610,670) z2; hook 9:16 cx 1320 z1.125, 1:1 cx 1320 z1; list/rows 9:16 window x480-840 y130-770 z1.6875; card narrow 9:16 (970,502) z1.125, 1:1 (970,420) z2.
## Not done
- Commit (explicit paths: gen script, the two edit JSONs), renders (wide 16:9; narrow 9:16 and 1:1) with the flock command, checks, review copies. Check on frames: hook 9:16 caption vs masked band, research 9:16 clipping, t04 layout equals t06 for `rows` windows, REUSED PASSWORD insets, close stills.
