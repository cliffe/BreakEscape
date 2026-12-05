# ca07 trailer r10: review R5 (final, fresh read)

Script `docs/video/scripts/ca07_trailer_script_r10.md` at 068096565, with `docs/video/takes_ca07.md`, `recipes/course-trailer.md`, `GUIDELINES.md` and `recipes/ca-trailer-rules.md` (the script's own rule set, M/S/T/W).

Totals: 0 B, 0 M, 5 m.

## Assumptions

Assumption: the CA0 rulings stated in the script (option A only, in = V minus 1.264 s, load band to 1.064 s, chip `HIS VOICE, COPIED`) are settled; I checked they are applied, not whether they are right.
Assumption: `ca-trailer-rules.md` wins over `course-trailer.md` for CA trailers (its own precedence note), so the 74.6 s length and the narrator are in rule.
Assumption: nothing is captured yet, so take-side behaviour (L, V, cursor drawn) is judged from the code, not from footage.

## Verified true

- Clip `9f65ffb2...mp3`: ffprobe 26.040 s. `silencedetect` -40 dB, 0.15 s: pause 1.572 to 1.862, speech ends 6.0185, next onset 6.7834. At -50 dB the tail ends 6.253 and the onset is 6.782. All match. The cache JSON is the `vm_voice_ravinder_cloned` clip, Charon, 28 Nov.
- Beat table: 7+15+14+8+11+12+7+18+9+17+18+14+17+10 = 177; 177 x 0.42135 = 74.579; every start, end and duration recomputed and equal. 178 beats would be 75.000 s. Beat 8 = 7.584 s; cut at clip 6.320 s; 0.301 s after "mobile", 0.463 s before "The Leeds site"; check band 6.319 to 6.483 correct; load band arithmetic (0.864 and 1.064) correct. The window rule leaves the cursor sequence (0.4 s move, 0.3 s rest) inside the shot for any L from 0 to 1.064 s.
- VO table: every start, end, cut, window, slack, max clip, and words a second recomputed and equal. Reserve gates not re-derived (unused).
- Music: 91.43 + 74.579 = 166.009; spare 0.911 s; split 161.795; fade from 72.079; lesson body at 59.604 and 3.599 s on screen; 91.43 is on the beat grid (216.99 beats).
- Character counts of every caption, cue and chip, and the three close rows, recomputed: all match and none is over 28.
- `.srt`: 10 narrator + 8 cast = 18. G1 and G2 speech measured on the existing take (6.243 to 8.429 and 11.593 to 17.735) match the cast table.
- Pick take timeline (+1.0 arrive, +3.8 move, +4.3 click, window `pick` minus 3.7 s) gives 0.4, 3.2 and 3.7 s in the shot, as the beat row says. Reply 10 words in 2.933 s = 3.41 w/s; 3.27 s caption window at about 16 characters a second.
- Framing arithmetic (cx/cy to source pixels, 540 x 960 and 1080 x 1920 windows, 72% lines y 409 and y 711, caption footprints, inset right edge 1168) is correct.
- Game claims: Graham's ink (`:32`, `:83`, `:87`, `:89`, `:92`, `:94`) matches exactly. Hook and office barks match att. The cloned voicemail record has from `07700 900771 (not in your contacts)`, duration 0:26, speaker "Ravinder", three lines; the first is the quoted 16 words (2.66 w/s). Tom's reply "Of course, I'll release it now and keep it quiet until you're back." exists. `triage-kinds.js`: idle "Play voicemail", loading "Loading, press to cancel" with "Loading the voicemail.", playing "Stop" with "Playing."; `.tri-vm-play` `min-width: 132px`; `.tri-vm-player` wraps; 400 ms cancel guard; reduced-motion rule; the card text posted to /tts is the transcript lines joined, equal to the cached object's text. No B/M rule breach found: no narrator over a cast line, no "Break Escape", no S2 trade words in the trailer's own text, no verdict buttons in frame, UK spelling.

## Findings

**m1. Cast table, hook row (line 140): "0.556 before v1" is wrong.** v1 starts 0.2 s after the cut (3.149 s); the hook speech ends at 2.493 s, so the gap is 0.656 s. 0.556 is the old 0.1 s lead. Fix: "0.656 before v1".

**m2. Line 95: "every other clip is 2.7 or less" is false.** v4 is 2.87 w/s (10 words in 3.480 s) and the table says so. Fix: "every other clip is 2.87 or less".

**m3. Line 130 contradicts the re-time table above it.** "Seven beats were freed by voicing (net 177 to 170 before the pick), two were spent on the pick, five went to beat 8" does not add from the table. The Before column sums to 175 (14+17+7+10+13+7+13+10+18+17+9+16 plus hook 7 and office 17), voicing frees 5 (open +1, topic -3, red +1, build +1, lands -1, email -1, lesson -4, close +1), 175 to 170, then +2 and +5 gives 177. The cut is right; only the sentence is wrong. Fix: "Five beats were freed by voicing (175 to 170), two were spent on the pick and five on beat 8's voicemail play (13 to 18). The total is 177 beats, 74.579 s, with no spare beat."

**m4. Scenario line references are stale against HEAD by 1 to 3 lines.** A reviewer or editor who opens them lands next door, and T11 relies on them. Re-pin (HEAD): att `:406`/`:407`/`:412`/`:416` to `:409`/`:410`/`:415`/`:419`; att `:550` to `:553`; att `:774` to `:777`; att `:1072`/`:1079` to `:1075`/`:1082`; att `:389` (episode-text table) to `:392`; def `:136`/`:146` to `:137` (number) and `:148` (first line); def `:166` to `:168`; def `:214`/`:216` to `:217`/`:219`; def `:310`/`:311` to `:313`/`:314`. Graham refs (`:32`, `:87`, `:89`, `:92`, `:94`) are correct. Fix: re-pin, or state the commit each ref was taken at beside the source list (the header says 284e2624e, but the voicemail edits landed after it).

**m5. The waveform assertion can fail on a good take (takes row `t05c`/`t05d`, script line 300).** "A waveform bar's height differs between two `vm-playing:cloned` marks 0.7 s apart" depends on which bar. In `triage-kinds.js` a bar with n = 1 has `--h` 4 px, and the keyframes clamp at `max(4px, ...)`, so it never changes. The animation steps every 0.15 s on a 0.6 s period, so 0.7 s apart is a 0.1 s phase shift and a bar in a given delay group can land on the same step. Fix: assert on the sum of all 28 bars' heights (or on any bar) across three marks 0.15 s apart, and name no single bar.

## Not raised

Beat 3's cursor on the stranger's number and beat 9's From line both show tells; S7 allows that, and the beat 8 chip and caption carry the real tell (the voice, and the instruction not to ring back).
