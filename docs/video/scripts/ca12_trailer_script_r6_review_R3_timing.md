# ca12 trailer script r6: R3 timing and silent-viewing review

Reviewed: `docs/video/scripts/ca12_trailer_script_r6.md` against `docs/video/recipes/ca-trailer-rules.md` (M1–M18), 27 Nov 2026. The script was not edited.

Result: 0 Blocker, 1 Major, 8 minor.

The three R2 timing majors are fixed (see "R2 findings"). The one Major is the unscouted `t24_studio_door`: `door_walk` cannot pass its own test, and the fallback the script lists first is the least likely to be available.

## Major

### M1. `door_walk` cannot work as written; fallback 1 probably cannot either

The numbers, from the scenario file (att `:1645`–`:1657`, `:1688`–`:1708`) and `TILE_SIZE = 32`:

- Step-in tile (6.5, 4.5) to the door tile (8.5, 2.5) is 2 tiles across and 2 up: 90 px on the diagonal, 128 px round the corner. At 90 px/s her whole walk lasts 1.0 to 1.4 s. The script's "about 3 tiles" is right in tiles, but 3 tiles is 1.07 s.
- The take test asks for her "in the crop and walking for the first 1.5 s or more". No run can pass that: the walk is shorter than 1.5 s end to end.
- Her walk starts 0.5 s after the pick (`delayMs: 500` on `kit_ca12_door_choice`), and the ink sets that variable before her reply line. The reply clip is 1.944 s with speech to 1.568 s. So she is at the door tile, and hidden (`setVisible: false`, att `:1704`), about 1.5 to 1.9 s after the pick, while her portrait is still saying the line. `door_walk` opens at the later of `chat-closed` and `line-end` + 0.2 s, about 1.8 to 2.1 s after the pick. She is already gone.
- I found nothing that stops an NPC walking while a person-chat is open: the minigame manager disables player input only (`minigame-manager.js:138`–`140`). That is a reading of the code, not a run. If the engine does hold her until the chat closes, she is on screen for 1.0 to 1.4 s of `door_walk`, which is usable but still fails the 1.5 s test.
- The learner's figure cannot move while the chat is open, so it cannot set off with her.
- M9: Delphine's "Pop your name in the book and I'll let Yasmin know you're here." fires on `kit_ca12_done` (att `:2161`–`:2164`), which is set the moment Camila reaches the door tile. That is at or just before the `door_walk` in, so the line would start before the window and run under v26b (54.621–57.471 s). The script's rule only covers a line that starts inside the window ("the out is pulled to 0.1 s before it"). If the bark is audible from the studio side, v26b is over a cast line.

The three fallbacks, judged:

1. **Merged 8-beat shot on the world view.** Needs her reply to play in the world. Camila is `npcType: person` and the scenario has a `chatBackground`, so the reply is in the portrait view, as the script itself expects for `door_reply`. Not available unless the scout shows otherwise.
2. **The learner's figure arrives at the door she left by.** This is what the game will give. It is recordable today and keeps the lesson in a scene. Best of the three, with the changes below.
3. **Lesson card.** Puts the lesson back on a card, which R2 sell Major 1 removed. Last resort, and it needs the owner.

Fix, in order:

1. Before the take script is written, do one unrecorded dry run that logs `pick`, `visitor-walk-start`, `visitor-hidden`, `chat-closed`, `door_gate_closed` and the `line-start` of Delphine's bark (with whether it is heard in the studio). It settles every open point above in one run.
2. Plan on fallback 2 and make it the main spec. Shorten `door_walk` to 4 beats (2.726 s) with the v26b reserve "Walk them to reception." (2.28 s; start 0.1 s, slack 0.35 s) and give the beat to `door_reply` (4 beats, 2.726 s), which also gives Camila's caption 2.7 s. Total unchanged at 109 beats. In at `chat-closed`, with the door still open (it holds 2.5 s after she leaves the 64 px radius, if a hidden NPC stops counting; log `door_gate_closed`) and the learner's figure walking to it. A shut-door picture under "Walk them to reception." would read as nobody there, so fail the take if the door is shut at the in.
3. Replace the test "walking for the first 1.5 s or more" with one the geometry allows: she is visible for 1.0 s or more, or the door is open and the learner's figure is moving towards it for the first 1.5 s.
4. Delphine: mute her bark in the take if it is heard (a take-level audio choice, like the hidden bubbles), or start v26b 0.3 s after her `line-end` and re-gate. State which in the script.
5. Optional and cleaner, as a row in "Episode text changes requested" for the owner: raise the `delayMs` at att `:1691` from 500 to about 2400 so she turns for the door after she has finished speaking. `door_walk` then works nearly as written (she walks 1.0–1.4 s from about 0.4 s after the in, then the door holds). It changes the game, so it is not the script's call.

## Minor

### m1. Batch clips exist; use the real lengths (M16)

`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` is 4.752 s and `cta.mp3` is 3.048 s (ffprobe, matching rule commit b071fcc8f). The script's "no clip of v28 or v29 was found" is out of date.

| Line | Script | Real | Start (s) | End (s) | Cut (s) | Slack (s) | Words/s |
|---|---|---|---|---|---|---|---|
| fixed line | 6.27 forecast | 4.752 | 63.417 | 68.169 | 70.195 | 2.03 | 2.31 |
| CTA | "about 2.6" | 3.048 | 70.395 | 73.443 | 74.284 | 0.84 | n/a |

Both pass. The CTA is 0.45 s longer than the script expected and its slack falls from 1.29 to 0.84 s. Fix: cite the two paths in the VO table in place of the ids v28 and v29, give the measured lengths, and state the ceilings M16 asks for: 6.478 s for `only.mp3` and 3.589 s for `cta.mp3` at the current starts, with the one-beat fallback.

### m2. Stage 1 now has a 2.0 s tail after the voice (M17)

With the real clip, stage 1 needs 1.4 s lead + 4.752 s + 0.8 s tail = 6.95 s, which is 11 beats (7.497 s), not 12. Option: `also` at 11 beats, stage change at beat 102 (69.514 s, frame 2085, `split_frames` 224), end at beat 108, 73.603 s, 2208 frames. That is 27 bars exactly, so the cut ends on a bar line, and M10 still holds. The CTA would run 69.714–72.762 s, slack 0.84 s. Stage 1 text then holds 6.1 s for 25 words, 11 of them spoken. The other use for the beat is `door_reply` (see M1). Either is fine; staying at 12 beats is not wrong.

### m3. Yusuf ends 0.297 s before the hero cut, not 0.30

E is at 30.143 s; speech to 2.272 s ends at 32.415 s; the cut is at 32.712 s. The 0.3 s gate is the narrator's, so this passes, but the two margins on that shot (Yusuf 0.297 s before the out, Jo 0.32 s after it) leave a window of about 0.6 s for the out. Keep the script's instruction to move the out by frames from `silencedetect`, and add that it cannot move earlier by more than 8 frames without clipping Yusuf.

### m4. `lorna` at 1:1: give the crop centre, and mask the X in every aspect

Checked on frames of `t14_lorna_noblame` at 16.2, 17.5 and 20.1 s with the masks drawn on. The bar's top edge is at y 885, so `{0, 885, 1920, 195}` covers both bar states and the Skip button. `{1850, 0, 70, 60}` covers the close X. The 9:16 window (x 1060–1600, y 0–960) holds her whole figure (about x 1105–1560).

At 1:1 the framing row says only "speaker centred". A 1080-wide window centred on x 1330 is x 790–1870, and the X starts at about x 1876: 6 px clear. A centre crop (x 420–1500) would cut her right shoulder. Fix: write cx 1330 (or 1320) in the row, and put the X mask in the take's list for all aspects so a small change of centre cannot bring it in.

The take has a black strip about 20 px high along the top of the chat view. It shows as 40 px at the top of the 9:16 frame. Cosmetic; cy 490 removes it at the cost of 10 px of mask.

### m5. Close card stills: clean in all three aspects

Rendered from a rebuilt probe (the writer's probe file had gone from the scratchpad): the ca16 r2 edit with its close replaced by the r6 fields, `split_frames: 245`, timing {0.6, 1.0, 1.1, 1.2, 1.4}, 1:1 `mark_y` 0.14, both batch clips as `onCard: "hide"` cues. Lint: the close and both cues raise nothing; the one error is the base file's music window.

- 1:1, stage 1 (close-local 5.0 s): mark, wordmark, name, the three `only` lines, "Also inside:" and two stacked chips, no overlap, about 60 px clear below the lower chip. The `only` text is about 32 px.
- 1:1, stage 2 (10.5 s): name and plate, nothing left over from stage 1.
- 9:16 and 16:9, both stages: clean. At 16:9 the two chips sit side by side.
- No burned caption is drawn on either stage, so the R2 overlap is gone.

With two chips rule M13 allows `mark_y` 0.08 for 40 px text at 1:1. Not tested here; worth one still when the edit list exists.

### m6. Music over the last 3.4 s: full level, no change

The script read the analysis to 70.9 s. Beyond it: the bars at 70.874 s and 73.600 s (cut time) have rms 0.151 and 0.171, the same as the three bars before (0.148, 0.152, 0.162). Measured on the track, 155–162 s is flat at −15.1 to −15.5 dB mean. No hit and no section change after 54.5 s. So the track does not wind down by itself: the ending rests wholly on the 2.5 s fade from 71.78 s, which runs under the CTA (70.395–73.443 s). That is fine with ducking; nothing to change. The loudest bar of the tail starts at 73.6 s, by which time the fade is past three quarters.

Two things line up that the script does not claim: the only late hit (54.506 s) falls on the `door_reply` to `door_walk` cut (54.521 s), and downbeats are every fourth beat from 0, so the stage change at beat 103 is one beat before a downbeat. m2's option moves the end onto a bar line.

### m7. Camila's caption time

"Oh, of course.\nI'll do that." is up 2.045 s for 6 words, and the speech runs at 4.5 words a second. Owner question 1 covers the speech. The extra beat in M1 fix 2 gives the caption 2.7 s.

### m8. `t09_step_away` is evidence for half of `t24`

The script calls the scene unscouted. The old take's marks show the arrival side: Thandiwe's return line ended at 26.54 s and Camila's bark began at 47.10 s and ran 6.9 s (bubble 47.095–54.026). That was before the 26 Nov change to a walk-in, so the 20 s wait will differ, but it shows the bark is long: `door_ask` ends before it and `door_reply` cannot start until the take has opened the chat and picked. Have the take log how long the bark blocks the chat, so the wait between the two shots is known.

## R2 findings

| R2 finding | State in r6 |
|---|---|
| M1, 9:16 window widths | Fixed. The window table matches M14 (1080 / 540 x 960 / 360 x 640), and `kit_a`, `flip`, `same_trick`, `choice` are at 0.5625 |
| M2, 1:1 close caption over name and chips | Fixed. Proved by the stills in m5 |
| M3, subtitle bar in frame on `lorna` | Fixed. Proved on take frames in m4 |
| m1, m2 grid and frames | Hold. All 19 boundaries recomputed: 109 beats, 74.284 s, 2229 frames; split at frame 245 of a 368-frame close |
| m3 gates | Hold. Every forecast line recomputed with max(0.57 w, 0.495 w + 0.3 per stop); all slacks match the table. Smallest: v2 0.326 s (0.333 s after frame rounding), v1 0.34 s |
| m4 Lorna's rate | Open as owner question 1 |
| m5 hero beat | Holds; see m3 above |
| m6, m7 `ca.timing` | Explicit, five keys in rising order, renders as intended |
| m8 music | Holds to 70.9 s; the tail is m6 above |
| m9 silence | 4.06 s from v25's end (43.747) to v26a's start (47.806). Recomputed; accepted |
| m10–m13 | Fixed as the dispositions say |

## Checked and found fine

- Captions, chips, card lines: recounted by script, longest 27; none over 28.
- Words a second: 1.75 on every forecast line; cached v1 1.76, v2 2.08, v7 1.84; batch line 2.31.
- Hook: v19 0.100–2.950 s, cut 3.408 s; Jun's bark limit of 3.66 s before E follows from the two ins (E − 3.508 and E − 3.564).
- Lorna: take 16.12–20.21 s; `line-start` 16.508, `line-end` 19.748, `chat-closed` 20.303 in the trimmed marks; no narrator within 2 s.
- The lobby re-dress (2f1914291) changed only the lobby room files. Lorna's portrait background is the painted `aw_merrin_sallow_blended.png`, so reusing `t14` does not show the old lobby map.

## Not checked

- No game was run, no capture made and no take recorded. M1 rests on the scenario file and one grep of the engine.
- Whether Delphine's bark is heard on the studio side.
- `mark_y` 0.08 at 1:1.
- The nine episode lines still to voice.
