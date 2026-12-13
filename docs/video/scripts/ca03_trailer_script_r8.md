# ca03 trailer script, round 8 (Help desk resets): delta on r7

Status: script r8, 13 Dec 2026, for review before any voicing or render. Edit files `tools/video/edits/ca03_trailer_r6.json` and `_narrow.json` (from r5, the Anjali re-cut). Everything not listed here is as in `ca03_trailer_script_r7.md`. Length unchanged, 74.98 s (shot sum 74.97 as in r5).

## Change 1: v16a names the thing (owner verdict, 13 Dec; R1 delta review M1 applied)

Old v16a "One is. Anyone could find these online." left the viewer asking what. The lesson shot shows four rows: Name Gordon McLeish, Team Claims, Manager Ngozi Okonkwo, Staff reference QH-20719, all findable on the company's own pages (scenario: "name, team, manager and staff reference ... all findable online"). The first r8 draft named three rows and skipped the largest one on screen, so the review (M1) moved to the line that names the category.

- **v16a (voiced):** "One is. Staff details are all public." 7 words, 1 stop. Covers all four rows without a list or colon, and carries no finding verb ("public", not "online" or "look up").
- **Voice:** Sulafat, same style string as the other ca03 cues, raw `~/video-takes-local/ca03/vo/Sulafat_r6/v16a.mp3`, trimmed at -15 LUFS to `Sulafat_r6_v2/trim/v16a.mp3` (-15.5 LUFS, as the others).
- **Measured length:** 3.288 s (plain-line estimate was 2.98 s). Gate 4.012 s, so 0.72 s margin. Reserves not needed.
- **Cue and end:** cue 53.37, end 56.658. v16b follows 0.25 s later, 56.908 to 58.276 (1.368 s). **Tail before the cut at 59.30: 1.02 s.**
- **Rate read:** 7 words in 3.288 s is 2.1 words/s, under the 3.0 limit. ASR transcript: "One is, staff details are all public," (Southern British, no garbling).
- **Caption split:** "One is. Staff details" [21] / "are all public." [15]. v16b unchanged.
- **Reserves, in the review's order (voice only if over 4.012 s; never trimmed or sped up):**
  1. "One is. Name, team and manager are public." (8 words, about 3.4 to 3.6 s). Caption "One is. Name, team," [19] / "and manager are public." [24].
  2. "One is. All of these details are public." (8 words, about 3.4 s). Caption "One is. All of these" [20] / "details are public." [19].
  3. "One is. Every detail on this card is public." (9 words, about 3.8 s, tail about 0.5 s; last of the three).
  4. v16r (last resort, measured 4.200 s).
- **Defence framing:** the line tells the viewer why what a caller recites proves nothing, which is why the next line says to ring the number on file.

## Change 2: the 0:59 office shot (player walked into Anjali)

Frames of `t06_anjali_endline` show the player's sprite overlapping Anjali from take 2.43 s to the chat (the walk targets the tile below her and passes through her). The only clean stretch is 0.8 to 2.37 s (1.53 s; the camera lift lands at 0.47), 0.33 s short of the 1.87 s of world view the shot needs and with no walk in it. No clean cut, so **retaken as `t06b_anjali_endline`** (script `tools/video/takes/ca03/t06b_anjali_endline.mjs`, committed before the run; port 3728, Xvfb :228, `BE_SPRITE=female_office_worker_v2`, under the heavy lock; browser and server closed by PID after). Take check: pass, dropped 0.26%, full frame. The player now stops 40 px to Anjali's left (player 214.5, 223.4; Anjali 245, 233; in range, distance 23), beside her and not on her.

Marks (take clock): walk-start 2.185, walk-end 2.768, portrait up 2.962, voice mark 3.072, **speech onset 3.353** (silencedetect), sentence 1 ends about 6.77 by estimate; same onset-to-mark offset (0.285 s) as t06.

The game puts 3 dark frames (85 to 87, 2.833 to 2.933) between the world view and the chat portrait (the old take had 1). So the shot is two clips with a hard cut at that point, which drops them:

| Shot | Take in | Take out | Duration | Content |
|---|---|---|---|---|
| **office_walk** (new) | 1.06 | 2.80 | 1.74 | world view: player stands, walks up beside Anjali; last world frame is 83, a frame clear of the dark ones |
| **office** | 2.94 | 6.65 | 3.71 | chat, first frame 88 (2.933) with the bar and portrait up; out = onset 3.353 + 3.29 = 6.643 as before |

Total 5.45 s = 8 beats, as r5 (5.45). Speech onset is at office + 0.42 (old 2.16 of the combined shot, unchanged in film time: 59.30 + 1.74 + 0.42 = 61.46). World lead 1.74 s. `office` lines start 0.42, end 3.46; the bar masks run from its first frame (the bar is up in frame 1, so the old `from: 1.5` is gone). The two small corner masks stay on `office` only (the gray patch would show on the world view's black).

- **Framing per aspect:** office_walk 16:9 whole frame, zoom 1. 9:16 window x810 to 1350, y60 to 1020 at 1.125 (cx 0.5625, cy 0.5): the player, Anjali, the cooler and the right wall (the earlier chat crop at x1065 showed Anjali only at its left edge and lost the player). 1:1 window x325 to 1405 at zoom 1 (cx 0.4505): the whole room. `office` framing is as r5 (9:16 cx 0.695312 cy 0.444444 zoom 1.125, 1:1 cx 0.69375, 16:9 zoom 1). All integer scales.
- **Audio:** office_walk gain -6 dB (world ambience, Darren muted in the take); no cast line in it.
- **Stills** (take frames cropped to each aspect's window, in `tmp/handover/vid2/ca03_r6_stills/`): `sheet_16x9.png`, `sheet_9x16.png`, `sheet_1x1.png` (six frames each: office_walk first, middle, last; office first, onset, end), plus `a3_*` (last world frame) and `b1_*` (first chat frame) per aspect. The last world frame shows the player beside Anjali in all three aspects, nothing overlapping.

## Unchanged and re-checked

Every cut after the hook sits on the r7 grid (the two new shots sum to the old 8 beats); music, hook, close and the other VO lines as r5. The new 1:1 and 9:16 framings carry no on-screen text in the world view. Burned caption in 9:16 and 1:1 for Anjali as r7.

## Lint

`lint-edit.mjs ... --final --takes-dir ~/video-takes-local/ca03/takes` on both files: 1 error each, "vo v16a: file not found ... not voiced yet" (expected). Warnings as r5 (wide file's 9:16 topic, list and lesson scales, which the narrow file replaces; v15 and v16b rate).
