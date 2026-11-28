# ca02 trailer script, round 4 (CV lures)

Status: script round 4, 27 Nov 2026. A standalone script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`, rows M12 to M15 included). Not voiced, not captured, not rendered. Length 74.49 s. It replaces `ca02_trailer_script_r3.md`, which stays as the record of the earlier draft. In force: the fixed "The only..." line, spoken once over the close and shown on the card; the call to action "Learn on Hacktivity.co.uk"; "Also inside:" chips on the close card with no VO; burned captions on every voiced line, cast lines included (M12); the episode's "authorised exercise" wording kept out of frame and logged under "Episode text changes requested". The learner plays the attacker and then the defender; nothing in the trailer frames the attack as an audit or an authorised test.

**Thread (T3):** A job application arrives with a CV that will not show until you take one more step: you send one, then you are the recruiter who gets one.

**The episode's own image (T9):** the attachment being added to a job application addressed to the recruiter. The builder is this episode's picture; the research shot is 4.61 s, under T9's 6 s.

**First-half trick and defend-half item (T4):** first half, the learner attaches "CV (Word document)", which runs only if the recruiter switches content on (`ca02_cv_lures/scenario.json.erb`:900). Defend half, the item opened is Jordan Kerr's "Job application", a Word CV whose email says to click Enable Editing and Enable Content (`:318`). Same trick.

**The one lesson (T2):** narrator, v26a and v26b: "A real CV just opens." / "An extra step is the trap. Report it." A cue and what to do about it. The episode says it at `ca02_cv_lures_defend/ink/fatima_begum.ink:25` ("is the one to report") and `ca02_cv_lures/scenario.json.erb`:425 and `:520`.

## What this round changes

1. v22 says who takes the step: "One step from her runs hidden code." The recruiter's name is on screen in the To field while it is spoken.
2. v25 no longer states the lure's promise as fact, and uses the same noun as the rest of the film: "One more step."
3. The lesson is two clips on two shots, 5 and 8 beats, and ends on the action: "Report it."
4. Chidi's two lines get burned captions; his speech bubble is hidden in a retake of the take.
5. `build` is cut into two framings of one take, 10 and 4 beats, because no single window holds the To line and the Attach field clear of the caption (see "Frame checks made for this round").
6. The close has explicit timing, the logo wordmark, a 1:1 mark position worked out from the card's code, and a stage split at 6.20 s so the call to action fits.
7. `lands` starts later, so the result shows for 3.86 s, with three masks over game furniture.

Rules followed: every S, T, M and W rule in `ca-trailer-rules.md`. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca02_trailer_r1.json`: PeaceFolk "Quietly Cinematic", start 29.82 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 91.02 bpm, period 0.6592 s, offset 0. Every shot is a whole number of beats and every cut is on the grid.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 0.00–3.30 | 3.30 | hook | `t07r_chidi_prompt`, hook window: the office; Chidi at his PC, no speech bubble, his words as a burned caption | The topic in eight words: a CV has come in | none | Chidi: "Got a CV in for the driver job." |
| 2 | 9 | 3.30–9.23 | 5.93 | open | `ca-open`: CV lures / Tarrowby Logistics | Brand and title | **v1** | none |
| 3 | 11 | 9.23–16.48 | 7.25 | define | `t10_inbox` list section: the recruitment inbox, seven unread applications, nothing opened, no tally | Says what a CV lure is, over a screen full of applications | **v20** | none |
| 4 | 5 | 16.48–19.78 | 3.30 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 5 | 7 | 19.78–24.39 | 4.61 | research | `t02_attack_run` 11.96–16.57: the careers page; the vacancy noted at 2.85 s | Where the attacker finds a job to apply for | **v3** | none |
| 6 | 10 | 24.39–30.98 | 6.59 | build_a | `t02_attack_run` 27.00–33.59, upper framing: the application being written; To "Fatima Begum (Recruitment Lead)" on screen throughout; the role fills at about 0.4 s, the manager's name at about 4.0 s | The application, and who it is aimed at | **v23**, **v22** (start) | none |
| 7 | 4 | 30.98–33.62 | 2.64 | build_b | `t02_attack_run` 33.59–36.23, lower framing of the same form: the Attach field takes "CV (Word document)" at about 0.5 s | The episode's own image: the CV going on | **v22** (end) | none |
| 8 | 6 | 33.62–37.57 | 3.96 | lands | `t02_attack_run` 37.30–41.26: Send at 0.07 s, the result lines up from 0.10 s; three masks | The send. v22 and the chip carry the mechanism; the 21-word result line is on screen for 3.86 s and cannot be read in full | **v5** | none |
| 9 | 5 | 37.57–40.87 | 3.30 | defend | Chapter card, blue: "Now you're the recruiter" | Seats flip | **v24** | none |
| 10 | 9 | 40.87–46.80 | 5.93 | item | `t10_inbox` item section: Jordan Kerr's "Job application", framed to the attachment label `CV_JKerr_protected.doc` and the two-sentence paragraph that asks for the step (28 words). No buttons | The same trick, arriving, with its reason to trust | **v25** | none |
| 11 | 5 | 46.80–50.10 | 3.30 | choice | `t10_inbox` choice section: the same paragraph with Trust, Report and Delete in frame; the pointer rests near Trust. Nothing pressed. No narrator (M9) | Hard because the email gives a kind reason (privacy), a Word CV is what she expects, and Report against Delete is not obvious either (S6) | none | none |
| 12 | 10 | 50.10–56.69 | 6.59 | chidi_end | `t07r_chidi_prompt`, end window: Chidi at his PC, no bubble, three burned caption cues | The trick, live, on a colleague's screen: a real question | none | Chidi: "Microsoft's blocked it. He's sent steps to get round it. Do I?" |
| 13 | 5 | 56.69–59.99 | 3.30 | lesson_a | `t10_inbox` real section: a genuine application, nothing asked. No buttons | The lesson shown: a real one | **v26a** | none |
| 14 | 8 | 59.99–65.26 | 5.27 | lesson_b | `t10_inbox` trap section: Jordan Kerr's email again, framed as `item`, from frames `item` did not use | The answer to Chidi: the extra step is the trap, and what to do | **v26b** | none |
| 15 | 14 | 65.26–74.49 | 9.23 | close | `ca-close`, two stages: "The only..." lines and "Also inside:" chips from 1.0 s, then the tagline and plate at 6.20 s | The course claim, what else is inside, where to go | **v30**, **v31** | none |

Total 74.49 s = 113 beats x 0.6592 s (limit 75.0). Hook 3.30 s. Cards: open 5.93, attack 3.30, defend 3.30, close 9.23 = 21.75 s. Totals recomputed by script from 60 / 91.02 s a beat.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length, and both reads are printed beside it. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | 5.13 | 4.75 | 5.112 measured | open, 3.40 | 8.51 | cut 9.23 | 0.72 | pass | 1.76 | 5.53 | cached: copy `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` |
| v20 | CV lures: a job application built to break into your firm. | 11 | 1 | 6.27 | 5.75 | 6.27 | define, 9.43 | 15.70 | cut 16.48 | 0.78 | pass | 1.75 | 6.75 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | 2.85 | 2.77 | 2.400 measured | attack, 16.68 | 19.08 | cut 19.78 | 0.70 | pass | 2.08 | 2.80 | cached (`ca02/vo/Sulafat_v2/trim/v2.mp3`) |
| v3 | Their careers page names the job and the manager. | 9 | 0 | 5.13 | 4.46 | 4.056 measured | research, 19.98 | 24.03 | cut 24.39 | 0.36 | pass | 2.22 | 4.11 | cached (`v3.mp3`) |
| v23 | Apply for that job. | 4 | 0 | 2.28 | 1.98 | 2.28 | build_a, 24.59 | 26.87 | v22 at 27.37 | 0.50 | pass | 1.75 | 2.48 | **to voice** |
| v22 | Attach a CV. One step from her runs hidden code. | 10 | 1 | 5.70 | 5.25 | 5.70 | build_a, 27.37 | 33.07 | cut 33.62 (end of build_b) | 0.55 | pass | 1.75 | 5.95 | **to voice** |
| v5 | Email it to Fatima, the recruiter. | 6 | 1 | 3.42 | 3.27 | 2.928 measured | lands, 33.82 | 36.75 | cut 37.57 | 0.83 | pass | 2.05 | 3.46 | cached (`v5.mp3`) |
| v24 | Now you're the recruiter. | 4 | 0 | 2.28 | 1.98 | 2.28 | defend, 37.77 | 40.05 | cut 40.87 | 0.82 | pass | 1.75 | 2.80 | **to voice** |
| v25 | Locked for privacy, it says. One more step. | 8 | 2 | 4.56 | 4.56 | 4.56 | item, 41.07 | 45.63 | cut 46.80 | 1.17 | pass | 1.75 | 5.43 | **to voice** |
| v26a | A real CV just opens. | 5 | 0 | 2.85 | 2.48 | 2.85 | lesson_a, 56.79 | 59.64 | cut 59.99 | 0.35 | pass | 1.75 | 2.90 | **to voice** |
| v26b | An extra step is the trap. Report it. | 8 | 1 | 4.56 | 4.26 | 4.56 | lesson_b, 60.09 | 64.65 | cut 65.26 | 0.61 | pass | 1.75 | 4.87 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.27 | close, 65.36 | 71.63 | v31 at 71.46 | -0.17 | **decided on the measured clip: 5.80 s or less passes** | 1.75 | 5.80 | **to voice, first** (shared across the batch) |
| v31 | Learn on Hacktivity.co.uk. | 3 as written | 0 | 1.71, not trusted | 1.48, not trusted | 2.70 (gate set from a measured read of the same words) | close, 71.46 | 74.16 | cut 74.49 | 0.33 | pass at 2.70 | n/a | 2.73 | **to voice, first** (shared across the batch) |

13 narrator lines: 9 to voice (v30 and v31 first, then v20, v23, v22, v24, v25, v26a, v26b), 4 from cache (v1, v2, v3, v5). The four cached clips are all under the 3.0 words a second cap; where a cached clip is shorter than both reads, the measured clip governs. The file at `ca02/vo/Sulafat_v2/trim/v1.mp3` is the old 4.704 s line and is not used. The cached v4 and v4b are not used.

After voicing, measure each trimmed clip against "Max clip". **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).**

| id | Reserve wording | Words | Stops | Governs (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|---|
| v22 | Attach a CV. Unlocking it runs its hidden code. | 9 | 1 | 5.13 | 1.12 | "Attach a CV. Unlocking it\nruns its hidden code." (25, 21) |
| v26b | An extra step is the trap. | 6 | 0 | 3.42 | 1.75 | "An extra step is the trap." (26) |
| v30 | none: the line is fixed for the batch | | | | | See "v30 and v31" |

The v22 reserve is also the line to use if the edit's frame check finds "Fatima Begum" covered or cropped in `build_a` in any aspect (see "Frame checks made for this round"). In that case `build_a` and `build_b` merge into one 14-beat shot at `build_b`'s framing.

**v30 and v31.** Voice these two before the seven episode lines, so the close is known before anything else is spent.

- v31 is "Hacktivity dot co dot U K" when spoken. The same words in the same voice run about 2.66 s inside `ca16/vo/Sulafat_v2/trim/v30.mp3` (4.992 s, the call to action from 2.33 s). The gate is 2.70 s, not the 1.71 s of the word count.
- `ca.stages.split` is 6.20 s. v31 starts on the split, at 71.46 s, and ends at 74.16 s on the gate, 0.33 s before the cut. Its maximum is 2.73 s.
- **v30 must measure 5.80 s or less.** Its rate read is 6.27 s and would fail; the stops read is 5.45 s. The nearest measured clip is the product trailer's "The only security awareness training where your staff play the attacker first." (12 words, 4.608 s, `ca_product/vo/Sulafat_v2/trim/VO9.mp3`), so about 4.3 to 4.6 s is expected.
- Once v30 is measured at L seconds, start it at 65.26 + c, where c = 5.90 - L held between 0.10 and 1.00. At L of 4.90 s or less it starts 1.00 s into the card, when the same words come up (M13). At the scripted 0.10 s the voice leads the card text by 0.9 s.
- If v31 measures over 2.73 s, move the split and v31 earlier together, to 74.19 minus its length, and no earlier than 0.30 s after v30 ends. If that cannot be met, report it.
- If v30 measures over 5.80 s, owner question 2 applies. It is written now so no voicing waits on it.

**The lesson clips.** v26a starts 0.10 s into `lesson_a` and v26b 0.10 s into `lesson_b`. Each is its own cue with its own caption, so no caption about the trap sits under the genuine application.

No narrator line sits over a cast line or over the buttons (M9). No VO text has an em or en dash. `choice` is 3.30 s with no voice, under the 4 s limit in S1.

Where each line rests in the episode (T11); "att" is `scenarios/ca02_cv_lures/scenario.json.erb`:

- **v1**: W4, shared opening line.
- **v20**: nine words after the colon (T1). `ca02_cv_lures/ink/fatima_begum.ink:45`: "A CV that wants content switched on is after a foothold."
- **v2**: the learner writes and sends one application (att:820-840).
- **v3**: att:784: "Now hiring: Warehouse Operative (ref WHO-114), reporting to Warehouse Manager Colin Mather."
- **v23**: attacker's side, imperative (S2). "That job" is the one v3 has just named.
- **v22**: attacker's side. att:900: "it only runs if she switches content on"; att:921: "any lure needs her to take one more step"; att:725: "whatever you send has to get her to take one more step herself"; att:534: "That ran the attacker's code." Pattern level: no file type, method or wording. "Her" is the name in the To field, and v5 names her 0.75 s later.
- **v5**: attacker's side, imperative (S2). att:823-825, Fatima Begum, Recruitment Lead.
- **v24**: att:159: "You're covering Tarrowby's recruitment inbox while Fatima is in interviews."
- **v25**: att:318: "For my privacy the document is protected. When it opens, click Enable Editing and then Enable Content at the top of the page, and the CV will appear." The first sentence is attributed ("it says"); the fragment reads as the email's voice, and the two clicks are on screen in the email's own sentence. The narrator does not say the CV then opens.
- **v26a, v26b**: the lesson (T2). att:425 ("A real CV just opens."); att:520 ("any second step before it will show, don't take it ... ask for a plain copy and report it"); `ca02_cv_lures_defend/ink/fatima_begum.ink:25`; att:529 ("He reported it instead"). No "always" or "never". Reporting when unsure is never marked down in the episode (att:159). The genuine Word CV at att:383 "can be read without pressing" anything, so the lesson holds on the hard case.
- **v30**: the fixed S4 line, a claim about the course. This episode has an attack the learner builds and sends, so it is true of the episode too.
- **v31**: W3, exact string.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5). Narrator captions go in `vo[].caption` with `\n` (M7).

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13). `CaVo.tsx` draws a narrator caption on `ca_open` (its comment says otherwise), as ca16's edit list has it. Check one still at about 5.0 s in each aspect: if the caption meets "Tarrowby Logistics", report it; hide it with `onCard: "hide"` only if the card itself shows the same words (M12).
- v20: "CV lures: a job application\nbuilt to break into\nyour firm." (27, 19, 10)
- v2: "First, you play\nthe attacker." (15, 13)
- v3: "Their careers page names\nthe job and the manager." (24, 24)
- v23: "Apply for that job." (19)
- v22: "Attach a CV. One step\nfrom her runs hidden code." (21, 26). Two lines, not three: a third line would cover the Attach field in `build_b`.
- v5: "Email it to Fatima,\nthe recruiter." (19, 14)
- v24: "Now you're the recruiter." (25)
- v25: "Locked for privacy, it says.\nOne more step." (28, 14)
- v26a: "A real CV just opens." (21)
- v26b: "An extra step is the trap.\nReport it." (26, 10)
- v30: `onCard: "hide"`; the card shows the same words through `ca.only` (M12). The `.srt` keeps the cue.
- v31: `onCard: "hide"`; the plate shows the same words. The `.srt` keeps the cue. Frame check that no caption draws on the close; if one does, set `ca.vo_caption: false`.

**Cast lines (M12, M6).** Both Chidi shots carry burned captions in `lines[].text`, with `caption_breaks: true` on the shot and no `speaker`. The retake hides the bubble, so there is one caption layer. Times are shot-local seconds, set as offsets from the retake's own `audio-start` marks (hook window in = first line's `audio-start` minus 0.26 s; `chidi_end` window in = second line's `audio-start` minus 0.13 s).

| Shot | Caption (counts) | start | end | Speech heard (from the cached clips) |
|---|---|---|---|---|
| hook (3.30 s) | "Got a CV in\nfor the driver job." (11, 19) | 0.40 | 2.60 | 0.48 to 2.30 |
| chidi_end (6.59 s) | "Microsoft's blocked it." (23) | 0.10 | 1.95 | 0.13 to 1.65 |
| chidi_end | "He's sent steps\nto get round it." (15, 16) | 2.10 | 4.80 | 2.18 to 4.60 |
| chidi_end | "Do I?" (5) | 4.90 | 6.25 | 4.97 to 5.30 |

Every cue ends 0.30 s or more before its cut (2.60 against 3.30; 6.25 against 6.59), none overlaps another, and "Do I?" holds for 1.35 s on its own so a muted viewer reads the question. The hook's speech ends 1.10 s before v1 starts at 3.40 s. These are barks in the room view; the game's subtitle bar (16:9, y 842 and below) is outside the 16:9 window, and the 9:16 frame is checked for it (M11). Re-measure both lines in the retake; the cached clips are `tts_cache/ca02_cv_lures/8900595a...mp3` (2.328 s) and `92f5fb3c...mp3` (5.592 s).

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "CV lures" (8) / "Tarrowby Logistics" (18) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now you're the recruiter" (24) |
| close | `ca-close`, staged | See below |

There is no lesson card.

**Close card** (`ca_close`, 9.229 s):

```json
"ca": {
  "name": "CV lures",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "alsoInside": ["Password-protected zips", "Fake sign-in links", "Real CVs that look risky"],
  "stages": { "split": 6.2 },
  "tagline": "Play the attack\nLearn to stop it",
  "cta": "Learn on Hacktivity.co.uk",
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "layout": { "1:1": { "mark_y": 0.08 } }
}
```

Counts: `only` 27, 23, 19; chips 23, 18, 24; tagline 15, 16; `cta` 25. Stage 1 (1.0–6.2 s, 5.2 s on screen): the "The only..." lines, the "Also inside:" label and the three chips, under v30. Stage 2 (6.2–9.23 s, 3.03 s): the tagline and the plate, under v31. Chips stack one to a line in 9:16 and 1:1. No VO mentions the chips (S5). The wordmark is the logo (M13).

**1:1 `mark_y` is 0.08.** Worked from `CaClose.tsx` at 1080 x 1080 with the logo wordmark (mark square 118 px, lock-up 183 px, logo 165 px high, name 80 px). The stage-1 block needs 472 px at 56 px text, 416 at 48, 360 at 40, 304 at 32 and 248 at 24, and has 1040 minus its top to fit in.

| `mark_y` | Mark top (px) | Block top (px) | Room (px) | Text size that fits |
|---|---|---|---|---|
| 0.30 (default) | 328 | 898 | 142 | none: 24 px overflows |
| 0.14 (M13, as ca16) | 152 | 725 | 315 | 32 px |
| 0.10 (timing review) | 112 | 682 | 358 | 32 px (40 px misses by 2 px) |
| **0.08** | 88 | 660 | 380 | **40 px** |
| 0.04 | 40 | 617 | 423 | 48 px |

The timing review's "0.10 at 56 px" was summed for the text wordmark; the logo M13 asks for is 132 px taller, and 56 px is out of reach at any position. 0.08 is the lowest mark that gives 40 px, the smallest size the review accepts. 0.04 gives 48 px with the mark 40 px from the frame edge; try it only if the 0.08 still reads small. At 0.08 the stage-2 tagline ends at about y 840 and the plate starts at about y 948. A probe edit with these props lints clean but for the two errors a one-shot probe always gives (no `ca_open`, a seam join on the first shot). Take one still per aspect at 3.0 s and 7.0 s.

| Chip | Characters | In the episode |
|---|---|---|
| Password-protected zips | 23 | att:391-399, Ana Moraru's CV in a zip with the password in the email |
| Fake sign-in links | 18 | att:226-234, "You'll need to sign in with your Tarrowby account to see it." |
| Real CVs that look risky | 24 | att:356-383, Darius Petrauskas's genuine Word CV with an Enable Editing bar |

If `lesson_a` uses Darius's CV (see the take), the third chip would repeat the shot; it becomes "Researching the recruiter" (25), att:583.

Corner chips (edit-list text, none is a panel name):

- hook, chidi_end: `TARROWBY LOGISTICS` (18)
- define: `CV LURES` (8)
- research: `THEIR CAREERS PAGE` (18)
- build_a: `YOUR JOB APPLICATION` (20)
- build_b: `THE ATTACHMENT` (14)
- lands: `ONE MORE STEP, FROM HER` (23)
- item: `A JOB APPLICATION ARRIVES` (25)
- choice: `WHAT WOULD YOU DO?` (18)
- lesson_a: `A REAL CV` (9)
- lesson_b: `THE EXTRA STEP` (14)

Seat tabs: left `ATTACKER`, right `DEFENDER`. Both are true here: the learner builds and sends the attack (S3).

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at zoom 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875 (output scales 1, 2 and 3). No push-ins, no animated scale. Centres are whole source pixels; "from marks" means the take logs the box and the edit rounds to a whole pixel.

Source rectangles (M14): 16:9 zoom 2 is 960 x 540 and zoom 3 is 640 x 360; 1:1 zoom 2 is 540 x 540; 9:16 zoom 0.5625 is 1080 px wide, 1.125 is 540 x 960 and 1.6875 is 360 x 640. So 9:16 at 1.125 can crop vertically. The narrow takes hold a panel about 520 to 557 px wide for the 540 px window.

**What the overlays cover** (from `CaSeats.tsx` and `CaVo.tsx`, output pixels at 1080 on the short side; check on a frame):

- The seat tab and corner chip sit in a band at y 10 to 66, from x 10 to about x 600 with a 20-character chip. At zoom 2 that is the top 33 source rows of the window; at zoom 3 the top 22.
- A narrator caption sits at the foot, 65 px up, about 95 px high for one line, 155 for two and 215 for three. At zoom 2 a two-line caption hides the window's rows 430 to 508 of 540; at zoom 3 the rows 287 to 338 of 360.
- Text a shot depends on must sit between the two.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, chidi_end (`t07r`) | zoom 2, centre from `chidi-box` (about 590, 570 px): window about x 110–1070, y 300–840 | zoom 1.125, centre from `chidi-box` (about 590, 560 px): 540 x 960 | zoom 2, centre from `chidi-box`: 540 x 540 | Room shot; both shots share one crop. Centred on Chidi, with no other member of staff nearer the middle of the frame and nobody walking in the hook window. Round 3's 1:1 window (x 498–1038) put him at the left edge and is not reused |
| define (`t10`; `t10n`) | zoom 2, centre 800, 360 px: window x 320–1280, y 90–630 | zoom 1.125 on `t10n`: 540 x 960 | zoom 2 on `t10n`, centre from `list-box` | The tab strip (y 74) is above the 16:9 window. The tally is hidden in the take |
| research (`t02`; `t02n` 11.96–16.57) | zoom 2, centre 850, 420 px | zoom 1.125 on `t02n`, cy 480 px | zoom 2 on `t02n`, cy 400 px | |
| build_a (`t02` 27.00–33.59; `t02n` 26.85–33.44) | zoom 2, centre 960, 374 px: window x 480–1440, y 104–644 | zoom 1.125 on `t02n`, centre 960, 480 px: window x 690–1230, y 0–960 | zoom 2 on `t02n`, centre 960, 416 px: window x 690–1230, y 146–686 | The To text ("Fatima Begum (Recruitment Lead)") lands at output y 74–102 in 16:9 and 1:1, just under the chip band. Masks below |
| build_b (`t02` 33.59–36.23; `t02n` 33.44–36.08) | zoom 2, centre 960, 446 px: window y 176–716 | as build_a (the cut does not show; only the chip changes) | zoom 2 on `t02n`, centre 960, 536 px: window y 266–806 | The Attach field (`t02` y 557–600; `t02n` y 647–690) ends 13 px above the two-line caption in 16:9 and 1:1. The 1:1 window takes in the top of the "Red flags" block (y 722), which is masked |
| lands (`t02` 37.30–41.26; `t02n` 37.14–41.10) | zoom 2, centre 960, 270 px: window x 480–1440, y 0–540 | zoom 1.125 on `t02n`: window y 0–960 | zoom 2 on `t02n`, centre 960, 270 px | The result lines run x 550–1388, y 105–180 in `t02`. Masks below |
| item, lesson_b (`t10`; `t10n`) | zoom 3, centre from `label-box` and `ask-box`; zoom 2 if the label and paragraph do not fit between the chip band and the caption | zoom 1.125 on `t10n` | zoom 2 on `t10n` | Kept: the attachment label and the two-sentence paragraph. Everything else in the email is out by crop where the window allows and by flat patches in the panel colour elsewhere, boxes from `line-boxes`. In 9:16 a 960-row window may drop the header rows without a patch; `line-boxes` decides how many patches each aspect needs |
| choice (`t10`; `t10n`) | zoom 3, centre from `ask-box` and `buttons-box` | zoom 1.125 on `t10n` | zoom 2 on `t10n` | The paragraph and the three buttons in one window; same patches as `item`. No caption on this shot |
| lesson_a (`t10`; `t10n`) | zoom 3, centre from `real-card-box` (about 1116, 350 px) | zoom 1.125 on `t10n` | zoom 2 on `t10n` | The whole genuine email may show: it is not a lure |

**Masks** (edit-layer `masks`, source pixels, one entry per box, colour sampled from the panel in a frame; the default `#1f2933` is not the panel colour). A mask draws in every aspect, so each box below is either wanted in every aspect or outside the other windows.

| Shot | Take | Box (about; confirm on a frame) | Hides |
|---|---|---|---|
| build_a, build_b | `t02` | x 520–1410, y 96–120 | the "Send as" row, which would show sliced at the top of the 16:9 window |
| build_a, build_b | `t02` | x 525–600, y 262–281 | the field label "Pretext" (W5) |
| build_a, build_b | `t02n` | x 720–1215, y 120–162 | the two "Send as" lines |
| build_a, build_b | `t02n` | x 725–795, y 328–346 | the field label "Pretext" (W5) |
| build_a, build_b | `t02n` | y 722–812, panel width | the "Red flags" block and its counter |
| build_a, build_b | `t02n` | y 820–872, panel width | the Back and Send row (9:16 only; outside the other windows) |
| build_a, build_b | `t02n` | about x 1195–1240, y 60–110 | the clipped "Compose" button and a small "x" (9:16 only) |
| lands | `t02` | x 520–1400, y 66–88 | the header "It landed. They acted on it." (T8) |
| lands | `t02` | x 520–1400, y 192–214 | "Their reply is on its way. This step ticks off when it arrives, in a moment." |
| lands | `t02` | x 525–620, y 226–280 | the Done button |
| lands | `t02` | x 526–546, y 105–178 | the tick column, so no verdict mark shows |
| lands | `t02n` | the same four things, boxes from a `t02n` frame at 39.4 s | as above; the lines wrap differently in the narrow panel |

The edit layer draws masks and insets, not outlines, so no box is drawn round the paragraph in `lesson_b`. Nothing is drawn that the game does not draw (M15).

## Frame checks made for this round

Frames taken from `video_out/ca02/takes/t02_attack_run.trimmed.mkv` at 35.5 s and 39.5 s, and from `t02n_attack_run_narrow.trimmed.mkv` at 35.3 s.

- `t02`: "New message" at y 79; the "Send as" row at y 107; the To field at y 127–169 with its text at y 148; the Attach field at y 557–600.
- `t02n`: the "Send as" lines at y 132 and y 150; the To field at y 169–211; the Attach field at y 647–690; "Red flags" from y 722; a clipped "Compose" button at the panel's top right.
- At round 3's 16:9 window (y 130–670) the To text sits at output y 22–50, under the corner chip, and the three-line v22 caption covers the Attach field. In 1:1 at cy 450 (y 180–720) the To field is cut by the top of the window and a caption covers the Attach text at any line count.
- The form runs 473 rows from the To field to the Attach field, the caption and chip band take about 110, and the zoom 2 window is 540. No single window shows both, so `build` is two framings: the To line while "from her" is spoken, the Attach field as the attachment goes on.
- The marks lag the screen by 0.25 to 0.4 s in `build`: the role is in by about 0.3 to 0.5 s of `build_a`, the manager by about 4.0 s, and the Attach field changes 0.28 s into `build_b` and has its value by 0.51 s. "Attach a CV." is spoken about 3 s before the attachment shows; "runs hidden code" falls over it.
- `lands`: the panel appears at 37.37 to 37.43 s in `t02` and is static to at least 40.6 s; the reply arrives at 43.7 s, after the window.

Still to check in the edit: "Fatima Begum" clear of the chip in all three aspects of `build_a` (if not, the v22 reserve and one merged shot); the Attach text clear of the caption in `build_b`; no patch in `item`, `choice` or `lesson_b` that reads as a redaction bar (it should look like a short email); the cast captions against the seated figures; no "Break Escape" readable in any take (W2).

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take hides any tally, shows no score, grade or debrief page, rests no cursor on an option unless the shot says so, and keeps the episode brief and any text reading "Authorised exercise" or "red team" out of the recorded panel. Record with `window.__test.throttleFps(20)` as the existing takes do.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t02_attack_run` | research | 11.96–16.57 | careers page opens 12.50, vacancy noted 14.805, browser closes 18.13 |
| `t02_attack_run` | build_a | 27.00–33.59 | compose from 21.61, role mark 27.671, manager mark 31.307 |
| `t02_attack_run` | build_b | 33.59–36.23 | attachment mark 34.348 (on screen from 33.87), builder filled 35.45 |
| `t02_attack_run` | lands | 37.30–41.26 | send 37.365, landed 37.397 (matches the frame), reply 43.705 |
| `t02n_attack_run_narrow` | research | 11.96–16.57 | careers-open 12.449, note-vacancy 14.808, browser-closed 18.153 |
| `t02n_attack_run_narrow` | build_a | 26.85–33.44 | slot1 27.555, slot2 31.143 |
| `t02n_attack_run_narrow` | build_b | 33.44–36.08 | attach-set 34.197, builder filled 35.309 |
| `t02n_attack_run_narrow` | lands | 37.14–41.10 | send 37.225, landed 37.235, reply 43.78 |

`build_b` ends at 36.23 s and `lands` starts at 37.30 s, so no frame is used twice. `t02n` is the same 1920 x 1080 frame with a narrower bezel (panel about 557 px wide at x 683–1240), so its rows differ from `t02`.

Not used: `t07_chidi_prompt` (bubble on screen), `t05_inbox_list_runA`, `t05_inbox_list_runB` and `t05n_inbox_narrow` (all three show "0 of 7 sorted"), `t04_fatima_flip`, `t07_zainab_hook`, `t09_zainab_drinks`.

### Retake: `t07r_chidi_prompt`

A copy of `t07_chidi_prompt.mjs` with the speech bubble hidden.

- Hide the bubble with `visibility: hidden`, not by removing it: the script finds each bark by watching the bubble text and throws "bark 1 bubble never seen" without it. Keep the `audio-start` marks; the windows and caption times key on them.
- Add a `chidi-box` mark (his sprite's box, source pixels) for the crop centre.
- Windows, from the retake's own marks: hook = first `audio-start` minus 0.26 s, for 3.30 s; `chidi_end` = second `audio-start` minus 0.13 s, for 6.59 s. `chidi_end` must start after the first line has ended and end before Fatima's next line (20.508 s in the old take, 2.5 s after that window's end).
- The old take's times (first line heard 6.157–8.466, second 11.528–17.066) are for comparison only.
- Frame check: no bubble in either window; nobody walking in the hook window (in the old take Zainab's thirst need fired at 4.20 s and she was seated again by 5.28 s); nobody at a drinks machine.

### New take: `t10_inbox` and `t10n_inbox_narrow`

One take pair gives every inbox shot, so the unread dots stay in step with the film. Entry as `t05_inbox_list_runB` (copy its script); `t10n` uses the bezel of `t05n`. Throughout: the "0 of 7 sorted" line hidden with `visibility: hidden` (not `display: none`, which moves the list); no row focused or highlighted in the list section (blur after the panel opens; frame check row 1); the verdict row (Trust, Report, Delete) hidden with `visibility: hidden` in every section but `choice`. Press no verdict; tick no "what you noticed" box.

| Section | Action | Hold | Feeds | Needs |
|---|---|---|---|---|
| list | Inbox open, nothing selected, pointer off the panel | 9.0 s | define (7.25 s) | seven unread rows, static |
| item | Click row 4, Jordan Kerr, "Job application"; pointer off the panel | 7.0 s | item (5.93 s) | verdict row hidden |
| choice | Show the verdict row; rest the pointer just left of Trust | 4.5 s | choice (3.30 s) | nothing pressed |
| real_pdf | Hide the verdict row; pointer off; click row 3, Tendai Shava (`Tendai_Shava_CV.pdf`) | 4.5 s | lesson_a (3.30 s), from 0.10 s after the card is up | verdict row hidden |
| real_word | Click row 5, Darius Petrauskas (`Darius_Petrauskas_CV.docx`); pointer off | 4.5 s | lesson_a, the other candidate | verdict row hidden |
| trap | Click row 4 again; pointer off the panel | 7.0 s | lesson_b (5.27 s) | verdict row hidden; fresh frames |

**Which genuine CV sits under "A real CV just opens."** is decided on frames. Tendai's PDF reads faster. Darius's Word CV is the truer contrast, since a viewer who reads the labels could otherwise take away "PDF safe, Word risky", which the episode goes out of its way to deny (att:383). Use Darius if his card reads in 3.3 s as an ordinary application with nothing that looks like an ask; then the third close chip changes as given above. Otherwise Tendai.

Marks: `list`, `list-box`, `row_boxes`, `click-item`, `card-open`, `card-box`, `label-box`, `line-boxes` (one box per body line), `ask-box` (the whole two-sentence paragraph), `buttons-on`, `buttons-box`, `pointer-rest`, `click-real-pdf`, `click-real-word`, `real-card-open` and `real-card-box` for each, `click-trap`, `trap-card-open`, `end`, and a `frame:` mark for each section.

## Notes for the edit

- The hook and the end are two lines from one moment in one take. Use the two windows as given; do not run them together.
- `build_a` to `build_b` is a hard cut on the beat inside one take, with v22 and its caption running across it. The caption stays at the foot in both.
- `lands`: "macros" is readable in the result line; v22 has said "hidden code" just before, which is its plain gloss. Frame check that no count or score sits beside the result lines.
- `item` shows the attachment label and the paragraph that asks for the step. The rest of the email stays out of frame, so no whole message is readable (S7).
- `choice` is silent by rule M9. Keep the music up.
- `lesson_a` to `lesson_b` is a hard cut on the beat; each has its own clip.
- Chidi's "He's sent steps to get round it." is the same trick as `item`. The narrator answers him; the trailer never shows his choice. In the episode his CV comes from a second attacker (att:529), and the trailer does not say otherwise.
- Never on screen: a score, tally, grade or debrief page; the "Red flags" counter; "It landed. They acted on it."; "Their reply is on its way..."; the Done button; the field label "Pretext"; the episode brief; the seeded "Authorised exercise" email; Fatima's welcome line; a speech bubble.

## Owner questions

Defaults apply if there is no answer.

1. **How much of the Jordan Kerr email may show?** (a) The attachment label and the two-sentence paragraph (28 words): "For my privacy the document is protected. When it opens, click Enable Editing and then Enable Content at the top of the page, and the CV will appear."; the rest cropped or patched. (b) The whole five-line email. (c) No email text, only the list row and the attachment label. Default: (a). Both reviews recommend it; (b) is a complete message and (c) leaves v25 and the choice with nothing to point at.
2. **Only if v30 measures over 5.80 s:** the fixed line "The only security awareness training where you play the attacker first." does not fit the close with the call to action. Options: (a) the line moves to the opening of the trailer, which S4 allows, and the close keeps the card text and the call to action; (b) the close gains time by cutting a beat elsewhere, which this script has not found without failing another gate. Default: (a), with a new script round. A near-identical line already measures 4.608 s, so this is unlikely to be needed.

Settled, not asked again: burned captions on Chidi's lines with the bubble hidden (CA0 ruling, M12); "step", not "click"; the "The only..." line on the card as well as spoken; the lesson ends on "Report it."; the genuine CV under `lesson_a` is picked on frames.

## Episode text changes requested

No scenario or ink file is edited by this script. Rows 1 to 3 are wording the trailer keeps out of frame; rows 4 and 5 are notes.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | att:5 and `:507`; `_defend/scenario.json.erb:414` | "You're on an authorised exercise at Tarrowby Logistics ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the attacker: ..." | Logged, open |
| 2 | att:476, `:724-725`; `_defend:401` | `scopeNote` and the seeded email "Authorised exercise: Tarrowby Logistics" | As row 1. Kept out of every window | Logged, open |
| 3 | `ink/fatima_begum.ink:57` and `:55` | "Welcome to the Tarrowby exercise."; "take the other seat at the kiosk" | As row 1; neither line is used | Logged, open |
| 4 | att:1144 and `:1151` (Chidi's lines) | He says "the driver job"; the application built on screen is for Warehouse Operative | No change asked. The trailer adds no line to explain | Note only |
| 5 | The application builder | The field label "Pretext" (`t02` y 271; `t02n` y 337) | A plain label, for example "Opening line", would suit W5. The trailer masks it in all three aspects meanwhile | Masked; label change logged |

## R3 dispositions

| Review | Finding | Disposition |
|---|---|---|
| sell | M1: v22 hides who takes the step | Fixed. v22 is "Attach a CV. One step from her runs hidden code." (10 words, 5.70 s, clear 0.55 s). The To line was frame-checked: it is under the chip at round 3's 16:9 window and cut at 1:1 cy 450, so `build` is now two framings and the To line is on screen for the 6.59 s in which "from her" is spoken. The pronoun-free line is the reserve. `lands` chip is `ONE MORE STEP, FROM HER` |
| sell | M2: v25 states the lure's promise as fact; "two" fights "one" | Fixed. v25 is "Locked for privacy, it says. One more step." (8 words, 4.56 s, clear 1.17 s); caption two lines (28, 14) |
| sell | M3: v26 overruns `lesson_a`; its caption labels the genuine CV a trap; no action | Fixed. v26a "A real CV just opens." on `lesson_a` (5 beats); v26b "An extra step is the trap. Report it." on `lesson_b` (8 beats); reserve "An extra step is the trap." Total still 113 beats |
| sell | M4: the caption ruling is not written through | Fixed (M12). Beat rows 1 and 12 drop the bubble; retake `t07r` hides it; the crop centres on Chidi; four caption cues with `caption_breaks: true` and no `speaker`; "Do I?" has its own cue to 6.25 s |
| sell | m1: a PDF against a Word trap | Taken. The take records both Tendai (PDF) and Darius (Word); the pick is made on frames; the third chip changes to "Researching the recruiter" if Darius is used |
| sell | m2: the same paragraph on screen three times; outline on `ask-box` | Not taken. The edit layer draws masks and insets, no outlines. `lesson_b` keeps its own chip and fresh frames |
| sell | m3: "the one sentence" is two | Fixed. "The two-sentence paragraph (28 words)" throughout; `ask-box` covers both |
| sell | m4: `item` chip carries a clock time | Fixed. `A JOB APPLICATION ARRIVES` (25) |
| sell | m5: "Pretext" readable in the `build` window | Fixed. Masked in `t02` and `t02n`, so in all three aspects; row 5 of the episode table keeps the label change |
| sell | m6: S6 reasoning thin | Fixed. The `choice` row says why it is hard |
| sell | m7: v31's word count | Fixed. v31 and v30 are voiced first; v31 is gated at 2.70 s |
| sell | m8: citations | Fixed. att:921 for "one more step"; the lesson cites att:425 and `:520` in both places |
| sell | Owner question 5: does the lesson end on "Report it."? | Yes (CA0) |
| sell | Owner question 6: which genuine CV | Both recorded; picked on frames |
| timing | M1: v31 will not fit 2.23 s | Fixed. Gate 2.70 s, `ca.stages.split` 6.20, v31 at 71.46 s, clear 0.33 s. v30 must measure 5.80 s or less; its governing estimate (6.27 s) is over, so owner question 2 is written now. Evidence for about 4.6 s is given. No cached clip of the line exists: ca16's `v13.mp3` is a different sentence |
| timing | M2: the 1:1 `build` window cuts the Attach field | Fixed, with a different centre from the review's. At cy 450 the field is in the window but under the caption. `build_b` in 1:1 is cy 536 (y 266–806) with the "Red flags" block masked; `build_a` is cy 416 for the To line |
| timing | M3: the 1:1 close drops its stage-1 text to 24 px | Fixed. Explicit `ca.timing`, the logo wordmark, 1:1 `mark_y` 0.08 for 40 px text. With the logo, 0.10 and 0.14 both give 32 px; table and probe lint above |
| timing | M4: `lands` shows the mechanism for 2.8 s among game furniture | Fixed. Window 37.30–41.26 (3.86 s of result); masks over the header, the reply line and Done; the beat table no longer claims the game's words carry the mechanism; header added to "Never on screen" |
| timing | m1: the 9:16 claim is wrong in its reason | Fixed. Source rectangles stated per M14; `line-boxes` decides the 9:16 patches for the email shots |
| timing | m2: v26's first sentence is 5 words | Fixed by the two-clip lesson |
| timing | m3: stray Compose button and counter in the narrow take | Fixed. Masks listed for `t02n` |
| timing | m4: cached lines print "n/a" | Fixed. Both reads printed; measured clip governs |
| timing | m5: marks lag the screen in `build` | Applied. On-screen times given; "Attach a CV." leading the picture by about 3 s is accepted, and "runs hidden code" now falls on the framing that shows the attachment |
| timing | m6: `ca_open` caption code and comment disagree | Applied. v1 keeps its caption as ca16's edit does; still check written in |
| timing | m7: 1:1 hook cuts the bubble | Moot with the bubble hidden; recorded, and the 1:1 window is re-centred on Chidi |
| timing | m8: the retake must cope with a hidden bubble | Applied. `visibility: hidden`; windows from the retake's `audio-start` marks |
| timing | m9: `t02n` windows | Applied. Listed under "Existing, reused" |
| timing | Chidi cast captions: timing fits | Applied. The four cues and offsets are in "Burned captions" |
| own | A three-line v22 caption covers the Attach field | v22's caption is two lines (21, 26); `build_b` is framed to clear it by 13 px |
| own | The To line cannot share a window with the Attach field | `build` split 10 and 4 beats; the one-shot version with the reserve line is written as the fallback |
