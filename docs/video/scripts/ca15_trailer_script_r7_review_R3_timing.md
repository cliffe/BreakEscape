# ca15 trailer script r7: R3 timing and silent-viewing review

27 Nov 2026. Reviewed: `docs/video/scripts/ca15_trailer_script_r7.md` (2f9e93a09) against `docs/video/recipes/ca-trailer-rules.md` at fec80f7ec (M1 to M15). The script was written against the rules at 111bf338c, so M12 to M15 and the later M5 wording are newer than it.

Counts: **1 Blocker, 3 Major, 7 minor.**

What was run: the beat grid, gates and caption counts recomputed by script; ffprobe and silencedetect on the five cached clips; `lint-edit.mjs` on copies of the writer's probe edit; 70-odd stills from `still.mjs` (close card at seven frames in three aspects and four variants, the title, red and blue cards). No full render. Probe edits and stills are in `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca15_r3/` (`u12.json` is the script as written, `u15.json` and `u15fix.json` the `url` 1.5 variants, `u12my.json` and `u15my.json` add the M13 1:1 mark position, `staged.json` is the fix proposed under B1).

## What passes

- **Beat grid and length (M10).** 6 + 11 + 11 + 5 + 8 + 10 + 10 + 8 + 7 + 5 + 4 + 8 + 12 + 11 = 116 beats = 73.263 s, inside 70 to 75 s. Every cut time in section 2 matches. Variant B also sums to 116.
- **VO gates (M3).** All eleven lines recomputed: both reads, gates and slacks match the table to 0.01 s. No negative slack. Thinnest: v34 0.12, v41 0.22, v30 and v40 0.28. Highest rate at gate 1.72 words a second.
- **Cached clips, probed.** v1 5.112 s (both copies). v11 (ca15 copy) 5.760 s; the ca16 `v11.mp3` is a different, 1.968 s clip, so the edit must point at the ca15 one if v11 is ever used. Joanne hook 1.872 s, speech ends 1.62 s. Joanne found-stick 3.144 s, speech 0 to 1.62 and 2.17 to 2.78. Nilesh 7.368 s, speech 0.176 to 6.942 (L 6.77 s of speech, 6.94 from file start), mid silence 2.12 to 2.58. All agree with section 4 within 0.06 s.
- **Clearances.** Hook ends 2.62 s in, v40 starts 3.89. Found-stick line ends 2.83 s into 9b, 0.33 s before the cut, and v43 starts 0.43 s after it. Nilesh ends 0.44 s before b105. No narrator over a cast line (M9).
- **Captions and chips (M5).** Longest line is Nilesh B line 3, "building your own way round." at exactly 28. Every other caption, chip, card line and close chip is under 28.
- **Crops (M1, M14).** Every range in section 5 re-derived from `visibleRect`: panels 0.5625 (x 420 to 1500), Nilesh 9:16 x 958 to 1498 and y 60 to 1020, 1:1 x 698 to 1778, the t11 9a crops. All correct, nothing at 1.6875, no pushin.
- **`kind: "product"`.** The probe lints at 0 errors as the script says.

## Blocker

**B1. The close card as specified does not fit 1:1, and is poor in 16:9.** Stills at close + 2 s:

- **1:1, as written:** the two tagline lines sit on top of the CTA plate (line 1 half hidden above it, line 2 hidden behind it) and no chip is visible. With M13's `layout {"1:1": {"mark_y": 0.14}}` added, the tagline clears but the "Also inside:" label and chips fall behind the plate; only `APPROVED ALTERNATIVES` shows, cut off at the frame edge. The unstaged card with a two-line tagline and three stacked chips has no layout that fits 1:1.
- **16:9, as written:** it fits only at the smallest chip size (24 px on a 1920 frame). The chip row touches the plate and the chip boxes' lower borders are clipped. A muted viewer will not read the row.
- **9:16:** fits and reads well.

Fix, tested (`staged.json`, 0 lint errors, stills clean in all three aspects): make the close staged, as M13 describes.

```json
"ca": {
  "name": "Shadow IT",
  "tagline": "Play the attacker · Then the defender",
  "only": ["Play the attacker,", "then the defender."],
  "hacktivity": "Hacktivity Cyber Aware",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "alsoInside": ["PERSONAL GROUP CHATS", "FREE APPS", "APPROVED ALTERNATIVES"],
  "layout": { "1:1": { "mark_y": 0.14 } },
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 2.8 }
}
```

Stage 1 (1.0 to 2.8 s) shows the spoken words as the `only` lines with the label and three chips; stage 2 (from 2.8 s) shows the big two-line tagline and the plate, just before "Learn on" is spoken (about 2.9 s). Cost: the chips are up for 1.8 s where the script planned 5.45 s, and in 16:9 the `only` lines are small. If the owner wants the chips held to the cut, the untested alternatives are two chips, or a one-line tagline; either needs its own 1:1 still before it is trusted. The script's "drop the logo in 9:16 first" is the wrong aspect: 9:16 is the one that fits.

## Major

**M1. The v44 caption is hidden behind the closing halves for about its first 0.7 s.** `CaClose` gives the two halves `zIndex` 1 and 2; `CaVo` has none, so the halves draw over the caption. Stills at close + 0.3 s: in 16:9 the caption is cut off by the red half and covered by the blue; in 9:16 and 1:1 it clears only once the shrink is nearly done (about 0.8 s). The script's caption runs 0.1 to 1.5 s, so it is fully readable for roughly 0.7 s, six words. M5 is not met for the start of the line, and the "4.3 words/s" lint warning understates it.
Fix: with the staged close in B1, start v44 at lead 0.5 (gate 6.95 - 0.5 - 0.3 = 6.15 s, slack 0.39 against the cached 5.76 s worst case), hide the cue (`onCard: "hide"` on both halves, per M13), and let the `only` lines carry the words from 1.0 s. No burned caption on the close at all. If the caption is kept instead, the integrator has to give `CaVo` a z-index above the halves, which is a renderer change.

**M2. The edit will not lint: v30's hidden cue still needs a broken caption.** Since 909ae1d6c the lint applies the 28-character limit to every narrator cue unless `caption` is `false`; `onCard: "hide"` does not exempt it. The probe with v30 as scripted gives `ERROR vo v30: caption line 1 "Shadow IT: the shortcuts staff take that IT doesn't know about." is 63 characters`. Section 3's sentence "The lint checks the 28 limit only on cast-line captions" is out of date.
Fix: give v30 `"caption": "Shadow IT:\nthe shortcuts staff take\nthat IT doesn't know about."` (10 / 24 / 27) alongside `onCard: "hide"`; it also makes the right .srt text. Tested: 0 errors. Delete the stale sentence, and note that every A/B cue's `text` must also be 28 or under per line or carry a `caption`.

**M3. M12: the two new kettle takes keep the speech bubble under a burned caption.** M12 (35586c322, after the script's rules snapshot) says retakes hide the speech bubble, and its check is "retake specs list the bubble hide". t19 asserts the bubble at alpha 1 and t11b requires the bubble whole in every crop, so both beats show Joanne's words twice. Only reused shipped takes get the "minor at most" allowance, and these are new.
Fix: hide the bubble layer in t19 and t11b and keep the take's timing marks from the line start. That also removes three risks the script carries: the untested `_chats` removal hook, the "bubble life 3.2 s or more" condition on 9b and variant B, and the bubble's share of the 508 px union box (the crop then only has to hold the people). If the orchestrating session wants the bubble kept as the cue for who is speaking, that needs a written exception to M12 in the script's ruled points; as it stands the take specs fail the rule's check.

## Minor

**m1. Cue times are on beat seconds, the timeline is on frames.** The close starts on frame 1989 (66.300 s), not 66.316. `v44a` ending at 67.816 is still active on frame 2034, the frame the tagline arrives: one frame of caption over the chips (visible in the 9:16 still). With `url` 1.5 that same frame shows the caption jumped above the plate. Fix for any cue tied to a card event: derive it from the frame-rounded shot start (here 66.400 to 67.800). Shot starts: 0, 114, 322, 531, 625, 777, 966, 1156, 1307, 1440, 1535, 1611, 1762, 1989, end 2198.

**m2. 9b sound-off load.** In 3.16 s a muted viewer gets a three-line caption, a five-word chip and the tab, with 0.33 s clear after the line. Variant B (0.95 s clear) should be taken whenever the spare beat is free. In the default, use the two-caption split the script already allows (switch in the 1.62 to 2.17 s silence) so only two lines are up at once.

**m3. Title card says the brand twice.** The plain `ca` card draws a `CYBER AWARE` tab by default and the script adds `tool` "Hacktivity Cyber Aware" as a kicker, at 16 px, unreadable in 9:16. Drop `tool`, or set `tab` to the full name and drop the kicker.

**m4. Rules reference is stale.** Update "as at 111bf338c" to fec80f7ec. M5 now states the `onCard: "hide"` allowance for narrator lines, so the first CA0 item in section 10 is closed and can be deleted.

**m5. Staged close shortens the chip row to 1.8 s** (B1). If that is too short, `split` 2.9 is the latest that keeps the plate up before "Learn" is spoken; measure the onset on the voiced v44 and set the split 0.1 s before it.

**m6. Nilesh A to B switch.** Measured silence is 2.12 to 2.58 s (script: 2.178 to 2.572). Either is fine; place the switch at 2.35 s into the clip.

**m7. v11 path.** If v11 is ever cut in as v44's stand-in, use `~/video-takes-local/ca15/vo/Sulafat_v2/trim/v11.mp3` (5.760 s). The ca16 file of the same name is a different line.

## The writer's three questions

**1. v30 and v43 with `onCard: "hide"`: does the card show the words for the whole line?** Yes, both.

- Title card: `CaCard` has no reveal; kicker, "Shadow IT" and both body lines are drawn from the shot's first frame. The seam into it lasts 7 frames and opens from the middle, so the text is already visible on frame 3 (0.1 s), when v30 starts (still at frame 325, 9:16). The seam out freezes the title card's last frame over the red card, so the words stay to the cut. Spoken and shown words are the same; only the colon and the capital T differ.
- Blue card: `CaChapter` draws the heading from frame 0 with no fade (only bullets fade, and there are none). "Now you defend" is whole for the 2.53 s.
- M5 allows it by name since fec80f7ec. The one thing to fix is M2 above: v30 still needs a `caption` string for the lint.

**2. The v44 caption hop: keep `url` 1.2, or `url` 1.5?** Neither as written; B1 and M1 replace the design. If the unstaged close were kept, the evidence favours `url` 1.5:

- With `url` 1.2, at close + 1.3 s the caption has jumped about 100 px up in 16:9 and sits directly on the plate in 9:16. In 1:1 without `mark_y` it lands on the episode name; with `mark_y` 0.14 it clears the name by a few pixels. The hop lasts 9 frames, inside a caption that is only readable for about 0.7 s (M1).
- With `url` 1.5 the caption stays put, and name, tagline, chips and plate arrive together at 1.5 s, still 1.4 s before "Learn" is spoken. It needs the frame fix in m1 (`v44a` end 67.800) or the caption jumps for one frame.

**3. Close stills at + 1.3 s and + 2 s per aspect.** Rendered (frames 2028 and 2049, plus 1998, 2010, 2022, 2034, 2035).

| Aspect | + 1.3 s (`url` 1.2) | + 2 s |
|---|---|---|
| 16:9 | logo, name, caption hopped above the plate; legible | fits at the 24 px chip size only; chip row touches the plate, borders clipped |
| 9:16 | caption sits on the plate's top edge; legible | fits cleanly, chips stacked and readable |
| 1:1 | caption over the name without `mark_y`; clear with 0.14 | fails: tagline over the plate, chips missing; with `mark_y` 0.14 chips are behind the plate |

The staged variant in B1 is clean at + 0.5, + 1.0, + 2.0 and + 3.0 s in all three aspects.

## Not checked

No take for r7 exists, so the kettle crops, the 9b bubble timing on t11b, Nilesh's portrait in the 540 px crop against the 27-character chip, and the 16:9 legibility of the cost pages remain forecasts. No narrator line is voiced, so every gate is a forecast; the order of voicing in section 11 is right.
