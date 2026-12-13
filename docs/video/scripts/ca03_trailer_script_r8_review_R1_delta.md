# ca03 trailer script r8, review R1 (delta round)

Reviewed: commit 701b3849ca, `ca03_trailer_script_r8.md`, edits `ca03_trailer_r6.json` and `_narrow.json` against r5, the stills in `tmp/handover/vid2/ca03_r6_stills/` (including the 1:1 sheet, not seen by anyone before), and the take `t06b_anjali_endline.trimmed.mkv` decoded frame by frame (brightness per frame, crops of the walk).

**Result: 0 Blocker, 1 Major, 5 minor.** Recommended v16a: **"One is. Staff details are all public."** (currently the first reserve, R2).

## 1. v16a

**What "One is." answers.** v11a "Two callers claim to be Gordon." then v11b "Is either real?" (51.32), then the lesson shot. "One is." is the answer to v11b. That part is fine and the T7 exception needs it.

**Does the new sentence follow?** Mostly. After "One is." the viewer wants to know how to tell which, and v16b ("Ring the number on file.") is that answer. The middle sentence has to say why the visible facts do not settle it. "Public" does that job, and it is the right word: it is accurate (the facts sit on the company's pages), it is defensive in tone (it explains why the facts prove nothing, not how to find them), and it needs no hacker framing, so a muted viewer reading the caption learns "these details are public, ring the number on file". "Online" was vaguer and sounded like a hint for the caller. "Public" is as clear as "online" and safer. Owner's rule is met.

**Does it name the thing?** Partly. It names three of four rows. The fourth, Staff reference QH-20719, is the largest row on screen (script r7: "the largest thing on screen") and is the very fact the research shot found and the call turned on. A viewer who watches four rows and hears three will wonder about the big one. That is the same kind of gap as the owner's "find what online", smaller, but real.

- **M1 (Major). v16a names three of the four rows and skips the staff reference.** Fix: use "One is. Staff details are all public." It names the category the whole card is (Name, Team, Manager, Staff reference are all staff details), covers all four rows, needs no list and no colon.
- m1 (minor). Caption split "One is. Name, team and" / "manager are public." ends line 1 on "and". If the author's line is kept, split "One is. Name, team," [19] / "and manager are public." [24]. Not needed for the recommended line.
- m2 (minor). The author's timing estimate uses 0.425 s a word, but a three-item list carries two short pauses, so expect about 3.6 s, not 3.4 s. Still fits the 4.012 s gate (tail about 0.7 s). Not a problem, but the "0.91 s tail" is optimistic.

**Natural for a calm British narrator?** "Name, team and manager are public." is a list read as a sentence and sounds a little like a spec line. "Staff details are all public." reads as one plain thought.

**Recommended line, timing (estimates; not voiced).**

| | Words / stops | Read | End | v16b | Tail to 59.30 |
|---|---|---|---|---|---|
| **One is. Staff details are all public.** | 7 / 1 | about 2.98 s (same shape as the measured r7 line: 7 words, 1 stop, 2.976) | about 56.35 | 56.60 to 57.96, which is the r7 placement; keep the voiced v16b timing as it was | about 1.34 |

Gate 4.012 s, so about 1.0 s of margin. Because the shape matches the measured r7 line, the r5 numbers for v16a and v16b can be restored (v16a end 56.346, v16b 56.596 to 57.964) as the placeholder until voicing, and re-timed from the measured clip. That also removes the one asymmetry in the edit (v16a points at a new unvoiced file `v16a_r6.mp3` while v16b is the old clip). Rate read: 7 words in about 3.0 s is the 0.425 s a word the script already uses. No rate ear-check needed beyond the standing v16b item.

**Caption split:** "One is. Staff details" [21] / "are all public." [15]. Footprint over the lesson crop as r7.

**Reserves (voice only if the clip is over 4.012 s; never trim or speed up):**

1. "One is. Name, team and manager are public." (the fixer's line; 8 words, about 3.4 to 3.6 s). Fits, three rows only.
2. "One is. All of these details are public." 8 words, about 3.4 s. Points at the card; covers four rows. Caption "One is. All of these" [20] / "details are public." [19].
3. "One is. Every detail on this card is public." 9 words, about 3.8 s, tail about 0.5 s (above the 0.3 s floor, but it spends almost all the slack; last resort of the three).
4. Last resort unchanged: v16r.

Not recommended: any line that puts a verb of finding in ("anyone can look these up"), which drifts back towards the attack framing the owner wants away from.

## 2. The office shots

Checked against the take, not only the stills.

- **No overlap, any frame.** Decoded the walk (frames 33, 66, 72, 78, 84): the player stands at the upper left until about 2.2 s, walks down, and stops to Anjali's left at frame 84 with a small gap and the in-range bubble above. Sprites never overlap. The 16:9, 9:16 and 1:1 last-frame stills agree.
- **Dark frames.** Per-frame mean brightness: frames 0 to 84 steady at 48 to 52; **frames 85, 86, 87 (2.833 to 2.900) at 6.6 (dark)**; frame 88 (2.933) at 113.8, steady after, so no fade. The cut (world out 2.83, chat in 2.94) removes exactly those three. Pass.
- **m3 (minor). The world clip ends 3 ms before the first dark frame.** Out 2.83 against dark frame 85 starting at 2.833. Remotion/ffmpeg frame rounding (1.09 s is frame 32.7; 52.2 frames of duration) could put the last output frame on 85 if the duration rounds up to 53. Fix: world clip in 1.06, out 2.80 (same 1.74 s), which ends a full frame before the dark ones. After the render, decode the frames either side of 61.04 and confirm.
- **Whole-number scales.** 16:9 zoom 1; 9:16 window 540 x 960 (x810 to 1350, y60 to 1020) at output 1080 x 1920, scale 2; 1:1 window 1080 at 1080, scale 1; `office` as r5. Pass.
- **Join (world into chat).** A hard cut from the small top-down room to the full-bleed portrait. It reads as what the game does anyway (walk up, conversation opens) and the player's bubble in the last world frame sets it up. Pass.
- **m4 (minor). 16:9 world view is a small room on black bars** (the room fills about a third of the frame width) for 1.74 s. As in r5, not a regression. The 9:16 crop also clips the green-jacketed NPC at the left edge. Accept; note only.
- **1:1 framing.** Window x325 to 1405 shows the whole room with both walls and the player and Anjali; no text in the world view; the take's close button (top right, about x1872) is outside the window. Chat 1:1 (cx 0.694, window x792 to 1872) frames Anjali's whole figure with the whole bar masked and the caption burned, as r5. Sound. (The 1:1 sheet panels look tight at the right only because of how the sheet is tiled; the source shows her figure ends near x1560 and the right of the window is wall.)
- **Speech onset.** Onset 3.353 in the take; `office` in 2.94, so onset at shot +0.413. The edit's `lines.start` is 0.42 (7 ms late, under a frame); film time 61.45 to 61.46. Matches the script. Bar masks now run from frame 1 (the bar is up at frame 88), correct; the corner masks are on `office` only, correct. The 16:9 stills show the full bar text because they are raw take frames; the masks in the edit hide "Worth a second look." as before.
- m5 (minor). Chat shows 0.41 s before she speaks (0.54 in r5). Natural for a line that starts as the portrait lands; no action.
- Audio: world clip -6 dB, chat 0 dB with dialogue and music duck, as before; hard audio level change at 61.04 is acceptable. Take audio before 2.83 has no speech.

## 3. Everything else against r5

Machine-compared both edit files with r5: total 74.98 s in both; all shots identical (ids, start times, durations) except `office` (59.30, 5.45) replaced by `office_walk` (59.30, 1.74) plus `office` (61.04, 3.71), which sum to the same 5.45 s (8 beats). `music` and `audio` blocks identical. Of the ten VO entries, only v16a (text, caption, file, end) and v16b (start and end, moved 0.424 s later with the longer v16a) differ; v1, v14, v5, v15, v11a, v11b, only and cta are unchanged in cue and text. Cue clearances still hold: v16b ends about 58.4, Anjali's onset 61.45. The narrow file is the wide file plus the full-width bar mask on `office` and the narrow framings, as in r5. Cuts after the hook stay on the r7 grid.

- Minor (folded into m3 for the fix list): `brief` in `script` header of both files reads "ca03_trailer_script_r7 and r8 (docs/video/scripts/ca03_trailer_script_r8.md).md", a garbled path; tidy it.
- Lint "not voiced yet" for v16a is expected; it clears when the recommended line is voiced.

## Fix list

1. M1: change v16a to "One is. Staff details are all public." in both edit files (caption "One is. Staff details" / "are all public."), restore end 56.346 and v16b 56.596 to 57.964 until voiced.
2. m3: world clip in 1.06, out 2.80; decode around 61.04 after render. Tidy the `brief` string.
3. Everything else: accept.
