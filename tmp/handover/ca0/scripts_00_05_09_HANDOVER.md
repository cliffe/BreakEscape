# Handover: ca00, ca05, ca09 trailer scripts r2 (29 Nov)

State: reading done, shot plans drafted (below), **no script or review file written yet**. Stopped at the context guard. Next agent: write `docs/video/scripts/<ep>_trailer_script_r2.md` for each episode from the plans below, then run R1 (sell and truth) and R2 (silent viewing and timing) into `<ep>_trailer_script_r2_review_R<n>.md`, revising r2 in place, up to 5 rounds until no B/M. Commit with explicit paths only.

## Sources already digested (read these instead of the raw files)

Scratchpad digests (may be wiped on reboot; regenerate from the files they cite if missing):
`/tmp/claude-1000/-home-cliffe-Files-Projects-Code-BreakEscape-BreakEscape/ad8eaaeb-1d0e-460b-9802-75c392a3c39c/scratchpad/digest_ca00.md`, `digest_ca05.md`, `digest_ca09.md`. Check frames there: `ca00_card4.png`, `ca05_v3_9_6.png` (the address picked in the v3 builder take, NOT yet viewed), `ca05_t05_14_5.png` (the opened defend page, NOT yet viewed: check which page row 1 is and where the verdict buttons sit), `ca09_t04_19.png` (the opened push card, NOT yet viewed: which item, where the verbs sit).

Model layout: `docs/video/scripts/ca08_trailer_script_r6.md` (FINAL) and its first round `ca08_trailer_script_r2.md`; review format `tmp/handover/ca0/ca08_trailer_r2_review_sell.md`. Checklist `docs/video/recipes/ca-trailer-rules.md`.

## Facts found

- **ca00 privacy card**: current card 4 text is in this branch (69d078d21, 21 Nov, via T306 78a709c85). The t03 / t03b takes (23 Nov) show it word for word (frame-checked at 30.3 s). So no card re-take is needed for card 4; the UNSHIPPED_AUDIT worry does not hold. Other six cards not frame-checked (they changed 22 Nov in 534b0e7ff and 29c6301b7, before the 23 Nov takes, so probably current; check card 3 and card 6 frames).
- **ca00 r1 v11** "It records your choices and timings, never anything you type." is now stronger than card 4 ("The record holds no free text"; organiser sees name, email, progress and results). Replace it (T11). **r1 v13** "A quick report is never blamed." is the T11 absolute; card 7 says "thanked, not blamed" and "Reporting when you are unsure is never wrong".
- **ca05**: t03_page_builder_v3 (29 Nov, new padlock/logo CSS) marks: builder-open 2.083, svc 5.955, address-chosen 8.159, padlock-chosen 10.772, hold-end 13.771. No narrow take after the CSS change: **new take t03b_page_builder_narrow_v3** needed (same script `tools/video/takes/ca05/t03_page_builder.mjs`, narrow CSS, BE_SPRITE=female_office_worker_v2). D279 did not change the tells beat (it voiced the twin Darren lines).
- **ca09**: Sulafat_v2 clips measured: v1 5.112, v1b 4.680, v1c 2.064, v2 2.400, v3 2.712, v4 4.848, v5 1.992, v6 2.376, v8 7.152, v9 1.560, v10 3.576, v11 4.968.
- **Music**: ca00 r1 and ca09 r1 both use Quietly Cinematic but with different grids (ca00 bpm 120, ca09 91.02). Take the grid from `tools/video/edits/music/quietly_cinematic_75.json` before tabling beats.
- ca00 borrows ca12 takes by symlink (t04_osint_note, t05_pretext_card, t06_the_call, t07_flip, t11_defend_queue). The ca12 r10 script no longer lists them (it uses t11r etc.); check the avatar in t07 and t11 frames and that ca12 game text in them is still current.
- Batch clips: `only` 4.752 s, `cta` 3.048 s (`~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`). Close as ca08 r6: 9.65 s, only cue +1.0, split 6.05, cta +6.25.
- Crop risks: ca05 and ca09 brief text and ca05's seeded "Red team lead" email say "authorised exercise" / "red team"; Nilesh's ca09 welcome opens "Welcome to the Tarrowby exercise" (hook must start after it, bar masked, sentences 2 to 3 burned, as the ca08 hook exception).

## Draft plans (gates: rate = words x 0.57, stops = words x 0.495 + 0.3 per stop; cue +0.2; tail >= 0.3, 0.8 after voicing)

### ca00 "How it works" (Quayholt Insurance), 74.13 s. No attacker seat in the episode: the montage is a later episode (ca12), labelled, and VO says "most episodes" (true per card 2).
Thread: before episode one, the welcome shows how every episode runs (attack first, then defend) and what you can rely on.
Lesson (T2): v12 "One habit: check it yourself, by a route you trust." (card 6).
| shot | source | len | VO / cast |
|---|---|---|---|
| hook | ca00 t02_darren_hello 2.75 to 6.88 (bar shows full line) | 4.13 | Darren "Welcome aboard. Good to have you on the floor with us." |
| open | ca-open "How it works" / Quayholt Insurance | 6.40 | v1 (cached) |
| how | t03 card 2, 10.44 to 18.44 | 8.00 | v2 "Most episodes start with you playing the attacker." 3.072, v3 "Then you take the other seat and defend." 2.904 (cached) |
| m_research | ca12 t04 4.9 to 8.5, tab ATTACKER, chip "LATER EPISODE: TAILGATING" | 3.6 | v4 "Research the company and its people." 2.544 |
| m_pretext | ca12 t05 5.3 to 7.9 | 2.6 | v5 "Write the cover story." 1.536 |
| m_call | ca12 t06 12.2 to 14.2 | 2.0 | v6 "Make the call." 0.864 |
| m_door | ca12 t06 14.85 to 19.55 (whole line, bar matches) | 4.7 | Delphine "Go on then, I'll buzz you through. Studio's up the stairs on your left." |
| m_flip | ca12 t07 21.9 to 23.9, flip join, tab DEFENDER | 2.0 | v7 "Swap seats." 0.984 |
| m_sort | ca12 t11 5.1 to 8.1, list column only, no verdict buttons (M9) | 3.0 | v8 "Then run the front desk." 1.944 |
| room | t01 0.5 to 4.2 | 3.7 | v10 "Every episode is set in a working office." 2.688 |
| real | t03 card 3 (19.49 to 26.77), inset on the sentence | 5.8 | **n1 NEW** "It never asks for your real password or bank details." (9 w, 5.13) |
| record | t03 card 4 (26.97 to 33.47), inset | 6.5 | **n2 NEW** "It records your choices, and your organiser sees your results." (10 w, 5.70; owner question: privacy wording, D267/D269 were owner calls) |
| habit | t03 card 6 (36.4 to 41.4) | 5.0 | v12 (cached 3.864), the lesson |
| anjali_end | t05 3.45 to 10.50 (confirm onset by silencedetect) | 7.05 | Anjali "That's you set. Start your first episode whenever you're ready, and report anything that doesn't sit right." |
| close | chips "Why anyone targets you" (card 5, :104), "Report, and no blame" (card 7, :112) | 9.65 | only, cta |
Dropped from r1: v1b, v9, v11, v13, v14, the report-card shot (Anjali's line and the chip carry it). Card text 16 source px: scale 1 plus a scale-2 inset of the spoken sentence (r1's 1.5 is not allowed). 9:16: t03b at 0.5625 plus inset (panel 560 wide > 540).

### ca05 "Fake sign-in pages" (Quayholt Insurance), 70.37 s.
Thread: you build a copy of Quayholt's sign-in page on a look-alike address and send it to Hana; then pages like it land on you, and only the address bar tells them apart. T4: attack address vs defend row "Your session has expired" on quayholt-sso.example (confirm the v3 take picked quayholt-sso; if not, re-take with that pick).
Lesson: **n3 NEW** "Before you type a password, read the address bar." (9 w, 5.13; mondayCard :412, Niamh ink).
| shot | source | len | VO / cast |
|---|---|---|---|
| hook | t07 5.43 to 10.10, bubble | 4.67 | Darren "Voicemail's come through by email. Signing in to hear it." |
| open | ca-open | 6.40 | v1 |
| topic | t03_page_builder_v3 1.95 to 7.05 | 5.10 | **t1 NEW** "A copied sign-in page hands over your password." (8 w, 4.56) |
| red_card | "You build the fake page" | 3.90 | v2 (cached 2.400) |
| research | t02 14.2 to 17.8 (check no "authorised" text) | 3.60 | v3 "The company's own news gives you a reason." 2.544 |
| build | t03 v3 7.05 to 13.75 (address at shot 1.11, padlock 3.72) | 6.70 | v4b "Choose the address it would live at." 1.968; **n2 NEW** "Add a padlock." cue 3.5 |
| lands | t02 45.9 to 51.5 (Hana's reply "Thanks, I'll sign in through that link.") | 5.60 | v5 "Email the link to Hana." 2.016; **n1 NEW** "Her password is yours." (4 w, 2.28) |
| flip | t02 57.65 to 59.65 "Now it lands on you" | 2.00 | none |
| niamh | t04 9.2 to 16.75 (person-chat bar 24 px: band + burned cues as ca08 exception 6) | 7.55 | Niamh "Your email with the link has gone to Hana. Now take the other seat and check the pages that land behind links like yours." |
| blue_card | "You check the pages" | 2.60 | none |
| list | t05 default 6.75 to 12.35 | 5.60 | v8a "Five pages, each behind a link." 2.760, v8b "Every one has a padlock." 1.728 |
| card | t05 default 11.05 to 18.05, address-bar inset, verdict row out or patched | 7.00 | n3 (lesson) |
| close | chips "Unasked sign-in prompts" (:421, :1312), "Hover before you click" (:886) | 9.65 | only, cta |
Dropped: v1b, v1c ("This episode:"), v4, v10, v10b ("Then a colleague asks."), v11, Darren bark 2 (phone prompt: second attack, T3 says chips). Narrow: t03b v3 new take; t05b for card.

### ca09 "Passwords" (Tarrowby Logistics), 72.85 s.
Thread: Colin's own posts and one password reused from a breached forum open his work account; on your side, a sign-in you didn't start is someone using a password of yours. T4: reuse opens Colin's account / push prompt at 02:40 (confirm t04 opened e9_push_unstarted).
Lesson: v10 "One password per account, kept in a manager." (cached 3.576), answering Chidi's sticky-note question (T7).
| shot | source | len | VO / cast |
|---|---|---|---|
| hook | t01 12.1 to 17.1, bar masked, sentences 2 to 3 burned | 5.0 | Nilesh "Most passwords aren't cracked. They're guessed, reused or handed over." |
| open | ca-open "Passwords" / Tarrowby Logistics (stripe #3b5b8c, r1 had #6b4c9a) | 6.40 | v1 |
| topic | t02 9.0 to 15.7 (Colin's profile) | 6.70 | **t1 NEW** "A password reused somewhere else is a free way in." (10 w, 5.70; ERB :616) |
| red_card | "You guess Colin's password" | 3.90 | v2 |
| research | t02 17.03 to 21.03 | 4.00 | v3 "His own posts hand you the guesses." 2.712 |
| build | t02 36.3 to 42.2 (check no real-looking password readable) | 5.90 | v4 4.848 |
| lands | t02 42.2 to 48.1 (reuse-opens 43.637) | 5.90 | v5 1.992, v6 2.376 |
| flip | t02 49.6 to 51.6, r1 flat mask | 2.00 | none |
| blue_card | "Lock your own account down" (26) | 2.60 | none |
| list | t04 2.3 to 8.6 | 6.30 | **n5 NEW** "A prompt you didn't start means someone has your password." (10 w, 5.70; flipDefenderLine :588, defend ink :25) |
| card | t04 17.75 to 20.75, verb row cropped (M9, S6) | 3.00 | v9 "Did you start this sign-in?" 1.560 |
| chidi | t05 10.05 to 16.95, bubble | 6.90 | Chidi "Right, sorted. New one's on a sticky note on my screen so I don't forget it. Owt I should flag?" |
| rows | t04 10.8 to 15.4 | 4.60 | v10 (lesson) |
| close | chips "Passkeys beat passwords" (:419, :604), "Fake IT messages" (:288, :571) | 9.65 | only, cta |
Dropped: v1b, v1c, v8 (T8 filler list), v11, Nilesh N2/N3 (time). New takes: none expected (confirm the t04 card item and the verb crop).

## New TTS so far
ca00: n1, n2 (2). ca05: t1, n1, n2, n3 (4). ca09: t1, n5 (2). Reserves still to write and gate.

## Owner questions so far
ca00 privacy wording (n2) against D267/D269; the ca12 montage in the induction trailer; person-chat bar band for Niamh (ca05) as the ca08 ruling; hook bar mask for Nilesh (ca09).

## Commits
This note only. Peer sessions commit on this branch too: stage explicit paths, check `git diff --cached --stat`.
