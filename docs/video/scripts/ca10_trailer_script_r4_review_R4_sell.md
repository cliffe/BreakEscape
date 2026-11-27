# ca10 trailer script r4: review R4 (delta, sell and truth)

27 Nov 2026. Delta review of `docs/video/scripts/ca10_trailer_script_r4.md` (b273c855d) against `ca10_trailer_script_r3.md`, the dispositions table, and each finding in `ca10_trailer_script_r3_review_R2_sell.md` (findings only). Rules: `docs/video/recipes/ca-trailer-rules.md`. The script was not edited. Unchanged r3 material was not re-reviewed.

**Count: 0 Blocker, 0 Major, 4 minor.**

## Verdict

Every R2 sell finding is fixed, and each fix does what the finding asked. The new wording (v23, v24, v4c, the lesson card, the chips) is true of the episode and no stronger than its lines. The fixed line and the CTA are exact. Nothing in the cut frames the first half as an audit; the one risk is a failed mask in the 9:16 `send` shot (m4). The four minors are about the two lines still to be voiced (v28, v29), one under-specified framing and one check.

## R2 sell findings, one by one

| R2 finding | Fixed in r4? | Check |
|---|---|---|
| M1 beat 12 gives the download the shortest shot | Yes | Beats 5, 5, 7; the `.pdf.exe` bar has 2.949 s, the longest of the three, and carries the end of v28. Sum is still 17 beats, so no cut before 63.616 s moved. `t08` holds the 14:22 row 4.5 s, so a 2.949 s window starting 0.5 s after the mark has 1.05 s spare |
| m1 chip `THE FAKE` | Yes | `THE FAKE CHECK` (14) and `THE REAL CHECK` (14), as asked. Both on for the whole of their beats |
| m2 v24 "its three steps" | Yes | "The page copied a hidden command. These three keys run it." Same words as the review. Steps appear 3.792 s into beat 8, at "These". The clip starts 0.2 s after the cut, and six words at 0.57 s put "These" at about 3.6 s, so the picture is within 0.2 s of the word. Steps then stay 3.37 s, over the 2.8 s the take spec asks |
| m3 v23 | Yes | "Now it's on your screen." Card title matches (23). New reserve "Now it's yours." (15) |
| m4 lesson card | Yes | Title is the first half of v26 (28 characters), body "Close it. Report it." revealed at 3.792 s, set from the clip, with 2.527 s on screen (limit 2.0). No burned caption, `.srt` kept |
| m5 `AT YOUR DESK` | Yes | `DEFENDER` |
| m6 `build_page` 16:9 | Yes, with a justified change | x 372–1012 instead of the review's x 354–994. At x 354 the map labels (x 323–372) leave 18 px in frame, so the script moves right by 18 px and masks x 960–1012. Reasoning holds. Scale 3 matches the real page's size in beats 3 and 8 |
| m7 `send` masks | Partly, by choice | (b) and (c) done. (a): the review's default was "rename and re-record"; the script defaults to masks and puts the rename to the owner (question 7). Acceptable, because 16:9 and 1:1 windows do not contain the account name; only 9:16 depends on a mask. See m4 below |
| m8 office beat 9.69 s | Yes | One scale change at 56.033 s. I recomputed from the D2 speech blocks (in-point 0.032 s): the pause before "Shall I?" is 55.768–56.362 s, so the cut is inside it and no word is touched. Caption cue boundaries (6.97, 8.75) fall in the 0.99 s and 0.59 s gaps |
| m9 v4c | Yes | "Plant it on a trusted site." 6 words, gate 0.593 s |
| m10 stage A colon | Yes | Frame-check note and the fix are in the `t06` spec |

## Truth, line by line (new or changed lines only)

Cited lines opened at the file and line given.

| Line | Text | Source | Verdict |
|---|---|---|---|
| v20 | A fake 'prove you're human' check has you run an attacker's program. | att `:265` (steps), `:271` "A hidden command that would run a program on your computer", `:285` "attackers got into their site" | True. Unchanged from r3 |
| v21 | First, you build the trap. | att `:5` brief: "First you're on the red team: build a fake 'verify you are human' check" | True, and drops the "red team" wording |
| v4c | Plant it on a trusted site. | att `:885` "after someone has broken into it"; `:941` "the site {firstName} already trusts and has bookmarked" | True. The learner picks the host and the option text says the site was broken into; "plant" says that |
| v23 | Now it's on your screen. | att `:5` "Then you swap seats"; def `:199`–`:203`, the 09:12 page "From a bookmark: Fernside Catering order portal", "Verify you are human", three steps | True. The defend half opens on the same kind of page, on the same supplier site |
| v24 | The page copied a hidden command. These three keys run it. | att `:271`; def ink `:28` "Three key presses, and a hidden program runs... The page had already copied the command for you." | True. "Three keys" is the episode's own "three key presses" |
| v25 | A real check stays on the page. | att `:246` | True |
| v26 | Told to press keys or paste? Close it. Report it. | att `:246` | True, no stronger |
| D1, D2 | Darren's two lines | att `:1363` and `:1370` | Exact. D2 is 17 words, D1 is 9 |
| v28 | The only security awareness training where you play the attacker first. | rules S4 | Exact match to the fixed line, 11 words |
| v29 | Learn on Hacktivity.co.uk. | rules W3 | Exact. Plate and `ca.cta` read "Learn on Hacktivity.co.uk" |

Arithmetic re-run: the 17 beat counts sum to 177; 177 x 0.4213 = 74.570 s; every VO end, cut and gate in the table matches (v20 0.543, v21 0.320, v4c 0.593, v23 0.320, v24 0.692, v25 0.444, v26 0.419, v28 0.692, v29 0.492). Caption and chip lengths I counted by hand (D2 cue 1 at 28, "THE SUPPLIER'S OWN SITE" 23, ".PDF.EXE" chip 26) agree. Seat labels, the lesson title (28) and `ca.cta` are within M5.

Framing of the first half: the headline words on screen are "Fake downloads and checks / Quayholt Insurance", "You build the trap", the builder's own title ("Fernside order portal: verify you are human", att `:856`) and the chips. None says audit, exercise, scope, test or red team. The seeded email, brief panel and the "Red-team analyst" account are all listed under "Never on screen", with the 16:9 and 1:1 windows clear of the account name by 349 px and the 9:16 shot masked.

## Findings

### m1 (minor). v28 and v29 are voiced from ids that already exist, for other lines

The script calls the two lines to voice "once for the batch" as v28 and v29. The folder the batch uses, `~/video-takes-local/ca16/vo/Sulafat_v2/trim/`, already holds `v28.mp3` and `v29.mp3`, and in `ca16_trailer_script_r2.md` those are different lines ("Facts to the right person, not a verdict on anyone." and "Then the same requests come back."). The same folder's `v13.mp3` ("Make the calls, see where they lead, on Hacktivity.co.uk.") is not the fixed line or the CTA either. An edit list that points at `.../v28.mp3` would play the wrong line and still lint clean.

Fix: add one sentence to the VO table that v28 and v29 do not exist as clips, and name the files when voiced (for example `fixed_only.mp3` and `cta.mp3`, not `v28.mp3`/`v29.mp3`), and that `ca16 v13` is not reusable. The fixed line has to be voiced.

### m2 (minor). No plan if v28 or v29 measure long

v28 is the fixed line and cannot be reworded or given a reserve. Its slot takes 6.662 s against a 6.27 s rate read (0.39 s of slack). v29's 2.40 s planning figure is 0.19 s under its 2.592 s largest, and the script itself notes the URL is slow to say. M4 says an over-gate clip is swapped, but there is nothing to swap to.

Fix: say what happens. The simplest is one more beat on the end of the film (74.991 s, still under 75; the plate would hold 3.21 s, or v28 gets the extra beat at beat 12c), and a stated ceiling of 6.66 s for v28 and 2.59 s for v29 above which the batch voicing is redone, not trimmed. The fallback close has less room (v28 largest 6.283 s) and should say so too.

### m3 (minor). `build_host` 16:9 does not say what else is in the window

Round 3's note on `build_page` found the right-hand column starts at about x 992 and sliced it mid-line. `build_host` in 16:9 is x 760–1720, y 440–980, so that column is in frame at scale 2 if the host options are not themselves in it. The script names the picked row and nothing else. The builder's note cards use "pretext" words (`landing-page-builder-minigame.js:86`, "Why the check must fit the visit"; `:616`, "What Leo is expecting"), which W5 wants out of frame or masked.

Fix: add a line to the `build_host` row listing what is in x 760–1720 at y 440–980 from a `t03` frame at 6.2 s, and mask or reframe any trade-word text.

### m4 (minor). The one mask that stops "Red-team analyst" showing has no named check

If the 9:16 `send` mask misses by a few pixels, the account name "Red-team analyst" shows, which is the audit framing the cut must not have. The script has a "check on a frame" for each mask, but the "Never on screen" list at the end of the notes is not tied to a render check.

Fix: add an acceptance line: before any export, step through the 9:16 `send` shot at every frame and confirm "Red-team analyst", "Pretext" and the "Send as" rows are covered. Drop the check once text change 4 lands and the take is redone.

## CA fun and USP rubric (scored on the script)

Scored briefly from the cut as written; nothing here has been played, so play-based items are not observed.

| Item | Score | Evidence |
|---|---|---|
| F1 Early hook | 2 | Darren's "Supplier portal's asking me to prove I'm human now." from 0.0 s names the topic and is odd enough to stay for. Nothing is at stake until v20 at 10.3 s |
| F2 Challenge | not observed | Needs a player. Beat 9 (the honest tick box) is the one hard item shown |
| F3 Agency | 2 | Beat 5b shows the learner picking the host from three options. The consequence of the pick is outside every window |
| F4 Living world | 2 | Darren opens and closes the film with two voiced lines and asks a question the narrator answers (T7). Never named; Leo never seen |
| F5 Pace | 2 | 74.570 s, in range. Beat 12 is now three shots of 2.1, 2.1 and 2.9 s under one line, so it reads faster than r3 but carries three chips and a caption at once |
| F6 Play again | not observed | Needs a viewer |
| O1 Attacker's method shown | 3 | Beats 5a, 5b and 6: build the page, pick the site, send the one reminder. Three of the four first-half lines are imperatives |
| O2 Attacker reasoning | 2 | "Plant it on a trusted site" and "no link needed" say why it works. The reason staff do not stop (it is on a bookmark) is in the chip and v5, not stated |
| O3 Defence transfer | 3 | v24 names the tell, v25 the honest version, v26 the action: "Close it. Report it." |
| O4 Tone | 3 | Darren asks, he does not blunder; no fear language; no colleague is the weak link |
| A1 Accuracy | 3 | Every spoken line traces to an att or def line (table above) |
| A2 Safe takeaway | 2 | The keys shown are the public three steps and no command text is ever on screen; the open owner question 2 is the right place to settle it |
| P1 Practice | not observed | The cut shows the learner doing the attack, then meeting the page; it does not show the learner applying the habit |

### Rubric usefulness

| rubric item | helped? (yes/partly/no) | evidence |
|---|---|---|
| F1 Early hook | yes | Checked the hook against T6 and found it stands on its own, with the bookend at beat 10 |
| F2 Challenge | no | Needs a player; S6 does the script-level job |
| F3 Agency | partly | Prompted the check that the 5b pick has no on-screen consequence; it is not fixable in a trailer |
| F4 Living world | partly | Reminded me to check Darren pays off twice; it did not test whether a viewer names him |
| F5 Pace | partly | Gave a prompt to count simultaneous reads in beat 12, not just seconds |
| F6 Play again | no | Needs a viewer's own words |
| O1 Attacker's method | yes | Gave a concrete test: count first-half lines that are the attacker's own actions (four) |
| O2 Attacker reasoning | partly | Showed the "why it works" sits in chips, not narration; no action needed |
| O3 Defence transfer | yes | Mapped straight onto v24, v25 and v26 and the T2 single lesson |
| O4 Tone | yes | Quick check of v21, v4c and Darren; "trap" and "plant" pass |
| A1 Accuracy | yes | Is the truth table; each row was traced to a file and line |
| A2 Safe takeaway | partly | Raised the three-keys detail, which was already owner question 2 |
| P1 Practice | no | Needs a play session |

## Not checked

No take, frame or audio was opened (none exist for the new shots). The `t06`/`t07d` entry states were not run; I only read the existing `t07_darren_prompt.mjs` header, which agrees with D1 and D2 firing after Look up. Line numbers outside the ones listed in the truth table were not re-read; the script itself says it did not re-read them for this round, and every one I did open matched.
