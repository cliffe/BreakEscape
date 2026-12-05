# ca01 trailer script r5: review R1, timing and rules

27 Nov 2026. Read against the first draft (rev R0, not committed). Gates were recomputed from the text: rate read = words x 0.57 s, stops read = words x 0.495 s + 0.3 s per internal stop, longer governs, 0.30 s clear before the next line or cut. Result: 0 Blocker, 1 Major, 2 Minor.

| Rule | Result | Evidence |
|---|---|---|
| M1 | pass | Every framing row uses 1, 2 or 3 and 0.5625 or 1.125; no push-in. The r2 edit list's 1.05, 1.25, 1.4, 1.6 and two push-ins are gone |
| M2 | pass | `lesson` chat at 1 / 1.125 / 1 |
| M3 | **fail in R0** | Finding 1. All other lines pass; fastest cached clip is v5 at 2.7 words a second |
| M4 | fail in R0 | Finding 2 |
| M5 | pass | Longest caption line 28 ("on a number you already hold"); longest chip 27; close-card lines 13 to 25 |
| M6, M7 | pass | Adaeze's shot has `caption_breaks`, no speaker; narrator captions carry `\n` |
| M8 | pass | Chapter cards are titles only |
| M9 | pass | No narrator over Adaeze or over `choice`; no dashes in VO |
| M10 | pass | 145 beats of 0.5 s, 72.50 s |
| M11 | pass | Subtitle bar masked on `lesson` |
| W1 to W7 | pass | UK spelling; no product name; CTA exact, last words of v31; v1 reused; fixed strings |

## Findings

1. **Major, M3.** v24 "This one is polite. It says no rush." is 8 words, not 7: 4.56 s from 43.70 ends at 48.26, 0.16 s after v25 starts. Shorten v24 to 6 words.
2. **Minor, M4.** v20 has 0.37 s before v21 and no reserve.
3. **Minor, M3/M4.** v30 has 0.43 s before v31. v30 is the fixed line and cannot be reworded, so the room has to come from v31's start: move it 0.1 s later.

Not checkable from the script: the frame checks named in Takes (result panel on `send`, the mail-list row with "Authorised exercise", background staff in `t05`).
