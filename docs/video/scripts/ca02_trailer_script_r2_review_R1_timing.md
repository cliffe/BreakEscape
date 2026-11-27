# ca02 trailer script r2: review R1, timing and rules

27 Nov 2026. Read against the first draft (rev R0, not committed). Gates recomputed as in the rules doc, M3. Result: 0 Blocker, 1 Major, 1 Minor.

| Rule | Result | Evidence |
|---|---|---|
| M1, M2 | pass | Scales 1, 2 and 0.5625, 1.125 only. The dropped drinks shot was the only 0.84375 |
| M3 | **fail in R0** | Finding 1 |
| M4 | pass after fix | v26 (0.39 s) has a reserve; see finding 2 |
| M5 | pass | Longest caption line 24; longest card line 25; chips at most 24. The 30 and 32 character cast captions of round 1 are gone with Fatima's line |
| M6, M7 | pass | Both Chidi shots: `caption_breaks`, no speaker |
| M8 | pass | Lesson card: title and one line; the line has 4.97 s on screen |
| M9 | pass | No narrator over Chidi or over `choice`; no dashes |
| M10 | pass | R0: 111 beats of 0.6592 s, 73.17 s |
| M11 | pass | Neither Chidi shot is a chat view; barks are bubbles, hidden or cropped as in r1 |
| W1 to W7 | pass | |

## Findings

1. **Major, M3.** The cached v4 "Apply for the job you found." is 6 words in 1.800 s, 3.3 words a second, over the 3.0 cap. It was voiced before the cap existed. Replace the line; the new one needs about 1.6 s more, so `build` must grow and the total must stay under 75 s.
2. **Minor, M3/M4.** v30 has 0.43 s before v31; move v31 0.1 s later. The reserve row for v24 repeats the line itself and v24 has 0.82 s; remove the row.
