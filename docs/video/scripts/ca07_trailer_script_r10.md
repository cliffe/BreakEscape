# ca07 trailer script, round 10 (Cloned voices): the voicemail is heard

## Changes since r9

- **R5 minors (28 Nov); script closed after five review rounds.** Hook gap 0.656 s; "2.87 or less"; the re-time sentence (175 to 170 to 177); scenario line references re-pinned to HEAD; the waveform assertion is the sum of all bar heights across three marks 0.15 s apart.
- **Option B (a genuine voicemail before the cloned one) is gone, and so is owner question 9.** It was rejected because, with the sound off, the two cards differ only by "in your contacts", which teaches the wrong cue, and because it breached three reviewed floors.
- **The 19-beat late-load branch is gone.** Beat 8 is always 18 beats and lands stays at 12. The in-point is now V minus 1.264 s, so the speech clears the cut by 0.301 s. A load time L over 1.064 s means retake; 0.864 to 1.064 s is accepted by CA0 ruling (see Cast lines).
- **Beat 8 chip is `HIS VOICE, COPIED`** (was `A VOICEMAIL`), so a viewer with the sound off is told the voice is a copy.
- **Beat 8 shows the loading state** ("Loading, press to cancel", "Loading the voicemail.") before "Stop"; the dry run checks the longer label does not wrap the status line.
- **The take asserts reduced motion is off** and that the summed height of all the waveform bars changes during play. `vm-block` includes the "Ravinder" speaker label.
- **Stale figures re-derived from the beat table** (0.42135 s a beat, 177 beats, 74.579 s): music end 166.009 s, spare 0.91 s, close split 70.365 s, fade out from 72.079 s, lesson body at 59.604 s, no spare beats, the voicemail line is 16 words at 2.66 words a second, owner questions 7 and 8.
- **v25 is retired** in the reserve table and the sources, and its caption must never be reused over beat 8 (M9).
- **The voicemail `.srt` cue is split in two**, so the `.srt` has 18 cues.
- **R2 fixes (28 Nov).** Load band 0.864 to 1.064 s accepted (press at 0.2 to 0.4 s, cursor may already rest on the control); `vm-block` is the union of the idle, loading and playing boxes, with a dry-run-only POST /tts delay of about 0.5 s to catch the loading label; a wrapped status is measured and sent to CA0 as stills, not restyled; shot-level `"dialogue": true` on the voicemail; option B leftovers removed from the takes doc.

Beat 8 plays the voicemail card's Play control (feature f2fd9db66, minors 6d98d4ca6, 28 Nov): the card opens idle, the cursor goes to "Play voicemail", the press shows the loading state and then "Stop" with "Playing." and the waveform steps, and the viewer hears the copied voice say the transcript's first line: "Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile." The card's own transcript line is the caption (M11, M12). The cut falls in the clip's pause before "The Leeds site", so the deposit and the amount are never heard. The voice says both halves of the scammer's move itself, and M9 forbids a narrator over a cast line, so v25 ("Sounds like Ravinder, your boss, and says don't ring him.") is dropped: no new narrator line, nothing needs voicing.

Length is **177 beats (74.579 s)**, the M10 ceiling. Beat 8 is 18 beats (7.584 s) and no beat is spare.

Clips measured (`ffprobe`; `silencedetect` at -40 dB, 0.15 s): cloned `tts_cache/ca07_voice_ceo/9f65ffb263fbd9ba1e59c3b1729ad778.mp3` is 26.040 s; speech "Hi, it's Ravinder." 0.00 to 1.57, "I'm on a borrowed phone ... my mobile." 1.86 to 6.02, pause 6.02 to 6.78, then "The Leeds site ...". At -50 dB the "mobile" tail reaches 6.25 s and the next onset is still 6.78 s. The genuine clip `b4b3574d652bb3b2e817935bf42d902b.mp3` (16.848 s) is not used in the cut.

Takes: `t05c_cloned_play` and `t05d_cloned_play_narrow` cover beats 8 and 9 (to capture; `docs/video/takes_ca07.md`).

Music: `length` 74.579; the trailer ends at 166.009 s of the track, 0.91 s before its silent tail (166.92 s). Keep `start` 91.43 (default); moving it 5 beats earlier (89.323) would restore the end spare and keep the grid phase, but changes what plays under the hook.

Status: script round 10, 28 Nov 2026. Not captured, not rendered. Owner sign-off of the beat-8 change via CA0. Length 74.579 s (177 beats).

**This replaces a shipped trailer.** The v3.1 finals exported on 25 Nov (hacktivity-videos fd08a86) came from `ca07_trailer_script.md` and `tools/video/edits/ca07_trailer_r1.json`. They stay up until the new finals are exported (question 1).

Scenario files read at 284e2624e: `scenarios/ca07_voice_ceo/scenario.json.erb` ("att"), `scenarios/ca07_voice_ceo_defend/scenario.json.erb` ("def"), `scenarios/_office_kit/ink/graham_whitfield_ambient.ink` ("graham"). The voicemail card data (def `:105` to `:160`: `audio.voiceId`, transcript lines, durations 0:17, 0:26, 0:20) was read at 531194f68. Take marks and audio measured from `~/video-takes-local/ca07/takes/` on 27 Nov (`silencedetect` at -40 dB for speech).

## The thread, in one sentence

A scammer copies the boss's voice and rings finance for a payment, so the voice proves nothing and you ring back on a number you already hold.

## What this cut does

- One sentence says the threat over the finance phone's own list of calls, and the cursor comes to rest on the call from a stranger's number.
- The scammer's half is short: write the email in the boss's name, then watch finance reply "I'll release it now and keep it quiet".
- The defender's half shows two arrivals, each with a chip: a voicemail the viewer hears played, in the boss's copied voice, saying not to ring him, and the email that backs it. Then Graham, whose call from the boss is still on the line from the opening, asks his question.
- Graham asks "Go ahead?". The two answers are shown at a size that can be read, the cursor rests on the tempting wrong one, the right one is picked, and Graham says it aloud. The narrator then gives the principle.
- Close: the "The only..." line under the wordmark and an "Also inside" text row on the card, then "Learn on Hacktivity.co.uk".

The learner plays the scammer and then the defender. Nothing in the cut frames either seat as an audit or an authorised test.

Music: as `ca07_trailer_r1.json`. PeaceFolk "Quiet Reflection", start 91.43 s, gain -5 dB, fade out 2.5 s, duck -10 dB under VO. `music.length` and `length` are 74.579. The file is 168.600 s long and is silent from 166.92 s, so the trailer ends at 166.009 s of the track with 0.91 s spare. The track also fades itself from about 158 s (66.6 s into the trailer); measured in 0.5 s windows it is about -17 dB at 158 s, -27 dB at 162 s, -30 dB at 164 s and -44 dB at 166 s. The close's split (70.365 s into the trailer, 161.795 s of the track) sits at about -27 dB, and the 2.5 s `fade_out` from 72.079 s works on a signal that is nearly gone. The plate and the CTA play close to unaccompanied. That suits a call to action and matches the shipped cut; it is not a mix fault. `fade_out` could be 1.0 s with no audible difference.

Beat grid: 142.4 bpm, `beat.period` **0.42135** (60 / 142.4; the shipped r1 edit list's 0.4213 is replaced). Every cut is a whole number of beats from the start (M10). Times below are beats x 0.42135, rounded to the millisecond, computed by script.

## Beat table

| # | Beats | Time (s) | Dur (s) | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 0–7 | 0.000–2.949 | 2.949 | hook | `t01r_graham_call` (retake, speech bubble left on). In = G1 speech start minus 0.3 s. Graham at his desk, the call on hold. **Cast line: the game's own subtitle (Graham's speech bubble) is the caption** (M11, M12): no burned caption, no mask, and it stays up for the whole shot. Chip `THE BOSS IS CALLING` | the call arrives, and the viewer learns who Ravinder is | none | Graham: "Ravinder's on the line, from his mobile." |
| 2 | 7–22 | 2.949–9.270 | 6.320 | open | `ca-open`: Cloned voices / Brightwell Foods | title | **v1** | none |
| 3 | 22–36 | 9.270–15.169 | 5.899 | topic | New take `t04c_finance_line_listonly_narrow`: the finance phone's list, five rows, the count and step tabs hidden. At 2.0 s the cursor moves onto the row "07700 900771 (not in your contacts)" and rests there, the row's hover state showing. Nothing is clicked. Chip `FINANCE OFFICE` | names the threat over the calls themselves, and points at the one that is the copy | **v20** | none |
| 4 | 36–44 | 15.169–18.539 | 3.371 | red_card | Chapter card, attack colour, title only: "You're the scammer" | seat change | **v21** | none |
| 5 | 44–55 | 18.539–23.174 | 4.635 | build | New take `t02c_attack_reply`: the compose pane, From filling in as the chief executive (name, then address). "Send as" line hidden. Chip `THE EMAIL` | the email exists to make the call believable | **v4** (voiced) | none |
| 6 | 55–67 | 23.174–28.230 | 5.056 | lands | Same take: Tom Reilly's reply open, sender, subject and the one line "Of course, I'll release it now and keep it quiet until you're back." Chip `FINANCE REPLIES` | the scam works on a person, in his own words | **v23** | none |
| 7 | 67–74 | 28.230–31.180 | 2.949 | blue_card | Chapter card, defend colour, title only: "Now it's your phone" | seat change | **v24** | none |
| 8 | 74–92 | 31.180–38.764 | 7.584 | voicemail | New takes `t05c_cloned_play` (16:9) and `t05d_cloned_play_narrow` (9:16, 1:1): the voicemail from "07700 900771 (not in your contacts)" open and idle, the row the cursor rested on in beat 3; header, waveform, the "Play voicemail" control and the transcript's first line only, with its speaker label "Ravinder". The cursor reaches (or already rests on) the control and presses it. For the L seconds of loading the button reads "Loading, press to cancel" and the status line "Loading the voicemail."; then it reads "Stop" with "Playing." beside it and the waveform steps. The dry run checks the longer loading label does not wrap the status line or move the transcript. The copied voice says "Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile." Verdict buttons hidden. Window: in = V minus 1.264 s, always 18 beats (see Cast lines). **Cast line: the card's transcript line is the caption** (M11, M12): no burned caption. Chip `HIS VOICE, COPIED` | the copied voice, heard, and the scammer blocking the ring-back | none (M9) | Cloned voicemail (`vm_voice_ravinder_cloned`): "Hi, it's Ravinder. I'm on a borrowed phone, mine's died, so don't bother trying my mobile." |
| 9 | 92–101 | 38.764–42.556 | 3.792 | email | Same take (`t05c`/`t05d`): the email "Need this paid today" opened; subject and From line only, body hidden. Chip `THEN AN EMAIL` | the same trick as beat 5, now arriving | **v26** | none |
| 10 | 101–118 | 42.556–49.719 | 7.163 | office | `t01r_graham_call`, bubble left on. In = G2 speech start minus 0.3 s. Graham turns with the question. **Cast line: the game's own subtitle is the caption** (M11, M12): no burned captions, no mask, and the bubble stays up for the whole shot. Chip `STILL ON THE LINE`, on from the first frame | the call from the opening, still live, now with a question | none | Graham: "Sounds just like him. Ashcarr Haulage have changed bank, and he wants them paid today. Go ahead?" |
| 11 | 118–136 | 49.719–57.304 | 7.584 | pick | New takes `t06_graham_pick` (16:9) and `t06b_graham_pick_narrow` (9:16, 1:1), game subtitle bar left on: the two answers in frame from the first frame, at 32 output px in every aspect (a scale-2 inset at 16:9 and 1:1). The cursor rests on "Go ahead. It's his own mobile on the screen, so it's him." from 0.4 s to 3.2 s, moves up and clicks "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file." at 3.7 s. Graham's reply is captioned by the game's own subtitle bar (M11, M12): no burned caption, no mask, bar on for the whole shot. Chip `HIS VOICE. HIS NUMBER.` | the viewer reads the trap, then plays the answer | none | Graham: "You're right. I'll hang up and ring them both myself." |
| 12 | 136–150 | 57.304–63.203 | 5.899 | lesson | Chapter card, defend colour: "A voice proves nothing", then the body "Ring back on a number / you already hold" | the principle behind the pick | **v27** (the lesson) | none |
| 13 | 150–167 | 63.203–70.365 | 7.163 | also | `ca-close`, stage 1: Cloned voices / the "The only..." line under the wordmark / "Also inside:" text row (three topics) | the course claim, and breadth | **only** (batch clip) | none |
| 14 | 167–177 | 70.365–74.579 | 4.213 | close | `ca-close`, stage 2: plate "Learn on Hacktivity.co.uk" | CTA | **cta** (batch clip) | none |

Total 177 beats = 74.579 s (7 + 15 + 14 + 8 + 11 + 12 + 7 + 18 + 9 + 17 + 18 + 14 + 17 + 10), exactly the M10 ceiling (178 beats would be 75.000 s, at the limit and not under it). 70.365 s (167 beats) is the floor. Lands has 12 beats and the pick 18; close stage 1 has 17 and the plate 10, because the voiced CTA clip needs its lead, 3.048 s and a 0.8 s tail. Hook 2.949 s (limit 5.0). No shot over 4 s is without a narrator or cast line (S1).

T4 pair: the first-half trick is an email in the boss's name written to back a cloned call (v4). The defend half opens on a voicemail in the boss's voice (beat 8) and the email that backs it (beat 9). They are two different emails built on one trick; no line says the viewer wrote the second.

T3, two arrivals and a call still on the line: the chips `HIS VOICE, COPIED`, `THEN AN EMAIL` and `STILL ON THE LINE` run across beats 8, 9 and 10. The voicemail, heard in beat 8, comes from a stranger's number and says his own phone has died; the call on hold shows his own mobile on the screen. In the episode the voicemail and the call are separate attempts with different asks (def `:219`; att `:1082`), and the call is the one the hook opens on (att `:1075`), not a later one. So the third chip says the call is still on the line (Graham has just heard the voice, and the hook's own phrase was "on the line"), claims no new arrival, and does not chain the call to the voicemail. Graham's "Sounds just like him" and the wrong answer's "his own mobile on the screen" are read against that call.

T9, this episode's own image: the voice. Graham's "from his mobile" (hook), the cursor resting on the stranger's number (beat 3), then that voicemail played aloud in the boss's copied voice (beat 8), and Graham's "Sounds just like him" (beat 10). The viewer hears the clone for 6.0 s; the waveform steps while it plays, so a muted viewer still sees it is audio, the transcript line carries the words, and the chip says the voice is a copy. The step animation stops under `prefers-reduced-motion: reduce`, so the take asserts reduced motion is off. The clone is hard to tell from the real Ravinder by ear: the owner heard both and kept them so, because that is the lesson the card then states ("A voice proves nothing"). Builder footage (the compose pane) is 4.635 s against the 6 s guide. Email views are on screen for 13.483 s (beats 5, 6 and 9) and the voicemail for 7.584 s; message panels total 26.966 s.

S6, the choice in frame (beat 11): the wrong answer is "Go ahead. It's his own mobile on the screen, so it's him." (graham `:92`), 57 characters. A sensible person could pick it, because the caller's number does show as Ravinder's saved mobile (att `:419`, `:424`); it is also what the hook's "from his mobile" sets up. Both answers are on screen for 3.7 s before the click (about 15 characters a second for the wrong one), and the cursor rests on the wrong one for 2.8 s to say which to read. The game draws the answers in 16 px text, so every aspect shows them at twice that. The right answer (78 characters) does not need reading: Graham's reply says it aloud and in the caption.

## VO table

Voice: Sulafat, ca15 style. Every clip is measured (`ca_final5_vo_measured.json`; the four reused clips v1, v4, `only` and `cta` were measured earlier). The rate and stops reads are the old script estimates, kept for comparison; the measured clip governs. Each line starts at its lead after the cut: 0.2 s, except `only` (1.0 s, the moment its words appear on the card). Window = cut minus line start. Slack = cut minus line end, which is the tail; M17 needs 0.8 s or more and M3 needs 0.3 s. Max clip = shot length minus lead minus 0.3 s. `vo[].end` = the shot's cut minus 0.1 s, so the caption holds for the whole shot; the audio length comes from the file.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Measured clip (s) | Words/s | Shot, start (s) | End (s) | Cut (s) | Window (s) | Slack = tail (s) | Max clip (s) | `vo[].end` (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 5.112 | 1.76 | open, 3.149 | 8.261 | 9.270 | 6.120 | 1.008 | 5.820 | 9.170 | cached, shared (`~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | Someone copies your boss's voice and rings finance for a payment. | 11 | 0 | 6.27 | 5.45 | 4.824 | 2.28 | topic, 9.470 | 14.294 | 15.169 | 5.699 | 0.875 | 5.399 | 15.069 | voiced |
| v21 | First, you're the scammer. | 4 | 1 | 2.28 | 2.28 | 2.064 | 1.94 | red, 15.369 | 17.433 | 18.539 | 3.171 | 1.107 | 2.871 | 18.439 | voiced; `onCard: "hide"` |
| v4 | Write a phishing email to back up a cloned call. | 10 | 0 | 5.70 | 4.95 | 3.480 | 2.87 | build, 18.739 | 22.219 | 23.174 | 4.435 | 0.955 | 4.135 | 23.074 | cached (`~/video-takes-local/ca07/vo/Sulafat_v2/trim/v4.mp3`) |
| v23 | Tell finance: pay today, and keep it quiet. | 8 | 2 | 4.56 | 4.56 | 3.432 | 2.33 | lands, 23.374 | 26.806 | 28.230 | 4.856 | 1.424 | 4.556 | 28.130 | voiced |
| v24 | Now it's your phone. | 4 | 0 | 2.28 | 1.98 | 1.296 | 3.09 | blue, 28.430 | 29.726 | 31.180 | 2.749 | 1.453 | 2.449 | 31.080 | voiced; `onCard: "hide"`; accepted fast take under M3 (3.09 w/s; the transcript matches) |
| v26 | Then an email backs it up. | 6 | 0 | 3.42 | 2.97 | 1.848 | 3.25 | email, 38.964 | 40.812 | 42.556 | 3.592 | 1.744 | 3.292 | 42.456 | voiced; accepted fast take under M3 (3.25 w/s, inside the 3.5 limit) |
| v27 | A voice proves nothing. Ring back on a number you already hold. | 12 | 1 | 6.84 | 6.24 | 4.512 | 2.66 | lesson, 57.504 | 62.016 | 63.203 | 5.699 | 1.187 | 5.399 | 63.103 | voiced; `onCard: "hide"` |
| only | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 4.752 | 2.31 | also, 64.203 | 68.955 | 70.365 | 6.163 | 1.411 | 5.863 | 70.265 | batch clip (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3`); `onCard: "hide"`; cut is the split |
| cta | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 3.048 | 0.98 | close, 70.565 | 73.613 | 74.579 | 4.013 | 0.966 | 3.713 | 74.479 | batch clip (`.../trim/cta.mp3`); `onCard: "hide"` |

Shortest slack: v20 at 0.875 s. No clip is over its max. Words a second: v24 3.09 and v26 3.25 are over the 3.0 script estimate cap and are accepted as real takes under M3 (the limit is 3.5); every other clip is 2.87 or less.

Batch clips (M16): the fixed line and the CTA are the two shared clips above, cited by path. This script's ceilings are 5.863 s for `only.mp3` and 3.713 s for `cta.mp3` (lead 0.2 s; was 3.813 s at 0.1 s). The `cta` clip (3.048 s) does not fit an 8-beat plate, so the plate is 10 beats (lead 0.2 s + 3.048 s + 0.966 s tail) and stage 1 is 17. If either clip is re-voiced longer than its ceiling, one more beat moves the same way between the two stages (17/10 to 16/11 gives `only` 5.442 s and `cta` 4.234 s); stage 1 cannot go below 16 beats without the chips losing reading time.

v25 ("Sounds like Ravinder, your boss, and says don't ring him.", 3.936 s) is retired: beat 8 carries the voicemail itself, and M9 allows no narrator over it. Its voiced file stays on disk, unused, and **its caption must never be reused over beat 8**. Reserve lines are not needed for the six narrator lines still used (all voiced and inside their max). They stay here in case a line is re-voiced (swap, never trim):

| id | Reserve wording | Words | Stops | Governing read (s) | Gate with reserve (s) | Caption |
|---|---|---|---|---|---|---|
| v20 | Someone copies your boss's voice and asks finance to pay. | 10 | 0 | 5.70 | 1.263 | "Someone copies your boss's\nvoice and asks finance\nto pay." (26, 22, 7) |
| v21 | You're the scammer. | 3 | 0 | 1.71 | 1.039 | "You're the scammer." (19) |
| v23 | Tell finance to pay today, quietly. | 6 | 1 | 3.42 | 1.858 | "Tell finance to pay today,\nquietly." (26, 8) |
| v24 | Now, your phone. | 3 | 1 | 1.785 (stops) | 0.964 | "Now, your phone." (16) |
| v26 | Then comes the email. | 4 | 0 | 2.28 | 1.733 | "Then comes the email." (21) |

The v20 reserve keeps the cost ("to pay"). v27 is the lesson and has no reserve.

### Re-time after voicing (M17), done

Each voiced shot is set to the fewest whole beats that hold its lead, the measured clip and a tail of at least 0.8 s, with the floors where the picture has text to read (lands 12 beats, voicemail 18 (a cast line), email 9, close stage 1 17, the lesson card's body at least 2.0 s on screen; the cards keep their reading time, so the blue card stays 7 beats).

| Shot | Before (beats) | Lead + clip (s) | After (beats, s) | Tail after voice (s) |
|---|---|---|---|---|
| open (v1) | 14 | 0.2 + 5.112 | 15, 6.320 | 1.008 |
| topic (v20) | 17 | 0.2 + 4.824 | 14, 5.899 | 0.875 |
| red card (v21) | 7 | 0.2 + 2.064 | 8, 3.371 | 1.107 |
| build (v4) | 10 | 0.2 + 3.480 | 11, 4.635 | 0.955 |
| lands (v23) | 13 | 0.2 + 3.432 | 12, 5.056 (floor; 11 would fit) | 1.424 |
| blue card (v24) | 7 | 0.2 + 1.296 | 7, 2.949 (card reading time; 6 would fit) | 1.453 |
| voicemail (cast) | 13 | press, then 6.019 s of speech | 18, 7.584 (see Cast lines) | 0.301 to the cut, inside the clip's own pause |
| email (v26) | 10 | 0.2 + 1.848 | 9, 3.792 (floor; 7 would fit) | 1.744 |
| lesson (v27) | 18 | 0.2 + 4.512 | 14, 5.899 | 1.187 |
| also (`only`) | 17 | 1.0 + 4.752 | 17, 7.163 (floor) | 1.411 |
| close (`cta`) | 9 | 0.2 + 3.048 | 10, 4.213 | 0.966 |
| pick | 16 | cast line | 18, 7.584 | n/a |

Five beats were freed by voicing (175 to 170), two were spent on the pick and five on beat 8's voicemail play (13 to 18). The total is 177 beats, 74.579 s, with no spare beat.

Option logged so it is not lost: the pick shows the good path only. Graham's "There we are. Paid." (graham `:94`) shows what the wrong answer costs. A flash of the wrong pick and that line needs about 3 s (7 beats); no beat is spare, so it fits only by taking beats from the open or the plate. It also needs a second run of the pick take choosing the wrong answer (question 7).

### Cast lines

No narrator over any of them; narrator and cast never share a shot.

| Shot | Line | Speech in the source (s) | Length (s) | In the shot (s) | Clear of the cut (s) |
|---|---|---|---|---|---|
| hook | G1 | existing `t01`: 6.243–8.436 | 2.193 | 0.300–2.493 | 0.456 (and 0.656 before v1) |
| office | G2 | existing `t01`: 11.593–17.731 | 6.138 | 0.300–6.438 | 0.725 |
| voicemail | cloned voicemail, first transcript line, 16 words | cached clip `tts_cache/ca07_voice_ceo/9f65ffb263fbd9ba1e59c3b1729ad778.mp3`: file 26.040 s, speech 0.00–6.02 (pause 1.57–1.86), then a 0.76 s pause (6.02–6.78) before "The Leeds site" | 6.019 | 1.264–7.283, the press at 1.264 minus L | 0.301 (the cut is at clip 6.320, 0.463 s before the next sentence) |
| pick | Graham's reply, 10 words | cached clip `tts_cache/ca07_voice_ceo/b3a015ec...mp3`: file 3.624 s, speech 0.312–3.245 (2.933 s), a 0.35 s pause after "You're right." (0.954–1.307) | 2.933 | 4.012–6.945, with the click at 3.7 s | 0.639 |

The G1 and G2 figures are speech measured from the audio (`silencedetect`), not the `bark1_start`/`bark2_start` triggers (5.539, 11.117) or the `audio-start` marks (6.119, 11.365), which are all early. They come from the 23 Nov take and are here to prove the beats fit. The retake sets the real windows by the same rule: in = speech start minus 0.3 s, out = in plus the beat length. On the existing take that is 5.943–8.892 and 11.293–18.456; the second out is before the "!" cue (about 19.0).

The reply runs at 3.41 words a second. The 3.0 cap is for narrator clips; this is game audio and cannot change, so its caption holds from speech start to 0.3 s before the cut (3.27 s, about 16 characters a second). Check the reply by `silencedetect` on the take as well; if the audio does not start at the click, move the window so the click stays at 3.7 s or later and the speech stays 0.3 s clear.

Voicemail window (beat 8). Let V be the voicemail's speech start in the take (`silencedetect`, not the `vm-playing` mark) and L the load time from the press to V. **In = V minus 1.264 s; out = in plus 7.584 s (18 beats, always).** The speech then runs 1.264 to 7.283 s in the shot and the cut falls at clip time 6.320 s, whatever L is. That is 0.301 s after "mobile" (the 0.3 s clearance of the other cast lines; the -50 dB tail reaches 6.25 s) and 0.463 s before "The Leeds site" (6.783 s), so neither the deposit nor the amount is heard. The cut must measure between clip 6.319 and 6.483 s (0.3 s clear of both words); on the take, check it by `silencedetect` on the cut audio, and apply 5 to 10 ms fades at the cut. The press shows at 1.264 minus L in the shot. **Accepted range: L from 0 to 0.864 s**, so the press is on screen at 0.4 s or later. **CA0 ruling: L above 0.864 s and up to 1.064 s is also accepted**, with the press at 0.2 to 0.4 s; the cursor may already rest on the control from the first frame, and the idle label shows for as little as 0.2 s. Above 1.064 s, retake. There is no 19-beat variant and lands stays at 12 beats. The voice runs at 2.66 words a second (16 words in 6.019 s); it is game audio and is not trimmed.

Attacker-side lines in the first half (S2 needs two): v4 "Write a phishing email..." and v23 "Tell finance: pay today, and keep it quiet." Both imperative, and v23 says who is told to keep quiet.

Sources (T11):

- v20: att `:5` ("the email in his name that would go with a cloned-voice call"); att `:409` ("How a voice gets copied"); att `:419` ("built the voice from recordings of him speaking in public").
- v21: the learner writes and sends the scammer's email (att `:527`–`:556`), so the seat exists (S3).
- v4: the owner's wording, 24 Nov (`docs/video/logs/ca07_VIDEO_LOG.md`).
- v23: att `:553`, the ask the learner can pick: "Release it today, and keep it between us until I'm back and can explain." It is addressed to finance. Beat 6 picture: att `:777`, Tom's reply when the email works.
- v24: att `:393` flip heading "Now it lands on you"; def `:84` ("You're covering the finance office's phone and inbox").
- Beat 8 (cast; v25 retired): def `:137` and `:148` (the stranger's number; "Hi, it's Ravinder... so don't bother trying my mobile."); def `:168` names this as the tell: it shuts off "ringing Ravinder back on the number you already hold".
- v26: def `:217` ("Need this paid today"); def `:219` ("I've left you a voicemail about it too"); def `:306`.
- v27: att `:415` ("Ringing back on a number you already hold, and treating the voice as no proof at all, is where the chain breaks"); graham `:32` ("A voice on the phone proves nothing by itself.").
- Hook and office: att `:1075`, `:1082`. Pick: graham `:87`, `:89`, `:92`.

## Burned captions

Every narrator line has a burned caption in all three aspects (M5) unless a card already shows the same words. Cast lines have none: the game's own subtitle is their caption (M11, M12). Caption size is one step down from the current CA caption size, set on the first render (M5). Each line is at most 28 characters; counts in brackets.

Narrator captions go in `vo[].caption`:

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13), as the shared clip's caption
- v20: "Someone copies your boss's\nvoice and rings finance\nfor a payment." (26, 23, 14)
- v21: "First, you're the scammer." (26). `onCard: "hide"`: the red card shows the words; keep the `.srt` cue
- v4: "Write a phishing email\nto back up a cloned call." (22, 25). Held to the cut, so it is still up when the address row fills at about 3.9 s
- v23: "Tell finance: pay today,\nand keep it quiet." (24, 18)
- v24: "Now it's your phone." (20). `onCard: "hide"`; keep the `.srt` cue
- v26: "Then an email\nbacks it up." (13, 12)
- v27: "A voice proves nothing.\nRing back on a number\nyou already hold." (23, 21, 17). `onCard: "hide"`; keep the `.srt` cue
- `only`: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19). `onCard: "hide"` in all three aspects: the same three lines are on the close card as `ca.only`; keep the `.srt` cue
- `cta`: "Learn on Hacktivity.co.uk." (26). `onCard: "hide"`; the plate shows it; keep the `.srt` cue

Cast lines (M11, M12) have no burned caption, no `caption_breaks`, no `speaker` and no mask. The game's own text layer is the caption and stays on for the whole shot: Graham's speech bubble in `t01r` (hook and office) and the chat's subtitle bar in `t06`/`t06b` (pick). The takes no longer hide either. The cues below are for the `.srt` only (times are seconds into the shot, from the speech measured on the new takes); the burned-caption "Off" times are void.

| Shot | Cue | Lines (characters) | On | Off | Note |
|---|---|---|---|---|---|
| hook (2.949) | G1 | "Ravinder's on the line,\nfrom his mobile." (23, 16) | 0.30 | 2.90 | `.srt` only; speech ends 2.49 |
| office (7.163) | G2a | "Sounds just like him." (21) | 0.30 | 1.55 | `.srt` only; speech 0.30–1.43 |
| office | G2b | "Ashcarr Haulage\nhave changed bank," (15, 18) | 1.59 | 4.10 | `.srt` only; speech to 3.99 |
| office | G2c | "and he wants them\npaid today." (17, 11) | 4.18 | 5.85 | `.srt` only; speech to 5.37 |
| office | G2d | "Go ahead?" (9) | 5.89 | 7.163 (the cut) | `.srt` only; speech 5.89–6.44 |
| voicemail (7.584) | VM1 | "Hi, it's Ravinder." (18) | 1.26 | 2.90 | `.srt` only; the card's transcript line is on screen for the whole shot; speech 1.264–2.836 |
| voicemail | VM2 | "I'm on a borrowed phone,\nmine's died, so don't bother\ntrying my mobile." (24, 28, 17) | 3.13 | 7.48 | `.srt` only; speech 3.126–7.283 |
| pick (7.584) | reply | "You're right. I'll hang up\nand ring them both myself." (26, 26) | 4.01 | 7.28 | `.srt` only; speech 4.01–6.95 |

All of these are re-set from speech measured on the new takes; the offsets from each speech start stay as above (G2: +0.00, +1.29, +3.88, +5.59; VM1 +0.00, VM2 +1.862).

The game's bubble sits over Graham, so it points at the speaker; M6 still forbids a speaker prefix. Graham is the centre of the frame at 9:16 and 1:1, and left of centre with his desk at 16:9 (see the framing table). Assumption: the bubble counts as the game's own subtitle for the world-view shots. The dry run must show it carries each line in full and stays on for the whole shot (hook 2.949 s, office 7.163 s). A shot where it does not keeps a burned caption until retaken (M12).

`.srt`: 18 cues. Ten narrator cues (v1, v20, v21, v4, v23, v24, v26, v27, `only`, `cta`, including the five whose burned caption is hidden) and eight cast cues (G1, G2a, G2b, G2c, G2d, VM1, VM2, the reply), which are in the `.srt` only, not burned.

Narrator caption size is one step down (M5), set in the edit layer on the first render, not here.

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | Cloned voices / Brightwell Foods |
| red_card | `ca` chapter, attack | Title "You're the scammer" (18). No body |
| blue_card | `ca` chapter, defend | Title "Now it's your phone" (19). No body |
| lesson | `ca` chapter, defend, `"reveal": { "at": [2.3] }` | Title "A voice proves nothing" (22). Body `"Ring back on a number\nyou already hold"` (21, 16), on at 2.3 s into the card (59.604 s); 3.6 s on screen. 2.3 s is measured: the clip is silent from 1.513 s to 2.136 s after "nothing", so "Ring back" starts at 2.136 s, plus the 0.2 s lead |
| also + close | one `ca-close` shot, 27 beats, 11.376 s, two stages | See below |

The close, written out as the edit list needs it (rule M13):

```json
"ca": {
  "name": "Cloned voices",
  "hacktivity": "Hacktivity",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["If you can't reach them", "How a voice gets copied", "When the call is real"],
  "stages": { "split": 7.163 },
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 }
}
```

- `timing` is in seconds from the close's start, and is the block already checked in stills in all three aspects for the shared close. With a split set and no timing the default stretch puts the tag after the split and stage 1 never shows.
- 0.0–1.0 s: the halves slide in, meet and shrink (0.4 s each), then the text. 1.0–7.163 s, stage 1: the three `only` lines (27, 23, 19), "Also inside:" (12) and the "Also inside" text row (23, 23, 21), stacked one to a line in 9:16 and 1:1; 6.16 s on screen. From 7.163 s (70.365 s), stage 2: the plate "Learn on Hacktivity.co.uk" (25). No `tagline`, so stage 2 shows the plate alone.
- `only` starts at 1.0 s into the close, as its words appear, and carries `onCard: "hide"`, as does `cta`. No caption sits at the foot, so the 1:1 chip stack has the room the caption would have taken. The muted viewer reads the line from the card. The voice ends at 5.752 s; the 1.41 s before the split is the chips' reading time.
- Lint and still, 27 Nov: a one-shot probe edit with this block, the 10.955 s duration (the close is now 11.376 s; the stage-1 frame is unchanged) and both batch clips went through `tools/video/remotion/scripts/lint-edit.mjs`. Result: only the two errors any one-shot probe gives (no `ca_open`; a seam on the first shot), no warnings. One still was rendered at 1:1 in stage 1 (frame 120, 4.0 s) with a 7.584 s split; the split has since moved to 7.163 s, which does not change the stage-1 frame. The wordmark, "Cloned voices", the three `only` lines, "Also inside:" and all three chips fit with no overlap; the last chip ends about 50 px above the frame's foot. Still due before the render: 16:9 and 9:16 in stage 1, and all three aspects in stage 2.

"Also inside" sources: if you can't reach them, att `:410` and def `:314` ("If you can't reach the person to check, ask someone who would know, such as the finance manager"); how a voice gets copied, att `:409` and def `:313` (the episode's own heading); when the call is real, def `:105`–`:131` (Ravinder's genuine voicemail from the train). No VO refers to the chips. None repeats the lesson, the faked number (in the cut) or Graham's bank-change line.

Seat labels: left `SCAMMER`, right `FINANCE`. Corner chips (`seat.chip`), in order: `THE BOSS IS CALLING` (19, hook), `FINANCE OFFICE` (14), `THE EMAIL` (9), `FINANCE REPLIES` (15), `HIS VOICE, COPIED` (17), `THEN AN EMAIL` (13), `STILL ON THE LINE` (17, office), `HIS VOICE. HIS NUMBER.` (22, pick). None is a game term. Each chip is on for its whole shot. The pick chip names both things that look right, which is what the lesson card answers.

## Framing per aspect

Whole-multiple scales only (16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875, which are output scales 1, 2 and 3). No push-ins. Every crop centre is a whole source pixel, given as the pixel over the source size to five places, so no window starts on a half pixel (the window is even in source pixels at every scale used). 9:16 windows (M14): 0.5625 shows 1080 source px of width, 1.125 shows 540 x 960, 1.6875 shows 360 x 640.

Caption footprint (M18), for every panel shot: a three-line narrator caption covers about the lowest 26% of the frame and a two-line one about 20%. The last line that must be read ends above 72% of the window's height, in every aspect. Where a panel can be placed freely, the must-read text goes in the upper half with nothing else in the window.

| Shot | 16:9 | 9:16 | 1:1 | Take per aspect | Window and text size |
|---|---|---|---|---|---|
| hook, office | 2, centre x 768 (`cx` 0.4), `cy` 0.66667 | 1.125, `cx` 0.30625 (centre x 588), `cy` default 0.5 (y 60–1020) | 2, `cx` 0.30625 (centre x 588), `cy` 0.66667 | `t01r` in all three | In the 23 Nov take the game canvas is x 288–1248 of a 1920-wide frame and Graham stands at x 548–628, about y 640. 16:9 at 2 is a 960 x 540 window on the room's full width (x 288–1248), so its centre is x 768, not Graham; he is left of centre with his desk. 9:16 at 1.125 is a 540 x 960 window, x 318–858: Graham in the middle with the whole desk. 1:1 at 2 is 540 x 540, x 318–858. Vertical centre at 16:9 and 1:1: y 720, so `cy` 0.66667 (720 / 1080; an unset `cy` is 0.5, y 540, which would cut the desk), window y 450–990, which puts the two standing colleagues (y 270–450) out of frame instead of cutting them through the body, and keeps Graham above the caption. Choose it on the retake so each bystander is whole or out, and re-derive every number from the retake's canvas position. The game's speech bubble is the cast caption (M11, M12) and must be in the crop: source x 358–818, y 455–545 in the 23 Nov take, to be re-measured on `t01r`. **Bubble against each window (M11 test: whole line, up while the line plays, about 32 output px), from the old take's figures only:** the bubble is 460 source px wide (x 358–818) and the 9:16 and 1:1 windows are 540 source px wide (x 318–858), so it fits with about 40 px each side; at output scale 2 a 16 px bubble line prints at 32 px. Unmeasured, listed under "Measure at take/edit": G2 is 18 words over 6.1 s of speech, so the bubble may be taller than 90 px or time out before the shot ends. An aspect that fails keeps a burned caption in the 28-character form (the 28-character cues are in the cue table under Burned captions, `.srt` only, with their times) until the take passes. **Flag**: 16:9 and 1:1 windows start at source y 450, so the bubble top is 5 px inside the edge (it will touch the corner chip row or the edge if the retake moves it up by 5 px); 16:9 (x 288–1248) and 9:16 (x 318–858, y 60–1020) hold it with margin. Not changed here: re-derive `cy` on the retake so the whole bubble is in with a margin. No other must-read game text in these shots |
| topic | 2, `cy` 0.26852 | 1.125, `cy` 0.46296 | 2, `cy` 0.26852 | `t04c` (narrow) in all three | The five rows are 496 x 293 source pixels. The kiosk frame sits at y 20–1060 of the 1080-px take and the top and bottom 20 px are black, so the window never starts above y 20. With the tabs and count hidden the list box is about y 79–377 (the dry run reports its top and the rendered window). 16:9 at 2 (960 x 540): window y 20–560 (centre 290, `cy` 0.26852), rows at output y about 118–714, above the v20 caption (from about y 800) and 72% of 1080 (y 777), no black strip. 1:1 at 2 (540 x 540): the same window y 20–560, rows at output y 118–714. 9:16 at 1.125 (540 x 960): window y 20–980 (centre 500, `cy` 0.46296), rows at output y about 118–714 of 1920, the caption from about y 1420; the rows sit in the upper part and the lower window shows the empty panel, which is accepted. Horizontal centre as the default (0.5, the list box is 496 wide). Row text is at twice source size; the dry run reports its height (16 source px or more gives 32) |
| build | 2, `cx` 0.5 (x 960), `cy` 0.26852 (y 290) | 1.125, `cx` 0.5, `cy` 0.46296 (y 500) | 2, `cx` 0.5, `cy` 0.26852 | `t02c` / `t02d` / `t02d` | Output scale = max(outW/sw, outH/sh) x zoom, as the topic row: 16:9 and 1:1 at 2 give a 960 x 540 and a 540 x 540 window, 9:16 at 1.125 gives 540 x 960, so output scale 2 in all three. Source rectangle: 16:9 x 480–1440, y 20–560; 1:1 x 690–1230, y 20–560; 9:16 x 690–1230, y 20–980. The kiosk frame's top 20 px are black, so no window starts above y 20. The 72% line in source px is y 20 + 0.72 x 540 = 409 (16:9, 1:1) and y 20 + 0.72 x 960 = 711 (9:16); the From name and address end above it. "Send as" line hidden in the take, so no crop depends on it. From name and address above the two-line v4 caption. Text is 16 source px at output scale 2, so 32 px; the dry run reports the From text's measured height and re-sets `cx` to the From row's measured centre |
| lands | 2, `cx` 0.5 (x 960), `cy` 0.26852 (y 290) | 1.125, `cx` 0.5, `cy` 0.46296 (y 500) | 2, `cx` 0.5, `cy` 0.26852 | `t02c` / `t02d` / `t02d` | Same windows and arithmetic as build: source rectangle x 480–1440 y 20–560 (16:9), x 690–1230 y 20–560 (1:1), x 690–1230 y 20–980 (9:16); 72% line y 409 (16:9, 1:1) and y 711 (9:16). Sender, subject and Tom's line end above it; inbox list out of the window if the reply opens beside it. Text 16 source px, 32 output px; the dry run reports the line's measured height and the reply's measured centre, and `cx` and `cy` are re-set to it |
| voicemail | 2, `cx`/`cy` from the take's `vm-block` box | 1.125, from `t05d`'s `vm-block` box | 2, from `t05d`'s `vm-block` box | `t05c` / `t05d` / `t05d` | Output scale 2 in all three (16:9 window 960 x 540, 1:1 540 x 540, 9:16 540 x 960). The must-read block is the `VOICEMAIL` label to the foot of the transcript's first line, with the Play control, the waveform and the transcript row's speaker label "Ravinder" inside it; the take records its box as `vm-block`, label included. The loading label ("Loading, press to cancel") is wider than "Play voicemail" (`min-width` 132 px), so `vm-block` is the union of the boxes at `card-open:cloned`, `vm-loading` (if caught) and `vm-playing:cloned`. In the dry run only, delay POST /tts by about 0.5 s (route on the `/tts` pathname and POST method only, never a `**/tts**` glob, which also blocks `tts-manager.js`) so the loading label can be measured once. If the status wraps in an aspect, measure `vm-block` on the wrapped layout and report it to CA0 with stills of the jump; do not hide or restyle the status. No narrator caption sits on this shot, so the 72% rule does not apply; centre the block in the window, keep 24 source px clear of each window edge, and keep it out of the corner chip and seat label (judged on the first still per aspect). Windows start at source y 20 or below (the kiosk's black strip). Transcript and button text are 16 source px, 32 output px. In 9:16 the list above the card may stay in (the cloned row, highlighted, ties back to beat 3). The cursor and the button's change of state must be inside every window. Never in any window: verdict buttons, the count line, the step tabs, the "Phish stopped for the team" badge, transcript lines 2 and 3 |
| email | 2, `cx` 0.5 (x 960), `cy` 0.26852 (y 290) | 1.125, `cx` 0.5, `cy` 0.46296 (y 500) | 2, `cx` 0.5, `cy` 0.26852 | `t05c` / `t05d` / `t05d` | Starting windows as build: source rectangle x 480–1440 y 20–560 (16:9), x 690–1230 y 20–560 (1:1), x 690–1230 y 20–980 (9:16), output scale 2; 72% line y 409 (16:9, 1:1) and y 711 (9:16). Then set the window from the take's card marks so that the subject and From line end above that line; the hidden remainder leaves the lower part empty under the caption. Text 16 source px, 32 output px; the dry run reports the transcript text's measured height and the marks' centre, and `cx` and `cy` are re-set to it |
| pick | 1, plus a scale-2 inset of the two answers | 1.125, `cx` on the answer column's measured centre (starting estimate x 1330, 0.69271), `cy` 0.53704 (centre y 580, window y 100–1060) | 1, plus the same scale-2 inset, `cx` as 9:16 | `t06` / `t06b` / `t06b` | See below. Answer text 32 output px in all three. The game's subtitle bar (about y 890–1080 in the wide chat view) is the reply's caption and must be in frame. **Flags**: 16:9 at 1 shows the whole frame, so it is in; 9:16 window y 100–1060 drops the bar's last 20 px (the black strip, so likely harmless) and its x range must fall within x 1060–1600; 1:1 at 1 shows the full height, so it is in if its x falls within x 790–1870. The bar's x extent, whether it is on before the reply, and its overlap with the answer column (to about y 1040) are unmeasured, so confirm on the dry run (listed under "Measure at take/edit"); where it is cropped in the 9:16 (x 1060–1600) or 1:1 window, that aspect keeps a burned caption for Graham's 10-word reply ("You're right. I'll hang up\nand ring them both myself.", 26 and 26 characters) until retaken |

Pick, per aspect. The game draws each answer in 16 px text, in a column that in the wide chat view is up to 576 px wide at about x 984–1560 and reaches about y 1040.

- 16:9: `t06` at 1, as the chat rule (M2) wants, with Graham in frame for his reply. An inset (M15) of the two answer buttons at scale 2 makes them 32 px. `insets[0].src` is the union of the two buttons' boxes from the `choices` mark (expected about 576 x 120 source px, so about 1152 x 240 on screen); `at["16:9"]` default `{x: 16, y: 300, scale: 2}` (right edge x 1168, which clears the speaker's shoulder at about x 1190, above the caption and the chat bar; foot y 540). The take asserts the original answer column's measured top is below y 540, so the column and the inset never overlap and the viewer does not see the answers twice; `from` 0, `to` 3.9 (the click at 3.7 s shows in it, then it goes as the answers do); `label` `YOUR CALL` (9). The inset is the take's own frame, so the hover state and the cursor show in it. Move it on the dry-run frame if it touches Graham's face or shoulder.
- 9:16: `t06b` at 1.125, a 540 x 960 window. The narrow take puts the answer column, 520 px wide, under Graham's portrait, so one window holds his face and both answers. `cx` is the measured centre of `.person-chat-choices-container` in the take, not the portrait's centre; the starting estimate is x 1330 (0.69271, window x 1060–1600). The take asserts both of the column's edges are inside the window (10 px spare each side of 520). `cy` 0.53704 (centre y 580, window y 100–1060), which keeps the chat's foot inside and drops the black bar at y 1060–1080; the top of Graham's hair is cut at y 100 and his face (y 120–300) stays whole. Text 32 px.
- 1:1: `t06b` at 1, a 1080 x 1080 window centred on the same column (`cx` as 9:16; x 790–1870 on the estimate), with Graham whole for his reply, and the same scale-2 inset of the two answers as 16:9 (about 1040 wide, so a 20 px margin each side), label `YOUR CALL`, `from` 0, `to` 3.9. The inset's `at["1:1"]` is `{x: 20, y: 300, scale: 2}` as a starting estimate only: at scale 1 the window is the whole source height, so output y equals source y, and `at["1:1"].y` is set at the take from the measured top of `.person-chat-choices-container` (below Graham's chin), so the inset covers the original answers exactly and the viewer does not see them twice with the cursor in both. The measured top goes in the dry run's report list.
  - The scale-1 window is the whole 1080 px of source height, so the 20 px black bars at the top and bottom of the chat show. Pass criterion, judged on the first still: the chat's own top and bottom edges read as a frame border, and the chip and the inset label sit clear of both 20 px bars. If a bar touches the chip or the inset, fall back to the scale-2 layout. The edit layer does not paint the letterbox and the take is not retouched (M15); the bars stay as they are.
  - The scale-2 layout (a 540 x 540 window, `cx` as 9:16, `cy` 0.73148, centre y 790, window y 520–1060) shows the answers at 32 px with no inset and no black bar, but Graham from the chest down. It is the fallback, not the default; scale 1 with the inset is the default.
- The dry run reports, per aspect: the answer column's measured width (540 px or less in `t06b`), centre and top (the top sets `at["1:1"].y` and is checked against y 540 at 16:9), the portrait's centre, and the rendered height of the answer text.

How the 9:16 output fills its height from a 1080-px-tall source at 1.125 depends on the engine's layout and is checked on the first preview frame.

## Takes

Every existing ca07 take was recorded on 23 Nov, before the needs-stand change (282c2c08f and 3a82ae52e, 27 Nov). Room shots from before that date are retaken. Panel-only shots are not affected by it.

### Retake

**`t01r_graham_call`** (replaces `t01_graham_call`; feeds hook and office). The old take predates the stand fix and shows the coffee station and two colleagues who may now stand elsewhere.

- Script: `tools/video/takes/ca07/t01_graham_call.mjs`, with no hide: Graham's world speech bubble (460 x 90 source pixels at x 358–818, y 455–545 in the old take) is the game's own subtitle and stays on (M11, M12), so no stylesheet is injected for it. The dry run records the bubble's selector and box. The take asserts the bubble is visible at every mark from each window's in to its out, shows each line in full, and that both lines' audio plays.
- Entry state (step-away flags): `--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip","defend"]} --set episode_e7_voice_ceo_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e7_voice_ceo_defend_percent=60 --set kit_quiet=true`, with `--hide-hud --zoom-step 1`, `BE_SPRITE=female_office_worker_v2`. Keep the percent under 85.
- After recording: run `silencedetect` at -40 dB and set both windows from speech start, as in the cast table. Check the office out-point by frame: no "!" cue, no menu. Record the canvas position, Graham's box and each bystander's box for the framing table.

### New takes

**`t04c_finance_line_listonly_narrow`** (topic, all aspects). The existing list-only take is wide only and shows "0 of 5 sorted" under the header; `t04b` is not list-only (it opens the genuine card at 11.5 s).

- Script: copy `t04b_finance_line_narrow.mjs` (the narrow wrapper of `t04_finance_line.mjs`) and run it with `CA07_LIST_ONLY=1`.
- Entry state (defend seed): `--set episode_e7_voice_ceo_state={"done":["brief","osint","write","flip"]} --set phish_ceo_voice_target_attempts=1`, `--hide-hud --zoom-step 1`. The kiosk opens on the Defend panel; press "Open the voicemail", then Start.
- Extra hides in the injected stylesheet: the "0 of 5 sorted" line, the step tabs ("1 Brief", "2 Sort", "3 Review", "4 Result"), and the empty reading pane's "Select a message to read it." The take asserts that "sorted" is not visible.
- Cursor: away from the list at first. 2.3 s after the list is on screen by frame (2.0 s into the window), the cursor arrives on the row "07700 900771 (not in your contacts)" and rests there to the end of the hold, with the row's hover state showing. No click; nothing opens.
- Hold the list 9 s. Marks: `list`, `frame:list` (the list's box), `hover-cloned` (cursor at rest on the row), `list-held`.
- Window: the 5.899 s starting 0.3 s after the list is on screen by frame. In the old take the `list` mark was 1.2 s later than the list itself, so set the in-point by frame, not by the mark.
- Dry run first: whether the row has a hover state and whether it and the cursor show in the capture at the narrow width. If no cursor is drawn, the row's highlight alone must mark it. If neither shows, nothing is drawn in the edit to stand in for it (M15); the topic shot then relies on the re-time to shorten it.

**`t02c_attack_reply` and `t02d_attack_reply_narrow`** (build and lands). Copy `t02_attack_run.mjs` and its narrow twin. Entry state: fresh game, no flags.

- As `t02` up to Send (the research steps are needed for the client to have someone to write to; they are not used in the cut).
- Extra hides, on top of `ATTACK_HIDE`: the composer's "Send as" line; the seeded inbox row and its subject; in the result panel the banner "It landed. They acted on it.", `.mail-checklist-reply` and `.mail-checklist-replyto`. The take asserts that none of "Red team", "Red-team", "Authorised", "In scope", "It landed", `analyst@` is visible at any mark.
- Tom's reply, once opened, has its own header. If it prints a To line with the learner's account address, hide that line in the stylesheet; the sender, subject and the one line are all beat 6 needs.
- From filling: keep the 3.3 s between the name and the address (`slot1`, `slot2`).
- After Send: do not close the client. Wait for Tom Reilly's reply (about 6 s after Send in the dry run), open it, hold 7 s. Never press Continue.
- Marks: as `t02`, plus `reply-row` (arrival), `reply-open`, reply box, `frame:reply`.
- Windows. Build: `slot1` minus 0.6 s, for 4.635 s (name in at 0.6 s, address at about 3.9 s). Lands: `reply-open` plus 0.3 s, for 5.056 s.
- Dry run first: how the reply looks when opened, whether a To line shows, whether any other trade wording is in that view, and the height of the From text and of Tom's line. If the reply cannot be framed cleanly, beat 6 falls back to Send and the result panel's three tick rows ("He would take the call" first) from the same take, with the hides above; v23 and the timing do not change.

**`t05c_cloned_play` and `t05d_cloned_play_narrow`** (voicemail and email). Full spec, marks and entry state in `docs/video/takes_ca07.md` (row "to capture", 28 Nov). In short: defend seed; tree at or after 6d98d4ca6 (whole-pixel waveform); hides as before plus transcript lines 2 and 3 and the team badge; the cloned card idle 1.2 s, cursor to Play, press, let it play 8 s, then open "Need this paid today" (which stops it) and hold 6.5 s. POST /tts 200 `audio/mpeg` asserted for the cloned voicemail. Asserts: reduced motion is off (`matchMedia('(prefers-reduced-motion: reduce)').matches` is false) and the sum of all waveform bar heights differs across three `vm-playing:cloned` marks 0.15 s apart. After recording, V and L come from `silencedetect` and the window rule is in the Cast lines section.

The voicemail's first line is the tell and is heard and shown on purpose (S7). The rest of the transcript and the email body stay hidden and unheard in the cut.

**`t06_graham_pick` and `t06b_graham_pick_narrow`** (pick). New script beside `t01_graham_call.mjs`, using its helpers plus `talkTo`, and a narrow twin that runs the same steps and timings.

- Entry state: the step-away flags, exactly as `t01r`.
- Injected stylesheet, both takes: hide "[Say nothing]" if it can be hidden without moving the two answers. The chat's subtitle bar is left on (M11, M12): it is Graham's reply caption, so there is no burned caption. The take asserts the bar is visible, with the reply's text, from the pick plus 0.31 s to the end of the window, and records the bar's box. The reply's audio must play.
- Extra in `t06b` only: narrow the chat's text column (`.person-chat-caption-content`, 1200 px by default) to 520 px and place it under Graham's portrait, so the two answers stack full-width inside a 540 px window with his face above them. The take asserts the answer column is 540 px wide or less and records the portrait's box and the column's centre.
- Kiosk, Look up, let G1 and G2 play. When G2's audio ends, talk to Graham. Wait for the two answers, then:
  - +0.0 s: both answers on screen, cursor away from them;
  - +1.0 s: the cursor arrives on "Go ahead. It's his own mobile on the screen, so it's him." and rests there, with the option's hover state showing;
  - +3.8 s: the cursor moves up to "Hang up. Ring Ravinder on his saved mobile, and Ashcarr on the number on file.";
  - +4.3 s: click.
  - Hold until the reply audio ends plus 1.0 s.
- Answer within 45 s of G2, or a timer answers for you.
- Marks: `chat-open`, `choices` (texts and both buttons' boxes), `rest` (cursor on the wrong answer), `pick`, `audio-start`/`audio-end`, `tts`, `end`.
- Window: `pick` minus 3.7 s, for 7.584 s (it starts 0.6 s after the answers appear). The answers are on screen from the first frame and for 3.7 s before the click; the cursor rests on the wrong answer from 0.4 s to 3.2 s. Measure the reply's speech with `silencedetect`.
- Dry run first: whether the chat repeats the G2 line before the answers (the cut starts after it either way); whether the cursor and the hover state are visible in the capture (if no cursor is drawn, the hover highlight alone must show which answer is under it); whether the subtitle bar is on for the whole 7.584 s window, or appears only with the reply (record when it comes on, and whether it overlaps the answer column, which reaches about y 1040 while the bar sits at about y 890–1080 in the wide chat view); whether "[Say nothing]" can be hidden or must be cropped; where Graham's portrait sits; the answer column's width and the answer text's height in each take.

### Not used

`t01_graham_call` (replaced), `t02_attack_run` and `t02b_attack_run_narrow` (the composer shows the "Send as" line and the inbox the seeded row), `t03_agnieszka_flip`, `t04_finance_line` (both runs), `t04b_finance_line_narrow`, and the planned `t05_cloned_card`/`t05b_cloned_card_narrow`, never recorded.

## Measure at take/edit

Figures the script does not guess. None changes a cut.

- `t01r_graham_call` (hook G1, office G2): the bubble's box, text height in source px (prints at twice that at output scale 2), whether the whole line shows, and its on-time against each window's in and out, per aspect (16:9 x 288 to 1248; 9:16 and 1:1 x 318 to 858). G2 is 18 words over 6.1 s. An aspect that fails keeps a burned caption. Add the figures to the Framing table row for hook and office.
- `t06`/`t06b` (pick): the subtitle bar's x extent and on-time against the 9:16 window (x 1060 to 1600, y 100 to 1060; the bar reaches y 1080) and the 1:1 window (x 790 to 1870). Decides whether those aspects keep a burned caption for Graham's reply.

## Notes for the edit

- `beat.period` 0.42135.
- The lesson card follows Graham's "ring them both myself" with no gap.
- `also` and `close` are one `ca-close` shot in two stages, with the `ca` block above; `stages.split` 7.163.
- Hook, office, voicemail and pick: cast lines (M11, M12), shot-level `"dialogue": true`. `lines[]` from the cue table feeds the `.srt` only: no burned caption, no `caption_breaks`, no `speaker`, no mask.
- Pick, 16:9 and 1:1: `insets[0]` as in the framing section, with an `at` entry for each; none for 9:16.
- `onCard: "hide"` on v21, v24, v27, `only` and `cta`.
- Every `vo[]` cue from v26 on follows beat 8's 18 beats (VO table). `only` and `cta` take their `file` from `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`.
- Every `vo[].end` is its shot's cut minus 0.1 s (the table's last timing column).
- Voicing and the re-time are done (VO section); the edit list uses the lengths in the beat table.
- Before the render: the remaining close stills (16:9 and 9:16 in stage 1; all three in stage 2), one still per aspect of each room shot and of every panel shot, checked against the 72% rule and the 32 px text size.
- Never on screen: the brief and scope panels; the seeded inbox email and its sender; the learner's mail account name and its address; the ask template text; the email body in either half; "It landed. They acted on it.", "Their reply is on its way..." and "In real life a reply..."; a verdict or feedback; a count or tally; the step tabs; "[Say nothing]"; the debrief. Graham's speech bubble and the chat subtitle bar's text are on screen: they are the game's own subtitles for the cast lines.
- With the sound off, the copied voice is marked three times before the lesson: the cursor resting on the stranger's number in beat 3, that same row opened and played as the voicemail in beat 8 (its transcript line on screen), and the beat 8 chip `HIS VOICE, COPIED`. With sound, the viewer hears the clone.
- Beat 8 audio: the take's live game audio, voicemail at full with the music ducked 10 dB as for a cast line; 5 to 10 ms fades at both cuts. No `vo[]` cue on beat 8.

## Owner questions

1. **Shipped finals.** Default: leave the 25 Nov finals up and replace them in one step when the new ones are exported.
2. **Seat word.** The red card and v21 say "scammer"; the fixed "The only..." line says "attacker". Default: keep both.
3. **Chip on the pick, `HIS VOICE. HIS NUMBER.`** It gives a muted viewer both halves of the temptation and sets up "A voice proves nothing". Default: in. Out costs nothing.
4. **"Also inside" first chip.** The row uses "If you can't reach them". The pick chip no longer says "number on the screen", so "Faked caller numbers" could go back in the row without repeating a phrase. Default: keep "If you can't reach them".
5. **v25 wording.** Closed: v25 is retired (beat 8 plays the voicemail, M9).
6. **A cloned voice you can hear.** Closed: the episode gained the Play control, and beat 8 plays the clone.
7. **The wrong pick's cost, after voicing.** A flash of the wrong answer and Graham's "There we are. Paid." needs about 3 s (7 beats). No beat is spare at 177, so it fits only if the owner takes beats from the open or the plate. Default: no. If wanted, record the second pick take (the wrong answer, from the same entry state) with the first batch of takes; it costs a take, not voicing.
8. **First-seat balance.** The first 16 s show the target's side (the hook and the finance list) and the scammer's seat gets 13.1 s of the 74.6 (beats 4 to 6). The shot order follows the episode and v21, v4 and v23 are in the scammer's terms. Default: leave as is. No beat is spare; if the owner wants more scammer time, beats must come from another shot.


Closed: captions on Graham's three shots (the game's own subtitle, 27 Nov ruling; no burned captions, no mask); the pick beat (in, with the cursor rest on the wrong answer); the third chip (`STILL ON THE LINE`: the call from the opening, not a new arrival); the A/B "one of these is him" option and the 19-beat late-load branch (both removed).

## Episode text changes requested

No scenario file is edited by this script. Until these change, every one is hidden in the take or kept out of frame. Each asks for the scammer's seat to be named in the scammer's terms, with no authorised-test framing.

| # | File:line | Text now | Request |
|---|---|---|---|
| 1a | att `:5` (scenario brief) | "You're on an authorised exercise at Brightwell Foods... First you're on the red team" | Reword in the scammer's terms, for example "First you play the scammer" |
| 1b | `scenarios/ca07_voice_ceo/mission.json:3` | "On an authorised exercise at Brightwell Foods, a fictional company, you first play the attacker" | "At Brightwell Foods, a fictional company, you first play the scammer" |
| 2 | att `:358`; def `:285` (`scopeNote`, printed in the episode panel) | "Authorised exercise at Brightwell Foods, a fictional company. In scope: ..." | Drop "Authorised exercise" and "In scope"; keep "a fictional company" and "No real person's voice is used" |
| 3 | att `:392`; def `:301` (step briefs) | "You're on an authorised exercise... First you're on the red team" | As row 1a |
| 4 | att `:563` (mail account `displayName`) | "Red-team analyst" | A plain name for the learner's own account, for example "You" or "Your account" |
| 5 | att `:593`, `:598`, `:599` (seeded email) | sender "Red team lead"; subject "Authorised exercise: Brightwell Foods (finale)"; body "In scope: this inbox and the people on it", signed off "Red team lead" | Rename the sender, the subject and the sign-off; drop "In scope" |
| 6 | att `:1184` (kiosk observations) | "first the red-team brief and research" | "first the scammer's brief and research" |

Not requested: the engine's result banner "It landed. They acted on it." and its two follow-on lines (`public/break_escape/js/minigames/mail-client/mail-bridge.js:616`, `:790`, `:797`) are shared by every episode; the trailer hides them.

## R5 dispositions

Review R5 (`ca07_trailer_script_r6_review_R5.md`: 0 Blocker, 0 Major, 5 minor). The R4 findings were all closed by that review; the changes that closed them are in the body above. CA0 rulings applied.

| Finding | What was done |
|---|---|
| m1 "the centre of both room shots in every aspect" against the table | Agreed. The cast-lines note now says Graham is the centre of the frame at 9:16 and 1:1, and left of centre with his desk at 16:9, where the window is the room's full 960 px (x 288–1248) and he stands at x 548–628 |
| m2 build, lands, voicemail and email rows gave no centres, source rectangle or text size | Agreed. Each row now gives starting `cx`/`cy` (0.5 / 0.26852 at 16:9 and 1:1, 0.5 / 0.46296 at 9:16), the source rectangle (x 480–1440 or x 690–1230, y 20–560 or y 20–980), the output scale (max(outW/sw, outH/sh) x zoom, which is 2 in all three), the text size (16 source px, 32 output) and the 72% line in source px (y 409 at 16:9 and 1:1, y 711 at 9:16). The dry run re-sets the centres from the measured marks |
| m3 `THE CALL ON HOLD` over a shot where Graham has just heard the voice | Agreed, as CA0 ruled. The beat 10 chip is `STILL ON THE LINE` (17 characters), which echoes the hook's own phrase. Updated in the beat table, the T3 note, the chip list, the "What this cut does" prose and "Closed". No beat, VO or caption changed |
| m4 the 1:1 and 16:9 inset position is a guess at the column's y | Agreed. `at["1:1"].y` is set at the take from the measured top of the choices container (300 is the starting estimate), and the top is added to the dry run's report. At 16:9 the take asserts the original column's top is below y 540, the inset's foot |
| m5 no pass criterion for the scale-1 bars | Agreed, with the reviewer's criterion: pass if the chip and the inset label sit clear of both 20 px bars and the chat's edges read as a border; fall back to scale 2 if a bar touches either. Painting the letterbox is declined, as CA0 ruled: take footage is not retouched (M15). Scale 1 with the inset stays the default |
