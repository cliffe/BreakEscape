# ca13 trailer script r6: R5 combined delta check

Reviewed: `docs/video/scripts/ca13_trailer_script_r6.md` (039a45ceb) as a delta on r5 (c83f16aad, `git diff` of the two files), against `ca13_trailer_script_r5_review_R4_sell.md`, `ca13_trailer_script_r5_review_R4_timing.md` and `docs/video/recipes/ca-trailer-rules.md` (M1 to M18), 27 Nov 2026. The script was not edited. Nothing was captured, rendered or run in a game. CA0's rulings (v27 wording, split at 6.316 s, pointer 1.6 s still then 0.7 s on reply 2 at x 1250, throw limit 400 px, cue 1 ending at 2.50 s, the v1/v2 M17 decision after voicing) were taken as given. Arithmetic re-run by script (beat grid, all twelve VO gates and reserves, every caption, chip and card line, the pointer timeline).

**Counts: 0 Blocker, 0 Major, 2 minor.**

## Verdict

All 8 R4 findings that CA0 took (3 sell, 5 timing) are closed in r6, and the arithmetic recomputes to the millisecond. The two minors are in new text: an M17 note that promises a beat from a shot that cannot give two, and a hover rule the pointer's own start position breaks. Neither stops recording. r6 can be marked FINAL after the two one-line fixes below, and the take-spec fix is optional if CA0 prefers to settle it at the dry run.

## R4 findings: closed or not

| R4 finding | Closed? | Where in r6, and how well |
|---|---|---|
| Sell minor 1, the pointer lingers on the wrong answer | Yes | Beat table row 11, S6, sync paragraph, take 3 action, window, marks, never-list and accept-when all use 1.6 / 0.4 / 0.7 / 0.3 / 2.32 s. "Who's asking" is 58.23 to 59.09 s typical and 58.65 to 59.79 s governing, against a hover from 58.84 s; "Ring the number on file" starts 59.39 s typical (stop included) and 59.79 s governing, against the glide that ends at 59.84 s. Click still 62.16 s. See minor 2 for one hover detail |
| Sell minor 2, owner question 1 holds two choices | Yes | Split into 1a and 1b; six questions (1a, 1b, 2, 3, 4, 5), each with a default; the straight-pick numbers in 1b are unchanged and still add up (2.92 + 0.8 + 1.6 = 5.32) |
| Sell minor 3, pointer rest not fixed | Yes | Rest at x 1250, y at the centre of reply 2; glide horizontal; `pointer-rest-xy` mark; accept-when says the path crosses no other reply; 540 px windows end at x 1230 so the pointer enters from the right edge (true: 16:9 window x 480 to 1440 still holds it) |
| Timing minor 1, 500 px throw limit | Yes | Limit 400 px with the reason: caption reaches 135 px into the 540 px window (output y 270 / 2), 540 - 400 = 140 px, so the stack clears it by 5 px. The stack's own padding below the last reply is not counted in the 400, which check 7 on the first render covers |
| Timing minor 2, stale close probe paragraph | Yes | Re-run at split 6.316 s, 0 errors and 3 "not voiced yet" warnings, frames 201, 261, 441 and 366 named (30 fps: +1.0, +3.0, +9.0 and +6.5 s into the close; `cta` starts +6.516 s), 1:1 clearance 52 px, plate 37 px. Matches the R4 timing review's own figures |
| Timing minor 3, M17 for v1, v2 and the estimated lines | Partly | A voicing note is added as CA0 ruled. The tails and leads quoted are right (v1 0.523 s tail and 0.05 s lead; v2 0.558 s and 0.2 s; leads of 0.1 s on v20, v21, v23, v26, v27; v27 tail 0.516 s). The "which has 1.27 s of slack" donor claim is wrong for two beats: minor 1 |
| Timing minor 4, office cue boundary | Yes | `silencedetect` or waveform on `t06`, cue 1 ends at 2.50 s, no blank between cues 1 and 2 (2.50 to 2.50); cue list unchanged otherwise (0.45 to 2.50, 2.50 to 5.50, 5.84 to 7.20, 7.27 to 8.70) |
| Timing minor 5, small items | Yes | (a) `t08b` at 1:1 states x 690 to 1230, y 90 to 630 (cy 360 at zoom 2 gives y 90 to 630); (b) the take log lists the `t08` card text size, and the M18 text paragraph and check 6 both say so; (c) the 10 px sliver of Graham's face at the 9:16 right edge is stated and accepted |

## Arithmetic, re-run

| Check | Result |
|---|---|
| Beat grid | 117 beats x 0.631579 = 73.895 s. Row boundaries 0, 2.526, 8.211, 16.421, 19.579, 28.421, 34.105, 37.895, 42.947, 48.000, 56.842, 63.158, 69.474, 73.895; every one matches the table |
| Cards | open 9 + red 5 + blue 6 + close 17 = 37 beats = 23.368 s, 31.6% (script says 23.4 s and 32%) |
| VO gates, v20 to v27 | Governing reads 6.84, 3.99, 3.99, 5.13, 2.85, 3.99, 4.56, 5.70 s; slacks 1.270, 0.431, 0.331, 0.454, 0.740, 0.862, 0.393, 0.516 s; max clips 7.81, 4.12, 4.02, 5.28, 3.29, 4.55, 4.65, 5.92 s; minimum clips at 3.0 words a second 4.00, 2.33, 2.33, 3.00, 1.67, 2.33, 2.67, 3.33 s. All match the VO table. v21's stops read is 3.765 s (table 3.77) and does not govern |
| Reserves | v21 3.42 s (slack 1.00), v22 1.71 (2.61), v23 3.99 (1.59), v26 3.42 (1.53), v27 4.56 (1.66). Match |
| Voiced clips | v1 tail 0.523 s, v2 0.558 s, `only` ends 68.910 s and `cta` starts 69.674 s (gap 0.764 s), `cta` tail 1.173 s. Match |
| Pointer to the click | 56.842 + 1.6 = 58.442, + 0.4 = 58.842, + 0.7 = 59.542, + 0.3 = 59.842, + 2.32 = 62.162 s. Sum 5.32 s, click at 62.162 s, shot end 63.162 s against the beat 63.158 (4 ms, rounding). Take hold 2.18 - 0.58 = 1.6 s; ready-to-click 5.90 s against 5.316 + 0.58 = 5.896 s (4 ms) |
| Captions, chips, card lines | All at most 28. Longest 27: "Security awareness training", "to send you their contacts.", "It can't tell who's asking.", "The only security awareness". The one-line form of v26's reserve is 29 but is printed as two lines of 14 |
| Close probe stills | Frames 201, 261, 441, 366 land at +1.0, +3.0, +9.0 and +6.5 s on a 30 fps probe; `cta` starts +6.516 s, so frame 366 is half a frame early, which is what the paragraph means by "where `cta` starts" |

## Minor

1. **The M17 note takes two beats from a shot that has room for one.** The note says the fix for v1 (one beat in `open`) and for v2 (one beat in `red_card`) "comes out of the reading time of `topic`, which has 1.27 s of slack". Two beats are 1.263 s. If both are taken, `topic` is 11 beats (6.947 s), starts 8.842 s, v20 starts 8.942 s and ends 15.782 s (6.84 s governing), against a cut at 15.789 s: slack 0.007 s, under M3's 0.3 s. One beat from `topic` leaves 0.64 s, which is fine. Fix: in the M17 note, say "one beat from `topic` (slack 0.64 s afterwards); if both v1 and v2 need a beat, the second is added (118 beats, 74.526 s, inside M10), not taken from `topic`". Three beats added would be 119 beats and 75.158 s, over M10, so say that only one addition fits. The note also lists only v27's forecast tail (0.516 s); the forecast tails of v22 (0.33), v23 (0.45), v26 (0.39) and v24 (0.74) are also under 0.8 s. Add them in the same sentence so the voicing check list is whole.
2. **The hover rule contradicts the pointer's start position.** The pointer rests at x 1250 and glides horizontally to the middle of reply 2. The replies are held to the 520 px column (x 700 to 1220), so the pointer reaches reply 2's box after 30 of the 290 px of the glide, about 0.04 s in (58.48 s), not when the glide ends at 58.84 s. Reply 2's hover therefore starts at about 58.48 s and lasts until the pointer leaves it on the way up to reply 1 (about 59.7 s), roughly 1.2 s, not 0.7 s. The never-list ("a hovered or focused reply before the glide to reply 2 ends", "reply 2 highlighted outside its 0.7 s rest") would fail the take as designed. The picture is better than the script says (the hover starts earlier, over "who's asking" on a typical read), so the fix is to the words. Fix: never-list "reply 2 hovered before the pointer crosses x 1220, or after it leaves reply 2 for reply 1; reply 3 hovered at any time"; accept-when "reply 2's hover runs from `hover2-start` to `hover2-end`, both read from the computed style, and that span falls inside 58.4 to 59.8 s"; the sync paragraph says "from about 58.5 s" for the start of the hover. The rest of 0.7 s stays as the time the pointer sits on it.

## Truth and rules, changed lines only

| Item | Result |
|---|---|
| Hover colour `#4a9eff`, `person-chat-minigame.css:257`-`:261` | Unchanged since R4, which checked it |
| "Who's asking" over the hover (S6, sync paragraph) | True on both reads, as above |
| New claim "the click is on the last word on the governing read, about 0.6 s after on a typical read" | True (governing "file" runs 62.07 to 62.64 s; typical read ends 61.24 s + 0.3 s stop = about 61.5 s, so about 0.65 s) |
| S1, S6, T1 to T3, T11 | Pass; the lesson is still said once, in v27 |
| M3, M4, M5 | Pass, see arithmetic |
| M9 | Pass on the script's reading (question 1a) |
| M13, M16, M17 (close) | Pass; the close tail is 1.173 s |
| M14 | Pass; `t08b` 1:1 window and the `reply` windows recomputed |
| M18 | Pass; `t09` 16 px type prints at 32 px; the `t08` card size is logged at the take |
| W2 to W7 | No change in the delta |

## Rubric (trailer-observable)

Not rescored: no change in the delta moves an item. F2 and O3 stay at the R4 scores (3 and 3); the total stays 32 of 39. The hover change gives F2 a better placed doubt, but nothing is on screen to confirm it.

## Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F2 challenge | partly | Checking where the pointer meets reply 2's box found minor 2: the doubt starts earlier than the script says |
| O3 transfer | no | v27 and its caption unchanged since R4 |
| P1 practice or outcome | no | The cut still ends 1.0 s after the click; nothing new |
| others | no | Not touched by the delta |

## Not checked

- No take, frame or crop exists for `t02c`/`t02d`, `t08`/`t08b` or `t09`/`t09b`. The 520 px column, the reply stack height, where the pointer is drawn and the hover edge are from the script and the CSS.
- Read speeds for v20 to v27 are the script's two rules, not voiced clips.
- Whether the take's pointer is visible in the recording at x 1250.
- Edit lists, lint and renders; the `_defend` twin; SecGen files.
