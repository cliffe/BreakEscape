# Payment fraud course trailer, script r4: delta review of R3

Reviewed: `git diff ea751e0582 f133d29037` over `docs/video/scripts` and `tools/video/edits` (`ca_course_payment_trailer_script_r4.md`, `ca_course_payment_r4.json`, `ca_course_payment_r4_narrow.json`), against `ca_course_payment_trailer_script_review_R3.md`. Takes read from `~/video-takes-local/ca_course_payment/takes/` and their markers; voiced-line marks from `tmp/handover/vid2/ca_course_payment_TAKES_HANDOVER.md`.

**Counts: B0 / M1 / m3.**

## Verdict

Every R3 finding is fixed or reasonably left. The new ca04 open-message takes cure the empty def_pa pane, and the hook words now match the audio. The one real problem is new: the longer hook caption no longer fits the 16:9 caption plate.

## Checks that pass

- Shot timeline: durations sum 5, 4.5, 3, 3.5, 4.5, 4, 3, 2.5, 4, 4, 2.5, 2, 4, 6, 8.5, 5, 9 = 75.0 s in both lists, no gaps or overlaps. Cold open 5.0 s.
- Zooms: 16:9 only 1 or 2; 9:16 only 1.125; 1:1 only 1 or 2. All integer scales.
- Words per second: c1 1.75, v2 2.1, a1 1.75, a2 2.0, a3 2.05, l1 1.75, b1 1.75, d1 1.75, d2 2.1, k1 1.75, h1 1.75, only 2.31 (estimate). All under 3.0.
- Slack after each cue: c1 0.61, v2 0.6, a1 0.55, a2 0.51, a3 0.48, b1 0.69, d1 1.15, d2 0.95 (to Graham, 1.05), k1 0.57, h1 0.42, only 0.76. l1 0.15 stays as ruled in R3 m1, gated after TTS.
- No narration over a voiced game line: d2 ends 37.05, Graham's voice starts about 38.1; k1 starts 46.8, Graham's reply ends 46.2; h1 ends 60.58, Gwen starts 61.12.
- Cuts against audio (silencedetect -32 dB, 60 ms): def_voice_a in 22.69 / 22.63 sits in the 22.56-22.79 gap, out 25.19 / 25.13 is after the voice (ends 25.00 / 24.94). def_voice_b 28.27-30.27 and 28.17-30.17 sit inside the silence 25.0 to 32.1 in both takes. def_voice_c in 31.70 / 31.74 is before the reply at 31.81 / 31.84. The hook is unchanged from R3. The attack and defend windows carry no game voice; the ca04 open takes record `tts-check responses 0`.
- Click at 3.532 (wide) and 3.548 (narrow) in the new t04d and t04e takes; `message-shown` 2 to 3 ms later. Both shots (3.0-7.0) show the opened message from 0.5 s in.
- Captions match words heard: hook text now includes "I've emailed you about it." (audio 22.27-23.16 in the wide take, inside the 4.51 s line end). Graham and Gwen captions match the marks.
- Script text matches the lists (table, cues, slack, lint note).

## R3 findings, status

| R3 | Status |
|---|---|
| M1 hook caption | Words fixed in both lists. See M1 below for the new layout fault. |
| M2 def_pa empty pane | Fixed with t04d and t04e. Frame check below; 0.5 s lead-in is still the empty pane (m2). |
| m1 l1 slack | Left, gate listed in the script. Fine. |
| m2 check_pre text size | Script corrected to 2x at 9:16. Fine. |
| m3 def_voice_b | Lengthened to 2.0 s, but see m1 below. |
| m4 narrow panels | Left. Fine. |
| m5 a3 wording | Fixed: "Write the email behind a cloned call." (2.05 words/s). |
| m6 empty inbox openings | Fixed. att_invoice 21.2 (compose opens 21.10), att_pa 20.7 (20.59); narrow 20.9 (20.81) and 20.65 (20.53). Frames show the compose form in all four. |
| m7 Graham's "he" | Not taken, as decided. |
| m8 close line | Applied in both lists (cue, caption, `ca.only`); awaiting voicing, as decided. |
| m9 c1 | Fixed. |
| m10 URL | Left with the owner, as decided. |
| m11 hook crop | Fixed (cx 0.5, cy 0.36). Frame shows list, number, Stop and the full transcript. |

## Majors

**M1. The 16:9 hook caption is five lines and overruns the bottom of the frame.** `Caption.tsx` sets Press Start 2P at `round(w x 0.034 / 2) x 2` = 66 px at 1920 wide, about 23 characters a line inside an 0.86-wide plate, 1.6 line height, with the speaker name above. "Eighteen thousand four hundred, before five today or it goes to the other bidder. I've emailed you about it." (108 characters, speaker "Voicemail") wraps to five lines: plate about 700 px high against 616 px of room (0.4 to 0.97 of 1080), so the plate runs off the bottom edge and starts at about y 430. It hides the whole transcript pane the shot was framed (R3 m11) to show. I reproduced the plate CSS around the real 16:9 hook crop at 22.3 s and opened it (not a Remotion render, which was not available; the CSS and font are the component's). The same replica with Gwen's 80-character line gives four lines that fit, so the 83-character R3 caption worked and this one does not. 9:16 and 1:1 are fine (36 px type, about 24 characters a line).
Fix: split the 16:9 hook `lines` into two or three timed entries: "Eighteen thousand four hundred, before five today or it goes to the other bidder." (0.06 to about 3.55, four lines like Gwen) and "I've emailed you about it." (about 3.6 to 4.51; the sentence is audible 22.27-23.16 in the wide take, so about 3.61 to 4.51). Find the exact break by silencedetect at -32 dB around 21.9-22.4. Three entries ("Eighteen thousand four hundred," / "before five today or it goes to the other bidder." / "I've emailed you about it.") keep every plate to three lines or fewer and uncover more of the transcript. Apply the same split to the narrow list, offset by the narrow take's -0.19 s. Then check one 16:9 render frame.

## Minors

**m1. def_voice_b: the right option is highlighted only for the last 0.25 s.** Frames at 28.3, 29.5 and 29.9 show option 2 ("Go ahead...") highlighted; the hover moves to option 1 at about 30.0, and the pick at 30.28 cuts to a black frame, so the shot cannot run later. The 0.5 s added in r4 is static, and for about 1.7 s the wrong-looking option is lit. Graham's reply that follows ("You're right. I'll hang up...") sets it right, so it is not misleading for long. Fix: re-record t06c and t06d with the hover glide to option 1 starting about 28.8 and the pick about 30.3; or accept as is.

**m2. def_pa opens on 0.5 s of the empty pane.** Wide frame at 3.1 shows the list with the first row ringed and "Select a message to read it." on the right; the click is at 3.53 and d2 starts 0.2 s into the shot. Fix: in 3.35, out 7.35 in both lists (narrow in 3.35 too); this leaves about 0.2 s of list and keeps the click visible. Optional.

**m3. Narrow att_pa (and landed) leave a dark band under the panel at cy 0.5.** The 9:16 frame at 20.7 shows about 100 px of black below the form, against about 55 px for att_invoice at cy 0.46. Fix: cy 0.46 for att_pa and landed in 9:16 if the top border of the panel still clears; check one frame first.

## Gates after TTS (not findings)

- `only` is an estimate (3.89 s at 2.31 words/s, ends 70.69): re-check against the real file, 0.4 s before cta at 71.45.
- l1 must end by 27.10.

## Frames viewed

All opened with the Read tool, cut with the edit's crop maths (source 1920x1080, scale = max(outW/1920, outH/1080) x zoom, crop centred on cx, cy and clamped):

- def_pa wide at 3.1 and 5.0 (16:9, cx 0.5, cy 0.34, zoom 2); def_pa narrow at 5.0 in 9:16 and in 1:1 (cy 0.3, zoom 2)
- hook wide at 22.3 (16:9, cx 0.5, cy 0.36, zoom 2); the same frame with the Caption plate CSS around it (hook text, then Gwen's text at 4.0 for comparison)
- att_invoice wide at 21.25 and att_pa wide at 20.75 (16:9); att_invoice narrow at 21.0 and att_pa narrow at 20.7 (9:16)
- def_voice_b wide at 28.3 and 30.2 (16:9, cx 0.73, cy 0.75), narrow 9:16 at 28.2; wide sheet at 30.3, 30.6, 31.0; hover sequence at 29.5, 29.9, 30.05, 30.12
