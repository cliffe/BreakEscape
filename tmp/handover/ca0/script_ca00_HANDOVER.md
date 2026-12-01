# Handover: ca00 trailer script r2 (29 Nov, after R1/R2; revision NOT yet written)

State: `docs/video/scripts/ca00_trailer_script_r2.md` is still the pre-review draft (70.63 s). R1 (B0 M3 m6 n6) and R2 (B2 M8 m9 n6) are committed. The revising agent measured everything below, then stopped at the context guard before editing the script. **Next agent: apply the plan below to the r2 file in place, add a "Changes since R1/R2" table, commit, then run R3 (delta: sell, truth, timing) into `docs/video/scripts/ca00_trailer_script_r2_review_R3.md`, fix, and run R4/R5 only while B/M remain.** Planning text only: no takes, renders or TTS.

## Orchestrator rulings (29 Nov)

- n1 = "The course never asks for your real password." (card 3's words). Gate with 0.3 s tail: passes (see timing). Reserve: "Never your real password."
- v6 = "Make your approach."
- Chip "Report, and no blame" becomes "Report when unsure".
- Call and door from ca12 `t06r_the_call` (frames viewed, times below from a full decode, ffmpeg -ss after -i).
- B1: flip ends before the hooded avatar shows (23.66).
- 9:16 chat framing: R2 M1 (0.5625 with bars), chosen per shot below.
- M3: 2x insets where legible, otherwise flag narrow re-takes.
- M5: chosen = R1 m4's reorder (room between record and habit), not the 1 s Niamh cutaway. Reason: it actually breaks the card run (cards 12.4 s + room + 5.3 s), and the room leads into Anjali's room via the habit card. v10 still reads well there.
- M6: `also` 6.15, `close` 3.60, `ca.stages.split` 6.15.
- M8: beat table from `tools/video/edits/music/quietly_cinematic_75.json`.
- Darren stays as the hook. ca12 flip heading "Take the calls": game note only, no fix.

## Measured facts (do not redo)

**Lint sprite rule** (`tools/video/remotion/scripts/lint-edit.mjs:56-80, 292-296`): it only errors on `cliffe_schreuders` marks (`player-sprite` / `frame:sprite-changed`). A take with no sprite marker gets no verdict, so ca12 t04, t05, t06r and t07 pass the lint. No re-takes needed on lint grounds. t06r also has no sprite marker.

**t06r_the_call** (take 24.04 s; frame scan at 30 fps, audio silencedetect -40 dB):
- Menu 2 fades in 14.23-14.43 (mark 14.358). Five options, option 4 "Any chance you can buzz me through to the studio?" (rect x 984 y 908 w 576 h 62 per marker). Menu goes at 16.633 (click; mark `choose:2` 16.587).
- 16.70-18.10: the PLAYER's portrait (blonde, white shirt, black tie = female_office_worker_v2, fine) with her own line in the bar "Any chance you can buzz me through to the studio?". Speaker name reads **"playtest"** (account name): mask it (px about 355-540, 955-995, black) from 16.67 to the cut. The player line is silent (take audio silent 13.41-18.24).
- 18.10: Delphine's portrait back; bar "Go on then. Studio's through the side door on your left." on one line (x 360 to about 1340). Audio 18.243-21.131 ("Go on then." 18.243-18.784, pause, "Studio's..." 19.351-21.131).
- Toast "Door unlocked: Studio" (px about 830-1090, 540-600, green border) fades in 18.25-18.40, full to 20.25, gone by 20.55.
- Menu 3 starts fading in at **21.967** (door must end before; bar re-wraps to two lines then).
- Influence panel is on screen throughout (px 355-705, 700-890): "5" green in the menu phase, then "-5" red, "Last change: -10 for asking (buzz door)" from the click. Mask black, whole shot, all aspects (as `ca_product_trailer_script.md` masks table, but start y 700 because the menu phase draws it higher). Skip button (px 1377-1562, 972-1040) and the top-right X (1874,0,46,60): mask black (R2 m4).
- No hooded avatar anywhere in t06r (portrait chat on black).

**t07_flip** (frame scan): the "Now you're the one on the desk" card (ca12's own flipHeading; tabs on "4 The call") is up from before 18.0, static to **21.867**; then "Take the calls" Defend panel (tabs tick to "5 Defend") to **23.70**, when the panel closes and the room shows the hooded player at the kiosk (px about 940-985, 460-630). During 18.0-23.667 the player is behind the panel. The dim figure below the panel (px about 1000-1050, 860-930) is an NPC (white hair, blue jacket), not the player. Panel boxes: phase 1 px 580-1340 x 135-945; phase 2 px 580-1340 x 344-736. Body line 1 "Now you're the one on the Merrin & Sallow desk." at about px 600-990, y 550-572.

**t04_osint_note** (ca12): scene changes 3.40 (Friendface page), 4.933 (Catherine Merrin profile), 6.80 (Pin becomes green Noted), 9.533 (browser closes). No Merrin & Sallow site page in the window (R2 m3 right). No avatar in the side strips. Post "On site all week again, so the sample boxes are stacking up at reception." runs px about 470-1020 at y 554-572 (550 px: too wide for a 2x inset in 1080). Noted box y about 632-690.

**t05_pretext_card** (ca12): recipient dropdown open 4.667, picked 5.90, static after. Aim text px 670-1215 y 45-115 (545 wide, too wide for 2x). Cover-story line 2 "No need to sign me in, I'll be thirty seconds and straight back out." px about 686-1196, y 375-400 (stable the whole window): 2x inset 1024 x 50 fits, label COVER STORY. Line 3 reads "for ____" until 5.9.

**ca00 t03 card changes:** card 2 9.967-19.367, card 3 19.367-26.60, card 4 26.60-33.90, card 5 33.90-36.03, card 6 36.03-43.30 (t03b within 0.2 s of these). Take lengths: t01 12.90, t02 8.40, t03 51.04, t03b 51.27, t05_anjali 12.00, ca12 t04 11.03, t05 9.84, t06r 24.04, t07 24.33.

## Planned revision (whole beats, beat 0.6592 s)

| Shot | Source in-out | Beats | Length | Film start | VO cue / end / tail |
|---|---|---|---|---|---|
| hook | t02 2.75-6.705 | 6 | 3.955 | 0.000 | Darren audio 0.44-3.40 in shot |
| open | ca-open | 9 | 5.933 | 3.955 | v1 4.155 / 9.267 / 0.62 (batch line, M17 exception) |
| how | t03(16:9) / t03b 10.44-16.373 | 9 | 5.933 | 9.888 | v2 10.088 / 13.160 / 2.66 |
| research | ca12 t04 4.95-8.905 | 6 | 3.955 | 15.821 | v4 16.021 / 18.565 / 1.21 |
| pretext | ca12 t05 5.30-7.937 | 4 | 2.637 | 19.776 | v5 19.976 / 21.512 / 0.90 |
| call | ca12 t06r 15.30-17.937 | 4 | 2.637 | 22.413 | v6 NEW "Make your approach." 22.613 / est 24.323 / 0.73 (re-time after voicing; real clip will be ~1.1 s) |
| door | ca12 t06r 17.937-21.892 | 6 | 3.955 | 25.050 | none; Delphine 25.356-28.244 |
| flip | ca12 t07 19.705-23.660 | 6 | 3.955 | 29.005 | v3 29.205 / 32.109 / 0.85 (passes M17) |
| real | t03/t03b 19.49-25.423 | 9 | 5.933 | 32.960 | n1 33.160 / est 37.720 / 1.17 |
| record | t03/t03b 26.97-33.562 | 10 | 6.592 | 38.893 | n2 39.093 / est 44.223 / 1.26 |
| room | t01 0.90-4.855 | 6 | 3.955 | 45.485 | v10 45.685 / 48.373 / 1.07 (Niamh rises 4.25: motion in the last 0.6 s) |
| habit | t03/t03b 36.40-41.674 | 8 | 5.274 | 49.440 | v12 49.640 / 53.504 / 1.21 |
| anjali_end | t05_anjali_end 3.45-10.042 | 10 | 6.592 | 54.714 | Anjali 54.974-60.984 |
| also | ca-close stage 1 | (6.15 s, ruling) | 6.150 | 61.306 | only 62.306 / 67.058 / 0.40 (ceiling 4.85) |
| close | ca-close stage 2 | (3.60 s) | 3.600 | 67.456 | cta 67.656 / 70.704 / 0.35 |

Total **71.06 s**. n1 rate read: 8 words, 0 stops = 4.56 s (gate 0.2 + 4.56 + 0.3 = 5.06 < 5.93: pass). n2 9/2 = 5.13. v6 3/0 = 1.71.

Clearances: v6 ends est 24.32, Delphine 25.36 (player line is silent). Delphine ends 28.24, v3 29.21. v12 ends 53.50, Anjali 54.97. Anjali ends 60.98, `only` 62.31.

**Music:** Quietly Cinematic, grid `quietly_cinematic_75.json` (91.02 bpm, period 0.6592, offset 0.155, downbeats at beats 1 mod 4). `music.start` **25.864** (beat 39), so film 0 is a beat and every cut up to `also` is on the grid by construction. Downbeat cuts: hook/open 3.955, research/pretext 19.776, pretext/call 22.413, call/door 25.050, flip/real 32.960. The track's drop (58.826) lands on the flip/real cut at 32.960 (the privacy cards open quiet); lift 64.100 at film 38.236 (0.66 s before record). Track end 96.92, before the 101.016 drop. `length` 71.06, `gain_db` -5, `fade_out` 2.5. The also/close split (67.456) is a stage inside ca-close, off the grid by ruling M6.

**Framing (16:9 / 9:16 / 1:1):**
- hook, door, anjali_end: 1 full frame / 0.5625 window x 360-1440 with bars / 1 window x 360-1440. Game bar is the caption in every aspect (M11); bars end by x 1340.
- call: same windows; narrator caption `voPos` top in all aspects (the game bar shows the player's line). In 9:16 the top caption sits in the upper letterbox. Masks: influence panel, "playtest" name, Skip, X.
- door: same; masks influence panel, Skip, X. Toast kept (px 830-1090 is inside every window).
- research: 16:9 scale 2 window x 380-1340, y 300-840 (post and Noted at 32 px). 9:16 0.5625 / 1:1 1 window x 418-1498: action shot (profile, Pin, green Noted), no legible inset fits (post line 550 px). **Flag**: optional narrow re-take `t04n_osint_note_narrow` (520 px column) if R3 holds that the post must read in 9:16/1:1. Entry state per `docs/video/takes_ca12.md` t04, with `BE_SPRITE=female_office_worker_v2` (not yet looked up).
- pretext: 16:9 scale 2 window x 480-1440, y 30-570. 9:16 0.5625 / 1:1 1 window x 420-1500 plus M15 inset 2x of line 2 (px 686-1196, 375-400), label COVER STORY, whole shot.
- flip: 16:9 scale 2 window x 480-1440, y 200-740 (R2 M2: tabs, both headings, body above caption). 9:16 0.5625 / 1:1 1 window x 420-1500 plus M15 inset 2x of body line 1 (px 600-990, 548-574), label DEFEND, from take 21.90 to the out.
- cards: as the draft (2 on t03; 1.125 / 2 on t03b; 7 px border clip noted, R2 m2).
- room: 1 / 0.5625 / 1.

**Captions:** n1 "The course never asks for" [25] / "your real password." [19]. v6 "Make your approach." [19]. v12 "One habit: check it yourself" [28] / "by a route you trust." [21]. n2 as the draft; R3 to still-check the privacy-notice line on card 4 (R1 m3).

**Close card:** `alsoInside` ["Why anyone targets you", "Report when unsure"]; `stages.split` 6.15.

**Text fixes to make in the script:** research row "Friendface profile; the post is pinned and Noted" (R2 m3); call row "the second pick, option 4" (R2 M4); cast-line rows to t06r words and audio; Darren 0.44-3.40, Anjali 0.26-6.27 (R2 m1); truth-check citations card 2 `:93`, card 3 `:97`, card 6 `:109`, card 7 `:113`, Darren `_office_kit/ink/darren_price_ambient.ink:36`, v10 "every `scenarios/ca*/scenario.json.erb` uses an `room_aw_*` office" (R1 n2, n3); delete the contradictory n1 note (R2 B2); chips list `THE BRIEF` also on `real` after the reorder.

**Game note (no fix):** ca12 defend panel heading reads "Take the calls" for a visitor desk; the engine ignores ca12's `flipHeading` (`episode-runner-minigame.js:128`, R1 m6). Seen in `flip` for 1.8 s.

**Open minors to judge in the revision:** R2 m5 (influence panel, fixed by mask), m4 (Skip/X, fixed by masks), m7 (room reads as a training room; room in 0.90 gives Niamh's rise), m9 (noted only), R1 m5 (hook; ruling keeps Darren).

New TTS: n1, n2, v6 (3 lines). New takes: none required; optional t04n narrow (see research).
