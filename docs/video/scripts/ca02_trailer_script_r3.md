# ca02 trailer script, round 3 (CV lures)

Status: script round 3, 27 Nov 2026. A standalone script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`). Not voiced, not captured, not rendered. Length 74.49 s. It replaces `ca02_trailer_script_r2.md`, which stays as the record of the earlier draft. Defaults in force until the owner answers: the fixed "The only..." line, spoken once over the close and shown on the card; "Also inside:" chips on the close card with no VO; caption size set in the edit layer; the episode's "authorised exercise" wording kept out of frame and logged under "Episode text changes requested".

**Thread (T3):** A job application arrives with a CV that will not show until you take one more step: you send one, then you are the recruiter who gets one.

**The episode's own image (T9):** the attachment being added to a job application, with the game's own line that it "only runs if she switches content on". The builder is this episode's picture; the research shot is 4.61 s, under T9's 6 s.

**First-half trick and defend-half item (T4):** first half, the learner attaches "CV (Word document)", which runs only if the recruiter switches content on (`ca02_cv_lures/scenario.json.erb`:900). Defend half, the item opened is Jordan Kerr's "Job application", a Word CV whose email says to click Enable Editing and Enable Content (`:318`). Same trick.

**The one lesson (T2):** narrator, v26: "A real CV just opens. One that wants an extra step is the trap." The episode says it at `ca02_cv_lures_defend/ink/fatima_begum.ink:25` and `ca02_cv_lures/scenario.json.erb`:425 and `:525`.

## What this round changes

1. The definition now says what the application is for: breaking into the firm, not getting hired.
2. The attack half says what the extra step does: it runs hidden code.
3. Over the defend item the narrator gives the email's reason to trust, and leaves the viewer to spot the tell before the buttons come up.
4. The lesson plays over footage (a genuine application, then the trap), not a card. Cards are now 21.75 s of 74.49 s, and the only card in the last 24 s is the close.
5. The Jordan Kerr email is framed to one sentence and the attachment label, so no whole message is readable.
6. v1 is the shared 5.112 s clip; the open is 9 beats and the close 14.
7. One new take pair records every inbox shot with the tally hidden. No existing inbox take is used.
8. The close card is scripted against `ca.only`, `ca.alsoInside` and `ca.stages`.

Rules followed: every S, T, M and W rule in `ca-trailer-rules.md`. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca02_trailer_r1.json`: PeaceFolk "Quietly Cinematic", start 29.82 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 91.02 bpm, period 0.6592 s, offset 0. Every shot is a whole number of beats.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 0.00–3.30 | 3.30 | hook | `t07_chidi_prompt` 5.90–9.20: the office; Chidi at his PC, his words in the game's speech bubble | The topic in eight words: a CV has come in | none | Chidi: "Got a CV in for the driver job." |
| 2 | 9 | 3.30–9.23 | 5.93 | open | `ca-open`: CV lures / Tarrowby Logistics | Brand and title | **v1** | none |
| 3 | 11 | 9.23–16.48 | 7.25 | define | `t10_inbox` list section: the recruitment inbox, seven unread applications, nothing opened, no tally | Says what a CV lure is, over a screen full of applications | **v20** | none |
| 4 | 5 | 16.48–19.78 | 3.30 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 5 | 7 | 19.78–24.39 | 4.61 | research | `t02_attack_run` 11.96–16.57: the careers page; the vacancy noted at 2.85 s | Where the attacker finds a job to apply for | **v3** | none |
| 6 | 14 | 24.39–33.62 | 9.23 | build | `t02_attack_run` 27.00–36.23: the application being written; the role fills at 0.67 s, the manager's name at 4.31 s, the attachment "CV (Word document)" at 7.35 s | The episode's own image: a CV that needs one more step | **v23**, **v22** | none |
| 7 | 6 | 33.62–37.57 | 3.96 | lands | `t02_attack_run` 36.25–40.20: Send at 1.12 s, then the result line "A Word CV is what she expects. Office blocks its macros by default, so it only runs if she switches content on" | The mechanism in the game's own words | **v5** | none |
| 8 | 5 | 37.57–40.87 | 3.30 | defend | Chapter card, blue: "Now you're the recruiter" | Seats flip | **v24** | none |
| 9 | 9 | 40.87–46.80 | 5.93 | item | `t10_inbox` item section: Jordan Kerr's "Job application", framed to the attachment label `CV_JKerr_protected.doc` and the one sentence that asks for the extra step. No buttons | The same trick, arriving, with its reason to trust | **v25** | none |
| 10 | 5 | 46.80–50.10 | 3.30 | choice | `t10_inbox` choice section: the same sentence with Trust, Report and Delete in frame; the pointer rests near Trust. Nothing pressed. No narrator (M9) | A choice a busy recruiter could get wrong | none | none |
| 11 | 10 | 50.10–56.69 | 6.59 | chidi_end | `t07_chidi_prompt` 11.40–17.99: Chidi at his PC, his words in the speech bubble | The trick, live, on a colleague's screen: a real question | none | Chidi: "Microsoft's blocked it. He's sent steps to get round it. Do I?" |
| 12 | 4 | 56.69–59.33 | 2.64 | lesson_a | `t10_inbox` real section: Tendai Shava's application, a PDF CV, nothing asked. No buttons | The lesson shown: a real one | **v26** (first sentence) | none |
| 13 | 9 | 59.33–65.26 | 5.93 | lesson_b | `t10_inbox` trap section: Jordan Kerr's email again, framed as `item`, from frames `item` did not use | The answer to Chidi: the extra step is the trap | **v26** (second sentence) | none |
| 14 | 14 | 65.26–74.49 | 9.23 | close | `ca-close`, two stages: "The only..." lines and "Also inside:" chips, then the plate at 6.70 s | The course claim, what else is inside, where to go | **v30**, **v31** | none |

Total 74.49 s = 113 beats x 0.6592 s (limit 75). Hook 3.30 s. Cards: open 5.93, attack 3.30, defend 3.30, close 9.23 = 21.75 s.

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 5.112 measured | open, 3.40 | 8.51 | cut 9.23 | 0.72 | pass | 1.8 | 5.53 | cached: copy `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` |
| v20 | CV lures: a job application built to break into your firm. | 11 | 1 | 6.27 | 5.75 | 6.27 | define, 9.43 | 15.70 | cut 16.48 | 0.78 | pass | 1.8 | 6.75 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack, 16.68 | 19.08 | cut 19.78 | 0.70 | pass | 2.1 | 2.80 | cached (`ca02/vo/Sulafat_v2/trim/v2.mp3`) |
| v3 | Their careers page names the job and the manager. | 9 | 0 | n/a | n/a | 4.056 measured | research, 19.98 | 24.04 | cut 24.39 | 0.35 | pass | 2.2 | 4.11 | cached (`v3.mp3`) |
| v23 | Apply for that job. | 4 | 0 | 2.28 | 1.98 | 2.28 | build, 24.59 | 26.87 | v22 at 27.37 | 0.50 | pass | 1.8 | 2.48 | **to voice** |
| v22 | Attach a CV. One more step runs its hidden code. | 10 | 1 | 5.70 | 5.25 | 5.70 | build, 27.37 | 33.07 | cut 33.62 | 0.55 | pass | 1.8 | 5.95 | **to voice** |
| v5 | Email it to Fatima, the recruiter. | 6 | 1 | n/a | n/a | 2.928 measured | lands, 33.82 | 36.75 | cut 37.57 | 0.83 | pass | 2.0 | 3.45 | cached (`v5.mp3`) |
| v24 | Now you're the recruiter. | 4 | 0 | 2.28 | 1.98 | 2.28 | defend, 37.77 | 40.05 | cut 40.87 | 0.82 | pass | 1.8 | 2.80 | **to voice** |
| v25 | Locked for privacy, it says. Two clicks open it. | 9 | 2 | 5.13 | 5.06 | 5.13 | item, 41.07 | 46.20 | cut 46.80 | 0.60 | pass | 1.8 | 5.43 | **to voice** |
| v26 | A real CV just opens. One that wants an extra step is the trap. | 14 | 1 | 7.98 | 7.23 | 7.98 | lesson_a, 56.89 | 64.87 | cut 65.26 | 0.39 | pass | 1.8 | 8.07 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.27 | close, 65.36 | 71.63 | v31 at 71.96 | 0.33 | pass | 1.8 | 6.30 | **to voice** (shared across the batch) |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 1.71 | close, 71.96 | 73.67 | cut 74.49 | 0.82 | pass | 1.8 | 2.23 | **to voice** (shared across the batch) |

12 narrator lines: 8 to voice (v20, v23, v22, v24, v25, v26, v30, v31), 4 from cache (v1, v2, v3, v5). The file at `ca02/vo/Sulafat_v2/trim/v1.mp3` is the old 4.704 s line ("Cyber Security training you play.") and is not used. The cached v4 ("Apply for the job you found.", 3.3 words a second, over the cap) and v4b ("Attach a CV that hides code.") are not used.

After voicing, measure each trimmed clip against "Max clip". **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Lines with under 0.50 s of gap on the governing read:

| id | Reserve wording | Words | Governs (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|
| v26 | A real CV just opens. An extra step is the trap. | 11 | 6.27 | 2.10 | "A real CV just opens.\nAn extra step is the trap." (21, 26) |
| v30 | none: the line is fixed for the batch | | | | See "v30 and v31" below |

**v26 across the cut.** v26 is one clip over `lesson_a` and `lesson_b`. On the rate read its first sentence ends at 59.17 s and the cut is at 59.33 s. After voicing, set the clip's start so the pause between the two sentences sits on the cut. The start may be anywhere from 56.79 s to (64.96 s minus the clip length).

**v30 and v31.** v30 starts 0.10 s into the card, as v1 does on the open. The stage split and v31 sit at 6.70 s into the card on the estimate. After voicing, move both to 0.50 s after v30's measured end (never later than 6.70 s); v31 must still end 0.30 s before the cut. Both lines are voiced once for the batch and reused. If v31 measures over 2.23 s and v30 does not come in short enough to cover it, report it; S4 allows the "The only..." line to open the trailer instead, and that is an owner decision.

No narrator line sits over a cast line or over the buttons (M9). Hook: Chidi's first line is heard at 6.16–8.47 in the take, so 0.26–2.57 s of a 3.30 s shot. `chidi_end`: his second line is heard at 11.53–17.07, so 0.13–5.67 s of 6.59, 0.92 s before the cut; the shot opens after the first bubble has gone (11.397) and ends before the second goes (18.125) and 2.5 s before Fatima's next line (20.51). `choice` is 3.30 s with no voice, under the 4 s limit in S1.

Where each line rests in the episode (T11); "att" is `scenarios/ca02_cv_lures/scenario.json.erb`:

- **v1**: W4, shared opening line.
- **v20**: nine words after the colon (T1). `ca02_cv_lures/ink/fatima_begum.ink:45`: "A CV that wants content switched on is after a foothold. If the file runs, the attacker is on an HR machine full of candidate records."
- **v2**: the learner writes and sends one application (att:820-840).
- **v3**: att:784: "Now hiring: Warehouse Operative (ref WHO-114), reporting to Warehouse Manager Colin Mather."
- **v23**: attacker's side, imperative (S2). "That job" is the one v3 has just named.
- **v22**: attacker's side, imperative (S2). att:900: "it only runs if she switches content on"; att:920: "any lure needs her to take one more step"; att:534: "That ran the attacker's code." Pattern level: no file type, method or wording.
- **v5**: attacker's side, imperative (S2). att:823-825, Fatima Begum, Recruitment Lead.
- **v24**: att:159: "You're covering Tarrowby's recruitment inbox while Fatima is in interviews."
- **v25**: att:318: "For my privacy the document is protected. When it opens, click Enable Editing and then Enable Content at the top of the page, and the CV will appear." Two buttons, two clicks.
- **v26**: the lesson (T2). `ca02_cv_lures_defend/ink/fatima_begum.ink:25`; att:425 ("A real CV just opens."); att:520 ("any second step before it will show, don't take it"). No "always" or "never". The genuine Word CV at att:383 "can be read without pressing" anything, so the lesson holds on the hard case.
- **v30**: the fixed S4 line, a claim about the course. This episode has an attack the learner builds and sends, so it is true of the episode too.
- **v31**: W3, exact string.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5). Narrator captions go in `vo[].caption` with `\n` (M7).

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13)
- v20: "CV lures: a job application\nbuilt to break into\nyour firm." (27, 19, 10)
- v2: "First, you play\nthe attacker." (15, 13)
- v3: "Their careers page names\nthe job and the manager." (24, 24)
- v23: "Apply for that job." (19)
- v22: "Attach a CV. One more step\nruns its hidden code." (26, 21)
- v5: "Email it to Fatima,\nthe recruiter." (19, 14)
- v24: "Now you're the recruiter." (25)
- v25: "Locked for privacy,\nit says.\nTwo clicks open it." (19, 8, 19)
- v26: "A real CV just opens.\nOne that wants an extra\nstep is the trap." (21, 23, 17)
- v30: `onCard: "hide"`; the card shows the same words through `ca.only`. The `.srt` keeps the cue.
- v31: `onCard: "hide"`; the plate shows the same words. The `.srt` keeps the cue.

**Cast lines.** In `hook` and `chidi_end` the game draws Chidi's words in a speech bubble above him, large and readable at the framing used, and no crop can lose it without losing him. The bubble is the one subtitle layer (the reasoning of M11): no burned caption on these two shots in any aspect, and the `.srt` keeps the cues. If the owner prefers burned captions (question 2), these are the lines, with `caption_breaks: true` and no `speaker` (M6), and the bubble then needs a patch:

- hook: "Got a CV in\nfor the driver job." (11, 19)
- chidi_end: "Microsoft's blocked it." (23) / "He's sent steps\nto get round it." (15, 16) / "Do I?" (5)

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "CV lures" (8) / "Tarrowby Logistics" (18) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now you're the recruiter" (24) |
| close | `ca-close`, staged | See below |

There is no lesson card.

**Close card** (`ca_close`, 9.229 s), using the props added in commit 6725cb75a:

| Prop | Value |
|---|---|
| `ca.name` | "CV lures" (8) |
| `ca.only` | ["The only security awareness", "training where you play", "the attacker first."] (27, 23, 19) |
| `ca.alsoInside` | ["Password-protected zips", "Fake sign-in links", "Real CVs that look risky"] (23, 18, 24) |
| `ca.stages` | `{ "split": 6.7 }` |
| `ca.tagline` | "Play the attack\nLearn to stop it" (15, 16): two lines in every aspect; with stages it shows in stage 2 only |
| `ca.cta` | "Learn on Hacktivity.co.uk" (25) |
| `ca.timing` | Set it. Without it the tagline time, which starts stage 1, scales to about 6.6 s on a card this long and the split lint fails. Stage 1 must be readable by 1.0 s: `tag` 1.0, the earlier steps before it. The edit picks the other values and checks a frame at 1.0 s |

Stage 1 (1.0–6.7 s, 5.7 s on screen): the "The only..." lines, the "Also inside:" label and the three chips, under v30. Stage 2 (6.7–9.23 s, 2.53 s): the tagline and the plate, under v31. Chips stack one to a line in 9:16 and 1:1. No VO mentions the chips (S5).

| Chip | Characters | In the episode |
|---|---|---|
| Password-protected zips | 23 | att:391-399, Ana Moraru's CV in a zip with the password in the email |
| Fake sign-in links | 18 | att:226-234, "You'll need to sign in with your Tarrowby account to see it." |
| Real CVs that look risky | 24 | att:356-383, Darius Petrauskas's genuine Word CV with an Enable Editing bar |

Corner chips (edit-list text, none is a panel name):

- hook, chidi_end: `TARROWBY LOGISTICS` (18)
- define: `CV LURES` (8)
- research: `THEIR CAREERS PAGE` (18)
- build: `YOUR JOB APPLICATION` (20)
- lands: `ONE MORE STEP` (13)
- item: `10:10 · JOB APPLICATION` (23)
- choice: `WHAT WOULD YOU DO?` (18)
- lesson_a: `A REAL CV` (9)
- lesson_b: `THE EXTRA STEP` (14)

Seat tabs: left `ATTACKER`, right `DEFENDER`. Both are true here: the learner builds and sends the attack (S3).

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. No push-ins, no animated scale. Centres are whole source pixels; "from marks" means the take logs the box and the edit rounds to a whole pixel. At every allowed 9:16 scale the window is taller than the 1080 px source, so 9:16 cannot crop anything out vertically: what must not show there is hidden in the take or patched.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, chidi_end (`t07_chidi_prompt`) | zoom 2, centre 768, 570 px | zoom 1.125, centre 600, 560 px | zoom 2, as 16:9 | Room shot. Both shots share one crop. The bubble (about x 360–815, y 415–540 in the take) must be whole in every aspect |
| define (`t10`; `t10n`) | zoom 2, centre 800, 360 px: window x 320–1280, y 90–630 | zoom 1.125 on `t10n` | zoom 2 on `t10n`, centre from `list-box` | The tab strip (y 74) is above the 16:9 window. The tally is hidden in the take |
| research (`t02`; `t02n` 11.91–16.52) | zoom 2, centre 850, 420 px | zoom 1.125 on `t02n`, cy 480 px | zoom 2 on `t02n`, cy 400 px | As round 1 |
| build (`t02`; `t02n`, same events) | zoom 2, centre 960, 400 px: window y 130–670 | zoom 1.125 on `t02n`, with a flat patch over the "Red flags" block | zoom 2 on `t02n`, cy 400 px | The "Red flags" block and its counter sit at y 722–812 in `t02`, below the 16:9 and 1:1 windows. 9:16 shows the full height, so it takes a patch in the panel colour; box from a frame of `t02n` |
| lands (`t02`; `t02n`, same events) | zoom 2, centre 960, 270 px: window x 480–1440, y 0–540 | zoom 1.125 on `t02n` | zoom 2 on `t02n`, centre on the result line | The result line runs x 550–1388 in `t02`; round 2's centre (780) cut it off at 1260. Patch the tick column (about x 528–545, y 105–178) so no verdict mark shows |
| item, lesson_b (`t10`; `t10n`) | zoom 3, centre from `label-box` and `ask-box` | zoom 1.125 on `t10n` | zoom 2 on `t10n` | Kept: the attachment label and the one instruction sentence. Everything else in the email is out by crop where the window allows and by flat patches in the panel colour elsewhere, boxes from `line-boxes`. 9:16 needs the header rows patched as well |
| choice (`t10`; `t10n`) | zoom 3, centre from `ask-box` and `buttons-box` | zoom 1.125 on `t10n` | zoom 2 on `t10n` | The sentence and the three buttons in one window; same patches as `item` |
| lesson_a (`t10`; `t10n`) | zoom 3, centre from `real-card-box` (about 1116, 350 px) | zoom 1.125 on `t10n` | zoom 2 on `t10n` | The whole genuine email may show: it is not a lure |

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take hides any tally, shows no score, grade or debrief page, rests no cursor on an option unless the shot says so, and keeps the episode brief and any text reading "Authorised exercise" or "red team" out of the recorded panel. Record with `window.__test.throttleFps(20)` as the existing takes do.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t07_chidi_prompt` | hook | 5.90–9.20 | first line heard 6.157–8.466 |
| `t07_chidi_prompt` | chidi_end | 11.40–17.99 | first bubble gone 11.397; second line heard 11.528–17.066; bubble gone 18.125; Fatima's line 20.508 |
| `t02_attack_run`, `t02n` | research | 11.96–16.57 | careers page opens 12.50, vacancy noted 14.805, browser closes 18.13 |
| `t02_attack_run`, `t02n` | build | 27.00–36.23 | compose from 21.61, role 27.671, manager 31.307, attachment 34.348, builder filled 35.45 |
| `t02_attack_run`, `t02n` | lands | 36.25–40.20 | send 37.365, landed 37.397, reply 43.705 (after the window) |

`t07_chidi_prompt` needs no re-record for where staff stand at the drinks machine: Zainab's thirst need fires at 4.20 s and she is seated again by 5.28 s, before either window, and nobody uses a machine in them. Check one frame of each window against the current build before the edit. For `t02n`, find the same events in its own marks; the windows above are `t02` times.

Not used: `t05_inbox_list_runA`, `t05_inbox_list_runB` and `t05n_inbox_narrow` (all three show "0 of 7 sorted", and the two card windows show the buttons), `t04_fatima_flip`, `t07_zainab_hook`, `t09_zainab_drinks`.

### New take: `t10_inbox` and `t10n_inbox_narrow`

One take pair gives every inbox shot, so the unread dots stay in step with the film. Entry as `t05_inbox_list_runB` (copy its script); `t10n` uses the bezel of `t05n`. Throughout: the "0 of 7 sorted" line hidden with `visibility: hidden` (not `display: none`, which moves the list); no row focused or highlighted in the list section (blur after the panel opens; frame check row 1); the verdict row (Trust, Report, Delete) hidden with `visibility: hidden` in every section but `choice`. Press no verdict; tick no "what you noticed" box.

| Section | Action | Hold | Feeds | Needs |
|---|---|---|---|---|
| list | Inbox open, nothing selected, pointer off the panel | 9.0 s | define (7.25 s) | seven unread rows, static |
| item | Click row 4, Jordan Kerr, "Job application"; pointer off the panel | 7.0 s | item (5.93 s) | verdict row hidden |
| choice | Show the verdict row; rest the pointer just left of Trust | 4.5 s | choice (3.30 s) | nothing pressed |
| real | Hide the verdict row; pointer off; click row 3, Tendai Shava (`Tendai_Shava_CV.pdf`) | 4.0 s | lesson_a (2.64 s), from 0.10 s after the card is up | verdict row hidden |
| trap | Click row 4 again; pointer off the panel | 7.0 s | lesson_b (5.93 s) | verdict row hidden; fresh frames |

Marks: `list`, `list-box`, `row_boxes`, `click-item`, `card-open`, `card-box`, `label-box`, `line-boxes` (one box per body line), `ask-box` (the two lines of the instruction sentence), `buttons-on`, `buttons-box`, `pointer-rest`, `click-real`, `real-card-open`, `real-card-box`, `click-trap`, `trap-card-open`, `end`, and a `frame:` mark for each section.

## Notes for the edit

- The hook and the end are two lines from one moment in one take. Use the two windows as given; do not run them together.
- `lands` shows the game's own result line, the mechanism, which S7 allows. "Macros" is readable in it; v22 has said "hidden code" just before, which is its plain gloss. The panel header and the first two result lines are in the window too; frame check that no count or score sits beside them.
- `item` shows the attachment label and the one sentence that asks for the extra step. The rest of the email stays out of frame, so no whole message is readable.
- `choice` is silent by rule M9. Keep the music up.
- `lesson_a` to `lesson_b` is a hard cut on the beat, with v26 running across it.
- Chidi's "He's sent steps to get round it." is the same trick as `item`. The narrator answers him; the trailer never shows his choice. In the episode his CV comes from a second attacker (att:529), and the trailer does not say otherwise.
- Never on screen: a score, tally, grade or debrief page; the "Red flags" counter; the episode brief; the seeded "Authorised exercise" email; Fatima's welcome line.

## Owner questions

Defaults apply if there is no answer.

1. **How much of the Jordan Kerr email may show?** (a) The attachment label and the one sentence "For my privacy the document is protected. When it opens, click Enable Editing and then Enable Content at the top of the page, and the CV will appear."; the rest cropped or patched. (b) The whole five-line email, as round 2. (c) No email text, only the list row and the attachment label. Default: (a).
2. **Chidi's lines: speech bubble only, or burned captions too?** The bubble is readable in every aspect. Default: bubble only.
3. **"One more step" or "one more click" in v22?** The next half says "Two clicks open it" and the lesson says "extra step". Default: step.
4. **The "The only..." line on the close card as well as spoken?** Default: yes, with the burned caption hidden over it.

Taken as settled from the round 2 review: the new definition, Chidi as hook and ending, the buttons kept over Jordan Kerr's email, the lesson over footage, and the three chips.

## Episode text changes requested

No scenario or ink file is edited by this script. Rows 1 to 3 are wording the trailer keeps out of frame; rows 4 and 5 are notes.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | att:5 and `:507`; `_defend/scenario.json.erb:414` | "You're on an authorised exercise at Tarrowby Logistics ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the attacker: ..." | Logged, open |
| 2 | att:476, `:724-725`; `_defend:401` | `scopeNote` and the seeded email "Authorised exercise: Tarrowby Logistics" | As row 1. Kept out of every window | Logged, open |
| 3 | `ink/fatima_begum.ink:57` and `:55` | "Welcome to the Tarrowby exercise."; "take the other seat at the kiosk" | As row 1; neither line is used | Logged, open |
| 4 | att:1144 and `:1151` (Chidi's lines) | He says "the driver job"; the application built on screen is for Warehouse Operative | No change asked. The trailer adds no line to explain | Note only |
| 5 | The application builder | The field label "Pretext" is readable in the `build` window (about y 271 in `t02`) | A plain label, for example "Opening line", would suit W5. Not blocking | Note only |

## R2 dispositions

| Review | Finding | Disposition |
|---|---|---|
| sell | M1: the definition can be heard as CV fraud | Fixed. v20 is the reviewer's line, "CV lures: a job application built to break into your firm."; same count and gate, re-gated at the new times |
| sell | M2: nothing says what the click does | Fixed, with one word changed. v23 is "Apply for that job."; v22 is "Attach a CV. One more step runs its hidden code." "Step" replaces the reviewer's "click" so it agrees with "Two clicks" in v25 and "extra step" in v26 (question 3). The `lands` chip follows |
| sell | M3: the choice is not hard as staged | Fixed. v25 is the reviewer's line, "Locked for privacy, it says. Two clicks open it." The pointer still rests near Trust |
| sell | M4: the lesson plays over a card | Fixed. `lesson_a` (a genuine application) and `lesson_b` (the trap) replace the card; v26 is one clip across the cut. The split is 4 and 9 beats, not the reviewer's 5 and 8, so the cut falls in the pause after "opens." The existing genuine-PDF takes show the tally and the buttons, so both shots come from the new take |
| sell | M5: `item` holds a whole lure email | Fixed by default (a), and put to the owner as question 1. A crop alone cannot do it: the header rows and two body lines sit between the label and the sentence, and 9:16 cannot crop vertically. So crop plus flat patches from `line-boxes` |
| sell | m1: the hook has no stake until the definition | Agreed, kept. The new v20 lands straight after the brand card |
| sell | m2: "macros" readable in `lands` | Agreed. v22 now glosses it; noted for the edit |
| sell | m3: three jobs and two attacks read as one story | Agreed, left. Row 4 of the episode table; no explaining line added |
| timing | M-1: cached v1 is the wrong line; the right clip fails its gate | Fixed. v1 is the 5.112 s clip from `ca16/vo/Sulafat_v2/trim/v1.mp3`; `open` is 9 beats (gap 0.72 s), `close` 14. Total still 113 beats, 74.49 s. With the close a beat shorter, v30 starts 0.10 s in and the split is at 6.70 s, which gives v31 a 2.23 s maximum |
| timing | M-2: `define` shows the tally | Fixed. `define` comes from the new take's 9.0 s list section with the tally hidden. The runA and `t05n` windows are gone |
| timing | M-3: the edit layer cannot build the close card | Fixed in the edit layer (commit 6725cb75a) and scripted against it: `ca.only`, `ca.alsoInside`, `ca.stages`, a two-line tagline, `ca.timing` set, and v30 and v31 with `onCard: "hide"` because the card shows the same words |
| timing | m-1: the first bubble overlaps the start of `chidi_end` | Fixed. Window 11.40–17.99 |
| timing | m-2: bubbles and burned captions double the words | Fixed. Bubble only on both cast shots; question 2 offers the other way |
| timing | m-3: the stand re-record is not needed | Agreed. Flag dropped, one frame check kept |
| timing | m-4: red-flags counter in the build window | Fixed. It is below the 16:9 and 1:1 windows (y 722–812); 9:16 takes a patch; added to "Never on screen" |
| timing | Note: zoom 3 for `item`; record `buttons-box` | Applied |
| timing | Note: lesson card reveal at 3.2 s | Not applicable: the card is gone |
| own | `lands` 16:9 centre cut the result line off at x 1260 | Fixed. Centre 960, 270 px; tick column patched |
| own | `build` window moved 0.6 s later | The role fills under v23 and the attachment appears while v22 is still speaking; `lands` moves to 36.25–40.20 so no frame is used twice |
