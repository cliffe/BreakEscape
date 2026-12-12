# ca03 trailer script r2: review R1, timing and silent-viewing lens

Reviewed: `docs/video/scripts/ca03_trailer_script_r2.md` at 6a1b1f28a, against `ca-trailer-rules.md` (S, T, M, W), `course-trailer.md`, `GUIDELINES.md`, the closed ca07 r10 and ca17 r5 scripts, `ca_final5_vo_manifest.md` / `_measured.json`, `takes_ca03.md`, and the cached clips under `tts_cache/ca03_helpdesk_reset*/` (ffprobe, silencedetect at -40 dB / 0.12 s and -35 dB / 0.08 s). 28 Nov 2026. The script is not edited.

CA0 rulings assumed: MFA cut; payoff to "forty-one,"; end line is Anjali's on-topic line (new take) because it is cached; t04 re-take with list >= 5.5 s and each card >= 7 s; music Gently Decaying from the r1 edit list. The script text still has Anjali's E1 as the end line, so every number below that touches the office shot is a proposal for r3.

Counts: **B 0, M 6, m 9**. Nothing blocks the render by itself. The six Majors are one reading-time problem on the call (M1), a length problem created by the rulings (M2), the beat grid (M3), the new Anjali shot (M4), 9:16/1:1 geometry of the call UI (M5, depends on the probe) and the music/duck settings (M6).

## 1. Measured data used

### Cast clips (clip seconds; speech from silencedetect)

| Clip | File length | Speech | Gaps (-35 dB) | Script's figure | Verdict |
|---|---|---|---|---|---|
| Leila greeting `c97b0c2d` | 3.096 | 0.16 to 2.48 | none inside; tail silence 2.48 to 3.04 | 0.16 to 2.49 | matches |
| Hold `2c5b35eb` "No rush, I'll wait." | 1.512 | 0.00 to 1.16 | none | 0.00 to 1.16 | matches; no lead-in at all, so the take's picture must carry the 0.9 s |
| Offer `6cd79bcd` | 3.408 | 0.12 to 3.07 (-40: 3.11) | none | 0.12 to 3.11 | matches |
| Reply `80d95430` | 3.120 | 0.00 to 1.70 "Oh, the conference, of course."; gap 1.70 to 2.015; 2.015 to 2.70 "We'll do it now, then." | gap 0.31 s | gap 1.71 to 2.01, out at 1.86 | matches. The cut at 1.86 is 0.16 s from each side of the gap |
| Payoff `4f1138ef` | 10.272 | "forty-one," ends 7.833 (-35) / 7.845 (-40); gap to 8.40; "and you'll need..." 8.40 to 9.92 | gap 0.57 s | ends 7.85, pause to 8.40, out 8.10 | matches. Cut is 0.27 s after the word and 0.30 s before "and" |
| Niamh `e765befe` (the `ca03_helpdesk_reset/` copy, 5.736 s, which is the one the t01 take played) | 5.736 | sentence 1 0.30 to 4.14; gap 4.14 to 4.32; sentence 2 to 5.37 | gap 0.184 s | take: sentence 1 ends 7.123, next word 7.303 | matches the take. Note the `_defend/` copy of this id is a different render (5.064 s); the take is baked, so only a retake would care |
| Anjali H2 `3c70d445` (`ca03_helpdesk_reset/`, 5.136 s) | 5.136 | "We've had a few callers pushing for password resets this week." 0.29 to 3.32 (-35), 3.46 (-40); gap to 3.887 (a 0.024 s blip at 3.42 to 3.448); "Worth a second look." 3.89 to 4.62 | gap 0.57 s | 0.29 to 3.46, shot "about 3.8 s" | cached. Use 3.32 as the word end, not 3.46. The `_defend/` render of the same id is 5.928 s and slower (sentence 1 ends about 4.21): which dir the take plays decides the length (see M4) |
| Anjali E1 `621792e4` | 8.328 | sentence 1 ends 5.686 | | | retired by the ruling |

The tails of Leila's lines run fast (payoff "and you'll need to change it when you sign in." is 10 words in 1.52 s, the reply's second sentence is 6 words in 0.68 s). Both are cut off in this script, which is the right call; keep it that way.

### Narrator lines against realistic reads

Measured Sulafat reads in the manifest: 10 to 11 word lines run 3.98 s (ca13 v27, 10 words, one stop), 4.51 (ca07 v27, 11, one stop), 4.82 (ca07 v20, 11), 5.47 (ca15 v30, 11), 5.95 (ca13 v20, 11). 5 to 6 word lines run 1.85 to 2.30 s.

| Line | Words | Script's number | Realistic range | Slot (cue start to cut) | Lead / tail at the range |
|---|---|---|---|---|---|
| v1 | 9 | 5.112 measured | | 4.46 to 9.96 = 5.50 | 0.20 / 0.39 (M17 asks 0.8) |
| v14 NEW | 10, no stop | est. 3.9 (3.6 to 4.3) | **4.0 to 5.0** (the estimate leans low) | 10.16 to 16.16 = 6.00 | 0.20 / 1.8 to 0.8; passes at every point of the range |
| v5 | 7 | 2.544 | | 16.36 to 19.46 = 3.10 | 0.20 / 0.56 |
| v15 NEW | 6 | est. 2.3 (2.1 to 2.6) | 2.1 to 2.6 (agrees with ca12 v22, 6 words, 2.088) | 25.06 to 28.78 = 3.72 | 0.20 / 1.1 to 1.6 |
| v9 | 4 | 1.464 | | 44.68 to 47.28 | 0.20 / 1.14 |
| v11a, v11b | 6, 3 | 2.208, 1.128 | | 47.48 to 51.88 | 0.20 / 0.81, gap 0.25 |
| v16 NEW | 10, one stop | est. 4.0 (3.6 to 4.4) | 4.0 to 4.6 | 52.08 to 58.08 = 6.00 | 0.20 / 1.4 to 1.9 |
| only | 11 | 4.752 | | 64.91 to 70.31 | cue at +1.0 / 0.65 |
| cta | 3 | 3.048 | | 70.51 to 74.36 | 0.20 / 0.80 |

Every line fits its slot at the top of its range, so M3 and M4 hold. None is over 3.0 words a second (v14 at 4.3 s is 2.3). No VO overlaps a cast line: clearances in the script (0.33, 0.86, 0.54, 0.60, 0.45, 0.60) re-check against the measured speech ends. The cast-line side of each clearance is good: the greeting, hold, offer, reply and payoff are cut inside real gaps.

## 2. Findings

### M1 (Major). The call's reading time is too short for a muted viewer, and the menu text is too small at 16:9 and 1:1

Location: shots `hold`, `dodge`, `lands`, `research`; takes row t02; scale table rows "call_open, hold, dodge, lands" and "research".

Numbers:
- `hold` (2.40 s): the click is at shot 0.50, so the menu with "One second..." is on screen for 0.5 s before it is pressed, and Leila's question is already in the bar from frame 1 (silent, unspoken). The t02 take row asks for "at least 0.9 s of menu before each click", so the shot window is shorter than the take spec it comes from.
- `dodge` (6.80 s): the offer ends at shot 3.29. The cursor rests on the conference reply from 3.9 and clicks at 4.62, a 0.72 s rest. The menu holds three replies, 29 words (5 + 13 + 11) and the longest is 60 characters. A muted viewer reads at about 4 to 5 words a second, so the chosen reply alone needs about 3 s and the menu about 6 s. After the click the menu vanishes and the player's words are never shown again, so the 0.72 s is the only time the viewer can learn what the stranger said. The only thing that rescues the beat is Leila's "Oh, the conference, of course." in the bar. That works only if the viewer also read "conference" on the research page (see below).
- `lands` (8.90 s): click at 0.50 on "Can you reset my password now?" (6 words, about 1.5 s to read). The attack's trigger sits on screen for 0.5 s.
- Text size, measured from `public/break_escape/css/person-chat-minigame.css`: dialogue 30 px (line 210), choice buttons **16 px** (line 247), phone layout (max-width 600 px) dialogue 24 px, choices 16 px. At the script's scale 1 (16:9 and 1:1) the menus are 16 output px; M18 asks 32 for must-read game text. The 9:16 "1.125" is output scale 2 (540 source px fill 1080), so 9:16 gets 32 px for free; 16:9 and 1:1 do not. ca07 r10 solved the same problem by showing its 16 px answers at scale 2.
- `research` (3.92 s): pinned question (4 words), a page with two speaker lines of about 8 words each that differ only in a staff reference (QH-20719 against QH-31204), cursor pick noted by shot 3.0. The viewer has about 2 s to find the right line, and the staff reference is the one thing they must read. The same four facts have to be recognised again on the second Gordon card 30 s later (T4 depends on it).

Fix:
- `hold`: in = hold-line onset - 1.3 (not 0.9), out = onset + 1.43, so the shot is 2.73 s (4 beats, below) and the click is at shot 0.9, which matches the take spec's 0.9 s of menu before each click. With 5 beats (3.41 s) the click moves to 1.5 and the viewer gets 1.5 s on "One second...". Take spec: the cursor is already travelling to the option when the shot opens.
- `dodge`: keep in = offer onset - 0.30. The menu is on screen from the end of her line (shot 3.3). Click at shot **5.9** with the cursor resting on the conference reply from 4.0 (1.9 s rest, long enough for 13 words at the highlight colour #4a9eff), reply onset 6.2, out = reply onset + 1.86 = 8.06. Shot 8.18 s (12 beats). Take spec: rest 2.0 s on the conference reply before clicking.
- `lands`: in = payoff onset - 1.2, so the click is at shot 0.9 (0.9 s of menu first, matching the take spec) and the shot is 1.2 + 8.10 = 9.30 s (13.6 beats). The beat table takes 13 beats (8.86 s): in = onset - 0.76, click at 0.46, cursor already on the option in the first frame. If the total has room, 14 beats (9.54 s) gives the 1.2 s lead.
- `research`: 5 beats (3.41 s) is the floor the script already gives itself. If the freed time allows, 6 beats (4.09 s). The take must keep the two staff references on separate lines at least 40 px apart so the cursor pick is unambiguous.
- Scale: set `hold`, `dodge` and `lands` to scale 2 in 16:9 (960 x 540 window of bar plus menu) and 1:1 (t02b, 540 x 540 window). If the probe shows bar and menu cannot share a 960 x 540 window in video-call mode (dialogue column left, choices right, content up to 1200 px wide, `max-width: 48%` for the choices), use scale 1 plus an M15 inset of the menu at scale 2, labelled `YOUR REPLY` (10 characters). `call_open` (no menu) stays at 1.
- Depends on the probe: whether the menu appears with Leila's line (the game shows line and choices together in one band) or after her audio ends. If together, the dodge menu is on screen from shot 0.3 and the reading time above is already there; if after, the figures above stand.

### M2 (Major). After the rulings the cut is under 70 s, and the freed time should go to M1

Numbers (script sums): 74.36 s as written. M17 re-time frees v14 6.20 to 5.4 (-0.8, at 4.4 s read), research 3.92 to 3.4 (-0.5), lesson 6.20 to 5.4 (-0.8): the script's own "about 71.1". The Anjali ruling takes the office shot from 5.83 s to about 4.1 s (lead 0.30 + 3.02 speech + tail 0.55, below): -1.7 s. That puts the cut at about **69.4 s, under M10's 70 s floor** with no M1 fix. Spending the time on M1 and on the 0.8 s tails (hold +0.33, dodge +1.38, open +0.43, topic +0.73 over the M17 figure, lesson +0.73, red +0.11) brings it back to the 74.45 s of the beat table in M3, inside 70 to 75 with 0.55 s in hand.

Fix: re-time from the beat table in M3, which does both at once (74.45 s). Say in r3 that the freed time goes first to hold, dodge and lands (the beats the reviews and this review call tight), as M17 says.

### M3 (Major). Cuts are off the beat grid by up to 0.33 s, and they do not have to be

Location: "Exceptions recorded" item 2 (also ca17 r5 item 4, which asked for a CA0 yes and is still open). M10 says cuts sit on the grid; the lint only enforces it on shots with `snap`, but the rule stands.

Grid: Gently Decaying, 88.04 bpm, period 0.6815 s, `music.start` 104.478 is a downbeat (152 beats from the first downbeat at 0.891). Script cuts against the grid: 4.26 (+0.17), 9.96 (-0.26), 16.16 (-0.20), 19.46 (-0.30), 22.46 (-0.03), 24.86 (+0.33), 28.78 (+0.16), 35.58 (+0.14), 44.48 (+0.18), 47.28 (+0.26), 51.88 (+0.09), 58.08 (+0.15), 63.91 (-0.15), 70.31 (+0.12), 74.36 (+0.08).

The grid is coarse, so snapping costs at most 0.34 s a shot, and every cast shot has slack in its in-point (lead before the line) or in a real gap (out-point). The only shot that cannot be moved is the hook: out must stay at 7.25 (inside the 0.18 s gap, below) and in cannot go earlier than the portrait coming up at about 3.0, so it is 4.26 s = 6.25 beats. Handle it with phase, not with the cut: set `beat.offset` 0.171 and `music.start` 104.988 (= 104.478 - 0.171 + 0.6815, so a beat falls at 0.171 + k x 0.6815).

Worked beat table (every shot a whole number of beats after the hook; durations include M1 and the M17 floors):

| Shot | Beats | Start to end (s) | Why this length |
|---|---|---|---|
| hook | (4.26 s) | 0.00 to 4.26 | Niamh's speech ends 4.13; cast, off-grid by design |
| open | 9 | 4.26 to 10.39 | v1 0.2 + 5.112 + 0.8 = 6.11 needed, 6.13 given (closes the 0.39 tail exception) |
| topic | 9 | 10.39 to 16.53 | v14 up to 5.13 s fits with the 0.8 tail; 8 beats (5.45) only if v14 voices at 4.45 s or less |
| red_card | 5 | 16.53 to 19.94 | v5 tail 0.67 (still under 0.8, above 0.3; 6 beats would give 1.35 and cost 0.68 s) |
| call_open | 5 | 19.94 to 23.35 | in = onset - 0.5, out = onset + 2.91 (speech ends 2.48, so tail 0.43) |
| hold | 4 | 23.35 to 26.07 | in = onset - 1.3, out = onset + 1.43, click at 0.9 (5 beats if the total allows more menu time) |
| research | 5 | 26.07 to 29.48 | script's own floor; 6 beats if time allows |
| dodge | 12 | 29.48 to 37.66 | M1: click at 5.9 |
| lands | 13 | 37.66 to 46.52 | in = onset - 0.76, out = onset + 8.10, click at 0.46 (14 beats for the 1.2 s lead) |
| blue_card | 4 | 46.52 to 49.24 | 2.73 s; flip 0.4 to 0.53, title on screen 2.2 s (M8 asks 2.0) |
| queue_list | 7 | 49.24 to 54.01 | v11a + v11b need 0.2 + 3.59 + 0.8 = 4.59 |
| lesson | 9 | 54.01 to 60.14 | v16 up to 4.6 s fits; also covers the 7 s card hold of the t04 re-take |
| office | 6 | 60.14 to 64.23 | Anjali H2, see M4 |
| also | 9 | 64.23 to 70.37 | `only` cue at +1.0 ends 5.75, tail 0.38 (M3 floor 0.3); 10 beats gives 1.06 and costs 0.68 s |
| close | 6 | 70.37 to 74.45 | cta 0.2 + 3.048 + 0.8 = 4.05 needed, 4.09 given |

Total 4.26 + 103 beats x 0.6815 = **74.45 s**. Levers if a voiced line comes in long: research 5 to 6 beats is the first spare use; if over 75, topic 9 to 8 (needs v14 <= 4.45 s) and hold 4 to 3 beats are the first two to take back.

Music, with `start` 104.988: the quiet bars run 26.75 to 34.93, the first lift at 34.93 lands on the dodge click, the second at 37.65 on `lands` (37.66), the drop at 64.91 just before `only` at 65.23, and the lift at 70.36 on the close (70.37). The structure fits this cut. See M6 for how much of it is audible.

### M4 (Major). The new Anjali end shot is not in the script yet; numbers and the things that change with it

The ruling is correct and the line is cached (`3c70d445`). What r3 needs:
- Speech 0.29 to 3.32 (-35 dB). The word ends 3.32, the next sentence starts 3.887, so the gap is 0.57 s. A 0.024 s blip sits at 3.42 to 3.448 (breath or click), so a cut at 3.5 would let it through. Cut at the clip's 3.60 (gap centre, 0.29 s from the next word), measured on the take, not the clip: the take's audio is the clip run through the game. In = onset - 0.30, out = word end + 0.28. Shot about 3.9 s (6 beats = 4.09 gives lead 0.5 and tail 0.57).
- Which render plays: the `ca03_helpdesk_reset/` copy is 5.136 s (above); the `_defend/` copy is 5.928 s with sentence 1 ending near 4.2. The t01 and t05 takes played the `ca03_helpdesk_reset/` copies (Niamh 5.736 s matches the take to 0.01 s). The new take must play the same dir or the shot length changes by 0.9 s. State the dir in the take row.
- The game bar will print both sentences ("Worth a second look." is never heard). Same issue as the hook (exception 4). Decide once: leave the bar as it prints (M11 says no mask and it is harmless on 16:9 and 1:1) or mask and burn "We've had a few callers" [23] / "pushing for password" [20] / "resets this week." [17]. The old fallback captions for E1 (the 28-character lines) are void.
- Stale in r2 when it changes: the shot table row and total, the "Clearances" paragraph ("Anjali ends 63.76"), the `.srt` cue, the "Cast cut points" row for E1, the t05 take row (t05 no longer feeds the cut; its flag and Darren mute work can be dropped from the cut's dependencies), owner question 3, and `office` in the scale table (a person-chat shot, so scale 1 / 1.125 / 1 like the hook, not "2 on Anjali and the spare PC").
- Clearance: v16 must end 0.3 s before Anjali's onset. With in = onset - 0.30, v16's gate is the lesson shot's end minus 0.30 s, which the table already uses.
- T7 note (outside this lens): the cut now ends on a portrait chat that mirrors the hook. That is the ruling; it is not a finding.

### M5 (Major, depends on the probe). 9:16 and 1:1 geometry of the person-chat band

From the CSS (not yet confirmed by the probe): in the desktop layout the caption band is a flat full-width strip with content up to 1200 px, dialogue in the left column and choices in a right column of up to 48%. In the phone layout (viewport <= 600 px wide) the band stacks under the portrait, dialogue 24 px, choices 16 px, choices full width.

Consequences the script has not worked through:
- 9:16 at 1.125 shows 540 source px across. A 1920 px viewport take cannot put line and menu in 540 px: the hook's line ("Helpdesk's had a run of odd reset calls lately.", 47 characters at 30 px, roughly 700 to 800 px wide) is cut at both edges, and the hook has no narrow take (`t01` is the 1920 px take). Fix: in 9:16 treat the hook as a failed bar under M11/M12 and burn the exception-4 caption in that aspect, "Helpdesk's had a run of odd" [27] / "reset calls lately." [19], with the bar masked or cropped out. Record the decision in the script, because exception 4 currently speaks of 16:9 only.
- t02b ("panels at about 540 px wide") for a person-chat only works as a real viewport at 540 px (the `max-width: 600px` media query then switches to the phone layout). A capped panel inside a 1920 px viewport keeps the desktop layout. Specify the viewport: record t02b at 540 x 960, which is the 9:16 window at source scale 1, and use it for 9:16 at 1.125 (whole frame) and 1:1 at 2 (540 x 540 window on the lower part: caption, choices, bottom of the portrait).
- The scale table row "call_open, hold, dodge, lands" says 1:1 is "1 (t02b if the menu clips)". Scale 1 of a 540 px wide take leaves 270 px blank each side, and scale 1 of the 1920 take shows a 1080 px window of a 1200 px band (left edge and the menu column clipped). Replace with "2 (t02b)" for the menu shots; `call_open` can stay on the 1920 take at 1 with the window centred on the band.
- `research` 9:16 "1.125 (t02b)" and 1:1 "2 (t02b)" are consistent with the above if the research pages are narrow enough at 540 px; the script already lists the fallback.
- The call view's status bar and the self-view picture-in-picture (176 x 132 at top 44 in video-call mode) sit in the corners and must be out of the 9:16 and 1:1 windows or hidden; the script mentions the "playtest" label and the player portrait only for 16:9.

### M6 (Major). Edit-list settings the script does not state: cast shots need `dialogue: true`; the duck leaves the music nearly inaudible

`mix-audio.mjs` ducks music under every shot with `audio.duck_music` and under every VO cue by `duck.db` (-10), merging windows. Neither the shot table nor the takes table says which shots carry `dialogue: true` (lint then demands `audio.dialogue`, `audio.duck_music` and `lines[]`). With the cast shots hook, call_open to lands, office, plus v1, v14, v5, v15, v9, v11, v16, only and cta, the music is under a -10 dB duck for nearly the whole film, and for the single 27 s block from 19.9 to 46.5 s. The alignments in M3 are right on paper and mostly inaudible. Fix: add one line to the edit notes: "`dialogue: true` on hook, call_open, hold, dodge, lands, office; `lines[]` for every cast cue (feeds the `.srt`)", and 5 to 10 ms fades at each cast cut (GUIDELINES says every cut). Do not spend rounds on the music alignment beyond the `music.start` change in M3.

### m1 (minor). Hook out point sits 0.053 s before the next sentence

t01: sentence 1 ends 7.123, the next word is at 7.303 (-35 dB), a 0.18 s gap. The script's out 7.25 leaves 0.053 s before "Keeps" and a plosive onset can start earlier than the detector says. Cut at 7.20 (0.077 s after the word, 0.10 s before the next). The shot becomes 4.21 s; fold the 0.05 s into the open card.

### m2 (minor). Exception 4 contradicts M11

M11 says no mask and no trailer caption on a cast line; exception 4 masks the hook bar and burns a caption if the bar prints sentence 2. ca17 r5's mask exception is still waiting for a CA0 yes. The shot has 4.26 s and the bar text (13 words) reads in about 3 s, so leaving the bar as printed costs nothing for the muted viewer. Say "leave the bar" as the default for 16:9 and 1:1 and keep the burned caption only for 9:16 (M5).

### m3 (minor). v5 caption break splits an article from its noun

"Ring the desk as the" [20] / "locked-out manager." [19] breaks inside the noun phrase (M5 asks for breaks between phrases). Use "Ring the desk as" [16] / "the locked-out manager." [23]. All other caption lines were counted (all <= 28): v1 23/27/13, v14 26/21, v15 27, v9 19, v11a 17/13, v11b 15, v16 15/13 then 24, card and chip lines 12 to 27. v14 breaks well. v16's two cues are 4.2 s long in total at the most; give cue 1 the first 1.6 s and cue 2 from the "Ring" onset of the voiced clip (read it from the clip, not from the estimate).

### m4 (minor). v14 estimate is low; the gate still passes

The script's 3.9 s (3.6 to 4.3) is below the measured reads for 10 to 11 words (3.98 to 5.95). Use 4.0 to 5.0 for planning. The slot (6.00 s from cue start) passes at the top. It only matters for the 8 or 9 beat choice on `topic` (M3 table).

### m5 (minor). Hold shot opens on a silent question and a menu

For its first 0.9 s (or 1.4 s after the M1 fix) the hold shot shows Leila's question in the bar with no audio, because her question is not in the cut. That is fine for the story (the bar carries it, the pinned question in the next shot repeats it), but the take must keep the question text in the bar for the whole of that lead-in. Check on the dry run that the bar does not clear when the menu opens.

### m6 (minor). Four things the dry run has to measure before the in and out points are final

(1) Click-to-onset latency: the script assumes 0.40 s (hold), 0.32 s (dodge), 0.30 s (lands). Each gives the cursor-to-voice lag the viewer sees; above 0.6 s the click looks disconnected. (2) The first frame 0.30 s before the greeting onset: it must be the connected call, not the "start call" prompt. (3) That the game's subtitle appears with the audio onset, not 0.28 s earlier as the t01 `h1-audio-start` mark did. (4) How the `who` blank is filled before "Morning, it's {who}" can show (already in the t02 row).

### m7 (minor). Narrator-free stretch of 15.7 s

From v15's end (about 27.4 s as written) to v9 at 44.7 s the picture is carried by cast lines and captions only (the dodge and the payoff). S1 allows it (cast lines count) and the beat is the episode's own image (T9). If the owner wants a sell line there, the only gap that fits is the dodge menu's reading time, and a narrator over the menu would fight the reading. Not recommended; noted so the choice is explicit.

### m8 (minor). Close: spoken words on screen by the cue

`only` cue at +1.0 with the card lines due at about 0.8 (M13 probe timing): fine. `cta` cue at +0.2 into stage 2: the plate must be fully on screen by 70.5 s in the old table (0.2 s after the split). Check the lint still at stage 2 with the cue's start; if the plate animates in over 0.4 s, move the cue to +0.4 (the tail then drops from 0.80 to 0.60; at 6 beats the plate has 4.09 s, so the tail is 0.64 at +0.4). Two of the three "Also inside" chips ("Sign-in prompt floods", "Number matching") are both the cut MFA feature; a muted viewer reads them as one thing twice. Swap "Number matching" for another episode item (S5 says the row shows the episode is wider than the lesson).

### m9 (minor). Take notes

- t04 re-take: the specified holds (list >= 5.5 s, each card >= 7 s) cover every use in the table: list 4.77 s (7 beats), first card 6.13 (9 beats), second card 6.13 (9 beats). The in-point hazard from 23 Nov stands (the "Take the calls" panel to 3.9 s, rules text to 5.5 s, list clean from 6.2 s): the take must hold the list from after the intro panels, as the row says.
- `t02` marks list `payoff_41_end` but the dry run should also mark the 8.10 s cut and check `silencedetect` on the cut audio (between clip 7.83 and 8.40, 0.3 s from each), as ca07 r10 does for its voicemail cut.
- t02b needs the viewport set (M5), and the `playtest` label and player portrait check applies to it too.

## 3. Sound-off follow-through (what a muted viewer gets, in order)

| Shot | What carries it muted | Holds up? |
|---|---|---|
| hook | game bar (Niamh, 13 words, 4.26 s) | yes at 16:9 and 1:1; 9:16 needs the burned caption (M5) |
| open | v1 caption, title card | yes |
| topic | v14 caption plus card header and four facts | yes, 6 s |
| red_card | title and v5 caption | yes |
| call_open | bar: greeting | yes |
| hold | bar: her question, then "No rush, I'll wait."; click on "One second..." | thin at 0.5 s of menu (M1) |
| research | v15 caption, pinned question, page | the pick is quick (M1) |
| dodge | bar: offer, then "Oh, the conference, of course."; menu | the player's reply is seen for 0.72 s (M1); the link to the conference page is by memory |
| lands | bar: whole payoff line; menu before it | the line reads as it plays; the trigger is on screen 0.5 s (M1) |
| blue_card, queue_list, lesson | title, v9 / v11 / v16 captions, card | yes |
| office | game bar (Anjali's line) | yes if M4 is done |
| also, close | card lines, chips, plate | yes |

The muted story is followable from the bar and cards, but the "open-book" mechanism (she waits while you look; the callback is dodged with what you found) rests on three menu glimpses of 0.5 to 0.7 s each. M1 fixes that.

## 4. What is checked and fine

- Every VO line fits its slot at the top of its realistic range, with lead 0.2 s and tail >= 0.3 s. M3 and M4 pass. Tails under 0.8 are v1 (0.39), v5 (0.56), `only` (0.65) as recorded; M3's table closes v1 (0.82), improves v5 to 0.67, and leaves `only` at 0.38 (still above the 0.3 floor; use 10 beats for `also` if you want the 0.65 back).
- No narrator over any cast line, and none over verdict buttons (none in frame). Clearances 0.33, 0.86, 0.54, 0.60, 0.45, 0.60 are met by the measured speech ends.
- Cast cuts sit in real gaps: payoff (0.27 / 0.30), reply (0.16 / 0.16), hook (0.13 after the word, 0.053 before the next, see m1), hold line and greeting end in clip tails.
- Shot sums add up to 74.36 s. Caption lines are all <= 28 characters. `only` (4.752 s) and `cta` (3.048 s) are under the script's ceilings (5.10, 3.55). Hook is 4.26 s (limit 5.0). No em or en dashes in the VO text.
- Integer pixel scales: every row uses 1 / 2 (16:9, 1:1) and 1.125 (9:16 = output scale 2, which is also what makes the 16 px menu 32 px there). No push-ins. The fixes above only change 16:9 and 1:1 call rows from 1 to 2.
- Chapter cards: red card 3.30 s and blue card 2.80 s give the title >= 2.0 s after the flip (0.4 to 0.53 s).

## 5. Things that depend on the parallel call-UI probe

M1 (do bar and menu share a 960 x 540 window at scale 2; does the menu show with the line or after it), M5 (desktop vs phone layout in the take, status bar and picture-in-picture positions, whether t02b at 540 x 960 renders the stacked layout), the research page column width (the script's "960 px or narrower" test), the research text size (M18: staff reference at 32 output px), and m6's four latencies. If the probe shows the menu appears only after the audio ends, M1's dodge figures still hold; if it shows line and menu together, the hold and lands windows can be shorter by about 0.5 s each.
