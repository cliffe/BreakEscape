# Handover: ca18 trailer script r2 (29 Nov, after R3)

**R3 done (B0 M1 m4 n3, all applied; no R4 needed).** `docs/video/scripts/ca18_trailer_script_r2_review_R3.md`; script has a "Changes since R3" table. v12 is now "Attackers try one password firm-wide. Weak ones open." Remaining work: owner sign-off on lines and voice via AC0, then TTS, takes t02c and t05r/t05rb, render. The text below is from the R1/R2 stop.

Stopped at the context guard after the R1/R2 revision. **R3 not run.**

## Done
- Reviews R1 (B0 M5 m4 n4) and R2 (B0 M3 m5 n3) committed earlier (5374cf59a, b1d93c02d).
- `docs/video/scripts/ca18_trailer_script_r2.md` revised and committed (d9f6fc671): 73.43 s, "Changes since R1/R2" table at the top. Every B/M applied; minors m1, m2 (R1), m1, m3, m5 (R2) applied; R2 m2 deferred to M17; R2 m4 dropped (no longer fits); R1 m4 (counter button at 9:16/1:1) kept, reason in Takes row: R3 should rule on it.
- Owner rulings applied: t05r approved and used (Lorna scn `:1065` question has cached audio, `tts_cache/ca18_credential_attacks_at_scale/aaf6c65389babd101785c5e3ff31574b.mp3`, 5.448 s, Erinome); t02c approved and used (frames show no clean staff-roster window in t02b); spray kept whole with the 0.38 s tidy (44.27–52.05).

## Key finding (tell every later agent)
The trimmed marks in t02b/t04/t04b lag the picture by up to 1.0 s (pass-1 mark 44.419, picture 43.400; t04 card-open mark 10.902, picture 10.167). Also `ffmpeg -ss T -i take` (input seek) lands ~1 s late on these mkv files (sparse keyframes). Pin frames with a full decode: `ffmpeg -i take -vf "select='eq(n\,N)'"` with N = round(t*30). The script's "Marks and picture" table lists the measured times.

## Open (next agent)
1. Run R3: delta review of changed lines and shots only (sell, truth, timing) in `docs/video/scripts/ca18_trailer_script_r2_review_R3.md`; fix; R4/R5 only while B/M remain (Sonnet from R4); after R5 only minors.
2. Points to check in R3: v17 cue crossing the lorna/lesson cut (starts 0.6 s before the cut); lesson voPos top and window y 500–860 at 16:9 (scroll at shot 4.20 is in-shot game motion); v16 "IT spots it." truth (scn `:224`); v12 "everywhere" wording; t02c and t05r take specs (entry states, scroll pinning, bubble checks); R1's "No." dropped from v17 for the M3 gate.
3. New TTS lines (4): v12 "Attackers try one password everywhere. Weak ones open."; v15 "Now defend the firm."; v16 "IT spots it. Then come the lockout alerts."; v17 "A different password for every account. None off the website."
4. New takes: t02c_roster_narrow (fresh game, BE_SPRITE=female_office_worker_v2, narrow 560 px); t05r_lorna_question + t05rb narrow (step-away seed, BE_SPRITE=female_office_worker_v2, bubbles on). Full specs in the script's Takes table.
5. Never open SecGen XML or exploit guides. No real cases. Banned phrases per brief.

## Commit rules
`git add -- <paths>`, `git diff --cached --stat`, `git commit -m ... -- <paths>`; no -A, globs, amend, stash, reset, checkout; no attribution lines. This file needs `git add -f`.
