# Script: SAFETYNET: Licence to Hack game trailer, 30 s and 60 s cuts

Status: plan, 27 Nov 2026. No edit list, render or TTS yet. Main cut: `lth-game-trailer-script.md` and `tools/video/edits/lth_game_v1.json` (104.767 s, owner verdict "Ship", V1 announcer). Recipe sections "30 s cut" and "60 s cut" in `docs/video/recipes/lth-game-trailer.md` point here. 16:9 first; 9:16 and 1:1 only after the owner's yes.

## Sources and rules

- Source of truth is the shipped edit list, not the main script, which predates rounds 2 to 4. Where they differ, the shipped list wins: Terry Mott (S18_terry, S18b_chase) in place of Kemal; Voltage's two sentences as one shot (S37, 3.95 s); the withheld call (S36) and Ghost's line (S35_ghost_line) after "Meet ENTROPY"; no Recruiter; C7b "Nothing Else / Plays Like This"; VO5 "Then log in. Real machines. Real hacking challenges."; VO9 "Nothing else plays like this."; no burned captions in 16:9 (shot captions and `vo_captions` off in 16:9; the 30 s cut turns announcer captions on there, see its cues); the close shows the pixel game title above "Play now" (`cta_title`), with no burned text line.
- Every shot is a main-cut shot id with the main cut's source window or a sub-window of it, so the integer framings, masks and audio settings carry over. Shots are named by their short id (S09, S20 and so on); the long ids are in the edit list. A sub-window is given only where it differs from the main cut.
- The rules of the main script hold: the announcer never talks over a character line and keeps at least 0.3 s clear of one on each side; at least 0.3 s between announcer cues; no answers, codes or flag values; no tool, exploit or technique names (decoding screens and console runs are described by what is on screen); UK English.
- Cards keep the main cut's text and look. Reading need is about 0.34 s a word plus 0.5 s, plus 0.1 s (3 frames) for each glitch join on the card's edges: the renderer centres a 6-frame glitch on the cut, so each side loses 3 frames. A plain cut costs nothing. The same rule is applied to the S30 toast, the one piece of in-game text a cut relies on.
- Joins: the join belongs to the shot it leads into. Cards glitch in and the shot after a card glitches in; shot to shot is a plain cut; the close preset glitches in. Each row table gives the join into the row.
- Music is Emerald Trigger, one continuous window per cut. Times are trailer seconds at 30 fps; "track" times are Emerald Trigger seconds. Onsets are re-measured for this plan with numpy spectral flux (strength as a fraction of the 99th-percentile flux) and agree with the recipe grid to within one analysis frame (0.023 s). A cut "on" an onset is on the nearest frame to it.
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

For autoplay feeds, watched sound-off, often for the first few seconds only. Length 29.533 s (886 frames). Music: Emerald Trigger from 0, as the owner asked, `music.start` 0, `length` 29.533, `fade_in` 0, `fade_out` 0.6 (from 28.933). The close lands on the 21.525 onset (the main cut's S08 in-point). The last frame meets the 29.536 hit, which the fade has already taken down, the same way the main cut ends on the 104.768 drop. The name is on screen from the title's reveal (2.4 to 3.4 s), and "First the hospitals. Then the power." is burned over the title in every aspect. The first USP card is up from 6.97 s, and the claim card comes after the proof.

Order: title, hospital, plant, the first USP card, the archive key accepted, four fast gameplay cuts on the stab run, the help card, the claim card, the close. The order runs claim, proof, help, claim, name, as in the main cut's second half.

### Rows

| # | In | Out | Frames | Join in | Lands on (track onset, strength) | Shot or card | Source sub-window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 5.767 | 173 | cut | start | title `safetynet-open` | 173 frames, as the main cut | keyhole reveal, the game's name | VO1, captioned |
| 2 | 5.767 | 6.367 | 18 | glitch | 5.759 first impact (0.93) | S01 hospital lobby on red alert | | | |
| 3 | 6.367 | 6.967 | 18 | cut | 6.362 (1.32) | S02 the plant in the dark | | | |
| 4 | 6.967 | 10.400 | 103 | glitch | 6.966 (1.01) | C7a | | Real VMs and CTF / In a Spy Story | |
| 5 | 10.400 | 12.867 | 74 | glitch | 10.374 bar (light lift, no onset) | S30 archive key accepted | 19.233 to 21.700 | Agent HaX's toast: ENTROPY archive decryption key confirmed | |
| 6 | 12.867 | 13.433 | 17 | cut | 12.864 (0.41, weak) | S09 lockpick | 6.400 to 6.967 | | |
| 7 | 13.433 | 14.167 | 22 | cut | 13.444 (0.71) | S11 badge emulate | 5.900 to 6.633 | | |
| 8 | 14.167 | 14.867 | 21 | cut | 14.164 (0.73) | S20 decoding screen | 9.500 to 10.200 (result lands at 9.65) | | |
| 9 | 14.867 | 15.467 | 18 | cut | 14.861 (0.44) | S28 console session | 1.200 to 1.800 (output on screen from 1.3) | | |
| 10 | 15.467 | 18.700 | 97 | glitch | 15.464 (1.01) | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | VO7 |
| 11 | 18.700 | 21.533 | 85 | glitch | 18.692 (0.87) | C7b | | Nothing Else / Plays Like This | VO9 |
| 12 | 21.533 | 29.533 | 240 | glitch (preset) | 21.525 (0.50) | close `hacktivity-close` | full 240 frames | game title above "Play now", red hex curtain | VO10 |

12 rows: the title, 7 gameplay shots, 3 cards, the close. Shot ids used: S01, S02, S30, S09, S11, S20, S28. The two weak landings are kept on purpose: rows 5 and 6 sit in the quiet passage of the track (8.8 to 12.2 has no onset above 0.31), where C7a needs its reading time and S30 needs the toast's.

Holds against need:
- C7a 3.433 s against 3.42 s (8 words, glitch in and out).
- S30 2.467 s against 2.30 s (the toast's 5 words, glitch in from C7a, plain cut out).
- C5 3.233 s against 2.06 s (4 words, glitch in and out). It holds longer than it needs so VO7 plays whole on it and ends before the claim card.
- C7b 2.833 s against 2.40 s (5 words, glitch in and out).
- The title stays at 173 frames so the cut out of it lands on the 5.759 impact, as in the main cut.

Picture notes:
- S01 and S02 are the main cut's windows and framings exactly; with VO1 just spoken and still on screen as a caption, they show the hospital and the power.
- S30 comes straight after "Real VMs and CTF / In a Spy Story": the game takes a key the player found and the handler confirms it, the first proof of the card. It starts at 19.233, after the toast has settled (by 18.8), so the main cut's timed mask (`from` 0 `to` 0.3) is dropped; the fixed masks stay.
- S09, S11, S20 and S28 are 0.57 to 0.73 s sub-windows inside each main window. All four are plain cuts, so no flash loses frames to a join; S20's result is on screen for 0.55 s.
- Take audio as the main cut for each shot (S01, S02, S20, S30 muted; the others at -6 dB). No character line plays in this cut.

Frame checks before the edit is locked:
- S11 shows the door granting inside 5.9 to 6.633. If not, slide the 0.733 s inside the main window (5.9 to 6.701).
- S09 shows the pick turning inside 6.4 to 6.967.
- S28's output is on screen by 1.3.
- S30 (19.233 to 21.7): only the toasts the main cut shows are visible, the HaX toast is readable throughout, and every fixed mask covers the sub-window.

### Announcer cues

Captions: this cut burns the announcer in all three aspects, 16:9 included, because it is made for sound-off feeds and the stakes line exists nowhere else on screen. In the edit list, `vo_captions` is `{"16:9": true, "9:16": true, "1:1": true}` (the shipped cut's `{"16:9": false}` is not carried over). In practice only VO1 burns: VO7 runs wholly on C5 (`onCard: "hide"`), and VO9 and VO10 keep `caption: false` because C7b and the close show their words.

| Cue | Clip | Start | End (measured) | Shipped span end | Picture under it | Caption |
|---|---|---|---|---|---|---|
| VO1 | vo_VO1.mp3 | 0.600 | 5.662 | 5.714 | title | burned in 16:9, 9:16 and 1:1, off before the title ends (5.767) |
| VO7 | vo_VO7_alt.mp3 | 15.480 | 18.640 | 18.660 | C5 | none (on a card, `onCard: "hide"`; "Stuck?" is on C5) |
| VO9 | vo_VO9_r2.mp3 | 18.967 | 22.428 | 22.607 | C7b, then the close from 21.533 | none (C7b shows the words) |
| VO10 | vo_VO10.mp3 | 22.920 | 28.964 | 29.017 | close | none (the close shows the name and "Play now") |

VO1's caption position (per-cue `caption_top`):
- 9:16 0.58 and 1:1 0.45, as the main cut. The title is the same preset and art, so the plate still sits between the keyhole and the SAFETYNET tag, clear of the name (checked on the main cut's 9:16 and 1:1 renders at 4.5 s).
- 16:9 0.69 (new). In 16:9 the name sits right of the keyhole, its lettering ending at about 0.63 of the height. The plate is two lines here (66 px type, 23 characters a line at 1920 wide), about 300 px tall, so 0.69 is the lowest top that fits above the bottom margin; the renderer's default 0.78 would lift it to the same place. It covers the foot of the keyhole, as the 9:16 plate does. Frame-check that it clears the "LICENCE TO HACK" lettering through the reveal and hold.

Gaps between cues, on the shipped spans: VO1 to VO7 9.77 s, VO7 to VO9 0.307 s, VO9 to VO10 0.313 s. On the measured speech: 0.327 s and 0.492 s.

Placement:
- VO7 starts 0.013 s after C5 comes up, so "Stuck?" and the card arrive together, and ends 0.04 s before the claim card.
- C7b cuts in on the 18.692 hit, 0.27 s before VO9's first word. The card's first line is "Nothing Else", so the card change lands on "Nothing", and the viewer reads the claim as it is spoken.
- VO9's last word, "this", straddles the cut to the close and ends 0.9 s into it, as the logo comes up.
- VO10 starts 1.39 s into the close and its speech ends 0.03 s into the 0.6 s music fade, 0.57 s before the end.

### Clearance from character lines

No character line plays in the 30 s cut, so no clearance applies. Sound-on, the cut is the announcer and the music. A voiced villain line (the Architect, S40) is the alternative opening in owner question 2.

### The cut in short

The title, with "First the hospitals. Then the power." heard and burned in; a hospital lobby on red alert and a plant in the dark on the first two hits; "Real VMs and CTF / In a Spy Story"; the archive key accepted and Agent HaX's confirmation; four fast cuts on the stab run: a lock picked, a badge cloned, a decoding screen, a console session answering; "Stuck? / Hints. Guides. / Walkthroughs." with "Stuck? Ask your handler."; "Nothing Else / Plays Like This", voiced; the close with the game's name and "Play now".

Beats carried, sound-off in every aspect: spy story with stakes (VO1's caption, S01, S02, C7a), puzzles and gadgets (S09, S11), encoding and encryption (S20, and the word "decryption" in S30's toast, readable for 2.4 s), real VMs and flags in the story (C7a, S30, S28), help (C5; VO7 sound-on), the USP (C7a, C7b; VO9 sound-on). No character appears or speaks. Left out against the main cut: "Ten missions", every character line, C2 to C4 and C6, the biometric door, the VM panel in the game, the help pictures (phone, field guide, walkthrough), the villains.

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

- Opening: the window starts on beat 2 of the 45.575 bar, 0.04 s after the 45.929 onset, so a 0.15 s fade-in takes the edge off. The title runs 173 frames, as the main cut, and cuts out at 5.767 on the 51.734 onset (0.50). The keyhole reveal (frames 72 to 102, 2.4 to 3.4 s) gets the 48.530 hit (one of the run's strongest) at 2.563, 5 frames into the reveal. The title plays over the 43.9 to 52.0 hit run, not near-silence, and its clip audio (-4 dB) will be heard less.
- Big hits: the hospital and plant on the 51.734 and 52.338 onsets, Netherton in on 52.941; Netherton's line on the smooth bars; C1 out and the gadget flashes on the hits from 60.929; C4 on 63.530; "Meet ENTROPY" on the strongest hit in the track (75.929, 1.00) at 29.966, the middle of the cut; the USP cards on the breakdown; the Architect on 92.334.
- End: the close at 50.816 on the 96.769 lift, its curtain over the loudest bar (101.568), the music out on the 104.768 drop with the 0.6 s fade: the signed-off end, frame for frame.
- From 29.966 to the end the cut is the main cut's tail with nothing changed except VO10, one frame later.

Rejected: the track from 0 (the 30 s cut's and the main cut's opening): the title would keep its near-silent intro, but the close would sit on the quiet bars 52 to 60, the cut would end on a fade, and "Meet ENTROPY" would lose the 75.929 hit. The best-scoring 60.8 s window (75.972 to 136.769) was also rejected: it opens on the biggest hit under the title, and the close would have to end mid-bar at 60 s.

### Rows

| # | In | Out | Frames | Lands on (track onset, strength) | Shot or card | Source sub-window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 5.767 | 173 | start | title `safetynet-open` | 173 frames, as the main cut | keyhole reveal, the game's name | VO1 |
| 2 | 5.767 | 6.367 | 18 | 51.734 (0.50) | S01 hospital lobby on red alert | | | |
| 3 | 6.367 | 6.967 | 18 | 52.338 (0.48) | S02 the plant in the dark | | | |
| 4 | 6.967 | 12.767 | 174 | 52.941 (0.41) | S03 Netherton | 4.750 to 10.550 | | Netherton |
| 5 | 12.767 | 14.967 | 66 | 58.746 (0.64) | C1 | | Ten Missions / One Enemy | VO2 |
| 6 | 14.967 | 15.567 | 18 | 60.929 (0.69) | S09 lockpick | 6.400 to 7.000 | | VO2 |
| 7 | 15.567 | 16.367 | 24 | 61.533 (1.14) | S11 badge emulate | 5.900 to 6.700 | | VO2 ends |
| 8 | 16.367 | 17.567 | 36 | 62.346 (0.76) | S20 decoding screen | 9.500 to 10.700, the main cut's whole window | | |
| 9 | 17.567 | 19.767 | 66 | 63.530 (0.58) | C4 | | Real VMs. / Real Hacking. | VO5 |
| 10 | 19.767 | 20.367 | 18 | 65.736 (1.21) | S23 VM panel in the game | 9.500 to 10.100, login note masked | | VO5 |
| 11 | 20.367 | 20.967 | 18 | 66.339 (1.02) | S25 console, settings made | 0.900 to 1.500 | | VO5 |
| 12 | 20.967 | 21.967 | 30 | 66.920 (1.00) | S28 console session | 0.900 to 1.900 (output on screen from 1.3) | | VO5 |
| 13 | 21.967 | 24.367 | 72 | 67.918 (0.72) | S30 archive key accepted | 19.300 to 21.700 | Agent HaX's toast: ENTROPY archive decryption key confirmed | VO5 ends 2.14 s in |
| 14 | 24.367 | 26.767 | 72 | 70.333 (0.94) | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | |
| 15 | 26.767 | 29.966 | 96 | 72.725 (0.87) | S34 walkthrough | 8.000 to 11.200 | the m01 walkthrough in Hacktivity | VO8 |
| 16 | 29.966 | 31.566 | 48 | 75.929 (1.00) | C6 | | Meet / ENTROPY | |
| 17 | 31.566 | 35.516 | 118.5 | 77.531 | S37 Voltage | | | Voltage |
| 18 | 35.516 | 36.116 | 18 | main cut | S36 withheld call | | | |
| 19 | 36.116 | 40.216 | 123 | main cut | S35 Ghost | | | Ghost |
| 20 | 40.216 | 42.983 | 83 | main cut | C7a | | Real VMs and CTF / In a Spy Story | Ghost's tail, VO9 |
| 21 | 42.983 | 45.983 | 90 | main cut | C7b, plain cut | | Nothing Else / Plays Like This | VO9 |
| 22 | 45.983 | 46.383 | 12 | 91.928 | F1 briefcase flash | | | |
| 23 | 46.383 | 49.983 | 108 | 92.334 | S40 the Architect | | | Architect |
| 24 | 49.983 | 50.816 | 25 | 95.933 | S41 lone agent | | | |
| 25 | 50.816 | 58.800 | 239.5 | 96.769 (bar) | close `hacktivity-close` | as the main cut | game title above "Play now" | VO10 |

25 rows: the title, 17 gameplay shots, 6 cards, the close. Shot ids used: S01, S02, S03, S09, S11, S20, S23, S25, S28, S30, S34, S37, S36, S35, F1, S40, S41. Rows 16 to 25 are the main cut's rows from 75.933, unchanged. Rows 17 and 25 keep the main cut's half frames (S37 is 3.95 s; the close preset is 240 frames trimmed by the edit's `length`, as the main cut's 104.767 is), so the rendered close shows 239 or 240 frames of its held last frame and the lint should expect it.

Fitting the hospital and plant: S01 and S02 (1.2 s) follow the title so VO1's hospitals and power are on screen. The front half makes room by running the title at 173 frames, S03 at 5.8 s, S28 at 1.0 s and S30 at 2.4 s, and by leaving out the biometric door; C1, C4 and C5 still get their full reading time and S20 its whole window.

Puzzles and encryption: the decoding screen (S20) runs the main cut's whole 1.2 s window, so the decoding screen holds long enough to read the input and the decoded result (about 1 s), and S30's toast names a "decryption key" for 2.4 s. A second decoding screen was not used: the three decoding takes share one screen layout and one framing, so two in a row read sound-off as a single screen jumping, not two puzzles.

Holds against need:
- C1 2.20 s against 2.06 s (4 words, glitch in and out); the same 2.2 s as the main cut.
- C4 2.20 s against 2.06 s; longer than the main cut's 1.93 s.
- C5 2.40 s against 2.06 s.
- S30 2.40 s against 2.30 s (the toast, plain cut in, glitch out to C5).
- C6, C7a and C7b as the main cut.

Picture notes:
- S01 and S02 are the main cut's windows and framings, as in the 30 s cut.
- S03 ends 0.27 s after Netherton's line (main cut: 0.57 s), before his next sentence.
- S09 is 0.6 s (6.4 to 7.0); S11 and S20 keep 0.8 s and 1.2 s.
- S28 starts at 0.9 so the output is on screen 0.4 s in and holds 0.6 s.
- S30 starts at 19.3, after the toast settles, so the timed settling mask is dropped; the fixed masks stay.
- S34 starts 1.2 s later than the main cut's window and ends at the same point (before the page's mission list).
- Take audio, masks and framings as the main cut for every shot.
- Captions as the main cut: burned in 9:16 and 1:1, none in 16:9 (`vo_captions` `{"16:9": false}`, shot captions off in 16:9). Unlike the 30 s cut, the 60 s cut is not mainly for sound-off feeds, and the main cut's 16:9 was passed this way.

Frame checks: S11 shows the door granting inside 5.9 to 6.7; S09 shows the pick turning inside 6.4 to 7.0; S25's 0.6 s shows a command going in; S28's output is on screen by 1.3; S30 (19.3 to 21.7): only the toasts the main cut shows are visible, the HaX toast is readable throughout, and every fixed mask covers the sub-window; S34 from 8.0 shows nothing beyond the getting-started stage.

### Announcer cues

| Cue | Clip | Start | End (measured) | Shipped span end | Picture under it | Caption (9:16 and 1:1; 16:9 none) |
|---|---|---|---|---|---|---|
| VO1 | vo_VO1.mp3 | 0.600 | 5.662 | 5.714 | title, then S01 and S02 straight after | burned, the main cut's per-cue `caption_top`, off before the title ends |
| VO2 | vo_VO2.mp3 | 12.800 | 16.690 | 16.836 | C1, then S09 and S11 | none (C1 shows the words) |
| VO5 | vo_VO5_r2.mp3 | 17.600 | 24.104 | 24.240 | C4, S23, S25, S28, then S30 | hidden on C4 (`onCard: "hide"`), burned from 19.767 |
| VO8 | vo_VO8_r2.mp3 | 26.833 | 29.666 | 29.753 | S34 walkthrough | burned |
| VO9 | vo_VO9_r2.mp3 | 41.633 | 45.094 | 45.273 | C7a, then C7b | none (C7b shows the words) |
| VO10 | vo_VO10.mp3 | 50.067 | 56.111 | 56.164 | S41 (0.08 s), then the close | none |

Gaps between cues, on the shipped spans: VO1 to VO2 7.09 s, VO2 to VO5 0.76 s, VO5 to VO8 2.59 s, VO8 to VO9 11.88 s, VO9 to VO10 4.79 s.

Placement: VO1 is heard over the title and the hospital and plant follow at once, as in the main cut. VO2 starts 0.03 s into C1, so card and voice say "Ten missions" together, and "One enemy" falls on the first two gadget flashes. VO5 starts 0.03 s into C4; "Real machines" begins about 1.83 s in, 0.34 s before the VM panel. VO8 starts 0.07 s into the walkthrough and ends 0.30 s before "Meet ENTROPY". VO9 is at the main cut's position. VO10 is one frame later than the main cut's (see Measured announcer clips).

### Clearance from character lines

| Cue | Character line before (ends) | Gap (s) | Character line after (starts) | Gap (s) |
|---|---|---|---|---|
| VO1 | none | | Netherton, S03 (7.055) | 1.34 |
| VO2 | Netherton, S03 (12.495) | 0.31 | Voltage, S37 (31.606) | 14.77 |
| VO5 | Netherton, S03 (12.495) | 5.11 | Voltage, S37 (31.606) | 7.37 |
| VO8 | Netherton, S03 (12.495) | 14.34 | Voltage, S37 (31.606) | 1.85 |
| VO9 | Ghost, S35 (40.986) | 0.65 | the Architect, S40 (46.508) | 1.24 |
| VO10 | the Architect, S40 (49.741) | 0.33 | none | |

Character lines (trailer clock): Netherton 7.055 to 12.495 ("ENTROPY used to steal. Now they break the things people can't live without."), Voltage 31.606 to 35.486 ("I didn't bring a bomb, agent. I brought a maintenance schedule."), Ghost 36.206 to 40.986 ("Money is simply a means to hasten your inevitable end.", running 0.77 s into C7a as in the main cut), the Architect 46.508 to 49.741 ("Four fires tonight, and only one of you."). Gaps after a cue are taken from its shipped span end, so every gap holds on both measures.

### The cut in short

The title on the hit run, with "First the hospitals. Then the power."; a hospital lobby on red alert and a plant in the dark; Netherton: ENTROPY now breaks what people can't live without; "Ten Missions / One Enemy", voiced; a lock picked, a badge cloned, a decoding screen held long enough to read; "Real VMs. / Real Hacking." with "Then log in. Real machines. Real hacking challenges." over the VM open in the game and two console runs; the archive key accepted and Agent HaX's confirmation; "Stuck? / Hints. Guides. / Walkthroughs." and the walkthrough, "Walkthroughs for everyone."; then the main cut's last half: "Meet ENTROPY" on the biggest hit, Voltage, the withheld call, Ghost, the two USP cards with "Nothing else plays like this.", the briefcase flash, the Architect, the lone agent, the name and "Play now".

Beats carried: spy story with stakes (VO1 with S01 and S02, Netherton, C6, Voltage, Ghost, the Architect), puzzles and gadgets (S09, S11), encoding and encryption (S20, and "decryption" in S30's toast), real VMs (C4, VO5, S23, S25, S28), flags in the story (S30, C7a), help (C5, S34, VO8), the USP (C7a, C7b, VO9). Left out against the main cut: the biometric door, the ransom screen, the location flashes, HaX's and Netherton's second stakes lines, C2 and C3, Terry and the chase, two of the three decoding screens, three console runs, Victoria, the phone and field guide, Irina, and VO3, VO4, VO6 and VO7. VO6 ("Every flag moves the story.") would have to sit over C5 and the walkthrough, where its words fight the picture, so the cue set is VO2, VO5 and VO8.

### Truth notes

- VO1, S01, S02: as the 30 s cut.
- S03 Netherton: m04 briefing, used in the m04 trailer.
- C1 and VO2 "Ten missions. One enemy.": m01 to m10, ENTROPY throughout. Rests on all ten missions being live on the day the cut goes out (main recipe Q7).
- S20: a neutral sample decoded in the game's decoding screen; no mission answer.
- C4 and VO5 "Real VMs. Real hacking." and "Real machines. Real hacking challenges.": every mission's VM flags are required in play; the console shots are cut from real runs with no flag, password or login in frame.
- S30: as the 30 s cut.
- C5: as the 30 s cut. VO8 "Walkthroughs for everyone": all ten mission walkthroughs are published and linked; S34 is the m01 one.
- C6, Voltage (m04), Ghost (m02), the Architect (m07): the main cut's lines and windows; no culprit or twist is shown.
- C7a, C7b and VO9: as the 30 s cut.
- VO10 and the close: as the 30 s cut.

## Lines that need voicing

None. Both cuts use only the ten final clips.

## Open questions for the owner

1. **60 s music window.** Your "from its start" request was for the 30 s cut, which keeps it. For the 60 s cut we recommend a different window. (a) Recommended: track 45.967 to 104.767, so the 60 s cut ends exactly as the main cut (the close on the lift, the curtain on the loudest bar, the button end) and "Meet ENTROPY" keeps the biggest hit in the track; the title plays over a run of hits rather than the quiet intro. (b) The track from 0, like the 30 s cut and the main cut: the same quiet opening, but the close would sit on quiet bars, end on a fade, and lose the biggest hit.
2. **30 s opening after the title.** (a) Recommended: the hospital lobby on red alert and the power plant in the dark, 0.6 s each, right after "First the hospitals. Then the power.", so the line is shown as well as heard and captioned. No character appears or speaks in the cut; the spy story is carried by VO1, the two places and "Real VMs and CTF / In a Spy Story". (b) The Architect, "Four fires tonight, and only one of you." (S40, 3.6 s, voiced and captioned) in their place: a villain face and voice, but the first USP card moves from 7.0 s to about 9.4 s, and the 2.4 s extra comes out of the gameplay run, which drops the lockpick, the badge and the decoding screen.

Both cuts end on a hit just short of the round number (29.533 s, 58.800 s), so neither runs over a platform's 30 s or 60 s limit. The 30 s cut is reviewed in 16:9 first, as for the main cut, with VO1 burned in; 9:16 and 1:1 follow after the owner's yes.
