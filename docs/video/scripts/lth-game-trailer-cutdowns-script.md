# Script: SAFETYNET: Licence to Hack game trailer, 30 s and 60 s cuts

Status: plan, 27 Nov 2026. No edit list, render or TTS yet. Main cut: `lth-game-trailer-script.md` and `tools/video/edits/lth_game_v1.json` (104.767 s, owner verdict "Ship", V1 announcer). Recipe sections "30 s cut" and "60 s cut" in `docs/video/recipes/lth-game-trailer.md` point here. 16:9 first; 9:16 and 1:1 only after the owner's yes.

## Sources and rules

- Source of truth is the shipped edit list, not the main script, which predates rounds 2 to 4. Where they differ, the shipped list wins: Terry Mott (S18_terry, S18b_chase) in place of Kemal; Voltage's two sentences as one shot (S37, 3.95 s); the withheld call (S36) and Ghost's line (S35_ghost_line) after "Meet ENTROPY"; no Recruiter; C7b "Nothing Else / Plays Like This"; VO5 "Then log in. Real machines. Real hacking challenges."; VO9 "Nothing else plays like this."; no burned captions in 16:9 (shot captions and `vo_captions` off in 16:9); the close shows the pixel game title above "Play now" (`cta_title`), with no burned text line.
- Every shot is a main-cut shot id with the main cut's source window or a sub-window of it, so the integer framings, masks and audio settings carry over. Shots are named by their short id (S09, S20 and so on); the long ids are in the edit list. A sub-window is given only where it differs from the main cut.
- The rules of the main script hold: the announcer never talks over a character line and keeps at least 0.3 s clear of one on each side; at least 0.3 s between announcer cues; no answers, codes or flag values; no tool, exploit or technique names (decoding screens and console runs are described by what is on screen); UK English.
- Cards keep the main cut's text and look. Reading need is about 0.34 s a word plus 0.5 s, plus about 0.17 s (5 frames) for each glitch join. C7a to C7b is a plain cut, so the pair loses one join each.
- Music is Emerald Trigger, one continuous window per cut. Times are trailer seconds at 30 fps; "track" times are Emerald Trigger seconds. Onsets are from the recipe grid, re-measured for this plan with the same numpy spectral flux (they match the recipe's to 0.01 s).
- No new VO is needed for either cut. Only the ten final clips are used.

## Measured announcer clips

Measured 27 Nov from `video_out/lth_game/takes/`: speech start to speech end, where speech is louder than 45 dB below the clip's peak (10 ms RMS). No clip has lead silence. The shipped edit's `end` values for the three re-voices are padded by 0.09 to 0.18 s; cues here are placed on the measured length.

| Cue | Clip | Text | Measured speech (s) | Shipped edit span (s) |
|---|---|---|---|---|
| VO1 | vo_VO1.mp3 | First the hospitals. Then the power. | 5.062 | 5.114 |
| VO2 | vo_VO2.mp3 | Ten missions. One enemy. | 3.890 | 4.036 |
| VO3 | vo_VO3.mp3 | Pick the locks. Clone the badges. Don't get caught. | 6.875 | 6.927 |
| VO4 | vo_VO4.mp3 | Decode the messages. Break the ciphers. | 4.646 | 4.667 |
| VO5 | vo_VO5_r2.mp3 | Then log in. Real machines. Real hacking challenges. | 6.504 | 6.640 |
| VO6 | vo_VO6.mp3 | Every flag moves the story. | 3.960 | 3.969 |
| VO7 | vo_VO7_alt.mp3 | Stuck? Ask your handler. | 3.160 | 3.180 |
| VO8 | vo_VO8_r2.mp3 | Walkthroughs for everyone. | 2.833 | 2.920 |
| VO9 | vo_VO9_r2.mp3 | Nothing else plays like this. | 3.461 | 3.640 |
| VO10 | vo_VO10.mp3 | SAFETYNET: Licence to Hack. Play now. | 6.044 | 6.097 |

Where a cue sits next to a character line, the clearance also holds on the shipped span, except where the table says otherwise.

One thing found in the shipped cut, for the record: S40 starts at 92.350 in the edit (92.334 in the recipe), so the Architect's line ends at 95.708 and VO10 at 96.000 is 0.292 s after it, 8 ms under the 0.3 s rule. Inaudible, and the main cut is signed off, so it is left alone. The 60 s cut, which reuses that stretch, starts VO10 one frame later.

## 30 s cut

For autoplay feeds, watched sound-off, often for the first few seconds only. Length 29.533 s (886 frames). Music: Emerald Trigger from 0, as the owner asked, `music.start` 0, `length` 29.533, `fade_in` 0, `fade_out` 0.6 (from 28.933). The close lands on the 21.525 onset (the main cut's S08 in-point) and the music ends on the 29.536 hit (1.15), so the cut stops on a hit as the main cut does, 0.47 s short of 30. The name is on screen from the title's reveal (2.4 to 3.4 s); the USP is on screen from 6.97 s and holds to 13.47 s.

### Rows

| # | In | Out | Frames | Lands on (track onset) | Shot or card | Source sub-window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 5.767 | 173 | start | title `safetynet-open` | 173 frames, as the main cut | keyhole reveal, the game's name | VO1 |
| 2 | 5.767 | 6.367 | 18 | 5.759 first impact | S01 hospital lobby on red alert | | | |
| 3 | 6.367 | 6.967 | 18 | 6.362 | S02 the plant in the dark | | | |
| 4 | 6.967 | 10.367 | 102 | 6.978 | C7a | | Real VMs and CTF / In a Spy Story | VO9 starts |
| 5 | 10.367 | 13.467 | 93 | 10.374 (bar, lift) | C7b, plain cut from C7a | | Nothing Else / Plays Like This | VO9 ends |
| 6 | 13.467 | 14.167 | 21 | 13.444 | S09 lockpick | 6.400 to 7.100 | | |
| 7 | 14.167 | 14.867 | 21 | 14.153 | S11 badge emulate | 5.900 to 6.600 | | |
| 8 | 14.867 | 15.467 | 18 | 14.872 | S14 biometric door | 5.000 to 5.600 | | |
| 9 | 15.467 | 16.067 | 18 | 15.464 | S20 decoding screen | 9.500 to 10.100 (result lands at 9.65) | | |
| 10 | 16.067 | 16.700 | 19 | 16.080 | S23 VM panel in the game | 9.500 to 10.133, login note masked | | |
| 11 | 16.700 | 17.400 | 21 | 16.684 | S28 console session | 1.000 to 1.700 (output lands 0.3 s in) | | |
| 12 | 17.400 | 19.333 | 58 | 17.392 | S30 archive key accepted | 19.700 to 21.633 | Agent HaX's toast: ENTROPY archive decryption key confirmed | |
| 13 | 19.333 | 21.533 | 66 | 19.319 | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | VO7 |
| 14 | 21.533 | 29.533 | 240 | 21.525 | close `hacktivity-close` | full 240 frames | game title above "Play now", red hex curtain | VO7 tail, VO10 |

14 rows: the title, 9 gameplay shots, 3 cards, the close. Shot ids used: S01, S02, S09, S11, S14, S20, S23, S28, S30.

Card holds: C7a 3.40 s against a need of 3.34 s (8 words, one glitch join in, plain cut out); C7b 3.10 s against 3.01 s (7 words, plain cut in, one join out); C5 2.20 s against 2.20 s (4 words, two joins). The title stays at 173 frames so the cut out of it lands on the 5.759 impact, as in the main cut.

Picture notes:
- S01 and S02 are the main cut's windows and framings exactly; with VO1 just spoken, they show the hospital and the power.
- S09, S11, S14 and S20 are 0.6 to 0.7 s sub-windows from the front of each main window; frame checks below.
- S30 starts at 19.7, after the toast has settled (it settles by 18.8), so the main cut's timed mask (`from` 0 `to` 0.3, the settling toast) is dropped; the four fixed masks stay.
- Take audio as the main cut for each shot (S01, S02, S20, S23, S30 muted; the others at -6 dB). No character line plays in this cut.

Frame checks before the edit is locked: S11 shows the door granting inside 5.9 to 6.6 (if not, slide the 0.7 s inside the main window 5.9 to 6.701); S14 shows the reader working inside 5.0 to 5.6; S28's output is on screen by 1.3; S30's toast is readable for the whole 1.93 s and no other toast shows.

### Announcer cues

| Cue | Clip | Start | End | Measured length (s) | Picture under it | Caption (9:16 and 1:1; 16:9 has none, as the main cut) |
|---|---|---|---|---|---|---|
| VO1 | vo_VO1.mp3 | 0.600 | 5.662 | 5.062 | title | burned, lifted clear of the title art (the main cut's per-cue `caption_top`), clamped to the title's end |
| VO9 | vo_VO9_r2.mp3 | 8.384 | 11.845 | 3.461 | C7a, then C7b from 10.367 | none (C7b shows the words) |
| VO7 | vo_VO7_alt.mp3 | 19.400 | 22.560 | 3.160 | C5, then the close's first second | none ("Stuck?" is on C5; the rest is heard only) |
| VO10 | vo_VO10.mp3 | 22.867 | 28.911 | 6.044 | close | none (the close shows the name and "Play now") |

Gaps between cues: VO1 to VO9 2.72 s, VO9 to VO7 7.56 s, VO7 to VO10 0.31 s (0.29 s on VO7's shipped span; its measured speech ends at 22.560). VO9 starts 1.42 s into C7a, the main cut's offset, so "plays like this" lands on C7b. VO7 starts 0.07 s after C5 comes up, so "Stuck?" and the card arrive together, and runs 1.03 s into the close. VO10 ends 0.02 s before the music fade starts and 0.62 s before the end.

### Clearance from character lines

No character line plays in the 30 s cut, so no clearance applies. Sound-on, the cut is the announcer and the music. A voiced villain line (the Architect, S40) was in the 25 Nov plan; it does not fit with the hospital and plant flashes (owner question 2).

### The cut in short

The title, with "First the hospitals. Then the power."; a hospital lobby on red alert and a plant in the dark on the first two hits; "Real VMs and CTF / In a Spy Story" and "Nothing Else / Plays Like This", voiced; seven fast cuts on the stab run: a lock picked, a badge cloned, a biometric door, a decoding screen, the VM open in the game, a console session answering, the archive key accepted and Agent HaX's confirmation; "Stuck? / Hints. Guides. / Walkthroughs." with "Stuck? Ask your handler."; the close with the game's name and "Play now".

Beats carried: spy story with stakes (VO1, S01, S02, C7a), puzzles and gadgets (S09, S11, S14), encoding and encryption (S20), real VMs and flags in the story (S23, S28, S30, C7a), help (C5, VO7), the USP (C7a, C7b, VO9). Left out against the main cut: "Ten missions", every character line, C2 to C4 and C6, the help pictures (phone, field guide, walkthrough), the villains.

### Truth notes

- VO1: hospitals are m02 and m03, the power grid m04 and m07 (as the main script).
- S01, S02: m02 hospital lobby under red alert; m04 plant in the dark.
- C7a "Real VMs and CTF / In a Spy Story": every mission m01 to m10 has VMs, and their flags are required in play.
- C7b and VO9 "Nothing else plays like this": the owner's round 2 wording, as shipped.
- S30: the m01 archive takes the key and Agent HaX confirms it; the story reacts to a flag.
- C5 "Hints. Guides. Walkthroughs.": NPC hints and the phone handler, the SAFETYNET field guides, the published walkthroughs (all ten linked).
- VO7 "Ask your handler": the phone handler answers and sends field guides on request (S31 in the main cut).
- VO10 and the close: the game's name; "Play now" is on screen.

## 60 s cut

Length 58.800 s (1764 frames), ending on the same 104.768 drop as the main cut. Trailer time = track time minus 45.967.

### Music window

`music.start` 45.967 (frame 1379 of the main cut, so main-cut frames map one to one), `length` 58.800, `fade_in` 0.15, `fade_out` 0.6 (from 58.200, track 104.167, as the main cut).

- Opening: the window starts on beat 2 of the 45.575 bar, 0.04 s after the 45.929 onset, so a 0.15 s fade-in takes the edge off. The title runs at the preset's own 180 frames (no override) and cuts out at 6.000 on the 51.972 bar. The keyhole reveal (frames 72 to 102, 2.4 to 3.4 s) gets the 48.530 hit (one of the run's strongest) at 2.563, 5 frames into the reveal. The title plays over the 43.9 to 52.0 hit run, not near-silence, and its clip audio (-4 dB) will be heard less.
- Big hits: Netherton's line sits on the five smooth bars (51.97 to 59.93); the gadget and code flashes on the 0.8 s hits from 59.931; C4 on 63.135; "Meet ENTROPY" on the strongest hit in the track (75.929, 1.00) at 29.966, the middle of the cut; the USP cards on the breakdown; the Architect on 92.334.
- End: the close at 50.816 on the 96.769 lift, its curtain over the loudest bar (101.568), the music out on the 104.768 drop with the 0.6 s fade: the signed-off end, frame for frame.
- From 29.966 to the end the cut is the main cut's tail with nothing changed except VO10, one frame later.

Rejected: the track from 0 (the 30 s cut's and the main cut's opening): the title would keep its near-silent intro, but the close would sit on the quiet bars 52 to 60, the cut would end on a fade, and "Meet ENTROPY" would lose the 75.929 hit. The best-scoring 60.8 s window (75.972 to 136.769) was also rejected: it opens on the biggest hit under the title, and the close would have to end mid-bar at 60 s.

### Rows

| # | In | Out | Frames | Lands on (track onset) | Shot or card | Source sub-window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 6.000 | 180 | start | title `safetynet-open` | preset length 180 (main: 173) | keyhole reveal, the game's name | VO1 |
| 2 | 6.000 | 11.966 | 179 | 51.972 (bar) | S03 Netherton | 4.750 to 10.717 | | Netherton |
| 3 | 11.966 | 13.966 | 60 | 57.934 | C1 | | Ten Missions / One Enemy | VO2 |
| 4 | 13.966 | 14.766 | 24 | 59.931 | S09 lockpick | 6.400 to 7.200 | | VO2 ends |
| 5 | 14.766 | 15.566 | 24 | 60.732 | S11 badge emulate | 5.900 to 6.700 | | |
| 6 | 15.566 | 16.366 | 24 | 61.533 | S14 biometric door | 5.000 to 5.800 | | |
| 7 | 16.366 | 17.166 | 24 | 62.334 | S20 decoding screen | 9.500 to 10.300 | | |
| 8 | 17.166 | 19.166 | 60 | 63.135 | C4 | | Real VMs. / Real Hacking. | VO5 |
| 9 | 19.166 | 19.766 | 18 | 65.132 | S23 VM panel in the game | 9.500 to 10.100, login note masked | | VO5 |
| 10 | 19.766 | 20.366 | 18 | 65.736 | S25 console, settings made | 0.900 to 1.500 | | VO5 |
| 11 | 20.366 | 21.966 | 48 | 66.328 | S28 console session | 0.400 to 2.000 (output lands 0.9 s in) | | VO5 |
| 12 | 21.966 | 24.566 | 78 | 67.930 | S30 archive key accepted | 19.100 to 21.700 | Agent HaX's toast | VO5 ends 1.77 s in |
| 13 | 24.566 | 26.766 | 66 | 70.531 | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | |
| 14 | 26.766 | 29.966 | 96 | 72.737 | S34 walkthrough | 8.000 to 11.200 | the m01 walkthrough in Hacktivity | VO8 |
| 15 | 29.966 | 31.566 | 48 | 75.929 (1.00) | C6 | | Meet / ENTROPY | |
| 16 | 31.566 | 35.516 | 118.5 | 77.531 | S37 Voltage | | | Voltage |
| 17 | 35.516 | 36.116 | 18 | main cut | S36 withheld call | | | |
| 18 | 36.116 | 40.216 | 123 | main cut | S35 Ghost | | | Ghost |
| 19 | 40.216 | 42.983 | 83 | main cut | C7a | | Real VMs and CTF / In a Spy Story | Ghost's tail, VO9 |
| 20 | 42.983 | 45.983 | 90 | main cut | C7b, plain cut | | Nothing Else / Plays Like This | VO9 |
| 21 | 45.983 | 46.383 | 12 | 91.928 | F1 briefcase flash | | | |
| 22 | 46.383 | 49.983 | 108 | 92.334 | S40 the Architect | | | Architect |
| 23 | 49.983 | 50.816 | 25 | 95.933 | S41 lone agent | | | |
| 24 | 50.816 | 58.800 | 239.5 | 96.769 (bar) | close `hacktivity-close` | as the main cut | game title above "Play now" | VO10 |

24 rows: the title, 15 gameplay shots, 7 cards, the close. Shot ids used: S03, S09, S11, S14, S20, S23, S25, S28, S30, S34, S37, S36, S35, F1, S40, S41. Rows 15 to 24 are the main cut's rows from 75.933, unchanged (the half-frame durations are the main cut's own).

Card holds: C1 2.00 s against 2.19 s (accepted: VO2 says the same words at the same time, as in the main cut); C4 2.00 s against 2.19 s (longer than the main cut's 1.93 s, which the owner passed); C5 2.20 s against 2.20 s; C6, C7a and C7b as the main cut.

Picture notes:
- S03 ends 0.44 s after Netherton's line (main cut: 0.57 s), before his next sentence.
- S30 starts at 19.1, after the toast settles, so the timed settling mask is dropped; the fixed masks stay.
- S34 starts 1.2 s later than the main cut's window and ends at the same point (before the page's mission list).
- Take audio, masks and framings as the main cut for every shot.

Frame checks: as for the 30 s cut (S11, S14, S28, S30); S25's 0.6 s shows a command going in; S34 from 8.0 shows nothing beyond the getting-started stage.

### Announcer cues

| Cue | Clip | Start | End | Measured length (s) | Picture under it | Caption (9:16 and 1:1; 16:9 none) |
|---|---|---|---|---|---|---|
| VO1 | vo_VO1.mp3 | 0.600 | 5.662 | 5.062 | title | burned, lifted clear of the title art, clamped to 6.000 |
| VO2 | vo_VO2.mp3 | 11.967 | 15.857 | 3.890 | C1, then S09 and S11 | none (C1 shows the words) |
| VO5 | vo_VO5_r2.mp3 | 17.233 | 23.737 | 6.504 | C4, S23, S25, S28, then S30 | hidden on C4 (`onCard: "hide"`), burned from 19.166 |
| VO8 | vo_VO8_r2.mp3 | 26.833 | 29.666 | 2.833 | S34 walkthrough | burned |
| VO9 | vo_VO9_r2.mp3 | 41.633 | 45.094 | 3.461 | C7a, then C7b | none (C7b shows the words) |
| VO10 | vo_VO10.mp3 | 50.067 | 56.111 | 6.044 | S41 (0.08 s), then the close | none |

Gaps between cues: VO1 to VO2 6.31 s, VO2 to VO5 1.38 s, VO5 to VO8 3.10 s, VO8 to VO9 11.97 s, VO9 to VO10 4.97 s. VO2 starts with C1, so card and voice say "Ten missions" together; "One enemy" falls on the first two gadget flashes. VO5 starts 0.07 s into C4, the main cut's offset. VO8 starts 0.07 s into the walkthrough and ends 0.30 s before "Meet ENTROPY". VO9 is at the main cut's position. VO10 is one frame later than the main cut's (see Measured announcer clips).

### Clearance from character lines

| Cue | Character line before (ends) | Gap (s) | Character line after (starts) | Gap (s) |
|---|---|---|---|---|
| VO1 | none | | Netherton, S03 (6.088) | 0.43 |
| VO2 | Netherton, S03 (11.528) | 0.44 | Voltage, S37 (31.606) | 15.75 |
| VO5 | Netherton, S03 (11.528) | 5.71 | Voltage, S37 (31.606) | 7.87 |
| VO8 | Netherton, S03 (11.528) | 15.31 | Voltage, S37 (31.606) | 1.94 |
| VO9 | Ghost, S35 (40.986) | 0.65 | the Architect, S40 (46.508) | 1.41 |
| VO10 | the Architect, S40 (49.741) | 0.33 | none | |

Character lines (trailer clock): Netherton 6.088 to 11.528 ("ENTROPY used to steal. Now they break the things people can't live without."), Voltage 31.606 to 35.486 ("I didn't bring a bomb, agent. I brought a maintenance schedule."), Ghost 36.206 to 40.986 ("Money is simply a means to hasten your inevitable end.", running 0.77 s into C7a as in the main cut), the Architect 46.508 to 49.741 ("Four fires tonight, and only one of you."). Every gap also holds on the shipped spans of the clips.

### The cut in short

The title on the hit run, with "First the hospitals. Then the power."; Netherton: ENTROPY now breaks what people can't live without; "Ten Missions / One Enemy", voiced; a lock picked, a badge cloned, a biometric door, a decoding screen; "Real VMs. / Real Hacking." with "Then log in. Real machines. Real hacking challenges." over the VM open in the game and two console runs; the archive key accepted and Agent HaX's confirmation; "Stuck? / Hints. Guides. / Walkthroughs." and the walkthrough, "Walkthroughs for everyone."; then the main cut's last half: "Meet ENTROPY" on the biggest hit, Voltage, the withheld call, Ghost, the two USP cards with "Nothing else plays like this.", the briefcase flash, the Architect, the lone agent, the name and "Play now".

Beats carried: spy story with stakes (VO1, Netherton, C6, Voltage, Ghost, the Architect), puzzles and gadgets (S09, S11, S14), encoding and encryption (S20), real VMs (C4, VO5, S23, S25, S28), flags in the story (S30, C7a), help (C5, S34, VO8), the USP (C7a, C7b, VO9). Left out against the main cut: the hospital and plant flashes, the ransom screen, the location flashes, HaX's and Netherton's second stakes lines, C2 and C3, Terry and the chase, the third decoding screen, three console runs, Victoria, the phone and field guide, Irina, and VO3, VO4, VO6 and VO7.

### Truth notes

- VO1: as the 30 s cut.
- S03 Netherton: m04 briefing, used in the m04 trailer.
- C1 and VO2 "Ten missions. One enemy.": m01 to m10, ENTROPY throughout. Rests on all ten missions being live on the day the cut goes out (main recipe Q7).
- C4 and VO5 "Real VMs. Real hacking." and "Real machines. Real hacking challenges.": every mission's VM flags are required in play; the console shots are cut from real runs with no flag, password or login in frame.
- S30: as the 30 s cut.
- C5: as the 30 s cut. VO8 "Walkthroughs for everyone": all ten mission walkthroughs are published and linked; S34 is the m01 one.
- C6, Voltage (m04), Ghost (m02), the Architect (m07): the main cut's lines and windows; no culprit or twist is shown.
- C7a, C7b and VO9: as the 30 s cut.
- VO10 and the close: as the 30 s cut.

## Lines that need voicing

None. Both cuts use only the ten final clips. VO6 ("Every flag moves the story.") and VO7 do not fit the 60 s cut's front half next to VO2, VO5 and VO8 (question 3); a shorter flags line could, but nothing in the plan needs one.

## Open questions for the owner

1. **60 s music window.** (a) Recommended: track 45.967 to 104.767, so the 60 s cut ends exactly as the main cut (the close on the lift, the curtain on the loudest bar, the button end) and "Meet ENTROPY" keeps the biggest hit; the title plays over a hit run rather than its quiet intro. (b) The track from 0, like the 30 s cut and the main cut: the same opening, but a quieter close that ends on a fade, and no biggest hit.
2. **30 s opening after the title.** (a) Recommended: the hospital and plant flashes (1.2 s), which show what VO1 says and put gameplay between the title and the USP cards; no character voice. (b) The Architect's line (3.4 s, the 25 Nov plan): a villain voice for sound-on viewers, but it pushes the USP cards to 9.1 s and costs the biometric door, the decoding screen and the VM panel.
3. **60 s announcer cues.** (a) Recommended: VO2, VO5 and VO8 (scope, real machines, walkthroughs) between Netherton and "Meet ENTROPY". (b) VO5 and VO6 ("Every flag moves the story."), with VO2 and VO8 cut and the flag beat voiced; C1 and C5 then carry scope and help in text only.
4. **Captions for the sound-off 30 s.** (a) Recommended: keep 16:9 caption-free, as the main cut; the title and cards carry the name, the USP and the help, and the 30 s cut has no character line. (b) Burn VO1's caption in 16:9 for this cut only, so a sound-off viewer reads "First the hospitals. Then the power." over the title.

Both cuts end on a hit just short of the round number (29.533 s, 58.800 s), so neither runs over a platform's 30 s or 60 s limit.
