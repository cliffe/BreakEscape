# ca17 trailer script r3: timing and silent-read review

Reviewer: Sonnet 5.5, 28 Nov 2026. Script `docs/video/scripts/ca17_trailer_script_r3.md` (c44aca4b7). Read-only apart from this file. Rules read: `docs/video/recipes/ca-trailer-rules.md` (M1 to M18), `docs/video/recipes/course-trailer.md`, `docs/video/GUIDELINES.md`.

How it was measured: `ffprobe` on the trimmed Sulafat clips in `~/video-takes-local/ca17/vo/Sulafat_v2/trim/` (the script's own source; the trimmed clips carry no lead silence, so audible length equals file length); `ffprobe` and `silencedetect` (-40, -50 and -55 dB) on the welcome clip `tts_cache/ca17_acceptable_use_defend/bc83cd940ac6d53ec6a7427ea37019bb.mp3`; `ffprobe`, `silencedetect` and `volumedetect` on the two candidate music tracks; the analysis JSONs in `tools/video/edits/music/`. v11, v12 and v13 are not voiced: their lengths below are estimates from the nearest measured lines, marked EST.

## Verdict

No B. Nine M, eight m. The arithmetic and the welcome-clip claims hold. The failures are clearances (the narrator and the cut sit too close to cast speech), a few tails under 0.3 s, desk and week text the muted viewer cannot read in the time given, the format caption's second cue, caption line length against M5, and the music block, which points at a track the committed ca17 edit does not use.

## What checks out

- **Beat arithmetic.** 4.87 + 5.40 + 5.00 + 3.40 + 5.11 + 3.00 + 6.50 + 3.00 + 4.50 + 3.00 + 3.00 + 3.60 + 3.00 + 4.50 + 5.50 + 5.23 + 5.50 = 74.11 s. Every start/end in the shot table equals the running sum (hook 0 to 4.87, open to 10.27, room to 15.27, topic to 18.67, format to 23.78, red to 26.78, desk to 33.28, blue to 36.28, week to 40.78, bins to 43.78, a to 46.78, b to 50.38, c to 53.38, list to 57.88, inbox card to 63.38, room_end to 68.61, close to 74.11). Inside 70 to 75 s (M10).
- **Welcome clip.** 12.072 s. At -40 dB, speech is 0.207 to 0.791, 0.926 to 1.622, 2.540 to 4.734, 5.028 to 8.417, 8.750 to 9.874, 10.419 to 11.79; the script's figures all match. At -50 and -55 dB the true edges are a little wider: "because" tails to 4.80 (-50) or 4.86 (-55); "First" starts at 5.025 (-50) or 5.00 (-55); sentence 3 ends 9.91 or 9.92; "If" starts 10.42 or 10.40. Hook out 4.88 (shot 4.87) and format in 4.91 are inside the gap by those edges. Format out at 10.02 is 0.10 s after the -55 dB end of "cards" and 0.38 s before "If".
- **No narrator over a cast line (M9).** v1c ends 18.278, Nilesh starts 18.79. v11 starts 23.98, Nilesh ends 23.63. v9 ends 65.74, Fatima starts 67.21. v10 starts 68.71, Fatima ends 68.41. v12 and v13 sit on shots with no cast speech. No narration over bins (silent), and the verb buttons and bins are out of frame on the card and inbox shots. v12 over the desk covers a "Send this one" button, which is not a verdict button.
- **Hook** 4.87 s, under 5.0. **Close** 5.5 s.
- **Zooms.** The script and the takes doc give only whole-number sets (16:9 and 1:1 at 1, 2, 3; 9:16 at 0.5625, 1.125, 1.6875; M1). Boxes check: Nilesh's portrait is 518 px wide (x 1114 to 1632) and fits the 540 px 9:16 window at 1.125 (cx 0.715, x 1103 to 1643, 11 px each side); the sort panel (720) and inbox panel (960) fit the 1080 px window at 0.5625 and the 960 px 16:9 window at 2 only if the window is placed on the panel; the inbox card pane (448 px) fits 540. No per-shot zoom table sits in the script itself, so each is checked only against the takes doc (see m6).

## Narrator timing (rule: M3 tail at least 0.3 s to the cut or next line; M17 tail at least 0.8 s; owner rule 0.2 s clear of cast)

Cue start = shot start + 0.2, except v1 (+0.0, as the script places it) and v10 (+0.1). v7b follows v7 by 0.25.

| Line | Abs start | Abs end | Next cut | Tail s | Clear of previous cast | M3 (0.3) | M17 (0.8) |
|---|---|---|---|---|---|---|---|
| v1 | 4.87 | 9.982 | 10.27 | 0.29 | 0.15 (Nilesh ends 4.72 in shot) | fail by 0.01 | fail |
| v1b | 10.47 | 12.606 | 15.27 | 2.66 | | ok | ok |
| v1c | 15.47 | 18.278 | 18.67 | 0.39 (0.51 to Nilesh) | | ok | fail |
| v11 EST | 23.98 | 25.88 (1.9) to 26.28 (2.3) | 26.78 | 0.90 to 0.50 | 0.35 | ok | ok at 1.9 |
| v12 EST | 26.98 | about 30.0 to 30.6 | 33.28 | 2.7 or more | | ok | ok |
| v2 | 33.48 | 35.304 | 36.28 | 0.98 | | ok | ok |
| v13 EST | 36.48 | 38.8 to 39.3 | 40.78 | 1.5 or more | | ok | ok |
| v4 | 43.98 | 45.564 | 46.78 | 1.22 | | ok | ok |
| v6 | 46.98 | 49.572 | 50.38 | 0.81 | | ok | ok |
| v6b | 50.58 | 52.908 | 53.38 | 0.47 | | ok | fail |
| v7 | 53.58 | 55.452 | (v7b) | 0.25 gap | | ok | |
| v7b | 55.702 | 57.670 | 57.88 | 0.21 | | **fail** | fail |
| v8 | 58.08 | 59.736 | 63.38 | 3.64 | | ok | ok |
| v9 | 63.58 | 65.74 | Fatima 67.21 | 1.47 | | ok | ok |
| v10 | 68.71 | 73.966 | 74.11 | 0.14 | 0.30 (Fatima ends 68.41) | **fail** | fail |

EST basis: 5-word measured lines run 1.82 s (v2) to 2.33 s (v6b); v11 has 7 syllables, so about 1.9 to 2.2 s. v12 (9 words, 12 syllables, one stop) about 3.4 to 3.8 s; the script's 3.0 is low, but the slot (6.5 s) absorbs it. v13 (7 words, one stop; v1b's 7 words read 2.136) about 2.4 to 2.8 s.

## Findings

### M1. v1 starts 0.15 s after Nilesh's last word and ends 0.29 s before the cut
Beat: hook to open. Hook out 4.87 is 0.15 s after "because" (-40 dB end 4.72 in shot), and v1 starts on the same cut. That breaks the 0.2 s owner clearance and M3's 0.3 s. v1 (5.112 s) ends 9.982 against a cut at 10.27, a tail of 0.29 (M3 fails by 0.01; M17 wants 0.8). The script's table says need 5.14, spare 0.26, which does not match its own 0.2 lead and 0.15 tail rule (0.2 + 5.112 + 0.15 = 5.46).
Fix: open card 5.4 to 5.7 s and start v1 at card start + 0.2 (5.07). Then clear of Nilesh 0.35 s, ends 10.182, tail 0.39. The 0.3 s comes from `room` (see M9 budget).

### M2. Cast-line clearances at three cuts are 0.15 to 0.20 s, under the 0.3 s asked
- **Hook out** (4.88): 0.15 s after "because", 0.12 to 0.15 s before "First". The gap is only 0.294 s at -40 dB (0.14 s at -55 dB), so 0.3 s each side cannot be met inside it. This one is unavoidable on this clip. Options: record it as a reviewed exception; or L-cut, with the audio fading out at 4.88 and the picture of Nilesh holding silent to about 5.00 (clear 0.27 s after the words, hook 4.99 s, still under 5.0). Prefer the exception, and centre the cut on the -55 dB gap: out 4.92 (hook 4.91 s).
- **Format out** (10.02): 0.15 s after "cards". This one is fixable. Out 10.17 gives 0.30 s after the words and still ends 0.25 s before "If" (10.42); format becomes 5.26 s (+0.15). Format in (4.91) is 0.12 s before "First"; same gap geometry, same exception as the hook.
- **room_end out** (shot 5.23): Fatima's speech ends 5.03 in the shot, 0.20 s before the cut. Out = speech end + 0.3 gives 5.33 s (+0.10); v10 then starts 0.40 s after her.

### M3. v11 fails the M3 gate on paper; the real read probably fits
Beat: red_card (3.0 s). M3 governs with the longer of two reads: 5 words gives 2.85 s (rate) against 2.48 s (stops). The line needs 0.2 + 2.85 + 0.3 = 3.35 s, slack -0.35 s, and M3 wants no negative slack in the VO table. The script's own 1.9 s estimate would pass (tail 0.9). The table uses the older 2.3 words/s rule, not M3's two reads. Fix: either re-time red_card to 3.4 s (+0.4), or state that the real clip decides and set a ceiling (clip at most 2.5 s, else reserve line "You attack first."). Same table gap for v12 and v13: v12 passes (5.13 + 0.5 = 5.63 within 6.5); v13 passes with 0.01 s spare (3.99 + 0.5 = 4.49 within 4.5).

### M4. inbox_list tail is 0.21 s (M3 fails)
Beat: inbox_list 4.5 s. v7 (1.872), 0.25 gap, v7b (1.968) from 53.58 end at 57.67, 0.21 s before the cut. The script's own need of 4.44 s and spare 0.06 s used a 0.15 s tail; M3's 0.3 s needs 4.59 s. Fix: 4.8 s (+0.3, tail 0.51). `inbox_card` has 3.64 s of spare after v8, so the 0.3 s can come from there (5.5 to 5.2) if the take's 6.5 s hold is the limit, but see M6 on reading time there.

### M5. desk (6.5 s): the take plan does not fit and the on-screen text cannot be read
The takes doc's action plan adds up to 0.3 pre-roll + 0.4 move + 0.3 rest, then the shield line, a 0.4 move, the customers click, a hold, a 0.3 move and 0.3 rest to the press; cut at press + 0.1. For a 6.5 s shot, with the shield line at the stated 2.6 s minimum, the customers hold is 1.8 s, so the customers line is on screen about 2.4 s (click to press). Words to read: the shield line 12 (on screen about 3.0 s), the customers line 16 (about 2.4 s). That is 4.0 and 6.7 words a second, and the viewer is also reading the chip, the tab and the v12 caption. Muted comfortable reading is about 3.5 to 4 words a second.
Fix: A (preferred) drop the Ridgeline Shield click from the shot (reserve it); the customers line then reads for about 4.2 s at 3.8 words a second, and v12's "What can it reach?" lands on the file click. B keep both and widen desk to 8.0 s (+1.5, needs the budget below, tight). Owner question 5 (show the shield reasoning) then becomes a take-and-length decision, not only a spoiler one.

### M6. week (4.5 s) carries about 66 words of game text
The intro paragraph in the scenario is 38 words ("Rewind to Monday ... Nothing is marked until you run the lunchtimes.") and Monday's prompt about 28. The script elides the intro with "..." but the take shows the real text. At 4 words a second that is about 16 s; the shot is 4.5 s. Fix: treat the text as texture and say so, and make the silent story carry on the chip YOUR DESK, the strip and the v13 caption; or hide `.shd-intro` and keep Monday's call card (28 words, still about 7 s, so also texture); or frame the five-day strip and day name only. State which in the script and put it in the t09 hide list.

### M7. Format caption cue 2 runs at about 24 characters a second
Beat: format. Cue 1 "First the dispatch desk, / as an outsider," shows 5.03 to 8.42 (3.39 s, 39 characters, 11.5 chars/s: slow). Cue 2 "then the week, / then the 'can I?' cards." shows 8.45 to 10.02 (1.57 s, 38 characters, 24 chars/s, 4.5 words/s), under a rushed read (the clause is 8 words in 1.12 s of speech, 7.1 words/s; whole sentence 3 is 15 words in 4.84 s, 3.1 words/s, inside M3's 3.5 ceiling). A muted viewer cannot read it, and it ends on the cut.
Fix: three cues. "First the dispatch desk," about 5.03 to 7.4; "as an outsider, / then the week," about 7.4 to 9.0; "then the 'can I?' cards." about 9.0 to 10.17 (24 characters in 1.2 s, 20 chars/s, at the edge but short). The clip has small pauses near 7.4 to 7.6 s; place the break by ear and the take's own audio. With out 10.17 (M2) the last cue gains 0.15 s. Listen for the rushed clause too: if it sounds hurried, the welcome line itself needs a re-roll, and the script's one-take-two-uses plan changes.

### M8. Caption line length is over M5's 28 characters in four places
The script's own rule is "at most 32 characters", which is stale: M5 says 28, no exception. Over: hook cue "Every rule here has a 'because'." (32); v12 "Your converter's on their PC." (29); v1 (old edit caption "Hacktivity Cyber Aware: Security", 32) and v10 ("Make the calls, learn where the", 31) in `ca17_trailer_r1.json`. Fix: "Every rule here / has a 'because'."; "Your converter's / on their PC."; v1 in three lines ("Hacktivity Cyber Aware:" / "Security awareness training" / "you can play."); v10 in three. Also edit the script's caption sentence to 28.

### M9. Music block: stale length, and the track disagrees with the committed ca17 edit
- The script says copy ca13's block (Guitar Motif, start 95.545). That block has `length` 71.28; it must become 74.11 (fade_out 2.5 runs 71.61 to 74.11).
- Audible check: Guitar Motif from 95.545 for 74.11 s (to 169.655 of a 174.384 s file): no silence of 0.3 s or more below -45 dB; 4 s windows read mean -18.5 to -13.7 dB. Gently Decaying from 66.314 (to 140.42 of 187.224 s): no silence, windows -14.8 to -18.9 dB, but the last window (rel 70 s) reads -24.4 dB: the track drops (bar rms 0.15 to 0.05) at rel 65.42 s and stays low to 73.6.
- But `tools/video/edits/ca17_trailer_r1.json` (commit 2badd683b, "one track each") already uses **Gently Decaying @66.314**, and ca13 uses Guitar Motif; copying ca13 makes two trailers share a track against that commit. Decide which. With Gently Decaying the drop at 65.42 lands 2.0 s into `room_end`, not on the close (it was under the close start in the 70.11 s cut); a start of 69.04 (the next bar) moves it to 62.69, 0.7 s before room_end, which suits the quiet end. With Guitar Motif the drops at 60.63 and 63.16 sit just before room_end (63.38) and the bars build again to the close (rms 0.13 to 0.17), which is a good fit.
- Either way the length stays inside the music; nothing to cut.

## Minor

- **m1. Beat grid (M10).** Cuts are driven by voice and takes and none is snapped. Distance of each cut to the nearest beat: Guitar Motif (0.6316 s) -0.31 to +0.28 s, Gently Decaying (0.6815 s) -0.24 to +0.28 s. At the edit, choose the music start offset so open (4.87) and close (68.61) land on a bar and accept the rest, or snap cuts by the clearances above. The script has no beat column.
- **m2. M17 tails.** Lines under 0.8 s: v1 0.29, v1c 0.39, v6b 0.47, v7b 0.21, v10 0.14. Meeting 0.8 everywhere would add about 2.4 s, past 75 s. Hold M3's 0.3 s as the gate and record the rest as a reviewed exception (cards that carry text keep their reading time).
- **m3. Close text reveal.** v10 starts 0.1 s into the close; M13's validated timing shows the text at 0.8 s and the URL at 0.9 s, so the first words are spoken before they appear. Start v10 at 0.9 (close 6.3 s, no room) or reveal the text at 0.1. Needs a probe.
- **m4. Blue card inside the join.** The flip join (12 to 16 frames, 0.4 to 0.53 s) sits inside the 3.0 s, so the title is up for about 2.5 s and v2 (starts +0.2) begins mid-flip. Reading is fine (5 words); say so in the script. Note the theme doc has the flip as a join into a defender-seat shot, not into a chapter card: confirm lint accepts flip into `blue_card`, or put the flip on the join desk to blue_card as a seam and keep the one-flip rule.
- **m5. 1:1 hook and format window** (zoom 1, x 840 to 1920) includes the close X at about (1890, 30). Patch it or accept; 9:16 does not include it.
- **m6. No per-shot scale table in the script.** The takes doc names ranges ("zoom 2 if it fits, else zoom 1"); desk, week and the inbox pane are unmeasured. The edit must state three scales per shot.
- **m7. M18 caption footprint.** At 16:9 zoom 2 the lowest 26 % of the 540 px window is source y 509 to 579, which overlaps the lower part of the two-line card box (to y 583) on the football and chatbot cards. Set `voPos` top on those cards or check the still.
- **m8. M11 mask.** The script masks the game bar (it prints all four sentences) and burns sentence-timed captions. M11 says the game's own subtitle is the caption and no mask. The deviation is sound (the bar shows a sentence that is never heard, and the whole four-sentence line cannot be read in 4.9 s), but it should be recorded as an owner or CA0 exception.

## Silent read

- **Hook.** Two timed cues, 21 characters in 1.41 s and 32 in 2.19 s (14.6 chars/s): readable once split under 28. The 0.2 s of lead before the first cue is fine. The chip SERVICE DESK names the room.
- **Order of the story with the sound off.** hook, open card with the course line, room, topic card with the caption, format (three-cue caption, M7), red card ("You plant a free converter"), desk, blue card ("You sit at the same desk"), week, bins, three cards, inbox, close. The two chapter cards and the tab ATTACKER then DEFENDER tell the attacker-first order without audio; this is the strongest silent beat.
- **Montage cut to three.** Football, chatbot, laptop abroad at 3.0, 3.6 and 3.0 s read as three everyday moments with the card text plus a three-word caption, rhythm fine. The point of the design (one per answer) is not visible silent: the bins are in frame only in the `bins` shot, before the cards, and each card shot hides them. If the bin sweep order (Allowed, Not allowed, Ask first) matches the card order, a muted viewer can infer it; keep that order, and keep the bins shot's silent 3.0 s labelled by the "CAN I?" CARDS chip (it has no caption; a four-word one, "Allowed, not allowed, or ask?", would make it read, but that names the three answers, which the spoiler rule allows). The old blue card said "You sort the everyday moments"; the new one no longer introduces the sort, so the chip and Nilesh's caption now carry that. Double text on each card shot (8 to 10 words of card plus the caption) is about 3.3 words/s of card text: acceptable at 3.0 s, tight at 2.7 s, so do not trim these below 3.0.
- **Inbox card** (5.5 s, opens "What we monitor and why", about 25 words) reads at about 4.5 words/s; the take holds it 6.5 s or more, so a hold of at least 5.5 s is kept. Do not take the 0.3 s for M4 from here without freeing the shot.
- **Cards.** open 5.4 (title and company), red 3.0 (5 words), blue about 2.5 after the flip, close 5.5 with the plate on screen from about 0.9 s (4.6 s): all long enough to read.

## Budget if the fixes are taken

| Change | Shot | Delta s |
|---|---|---|
| M1 | open 5.4 to 5.7 | +0.30 |
| M2 | format 5.11 to 5.26 | +0.15 |
| M2 | room_end 5.23 to 5.33 | +0.10 |
| M3 | red_card 3.0 to 3.4 (if the 1.9 s estimate is not trusted) | +0.40 |
| M4 | inbox_list 4.5 to 4.8 | +0.30 |
| m2 | close 5.5 to 5.7 (v10 tail 0.34) | +0.20 |
| | Total added | +1.45 |
| M9 budget | room 5.0 to 4.0 (v1b ends 2.34; Chidi stands at 2.57 and is still walking at the cut) | -1.00 |
| | New total | 74.56 s |

Leaves 0.44 s under 75 s. Desk option B (8.0 s) would not fit without cutting `bins` or `week`; option A (drop the shield click) needs no extra time.

## Commit

Only this file.
