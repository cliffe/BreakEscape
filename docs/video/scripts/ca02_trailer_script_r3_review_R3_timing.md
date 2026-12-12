# ca02 trailer script r3: timing and silent-viewing review (R3)

27 Nov 2026. Reviewer: timing and silent viewing. Script reviewed: `docs/video/scripts/ca02_trailer_script_r3.md` (d687a8d08). Checked against `docs/video/recipes/ca-trailer-rules.md`, the cached takes and marks in `~/video-takes-local/ca02/takes/`, the cached VO in `~/video-takes-local/ca02/vo/Sulafat_v2/trim/` and `~/video-takes-local/ca16/vo/Sulafat_v2/trim/`, `CaClose.tsx`, `CaVo.tsx`, `Gameplay.tsx`, `timeline.js` and `lint-edit.mjs`. Single frames and probes only; nothing rendered. The script was not edited.

**Verdict: 0 Blockers, 4 Majors, 9 minors.** The beat table, the VO gates and the 28-character limits all hold. The Majors are a CTA read that the cached evidence says is longer than the gate allows, a 1:1 crop that cuts the attachment, a 1:1 close card that falls to 24 px text, and the `lands` shot (readable time and game furniture).

## Summary of checks

| Check | Result |
|---|---|
| 113 beats x 0.6592 s = 74.49 s | Pass. Beats sum to 113; 113 x 0.65920 = 74.489 s. Every start and end time in the beat table matches (cumulative beats x 0.65920). |
| Cached lengths | v1 5.112 s (`ca16/.../v1.mp3`), v2 2.400, v3 4.056, v5 2.928 (`ca02/.../trim`). All as the script states. The ca02 `v1.mp3` is 4.704 s and is rightly not used. |
| 3.0 words/s cap | Pass. Cached: v1 1.76, v2 2.08, v3 2.22, v5 2.05. Rejected v4 is 6 words / 1.800 s = 3.33. To-voice lines govern at 1.75 words/s. |
| Gates and reserves | All pass on the script's own numbers (table below). One arithmetic fault in the script's text (m2), one wrong claim (m1) and one evidence problem (M1). |
| v30 to v31 gap | 0.33 s on the estimates: passes. It fails once v31 is given its measured read (M1). |
| Captions at 28 characters | Pass. Longest narrator line 27 (v1, v20); longest card line 27 (`ca.only`); chips 23, 18, 24; tagline 15, 16; CTA 25; chapter titles 21 and 24; corner chips at most 23. The cast-caption lines proposed below are at most 23. |
| Integer scales | Pass. 16:9 and 1:1 use zoom 2 or 3 (scale 2 or 3). 9:16 uses zoom 1.125. The edit layer's base scale in 9:16 is 1.7778, so zoom 1.125 is output scale 2.0. Every window edge is a whole source pixel when the centre is a whole pixel (window halves are 480, 270, 320, 180, 540). No push-ins are scripted. |
| `ca.timing` against the lint | Pass with the values proposed in M3. |
| Sound-off sense | Passes, except the points in M2, M3, M4 and m5. |

## VO gates, recomputed

Rate read = words x 0.57; stops read = words x 0.495 + 0.3 per internal stop; the longer governs; cached lines use the measured clip. Times are global seconds; "next" is the next line or the cut.

| id | words | stops | rate | stops read | governs | start | end | next | gap | max clip | words/s |
|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | 9 | 1 | 5.13 | 4.75 | 5.112 measured | 3.40 | 8.51 | 9.23 | 0.72 | 5.53 | 1.76 |
| v20 | 11 | 1 | 6.27 | 5.75 | 6.27 | 9.43 | 15.70 | 16.48 | 0.78 | 6.75 | 1.75 |
| v2 | 5 | 1 | 2.85 | 2.77 | 2.400 measured | 16.68 | 19.08 | 19.78 | 0.70 | 2.80 | 2.08 |
| v3 | 9 | 0 | 5.13 | 4.46 | 4.056 measured | 19.98 | 24.04 | 24.39 | 0.35 | 4.11 | 2.22 |
| v23 | 4 | 0 | 2.28 | 1.98 | 2.28 | 24.59 | 26.87 | 27.37 | 0.50 | 2.48 | 1.75 |
| v22 | 10 | 1 | 5.70 | 5.25 | 5.70 | 27.37 | 33.07 | 33.62 | 0.55 | 5.95 | 1.75 |
| v5 | 6 | 1 | 3.42 | 3.27 | 2.928 measured | 33.82 | 36.75 | 37.57 | 0.82 | 3.45 | 2.05 |
| v24 | 4 | 0 | 2.28 | 1.98 | 2.28 | 37.77 | 40.05 | 40.87 | 0.82 | 2.80 | 1.75 |
| v25 | 9 | 2 | 5.13 | 5.06 | 5.13 | 41.07 | 46.20 | 46.80 | 0.60 | 5.43 | 1.75 |
| v26 | 14 | 1 | 7.98 | 7.23 | 7.98 | 56.89 | 64.87 | 65.26 | 0.39 | 8.07 | 1.75 |
| v30 | 11 | 0 | 6.27 | 5.45 | 6.27 | 65.36 | 71.63 | 71.96 | 0.33 | 6.30 | 1.75 |
| v31 | 3 | 0 | 1.71 | 1.48 | 1.71 | 71.96 | 73.67 | 74.49 | 0.82 | 2.23 | 1.75 |

Every row passes at 0.30 s on these numbers. Only v3 (0.054 s of spare against its max clip) and v23 (0.50 s to v22) are close, and v3 is a measured clip, so it is settled. Reserve: v26 has one (11 words, rate 6.27, gap 2.10: correct). Lines with under 0.50 s gap on the governing read are v3 (cached) and v23 at exactly 0.50; v26 is the only one that needs a reserve under the script's own rule. v23 and v22 are separated by 0.50 s, which passes.

M3 asks for both reads in the table for every line. The script prints "n/a" for the four cached lines. Their rate reads (v1 5.13, v2 2.85, v3 5.13, v5 3.42) would fail v3 and v2 if they governed, so the measured clip has to be the rule for cached lines. It is in practice, but it should be written in the table (m4).

## Findings

### Major

**M1. v31 will not fit its 2.23 s maximum: the cached CTA read is about 2.66 s.**
v31 "Learn on Hacktivity.co.uk." is gated at 3 words, 1.71 s, max 2.23 s, gap 0.82 s. The same sentence is already voiced in the same voice and style: `ca16/vo/Sulafat_v2/trim/v30.mp3` ("See where your choices lead. Learn on Hacktivity.co.uk.", 4.992 s). Silence detection puts the first sentence at 0 to 1.87 s and the CTA from 2.33 s to the end, so the CTA read is 2.66 s ("Learn on Hacktivity" 1.57 s, then ".co.uk" 0.93 s). A URL read as "dot co dot UK" is about six spoken tokens, not one word, so the word-count gate understates it by about 0.9 s. At the scripted start of 71.96 s the clip ends at 74.62 s, 0.13 s past the cut. Using 2.66 s as the read for v31:
- v31 must start by 74.49 - 0.30 - 2.66 = 71.53 s, which is 6.27 s into the close card. The scripted 6.70 s is too late by 0.43 s.
- v30 must then end by 71.23 s, so v30's measured length must be 5.87 s or less (65.36 + 5.87). The script's rate read for v30 is 6.27 s, which would fail; the stops read is 5.45 s and ca02's measured lines run at 0.45 to 0.48 s a word (v3, v2), which would put v30 at 5.0 to 5.3 s. It will probably pass, but only when measured.
- The close cannot gain a beat: 114 beats is 75.15 s, over the 75 s limit, and every other shot has under 0.30 s of room (checked against the gates above).

Fix: write the gate for v31 as 2.7 s, not 1.71 s. Set `ca.stages.split` to 6.20 s, not 6.70 s (v31 starts at 65.26 + 6.20 = 71.46 s, ends 74.16 s, 0.33 s clear). State as a rule in the script that v30 must measure 5.80 s or less; if it does not, S4 allows the "The only..." line to open the trailer, and that goes to the owner now rather than after voicing. Stage 2 then lasts 3.03 s, which is better for the CTA plate. Re-check that `ca.stages.split` 6.20 s is after `ca.timing.tag` (1.0 s): it is.

**M2. The 1:1 `build` window cuts the attachment field, the shot's key beat.**
Script: 1:1 "zoom 2 on `t02n`, cy 400 px", which is source rows 130 to 670. Frame grab of `t02n` at 35.4 s (after the attachment is set): the Attach field spans y 647 to 690 and its text sits at y 668. The window ends at y 670, so the "CV (Word document)" text is sliced through its middle, in the shot whose job is to show the attachment going on. (In `t02`, 16:9, the Attach field is at y 556 to 600 and the same window is fine; the narrow take is taller because the pickers wrap.) Cutting the same window higher is not an option either: "Subject" is at y 247 to 290.
Fix: 1:1 build, `t02n`, zoom 2, centre x 960, cy 450 (rows 180 to 720). That keeps the Pretext field, both pickers, Ask and the whole Attach field (to y 690), starts with the lower 30 px of the "To" field, and ends 2 px above the Red flags box (y 722), so nothing needs a patch in 1:1. The same cy of 450 should be checked for the 9:16 narrow build; there the window is 540 x 960 and does include the Red flags block, so that patch stays (see m3).

**M3. The 1:1 close card drops its stage-1 text to 24 px.**
Reading `CaClose.tsx` with the script's props (no `layout` override, `mark_y` default 0.3 for stacked frames): in 1:1 the mark sits at y 324, the name ends at about y 766 (`blockTop`), and `blockBottom` is 1040, leaving 274 px for the "The only..." lines, the label and three stacked chips. The size loop tries 56, 48, 40, 32 and 24 px. The block needs about 472 px at 56, 404 at 48, 348 at 40 and 304 at 32, so only 24 px fits (about 248 px). On a 1080 px square that is 2% of the frame height, which a muted phone viewer cannot read, and it is the card that carries the S4 claim, the chips, and (with the captions hidden) the spoken words. 16:9 (367 px free, fits at 56) and 9:16 (862 px free, fits at 56) are fine. This is calculated from the code, not seen in a frame; a single still of the close at 3 s in 1:1 would confirm it.
Fix: add `ca.layout["1:1"] = { "mark_y": 0.10 }` (the prop the card already reads). That puts the mark at y 108 and gives the block about 490 px, which fits at 56 px (472 px). If the owner finds 0.10 too high, `mark_y` 0.18 gives 404 px and fits at 40 px, the minimum I would accept. Check the stage-2 tagline against the plate in 1:1 as well: with the default mark_y the tagline's second line ends at about y 946 and the plate starts at about y 948, which is touching (about 2 px); with `mark_y` 0.10 the tagline moves up by about 200 px and clears.

**M4. `lands`: the mechanism line is on screen for 2.8 s and four lines of game furniture share the window.**
Frame grabs of `t02` show the result panel appears between 37.37 and 37.43 s (the `landed` mark, 37.397, is accurate here), so in the 36.25 to 40.20 window it is up for 3.96 - 1.15 = 2.81 s, and then static to at least 40.6 s. The line the script rests the mechanism on is 21 words ("A Word CV is what she expects. Office blocks its macros by default, so it only runs if she switches content on"), about 7.5 words/s while the narrator reads v5 ("Email it to Fatima, the recruiter.") and a three-line caption sits on screen. Nobody reads that line at that speed; sound off, the mechanism is carried by v22's "hidden code" and the chip `ONE MORE STEP`, not by the game's words as the script claims. The same window (rows 0 to 540) also shows the panel header "It landed. They acted on it.", the other two result lines, "Their reply is on its way. This step ticks off when it arrives, in a moment." and the Done button. "It landed." is on T8's banned list; the script's "Never on screen" list does not include it.
Fix: (a) add `masks` on `lands` (the edit layer has them, with a `color` option; the default `#1f2933` is not the panel colour, so sample it from a frame) over the header (y about 70 to 90), the "Their reply..." line (y about 195 to 215) and the Done button (y about 240 to 260), in source pixels from the frame grab; add the header text to the "Never on screen" list. (b) Start `lands` at 37.30 s (0.10 s before the panel, which takes the shot to 37.30 to 41.26 s; reply-in is at 43.7 s, so it is not reached) so the line shows for 3.86 s; that is as long as the beat table allows without taking a beat from another shot. (c) Say in the script that the line cannot be read in full and that v22 carries the mechanism, so the claim "the mechanism in the game's own words" is dropped from the beat table. The same fix applies to `t02n` with the offset in "t02n windows" below.

### minor

**m1. The 9:16 claim is wrong in its reason, and right in its outcome for `build`.**
"At every allowed 9:16 scale the window is taller than the 1080 px source" is true only for zoom 0.5625 (scale 1: window 1080 x 1920). In 9:16 the base scale is max(1080/1920, 1920/1080) = 1.7778, so the allowed zooms 0.5625, 1.125 and 1.6875 are output scales 1, 2 and 3. At zoom 1.125 (scale 2) the window is 540 x 960 source pixels, and at 1.6875 (scale 3) it is 360 x 640. So vertical cropping is possible at the scripted zoom. For `build` the conclusion still holds, for a different reason: a window ending above the Red flags block (y 722) would have to start at 722 - 960 = -238, and the edit clamps the window to the source, so it starts at 0 and takes the block in; scale 3 is only 360 px wide against a 557 px panel. For the email shots (`item`, `choice`, `lesson_*`) it may not hold: if the label and instruction sentence sit in the lower half of the card, a 960-row window can drop the header rows without a patch. Reword the claim and let the take's `line-boxes` decide how many patches 9:16 needs.

**m2. v26: the first sentence is 5 words, not 4.**
The script says the first sentence ends at 59.17 s on the rate read, which is 4 words (56.89 + 2.28). "A real CV just opens." is 5 words: rate read 2.85 s, ends 59.74 s (0.41 s after the 59.33 s cut); stops read 2.48 s, ends 59.37 s (0.04 s after). On the estimates the cut falls inside "opens", and the start range "56.79 s to (64.96 s minus the clip length)" leaves almost no room: the pause sits on the cut only if sentence 1 measures about 2.5 s or less and the clip starts at 56.79 s. Restate with 5 words. After voicing, set v26 to start at 59.33 - (sentence 1 length) - (half the pause), floor 56.79 s, and check the whole clip ends by 64.96 s. If sentence 1 measures over 2.55 s, the 4/9 split in the beat table is wrong and `lesson_a` needs 5 beats and `lesson_b` 8 (5.27 s), which fails the gate by estimate (0.1 + 5.13 + 0.3 = 5.53 s) and is only safe on measured lengths. v26 is already marked "to voice", so this can be decided on the measured clip.

**m3. A stray game element and a counter in the narrow takes, 9:16 only.**
In `t02n` (35.4 s) a clipped "pose" button (the mailbox "Compose" button) and a small "x" sit over the top right of the panel at about x 800 to 900, y 60 to 110. The 16:9 and 1:1 windows start below y 110 or so (16:9 from 130, 1:1 from 180) and do not show them; the 9:16 window (rows 0 to 960) does. Mask them in 9:16 together with the Red flags block (`t02n`: y 722 to 812) and the Back and Send row. Use one `masks` entry per box; they are drawn inside the scaled box so they apply in every aspect, so confirm they sit outside the 16:9 and 1:1 windows or give them `from`/`to` only where needed.

**m4. Cached lines print "n/a" for both reads.**
Rule M3's check wants both reads for every line. Print the rate and stops reads for v1, v2, v3 and v5 beside the measured length and say the measured clip governs (v2's rate read is 2.85 s against 2.400 s measured; v3's is 5.13 s against 4.056 s). Without it the table reads as if v3 and v2 fail.

**m5. Build window: the marks lag the screen by 0.25 to 0.4 s, and the script's local times are mark times.**
Frame scans of `t02` (hashing the form region every frame): the Attach field first changes at 33.87 s and has its value by about 34.10 s, but `attach-set` is 34.348 s; the role pill is in by 27.27 to 27.50 s (the popup at 26.97 to 27.03 s) against `slot1` at 27.671 s. So the attachment is on screen from about 7.1 s into `build`, not 7.35 s, and the role from about 0.3 to 0.5 s, not 0.67 s. Nothing breaks (`lands` is anchored on a mark that does not lag, `landed` 37.397 s matches the frame), but the script's own rule is that frame grabs decide. Narrator sync: v22 "Attach a CV." is spoken at about 27.4 to 28.6 s while the attachment appears at about 31.1 s; "runs its hidden code" falls at about 30.5 to 33.0 s, over the attachment. The caption (26 and 21 characters, 27.37 to 33.07 s) is up for the whole of that. It reads fine, but "Attach a CV." leads the picture by about 3 s, which is the one place sound-off viewers could notice. No change needed if the owner accepts; otherwise the only lever is to move v22 later, and its max clip then falls below its 5.70 s estimate (start 27.87 gives 5.45 s), so leave it.

**m6. `ca_open` caption: the code and its comment disagree.**
The comment in `CaVo.tsx` says "ca_open shots: no caption (their own text is the message)", but the code has no `ca_open` branch, so v1's three-line caption will draw at the foot of the open card unless the edit sets `onCard: "hide"` or `caption: false` on v1. The script lists a caption for v1 (3 lines, 23, 27, 13). Confirm in one still whether it collides with "Tarrowby Logistics"; if it does, hide it (the open card spells the product line).

**m7. 1:1 hook, first bubble, now moot.**
The script says "the bubble must be whole in every aspect". For 1:1 (zoom 2 on centre 768, 570: window x 498 to 1038) the bubble (about x 390 to 784, y 456 to 550 on a frame of the take) is cut by about 108 px on the left, so "Got a" would be lost. CA0's ruling (bubble hidden in the retake, burned captions) removes the problem; record it so the 1:1 window is not reused as written. Chidi (x about 550 to 630) and the second figure are inside the 1:1 window.

**m8. The `t07_chidi_prompt` retake needs the take script to cope with a hidden bubble.**
`t07_chidi_prompt.mjs` finds bark 1 by watching bubble text (`watchBubbles`) and throws "bark 1 bubble never seen" if it does not see it. If the bubble is hidden by removing it from the page, the take fails or loses `bark1_start`, `bark2_start` and the bubble-end marks that the window arithmetic uses. Hide it with `visibility: hidden` (so the watcher still reads the text) or key the marks on `audio-start` and `tts-response`, which are independent of the bubble. Re-derive the windows from the new `audio-start` marks, not from the old take's times. I did not run the take.

**m9. `t02n` windows were left as "find the same events"; here they are.**

| Shot | `t02` (script) | `t02n` marks | Shift | `t02n` window |
|---|---|---|---|---|
| research | 11.96 to 16.57 | careers-open 12.449 (t02 12.50), note-vacancy 14.808 (t02 14.805), browser-closed 18.153 (t02 18.13) | -0.05 to +0.02 | 11.96 to 16.57 (the script's own 11.91 to 16.52 anchors on careers-open; either is within two frames; use 11.96 so the vacancy lands at 2.85 s) |
| build | 27.00 to 36.23 | slot1 27.555 (27.671), slot2 31.143 (31.307), attach-set 34.197 (34.348), builder filled 35.309 (35.449), compose 21.683 (21.607) | -0.12 to -0.16 | 26.85 to 36.08 (attachment 7.35 s in, builder filled 8.46 s, manager 4.29 s) |
| lands | 36.25 to 40.20 | send 37.225 (37.365), landed 37.235 (37.397) | -0.14 | 36.11 to 40.07 (send at 1.115 s, landed at 1.125 s); with M4(b), 37.14 to 41.10 |

`t02n` is the same 1920 x 1080 frame with a narrower bezel (panel about 557 px wide at x 683 to 1240, against 960 px in `t02`), so its row positions differ from `t02`, which is why M2 arises. Reply-in is at 43.78 s, after every window. Apply the m5 lag correction to the build marks as well (about 0.25 s earlier on screen than marked). The `build` and `lands` windows are 0.02 s apart in the source, so no frame is shared.

### Chidi cast captions (CA0 ruling): timing fits

Derived from the cached clips (`tts_cache/ca02_cv_lures/8900595a...mp3`, 2.328 s, speech 0.218 to 2.039 s; `92f5fb3c...mp3`, 5.592 s, "Microsoft's blocked it." 0 to 1.52 s, "He's sent steps to get round it." 2.05 to 4.47 s, "Do I?" 4.84 to 5.17 s) and the take's `audio-start` marks (6.157 s and 11.528 s). On the existing take's windows, shot-local seconds (`lines[].start` and `end`, `caption_breaks: true`, no `speaker`):

| Shot | Caption (counts) | start | end | Speech heard |
|---|---|---|---|---|
| hook (3.30 s) | "Got a CV in\nfor the driver job." (11, 19) | 0.40 | 2.60 | 0.48 to 2.30 |
| chidi_end (6.59 s) | "Microsoft's blocked it." (23) | 0.10 | 1.95 | 0.13 to 1.65 |
| chidi_end | "He's sent steps\nto get round it." (15, 16) | 2.10 | 4.80 | 2.18 to 4.60 |
| chidi_end | "Do I?" (5) | 4.90 | 6.25 | 4.97 to 5.30 |

All three caption cues end at least 0.30 s before their cut (2.60 vs 3.30; 6.25 vs 6.59 leaves 0.34 s), none overlaps another, and each is up for at least 1.3 s (the shortest, "Do I?", is held to 6.25 s so a muted viewer can read the question that T7 depends on). The hook's tail is 0.70 s after the speech and v1 begins at 3.40 s, so there is 1.10 s clear (M9). These are offsets from `audio-start` (hook window start = audio-start - 0.257; chidi_end window start = audio-start - 0.128); the retake needs its own `audio-start` marks and the same offsets then apply. In 16:9 the game's subtitle bar (bottom 22%, y 842 and below) is outside the 300 to 840 window, so no doubling (M11). Check one frame of each caption position against the sitting figures in the final cut; I did not.

## What the script gets right

- The beat table sums, and every shot is a whole number of beats; all cut times are exact to 0.01 s.
- No narrator line over a cast line or the verdict buttons (M9); `choice` is silent at 3.30 s, under the 4 s limit.
- Every VO gate passes, including `define` (6.75 s max against 6.27 s) and `item` (5.43 s against 5.13 s).
- Captions: no line over 28 characters in the script, cards, chips or the tagline.
- The close card's props are lint-valid: `ca.only` lines at most 28, `alsoInside` 1 to 3 chips at most 28, `stages.split` before the end of the card and after `tag`, `cta` set, a two-line tagline. Stage 2 lasts 2.53 s, over the 1 s warning.

## Proposed `ca.timing` and close props, in full

```json
"ca": {
  "name": "CV lures",
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["Password-protected zips", "Fake sign-in links", "Real CVs that look risky"],
  "stages": { "split": 6.2 },
  "tagline": "Play the attack\nLearn to stop it",
  "cta": "Learn on Hacktivity.co.uk",
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "layout": { "1:1": { "mark_y": 0.10 } }
}
```

At 30 fps: slide 12 frames, shrink 12 frames, name and wordmark from frame 24, stage 1 from frame 30 (1.0 s). The lint wants positive numbers in the order `slide_end <= shrink_end <= text <= url <= tag` and `tag` within the card: the values satisfy it; `split` 6.2 is after `tag` 1.0. `url` is unused when `stages` is set (the plate follows `split`) but must still be present and in order. This reads stage 1 at 1.0 s, and v30 starts 0.10 s into the card (65.36 s), so the spoken line leads the on-card text by 0.9 s; with captions hidden over the card, that is the only sound-off gap and it is short. Apply M1 (split 6.20 s, v31 at 71.46 s) and M3 (1:1 `mark_y`) together; check one frame each at 1.0 s and 6.5 s in 16:9, 9:16 and 1:1.

## Not checked

- Frames of the new `t10` and `t10n` takes: they do not exist yet and there is no take script for them in `tools/video/takes/ca02/`, so every `item`, `choice`, `lesson_a`, `lesson_b` and `define` window, zoom 3 on `label-box` and `ask-box` (the instruction sentence may not fit a 640 px window at zoom 3 if it wraps to two lines of about 80 characters), and the patches there are unproven.
- The retake of `t07_chidi_prompt`.
- A rendered or still frame of the close card (M3 is from the code), the open-card caption (m6), the caption plates over the 16:9 and 9:16 Chidi shots, and the corner chips on each shot.
- The real lengths of the eight lines still to voice. All gates for them use the estimates; M1 and m2 say where measuring is likely to change the answer.
- Audio mix, ducking and loudness; the `.srt`; the `ca02_trailer_r1*.json` edits (the new edit list does not exist yet).
- Content rules (S, T and W): not reviewed in this round except where timing touches them (T8 in M4, S1 and M9 above).

## Assumptions

Assumption: the cached CTA read in `ca16/.../v30.mp3` (2.66 s) is a fair stand-in for a stand-alone "Learn on Hacktivity.co.uk." in the same voice; a stand-alone line could run 2.3 to 2.7 s, which still exceeds the 2.23 s the script allows.
Assumption: the frame-grab timings are exact to about 0.03 s (one hash step at 30 fps); the attachment and role times in m5 are bounds, not points.
Assumption: the close card at 30 fps, matching the take and edit fps; the 1:1 sizes are my arithmetic from `CaClose.tsx` and unverified by a render.
