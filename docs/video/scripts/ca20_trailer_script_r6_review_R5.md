# ca20 trailer script r6: review R5 (combined delta: sell, truth, silent viewer, timing)

27 Nov 2026. Delta review of `docs/video/scripts/ca20_trailer_script_r6.md` (c0c039265) against r5 (`git diff 177a084b4 c0c039265 -- docs/video/scripts/`), the two R4 reviews (`ca20_trailer_script_r5_review_R4_sell.md`, `..._R4_timing.md`) and `docs/video/recipes/ca-trailer-rules.md`. Truth was checked against `scenarios/ca20_remote_and_mobile_working/scenario.json.erb` (bare `:n`) on the lines r6 cites for the hook fallback (`:198`, `:211`, `:216`, `:219`, plus `:229` to `:230`) and against `episode-runner-minigame.js:948` for a game label. SecGen was not opened. Nothing was watched, captured or rendered; layout C is not in code. The script was not edited.

Counts: **0 Blocker, 0 Major, 9 minor.** Round 5, so minors only.

## Verdict

All fifteen R4 findings are closed on the page. The new text is consistent: the arithmetic reproduces, the hook fallback is true, the v22 split and the chip change introduce nothing that breaks the cut. What is left is a handful of gaps in the layout C spec (it is a gate, so each would surface at the stills, not in a render) and three wording slips.

## R4 dispositions: does each row close its finding?

| R4 finding | r6 disposition | Closed? |
|---|---|---|
| Sell Major 1, fallback is the failing layout | Gate in the header and "Close card"; "Option A is not a fallback"; CA0 decides if C fails; look-based pass test (gap, 1.25 name ratio, 16 px) | Yes, on the page. The only open part is the unbuilt code, which the gate covers. Gaps in the spec itself: minors 1 to 3 |
| Sell minor 1, 0.45 s | 0.20 s in the Close card bullet; `grep 0.45` finds it only in the dispositions rows | Yes |
| Sell minor 2, fallback | Caption "Two Wi-Fi names. One fake." (26), note kept, blue card "Same trick, in a hotel" (22) | Yes on the three points raised (topic, note, blue card). Residual wording and truth-citation slips: minors 6 to 8 |
| Sell minor 3, `YOUR CALL` | Chip `PICK THE NETWORK` (16), `seat: full`, no tab | Yes as a ruling. The claim "none is an in-game term" is not true of another chip (minor 4), and the new chip has its own question (minor 5) |
| Sell minor 4, fake page frame | Autofill note allowed; heading, "Work email", "Work password" readable at 32 px; note may be cropped | Yes. One wording slip (minor 9) |
| Sell minor 5, owner veto | Owner question 6 | Yes |
| Timing minor 1, layout C decisions | Name keeps stage 1 position; gaps 24 and at least 48 px at 1080 px height, scaled by height; name 1.25 times the `only` size; 16 px floor; lint accepts `only_pos` after the code lands | Mostly. (a), (c), (d), (e) closed. (b) is half closed: no number for "Also inside:" (minor 1). The stage 2 consequence of (a) is stated but not judged (minor 3) |
| Timing minor 2, 0.45 s | As Sell minor 1 | Yes |
| Timing minor 3, narrow-take marks | Chip and tab clear of title and text; 9:16 background judged by still; inset centred, 20 px, bottom edge 1420 and 861 | Yes |
| Timing minor 4, 16:9 figures | `panel-box` centre; `display: none` for counter and label; round 1 labelled; panel height back in "Not checked" | Yes |
| Timing minor 5, in-shot cue starts | New "In-shot cue starts" paragraph | Yes |
| Timing minor 6, v22 | Two cues, second from the stop at about 21.5 s; pick checked at M17 | Yes. Check below |
| Timing minor 7, reading load | Note in "Notes for the edit" | Yes |
| Timing minor 8, slips | 1.47 s, 18 px (10 and 8), 997 | Yes (all three present) |
| Timing minor 9, stills kept | `tmp/handover/ca0/ca20_close_probe/layout_c/` and `option_a/` | Yes |

## Checks on the r6 changes

**Layout C spec, clear enough to code?** Yes for the main build: order, `only_pos: "top"` with absent meaning option A, arrival at `tag`, name fixed at the split, gaps 24 and at least 48 px (scaled: 24 x 1920/1080 = 42.7 and 48 x 1920/1080 = 85.3, so 43 and 85 are right), size ratio 1.25, 16 px floor, stills path. A coder would not stall. Eight small gaps are listed under minors 1 to 3.

**Gaps scaled by height.** Correct at 9:16 (43, 85) and unchanged at 16:9 and 1:1 (all 1080 high). The 2:1 ratio is kept at every aspect, so the grouping holds. The 16 px floor is unscaled, which is the safe way round.

**`PICK THE NETWORK`.** 16 characters; no in-game term; the tab is gone, so the "YOUR CHOICES over one button" doubling is closed. Style question: minor 5.

**v22 as two cues.** Gate recomputed: 7 words, one stop; rate 3.99 s, stops 3.76 s, governs 3.99; start 19.19, gate end 23.18, cut 23.576, slack 0.40 s. First sentence ends about 21.47 s on the gate, so the stop (about 21.5 s) leaves the second cue ("You sign in.", 12 characters) up for about 1.9 to 2.0 s, and the pick at 21.612 lands about 0.1 s after the caption appears. That is the intended order for a muted viewer. The reserve for v22 stays a single sentence and single cue; it ends by about 22.0 s, so the pick still falls under it. No issue.

**Hook fallback "Two Wi-Fi names. One fake." (26), against the cited lines.** `:211` "Haverbridge Lodge Guest" and `:216` "Haverbridge Lodge FREE" are two names. `:229` `isPhish: true` and `:230` "This network was named to look like the hotel's; it wasn't the real one." make the second the fake; the ink also says "fakes" (`ink/zainab_hussain.ink:63`). True. Within 28 characters. The shot keeps `:219` "Already selected for you", so it is the episode's own image (T9). Minors 6 to 8 are about what surrounds it.

**Blue card "Same trick, in a hotel" (22).** True of the film's second half and, in the fallback, of the picture seen at 0 s. Within the limit. Only in the fallback; minor 8.

## VO gates and captions (recomputed)

Rule: the longer of 0.57 s/word and (0.495 s/word + 0.3 s per internal stop), 0.3 s clear of the next cut or line, at most 3.0 words/s. All eleven unvoiced rows and v1 reproduce to 0.01 s: slack v21 0.33, v20a 0.33, v20b 0.41, v22 0.40, v23 0.81, v6n 0.79, v25 1.47, v26 0.57, v27 0.65, v28 0.39 (v1 0.71 on the gate, 0.73 on the measured 5.112 s). Min clips (words / 3.0) and max clips (cut minus 0.3 minus start) reproduce. `only` ends 66.20 (61.45 + 4.752), 1.91 s before the split; ceiling 6.36 s; `cta` ends 71.46, ceiling 3.59 s. No row has negative slack.

Grid: 92 x 0.6549 = 60.251; plus 12.749 = 73.000; beat 104 = 68.110; split 7.859; stage 2 = 4.89 s. All hold. Stage 1 words: 11 (line) + 2 ("Also inside:") + 11 (chips) = 24, as stated.

Captions and chips: longest 28 ("Working away from the office", the open card); new text counts 26 (fallback), 22 (blue card), 16 (chip), 12 ("You sign in."), 25 ("The stronger signal wins."). None over 28.

## Rules

| Rule | Result |
|---|---|
| S3 | Pass on the page; met in effect when layout C passes its stills |
| S2, S4, S5, S6, S7, T1 to T5, T7, T9, T11 | Pass, unchanged |
| T6 | Pass (hook; fallback names Wi-Fi at 0 s) |
| T8 | Pass in substance; the sentence "none is an in-game term" is wrong for one chip (minor 4) |
| M3, M4, M16, M17, M18 | Pass |
| M10 | 73.0 s, pass |
| M13 | Pass: the printed line is up 0.20 s before the voice (61.251 to 61.45) |

## Findings (minor)

1. **Layout C: no number for "Also inside:".** The layout "attaches" the line to the mark and "Also inside:" to the name, and gives numbers only for the mark-to-line and line-to-name gaps. Add: name to "Also inside:" is smaller than the line-to-name gap (say 16 to 24 px at 1080 high, same scaling), and say whether gaps are measured between glyph ink or line boxes. Without it, "Also inside:" may float midway and the grouping is a coin toss at the stills.
2. **Layout C: 1:1 room and name wrapping.** Option A's lowest chip ends at y 997 of 1080 at 1:1, so 83 px is spare. Layout C keeps the same elements but adds the 1.25 name rule and the 24 and 48 px gaps. The spec does not say what gives first if the block does not fit (chip size, `only` size, gaps, name wrap) or whether the name may wrap to two lines at 9:16 and 1:1. State the order; it is the most likely cause of a failed still.
3. **Stage 2 hole.** The `only` space stays empty in stage 2, so the mark sits about three lines plus 72 px (24 + 48) above the name. The pass test checks only that the name does not move. Add a look test for stage 2 ("the gap reads as deliberate, not as something missing") or give the stage 2 mark-to-name gap as a number. Also, the name arrives at 0.8 s and the line at 1.0 s above it; the frame at 0.9 s shows mark, hole, name. It is brief and acceptable; say so.
4. **"None is an in-game term" is false for `WHERE IT LED`.** `episode-runner-minigame.js:948` sets the montage flip label to "Where it led", and the take spec calls it "the 'where it led' page". The phrase is plain English and passes T8's unseen-viewer test, so the fix is the sentence ("none is a panel name a new viewer would not understand"), or a chip such as `WHAT IT COST` (12).
5. **`PICK THE NETWORK` is the only imperative chip.** The others are noun labels (`THE CAFÉ WI-FI`, `THE HOTEL WI-FI`, `THE PAGE IT OPENS`). It tells the viewer to pick while the film picks for them, over one option, which is the over-promise R3 minor 7 worried about. "Not checked" lists it already. If the still reads as a form with one button, `THE STRONGER NETWORK` (20) matches the others and v22 ("The stronger signal wins.").
6. **Fallback: "names no place" is wrong.** The crop keeps both rows, which read "Haverbridge Lodge Guest" and "Haverbridge Lodge FREE", so the hotel is named in the picture at 0 s. The sentence "the hotel is named by the blue card" is not true; say the caption names no place and the picture does. Also say the fallback shows the answer twice: "One fake." plus "Already selected for you" at 0 s spends the reveal v25 builds at 34.7 s, so the challenge on that shot is lower in the fallback. Accept it, but state it.
7. **Fallback truth citation.** The text cites `:198` for "the second is the look-alike", but `:198` is only the item id. The statement rests on `:229` to `:230` (`isPhish`, `kindLine`). Cite those.
8. **Owner question 1 is silent on the blue card.** Agreeing the fallback also retitles the blue card ("Same trick, in a hotel") and shows the hotel list at 0 s and 34.7 s. Add one clause so the agreement covers what it changes.
9. **Autofill note timing.** The take spec says the note is allowed and on screen "shown after v26's 'It's a fake'". The card is up from 43.22 s and the note with it, so the viewer can read the tell before the voice names the page a fake (which suits F2). Reword to "on screen throughout".

## Rubric usefulness (CA)

Delta review, script level only. Nothing re-scored; the R4 total of 29 of 39 stands (no zero, A1 and A2 at 3).

| rubric item | helped? | evidence |
|---|---|---|
| F2 challenge | yes | Reading the fallback against v25 showed the answer is shown twice (minor 6) |
| F3 agency | partly | The imperative chip over one option (minor 5) |
| A1 accuracy | yes | Checking the fallback's cited lines found a citation that does not carry the claim (minor 7) |
| the rest | no | No finding |

## Not checked

- Layout C in any aspect; no still, take or render exists. The 1:1 fit, name wrapping and the stage 2 look are open.
- The chip frames, the address bar and the autofill note on screen.
- `only.mp3` and `cta.mp3` wording; colour, contrast, music duck, loudness.
- The ca11 and ca17 scripts that share layout C.
