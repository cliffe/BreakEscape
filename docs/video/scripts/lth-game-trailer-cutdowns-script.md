# Script: SAFETYNET: Licence to Hack game trailer, 30 s and 60 s cuts

Status: plan, 28 Nov 2026. Edit lists not yet rebuilt from this plan (`tools/video/edits/lth_game_30_v3.json` and `lth_game_60_v1.json` hold the previous cuts; the next build replaces them). Stills only, no render or TTS. Main cut: `lth-game-trailer-script.md` and `tools/video/edits/lth_game_v1.json` (104.767 s, signed off, V1 announcer). Recipe sections "30 s cut" and "60 s cut" in `docs/video/recipes/lth-game-trailer.md` point here. 16:9 first; 9:16 and 1:1 after the owner's yes.

## The brief

From the owner, for both cuts: enter the title clip late, after its first few seconds; no "First the hospitals" line; keep the minigames, the "Real hacking challenges" line, some walking-sprite shots and the guard fight; one ENTROPY agent per cut, Voltage in one and Ghost in the other. Music: the 30 s cut uses Emerald Trigger from 0; the 60 s cut uses track 45.967 to 104.767. Nothing new to hide beyond the existing masks.

## Sources and rules

- Shots are main-cut shot ids with the main cut's window or a sub-window of it, so framings, masks and audio settings carry over. Three new shots are added (below); everything else is from `lth_game_v1.json`. A sub-window is given in the rows where it differs from the main cut's.
- The announcer never talks over a character line and keeps at least 0.3 s clear of one on each side; at least 0.3 s between announcer cues; no answers, codes or flag values; no tool, exploit or technique names; UK English.
- Reading need for cards and in-game text is 0.34 s a word plus 0.5 s, plus 0.1 s for each glitch join on its edges (the 6-frame glitch is centred on the cut). Plain cuts cost nothing.
- Joins: cards glitch in and the shot after a card glitches in; shot to shot is a plain cut; the close preset glitches in. Where a row's join differs from the shot's join in `lth_game_v1.json`, the edit needs an override (listed per cut).
- Every boundary and cue start is on a whole frame (30 fps). Both cuts are whole frames throughout: the main cut's half-frame rows (S37 and the close) do not carry over.
- Music: Emerald Trigger, one continuous window per cut. Onsets are numpy spectral flux (strength as a fraction of the 99th-percentile flux), matching the recipe grid (beat = 0.335 + 0.39996k s, bars from 0.775). "On" an onset means on the nearest frame.
- Duck -10 dB, 0.3 s release, under announcer cues and dialogue shots (`duck_music`), as the main cut.
- No new VO. Clips used: VO2, VO5, VO8, VO9, VO10. VO1 is not used in either cut, and nor is its caption.

### New shots

| Id | Take (link name in `video_out/lth_game/takes`) | Window used | 16:9 framing | 9:16 / 1:1 framing (check after the owner's yes) | Audio | Masks |
|---|---|---|---|---|---|---|
| S18c_fight | `m03_t17b_guard.trimmed.mkv` (already linked) | 30 s: 102.3 to 103.5; 60 s: 101.9 to 103.5 | S18b's: cx 0.47, cy 0.55, zoom 2 | S18b's: 9:16 cx 0.47 cy 0.52 zoom 1.125; 1:1 cx 0.47 cy 0.52 zoom 2 | muted (-120) | none needed: no code or name on screen |
| W1_reception | `m01_t16_walk_sarah.trimmed.mkv` (new link) | 2.0 to 2.8 (30 s), 2.0 to 2.7667 (60 s) | cx 0.5, cy 0.5, zoom 2 | 9:16 cx 0.5 cy 0.5 zoom 1.125; 1:1 cx 0.5 cy 0.5 zoom 2 | muted | none |
| W2_staffroom | `m02_t26_walk_room.trimmed.mkv` (new link) | 2.0333 to 2.9 (60 s only) | cx 0.5, cy 0.481, zoom 2 | 9:16 cx 0.56 cy 0.5 zoom 1.125; 1:1 cx 0.56 cy 0.5 zoom 2 | muted | none |

What they show (16:9 stills in `tmp/handover/vid2/cutdowns/stills_r6/`):
- S18c_fight: Terry Mott, the m03 night guard, in the dark hallway: the red alert mark over him at 101.8, his punch at about 102.9, the red "4" damage number from 103.0 to about 103.5, a health bar over the pair throughout. At zoom 2 the two figures and the number read. It extends the main cut's S18b chase window (102.0 to 102.633) to the blow; the take ends at 103.79.
- W1_reception: the agent walks from the waiting chairs up to the receptionist's desk in the lit purple reception (m01). At zoom 2 the figures read; zoom 1 leaves them tiny in a black field. The receptionist's "..." talk icon is up by 3.07, so the window ends at 2.8.
- W2_staffroom: hospital staff room (m02): a staff member walks past, then the agent crosses towards two chatting NPCs. Zoom 2 keeps the chatter bubble (text from about 2.9 at zoom 1) above the frame; the window ends at 2.9.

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

## The title, entered late

Both cuts start the title clip (`spy_into_frame.mp4`, 117 frames) at 1.6 s (clip frame 48), the first frame where the agent's edge is in the keyhole. The first 1.6 s, an empty keyhole, is skipped. The reveal stays tied to the clip: it runs from clip frame 72 to 102, which is shot frames 24 to 54 (0.8 to 1.8 s), so the name has settled 1.8 s into the cut. The clip reaches its last frame at shot frame 68 and holds it, as the main cut's title holds from frame 117. This needs the renderer change below; until it lands, the main cut's title frames 48 to 102 show what the cut will look like.

Edit row (the preset is overridden shallowly, so `clip` is given whole):
```json
{"preset": "safetynet-open", "snap": false, "duration": 4.2667, "join": {"type": "cut"},
 "clip": {"file": "spy_into_frame.mp4", "frames": 117, "in": 1.6, "audio": {"gain_db": -4}}}
```
(30 s: 4.2667, 128 frames; 60 s: 4.2, 126 frames.) The title's clip sound starts at 1.6 s in the clip too.

## Renderer change: `clip.in` on title shots

Today `TitleCard.tsx` line 52 passes the shot frame straight to `ClipBg.tsx`, which shows clip frame `min(frame, frames - 1)` (line 10) with no offset, so a title cannot start part-way into its clip. The audio side already supports it: `scripts/mix-audio.mjs` line 54 reads `s.clip.in ?? 0` and seeks the clip's sound there (`-ss`). The change uses that same field for the picture, so picture and sound share one option.

Spec:
- Field: `clip.in`, seconds into the clip, default 0, on `title` shots. It must be a whole frame (a multiple of 1/30) and less than `clip.frames / fps`. With 0 or absent, every frame renders exactly as now, so the shipped cuts do not change.
- `tools/video/remotion/src/components/TitleCard.tsx`: get `fps` from `useVideoConfig()`; `const clipFrom = Math.round((shot.clip?.in ?? 0) * fps); const cf = frame + clipFrom;` (the title clock). Line 52: pass `frame={cf}` to `ClipBg`. Lines 38 to 45: use `cf` in place of `frame` for `u`, `glowIn`, `hide`, `step` and `glitching`, so `reveal_start` and `reveal_frames` keep meaning clip frames (72 and 30) whatever the entry point. Read `shot.clip?.in`, not the local `clip` (which is null in 9:16 and 1:1), so the stacked aspects, which show the still art instead of the clip, reveal at the same moment as 16:9. The still art's push-in and fade (`cover`, `fadeIn`) stay on the shot frame.
- `ClipBg.tsx`: no change (it already clamps to the last frame). `CtaShot.tsx`: no change (the close does not use `in`).
- `scripts/mix-audio.mjs`: no change (line 54 already seeks to `clip.in`; the `-t s.duration` read stops at the clip's end as now).
- `scripts/lint-edit.mjs`: error when `clip.in` is negative, not a whole frame, or at or past the clip's end; warning when the name settles (`reveal_start + reveal_frames - clip.in * fps`) less than 1.96 s (4 words, glitch out) before the shot ends.
- Test: `tools/video/remotion/tests/title-clip-in.test.mjs`, added to the `test` script in `package.json`: (1) `TitleCard.tsx` reads `shot.clip?.in` and passes the offset frame to `ClipBg` and to the reveal (source match, as `freeze.test.mjs` does for `Gameplay.tsx`); (2) `mix-audio.mjs --dry` on a fixture title with `clip.in` 1.6 seeks the clip input to 1.6, and without it to 0; (3) the lint rejects `in` 1.61 and 4.0 and passes 1.6. Then a still of `lth_game_v1.json` frames 0 and 100 before and after the change, compared byte for byte, to show the shipped cut is untouched.

## 30 s cut

For autoplay feeds, sound-off first. Length 29.533 s (886 frames). Music: `music.start` 0, `length` 29.533, `fade_in` 0, `fade_out` 0.6 (from 28.933). The title and the two walks sit on the track's quiet opening (no onset above 0.35 before 5.7); the fight lands on the first impact; the close lands on the 21.525 onset and the last frame meets the 29.536 hit under the fade.

### Rows

| # | In | Out | Frames | Join in | Lands on (onset, strength) | Shot or card | Source window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 4.267 | 128 | cut | start | title `safetynet-open`, `clip.in` 1.6 | clip 1.6 to 3.9, then held | agent into the keyhole, the name from 0.8 to 1.8 | |
| 2 | 4.267 | 4.967 | 21 | glitch | bar line 4.375 is 3 frames later (quiet) | S06 checkpoint walk | main cut's (1.6 to 2.3) | | |
| 3 | 4.967 | 5.767 | 24 | cut | quiet | W1_reception | 2.0 to 2.8 | agent walks up to the desk | |
| 4 | 5.767 | 6.967 | 36 | cut | 5.758 first impact (0.77) | S18c_fight | 102.3 to 103.5 | the guard's punch at 6.37 on the 6.362 hit (1.32), "4" from 6.47 | |
| 5 | 6.967 | 7.733 | 23 | cut | 6.966 (1.20) | S09 lockpick | 6.4 to 7.1667 | | |
| 6 | 7.733 | 8.533 | 24 | cut | beat 7.735 | S11 badge emulate | 5.9 to 6.7 | | |
| 7 | 8.533 | 10.733 | 66 | glitch | beat 8.535 (onset 8.591, 0.66, two frames in) | C4 | | Real VMs. / Real Hacking. | VO5 |
| 8 | 10.733 | 11.333 | 18 | glitch | quiet passage | S23 VM panel in the game | 9.5 to 10.1, login note masked | | VO5 |
| 9 | 11.333 | 12.267 | 28 | cut | quiet passage | S28 console session | 1.11 to 2.0433 (output on screen) | | VO5 |
| 10 | 12.267 | 15.467 | 96 | cut | 12.236 (0.47) | S30 archive key accepted | main cut's (18.5 to 21.7), its masks | Agent HaX's toast: ENTROPY archive decryption key confirmed | VO5 ends 2.9 s in |
| 11 | 15.467 | 19.433 | 119 | cut | 15.464 (1.33) | S37 Voltage | 65.0 to 68.9667 | the game's subtitle bar: Voltage (Critical Mass) and her line | Voltage |
| 12 | 19.433 | 20.333 | 27 | cut | 20.317 (0.58) out | S21 keyed cipher | 15.2 to 16.1 | coded text, key and decode step | |
| 13 | 20.333 | 21.533 | 36 | cut | 20.317 (0.58) | S14 biometric door | 5.0 to 6.2 | | |
| 14 | 21.533 | 29.533 | 240 | glitch (preset) | 21.525 (0.56) | close `hacktivity-close` | full 240 frames | game title above "Play now" | VO10 |

14 rows, 886 frames: the title, 11 gameplay shots, 1 card, the close. Joins needing overrides against `lth_game_v1.json`: S06 `glitch` (shipped `cut`; it follows the title here), S09 `cut` (shipped `glitch`; it follows the fight). New: S18c_fight and W1_reception, `cut`. The rest match.

Holds against need:
- Title: the name settles at 1.8 s and holds 2.47 s against 1.96 s (4 words, glitch out).
- C4 2.20 s against 2.06 s (4 words, glitch in and out).
- S30 3.20 s against 2.20 s (the toast's first 5 words, plain cuts).
- S21 0.9 s and S14 1.2 s: picture beats, no text to read.

Picture notes:
- The fight's blow lands on the 6.362 hit, the strongest of the opening impacts, and its damage number on the frames after.
- S30 uses the main cut's whole window, so its timed settling mask (0 to 0.3 s) and fixed masks carry over unchanged.
- VO5's caption plate over S23, S28 and S30 (16:9 still at 13.33 s): it sits left of centre and below the toasts, which stay clear at top right.
- Voltage's 16:9 framing shows the game's own subtitle bar with her name, her cell and her line, so the line reads sound-off with no burned caption (as the main cut). In 9:16 and 1:1 it is burned, as the main cut.

Frame checks before the edit is locked: W1_reception has no talk icon up to 2.8; S09 shows the pick turning inside 6.4 to 7.167; S11 shows the door granting inside 5.9 to 6.7; S14 shows the scan inside 5.0 to 6.2; the title at `clip.in` 1.6 after the renderer change (first frame, frame 24, frame 54, last frame).

### Announcer cues

Captions: burned in all three aspects (`vo_captions` `{"16:9": true, "9:16": true, "1:1": true}`), for sound-off feeds.

| Cue | Clip | Start | End (span) | Speech end | Picture under it | Caption |
|---|---|---|---|---|---|---|
| VO5 | vo_VO5_r2.mp3 | 8.5333 | 15.1733 | 15.037 | C4, S23, S28, S30 | hidden on C4 (`onCard: "hide"`), burned from 10.733 |
| VO10 | vo_VO10.mp3 | 22.9333 | 29.030 | 28.977 | close | none (the close shows the name) |

VO5 starts on C4's first frame, so "Then log in" and the card arrive together, "Real machines" lands on the VM panel's glitch (about 10.4 to 10.8) and "Real hacking challenges" runs over the console and the key being accepted. Gap VO5 to VO10: 7.76 s.

### Clearance from character lines

| Cue | Character line before (ends) | Gap (s) | Character line after (starts) | Gap (s) |
|---|---|---|---|---|
| VO5 | none | | Voltage, S37 (15.507) | 0.334 on the span, 0.470 on speech |
| VO10 | Voltage, S37 (19.387) | 3.546 | none | |

Voltage's line runs 15.507 to 19.387 ("I didn't bring a bomb, agent. I brought a maintenance schedule."), 0.04 s after her shot starts and 0.047 s before it ends. Her shot's audio lead (0.1 s) starts at 15.367, 0.19 s after VO5's span; the lead is room tone, not speech.

### The cut in short

The agent steps into the keyhole and the name assembles; a checkpoint walk and a walk up to a reception desk on the quiet bars; a night guard throws a punch on the first big hit; a lock picked, a badge cloned; "Real VMs. / Real Hacking." with "Then log in. Real machines. Real hacking challenges." over the VM in the game, a console session and the archive key accepted; Voltage: "I didn't bring a bomb, agent. I brought a maintenance schedule."; a coded message and its key, a fingerprint scan; the close with the name and "Play now".

Beats carried, sound-off: spy story (title, the guard, Voltage named by the game's subtitle bar), puzzles and gadgets (S09, S11, S14), encryption (S21: a cipher, its key and the decode step; "decryption" in S30's toast), real VMs (C4, S23, S28, VO5's caption), flags in the story (S30), the USP (C4 and VO5). Left out against the main cut: the stakes lines, "Ten missions", help (C5, VO7, VO8), C7a and C7b, every villain but Voltage. The hospital and the plant are out: without VO1 they would be two unexplained 0.6 s flashes, and no stakes line follows to explain them.

### Truth notes

- Title: the Veo opening clip, entered later; the name as shipped.
- S06: m06 checkpoint walk. W1_reception: m01 reception, the agent walking to the receptionist. S18c_fight: m03, Terry Mott, the night guard, attacks the player when caught; a guard, not ENTROPY, and he sits well away from Voltage.
- S09, S11, S14, S21: minigames as in the main cut; S21 is a neutral sample in the decoding screen, no mission message, key or answer.
- C4 and VO5: every mission's VM flags are required in play; S23 is the m03 VM panel with the login note masked; S28 is a real console run with no flag, password or login in frame.
- S30: the m01 archive takes the key and Agent HaX confirms it; in m01 the key is a VM flag, so it follows the console in the order a player meets it.
- S37: Voltage (m04, Critical Mass), the main cut's window; no culprit or twist shown.
- VO10 and the close: the game's name; "Play now" on screen.

## 60 s cut

Length 58.800 s (1764 frames). Trailer time = track time minus 45.967. Music: `music.start` 45.967, `length` 58.8, `fade_in` 0.15, `fade_out` 0.6 (from 58.2, track 104.167): the close on the 96.769 lift, its curtain on the loudest bar, the end on the 104.768 drop, as the main cut.

### Rows

| # | In | Out | Frames | Join in | Lands on (track onset, strength) | Shot or card | Source window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 4.200 | 126 | cut | start | title `safetynet-open`, `clip.in` 1.6 | clip 1.6 to 3.9, then held | agent into the keyhole, the name from 0.8 to 1.8 | |
| 2 | 4.200 | 4.900 | 21 | glitch | 50.177 (0.98) | S06 checkpoint walk | | | |
| 3 | 4.900 | 5.767 | 26 | cut | beat 50.735 | W2_staffroom | 2.0333 to 2.9 | | |
| 4 | 5.767 | 6.367 | 18 | cut | 51.734 (0.50) | S01 hospital lobby on red alert | | | |
| 5 | 6.367 | 6.967 | 18 | cut | 52.338 (0.48) | S02 the plant in the dark | | | |
| 6 | 6.967 | 12.767 | 174 | cut | 52.941 (0.41) | S03 Netherton | 4.75 to 10.55 | | Netherton |
| 7 | 12.767 | 14.967 | 66 | glitch | 58.746 (0.64) | C1 | | Ten Missions / One Enemy | VO2 |
| 8 | 14.967 | 15.567 | 18 | glitch | 60.929 (0.69) | S09 lockpick | 6.4 to 7.0 | | VO2 |
| 9 | 15.567 | 16.367 | 24 | cut | 61.533 (1.14) | S11 badge emulate | 5.9 to 6.7 | | VO2 |
| 10 | 16.367 | 17.567 | 36 | cut | 62.346 (0.76) | S21 keyed cipher | 15.2 to 16.4 | coded text, key and decode step | VO2 ends |
| 11 | 17.567 | 19.767 | 66 | glitch | 63.530 (0.58) | C4 | | Real VMs. / Real Hacking. | VO5 |
| 12 | 19.767 | 20.367 | 18 | glitch | 65.736 (1.21) | S23 VM panel in the game | 9.5 to 10.1, login note masked | | VO5 |
| 13 | 20.367 | 20.967 | 18 | cut | 66.339 (1.02) | S25 console, settings made | 0.9 to 1.5 | | VO5 |
| 14 | 20.967 | 21.967 | 30 | cut | 66.920 (1.00) | S28 console session | 0.9 to 1.9 | | VO5 |
| 15 | 21.967 | 24.367 | 72 | cut | 67.918 (0.72) | S30 archive key accepted | 19.3 to 21.7 | Agent HaX's toast | VO5 ends |
| 16 | 24.367 | 26.767 | 72 | glitch | 70.333 (0.94) | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | |
| 17 | 26.767 | 29.967 | 96 | glitch | 72.725 (0.87) | S34 walkthrough | 8.0 to 11.2 | the m01 walkthrough in Hacktivity | VO8 |
| 18 | 29.967 | 31.567 | 48 | glitch | 75.929 (1.55) | C6 | | Meet / ENTROPY | |
| 19 | 31.567 | 32.167 | 18 | cut | 77.531 (1.18) | S36 withheld call | | | |
| 20 | 32.167 | 36.267 | 123 | cut | | S35 Ghost | | | Ghost |
| 21 | 36.267 | 37.567 | 39 | cut | 82.175 (0.66) in Ghost's tail | S14 biometric door | 5.0 to 6.3 | | Ghost's last words |
| 22 | 37.567 | 38.567 | 30 | cut | quiet passage | S15 keypad | 3.3 to 4.3 | | |
| 23 | 38.567 | 39.367 | 24 | cut | quiet passage | S12 dust brush | 15.0 to 15.8 | | |
| 24 | 39.367 | 40.000 | 19 | cut | quiet passage | S13 print match | 35.6 to 36.2333 | | |
| 25 | 40.000 | 43.600 | 108 | glitch | 85.983 (0.85) | C7a | | Real VMs and CTF / In a Spy Story | VO9 from 42.267 |
| 26 | 43.600 | 46.000 | 72 | cut | 89.582 (0.98) | C7b | | Nothing Else / Plays Like This | VO9 |
| 27 | 46.000 | 46.400 | 12 | glitch | 91.973 (1.10) | F1 briefcase flash | | | |
| 28 | 46.400 | 48.000 | 48 | cut | 92.368 (0.73) | S18c_fight | 101.9 to 103.5 | alert mark, the punch, "4" on the 93.576 hit (1.00) at 47.6 | |
| 29 | 48.000 | 48.767 | 23 | cut | 93.970 (0.85) | W1_reception | 2.0 to 2.7667 | | |
| 30 | 48.767 | 50.800 | 61 | cut | beat 94.735 | S41 lone agent | 0.3 to 2.3333 | | VO10 from 50.067 |
| 31 | 50.800 | 58.800 | 240 | glitch (preset) | 96.769 (lift) | close `hacktivity-close` | full 240 frames | game title above "Play now" | VO10 |

31 rows, 1764 frames: the title, 23 gameplay shots, 6 cards, the close. Joins needing overrides against `lth_game_v1.json`: S06 `glitch` (shipped `cut`), S01 `cut` (shipped `glitch`; it follows a walk here), S34 `glitch` (shipped `cut`; it follows C5). New: W2_staffroom, S18c_fight, W1_reception, `cut`. S41's window runs past the main cut's (0.3 to 1.136) to 2.333 inside its 3.8 s take; the still at 1.1 s is clean and the frame check below covers the rest.

Holds against need:
- Title: the name settles at 1.8 s and holds 2.40 s against 1.96 s.
- C1 2.20 s and C4 2.20 s against 2.06 s; C5 2.40 s against 2.06 s; C6 1.60 s against 1.28 s; S30 2.40 s against 2.30 s.
- C7a 3.60 s against 3.32 s (8 words, glitch in, plain cut out). C7b 2.40 s against 2.30 s (5 words, plain cut in, glitch out).

Picture notes:
- Ghost follows "Meet ENTROPY" with the withheld call as his lead-in, as in the main cut. His shot keeps its 0.85 s audio tail, which runs over the first 0.77 s of the biometric door; no announcer is near.
- The four minigames after Ghost (biometric, keypad, prints brushed, prints matched) fill the track's quiet passage and end on the 85.983 onset, where the USP cards start.
- The fight, the reception walk and the lone agent form the run to the close, the space the Architect had in the main cut. The guard's blow and its "4" land on the 93.576 hit.
- Captions as the main cut: none in 16:9, burned in 9:16 and 1:1.

Frame checks: S41 from 1.136 to 2.333 (the agent stays in frame, no toast or bubble); W1_reception to 2.767; S18c_fight from 101.9 (alert mark, both figures in the zoom 2 frame); S12 15.0 to 15.8 and S13 35.6 to 36.233 show brushing and matching; S15 3.3 to 4.3 shows no digits beyond the main cut's masked state; plus the 30 s cut's checks for S09, S11 and S14.

### Announcer cues

| Cue | Clip | Start | End (span) | Speech end | Picture under it | Caption (9:16 and 1:1; 16:9 none) |
|---|---|---|---|---|---|---|
| VO2 | vo_VO2.mp3 | 12.800 | 16.836 | 16.690 | C1, S09, S11, start of S21 | none (C1 shows the words) |
| VO5 | vo_VO5_r2.mp3 | 17.600 | 24.240 | 24.104 | C4, S23, S25, S28, S30 | hidden on C4, burned from 19.767 |
| VO8 | vo_VO8_r2.mp3 | 26.8333 | 29.753 | 29.666 | S34 | burned |
| VO9 | vo_VO9_r2.mp3 | 42.2667 | 45.9067 | 45.728 | C7a, then C7b from 43.6 | none (C7b shows the words) |
| VO10 | vo_VO10.mp3 | 50.0667 | 56.164 | 56.111 | S41, then the close | none |

Gaps between cues: 0.764, 2.593, 12.514, 4.160 s. VO9 is placed as in the main cut relative to its cards: "Nothing else plays" over C7a, C7b arriving on "like".

### Clearance from character lines

| Cue | Character line before (ends) | Gap (s) | Character line after (starts) | Gap (s) |
|---|---|---|---|---|
| VO2 | Netherton (12.495) | 0.305 | Ghost (32.257) | 15.42 |
| VO8 | Netherton (12.495) | 14.34 | Ghost (32.257) | 2.504 |
| VO9 | Ghost (37.037) | 5.23 | none | |
| VO10 | Ghost (37.037) | 13.03 | none | |

Character lines: Netherton 7.055 to 12.495 ("ENTROPY used to steal. Now they break the things people can't live without."), Ghost 32.257 to 37.037 ("Money is simply a means to hasten your inevitable end.").

### The cut in short

The agent into the keyhole and the name; a checkpoint walk and a hospital staff room; a hospital lobby on red alert and a plant in the dark, then Netherton: ENTROPY now breaks what people can't live without; "Ten Missions / One Enemy", voiced, over a lock picked, a badge cloned, a coded message and its key; "Real VMs. / Real Hacking." with "Then log in. Real machines. Real hacking challenges." over the VM in the game, two console runs and the archive key accepted; help and the walkthrough, "Walkthroughs for everyone."; "Meet ENTROPY" on the biggest hit, a withheld call, Ghost; a fingerprint door, a keypad, prints brushed and matched; "Real VMs and CTF / In a Spy Story", "Nothing Else / Plays Like This", voiced; the briefcase flash, the night guard's punch, a walk to reception, the lone agent; the name and "Play now".

Beats carried: spy story with stakes (S01, S02, Netherton, C6, Ghost, the guard), puzzles and gadgets (S09, S11, S14, S15, S12, S13), encryption (S21, S30's toast), real VMs (C4, VO5, S23, S25, S28), flags in the story (S30, C7a), help (C5, S34, VO8), the USP (C7a, C7b, VO9). Left out against the main cut: VO1, VO3, VO4, VO6, VO7, Voltage, the Architect, HaX's and Netherton's second stakes lines, C2 and C3, Terry's spoken line, Victoria, Irina, the phone and field guide.

### Truth notes

- S01, S02: m02 hospital lobby under red alert; m04 plant in the dark. Netherton's line (m04 briefing) follows at once and says what they are.
- W2_staffroom: m02 hospital staff room. S06, W1_reception, S18c_fight, S41: as the 30 s cut and the main cut (S41 is m07's generator hall).
- C1 and VO2: m01 to m10, ENTROPY throughout; rests on all ten missions being live when the cut goes out.
- C4, VO5, S23, S25, S28, S30: as the 30 s cut.
- C5, VO8, S34: NPC hints and the phone handler, the field guides, the published walkthroughs; S34 is the m01 walkthrough.
- S36 is a withheld-number call screen (from m07); no name, face or number shows. Ghost's line (m02) is from a call, so a call leading into it is true to how he speaks to the player.
- S14, S15, S12, S13: minigames as in the main cut, with its masks.
- C7a, C7b, VO9: the owner's wording, as shipped. VO10 and the close: the game's name.

## Choices made for this plan

- **Voltage in the 30 s, Ghost in the 60 s.** Voltage's shot is self-contained: 3.97 s with her whole line inside it, no audio tail and no lead-in, and the game's subtitle bar names her in 16:9, so she works sound-off without a card. She lands on the 15.464 hit straight after VO5 with 0.33 s to spare. Ghost needs his 0.85 s audio tail and the call as a lead-in (1.2 s more in all), which only the 60 s cut has room for, and there he keeps the main cut's "Meet ENTROPY", call, Ghost order. The Architect is out of the 60 s: one agent per cut, and the withheld call then leads only to Ghost.
- **Hospital and plant**: out of the 30 s (no stakes line to explain them); kept in the 60 s, where Netherton's line follows at once.
- **The guard fight**: Terry (m03), extended from the main cut's chase window to the blow, in both cuts and away from the villain shots.
- **Walks**: 30 s: S06 and W1_reception after the title. 60 s: S06 and W2_staffroom after the title, W1_reception and S41 before the close.

## Links to make before the build

In `video_out/lth_game/takes/` (the main tree's shared takes dir):
- `m01_t16_walk_sarah.trimmed.mkv` -> `~/video-takes-local/m01/takes/t16_walk_sarah.trimmed.mkv`
- `m02_t26_walk_room.trimmed.mkv` -> `~/video-takes-local/m02/takes/t26_walk_room.trimmed.mkv`

`m03_t17b_guard.trimmed.mkv` is already there. Stills for this plan were rendered from a scratch takes dir holding these links.

## Lines that need voicing

None.

## Open questions for the owner

1. **Title entry.** The cuts enter the opening clip at 1.6 s, as the agent's edge appears in the keyhole, and the name assembles from 0.8 s. Later (2.0 s, agent half in) is possible; earlier keeps more of the empty keyhole.
2. **30 s: no "Meet ENTROPY" card before Voltage.** Her name and cell are on the game's subtitle bar in 16:9. Adding the card (1.6 s) would cost the cipher and the fingerprint door at the end.
3. **The fight.** Terry's punch reads at zoom 2 in the stills. If it looks too small in motion, the m10 tunnel guard's charge is the alternative (a stronger fight, but m10 ground and a leftover take).

## Checks made on this plan

Run 28 Nov on scratch edit lists built from a draft of these rows that differed only in the reception walk and S41 windows (`lint-edit.mjs`: 30 s 14 shots, 29.53 s, 0 errors; 60 s 31 shots, 58.80 s, 0 errors), with 16:9 stills of the new shots and windows: frames chain with no gaps (886 and 1764), every cue start is a whole frame, every gap between cues is at least 0.3 s, every clearance above holds on the span and on speech, and every card's hold meets its reading need.
