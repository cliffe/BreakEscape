# ca00 trailer script r2, review R3 (delta: sell, truth, timing, coverage of R1/R2)

Reviewed: the revised `docs/video/scripts/ca00_trailer_script_r2.md` (71.06 s, commit 668dc587c), against `ca00_trailer_script_r2_review_R1.md` and `_R2.md` (B/M sections), the handover measurements and the owner rulings of 29 Nov. Only the changed parts. Scenario cites checked in `scenarios/ca00_first_play/scenario.json.erb` (cards 3, 4, 6, 7 text). Frames viewed this round: t03 and t03b at 30.3 s (card 4), ca12 t06r at 17.2 s and 19.5 s (call and door), ca12 t05 at 7.0 s (pretext). I opened no SecGen file and no exploit guide. No takes, renders or TTS.

## Verdict

The revision holds. Every B and M from R1 and R2 is covered (table below). The beat grid, the gates and the clearances re-compute. No B or M open. Four minors found and fixed in the same pass (m1 to m4), three notes.

## Coverage of every B and M

| Item | Covered by | Result |
|---|---|---|
| R1 M1, R2 M7 (stale door line) | call and door from t06r; Delphine "Go on then. Studio's through the side door on your left." (frame at 19.5 s shows that bar on one line and the toast) | covered |
| R1 M2, R2 B2 (n1 gate) | n1 = card 3's words, 8 words, rate read 4.56 s; 33.160 + 4.56 = 37.72, cut 38.893, tail 1.17; the contradictory note deleted | covered |
| R1 M3 (v6 "call") | v6 "Make your approach."; the pretext panel's button reads "Approach" | covered |
| R2 B1 (hooded avatar) | flip out 23.66, cut at 23.70; the handover's frame scan has no avatar before it | covered |
| R2 M1 (9:16 and 1:1 chat framing) | window x 360-1440 at 0.5625 / 1; bars end by x 1340 (frames: Delphine's bar ends 1150, the player's 1105; portrait 1130-1610) | covered |
| R2 M2 (flip card and tabs) | window y 200-740 at scale 2, in 19.705, out 23.66 | covered |
| R2 M3 (32 px text) | 16:9 scale 2 on research, pretext and flip; M15 insets on pretext and flip in 9:16 and 1:1; research an action shot (ruling) | covered; inset placement added (m3) |
| R2 M4 (call unreadable) | menu 1.33 s, click, then the player's own line in the game bar (the frame at 17.2 s shows it in the large bar text); row says "the second pick, option 4" | covered by the bar line; the 15 px menu is not itself legible and the script says so |
| R2 M5 (cards back to back) | room between record and habit; longest card run 12.5 s | covered (orchestrator choice, R1 m4's order) |
| R2 M6 (`only` ceiling) | `also` 6.15, `close` 3.60, split 6.15; `only` 4.752 against 4.85, `cta` 3.048 against 3.10 | covered |
| R2 M8 (beat table) | table from the music grid; cuts are whole beats from film 0, `music.start` 25.864 | covered; I re-computed all thirteen cut beats (6, 15, 24, 30, 34, 38, 44, 50, 59, 69, 75, 83, 93) |

## Sell

- Attack sold from 10.1 s (v2) and shown from 15.8 s; the seat swap lands at 29.0 s, the lesson at 49.4 s. The thread sentence holds.
- The hook stays Darren (ruling). It is in-world and on topic for an induction; no change.
- v6 "Make your approach." covers a visit, a call, a message, so the run "Research the company and its people. Write the cover story. Make your approach." is the true recipe for most episodes. Better than r1.
- The privacy section (n1, n2) is honest: n1 is a strict subset of card 3, n2 is D269 verbatim, nothing promised that D267 cut.
- Cards: `how` 5.9, `real` + `record` 12.5, `habit` 5.3 = 23.7 s of 71.06 (33%), unchanged from the draft share. The room shot and Anjali break the run. Accepted under the ruling; not re-opened.

## Truth

- v2, v3, v12 and the chip "Report when unsure" trace to the cited card lines (scn `:93`, `:109`, `:113`). Card text for 3, 4, 6, 7 re-read this round.
- Delphine's line is the current ink; no "buzz you through" or "stairs".
- In the t06r frames the speaker label on the player's line reads "playtest" (account name) and the Influence panel shows "-5" and "Last change: -10 for asking (buzz door)": both are masked in the script, in every aspect.
- Card 4 still-check (R1 m3): the privacy-notice sentence ends at y 621 of 1080. At 16:9 scale 2 (window y 270-810) it sits at 65% of the output frame. At 9:16 1.125 and 1:1 scale 2 it sits at 58% and 65%. The three-line n2 caption starts at 74%. Clear in all three aspects. Text at 16 px source reads at 32 px output.

## Timing

All gates re-computed from the script's own numbers, with tails: v1 0.62 (series opening line, fixed clip), v2 2.66, v4 1.21, v5 0.90, v6 0.73 on the rate read, n1 1.17, n2 1.26, v3 0.85, v10 1.07, v12 1.21, `only` 0.40, `cta` 0.35. Nothing under 0.3 s. Clearances: Darren 3.40 to v1 4.155; v6 24.32 to Delphine 25.356; Delphine 28.244 to v3 29.205; v12 53.504 to Anjali 54.974; Anjali 60.984 to `only` 62.306. The total adds up to 71.056 s from the component lengths.

## Minors (found, fixed in the next commit)

**m1. The `pretext` 16:9 window (y 30-570) cut the Approach button in half, and the truth check leaned on it.** In the t05 frame at 7.0 s the button spans y 541-597. Fix: window y 45-585 (the aim's first line starts at 47, still whole; the button text at y 562-577 is in). The truth-check wording now says the button reads "Approach" and sits under the caption in 16:9, not that it is a visible echo.

**m2. The door shot's out (21.892) is 0.075 s (two frames) before menu 3 starts fading in (21.967).** Not a gate failure, but it has no spare frame. Fix: the script now says that if the render shows the fade, both in-points move 0.03 s earlier.

**m3. M15 inset placement was unspecified.** Fix: insets sit in the top band (upper letterbox in 9:16, top 20% of 1:1), clear of the bottom caption and of the Influence mask.

**m4. A dim HUD strip runs along the top of every chat take (x 0-1200, y 0-20).** Not in the mask list. Fix: added as a black mask, all aspects.

Also tidied: the script's rule paragraph and the truth-check search line listed the banned phrases verbatim; they now point to the rules file instead.

## Notes (no change)

- The pretext panel's header reads "Calling: Delphine Arvanitis" (engine label) just before v6 "Make your approach." The two do not contradict each other.
- In 9:16 and 1:1 the window x 360-1440 clips about 20 px of Delphine's hair at the right edge; the face is inside.
- v1's 0.62 s tail is under M17's 0.8 s; it is the series opening line and a fixed clip, and it is better than the 0.39 s of the draft.

## Counts

B 0, M 0, m 4 (all fixed), n 3. No R4 needed: no B or M remain.

New TTS lines: 3 (v6, n1, n2). New takes: 0. Length 71.06 s.
