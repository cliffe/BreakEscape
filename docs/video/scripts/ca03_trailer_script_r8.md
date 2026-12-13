# ca03 trailer script, round 8 (Help desk resets): delta on r7

Status: script r8, 13 Dec 2026, for review before any voicing or render. Edit files `tools/video/edits/ca03_trailer_r6.json` and `_narrow.json` (from r5, the Anjali re-cut). Everything not listed here is as in `ca03_trailer_script_r7.md`. Length unchanged, 74.98 s (shot sum 74.97 as in r5).

## Change 1: v16a names the thing (owner verdict, 13 Dec)

Old v16a "One is. Anyone could find these online." left the viewer asking what. The lesson shot (card 2 at scale 3) shows four rows: Name Gordon McLeish, Team Claims, Manager Ngozi Okonkwo, Staff reference QH-20719. The scenario backs the claim: the company's "Our people" page lists Gordon as Claims Manager and the Claims team's reporting line to Ngozi Okonkwo, and the events page lists his staff reference (scn `:728` to `:778`, `:852` to `:890`); the scenario's own wording is "name, team, manager and staff reference ... all findable online" (`:399`, `:600`, `:615`).

- **New v16a:** "One is. Name, team and manager are public." 8 words, 1 stop. Names the three rows the viewer can read on screen; the fourth (staff reference) was shown being found one shot earlier in the call and is on screen. No colon and no list of four, because of the gate below.
- **Cue:** 53.37 (unchanged, shot start 53.17 + 0.2).
- **Gate:** v16a + 0.25 gap + v16b must fit 5.63 s (slot 6.13 s from 53.17 to 59.30, less 0.2 lead and 0.3 tail). v16b is 1.368 s, so **v16a gate is 4.012 s**.
- **Rate read (estimate, not voiced):** the measured Sulafat rate for plain lines is 0.425 s a word (old v16a: 7 words, 1 stop, 2.976 s); 8 words gives about 3.4 s. Margin about 0.6 s. (A colon line reads about 0.57 s a word, which is why the four-fact colon versions were rejected: 9 words is about 5 s.)
- **End:** estimated 56.77 (53.37 + 3.40), v16b then 57.02 to 58.388, **tail before the cut at 59.30 about 0.91 s** (old 1.336). Both are placeholders in the edit until voiced; the clip file `.../trim/v16a_r6.mp3` does not exist yet (lint: "not voiced yet", expected). Re-time v16b from the measured v16a length (v16b starts 0.25 s after it).
- **Cut:** none; the lesson shot is unchanged (53.17 to 59.30, 9 beats). No cast line near it (clearances as r7).
- **Caption split (28 characters at most per line):** "One is. Name, team and" [22] / "manager are public." [19]. v16b unchanged: "Ring the number on file." [24]. Footprint as r7: over the lesson crop, `voPos: "top"` if a still shows the caption on the claims box.
- **Reserves (M4, voiced only if the clip is over 4.012 s; never trimmed or sped up):**
  - R1 "One is. Name, team, manager: all public." 6 words, 1 colon, 1 stop; about 3.4 s (0.57 s a word), names the same three rows. Caption "One is. Name, team," [19] / "manager: all public." [20].
  - R2 "One is. Staff details are all public." 7 words, 1 stop; about 3.0 s, covers all four rows without listing them. Caption "One is. Staff details" [21] / "are all public." [15].
  - Not used: v16r "Facts online prove nothing. Ring the number on file." (drops "One is.", which the T7 exception needs; still measured 4.200 s and fits the gate, so it remains the last resort).
- **Framing:** the course is shown so people can defend: the line tells the viewer that what a caller recites is public, which is the reason the next line says to ring the number on file.
- **Ear-check:** v16b 3.7 words per second is the existing r7 ear-check item; unchanged.

## Change 2: the 0:59 office shot (player walked into Anjali)

Frames of `t06_anjali_endline` show the player's sprite overlapping Anjali from take 2.43 s to the chat (the walk targets the tile below her and passes through her). The only clean stretch is 0.8 to 2.37 s (1.53 s; the camera lift lands at 0.47), 0.33 s short of the 1.87 s of world view the shot needs and with no walk in it. No clean cut, so **retaken as `t06b_anjali_endline`** (script `tools/video/takes/ca03/t06b_anjali_endline.mjs`, committed before the run; port 3728, Xvfb :228, `BE_SPRITE=female_office_worker_v2`, under the heavy lock; browser and server closed by PID after). Take check: pass, dropped 0.26%, full frame. The player now stops 40 px to Anjali's left (player 214.5, 223.4; Anjali 245, 233; in range, distance 23), beside her and not on her.

Marks (take clock): walk-start 2.185, walk-end 2.768, portrait up 2.962, voice mark 3.072, **speech onset 3.353** (silencedetect), sentence 1 ends about 6.77 by estimate; same onset-to-mark offset (0.285 s) as t06.

The game puts 3 dark frames (85 to 87, 2.833 to 2.933) between the world view and the chat portrait (the old take had 1). So the shot is two clips with a hard cut at that point, which drops them:

| Shot | Take in | Take out | Duration | Content |
|---|---|---|---|---|
| **office_walk** (new) | 1.09 | 2.83 | 1.74 | world view: player stands, walks up beside Anjali; last world frame is 84 (2.80) |
| **office** | 2.94 | 6.65 | 3.71 | chat, first frame 88 (2.933) with the bar and portrait up; out = onset 3.353 + 3.29 = 6.643 as before |

Total 5.45 s = 8 beats, as r5 (5.45). Speech onset is at office + 0.42 (old 2.16 of the combined shot, unchanged in film time: 59.30 + 1.74 + 0.42 = 61.46). World lead 1.74 s. `office` lines start 0.42, end 3.46; the bar masks run from its first frame (the bar is up in frame 1, so the old `from: 1.5` is gone). The two small corner masks stay on `office` only (the gray patch would show on the world view's black).

- **Framing per aspect:** office_walk 16:9 whole frame, zoom 1. 9:16 window x810 to 1350, y60 to 1020 at 1.125 (cx 0.5625, cy 0.5): the player, Anjali, the cooler and the right wall (the earlier chat crop at x1065 showed Anjali only at its left edge and lost the player). 1:1 window x325 to 1405 at zoom 1 (cx 0.4505): the whole room. `office` framing is as r5 (9:16 cx 0.695312 cy 0.444444 zoom 1.125, 1:1 cx 0.69375, 16:9 zoom 1). All integer scales.
- **Audio:** office_walk gain -6 dB (world ambience, Darren muted in the take); no cast line in it.
- **Stills** (take frames cropped to each aspect's window, in `tmp/handover/vid2/ca03_r6_stills/`): `sheet_16x9.png`, `sheet_9x16.png`, `sheet_1x1.png` (six frames each: office_walk first, middle, last; office first, onset, end), plus `a3_*` (last world frame) and `b1_*` (first chat frame) per aspect. The last world frame shows the player beside Anjali in all three aspects, nothing overlapping.

## Unchanged and re-checked

Every cut after the hook sits on the r7 grid (the two new shots sum to the old 8 beats); music, hook, close and the other VO lines as r5. The new 1:1 and 9:16 framings carry no on-screen text in the world view. Burned caption in 9:16 and 1:1 for Anjali as r7.

## Lint

`lint-edit.mjs ... --final --takes-dir ~/video-takes-local/ca03/takes` on both files: 1 error each, "vo v16a: file not found ... not voiced yet" (expected). Warnings as r5 (wide file's 9:16 topic, list and lesson scales, which the narrow file replaces; v15 and v16b rate).
