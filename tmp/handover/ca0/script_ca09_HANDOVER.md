# Handover: ca09 trailer script r2 (29 Nov)

State: `docs/video/scripts/ca09_trailer_script_r2.md` written as a full draft (shot list with in/out points, beats, VO gates, reserves, captions, layout C close, scales, takes, truth check). **No review rounds run yet.** Stopped at the context guard.

Next agent: run R1 (sell and truth) and R2 (silent viewing and timing) against `docs/video/recipes/ca-trailer-rules.md`, write `docs/video/scripts/ca09_trailer_script_r2_review_R<n>.md`, revise r2 in place, up to 5 rounds until no B/M. Commit explicit paths only. Do not re-read the large ca20 r8 or ca13 r8 scripts; the close spec is already copied into r2.

## Facts found by frame check (by eye, 29 Nov)

- **t04 card is the wrong item.** t04 and t04b click row 1 and open `e9_push_own` (08:12, Leeds, "your own phone", the genuine prompt). T4 needs `e9_push_unstarted` (02:40, Unknown location outside the UK, Windows PC). New takes **t06_push_unstarted** and **t06b_push_unstarted_narrow** flagged in r2 (entry state copied from `tools/video/takes/ca09/t04_defend_list.mjs` line 3; click row 2; hold 7.5 s; cursor off the verdict buttons; BE_SPRITE=female_office_worker_v2).
- t04 verdict buttons: 16:9 y 368–495 (card y 145–345, x 838–1226); t04b narrow buttons from y 446. "0 of 8 sorted" at y 105–122 (t04) and y 127–143 (t04b): a tally, crop it (S7). Before a click, the reader says "Select a message to read it."; hovering rows shows nothing else.
- The push-card frame `scratchpad/ca09_t04_19.png` is the same 08:12 card.
- t01 hook bar prints "Welcome to the Tarrowby exercise. Most passwords aren't cracked. / They're guessed, reused or handed over." with a Skip button; bar band y about 892–1062. silencedetect (-30 dB): sentence 1 take 9.94–11.75, sentence 2 12.29–14.34, sentence 3 14.58–17.25. r1's out point 17.10 clips "over." unless the 0.3 s L-cut carries it.
- t02 30.2–36.4: the guess list, all "waiting", with "The same password somewhere else / The password from RiverReach Angling, tried on the work account: waiting". Used as the T1 topic shot (set-up for `lands`). Guesses shown are Pennington1994, Bramble!, Tarrowby1994 (made up by the game; all "did not work").
- t02 50.8 flip panel: "Now it's your phone." with the 02:40 push card and the "Tarrowby IT" text; r1's flat mask is retired in r2 (no masks in CA; the panel is the T4 bridge).
- t05 Chidi bubble pages: page 1 "Right, sorted. New one's on a / sticky note on my" until about take 16, page 2 "screen so I don't forget it. / Owt I should flag?" after; out point 17.15 keeps both.

## Things for the reviewers to look at hardest

- v1 cue at 5.20 against the hook's L-cut tail (speech ends 5.15 + 0.3 post): may need 5.45.
- Total 74.86 s with 0.14 s in hand at the gates.
- Guess-list row text about 28 px at 16:9 scale 2 (M18 wants about 32).
- n5 as a second lesson (T2)? Written as the consequence that sets up the lesson v10; reviewers should judge.
- Hook tail and whether "or handed over" is a fair T6 hook (it is the topic).

## Counts

New TTS: t1, t2, n5 (3). Reserves: t1r, t2r, n5r (3, voice only if needed). New takes: t06, t06b. Owner questions: none.

## Files

- `docs/video/scripts/ca09_trailer_script_r2.md` (new)
- this note
- scratch frames: `/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/ca09r2/` (t04_19.0.png, t04b_18.5.png, t01_14.5.png, t02_grid.png, h_grid.png, k_grid.png, flip_50.8.png, l_grid.png)
