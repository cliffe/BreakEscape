# ca06 trailer script r2: review R1, timing and rules

27 Nov 2026. Read against the first draft (rev R0, not committed). Gates recomputed as in the rules doc, M3. Result: 0 Blocker, 1 Major, 1 Minor.

| Rule | Result | Evidence |
|---|---|---|
| M1, M2 | pass | Scales 1, 2, 3 and 0.5625, 1.125, 1.6875 |
| M3 | **fail in R0** | Finding 1 |
| M4 | pass | v20 (0.40 s to v21) has a reserve |
| M5 | pass | Longest caption line 25; chips at most 27. Round 1's 30-character caption is gone |
| M6, M7 | pass | Both Zainab shots: `caption_breaks`, no speaker |
| M9 | pass | No narrator over Zainab or over `choice`; no dashes |
| M10 | pass | 105 beats of 0.6815 s, 71.56 s |
| M11 | pass | No chat view in the cut |
| W1 to W7 | pass | |

## Findings

1. **Major, M3.** The cached v5 "Send it to Kaylee." is 4 words in 1.320 s, 3.03 words a second, over the 3.0 cap. Replace it with a line that reads slower, and give the new line a reserve: `lands` is 3.41 s.
2. **Minor, M3.** v30 has 0.43 s before v31; move v31 0.1 s later.

Window checks by arithmetic: hook out 10.554 is before the second bubble at 10.99; `sticker` out 5.60 is 0.03 s before the first bubble mark, so the script's fallback (end at 5.50, hold 0.10 s) is likely to be needed; `zainab_end` out 16.04 is 0.11 s before the take's end.
