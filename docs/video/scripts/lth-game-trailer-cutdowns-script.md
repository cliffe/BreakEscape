# Script: SAFETYNET: Licence to Hack game trailer, 30 s and 60 s cuts

Status: plan, 27 Nov 2026, R3 minors applied. Edit lists built (`tools/video/edits/lth_game_30_v3.json`, `lth_game_60_v1.json`, 16:9, linted, stills only); no render or TTS yet. Main cut: `lth-game-trailer-script.md` and `tools/video/edits/lth_game_v1.json` (104.767 s, owner verdict "Ship", V1 announcer). Recipe sections "30 s cut" and "60 s cut" in `docs/video/recipes/lth-game-trailer.md` point here. 16:9 first; 9:16 and 1:1 only after the owner's yes.

## Sources and rules

- Source of truth is the shipped edit list, not the main script, which predates rounds 2 to 4. Where they differ, the shipped list wins: Terry Mott (S18_terry, S18b_chase) in place of Kemal; Voltage's two sentences as one shot (S37, 3.95 s); the withheld call (S36) and Ghost's line (S35_ghost_line) after "Meet ENTROPY"; no Recruiter; C7b "Nothing Else / Plays Like This"; VO5 "Then log in. Real machines. Real hacking challenges."; VO9 "Nothing else plays like this."; no burned captions in 16:9 (shot captions and `vo_captions` off in 16:9; the 30 s cut turns announcer captions on there, see its cues); the close shows the pixel game title above "Play now" (`cta_title`), with no burned text line.
- Every shot is a main-cut shot id with the main cut's source window or a sub-window of it, so the integer framings, masks and audio settings carry over. Shots are named by their short id (S09, S20 and so on); the long ids are in the edit list. A sub-window is given only where it differs from the main cut.
- The decoding screens (S20, S21, S22) share one take and one framing. In 16:9 the framing is on the recipe pane and the input pane: the coded text, the decode step and its setting are on screen, the decoded output is below the frame. In 9:16 and 1:1 the output is in frame as well. Both cuts use S21, the keyed cipher, because in 16:9 its step label, key field and scrambled capitals read as a cipher with its key; S20's alphabet field and padded string read as a format conversion. In 16:9 that is a still screen of a key and ciphertext: nothing is decoded in frame (the result lands below it), so no claim here rests on a decryption being seen.
- The rules of the main script hold: the announcer never talks over a character line and keeps at least 0.3 s clear of one on each side; at least 0.3 s between announcer cues; no answers, codes or flag values; no tool, exploit or technique names (decoding screens and console runs are described by what is on screen); UK English.
- Cards keep the main cut's text and look. Reading need is about 0.34 s a word plus 0.5 s, plus 0.1 s (3 frames) for each glitch join on the card's edges: the renderer centres a 6-frame glitch on the cut, so each side loses 3 frames. A plain cut costs nothing. The same rule is applied to the S30 toast, the one piece of in-game text a cut relies on.
- Joins: the join belongs to the shot it leads into. Cards glitch in and the shot after a card glitches in; shot to shot is a plain cut; the close preset glitches in. Where a cut reuses a stretch of the main cut unchanged, it keeps the main cut's joins (C6 into Voltage is a plain cut there). Each row table gives the join into the row; where it differs from the shot's join in the shipped edit list, the edit list needs an override.
- Cue starts are on whole frames (a multiple of 1/30 s), so no gap depends on how the mixer rounds.
- Music is Emerald Trigger, one continuous window per cut. Times are trailer seconds at 30 fps; "track" times are Emerald Trigger seconds. Onsets are re-measured for this plan with numpy spectral flux (strength as a fraction of the 99th-percentile flux) and agree with the recipe grid to within one analysis frame (0.023 s). A cut "on" an onset is on the nearest frame to it.
- No new VO is needed for either cut. Only the ten final clips are used.
- An announcer cue's `end` does two jobs in the renderer: the burned caption shows while the trailer clock is before `end`, and the music ducks from `start` to `end` (plus the 0.3 s release). The clip itself always plays whole from `start`. A cue with `text` and no `file` is a caption only: it burns but plays nothing and does not duck the music. The 30 s cut uses one to hold VO1's words over the hospital and the plant.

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

For autoplay feeds, watched sound-off, often for the first few seconds only. Length 29.533 s (886 frames). Music: Emerald Trigger from 0, as the owner asked, `music.start` 0, `length` 29.533, `fade_in` 0, `fade_out` 0.6 (from 28.933). The close lands on the 21.525 onset (the main cut's S08 in-point). The last frame meets the 29.536 hit, which the fade has already taken down, the same way the main cut ends on the 104.768 drop. The name is on screen from the title's reveal (2.4 to 3.4 s). "First the hospitals. Then the power." is burned in every aspect from 0.6 s and stays up over the hospital and the plant until the first USP card at 6.967 s. The claim card comes after the proof.

Order: title, hospital, plant, the first USP card, a console session, the archive key accepted, three fast gameplay cuts on the stab run, the help card, the claim card, the close. "Real VMs and CTF / In a Spy Story" is followed at once by real hacking and then by the flag it earns, so the card's claim is shown in the order a player meets it: the machine, the flag, the story reacting. The cut then runs claim, proof, help, claim, name, as in the main cut's second half.

### Rows

| # | In | Out | Frames | Join in | Lands on (track onset, strength) | Shot or card | Source sub-window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 5.767 | 173 | cut | start | title `safetynet-open` | 173 frames, as the main cut | keyhole reveal, the game's name; VO1's caption | VO1 |
| 2 | 5.767 | 6.367 | 18 | glitch | 5.759 first impact (0.93) | S01 hospital lobby on red alert | | VO1's caption, held | |
| 3 | 6.367 | 6.967 | 18 | cut | 6.362 (1.32) | S02 the plant in the dark | | VO1's caption, held | |
| 4 | 6.967 | 10.400 | 103 | glitch | 6.966 (1.01) | C7a | | Real VMs and CTF / In a Spy Story | VO6 from 9.467 |
| 5 | 10.400 | 11.167 | 23 | glitch | 10.374 light lift (no onset) | S28 console session | 1.200 to 1.967 (output on screen from 1.3) | | VO6 |
| 6 | 11.167 | 13.433 | 68 | cut | 11.175 beat 3 of the bar (quiet passage, no onset) | S30 archive key accepted | 19.433 to 21.700 | Agent HaX's toast: ENTROPY archive decryption key confirmed | VO6 ends |
| 7 | 13.433 | 14.167 | 22 | cut | 13.444 (0.71) | S09 lockpick | 6.400 to 7.133 | | |
| 8 | 14.167 | 14.867 | 21 | cut | 14.164 (0.73) | S11 badge emulate | 5.900 to 6.600 | | |
| 9 | 14.867 | 15.467 | 18 | cut | 14.861 (0.44) | S21 keyed cipher | 15.200 to 15.800 | coded text, key and decode step | |
| 10 | 15.467 | 18.700 | 97 | glitch | 15.464 (1.01) | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | VO7 |
| 11 | 18.700 | 21.533 | 85 | glitch | 18.692 (0.87) | C7b | | Nothing Else / Plays Like This | VO9 |
| 12 | 21.533 | 29.533 | 240 | glitch (preset) | 21.525 (0.50) | close `hacktivity-close` | full 240 frames | game title above "Play now", red hex curtain | VO10 |

12 rows: the title, 7 gameplay shots, 3 cards, the close. Shot ids used: S01, S02, S28, S30, S09, S11, S21. Joins against the shipped edit list need three overrides: S28 `glitch` (shipped `cut`; it follows a card here), S09 `cut` (shipped `glitch`; it follows S30 here) and C7b `glitch` (shipped `cut`; it follows C5 here). The rest match. Rows 5 and 6 sit in the quiet passage of the track (8.8 to 12.2 has no onset above 0.31), where C7a needs its reading time; S28 comes in on the light lift and S30 on beat 3 of the bar at 11.175 (no onset; bar lines fall at 10.375 and 11.975).

Holds against need:
- C7a 3.433 s against 3.42 s (8 words, glitch in and out).
- S30 2.267 s against 2.20 s (the toast's first 5 words, plain cut in and out).
- C5 3.233 s against 2.06 s (4 words, glitch in and out). It holds longer than it needs so VO7 plays whole on it and ends before the claim card.
- C7b 2.833 s against 2.40 s (5 words, glitch in and out).
- The title stays at 173 frames so the cut out of it lands on the 5.759 impact, as in the main cut.

Picture notes:
- S01 and S02 are the main cut's windows and framings exactly. Each is 18 frames; after the glitch side each shows about 15 clean frames (0.5 s). VO1's words stay on screen over both, so sound-off the hospital and the plant are named as they appear.
- S28 follows the card that says "Real VMs": a real console session, its output on screen from 0.1 s in and clear of the glitch from 0.1 s. 0.767 s inside the main window (0.4 to 2.043).
- S30 follows the console: the game takes a key the player found on the machine and the handler confirms it. It starts at 19.433, after the toast has settled (by 18.8), so the main cut's timed mask (`from` 0 `to` 0.3) is dropped; the fixed masks stay. Readability: the toast's text is the game's native size, about 18 px tall in a 1080-line frame. Its first line reads on a desktop or tablet; on a phone watching 16:9 it is small, and the beat rests on the picture (the archive, the toast arriving) as much as the words. A tighter 16:9 framing on the toast is possible but would break the rule that framings carry over, so it is not planned.
- S09, S11 and S21 are 0.6 to 0.73 s sub-windows inside each main window, all plain cuts in; S21 glitches out to C5, so it shows 15 clean frames (0.5 s). In 16:9, S21 shows the scrambled capitals, the key and the decode step; in 9:16 and 1:1 the plain-text output is in frame too (the neutral sample the main cut shows).
- Take audio as the main cut for each shot (S01, S02, S21, S30 muted; S28 is a clip source and plays silent in the mixer; S09 and S11 at -6 dB). No character line plays in this cut.

Frame checks before the edit is locked:
- S28's output is on screen by 1.3 and nothing in 1.2 to 1.967 differs from what the main cut showed.
- S11 shows the door granting inside 5.9 to 6.6. If not, slide the 0.7 s inside the main window (5.9 to 6.701).
- S09 shows the pick turning inside 6.4 to 7.133.
- S21: the coded text and the key are on screen from 15.2 in all three framings.
- S30 (19.433 to 21.7): only the toasts the main cut shows are visible, the HaX toast is readable throughout, and every fixed mask covers the sub-window.
- VO1's held caption over S01 and S02 (positions below).

### Announcer cues

Captions: this cut burns the announcer in all three aspects, 16:9 included, because it is made for sound-off feeds and the stakes line exists nowhere else on screen. In the edit list, `vo_captions` is `{"16:9": true, "9:16": true, "1:1": true}` (the shipped cut's `{"16:9": false}` is not carried over). Only VO1's words burn: VO6, VO9 and VO10 keep `caption: false`, and VO7 runs wholly on C5 (`onCard: "hide"`).

| Cue | Clip | Start | End in the edit list | Measured speech end | Shipped span end | Picture under it | Caption |
|---|---|---|---|---|---|---|---|
| VO1 | vo_VO1.mp3 | 0.600 | 5.7666 | 5.662 | 5.714 | title | burned in all three aspects |
| VO1_hold | none (caption only) | 5.7666 | 6.9666 | | | S01, S02 | the same words, burned in all three aspects |
| VO6 | vo_VO6.mp3 | 9.467 | 13.436 | 13.427 | 13.436 | C7a's last 0.93 s, S28, S30 | none (`caption: false`) |
| VO7 | vo_VO7_alt.mp3 | 15.467 | 18.647 | 18.627 | 18.647 | C5 | none (`onCard: "hide"`; "Stuck?" is on C5) |
| VO9 | vo_VO9_r2.mp3 | 18.967 | 22.607 | 22.428 | 22.607 | C7b, then the close from 21.533 | none (C7b shows the words) |
| VO10 | vo_VO10.mp3 | 22.933 | 29.030 | 28.977 | 29.030 | close | none (the close shows the name and "Play now") |

Every start is a whole frame (frames 18, 173, 284, 464, 569, 688). VO1's `end` is the title cut, not the clip's 5.714 span end, so the caption does not drop out for the title's last 2 frames before VO1_hold takes over; the duck releases 0.05 s later than on the span, which is not audible. The renderer needs nothing new: VO1_hold has `text` and no `file`, so it burns, plays nothing and does not duck. The cue times are written a tenth of a millisecond under the frame times (5.7666 and 6.9666, not 5.767 and 6.967), because the caption test is `t >= start - 1e-6` and `t < end - 1e-6`: with the rounded-up values VO1 would still own frame 173 (S01's first, so a one-frame plate at the title's 1:1 position) and VO1_hold would linger one frame onto C7a. The lint prints three warnings on the 30 s edit, all expected: `VO1_hold` is 6 words in 1.2 s ("too fast to say", a rule for spoken cues); `VO1_hold` is "not voiced yet (caption only)"; and `VO7` audio runs 3.55 s against a 3.18 s cue ("the caption goes before the voice stops"; VO7's caption is off, and 3.18 s is the shipped span). It also lists the unreviewed spoiler blocks and the S28 clip without `placeholder: true` (final footage, as in the main cut). No narrate run is needed; if one is ever made on this edit, pass `--ids` so VO1_hold is not voiced (`narrate.rb` synthesises every `vo` cue's text unless told which ids). The `.srt` gets the line as two back-to-back cues (0.6 to 5.767, 5.767 to 6.967), which plays as one; merge them by hand if wanted.

Caption position (per-cue `caption_top`):
- VO1 over the title: 9:16 0.58 and 1:1 0.45, as the main cut, between the keyhole and the SAFETYNET tag. 16:9 0.69: the name sits right of the keyhole, its lettering ending at about 0.63 of the height; the plate is two lines (66 px type, 23 characters a line), about 300 px tall, so 0.69 is the lowest top that fits above the bottom margin and clears the lettering by about 65 px. It covers the foot of the keyhole, as the 9:16 plate does.
- VO1_hold over S01 and S02: 16:9 0.69 and 9:16 0.58, so in those aspects the plate does not move at the cut. 1:1 0.78: at 0.45 the plate would sit over the agent and the receptionist in S01; at 0.78 it sits over the waiting-room chairs and, in S02, the lower desks. Checked against the main cut's renders at 6.1 and 6.7 s: in 16:9 the plate covers the two figures from the waist down and the chairs, with the alarm screen, the faces and the plant's monitor wall clear; in 9:16 it sits between the figures' feet and the alarm kiosks in S01 and across the lower half of the monitor wall in S02. Frame-check the 9:16 S02 frame; if the monitor wall reads poorly, use 0.70 for VO1_hold in 9:16.

Gaps between cues, on the edit-list ends: VO1_hold to VO6 2.500 s, VO6 to VO7 2.031 s, VO7 to VO9 0.320 s, VO9 to VO10 0.326 s. On the measured speech: VO7 to VO9 0.340 s, VO9 to VO10 0.505 s.

Placement:
- VO6, "Every flag moves the story.", fills the cut's only long silence (5.7 to 15.5 s, under C7a, the console and the toast). "Every flag" (9.467 to 10.920) runs over C7a's last 0.93 s, when the card has been up 2.5 s and most of its 8 words are read, and into the console; "moves the story" (from 11.127, 0.04 s before S30 comes up) runs over the flag being accepted and ends 0.006 s before the lockpick. Sound-off it changes nothing: no plate goes over the card or the toast.
- VO7 starts on C5's first frame, so "Stuck?" and the card arrive together, and its span ends 0.053 s before the claim card.
- C7b cuts in on the 18.692 hit, 0.267 s before VO9's first word. The card's first line is "Nothing Else", so the card change lands on "Nothing", and the viewer reads the claim as it is spoken.
- VO9's last word, "this", straddles the cut to the close and ends 0.9 s into it, as the logo comes up.
- VO10 starts 1.4 s into the close and its speech ends 0.044 s into the 0.6 s music fade, 0.556 s before the end.
- Music under the voice: the duck is -10 dB with a 0.3 s release. VO6 ducks the quiet passage from 9.47 to about 13.7. The gaps between VO7, VO9 and VO10 (0.32 and 0.33 s) are shorter than the duck's attack and release together (0.42 s), so from 15.467 to the end the music stays under the duck: the C5 and C7b hits and the close's curtain hits (24.3 to 26.3) are heard 10 dB down. The cuts still land on them. If the review render sounds flat there, a shallower duck (-7 dB) for this cut only is the fix.

Not taken: a short S31 phone shot under "Ask your handler". C5 would drop to about 2.4 s and S31 would get 0.83 s with a glitch on each side, about 0.63 s clean, too short to read the handler's chat on the phone sound-off; it would show a phone and nothing more.

### Clearance from character lines

No character line plays in the 30 s cut, so no clearance applies. Sound-on, the cut is the announcer and the music. A voiced villain line (the Architect, S40) is the alternative opening in owner question 2.

### The cut in short

The title, with "First the hospitals. Then the power." heard and burned in, the words held over a hospital lobby on red alert and a plant in the dark on the first two hits; "Real VMs and CTF / In a Spy Story"; a console session answering; the archive key accepted and Agent HaX's confirmation, with "Every flag moves the story." sound-on; three fast cuts on the stab run: a lock picked, a badge cloned, a coded message and its key in the decoding screen; "Stuck? / Hints. Guides. / Walkthroughs." with "Stuck? Ask your handler."; "Nothing Else / Plays Like This", voiced; the close with the game's name and "Play now".

Beats carried, sound-off in every aspect: spy story with stakes (VO1's caption over S01 and S02, C7a), puzzles and gadgets (S09, S11), encryption (S21: a cipher, its key and the decode step; the plain text is in frame only in 9:16 and 1:1; "decryption" in S30's toast; encoding is not shown), real VMs (C7a, then S28 at once), flags in the story (S30 straight after the console; VO6 sound-on), help (C5; VO7 sound-on), the USP (C7a, C7b; VO9 sound-on). No named character is shown or speaks. Left out against the main cut: "Ten missions", every character line, C2 to C4 and C6, the biometric door, the VM panel in the game, the help pictures (phone, field guide, walkthrough), the villains.

### Truth notes

- VO1: hospitals are m02 and m03, the power grid m04 and m07 (as the main script).
- S01, S02: m02 hospital lobby under red alert; m04 plant in the dark.
- C7a "Real VMs and CTF / In a Spy Story": every mission m01 to m10 has VMs, and their flags are required in play.
- S28: cut from a real console run, with no flag, password or login in frame (the main cut's window).
- S30: the m01 archive takes the key and Agent HaX confirms it; the story reacts to a flag. In the cut the flag goes in after the console run; in m01 the key is a VM flag, so the order is the one a player meets.
- VO6 "Every flag moves the story.": the main cut's line, over the same pairing (a flag accepted and the story reacting).
- S21: a neutral sample decoded with a key in the game's decoding screen; no mission message, key or answer.
- C7b and VO9 "Nothing else plays like this": the owner's wording, as shipped.
- C5 "Hints. Guides. Walkthroughs.": NPC hints and the phone handler, the SAFETYNET field guides, the published walkthroughs (all ten linked).
- VO7 "Ask your handler": the phone handler answers and sends field guides on request (S31 in the main cut).
- VO10 and the close: the game's name; "Play now" is on screen.

## 60 s cut

Length 58.800 s (1764 frames), ending on the same 104.768 drop as the main cut. Trailer time = track time minus 45.967.

### Music window

`music.start` 45.967 (frame 1379 of the main cut, so main-cut frames map one to one), `length` 58.800, `fade_in` 0.15, `fade_out` 0.6 (from 58.200, track 104.167, as the main cut).

- Opening: the window starts on beat 2 of the 45.575 bar, 0.04 s after the 45.929 onset, so a 0.15 s fade-in takes the edge off. The title runs 173 frames, as the main cut, and cuts out at 5.767 on the 51.734 onset. The keyhole reveal (frames 72 to 102, 2.4 to 3.4 s) gets the 48.530 hit (one of the run's strongest) at 2.563, 5 frames into the reveal. The title plays over the 43.9 to 52.0 hit run, not near-silence, and its clip audio (-4 dB) will be heard less.
- Landings: the title cut-out, the hospital and the plant fall on light onsets at the start of the smooth bars (51.734 and 52.338; moderate in broadband flux, little in the bass); the first strong hit after them is 52.941, Netherton's first frame. Netherton's line runs on the smooth bars; C1 out and the gadget flashes on the hits from 60.929; C4 on 63.530; "Meet ENTROPY" on 75.929 at 29.966, the middle of the cut, the biggest bass hit in the track; the USP cards on the breakdown; the Architect on 92.334.
- End: the close at 50.816 on the 96.769 lift, its curtain over the loudest bar (101.568), the music out on the 104.768 drop with the 0.6 s fade: the signed-off end, frame for frame.
- From 29.966 to the end the cut is the main cut's tail with nothing changed except VO10, one frame later.

This window goes against the owner's direction for this trailer, Emerald Trigger from its start, so it is owner question 1. The alternative, the track from 0 as the main cut and the 30 s cut use it: the title keeps the near-silent intro, but the close would sit on the quiet bars at 52 to 60 s, the cut would end on a fade rather than the drop, and "Meet ENTROPY" would land at about 30 s on whatever falls there instead of the 75.929 hit. The best-scoring 60.8 s window (75.972 to 136.769) was not taken: it opens on the biggest hit under the title, and the close would have to end mid-bar at 60 s.

### Rows

| # | In | Out | Frames | Join in | Lands on (track onset, strength) | Shot or card | Source sub-window (if not the main cut's) | On screen | Spoken |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 5.767 | 173 | cut | start | title `safetynet-open` | 173 frames, as the main cut | keyhole reveal, the game's name | VO1 |
| 2 | 5.767 | 6.367 | 18 | glitch | 51.734 (0.50, light in the bass) | S01 hospital lobby on red alert | | | |
| 3 | 6.367 | 6.967 | 18 | cut | 52.338 (0.48, light in the bass) | S02 the plant in the dark | | | |
| 4 | 6.967 | 12.767 | 174 | cut | 52.941 (0.41) | S03 Netherton | 4.750 to 10.550 | | Netherton |
| 5 | 12.767 | 14.967 | 66 | glitch | 58.746 (0.64) | C1 | | Ten Missions / One Enemy | VO2 |
| 6 | 14.967 | 15.567 | 18 | glitch | 60.929 (0.69) | S09 lockpick | 6.400 to 7.000 | | VO2 |
| 7 | 15.567 | 16.367 | 24 | cut | 61.533 (1.14) | S11 badge emulate | 5.900 to 6.700 | | VO2 |
| 8 | 16.367 | 17.567 | 36 | cut | 62.346 (0.76) | S21 keyed cipher | 15.200 to 16.400 | coded text, key and decode step | VO2 ends 0.32 s in |
| 9 | 17.567 | 19.767 | 66 | glitch | 63.530 (0.58) | C4 | | Real VMs. / Real Hacking. | VO5 |
| 10 | 19.767 | 20.367 | 18 | glitch | 65.736 (1.21) | S23 VM panel in the game | 9.500 to 10.100, login note masked | | VO5 |
| 11 | 20.367 | 20.967 | 18 | cut | 66.339 (1.02) | S25 console, settings made | 0.900 to 1.500 | | VO5 |
| 12 | 20.967 | 21.967 | 30 | cut | 66.920 (1.00) | S28 console session | 0.900 to 1.900 (output on screen from 1.3) | | VO5 |
| 13 | 21.967 | 24.367 | 72 | cut | 67.918 (0.72) | S30 archive key accepted | 19.300 to 21.700 | Agent HaX's toast: ENTROPY archive decryption key confirmed | VO5 ends 2.14 s in |
| 14 | 24.367 | 26.767 | 72 | glitch | 70.333 (0.94) | C5 | | Stuck? / Hints. Guides. / Walkthroughs. | |
| 15 | 26.767 | 29.966 | 96 | glitch | 72.725 (0.87) | S34 walkthrough | 8.000 to 11.200 | the m01 walkthrough in Hacktivity | VO8 |
| 16 | 29.966 | 31.566 | 48 | glitch | 75.929 (1.00) | C6 | | Meet / ENTROPY | |
| 17 | 31.566 | 35.516 | 118.5 | cut (main cut) | 77.531 | S37 Voltage | | | Voltage |
| 18 | 35.516 | 36.116 | 18 | cut | main cut | S36 withheld call | | | |
| 19 | 36.116 | 40.216 | 123 | cut | main cut | S35 Ghost | | | Ghost |
| 20 | 40.216 | 42.983 | 83 | glitch | main cut | C7a | | Real VMs and CTF / In a Spy Story | Ghost's tail, VO9 |
| 21 | 42.983 | 45.983 | 90 | cut | main cut | C7b | | Nothing Else / Plays Like This | VO9 |
| 22 | 45.983 | 46.383 | 12 | glitch | 91.928 | F1 briefcase flash | | | |
| 23 | 46.383 | 49.983 | 108 | cut | 92.334 | S40 the Architect | | | Architect |
| 24 | 49.983 | 50.816 | 25 | cut | 95.933 | S41 lone agent | | | |
| 25 | 50.816 | 58.800 | 239.5 | glitch (preset) | 96.769 (bar) | close `hacktivity-close` | as the main cut | game title above "Play now" | VO10 |

25 rows: the title, 17 gameplay shots, 6 cards, the close. Shot ids used: S01, S02, S03, S09, S11, S21, S23, S25, S28, S30, S34, S37, S36, S35, F1, S40, S41. Rows 16 to 25 are the main cut's rows from 75.933, unchanged, joins included. Every join matches the shipped edit list except S34, which is `cut` there (it followed S33) and needs a `glitch` override here because it follows C5. S21 is a plain cut in the shipped list and stays one. Rows 17 and 25 keep the main cut's half frames (S37 is 3.95 s; the close preset is 240 frames trimmed by the edit's `length`, as the main cut's 104.767 is). The timeline rounds each boundary to a whole frame, so S37 renders 118 frames and the close 240; the lint should expect it. In the edit list S37's `duration` is 3.9499 so the timeline's cumulative rounding gives 118 frames (3.95 gives 119 here, the main cut's float sum happens to land on 118); the total is then 1764.

Fitting the hospital and plant: S01 and S02 (1.2 s) follow the title so VO1's hospitals and power are on screen. The front half makes room by running the title at 173 frames, S03 at 5.8 s, S28 at 1.0 s and S30 at 2.4 s, and by leaving out the biometric door; C1, C4 and C5 still get their full reading time and S21 1.2 s.

Puzzles and encryption: the keyed cipher (S21, 15.2 to 16.4, inside the main cut's 15.2 to 16.6) holds 1.2 s. In 16:9 its framing shows the scrambled capitals, the key and the decode step for the whole shot; in 9:16 and 1:1 the plain-text output is in frame from 0.1 s in. S30's toast then names a "decryption key" for 2.4 s. One decoding screen only: the three decoding takes share one screen layout and one framing, so two in a row read sound-off as a single screen jumping, not two puzzles.

Holds against need:
- C1 2.20 s against 2.06 s (4 words, glitch in and out); the same 2.2 s as the main cut.
- C4 2.20 s against 2.06 s; longer than the main cut's 1.93 s.
- S30 2.40 s against 2.30 s (the toast, plain cut in, glitch out to C5).
- C5 2.40 s against 2.06 s.
- C6 1.60 s against 1.28 s (2 words, glitch in, plain cut out to Voltage).
- C7b 3.00 s against 2.30 s (5 words, plain cut in, glitch out).

Known short holds:
- C7a 2.767 s against 3.32 s (8 words, glitch in, plain cut out): 0.55 s short, and Ghost's line runs 0.77 s into it. Both are the main cut's, which the owner passed; the 60 s cut does not change them. C7b repeats the claim straight after with 0.7 s to spare. If the owner wants it fixed, the time would come from S35 (Ghost, 4.1 s), which changes the signed-off tail.

Picture notes:
- S01 and S02 are the main cut's windows and framings, as in the 30 s cut; about 0.5 s of each is clean of the glitch.
- S03 ends 0.27 s after Netherton's line (main cut: 0.57 s), before his next sentence.
- S09 is 0.6 s (6.4 to 7.0); S11 keeps 0.8 s.
- S28 starts at 0.9 so the output is on screen 0.4 s in and holds 0.6 s.
- S30 starts at 19.3, after the toast settles, so the timed settling mask is dropped; the fixed masks stay. The toast is small on a phone (see the 30 s cut); here VO5's "Real hacking challenges" runs over it, so it does not carry the beat alone.
- S34 starts 1.2 s later than the main cut's window and ends at the same point (before the page's mission list).
- Take audio, masks and framings as the main cut for every shot (S25 and S28 are clip sources and play silent in the mixer).
- Captions as the main cut: burned in 9:16 and 1:1, none in 16:9 (`vo_captions` `{"16:9": false}`, shot captions off in 16:9). Unlike the 30 s cut, the 60 s cut is not mainly for sound-off feeds, and the main cut's 16:9 was passed this way. VO1's caption goes off at the title's end, as in the main cut; the 30 s cut's caption-only hold over S01 and S02 could be added for 9:16 and 1:1 if the owner wants it.

Frame checks: S11 shows the door granting inside 5.9 to 6.7; S09 shows the pick turning inside 6.4 to 7.0; S21 shows the coded text and the key from 15.2 in all three framings; S25's 0.6 s shows a command going in; S28's output is on screen by 1.3; S30 (19.3 to 21.7): only the toasts the main cut shows are visible, the HaX toast is readable throughout, and every fixed mask covers the sub-window; S34 from 8.0 shows nothing beyond the getting-started stage.

### Announcer cues

| Cue | Clip | Start | End (measured) | Shipped span end | Picture under it | Caption (9:16 and 1:1; 16:9 none) |
|---|---|---|---|---|---|---|
| VO1 | vo_VO1.mp3 | 0.600 | 5.662 | 5.714 | title, then S01 and S02 straight after | burned, the main cut's per-cue `caption_top`, off before the title ends |
| VO2 | vo_VO2.mp3 | 12.800 | 16.690 | 16.836 | C1, S09, S11, then the first 0.32 s of S21 | none (C1 shows the words) |
| VO5 | vo_VO5_r2.mp3 | 17.600 | 24.104 | 24.240 | C4, S23, S25, S28, then S30 | hidden on C4 (`onCard: "hide"`), burned from 19.767 |
| VO8 | vo_VO8_r2.mp3 | 26.833 | 29.666 | 29.753 | S34 walkthrough | burned |
| VO9 | vo_VO9_r2.mp3 | 41.633 | 45.094 | 45.273 | C7a, then C7b | none (C7b shows the words) |
| VO10 | vo_VO10.mp3 | 50.067 | 56.111 | 56.164 | S41 (0.08 s), then the close | none |

Every start is a whole frame (frames 18, 384, 528, 805, 1249, 1502). Gaps between cues, on the shipped spans: VO1 to VO2 7.086 s, VO2 to VO5 0.764 s, VO5 to VO8 2.593 s, VO8 to VO9 11.880 s, VO9 to VO10 4.794 s.

Placement: VO1 is heard over the title and the hospital and plant follow at once, as in the main cut. VO2 starts 0.033 s into C1, so card and voice say "Ten missions" together; "One enemy" (from about 14.87) runs over the lockpick, the badge and the first 0.32 s of the cipher. VO5 starts 0.033 s into C4; "Real machines" begins about 1.83 s in, 0.34 s before the VM panel. VO8 starts 0.067 s into the walkthrough (under the glitch's second half) and ends 0.30 s before "Meet ENTROPY". VO9 is at the main cut's position, so C7b arrives on "like", after "Nothing else plays" has been heard over C7a. It stays there: started on C7b's first frame, its span would run 0.12 s into the Architect's line. VO10 is one frame later than the main cut's (see Measured announcer clips).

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

The title on the hit run, with "First the hospitals. Then the power."; a hospital lobby on red alert and a plant in the dark; Netherton: ENTROPY now breaks what people can't live without; "Ten Missions / One Enemy", voiced; a lock picked, a badge cloned, a coded message and its key on the decoding screen (decoded in frame in 9:16 and 1:1 only); "Real VMs. / Real Hacking." with "Then log in. Real machines. Real hacking challenges." over the VM open in the game and two console runs; the archive key accepted and Agent HaX's confirmation; "Stuck? / Hints. Guides. / Walkthroughs." and the walkthrough, "Walkthroughs for everyone."; then the main cut's last half: "Meet ENTROPY" on the biggest hit, Voltage, the withheld call, Ghost, the two USP cards with "Nothing else plays like this.", the briefcase flash, the Architect, the lone agent, the name and "Play now".

Beats carried: spy story with stakes (VO1 with S01 and S02, Netherton, C6, Voltage, Ghost, the Architect), puzzles and gadgets (S09, S11), encryption (S21: a cipher, its key and the decode step; the plain text is in frame only in 9:16 and 1:1; "decryption" in S30's toast; encoding is not shown), real VMs (C4, VO5, S23, S25, S28), flags in the story (S30, C7a), help (C5, S34, VO8), the USP (C7a, C7b, VO9). Left out against the main cut: the biometric door, the ransom screen, the location flashes, HaX's and Netherton's second stakes lines, C2 and C3, Terry and the chase, two of the three decoding screens, three console runs, Victoria, the phone and field guide, Irina, and VO3, VO4, VO6 and VO7. VO6 ("Every flag moves the story.") would have to sit over C5 and the walkthrough, where its words fight the picture, so the cue set is VO2, VO5 and VO8.

### Truth notes

- VO1, S01, S02: as the 30 s cut.
- S03 Netherton: m04 briefing, used in the m04 trailer.
- C1 and VO2 "Ten missions. One enemy.": m01 to m10, ENTROPY throughout. Rests on all ten missions being live on the day the cut goes out (main recipe Q7).
- S21: as the 30 s cut.
- C4 and VO5 "Real VMs. Real hacking." and "Real machines. Real hacking challenges.": every mission's VM flags are required in play; the console shots are cut from real runs with no flag, password or login in frame.
- S30: as the 30 s cut.
- C5: as the 30 s cut. VO8 "Walkthroughs for everyone": all ten mission walkthroughs are published and linked; S34 is the m01 one.
- C6, Voltage (m04), Ghost (m02), the Architect (m07): the main cut's lines and windows; no culprit or twist is shown.
- C7a, C7b and VO9: as the 30 s cut.
- VO10 and the close: as the 30 s cut.

## Lines that need voicing

None. Both cuts use only the ten final clips.

## Open questions for the owner

1. **60 s music window.** You asked for Emerald Trigger from its start for this trailer. The main cut and the 30 s cut keep that; for the 60 s cut we recommend an exception. (a) Recommended: track 45.967 to 104.767. The 60 s cut then ends exactly as the shipped cut does (the close on the lift, the curtain on the loudest bar, the button end on the drop), and "Meet ENTROPY" keeps the biggest hit in the track; the title plays over a run of hits rather than the quiet intro. (b) The track from its start, as you asked: the same quiet opening as the other two cuts, but the close would sit on the quiet bars at 52 to 60 s, the cut would end on a fade instead of the drop, and "Meet ENTROPY" would lose its hit. The rows would also have to be re-fitted to new onsets.
2. **30 s opening after the title.** (a) Recommended: the hospital lobby on red alert and the power plant in the dark, 0.6 s each, with "First the hospitals. Then the power." still on screen over both, so the line is shown as well as heard and read. No named character is shown or heard in the cut; the spy story is carried by VO1, the two places and "Real VMs and CTF / In a Spy Story". (b) The Architect, "Four fires tonight, and only one of you." (S40, 3.6 s, voiced and captioned) in their place: a villain face and voice, but the first USP card moves from 7.0 s to about 9.4 s, and the extra 2.4 s comes out of the gameplay run. That drops the lockpick, the badge and the cipher, so the cut would show no puzzles, no gadgets and no encoding or encryption: two of the six beats would be gone. VO1 would also have to start 0.133 s earlier (at 0.467) to stay 0.3 s clear of the Architect's line.

Both cuts end on a hit just short of the round number (29.533 s, 58.800 s), so neither runs over a platform's 30 s or 60 s limit. The 30 s cut is reviewed in 16:9 first, as for the main cut, with VO1 burned in; 9:16 and 1:1 follow after the owner's yes.

## Checks made on this plan

Run 27 Nov in python against the row tables above and `tools/video/edits/lth_game_v1.json`:
- 30 s: 12 rows, 886 frames (29.533 s), every in equal to the previous out, every row's frames equal to its length at 30 fps.
- 60 s: 25 rows, 1764 frames (58.800 s), chained the same way (rows 17 and 25 at half frames, as the main cut).
- Every sub-window lies inside its shot's shipped source window and matches its row's length (30 s: S28, S30, S09, S11, S21; 60 s: S03, S09, S11, S21, S23, S25, S28, S30, S34).
- Every cue start is a whole frame. Gaps between cues on the edit-list ends: 30 s 2.500 (VO1_hold to VO6), 2.031, 0.320, 0.326 s; 60 s 7.086, 0.764, 2.593, 11.880, 4.794 s. VO1 to VO1_hold is 0 by design (one caption held, not a second voice). All at least 0.3 s.
- Reading time for every card and the S30 toast after the 30 s reorder, by the rule in Sources and rules: all pass except the 60 s C7a, listed under known short holds.
