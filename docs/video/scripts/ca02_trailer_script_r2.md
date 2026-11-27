# ca02 trailer script, round 2, rev R1 (CV lures)

Status: script round 2, rev R1, 27 Nov 2026. A standalone re-script under the CA trailer house rules (`docs/video/recipes/ca-trailer-rules.md`). Not voiced, not captured, not rendered. Length 74.49 s. Replaces `ca02_trailer_script.md` (round 1 after review, voiced 23 Nov, 72.5 s; edit lists `ca02_trailer_r1.json` and `_r1_narrow.json`), which stays as the record of the earlier cut. Defaults in force until the owner answers: the fixed "The only..." line, spoken once, late; a text-only "Also inside:" row with no VO; caption size set in the edit layer; the episode's "authorised exercise" wording kept out of frame and logged under "Episode text changes requested".

**Thread (T3):** A job application arrives with a CV that will not show until you take one more step: you send one, then you are the recruiter who gets one.

**The episode's own image (T9):** the attachment being added to a job application, with the game's own line that it "only runs if she switches content on". The builder is this episode's picture; the research shot is 4.61 s, under T9's 6 s.

**First-half trick and defend-half item (T4):** first half, the learner attaches "CV (Word document)", which runs only if the recruiter switches content on (`ca02_cv_lures/scenario.json.erb`:702-713, `:900`). Defend half, the item opened is Jordan Kerr's "Job application", a Word CV whose email says to click Enable Editing and Enable Content (`ca02_cv_lures/scenario.json.erb`:318). Same trick.

**The one lesson (T2):** narrator, v26: "A real CV just opens. One that wants an extra step is the trap." The episode says it at `ca02_cv_lures_defend/ink/fatima_begum.ink:25` ("A real CV just opens. One that wants content switched on ... is the one to report.") and `ca02_cv_lures/scenario.json.erb`:524-525.

## What this round changes

1. States the lesson (T2), once, as the answer to Chidi's question.
2. Ends on a real question and answers it (T7): Chidi's "Microsoft's blocked it. He's sent steps to get round it. Do I?" The hook is his earlier line from the same moment, so the trailer opens and closes on one small story.
3. Defines "CV lures" in nine words over the inbox of applications (T1).
4. Drops "Some are real. Some are traps.", "Which would you open?", "Then, at the next desk." and Fatima's line with "the other seat at the kiosk" (T8).
5. Opens the defend half on the same trick that was built (T4): a CV that wants content switched on. Round 1 opened a genuine PDF.
6. Breaks every cast caption at 28 (M5), re-gates every line at 0.57 s a word with reserves (M3, M4), and removes the 0.84375 scale on the dropped drinks shot (M1).
7. Adds the "The only..." line (S4) and the "Also inside:" row (S5).

Rules followed: `docs/video/recipes/ca-trailer-rules.md`, every S, T, M and W rule; the R1 reviews beside this file go down the checks one by one. This script forbids nothing about saying the lesson (W7).

Music: as `tools/video/edits/ca02_trailer_r1.json`: PeaceFolk "Quietly Cinematic", start 29.82 s, gain -5 dB, fade out 2.5 s, duck -10 dB, 91.02 bpm, period 0.6592 s, offset 0. Only the lengths change. Cuts are on the beat grid: every shot is a whole number of beats of 0.6592 s.

## Beat table

| # | Beats | Time (s) | Dur | Shot | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 0.00–3.30 | 3.30 | hook | `t07_chidi_prompt` 5.90–9.20 (NS): the office; Chidi at his PC. Burned caption, no speaker name | The topic in five words: a CV has come in | none | Chidi: "Got a CV in for the driver job." |
| 2 | 8 | 3.30–8.57 | 5.27 | open | `ca-open`: CV lures / Tarrowby Logistics | Brand and title | **v1** | none |
| 3 | 11 | 8.57–15.82 | 7.25 | define | `t05_inbox_list_runA` 5.91–13.16: the recruitment inbox, seven unread applications, nothing opened. Chip carries the name | Says what a CV lure is, over a screen full of applications | **v20** | none |
| 4 | 5 | 15.82–19.12 | 3.30 | attack | Chapter card, red: "You play the attacker" | Hands the viewer the attacker's job | **v2** | none |
| 5 | 7 | 19.12–23.73 | 4.61 | research | `t02_attack_run` 11.96–16.57: the careers page; the vacancy noted at 2.8 s | Where the attacker finds a job to apply for | **v3** | none |
| 6 | 14 | 23.73–32.96 | 9.23 | build | `t02_attack_run` 26.40–35.63: the application being written; the role fills at 1.3 s, the manager's name at 4.9 s, the attachment "CV (Word document)" at 7.95 s | The episode's own image: a CV that needs one more click | **v23**, **v22** | none |
| 7 | 6 | 32.96–36.91 | 3.96 | lands | `t02_attack_run` 36.10–40.05: Send, then the result line "A Word CV is what she expects. Office blocks its macros by default, so it only runs if she switches content on" | The mechanism in the game's own words: one more click | **v5** | none |
| 8 | 5 | 36.91–40.21 | 3.30 | defend | Chapter card, blue: "Now you're the recruiter" | Seats flip | **v24** | none |
| 9 | 9 | 40.21–46.14 | 5.93 | item | New take `t10_enable_item`: Jordan Kerr's "Job application", attachment `CV_JKerr_protected.doc`, cropped to sender, subject and body. Buttons out of frame | The same trick, arriving | **v25** | none |
| 10 | 5 | 46.14–49.44 | 3.30 | choice | `t10_enable_item`: the same email with Trust, Report and Delete in frame; the pointer rests near Trust. Nothing pressed. No narrator (M9) | A choice a busy recruiter could get wrong | none | none |
| 11 | 10 | 49.44–56.03 | 6.59 | chidi_end | `t07_chidi_prompt` 11.30–17.89 (NS): Chidi at his PC. Three timed captions | The trick, live, on a colleague's screen: a real question | none | Chidi: "Microsoft's blocked it. He's sent steps to get round it. Do I?" |
| 12 | 13 | 56.03–64.60 | 8.57 | lesson | Chapter card, blue: "A real CV just opens", then a second line "An extra step is the trap" on at 3.6 s | The answer to Chidi, and the one lesson | **v26** | none |
| 13 | 15 | 64.60–74.49 | 9.89 | close | `ca-close`: CV lures / "Also inside:" row on at 0.6 s / plate on at 6.8 s | The course claim, what else is inside, where to go | **v30**, **v31** | none |

Total 74.49 s = 113 beats x 0.6592 s. Hook 3.30 s (limit 5.0).

## VO table

Voice: Sulafat, ca15 style. Rate read = words x 0.57 s. Stops read = words x 0.495 s + 0.3 s for each internal stop. The longer governs (M3); a voiced clip uses its measured length. Gap = time from the governing end to the next line or the cut; it passes at 0.30 s or more. Max clip = the longest trimmed clip that still leaves 0.30 s.

| id | Text | Words | Stops | Rate read (s) | Stops read (s) | Governs (s) | Shot, start (s) | End (s) | Next line or cut (s) | Gap (s) | Gate | Words/s | Max clip (s) | State |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 | 1 | n/a | n/a | 4.704 measured | open, 3.40 | 8.10 | cut 8.57 | 0.47 | pass | 1.9 | 4.87 | voiced (`ca02/vo/Sulafat_v2/trim/v1.mp3`) |
| v20 | CV lures: fake job applications sent to get into a firm. | 11 | 1 | 6.27 | 5.75 | 6.270  | define, 8.77 | 15.04 | cut 15.82 | 0.78 | pass | 1.8 | 6.75 | **to voice** |
| v2 | First, you play the attacker. | 5 | 1 | n/a | n/a | 2.400 measured | attack, 16.02 | 18.42 | cut 19.12 | 0.70 | pass | 2.1 | 2.80 | voiced (`v2.mp3`) |
| v3 | Their careers page names the job and the manager. | 9 | 0 | n/a | n/a | 4.056 measured | research, 19.32 | 23.37 | cut 23.73 | 0.36 | pass | 2.2 | 4.11 | voiced (`v3.mp3`) |
| v23 | Apply for the job they posted. | 6 | 0 | 3.42 | 2.97 | 3.420  | build, 23.93 | 27.35 | v22 at 27.73 | 0.38 | pass | 1.8 | 3.50 | **to voice** |
| v22 | Attach a CV that needs one more click. | 8 | 0 | 4.56 | 3.96 | 4.560  | build, 27.73 | 32.29 | cut 32.96 | 0.67 | pass | 1.8 | 4.93 | **to voice** |
| v5 | Email it to Fatima, the recruiter. | 6 | 1 | n/a | n/a | 2.928 measured | lands, 33.16 | 36.09 | cut 36.91 | 0.83 | pass | 2.0 | 3.45 | voiced (`v5.mp3`) |
| v24 | Now you're the recruiter. | 4 | 0 | 2.28 | 1.98 | 2.280  | defend, 37.12 | 39.40 | cut 40.21 | 0.82 | pass | 1.8 | 2.80 | **to voice** |
| v25 | This CV stays blank until you switch something on. | 9 | 0 | 5.13 | 4.46 | 5.130  | item, 40.41 | 45.54 | cut 46.14 | 0.60 | pass | 1.8 | 5.43 | **to voice** |
| v26 | A real CV just opens. One that wants an extra step is the trap. | 14 | 1 | 7.98 | 7.23 | 7.980  | lesson, 56.23 | 64.21 | cut 64.60 | 0.39 | pass | 1.8 | 8.07 | **to voice** |
| v30 | The only security awareness training where you play the attacker first. | 11 | 0 | 6.27 | 5.45 | 6.270  | close, 64.80 | 71.07 | v31 at 71.60 | 0.53 | pass | 1.8 | 6.50 | **to voice** |
| v31 | Learn on Hacktivity.co.uk. | 3 | 0 | 1.71 | 1.48 | 1.710  | close, 71.60 | 73.31 | cut 74.49 | 1.18 | pass | 1.8 | 2.59 | **to voice** |

12 narrator lines: 8 to voice, 4 reused from cache. v20, v22, v23, v24, v25 and v26 are new ids. The cached v4 ("Apply for the job you found.", 6 words in 1.800 s) runs at 3.3 words a second, over the 3.0 cap in M3, so v23 replaces it. The old v1b, v1c, v4, v4b ("Attach a CV that hides code."), v8a, v8b, v10, v10b and v11 clips are not used. v30 and v31 are shared with ca01 and ca06 and voiced once.

After voicing, measure each trimmed clip against "Max clip". **A clip over its maximum is swapped for its reserve line; it is never trimmed, sped up or given time from a neighbour (M4).** Lines with under 0.50 s of gap on the governing read have a reserve written now:

| id | Reserve wording | Words | Governs (s) | Gap with reserve (s) | Caption (counts) |
|---|---|---|---|---|---|
| v26 | A real CV just opens. An extra step is the trap. | 11 | 6.27 | 2.10 | "A real CV just opens.\nAn extra step is the trap." (21, 26) |
| v23 | Apply for that job. | 4 | 2.28 | 1.52 | "Apply for that job." (19) |

No narrator line sits over a cast line (M9). Hook: Chidi's bark 1 speech is 6.16–8.47 in the take; with the in at 5.90 it runs 0.26–2.57 s of a 3.30 s shot, 0.73 s before the cut. `chidi_end`: bark 2 audio is 11.53–17.07; with the in at 11.30 it runs 0.23–5.77 s of 6.59, 0.82 s before the cut, and the out (17.89) is 2.6 s before Fatima's next bark at 20.52. The `choice` shot is 3.30 s with no voice, under the 4 s limit in S1.

Where each line rests in the episode (T11); paths under `scenarios/`:

- **v1**: W4, shared opening line.
- **v20**: the definition is the nine words after the colon (T1). `ca02_cv_lures/ink/fatima_begum.ink:45`: "A CV that wants content switched on is after a foothold. If the file runs, the attacker is on an HR machine full of candidate records."
- **v2**: the learner writes and sends one application (`ca02_cv_lures/scenario.json.erb`:820-840).
- **v3**: `ca02_cv_lures/scenario.json.erb`:782-785: "Now hiring: Warehouse Operative (ref WHO-114), reporting to Warehouse Manager Colin Mather."
- **v23**: attacker's side, imperative (S2). `ca02_cv_lures/scenario.json.erb`:638, the application template.
- **v22**: attacker's side, imperative (S2). `ca02_cv_lures/scenario.json.erb`:900: "Office blocks its macros by default, so it only runs if she switches content on"; hint at `:918-922`: "any lure needs her to take one more step".
- **v5**: attacker's side, imperative (S2). `ca02_cv_lures/scenario.json.erb`:820-825, Fatima Begum, Recruitment Lead.
- **v24**: `:159`: "You're covering Tarrowby's recruitment inbox while Fatima is in interviews."
- **v25**: `ca02_cv_lures/scenario.json.erb`:335: "The CV stays blank until you switch content on, and the email tells you how"; body at `:318`.
- **v26**: the lesson (T2). `ca02_cv_lures_defend/ink/fatima_begum.ink:25`; `ca02_cv_lures/scenario.json.erb`:425 ("A real CV just opens."), `:520` ("any second step before it will show, don't take it"). No "always" or "never".
- **v30**: the batch's fixed S4 line (`ca-trailer-rules.md` S4 and the brief's default). It is a claim about the course. All three episodes here have an attack the learner builds and sends, so it is also true of the episode. Same text in every trailer of the batch: voice it once and reuse the cached clip.
- **v31**: W3, exact string. Same text across the batch: voice once, reuse. Expect the address to read long (ca16 measured an address line 0.48 s over its estimate); the max clip column allows for it.

## Burned captions

Every caption line is at most 28 characters in every aspect (M5). Narrator captions go in `vo[].caption` with `\n` (M7). Cast-line shots take `"caption_breaks": true`, `\n` in `lines[].text` and no `speaker` (M6). The pixel size of "small" is set in the edit layer, not here.

- v1: "Hacktivity Cyber Aware:\nSecurity awareness training\nyou can play." (23, 27, 13)
- v20: "CV lures: fake job\napplications sent\nto get into a firm." (18, 17, 19)
- v2: "First, you play\nthe attacker." (15, 13)
- v3: "Their careers page names\nthe job and the manager." (24, 24)
- v23: "Apply for the job\nthey posted." (17, 12)
- v22: "Attach a CV that needs\none more click." (22, 15)
- v5: "Email it to Fatima,\nthe recruiter." (19, 14)
- v24: "Now you're the recruiter." (25)
- v25: "This CV stays blank\nuntil you switch\nsomething on." (19, 16, 13)
- v26: "A real CV just opens.\nOne that wants an extra\nstep is the trap." (21, 23, 17)
- v30: "The only security awareness\ntraining where you play\nthe attacker first." (27, 23, 19)
- v31: "Learn on Hacktivity.co.uk." (26)
- hook (cast): "Got a CV in\nfor the driver job." (11, 19)
- chidi_end (cast): "Microsoft's blocked it." (23)
- chidi_end (cast): "He's sent steps\nto get round it." (15, 16)
- chidi_end (cast): "Do I?" (5)

## Cards and chips

| Shot | Style | Text (characters) |
|---|---|---|
| open | `ca-open` | "CV lures" (8) / "Tarrowby Logistics" (18) |
| attack | `ca` chapter, `"chapter": "attack"` (red), title only | "You play the attacker" (21) |
| defend | `ca` chapter, `"chapter": "defend"` (blue), title only | "Now you're the recruiter" (24) |
| lesson | `ca` chapter, defend colour, `"reveal": { "at": [3.6] }` | "A real CV just opens" (20) / "An extra step is the trap" (25) |
| close | `ca-close`, tagline on two lines | "CV lures" (8) / "Play the attack" (15) / "Learn to stop it" (16) / "Also inside:" (12) / "Learn on Hacktivity.co.uk" (25) |

**"Also inside:" row (S5, default form).** A text layer on the close card, on at 0.6 s, text only, never spoken and never burned into a take. In 9:16 the chips stack one to a line.

| Chip | Characters | In the episode |
|---|---|---|
| Password-protected zips | 23 | `ca02_cv_lures/scenario.json.erb`:391-399, Ana Moraru's CV in a zip with the password in the email (confirmed) |
| Fake sign-in links | 18 | `ca02_cv_lures/scenario.json.erb`:226-234, "You'll need to sign in with your Tarrowby account to see it." (confirmed) |
| Real CVs that look risky | 24 | `ca02_cv_lures/scenario.json.erb`:356-383, Darius Petrauskas's genuine Word CV with an Enable Editing bar (confirmed at `:383`) |

Corner chips (edit-list text, none is a panel name):

- hook, chidi_end: `TARROWBY LOGISTICS` (18)
- define: `CV LURES` (8)
- research: `THEIR CAREERS PAGE` (18)
- build: `YOUR JOB APPLICATION` (20)
- lands: `ONE MORE CLICK` (14)
- item: `10:10 · JOB APPLICATION` (23)
- choice: `WHAT WOULD YOU DO?` (18)

Seat tabs: left `ATTACKER`, right `DEFENDER`. All three half labels are true here: the learner builds and sends the attack (S3). The lesson card's two lines are the narrator's own words, cut down; the narrator says them as they appear (S1). Its second line comes on at 3.6 s, as the voice reaches "One that wants", and has 4.97 s on screen. The rules doc's third candidate chip, "Researching the recruiter", is in the cut already, so it gives way to the genuine CV that looks like a trap.

## Framing per aspect

Whole-multiple scales only (M1): 16:9 and 1:1 at 1, 2 or 3; 9:16 at 0.5625, 1.125 or 1.6875. No push-ins, no animated scale. Centres are whole source pixels; where a centre is "from marks" the take logs the box and the edit rounds to a whole pixel.

| Shot | 16:9 | 9:16 | 1:1 | Note |
|---|---|---|---|---|
| hook, chidi_end (`t07_chidi_prompt`) | zoom 2, cx 0.4 cy 0.52778 (768, 570 px), as r1 | zoom 1.125, cx 0.3125 cy 0.51852 | zoom 2, as 16:9 | Room shot, not a chat view. Both shots share one crop so the bookend reads as one place. Check the two-line caption box clears Chidi's screen |
| define (`t05_inbox_list_runA`; narrow `t05n` 5.57–12.82 if the list is static there) | zoom 2, cx 0.41667 cy 0.33333 (800, 360 px) | zoom 0.5625 on runA, or 1.125 on `t05n` | zoom 1 | As r1's topic shot. The tally must be out of the window; if it is not, patch as ca16 did or use `t10`'s list hold |
| research (`t02`; `t02n` 11.91–16.52) | zoom 2, cx 0.44271 cy 0.38889 (850, 420 px) | zoom 1.125 on `t02n`, cy 0.44444 | zoom 2 on `t02n`, cy 0.37037 | As r1 and r1_narrow |
| build (`t02`; `t02n` 26.28–35.51) | zoom 2, cx 0.5 cy 0.37037 (960, 400 px) | zoom 1.125 on `t02n` | zoom 2 on `t02n` | As r1. Keep the mail list's "Authorised exercise: Tarrowby Logistics" row out of the window |
| lands (`t02`; `t02n` 35.96–39.91) | zoom 2, cx 0.40625 cy 0.25 (780, 270 px) | zoom 0.5625 on `t02n` | zoom 1 on `t02n` | As r1 and r1_narrow. The result line must be readable in 16:9; in 9:16 the caption carries it |
| item, choice (`t10`, `t10n`) | zoom 2, centre from the `card-box` mark | zoom 1.125 on `t10n` | zoom 2 on `t10n`, or 1 if the card is over 540 px tall | `choice` moves the centre down to take in the three buttons |

## Takes

Marks lag the screen in these takes; `frame:` marks and frame grabs decide every window. Every new take hides any tally ("0 of N sorted"), shows no score, grade or debrief page, rests no cursor on an option unless the shot says so, and keeps the episode brief and any text reading "Authorised exercise" or "red team" out of the recorded panel area used by the shot. Record with `window.__test.throttleFps(20)` as the existing takes do. **Needs-stand check:** takes marked NS were recorded before the fix that changed where an NPC stands at a coffee machine, water cooler or drinks machine. Compare one frame of each NS window with the current build before the edit; if a background NPC stands somewhere else now, re-record that take so every shot of the room matches.

### Existing, reused

| Take | Shot | Window (trimmed s) | Evidence |
|---|---|---|---|
| `t07_chidi_prompt` (NS) | hook | 5.90–9.20 | bark 1 speech 6.16–8.47. Chidi and Zainab both have the thirst need and use the drinks machine in this room |
| `t07_chidi_prompt` (NS) | chidi_end | 11.30–17.89 | bark 2 audio 11.53–17.07; Fatima's bark 3 at 20.52 |
| `t05_inbox_list_runA` | define | 5.91–13.16 | list up at 5.77, static to 13.27; seven unread rows. The out is 0.11 s before the take's end |
| `t02_attack_run`, `t02n` | research | 11.96–16.57 | careers page opens 12.50, vacancy noted 14.80, browser closes 18.13 |
| `t02_attack_run`, `t02n` | build | 26.40–35.63 | compose from 21.61, role slot 27.67, manager slot 31.31, ask 32.93, attachment 34.35, builder filled 35.45 |
| `t02_attack_run`, `t02n` | lands | 36.10–40.05 | send 37.37, landed 37.40; the reply arrives at 43.70, after the window |

Cached VO reused: v1, v2, v3, v5 in `~/video-takes-local/ca02/vo/Sulafat_v2/trim/`.

Not used: `t04_fatima_flip` (her line says "the other seat at the kiosk"), `t05_inbox_list_runB` and `t05n` card windows (they open a genuine PDF), `t07_zainab_hook` (NS), `t09_zainab_drinks` (NS; ran at 0.84375 in 9:16, which M1 forbids).

### New takes

| Take | Entry state | What it records | Marks |
|---|---|---|---|
| `t10_enable_item` and `t10n_enable_item_narrow` (bezel as `t05n`) | As `t05_inbox_list_runB` (copy its script; same entry) | List held 1.5 s; click row 4, Jordan Kerr, "Job application"; hold the open card 7.0 s with the pointer off the panel; then rest the pointer just left of Trust and hold 4.5 s. Press nothing; tick no "what you noticed" box. Hide the tally with `visibility: hidden` | `list`, `row_boxes`, `click-enable`, `card-open`, `card-box`, `body-box`, `buttons-box`, `pointer-rest`, `end` |

## Notes for the edit

- The hook and the end are two barks from one moment in one take. Use the two windows as given; do not run them together.
- `lands` shows the game's own result line. It is the mechanism (one more click) and is allowed under S7. The line starts with a tick mark in the game (`scenario.json.erb:900`); crop or patch the tick so no verdict mark is on screen, and keep any count or score beside it out of the window.
- `item` shows the body of Jordan Kerr's email. It is two sentences and stays at pattern level (no file, no working instructions beyond the names of two Word buttons).
- `choice` is silent by rule M9. Keep the music up.
- `lesson`: the card's second line comes on at 3.6 s. Suppress the burned caption on the card, which shows the same words, and keep the `.srt` cue.
- Chidi's "He's sent steps to get round it." is the same trick as `item`. The narrator answers him; the trailer never shows his choice.
- Close card: title at 0, "Also inside:" row at 0.6 s, plate at 6.8 s with v31.
- Never on screen: a score, tally, grade or debrief page; the episode brief; the seeded "Authorised exercise" email; Fatima's welcome line.

## Owner questions

1. **The definition.** "CV lures: fake job applications sent to get into a firm." Nine words after the colon. Keep, or change a word?
2. **Is the choice hard enough (S6)?** Jordan Kerr's email tells the reader to click Enable Editing and Enable Content. Some viewers know that as a tell. The case for it: the email gives a privacy reason, a recruiter is forty applications deep (`scenario.json.erb:510`), and Word shows the same yellow bar on genuine CVs (`:383`). Keep the buttons over this item?
3. **Chidi as hook and ending.** "Got a CV in for the driver job." opens the trailer and "Microsoft's blocked it. He's sent steps to get round it. Do I?" closes it, answered by the narrator. This drops Zainab's hook and Fatima's flip line. Agreed?
4. **"Attach a CV that needs one more click."** replaces the voiced "Attach a CV that hides code." so the thread (one more step) is said in the attack half. The old clip stays cached as a fallback (2.976 s; it fits the same window). Which?
5. **The lesson on a card.** v26 runs over a blue card with the same words. The alternative is to say it over Chidi's shot held on, which the take cannot give (Fatima's next bark starts 3.4 s after his). Card?
6. **"The only..." over the close card** (9.89 s, building). Same question as ca01: card, or a held shot?
7. **"Also inside" chips.** "Password-protected zips", "Fake sign-in links", "Real CVs that look risky". Change any?

## Episode text changes requested

No scenario or ink file is edited by this script. Rows 1 to 3 are the wording the trailer keeps out of frame; row 4 is a note on the take.

| # | File:line | Now | Requested | Status |
|---|---|---|---|---|
| 1 | `ca02_cv_lures/scenario.json.erb:5` and `:507`; `_defend/scenario.json.erb:414` | "You're on an authorised exercise at Tarrowby Logistics ... First you're on the red team" | Owner to decide for the batch. Suggested: "First you play the attacker: ..." | Logged, open |
| 2 | `scenario.json.erb:476`, `:724-725`; `_defend:401` | `scopeNote` and the seeded email "Authorised exercise: Tarrowby Logistics" / "In scope: ..." | As row 1. Kept out of every window | Logged, open |
| 3 | `ink/fatima_begum.ink:57` and `:55` | "Welcome to the Tarrowby exercise."; "take the other seat at the kiosk" | As row 1; neither line is used | Logged, open |
| 4 | `scenario.json.erb:1144` and `:1151` (Chidi's barks) | Bark 1 says "the driver job"; the trap CV in the inbox (Jordan Kerr, `:310`) names no role, and the genuine driver CV is Darius's (`:356`) | No change asked. Noted so nobody reads Chidi's CV as Darius's | Note only |

## R1 dispositions

| Review | Finding | Disposition |
|---|---|---|
| timing | Major: cached v4 runs at 3.3 words a second, over the M3 cap | Fixed: new line v23 'Apply for the job they posted.'; `build` grows from 12 to 14 beats and the total from 73.17 to 74.49 s |
| timing | Minor: v30 to v31 gap 0.43 s, no reserve possible | Fixed: v31 starts at 7.0 s, gap 0.53 s |
| sell | Minor: the `lands` result line starts with a tick mark, which reads as a verdict | Fixed: edit note says to crop or patch the tick |
| sell | Minor: Chidi says 'the driver job' and the item shown names no role | Kept; logged in the episode text table, row 4 |
| sell | Minor: Jordan Kerr's email names Enable Content, which some viewers know as a tell (S6) | Kept, with the case for it put to the owner as question 2 |
