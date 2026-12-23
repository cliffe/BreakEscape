# Script: SAFETYNET: Licence to Hack game trailer, 30 s and 60 s cuts

> Superseded by "Current edits" below. Lists as of 28 Nov (28 Nov, owner round 6 notes): `lth_game_30_v5.json`, `lth_game_60_v3.json`, main `lth_game_v3.json`; see "Round 7 deltas" at the end. Sections above describe the superseded v4/v2 lists. ("R7" above means planning round 7; "Round 7" at the end is the owner's seventh review round.)

Status: built, 28 Nov 2026 (R7): `tools/video/edits/lth_game_30_v4.json` (886 frames) and `lth_game_60_v2.json` (1764 frames) replace `lth_game_30_v3.json` and `lth_game_60_v1.json`; both lint with 0 errors; 16:9 stills checked (`tmp/handover/vid2/cutdowns/stills_r7b/`). No full render and no TTS yet. Main cut: `lth-game-trailer-script.md` and `tools/video/edits/lth_game_v1.json` (104.767 s, signed off, V1 announcer). Recipe sections "30 s cut" and "60 s cut" in `docs/video/recipes/lth-game-trailer.md` point here. 16:9 first; 9:16 and 1:1 after the owner's yes.

## Current edits (60 s and 30 s)

Generated from the edit list, 23 December. The edit list is the source; where the script below differs, it records what was signed off for the first version. No narration was re-recorded. The Take column gives the recording and where the line sits in it.

`tools/video/edits/lth_game_60_v4.json` (id `lth_game_60_v5`, 58.00 s)

| Time | Who | Words | Shot or cue | Take |
|---|---|---|---|---|
| 6.25 to 11.69 | Director Magnus Netherton | ENTROPY used to steal. Now they break the things people can't live without. | S03_netherton_threat | `m04_t01c_briefing.trimmed.mkv` 4.838 to 10.278 |
| 11.97 to 14.17 | card | Ten Missions / One Enemy | C1_card_missions |  |
| 12.07 to 16.10 | narrator | Ten missions. One enemy. | VO2 |  |
| 16.77 to 18.97 | card | Real VMs. / Real Hacking. | C4_card_real |  |
| 18.00 to 23.24 | narrator | Real machines. Real hacking challenges. | VO5 |  |
| 23.57 to 25.97 | card | Stuck? / Hints. Guides. / Walkthroughs. | C5_card_help |  |
| 26.03 to 28.95 | narrator | Walkthroughs for everyone. | VO8 |  |
| 29.17 to 31.37 | card | Meet / ENTROPY | C6_card_entropy |  |
| 31.44 to 35.72 | Ghost | Don't waste the effort on the hood. No name tonight, no face. | S35_ghost_line | `m02_t17b_ghost_call.trimmed.mkv` 28.070 to 32.350 |
| 39.17 to 45.17 | card | Real VMs and CTF / In a Spy Story | C7a_card_usp1 |  |
| 41.43 to 45.07 | narrator | Nothing else plays like this. | VO9 |  |
| 49.23 to 55.33 | narrator | SAFETYNET: Licence to Hack. Play now. | VO10 |  |

`tools/video/edits/lth_game_30_v7.json` (id `lth_game_30_v8`, 28.73 s)

| Time | Who | Words | Shot or cue | Take |
|---|---|---|---|---|
| 3.30 to 7.34 | narrator | Ten missions. One enemy. | VO2 |  |
| 3.47 to 6.17 | caption | Ten missions. One enemy. | VO2_cap |  |
| 7.73 to 9.93 | card | Real VMs. / Real Hacking. | C4_card_real |  |
| 8.93 to 14.17 | narrator | Real machines. Real hacking challenges. | VO5 |  |
| 14.71 to 18.59 | Voltage | I didn't bring a bomb, agent. I brought a maintenance schedule. | S37_voltage_wide | `m04_t04_voltage.trimmed.mkv` 65.040 to 68.920 |
| 22.13 to 28.23 | narrator | SAFETYNET: Licence to Hack. Play now. | VO10 |  |

## The brief

From the owner, for both cuts: enter the title clip late, after its first few seconds; no "First the hospitals" line; keep the minigames, the "Real hacking challenges" line, some walking-sprite shots and the guard fight; one ENTROPY agent per cut, Voltage in one and Ghost in the other. Music: the 30 s cut uses Emerald Trigger from 0; the 60 s cut uses track 45.967 to 104.767. Nothing new to hide beyond the existing masks.

## Sources and rules

- Shots are main-cut shot ids with the main cut's window or a sub-window of it, so framings, masks and audio settings carry over. Three new shots are added (below); everything else is from `lth_game_v1.json`. A sub-window is given in the rows where it differs from the main cut's. Three windows run past the main cut's and say so in their rows: S30 by one frame, S37 by 0.317 s and (60 s only) S41, which takes 0.3 to 2.3 against the main cut's 0.3 to 1.136 and is reframed (see Picture notes).
- The announcer never talks over a character line and keeps at least 0.3 s clear of one on each side; at least 0.3 s between announcer cues; no answers, codes or flag values; no tool, exploit or technique names; UK English.
- Reading need for cards, captions and in-game text is 0.34 s a word plus 0.5 s, plus 0.1 s for each glitch join on its edges (the 6-frame glitch is centred on the cut). Plain cuts cost nothing.
- Joins: cards glitch in and the shot after a card glitches in; shot to shot is a plain cut; the close preset glitches in. Where a row's join differs from the shot's join in `lth_game_v1.json`, the edit needs an override (listed per cut).
- Every boundary and cue start is on a whole frame (30 fps). Both cuts are whole frames throughout: the main cut's half-frame rows (S37 and the close) do not carry over.
- Music: Emerald Trigger, one continuous window per cut. Onsets are numpy spectral flux (1024 window, hop 128, log magnitude, peak strength as a fraction of the 99th-percentile flux, peaks over plus or minus 8 hops, above 0.2). A cut is "on" an onset when it sits on the onset's nearest frame (`round(t * 30)`). Quiet bars use the recipe grid (beat = 0.335 + 0.39996k s). One convention for every row of both cuts.
- Duck -10 dB, 0.3 s release, under announcer cues and dialogue shots (`duck_music`), as the main cut. Caption-only cues (no `file`) play nothing and do not duck.
- No new VO. Clips used: VO2, VO5, VO8, VO9, VO10. VO1 is not used in either cut, and nor is its caption.

### New shots

| Id | Take (link name in `video_out/lth_game/takes`) | Window used | 16:9 framing | 9:16 / 1:1 framing (check after the owner's yes) | Audio | Masks |
|---|---|---|---|---|---|---|
| S18c_fight | `m03_t17b_guard.trimmed.mkv` (already linked) | 30 s: 102.3 to 103.5; 60 s: 101.9 to 103.5 | 30 s: cx 0.45, cy 0.52, zoom 3; 60 s: cx 0.45, cy 0.50, zoom 3 | S18b's: 9:16 cx 0.47 cy 0.52 zoom 1.125; 1:1 cx 0.47 cy 0.52 zoom 2 | muted (-120) | none needed: no code or name on screen |
| W1_reception | `m01_t16_walk_sarah.trimmed.mkv` (new link) | 2.0 to 2.8 (both cuts) | cx 0.5, cy 0.5, zoom 2 | 9:16 cx 0.5 cy 0.5 zoom 1.125; 1:1 cx 0.5 cy 0.5 zoom 2 | muted | none |
| W2_staffroom | `m02_t26_walk_room.trimmed.mkv` (new link) | 1.9 to 2.9 (60 s only) | cx 0.5, cy 0.481, zoom 2 | 9:16 cx 0.56 cy 0.5 zoom 1.125; 1:1 cx 0.56 cy 0.5 zoom 2 | muted | none |

What they show (16:9 frames grabbed from the takes at these framings):
- S18c_fight: Terry Mott, the m03 night guard, in the dark hallway. His red alert mark is up at 101.9 to 102.0, his arm goes out at 102.9, the blow lands on the agent at 103.0, and a red flash and the "4" damage number come at 103.1; the "4" stays to the end of the window. A health bar sits over the pair throughout. It is a strike, a hand to the agent's shoulder, not a punch. At zoom 3 the figures are twice the size they are at S18b's zoom 2, only the right 16% or so of the frame is black (at S18b's framing the right third and the top fifth were), and in the 30 s framing the feet sit at y 0.667, clear of the VO2 caption plate (top 0.693). The 60 s framing (cy 0.50) keeps the alert mark at 101.9 in frame. Moving cx right adds map edge, so 0.45 is the best centre. The take file runs to 104.30 s.
- W1_reception: the agent walks from the waiting chairs up to the receptionist's desk in the new m01 reception (VDM sign, sofa, sign-in stand). The receptionist's "..." talk icon first shows at 2.9000; 2.8667 is clean, so a window ending at 2.8 (last frame 2.7667) has three frames to spare. Before 1.8 a different sprite frame shows; the window starts at 2.0.
- W2_staffroom: hospital staff room (m02): a staff member walks past alone for the first 0.13 s, then the agent enters frame at about 2.3 and crosses towards two chatting NPCs. Zoom 2 keeps the chatter marker (top edge from 2.9) out of the window.

Walking shots already in the main cut and reused: S06 (m06 checkpoint walk, zoom 2) and S41 (m07 lone agent in the generator hall, zoom 1).

Rejected walks: m10 t27_walk_power (strong light strike, but the figures are tiny at zoom 1, much of the frame is black, and m10 is spoiler-sensitive); m03 t12, t13, t14, m07 t28 and m09 t30 (dark, tiny, little movement or failed takes). Rejected fight: m10 t13_tunnel_guard's charge (reads better as a fight, but it is a leftover `.v3` take, m10 story ground, and a team copy sits at the frame edge).

## Measured announcer clips

Speech start to speech end, louder than 45 dB below the clip's peak (10 ms RMS). No clip has lead silence. "Span" is the `end` the shipped edits use.

| Cue | Clip | Text | Speech (s) | Span (s) |
|---|---|---|---|---|
| VO2 | vo_VO2.mp3 | Ten missions. One enemy. | 3.890 | 4.036 |
| VO5 | vo_VO5_r2.mp3 | Then log in. Real machines. Real hacking challenges. | 6.504 | 6.640 |
| VO8 | vo_VO8_r2.mp3 | Walkthroughs for everyone. | 2.833 | 2.920 |
| VO9 | vo_VO9_r2.mp3 | Nothing else plays like this. | 3.461 | 3.640 |
| VO10 | vo_VO10.mp3 | SAFETYNET: Licence to Hack. Play now. | 6.044 | 6.097 |

In VO5, "Real machines" starts about 1.83 s in and "Real hacking challenges" about 3.9 s in.

Character lines are measured the same way from the takes' audio (45 dB below peak).

## The title, entered late

Both cuts start the title clip (`spy_into_frame.mp4`, 117 frames) at 1.6 s (clip frame 48), the first frame where the agent's edge is in the keyhole. The first 1.6 s, an empty keyhole, is skipped. The reveal stays tied to the clip: it runs from clip frame 72 to 102, which is shot frames 24 to 54 (0.8 to 1.8 s), so the name has settled 1.8 s into the cut. The clip reaches its last frame at shot frame 68 and holds it, as the main cut's title holds from frame 117. This needs the renderer change below; until it lands, the main cut's title frames 48 to 102 show what the cut will look like.

Edit row (the preset is overridden shallowly, so `clip` is given whole):
```json
{"preset": "safetynet-open", "snap": false, "duration": 4.2667, "join": {"type": "cut"},
 "clip": {"file": "spy_into_frame.mp4", "frames": 117, "in": 1.6, "audio": {"gain_db": -4}}}
```
(30 s: 4.2667, 128 frames; 60 s: 4.1667, 125 frames.) The title's clip sound starts at 1.6 s in the clip too, and ends 2.3 s into the cut.

## Renderer change: `clip.in` on title shots

Today `tools/video/remotion/src/components/TitleCard.tsx` line 52 passes the shot frame straight to `ClipBg.tsx`, which shows clip frame `min(frame, frames - 1)` (line 10) with no offset, so a title cannot start part-way into its clip. The audio side already reads the field: `tools/video/remotion/scripts/mix-audio.mjs` line 54 takes `s.clip.in ?? 0` and line 61 seeks the clip's sound there (`-ss`). The change uses that same field for the picture, so picture and sound share one option. No shipped edit sets `clip.in` (a grep of `tools/video/edits` finds none), and 17 shipped edits use `safetynet-open`.

### Spec

- Field: `clip.in`, seconds into the clip, default 0, on `title` shots. It must be a whole frame and less than `clip.frames / fps`.
- `TitleCard.tsx`: get `fps` from `useVideoConfig()`; `const clipFrom = Math.round((shot.clip?.in ?? 0) * fps); const cf = frame + clipFrom;` (the title clock). With `in` absent or 0, `clipFrom` is 0 and `cf === frame`, so every shipped title renders as now by construction.
  - Line 52: pass `frame={cf}` to `ClipBg`.
  - Lines 39 and 41 to 46: use `cf` in place of `frame` for `u`, `glowIn`'s clip branch, `hide`, `step`, `glitching` and the `frame < rs` test in `bandParams`, so `reveal_start` and `reveal_frames` keep meaning clip frames (72 and 30) whatever the entry point.
  - Read `shot.clip?.in`, not the local `clip` (line 26), which is null in 9:16 and 1:1. The stacked aspects show the still art instead of the clip, and reading the shot's field makes them reveal at the same moment as 16:9.
  - Leave `fadeIn` (line 40) and the push-in in `cover` (line 33) on the shot frame. In the stacked aspects `glowIn` is `fadeIn` (line 41's still-art branch), so it stays on the shot frame too; only its clip branch moves to `cf`.
  - Document `clip.in` in the header comment (line 17, which lists the `shot.title` fields) and in the recipe's title-preset notes.
- `ClipBg.tsx`: no change (it already clamps to the last frame). `CtaShot.tsx`: no change (the close does not use `in`).
- `scripts/mix-audio.mjs`: one change for the test. Line 75 is `if (a.includes('--dry')) { console.log(script); process.exit(0); }`. Before the `console.log`, print each input to stderr, one line per `-i`: walk `inputs`, and for each `-i` print `input <n>: <file> ss=<seek or 0>` (the `-ss` value pushed before it, at line 22 for the music and line 61 for takes and clips). Stdout (the filter script) and every real mix are unchanged.
- `scripts/lint-edit.mjs`, title shots with `clip.in`:
  - Error when `in` is negative, when `in * fps` is not a whole frame, or when `in * fps >= clip.frames`. The whole-frame test uses a tolerance in frames: `Math.abs(in * fps - Math.round(in * fps)) > 1e-6` (1e-6 of a frame, about 3.3e-8 s), so 1.6 at 30 fps (47.99999...) passes.
  - Warning, in seconds, when the name settles too late to read: `settle = (rs + rf - in * fps) / fps` is when the name settles, in seconds into the shot; warn when `shot.duration - settle < 1.96` (4 words, glitch out).

### Tests

New file `tools/video/remotion/tests/title-clip-in.test.mjs`, added to the `test` script in `tools/video/remotion/package.json` (the `node --test` list):
1. Source match, as `freeze.test.mjs` does for `Gameplay.tsx`: `TitleCard.tsx` reads `shot.clip?.in`, builds `cf` from it, passes `frame={cf}` to `ClipBg`, and uses `cf` in `u`, `hide`, `step` and `glitching`; `fadeIn` still uses `frame`.
2. Audio seek: write a fixture edit (a title-only edit with `clip.file` `spy_into_frame.mp4` and `in` 1.6) to a temp dir and run `mix-audio.mjs <fixture> /dev/null --dry`. Assert the stderr line for the clip input ends `ss=1.6`; then the same fixture without `in` gives `ss=0`. The fixture uses the real clip, `tools/video/assets/clips/spy_into_frame.mp4`, and the edit's music file. The test first asserts that both files exist and that `ffprobe` runs, and fails with the missing path if not. It must not skip: `mix-audio.mjs` line 55 `continue`s silently when the clip is missing, which would otherwise pass as "no seek".
3. Lint: `in` 1.6 passes; 1.61 (not a whole frame), -0.0333 and 3.9 (frame 117, at the clip's end) each give an error; a 2.0 s title with `in` 1.6 gives the reading warning (settle 1.8 s, 0.2 s left).

### Unchanged proof (before merging)

On the branch head before the change and after it, with the same takes dir:
- Stills with `scripts/still.mjs <edit> <aspect> <out.png> <frame>` at frames 0, 40, 74, 88, 100 and 118, in 16:9, 9:16 and 1:1, of `lth_game_v1.json`, `lth_game_30_v3.json` and `m04_trailer60.json` (54 stills a side). Compare before and after byte for byte (`cmp`); every pair must match. Frames 74 and 88 sit in the heavy-glitch run, 100 at the end of the reveal, 118 past the clip's last frame.
- `node scripts/mix-audio.mjs <edit> /dev/null --dry` for every edit in `tools/video/edits/`, stdout saved before and after; `diff` must be empty for all. (Stdout is the filter script, which the stderr print does not touch.)

## 30 s cut

For autoplay feeds, sound-off first. Length 29.533 s (886 frames). Music: `music.start` 0, `length` 29.533, `fade_in` 0, `fade_out` 0.6 (from 28.933). The title and the two walks sit on the track's quiet opening (no flux onset above 0.35 before 5.7); the fight lands on the first impact; the close lands on the 21.525 onset and the last frame meets the 29.530 hit under the fade.

### Rows

| # | In | Out | Frames | Join in | Lands on (onset, strength) | Shot or card | Source window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 4.267 | 128 | cut | start | title `safetynet-open`, `clip.in` 1.6 | clip 1.6 to 3.9, then held | agent into the keyhole, the name from 0.8 to 1.8 | |
| 2 | 4.267 | 4.967 | 21 | glitch | quiet | S06 checkpoint walk | main cut's (1.6 to 2.3) | | VO2 |
| 3 | 4.967 | 5.767 | 24 | cut | quiet | W1_reception | 2.0 to 2.8 | agent walks up to the desk | VO2 |
| 4 | 5.767 | 6.967 | 36 | cut | 5.753 (0.93), first impact | S18c_fight | 102.3 to 103.5 | arm out at 6.367 on the 6.362 hit (1.35), the blow at 6.467, flash and "4" from 6.567 | VO2 |
| 5 | 6.967 | 7.733 | 23 | cut | 6.978 (1.22) | S09 lockpick | 6.4 to 7.1667 | | VO2 ends |
| 6 | 7.733 | 8.533 | 24 | cut | half-beat 7.735 | S11 badge emulate | 5.9 to 6.7 | | |
| 7 | 8.533 | 10.733 | 66 | glitch | half-beat 8.535 | C4 | | Real VMs. / Real Hacking. | VO5 |
| 8 | 10.733 | 11.333 | 18 | glitch | beat 10.734 | S23 VM panel in the game | 9.5 to 10.1, login note masked | | VO5 |
| 9 | 11.333 | 12.233 | 27 | cut | quiet | S28 console session | 1.11 to 2.01, no caption over it | | VO5 |
| 10 | 12.233 | 15.467 | 97 | cut | 12.243 (0.61) | S30 archive key accepted | 18.5 to 21.7333 (one frame past the main cut's, to the take's end) | Agent HaX's toast: ENTROPY archive decryption key confirmed; VO5's caption | VO5 ends |
| 11 | 15.467 | 19.733 | 128 | cut | 15.470 (0.92) | S37 Voltage | 65.0 to 69.2667 (0.317 s past the main cut's 68.95) | the game's subtitle bar: Voltage (Critical Mass) and his line | Voltage |
| 12 | 19.733 | 20.300 | 17 | cut | none: set by Voltage's reading time | S21 keyed cipher | 15.2 to 15.7667 | coded text, key and decode step | |
| 13 | 20.300 | 21.533 | 37 | cut | 20.312 (0.46) | S14 biometric door | 5.0 to 6.2333 | | |
| 14 | 21.533 | 29.533 | 240 | glitch (preset) | 21.525 (0.47) | close `hacktivity-close` | full 240 frames | game title above "Play now" | VO10 |

14 rows, 886 frames: the title, 11 gameplay shots, 1 card, the close. Joins needing overrides against `lth_game_v1.json`: S06 `glitch` (shipped `cut`; it follows the title here), S09 `cut` (shipped `glitch`; it follows the fight). New: S18c_fight and W1_reception, `cut`. The rest match.

Holds against need:
- Title: the name settles at 1.8 s and holds 2.47 s to the cut (2.37 s clear of the outgoing glitch) against 1.96 s (4 words, glitch out).
- VO2 caption 2.70 s against 1.86 s (4 words, plain cuts). VO5 caption 3.233 s against 3.22 s (8 words).
- C4 2.20 s against 2.06 s (4 words, glitch in and out).
- S30 3.233 s against 2.20 s (the toast's first 5 words, plain cuts).
- S37: Voltage's line (11 words) 4.267 s against 4.24 s. His name and cell sit on the same bar for the whole shot; counting them as words too (14, 5.26 s) the bar is not read in full, but the name is the first thing on it.
- S21 0.57 s, S14 1.23 s, S09 0.77 s, S11 0.8 s: glimpses of the minigames, no text to read.

Picture notes:
- The fight's arm goes out on the 6.362 hit, the strongest of the opening impacts, and the blow and its damage number land in the frames after.
- VO2 is heard from 4.1 s, before the title ends, and its caption runs only over S06, W1 and the fight (4.267 to 6.967). The plate (two lines, y 0.693 to 0.97) sits under the walking figures and under the fight's feet; no minigame has a plate over it.
- VO5 is heard from C4's first frame, but its caption waits for S30 (12.233 to 15.467). The plate (three lines, y 0.595 to 0.97) sits below the toasts, which stay clear at top right. No console shot can carry this plate: S28's output reaches y 0.857 and S23's content spans y 0.233 to 0.771, so the plate would hide it at any `caption_top` the lint allows (0.40 at least). S23 and S28 therefore run with no caption, and S30 cannot be shortened without the caption losing its reading time.
- S30 uses the main cut's window plus one frame, so its timed settling mask (0 to 0.3 s) and fixed masks carry over unchanged. The added frame (source 21.7) is identical in content to 21.6667: room, objective toasts, HaX's toast, no archive contents. The take has 652 frames, so 21.7333 is its end.
- Voltage's 16:9 framing shows the game's own subtitle bar with his name, his cell and his line, so the line reads sound-off with no burned caption (as the main cut). In 9:16 and 1:1 it is burned, as the main cut. The bar is up from 65.0 to past 69.333, so the longer window is clean.
- S14 (5.0 to 6.2333) is a sub-window of the main cut's (5.0 to 6.301) at the same zoom-1 framing. The reader's card shows the print owner's name and "Identified" in the panel's small font; at zoom 1 it is a few pixels high and unreadable, as reviewed for the main cut. It names whose print opens the door, which the game shows in the panel; it is not a code, a culprit or anything the player types. No mask.

### Announcer cues

Captions: burned in all three aspects for sound-off feeds, through caption-only cues; the audio cues carry `"caption": false`.

| Cue | Clip | Start | End (span) | Speech end | Picture under it | Caption |
|---|---|---|---|---|---|---|
| VO2 | vo_VO2.mp3 | 4.1000 (frame 123) | 8.136 | 7.990 | end of the title, S06, W1, the fight, S09 | `"caption": false` |
| VO2_cap | none (caption only) | 4.2667 | 6.9667 | | S06, W1, the fight | "Ten missions. One enemy.", all aspects |
| VO5 | vo_VO5_r2.mp3 | 8.5333 | 15.1733 | 15.037 | C4, S23, S28, S30 | `"caption": false` |
| VO5_cap | none (caption only) | 12.2333 | 15.4667 | | S30 | "Then log in. Real machines. Real hacking challenges.", all aspects |
| VO10 | vo_VO10.mp3 | 22.9333 | 29.030 | 28.977 | close | none (the close shows the name) |

Caption-only cues follow the shipped precedent (`VO1_hold` in `lth_game_30_v3.json`): no `file`, plays nothing, does not duck; pass `--ids` to `narrate.rb` so they are not voiced. Unlike `VO1_hold`, which starts where VO1 ends, VO2_cap and VO5_cap run under their voiced cue (which has `caption: false`). Two changes made that work: `lint-edit.mjs` (c6290548d) now checks narrator overlap per voice and per plate, so a caption-only cue may overlap a voiced cue whose caption is off, and `CaVo.tsx` now draws the active cue that has a caption instead of the first active cue (the old `find` met the voiced `caption: false` cue first and drew nothing; seen in the first stills and fixed). VO2_cap ends at 6.9667, before "enemy" finishes in the audio at 7.99; left as is (the plate comes off at the fight's last frame, as planned; the word is still heard over S09).

VO2 starts 1.8 s after the title clip's sound ends (2.3 s). VO5 starts on C4's first frame, so "Then log in" and the card arrive together, "Real machines" comes over the end of C4 and the VM panel's glitch (about 10.4 to 10.8), and "Real hacking challenges" starts as S30 does, over the key being accepted. Gaps between cues: VO2 to VO5 0.397 s; VO5 to VO10 7.76 s.

### Clearance from character lines

| Cue | Character line before (ends) | Gap (s) | Character line after (starts) | Gap (s) |
|---|---|---|---|---|
| VO2 | none | | Voltage, S37 (15.527) | 7.39 |
| VO5 | none | | Voltage, S37 (15.527; 45 dB onset 15.485, source 65.02) | 0.312 on the span at the 45 dB onset (0.354 to the line's stated start), 0.490 on speech |
| VO10 | Voltage, S37 (19.387) | 3.546 | none | |

Voltage's line runs 15.527 to 19.387 ("I didn't bring a bomb, agent. I brought a maintenance schedule."), from source 65.06, 0.06 s after his shot starts; the end is the later of two measures (source 68.87 and 68.92). His shot's audio lead (0.1 s) starts at 15.367, 0.19 s after VO5's span; the lead is room tone, not speech.

### The cut in short

The agent steps into the keyhole and the name assembles; "Ten missions. One enemy.", heard and captioned, over a checkpoint walk, a walk up to a reception desk and a night guard striking the agent on the first big hit; a lock picked, a badge cloned; "Real VMs. / Real Hacking." with "Then log in. Real machines. Real hacking challenges." over the VM in the game, a console session and the archive key accepted; Voltage: "I didn't bring a bomb, agent. I brought a maintenance schedule."; a coded message and its key, a fingerprint scan; the close with the name and "Play now".

Beats carried, sound-off: what the game is (VO2's caption: ten missions, one enemy), spy story (title, the guard, Voltage named by the game's subtitle bar after "One enemy"), glimpses of puzzles and gadgets (S09, S11, S21, S14), encryption (S21: a cipher, its key and the decode step; "decryption" in S30's toast), real hacking (C4, S23, S28, VO5 and its caption), the story reacting to the player (S30). Left out against the main cut: the stakes lines, help (C5, VO7, VO8), the USP cards C7a and C7b with VO9, every villain but Voltage. The hospital and the plant are out: without VO1 they would be two unexplained 0.6 s flashes, and no stakes line follows to explain them.

### Truth notes

- Title: the Veo opening clip, entered later; the name as shipped.
- VO2: m01 to m10, ENTROPY throughout; rests on all ten missions being live when the cut goes out. The footage under it is from three missions.
- S06: m06 checkpoint walk. W1_reception: m01 reception, the agent walking to the receptionist. S18c_fight: m03, Terry Mott, the night guard, strikes the player when caught; a guard, not ENTROPY, and he sits well away from Voltage.
- S09, S11, S14, S21: minigames as in the main cut, inside its windows and with its masks; S21 is a neutral sample in the decoding screen, no mission message, key or answer. S14 as in the picture notes.
- C4 and VO5: every mission's VM flags are required in play; S23 is the m03 VM panel with the login note masked; S28 is a real console run, inside the main cut's reviewed window, with no flag, password or login in frame.
- S30: the m01 archive takes the key and Agent HaX confirms it; in m01 the key is a VM flag, so it follows the console in the order a player meets it. It shows a key accepted, not a flag.
- S37: Voltage (m04, Critical Mass), the main cut's window plus 0.317 s of the same bar; no culprit or twist shown.
- VO10 and the close: the game's name; "Play now" on screen.

## 60 s cut

Length 58.800 s (1764 frames). Trailer time = track time minus 45.967. Music: `music.start` 45.967, `length` 58.8, `fade_in` 0.15, `fade_out` 0.6 (from 58.2, track 104.167): the close on the 96.729 lift, its curtain on the loudest bar, the end on the main cut's end (track 104.767), as the main cut. The last flux peak, 104.734, falls one frame before the end, under the fade.

### Rows

"Lands on" gives the track time of the nearest flux peak; the cut sits on its nearest frame.

| # | In | Out | Frames | Join in | Lands on (track onset, strength) | Shot or card | Source window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 4.167 | 125 | cut | start | title `safetynet-open`, `clip.in` 1.6 | clip 1.6 to 3.9, then held | agent into the keyhole, the name from 0.8 to 1.8 | |
| 2 | 4.167 | 4.767 | 18 | glitch | 50.126 (1.23) | S06 checkpoint walk | 1.6 to 2.2 | | |
| 3 | 4.767 | 5.767 | 30 | cut | 50.730 (0.60), on the beat | W2_staffroom | 1.9 to 2.9 | | |
| 4 | 5.767 | 6.367 | 18 | cut | 51.734 (0.66) | S01 hospital lobby on red alert | | | |
| 5 | 6.367 | 6.967 | 18 | cut | 52.338 (0.51) | S02 the plant in the dark | | | |
| 6 | 6.967 | 12.767 | 174 | cut | 52.930 (0.56) | S03 Netherton | 4.75 to 10.55 | | Netherton |
| 7 | 12.767 | 14.967 | 66 | glitch | 58.729 (0.88) | C1 | | Ten Missions / One Enemy | VO2 from 12.867 |
| 8 | 14.967 | 15.567 | 18 | glitch | 60.929 (0.86) | S09 lockpick | 6.4 to 7.0 | | VO2 |
| 9 | 15.567 | 16.367 | 24 | cut | 61.533 (1.26) | S11 badge emulate | 5.9 to 6.7 | | VO2 |
| 10 | 16.367 | 17.567 | 36 | cut | 62.334 (1.14) | S21 keyed cipher | 15.2 to 16.4 | coded text, key and decode step | VO2 ends |
| 11 | 17.567 | 19.767 | 66 | glitch | 63.518 (0.73) | C4 | | Real VMs. / Real Hacking. | VO5 |
| 12 | 19.767 | 20.367 | 18 | glitch | 65.730 (1.36) | S23 VM panel in the game | 9.5 to 10.1, login note masked | | VO5 |
| 13 | 20.367 | 20.967 | 18 | cut | 66.328 (1.40) | S25 console, settings made | 0.9 to 1.5 | | VO5 |
| 14 | 20.967 | 21.967 | 30 | cut | 66.926 (1.17) | S28 console session | 0.9 to 1.9 | | VO5 |
| 15 | 21.967 | 24.367 | 72 | cut | 67.924 (1.08) | S30 archive key accepted | 19.3 to 21.7 | Agent HaX's toast | VO5 ends |
| 16 | 24.367 | 26.767 | 72 | glitch | 70.327 (1.12) | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | |
| 17 | 26.767 | 29.967 | 96 | glitch | 72.731 (1.22) | S34 walkthrough | 8.0 to 11.2 | the m01 walkthrough in Hacktivity | VO8 |
| 18 | 29.967 | 31.567 | 48 | glitch | 75.929 (1.82) | C6 | | Meet / ENTROPY | |
| 19 | 31.567 | 32.167 | 18 | cut | 77.531 (1.40) | S36 withheld call | | | |
| 20 | 32.167 | 36.267 | 123 | cut | none (set by the call) | S35 Ghost | | | Ghost |
| 21 | 36.267 | 37.567 | 39 | cut | 82.233 (0.45), in Ghost's audio tail | S14 biometric door | 5.0 to 6.3 | | Ghost's tail |
| 22 | 37.567 | 38.567 | 30 | cut | 83.534 (0.99) | S15 keypad | 3.3 to 4.3 | | |
| 23 | 38.567 | 39.367 | 24 | cut | 84.526 (0.40) | S12 dust brush | 15.0 to 15.8 | | |
| 24 | 39.367 | 39.967 | 18 | cut | 85.328 (0.65) | S13 print match | 35.6 to 36.2 | | |
| 25 | 39.967 | 43.567 | 108 | glitch | 85.937 (0.86) | C7a | | Real VMs and CTF / In a Spy Story | VO9 from 42.233 |
| 26 | 43.567 | 45.967 | 72 | cut | 89.530 (1.02) | C7b | | Nothing Else / Plays Like This | VO9 |
| 27 | 45.967 | 46.367 | 12 | glitch | 91.928 (1.05) | F1 briefcase flash | | | |
| 28 | 46.367 | 47.967 | 48 | cut | 92.334 (0.96) | S18c_fight | 101.9 to 103.5 | alert mark, the strike, flash and "4" at 47.567 on the 93.530 hit (1.07) | |
| 29 | 47.967 | 48.767 | 24 | cut | 93.931 (1.04) | W1_reception | 2.0 to 2.8 | | |
| 30 | 48.767 | 50.767 | 60 | cut | 94.737 (0.51) | S41 lone agent | 0.3 to 2.3 | | VO10 from 50.033 |
| 31 | 50.767 | 58.800 | 241 | glitch (preset) | 96.729 (1.01), the lift | close `hacktivity-close` | the preset's 240 frames, last frame held one more | game title above "Play now" | VO10 |

31 rows, 1764 frames: the title, 23 gameplay shots, 6 cards, the close. Joins needing overrides against `lth_game_v1.json`: S06 `glitch` (shipped `cut`), S01 `cut` (shipped `glitch`; it follows a walk here), S34 `glitch` (shipped `cut`; it follows C5). New: W2_staffroom, S18c_fight, W1_reception, `cut`. S41's window runs past the main cut's (0.3 to 1.136) to 2.3 inside its 3.8 s take.

The close is 241 frames so that it starts on the lift and the cut still ends on the main cut's end. Its curtain counts from the close's first frame and VO10 moves one frame earlier with it, so both keep their places; the extra frame is the final hold.

Holds against need:
- Title: the name settles at 1.8 s and holds 2.37 s to the cut (2.27 s clear of the glitch) against 1.96 s.
- C1 2.20 s and C4 2.20 s against 2.06 s; C5 2.40 s against 2.06 s; C6 1.60 s against 1.28 s; S30 2.40 s against 2.30 s.
- C7a 3.60 s against 3.32 s (8 words, glitch in, plain cut out). C7b 2.40 s against 2.30 s (5 words, plain cut in, glitch out).
- S03 Netherton's subtitle bar 5.80 s against 4.92 s (13 words).
- S35 Ghost's subtitle bar 4.60 s against 4.58 s (12 words). Do not trim S35.
- S14 1.3 s, S15 1.0 s, S12 0.8 s, S13 0.6 s, S09 0.6 s, S11 0.8 s, S21 1.2 s: glimpses of the minigames, no text to read.

Picture notes:
- Ghost follows "Meet ENTROPY" with the withheld call as his lead-in, as in the main cut. His shot keeps its 0.85 s audio tail, which runs over the first 0.85 s of the biometric door; no announcer is near.
- The four minigames after Ghost (biometric, keypad, prints brushed, prints matched) fill the track's quieter passage and end on the 85.937 onset, where the USP cards start.
- The fight, the reception walk and the lone agent form the run to the close, the space the Architect had in the main cut. The fight opens on Terry's alert mark (101.9), and its flash and "4" land on the 93.530 hit.
- S41 (m07 generator hall, take `m07_t29b_walk_genhall`): the camera drift is worse than first noted. The take has a black strip about 6% deep at the foot to 1.63 s, then the camera drifts down (the content's bottom edge goes from 0.94 to 0.63 of the height by 2.267) and the top wall crops. Option (a), chosen and built: zoom 2, cx 0.5, cy 0.35, window 0.3 to 2.3 (a window of y 0.10 to 0.60, inside the content throughout and below the 6% top bar). Judged from 16:9 stills at the shot's first, middle, 1.63 s drift point and 1.87 s frames (60 s frames 1465, 1493, 1503, 1510, 1516): no black at any of them; the lone agent stands beside a generator in the empty hall at the start and walks down toward the camera, boots in frame throughout; the last frames (1521 and on) are the close's glitch. The cost is that the hall's width is lost at zoom 2. Option (b), not needed: end S41 by about 1.63 s at zoom 1, keep 1764 frames and the onsets by giving W1 up to 2 frames or moving the 93.931 cut.
- S13 (35.6 to 36.2) is a sub-window of the main cut's (35.6 to 36.3) at the same zoom-1 framing. The kit's panel names the card's owner ("Card 1" and the matched print) in its small font, a few pixels high at zoom 1 and unreadable, as reviewed for the main cut. As for S14, it is the print's owner, not a code, culprit or typed answer. No mask.
- Captions as the main cut: none in 16:9, burned in 9:16 and 1:1.

### Announcer cues

| Cue | Clip | Start | End (span) | Speech end | Picture under it | Caption (9:16 and 1:1; 16:9 none) |
|---|---|---|---|---|---|---|
| VO2 | vo_VO2.mp3 | 12.8667 (frame 386) | 16.903 | 16.757 | C1, S09, S11, first 0.54 s of S21 | none (C1 shows the words) |
| VO5 | vo_VO5_r2.mp3 | 17.600 | 24.240 | 24.104 | C4, S23, S25, S28, S30 | hidden on C4, burned from 19.767 |
| VO8 | vo_VO8_r2.mp3 | 26.8333 | 29.753 | 29.666 | S34 | burned |
| VO9 | vo_VO9_r2.mp3 | 42.2333 (frame 1267) | 45.873 | 45.694 | C7a, then C7b from 43.567 | none (C7b shows the words) |
| VO10 | vo_VO10.mp3 | 50.0333 (frame 1501) | 56.130 | 56.077 | S41, then the close | none |

Gaps between cues: 0.697, 2.593, 12.480, 4.160 s. VO9 is placed as in the main cut relative to its cards: "Nothing else plays" over C7a, C7b arriving on "like". VO9 and VO10 moved one frame earlier with C7a, C7b and the close, so both keep their places against the cards and the curtain.

### Clearance from character lines

| Cue | Character line before (ends) | Gap (s) | Character line after (starts) | Gap (s) |
|---|---|---|---|---|
| VO2 | Netherton (12.517) | 0.350 | Ghost (32.257) | 15.35 |
| VO5 | Netherton (12.517) | 5.083 | Ghost (32.257) | 8.02 |
| VO8 | Netherton (12.517) | 14.316 | Ghost (32.257) | 2.504 |
| VO9 | Ghost (37.037; audio tail to 37.117) | 5.12 | none | |
| VO10 | Ghost (37.037) | 13.00 | none | |

Character lines: Netherton 7.055 to 12.517 ("ENTROPY used to steal. Now they break the things people can't live without."; his end is source 10.30, the first point 45 dB below peak, with silence from 10.35; earlier drafts used 10.33 and 12.547), Ghost about 31.46 to 35.73 ("Don't waste the effort on the hood. No name tonight, no face.").

### The cut in short

The agent into the keyhole and the name; a checkpoint walk and a hospital staff room; a hospital lobby on red alert and a plant in the dark, then Netherton: ENTROPY now breaks what people can't live without; "Ten Missions / One Enemy", voiced, over a lock picked, a badge cloned, a coded message and its key; "Real VMs. / Real Hacking." with "Then log in. Real machines. Real hacking challenges." over the VM in the game, two console runs and the archive key accepted; help and the walkthrough, "Walkthroughs for everyone."; "Meet ENTROPY" on the biggest hit, a withheld call, Ghost; a fingerprint door, a keypad, prints brushed and matched; "Real VMs and CTF / In a Spy Story", "Nothing Else / Plays Like This", voiced; the briefcase flash, the night guard's strike, a walk to reception, the lone agent; the name and "Play now".

Beats carried: spy story with stakes (S01, S02, Netherton, C6, Ghost, the guard), glimpses of puzzles and gadgets (S09, S11, S14, S15, S12, S13), encryption (S21, S30's toast), real VMs (C4, VO5, S23, S25, S28), flags in the story (C7a; S30 shows the story reacting to a key), help (C5, S34, VO8), the USP (C7a, C7b, VO9). Left out against the main cut: VO1, VO3, VO4, VO6, VO7, Voltage, the Architect, HaX's and Netherton's second stakes lines, C2 and C3, Terry's spoken line, Victoria, Irina, the phone and field guide.

### Truth notes

- S01, S02: m02 hospital lobby under red alert; m04 plant in the dark. Netherton's line (m04 briefing) follows at once and says what they are.
- W2_staffroom: m02 hospital staff room. S06, W1_reception, S18c_fight, S41: as the 30 s cut and the main cut (S41 is m07's generator hall). W2 and S41 show the player's agent as that mission draws it; the m07 avatar is not the fedora agent of m01, as in the main cut, and it is the player in both.
- C1 and VO2: m01 to m10, ENTROPY throughout; rests on all ten missions being live when the cut goes out. The footage across the cut comes from eight missions' rooms at most.
- C4, VO5, S23, S28, S30: as the 30 s cut.
- S25: m03 console, settings made; a real console run inside the main cut's reviewed window (0.9 to 1.9), with no address, password or flag in frame. The builder's stills on the built list cover it.
- C5, VO8, S34: NPC hints and the phone handler, the field guides, the published walkthroughs; S34 is the m01 walkthrough.
- S36 is a withheld-number call screen (from m07); no name, face or number shows. Ghost's line (m02) is from a call, so a call leading into it is true to how he speaks to the player.
- S14, S15, S12, S13: minigames as in the main cut, inside its windows and with its masks; S14 and S13 as in the picture notes.
- C7a, C7b, VO9: the owner's wording, as shipped. VO10 and the close: the game's name.

## Choices made for this plan

- **Voltage in the 30 s, Ghost in the 60 s.** Voltage's shot is self-contained: 4.27 s with his whole line inside it, no audio tail and no lead-in, and the game's subtitle bar names him in 16:9, so he works sound-off without a card. He lands on the 15.470 hit straight after VO5 with 0.35 s to spare. Ghost needs his 0.85 s audio tail and the call as a lead-in (1.2 s more in all), which only the 60 s cut has room for, and there he keeps the main cut's "Meet ENTROPY", call, Ghost order. The Architect is out of the 60 s: one agent per cut.
- **VO2 in the 30 s.** "Ten missions. One enemy." is the one line that says what the game is and gives Voltage a premise. It adds no card and no frames: heard from 4.1 s under the walks and the fight, captioned over them only.
- **Hospital and plant**: out of the 30 s (no stakes line to explain them); kept in the 60 s, where Netherton's line follows at once.
- **The guard fight**: Terry (m03), extended from the main cut's chase window to the blow, in both cuts and away from the villain shots, reframed at zoom 3.
- **Walks**: 30 s: S06 and W1_reception after the title. 60 s: S06 and W2_staffroom after the title, W1_reception and S41 before the close.
- **The close stays the preset's full length.** Its curtain covers at frame 153 and VO10 (6.1 s) is timed to it in every shipped edit; a shorter close would be a preset change outside this plan.
- **The console keeps every frame it has in the 30 s.** S28 carries no caption, so it reads; S30 carries VO5's caption and so cannot give frames to it.

## Links to make before the build

In `video_out/lth_game/takes/` (the main tree's shared takes dir):
- `m01_t16_walk_sarah.trimmed.mkv` -> `~/video-takes-local/m01/takes/t16_walk_sarah.trimmed.mkv`
- `m02_t26_walk_room.trimmed.mkv` -> `~/video-takes-local/m02/takes/t26_walk_room.trimmed.mkv`

`m03_t17b_guard.trimmed.mkv` is already there.

## Lines that need voicing

None.

## Open questions for the owner

1. **Title entry: 1.6 s or 2.0 s into the opening clip.** 1.6 s (as planned) is the first frame with the agent's edge in the keyhole, the least that skips the empty opening; the name assembles from 0.8 s and settles at 1.8 s, and the last clip frame is held for about 2 s before the cut. 2.0 s opens on the agent half in, the reveal starts 0.4 s after the cut and settles at 1.4 s; the title keeps its length, so the clip's last frame is held 0.4 s longer and its sound ends 0.4 s sooner. Past 2.4 s the name would be mid-glitch on the first frame.
2. **60 s: keep the withheld call before Ghost, or cut it.** Keep (as planned): Ghost speaks to the player by call in m02, and "Meet ENTROPY" gets a lead-in; but the screen is from m07, the Architect's mission, though no name, face or number shows. Cut: C6 goes straight to Ghost, and the 18 frames go to S14 and S15 in the quiet passage; the cost is that Ghost, S14 and the cut into S14 move 0.6 s earlier and need a fresh onset fit, and his first word comes 0.09 s after a glitch join.

## Checks made on this plan

On 28 Nov 2026, against the takes in `video_out/lth_game/takes/` and the music:
- Frame chains re-summed: 30 s 14 rows to 886, 60 s 31 rows to 1764; every row's in is the previous out.
- Every boundary checked against the flux peaks (table "Lands on"); every cue start is a whole frame; every gap between cues is at least 0.3 s; every clearance above holds on the span and on speech (VO2 to Netherton 0.350 s at the 45 dB end, source 10.30; VO5 to Voltage 0.312 s at the 45 dB onset, source 65.02, 0.354 s to the stated start).
- Reading holds as listed, by the 0.34 s a word rule.
- 16:9 frame grabs from the takes at the planned framings: W1_reception 1.8 to 2.9667 (icon first at 2.9000); S18c_fight 101.8 to 103.5 at zoom 2 and zoom 3, both cys (alert mark, arm, blow, flash, "4", black area, feet against the VO2 plate top); S06 1.6 to 2.267 (figures above the VO2 plate); S37 65.0 to 69.333 (bar up throughout); S14 5.0 to 6.2667 and S13 35.6 to 36.2 (names unreadable at zoom 1, no mask); S30 21.6667 and 21.7 (identical content, no archive contents; take ends at 21.7333).
- Caption plate geometry from `Caption.tsx` (16:9 at 1920: 66 px font, 23 characters a line, 105.6 px a line, top 0.78 lifted to end above 0.97): VO2 two lines, y 0.693 to 0.97; VO5 three lines, y 0.595 to 0.97. S28 and S25 content bands measured as pixel rows, no text read.

Done by the builder (R7): both lists linted (30 s: 14 shots, 29.53 s, 886 frames, 0 errors, 15 warnings; 60 s: 31 shots, 58.80 s, 1764 frames, 0 errors, 31 warnings; the warnings are unreviewed spoiler flags and S25/S28 clips without `placeholder: true`); 16:9 stills of the title (frame 0 and the 1.8 s settle), every new shot at in, middle and out, VO2_cap over S06, W1 and the fight, VO5_cap over S30, Voltage's first and last frames, S41 and one frame of each other shot, in `tmp/handover/vid2/cutdowns/stills_r7b/`.

Still to do:
- Black on one side of S06, W1 and the fight (a take's map edge, about 7 to 16% of the width, as in the main cut's windows) and the S30 picture sitting in black are inherited framings; the owner may want a crop or a different cx.
- After the renderer change: the title at the last frame in both cuts; 9:16 and 1:1 stills; the full renders.
- 9:16 and 1:1 framings of S18c_fight and the walks after the owner's yes.

## Round 7 deltas (owner's round 6 notes, 28 Nov)

The owner's notes: trim out "Then log in"; trim the extra second of stillness after the agent walks in; replace the flag-submission gameplay with a few more seconds of the CTF console footage; remove the "Nothing else plays like this" card and hold "Real VMs and CTF" longer; cut the withheld call in the 60 s. Intro entry stays at 1.6 s. Nothing to hide. Added for the main cut: remove the same card there too, hold C7a in its place, and keep the beat grid.

Edit lists: `lth_game_30_v5.json` (28.733 s), `lth_game_60_v3.json` (58.000 s), `lth_game_v3.json` (main, 104.767 s). The earlier lists stay as they were.

| Change | 30 s v5 | 60 s v3 | Main v3 |
|---|---|---|---|
| Title | 104 frames (was 128) | 101 frames (was 125) | unchanged |
| Music start | 0.8 (was 0) | 46.767 (was 45.967) | unchanged |
| Name reveal | reveal_start 60: settles at 1.4 s, 2.07 s to read | the same, 1.97 s to read | unchanged |
| VO5 | "Real machines. Real hacking challenges." (`vo_VO5_r3.mp3`: r2 from 1.6 s, in the pause after "Then log in."), cue 8.933-14.173 (cue starts 1.2 s into C4; the words "Real machines" begin about 1.46 s in, 0.4 s earlier in music time than in v4); no burned plate (the `.srt` keeps the line) | the same file, 18.000-23.240, 1.2 s into C4 | unchanged (owner note was for the short cuts) |
| Flag shot S30 | replaced by S25 1.0, S26 0.8, S27 0.8, S28 1.533 (124 frames, as before) | S25, S26, S27 0.8 each, S28 1.6 (120 frames, as before) | unchanged |
| Withheld call S36 | not in this cut | cut; C6 holds 2.2 s | unchanged |
| C7b | not in this cut | cut; C7a holds 6.0 s under VO9 | cut; C7a holds 5.7666 s under VO9 |

Why the music moves: the title loses 0.8 s (two beats), and the music starts 0.8 s later to match, so every cut after the title plays at the same music time as in round 6 (Voltage at track 15.467, Ghost at 78.134). The music still ends at the same point; each short cut is 0.8 s shorter. A 1.2 s trim would leave the name less than its reading time.

The console windows are the main cut's signed-off windows (S24-S28 in `lth_game_v1`), with the same framing; none runs outside them. In the 30 s, VO5 has no burned plate because the console text fills the frame where the plate would sit; C4 ("Real VMs. Real Hacking.") carries the point for silent viewers.

VO9 ("Nothing else plays like this.") is still spoken over the held C7a in the 60 s and the main cut. Only the card was cut. The round 7 page asks whether to keep the line.

## Round 8 deltas (owner's round 7 notes, 28 Nov)

Owner verdict on round 7: Revise all three. VO9 "Nothing else plays like this." stays as rendered; nothing hidden.

| Note | Cut | Change | List |
|---|---|---|---|
| "The quick 2nd sprite walk cut 0:06 update to be walking through the battery hall" | main (and 60 s, same shot) | S02_lights_plant (m04 t02_drop, security office) becomes S02_hall_walk: new take m04 t18_hall_walk, the agent walking the top aisle of Battery Hall 1 between the rack blocks, source 2.3-2.9167 s, same 0.6 s duration, zoom 2 | lth_game_v4, lth_game_60_v4 |
| "Narrator/NPCs a little louder" | 60 s | music bed 3 dB down (`music.gain_db -3`); duck and voice gains as v3; loudness normalised to -14 LUFS as before, which lifts the voices about 1-2 dB against the music (music-only windows 0.8-1.1 dB down, voice windows up to 1.5 dB up; TP -1.49). A +2 dB voice boost was tried first: it pushed the true peak over and loudnorm cancelled it. A deeper duck (-14) was tried second: it only lowered the bed under the lines. | lth_game_60_v4 |
| The close spy pauses before the curtain covers him; extend with a reversed copy | all | close clip.reverse_frames 37: after clip frame 116 the clip plays backwards one whole frame at a time to frame 79, reaching it at shot frame 153 when the curtain has covered him; the turn is on adjacent frames, same crop and scale | all three |

The S02 swap in the 60 s cut is a judgement call (the owner named only the full trailer); it is flagged on the round 8 page.
