# ca07 trailer r10: delta review R3

Diff: `git show 020067cd1` (script `docs/video/scripts/ca07_trailer_script_r10.md`, takes `docs/video/takes_ca07.md`). Against `ca07_trailer_r10_review_R2.md` (1 M, 5 m).

Totals: 0 B, 0 M, 2 m.

## Assumptions

Assumption: the CA0 ruling (0.864 < L <= 1.064 s accepted, retake above) is settled; I check it is applied, not whether it is right.
Assumption: the take's timeline is fixed (idle hold, 0.4 s move, 0.3 s rest, click) and only the window in-point moves with V, so the cursor-arrival time is press minus 0.3 s.

## R2 findings

- M1 (ruling missing): resolved. Script `:149` carries the ruling in the wording the review gave, takes `:105` likewise, and the beat row (`:59`) now says "reaches (or already rests on)".
- m1 (6.020 vs 6.019): resolved (`:122`).
- m2 (option B leftovers in takes): resolved. Only `9f65ffb2...` is required, step (3) is now (2). Grep finds no `b4b3574d`.
- m3 (`vm-block` union, delayed /tts): resolved (script `:250`, takes `:105`).
- m4 (wrapped status): resolved, same wording in both.
- m5 (`"dialogue": true`, voicemail in the cast bullet): resolved (`:336`).

## Band arithmetic

Press at 1.264 - L in the shot. L = 0.864 gives 0.400 s, L = 1.064 gives 0.200 s: matches "press at 0.2 to 0.4 s". The idle label shows 1.264 - L s: 0.200 s (6 frames at 30 fps) at the top of the band, as stated. The cursor reaches the control at press minus the 0.3 s rest, 0.964 - L s, so it is on the control from frame 1 for L >= 0.964 s; "may already rest on the control" is true, and for L in 0.864 to 0.964 s it is still arriving in the first 0.1 s. Window in-point, 18 beats, cut at clip 6.320 s and the .srt times are all relative to V and do not depend on L. Correct.

Consistency: the band appears in the script window text (`:149`), the takes post-recording rule (`:105`) and the beat row (cursor wording; the beat row carries no numbers, which is fine). One stale statement remains (m1 below).

## /tts routing

Script `:250` and takes `:105` both say: delay by about 0.5 s, dry run only, match pathname `/tts` and method POST, never a `**/tts**` glob (it also blocks `tts-manager.js`). Consistent. The delay is dry-run only, so the real takes are not slowed.

## Findings

**m1. Script `:6` (changes list) still says "A load time L over 0.864 s means retake".** It contradicts the new band (retake above 1.064 s). Fix: "A load time L over 1.064 s means retake (0.864 to 1.064 s accepted by CA0 ruling; see Cast lines)."

**m2. Script `:14` is an empty bullet: "- R2 fixes (28 Nov)".** It lists nothing. Fix: replace with "- R2 fixes (28 Nov): CA0 ruling accepts L up to 1.064 s (press at 0.2 s or later); takes entry state drops the genuine clip as required; `vm-block` is the union of three marks, with a dry-run-only delayed POST /tts; wrap handling; voicemail added to the `"dialogue": true` cast bullet; 6.019 s figure."

Not worth a finding: the takes row `:105` has two adjacent parentheticals ("(the genuine clip may stay; it is not played) (the keyless server plays cached lines)"), and the dry-run width measurement is not said to be carried into the real take's `vm-block` if the loading state is not caught there. The capture agent can read both correctly.

## Diff check

No other error or contradiction in the diff. No live mention of option B, a 19-beat branch, `b4b3574d`, 0.280 or 1.284.
