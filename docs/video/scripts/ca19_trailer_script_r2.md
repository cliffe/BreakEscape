# ca19 trailer script, round 2 (Malware, ransomware and updates): the restart put off

Status: script round 2, 29 Nov 2026. Written, **not yet reviewed** (R1 sell and truth, R2 silent viewing and timing are still to run). Not voiced (v14 to v21 are new), one new take (t08), nothing rendered. Length **71.32 s** at the M3 gates. Rules: `docs/video/recipes/ca-trailer-rules.md` (27 Nov). Layout model: `ca03_trailer_script_r2.md`. Replaces `ca19_trailer_script.md` (r1) and the r1 edit plan in `tmp/handover/ca0/HANDOVER_edit_ca19.md`, whose measured in and out points are reused here.

Scenario read at 172541ad0: `scenarios/ca19_malware_and_updates/scenario.json.erb` ("scn"). Narrator clips: `~/video-takes-local/ca19/vo/Sulafat_v2/trim/`, the shared v1 from `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (5.112 s, as ca20 r8), batch clips from `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/` (`only.mp3` 4.752, `cta.mp3` 3.048; all measured with `ffprobe` on 29 Nov). Takes: `~/video-takes-local/ca19/takes/`, marks from `*.trimmed.markers.json`; frames viewed at 5.6, 8.6, 10.0, 11.4, 12.8, 14.2, 15.8, 19.3 and 23.0 s of t03 and 7.5, 13.0 and 16.0 s of t05b.

## Owner rules in force

Narrator VO sells throughout (S1). The episode has **no attacker seat** (stages brief, mistake, flip, defend, debrief, scn `:405` to `:411`), so S3 applies: no voice, tab or chip says the viewer plays the attacker. The first half is told from the attacker's side, as ca20 r8 does: the narrator names the attacker, then two imperative lines in the attacker's terms, built on the episode's own attacker text (scn `:522`, "To a real attacker, a restart put off, a macro enabled or a protection allowed off is a program running with the user's access. The next move is for that program to reach a shared drive and lock the machines behind it"); "you" means the member of staff throughout. CA spoilers are fine except scores, tallies, grades and the debrief (S7). One lesson, said once (T2). Choice-led: two picks, each followed straight away by its consequence (T5). No "Break Escape", "red team", "authorised exercise" or "and that's the point" on screen or in VO; no real case named; UK English, "Cyber Security" two words. Whole-number output scales only (M1). The game's own subtitle is the caption on cast lines where it is in frame (M11, M12).

## The thread, in one sentence

An attacker counts on a restart put off and a file nobody backed up; at a quarter to four ransomware locks the machines that never restarted, so when the restart notice lands in your inbox, it is the real one, and you restart the same day.

## Shape

Cold open on the laptop's restart prompt ("Postponed 3 times."), under the narrator. The title. The topic line over the security software's "a file tried to run" prompt. Red card: what the attacker counts on. Pick, consequence: "Remind me tomorrow", then the machines that never restarted are locked. Pick, consequence: the claims file left on the desktop, then locked with no backup. Niamh, on pen and paper while IT rebuild her machine. Flip into the blue card: your inbox. Two update emails; the restart notice opened (the same request as the hook, now from IT); the lesson over its body. "Also inside", the `only` line, the call to action.

Seats: `full` for hook, open, topic; `attack` (tab **YOUR CHOICES**) from red_card to led_save, where "you" is the member of staff; `full` for niamh; the flip join runs from niamh into blue_card; `defend` (tab **YOUR INBOX**) from blue_card to lesson; `full` for the close. No ATTACKER tab anywhere (S3).

Chips are the edit's own labels: YOUR LAPTOP (hook, topic, pick_restart, pick_save), LATER THAT AFTERNOON (led_restart, led_save), OFFICE (niamh), INBOX (list, card, lesson).

## Shot table

| Time (s) | Shot | On screen (take, in to out) | How it serves the thread | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–3.70 | hook | **t03_choices_reveal**, `freezeAt` 5.60 (frame:c1-unpicked 5.582) · YOUR LAPTOP · beat 1 of the choices: "Your Quayholt laptop, mid-afternoon: 'Updates are ready. Restart to finish installing them. Postponed 3 times.'" and its two options, nothing picked | the topic from the first frame (T6): the restart put off | **v3** "A restart, put off three times." | — |
| 3.70–9.40 | open | `ca-open`: "Malware, ransomware and updates" / Quayholt Insurance, stripe `#6b4c9a` (5.70 s) | — | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." | — |
| 9.40–15.60 | topic | **t03_choices_reveal**, `freezeAt` 12.80 (beat 3 unpicked; confirm the frame) · YOUR LAPTOP · "Quayholt Protect pops up: 'Threat blocked: a file tried to run. Action needed.'" framed above the option boxes (the options are out of frame) | T1: what malware does, over a program trying to run | **v14** NEW "Ransomware runs as you, and locks what you can reach." | — |
| 15.60–19.60 | red_card | Attack chapter card, title only: "Your afternoon, their way in" (4.00 s), tab YOUR CHOICES | names the attacker without giving the viewer an attacker seat (S3) | **v15** NEW "Here's what the attacker counts on." | — |
| 19.60–24.00 | pick_restart | **t03_choices_reveal** in 4.90, out 9.30 · YOUR LAPTOP · beat 1; the "Remind me tomorrow" highlight lands at shot 1.49 (c1_pick 6.386); "Next choice" lit, not pressed before 9.30 | pick 1, said in the attacker's terms (S2) | **v16** NEW "Find a laptop that never restarted." | — |
| 24.00–28.50 | led_restart | **t03_choices_reveal** in 20.90, out 25.40 · LATER THAT AFTERNOON · the montage page, heading "Later that afternoon" and card 1 only: situation line, then "At a quarter to four, ransomware swept the floor, and the machines that had never restarted were the ones it locked." Card 2 is out of frame (see framing) | consequence 1, straight after its pick (T5) | **v5b** "Ransomware locked the machines that never restarted." | — |
| 28.50–32.90 | pick_save | **t03_choices_reveal** in 15.00, out 19.40 · YOUR LAPTOP · beat 4: "The claims spreadsheet you've been working on all afternoon is sitting on your desktop; it's needed on Monday."; "Leave it on the desktop" highlight lands at shot 1.43 (c4_pick 16.431); "See where they led" not pressed before 19.40 (reveal 20.561) | pick 2, the attacker's second line (S2) | **v17** NEW "Lock the files nobody backed up." | — |
| 32.90–37.10 | led_save | **t03_choices_reveal** in 26.00, out 30.20 · LATER THAT AFTERNOON · card 2 and `Continue` (never pressed): "The file on the desktop was locked with everything else, and the desktop isn't backed up. The team spent Saturday rebuilding it by hand." The foot of card 1 may show above it | consequence 2, straight after its pick (T5) | **v12** "The desktop file was locked, with no backup." | — |
| 37.10–43.32 | niamh | **t07_niamh_end** in 5.06, out 11.28 · OFFICE · Niamh at Darren's desk, the isolated PC with a red X on its screen; her bubble hidden in the take, Darren muted; burned caption (M12, see captions) | the cost in the office: a machine being rebuilt | — | Niamh: "IT have taken mine offline while they rebuild it, so I'm on pen and paper for the afternoon." (scn `:857`; speech at shot 1.545–3.815 and 3.917–6.179) |
| 43.32–46.12 | blue_card | Flip join niamh to blue_card (12 to 16 frames inside the card), then the defend chapter card, title only: "Now it's your inbox" (2.80 s), tab YOUR INBOX | seat change | **v18** NEW "Now it's your inbox." | — |
| 46.12–50.17 | list | **t05_inbox_list** in 6.45, out 10.50 (9:16 and 1:1: **t05b_inbox_list_narrow** in 6.65, out 10.70) · INBOX · six rows, with "Quayholt IT Support / Action needed: allow the required update" (15:10) and "Quayholt device management / Updates installed: restart within a day" (15:30) in frame; "0 of 6 sorted" masked (S7); nothing opened | the same request comes back (T4), next to a look-alike | **v19** NEW "Two update emails. One is fake." | — |
| 50.17–54.67 | card | **t08_restart_notice** (NEW) in row_open + 0.60, out + 4.50 · INBOX · the 15:30 card opened: subject "Updates installed: restart within a day", From "Quayholt device management <device-management@quayholt.example>", Time 15:30, and the body; verdict buttons and hints hidden | S6: the hard item. It has a deadline and a "restarts itself" warning, which a trained viewer may read as pressure and report (scn `:383` to `:388`) | **v20** NEW "This one has a deadline. It's real." | — |
| 54.67–60.87 | lesson | **t08_restart_notice** continuing, out + 10.70 · INBOX · a closer cut on the body: "Updates have been installed on your laptop. Restart within a day to finish. After three days it will restart itself at 19:00. Save your work first." | **the lesson** (T2) | **v21** NEW "Updates close the holes attackers use. Restart the same day." | — |
| 60.87–67.27 | also | `ca-close` stage 1, layout C: wordmark HACKTIVITY / CYBER AWARE, the `only` lines under it, the episode name, "Also inside:" and three chips (6.40 s) | the course claim, and breadth | **only** (batch clip), cue at +1.0, `onCard: "hide"` | — |
| 67.27–71.32 | close | `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" (4.05 s) | the call to action (W3) | **cta** (batch clip), cue at +0.2, `onCard: "hide"` | — |

Total **71.32 s**: 3.70 + 5.70 + 6.20 + 4.00 + 4.40 + 4.50 + 4.40 + 4.20 + 6.22 + 2.80 + 4.05 + 4.50 + 6.20 + 6.40 + 4.05. Inside 70 to 75 s with 3.68 s in hand. Hook 3.70 s (limit 5.0). Picks and consequences (pick_restart to led_save) 17.50 s; the restart thread (hook, pick_restart, led_restart, list, card, lesson) 29.35 s.

**T4 check.** First-half item: the laptop's restart prompt, postponed ("Remind me tomorrow", beat `restart_prompt`, scn `:422` to `:436`). Defend-half item: "Updates installed: restart within a day" (`e19_device_update`, scn `:364` to `:390`). They match: the same restart, now asked for by IT. The second update email, "Action needed: allow the required update" (`e19_disable_protection`, scn `:328` to `:362`, `isPhish: true`), is the fake; the 15:30 notice is genuine (`isPhish: false`, `whyFine.urgencyCalibrated`). The trick repeats, so the new take is needed (see Takes).

## Narrator fit

Cue start = shot start + 0.2, except `only` (+1.0). New lines are gated on M3's longer read with at least 0.3 s slack; measured lines use the clip.

| Line | Text | Words / stops | Rate read | Stops read | Audible s | Cue start | Cue end | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|---|---|
| v3 | A restart, put off three times. | 6 / 1 | 3.42 | 3.27 | 2.616 | 0.20 | 2.82 | 3.70 | 0.88 |
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 3.90 | 9.01 | 9.40 | 0.39 |
| **v14** NEW | Ransomware runs as you, and locks what you can reach. | 10 / 1 | **5.70** | 5.25 | est. 4.0 | 9.60 | gate 15.30 | 15.60 | 0.30 (gate) |
| **v15** NEW | Here's what the attacker counts on. | 6 / 0 | **3.42** | 2.97 | est. 2.4 | 15.80 | gate 19.22 | 19.60 | 0.38 (gate) |
| **v16** NEW | Find a laptop that never restarted. | 6 / 0 | **3.42** | 2.97 | est. 2.5 | 19.80 | gate 23.22 | 24.00 | 0.78 (gate) |
| v5b | Ransomware locked the machines that never restarted. | 7 / 0 | 3.99 | 3.47 | 3.480 | 24.20 | 27.68 | 28.50 | 0.82 |
| **v17** NEW | Lock the files nobody backed up. | 6 / 0 | **3.42** | 2.97 | est. 2.4 | 28.70 | gate 32.12 | 32.90 | 0.78 (gate) |
| v12 | The desktop file was locked, with no backup. | 8 / 1 | 4.56 | 4.26 | 3.168 | 33.10 | 36.27 | 37.10 (Niamh at 38.65) | 0.83 |
| **v18** NEW | Now it's your inbox. | 4 / 0 | **2.28** | 1.98 | est. 1.5 | 43.52 | gate 45.80 | 46.12 | 0.32 (gate) |
| **v19** NEW | Two update emails. One is fake. | 6 / 1 | **3.42** | 3.27 | est. 2.6 | 46.32 | gate 49.74 | 50.17 | 0.43 (gate) |
| **v20** NEW | This one has a deadline. It's real. | 7 / 1 | **3.99** | 3.77 | est. 2.9 | 50.37 | gate 54.36 | 54.67 | 0.31 (gate) |
| **v21** NEW | Updates close the holes attackers use. Restart the same day. | 10 / 1 | **5.70** | 5.25 | est. 4.2 | 54.87 | gate 60.57 | 60.87 | 0.30 (gate) |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 61.87 | 66.62 | 67.27 | 0.65 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 67.47 | 70.52 | 71.32 | 0.80 |

Ceilings (M16): `only.mp3` 5.10 s (6.40 − 1.0 − 0.3), `cta.mp3` 3.55 s (4.05 − 0.2 − 0.3); both clips fit. If either is re-voiced over its ceiling, 0.3 s moves between `also` and `close`; `also` keeps at least 5.0 s of chip reading time.

**Clearances around the cast line.** v12 ends 36.27; Niamh starts 38.65 (2.38). Niamh ends 43.28; v18 starts 43.52 (0.24, over the 0.2 floor). No narrator over a cast line; no verdict buttons in frame anywhere.

**Accepted tails under M17's 0.8 s:** v1 0.39 (as ca03 r2), `only` 0.65, v16 and v17 at their gates (0.78; about 1.7 s on the estimates). M17 re-time after voicing: on the estimates topic 6.20 to 5.0, red_card 4.00 to 3.4, card 4.50 to 3.9, lesson 6.20 to 5.2 (about 3.4 s freed: first to the niamh lead-in if the walk reads better from 4.70, then shorten the cut; stay at 70 s or more).

**Reserve lines (M4).** Voiced only if a clip is over its gate; never trimmed or sped up.
- v14r "Ransomware runs as you, then locks your files." 8 words, 1 stop: rate 4.56, stops 4.26; fits 6.20 with 1.14 s spare.
- v20r "This one's real." 3 words: rate 1.71; fits 4.50.
- v21r "Updates close known holes. Restart the same day." 8 words, 1 stop: rate 4.56; fits 6.20.
- v15, v16, v17, v18, v19 have 0.3 to 0.8 s of gate slack at six words or fewer; no reserve written. If one comes in over, cut a word ("Here's what attackers count on." is the same length; v19 drops to "One update email is fake." 5 words).

## Captions (each line at most 28 characters; counts in brackets)

Narrator lines get the small CA caption (M5) in every aspect.

| Cue | Caption |
|---|---|
| v3 | "A restart, put off" [18] / "three times." [12] |
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v14 | "Ransomware runs as you," [23] / "and locks what you can reach." [28] |
| v15 | "Here's what the attacker" [24] / "counts on." [10] |
| v16 | "Find a laptop that" [18] / "never restarted." [16] |
| v5b | "Ransomware locked the machines" is 30, so: "Ransomware locked the" [21] / "machines that never" [19] / "restarted." [10] |
| v17 | "Lock the files" [14] / "nobody backed up." [17] |
| v12 | "The desktop file was locked," [28] / "with no backup." [15] |
| niamh (burned, bubble hidden in the take) | cue 1 shot 1.545–3.815 "IT have taken mine offline" [26] / "while they rebuild it," [22]; cue 2 shot 3.917–6.179 "so I'm on pen and paper" [23] / "for the afternoon." [18] |
| v18 | "Now it's your inbox." [20] |
| v19 | "Two update emails." [18] / "One is fake." [12] |
| v20 | "This one has a deadline." [24] / "It's real." [10] |
| v21 | cue 1 "Updates close the holes" [23] / "attackers use." [14]; cue 2 "Restart the same day." [21] |
| only | `onCard: "hide"`; card lines "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19] |
| cta | `onCard: "hide"`; plate "Learn on Hacktivity.co.uk" [25] |
| Card titles | red "Your afternoon, their way in" [28]; blue "Now it's your inbox" [19]; open and close name "Malware, ransomware" [19] / "and updates" [11] (the one-line name is 31 characters: it must break, see owner question 4) |
| Also inside | "Also inside:" [12]; chips "Macros in documents" [19], "Security alerts you allow" [25], "Apps asking for access" [22] |

Caption footprint (M18): on led_restart, led_save, card and lesson the card text sits in the upper two-thirds of each window; check one still per aspect and set `voPos: "top"` only where a 2 or 3 line caption covers the card text.

## Also inside (S5)

Text row on `also`, no VO refers to it, stacked one to a line in 9:16 and 1:1.
- "Macros in documents": beat `enable_content` (scn `:438` to `:453`) and the Fernside credit note (`e19_*`, flag `macro_enable_content`, scn about `:300` to `:326`).
- "Security alerts you allow": beat `security_alert` (scn `:455` to `:470`) and the fake 15:10 email (scn `:328` to `:362`).
- "Apps asking for access": concept panel "Allow this app?" (scn `:521` to `:522`) and the Piledocs item (scn about `:194`).
Not used: "Ransom messages: report" (mondayCard; a fourth chip would not stack at 1:1).

## Framing and scale (whole numbers only; M1, M14)

Source rectangles are 1920 x 1080 take pixels. Choices panels are the same in the wide and narrow takes (714 px wide; the narrow CSS did not apply, r1 edit finding 6).

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 3, window 640 x 360, x 640–1280, y 430–790 (cy 0.565): "Choice 1 of 4", the situation, both options; the intro line with "not scored" is above the window | 0.5625 on t03b (freezeAt 6.12, its frame:c1-unpicked 6.118), bars; text renders at 16 px (exception 2) | 1 on t03b, freeze as 9:16 |
| topic | 3, window bottom above option 1's box (about y 540; window about y 180–540, cy 0.333): "Choice 3 of 4" and the situation line at 48 px | 0.5625 on t03b, freeze at the beat 3 frame of t03b (about 13.4; confirm), bars | 1 on t03b |
| pick_restart, pick_save | 2, cx .5, cy .5 (window y 270–810, whole panel width) | 0.5625 on t03b (in 5.44–9.84 and 15.74–20.14; picks at 6.929 and 17.172), bars | 1 on t03b |
| led_restart | 2, window y 58–598 (cy 0.30): heading and card 1; card 2 starts at y 602 and stays out | 1.125 on t03b (in 21.90–26.40), cards 504 px inside the 540 window; card 2 is inside the 960 px height, so a page-colour patch covers it for this shot only (exception 3) | 2 on t03b, window placed so card 2 is out (measure) |
| led_save | 2, window y 540–1080 (cy 0.75): card 2 and `Continue`; the foot of card 1 shows above | 1.125 on t03b (in 27.00–31.20) | 2 on t03b, card 2 and `Continue` |
| niamh | 2, cx .40, cy .62 (room at x 290–1245; nothing right of 1245) | 1.125, cx .318, cy .55 (x 340–880, y 120–1080) | 2, cx .318, cy .62 |
| list | 2, cx .5, cy .27 on t05 (list column x 512–816 and the card pane; mask the count) | 0.5625 on t05b, bars (ruling: 1.125 cuts the time column) | 2 on t05b, cx .453, cy .27 (y 21–561) |
| card | 2 on t08, the card pane (wide pane x 826–1406), subject, From, Time and the body's first lines | 1.125 on t08b if it records at 540 px or narrower; otherwise 0.5625 with bars and a 2x M15 inset of the subject line, label "FROM IT" | 2 on t08b or the wide pane if the body sits inside 540 px (measure) |
| lesson | 3 on t08, window 640 x 360 on the body's three lines (48 px text) | as card, the window moved to the body | as card |
| cards, also, close | full frame | full frame | full frame |

Masks: "0 of 6 sorted" on list and on t08 if it is in any window (t05b at about x 720–860, y 112–140; measure on the wide take too). No other mask; the hook bar mask of r1 is gone with Anjali.

## Takes

| Take | Status | Entry state | Actions and marks | Feeds | Hides and hazards |
|---|---|---|---|---|---|
| t03_choices_reveal, t03b_choices_reveal_narrow | **valid** (25 Nov; drop 0.09%) | none | as recorded | hook, topic, pick_restart, led_restart, pick_save, led_save | the montage is one static page cut twice; card 2 kept out of led_restart (framing, patch in 9:16). Confirm the beat 3 freeze frames (t03 12.80, t03b about 13.4) and that "Next choice" and "See where they led" are not pressed before the out points |
| t05_inbox_list, t05b_inbox_list_narrow | **valid** (t05b drop 0.50%, usable per CA0) | defend seed | as recorded | list | count masked; out before row_open (10.560, 10.795) |
| t07_niamh_end | **valid** | stepAway seed | as recorded | niamh | bubbles hidden in the take, so the cast caption is burned (M12 minor until a re-take with her bubble on); sprites about 40 px tall |
| **t08_restart_notice**, **t08b_restart_notice_narrow** | **NEW** | the defend seed from `docs/video/takes_ca19.md`: `--set episode_e19_malware_and_updates_state={"done":["brief","mistake","flip"]}` (opens on the Defend panel, `Open the inbox`); `BE_SPRITE=female_office_worker_v2`; run as the t05 takes (`run-take.sh ca19_malware_and_updates t08_restart_notice "<flags>" "--hide-hud --zoom-step 1"`) | `Open the inbox`, `Start`; list held 1.5 s; mouse-click the **15:30** row ("Updates installed: restart within a day") by subject; hold the open card **at least 11.5 s**; nothing pressed after. Marks: list, row_open, card-body-visible, card-held | card, lesson | **body visible** (unlike t05); `.tri-actions` and verdict hints hidden (as t05); "0 of 6 sorted" hidden or masked; narrow take at about 520 px (the t05b narrow CSS did not apply: fix or fall back as the framing table says); no cursor over the body |
| t01_anjali_hook, t02_brief, t02b, t04_flip, t04b, t06_lookup_panel, t06b | **retired** from this cut | — | — | — | the hook opens on the restart prompt (CA0 ruling); the brief carries the authorisation box; the flip is an edit join; the debrief panel is game furniture |

Commit take scripts before running them.

## Notes for the edit

- **Never on screen or spoken:** the brief and its scope box, any score or count ("0 of 6 sorted"), verdict buttons and hints, the debrief and "Before the debrief" panel, Anjali's debrief lines, the 15:10 email's body.
- **Flip** as ca03 r2: one flip per trailer, niamh into blue_card, 12 to 16 frames inside the card; v18 at +0.2 starts mid-flip.
- **Close (M13), layout C** as ca20 r8 (no attacker seat): `ca.only_pos: "top"`, wordmark `["HACKTIVITY","CYBER AWARE"]`, `ca.only` three lines, three chips, `layout {"1:1": {"mark_y": 0.14}}`, `timing {slide_end 0.4, shrink_end 0.8, text 0.8, url 0.9, tag 1.0}`, `stages.split` 6.40, no `ca.tagline` (the old "Make the calls · See where they lead" goes). Lint, then one still per aspect at each stage.
- **Joins:** open `seam`, red_card `cut`, flip `flip`, blue_card `seam`, close `seam`, the rest `cut` (r1 plan).
- **Music:** Guitar Motif @ 75.35 from the r1 plan (unheard), `length` 71.32, `gain_db` -5, `fade_out` 2.5; duck and audio blocks as r1.

## Truth check

- v3 and hook: "Postponed 3 times." (scn `:423`).
- v14: "A program, a macro inside a document, or an app you connect, runs with your access. It can read what you can read ... and reach the shared drives you reach" (concept panel "It runs with your access", scn about `:509`); the attacker's "next move is for that program to reach a shared drive and lock the machines behind it" (scn `:522`).
- Red card and v15: the attacker's view is the episode's own (scn `:522`, "To a real attacker, a restart put off ... is a program running with the user's access"). Neither claims a seat.
- v16: postponing is what the attacker counts on (`:522`); "the machines that had never restarted were the ones it locked" (scn `:527`).
- v5b: scn `:527`.
- v17 and v12: "The file on the desktop was locked with everything else, and the desktop isn't backed up." (scn `:539`); "lock the machines behind it" (`:522`).
- Niamh: scn `:857`, the step-away bark after the defend half.
- v18: the defend half is the inbox (brief, scn `:405` and strings `brief`).
- v19: two update-themed emails, the 15:10 one `isPhish: true` (scn `:328` to `:362`), the 15:30 one `isPhish: false` (scn `:364` to `:390`).
- v20: "'Restart within a day, or it restarts itself at 19:00' is a clear deadline with a stated reason, from IT's own address. That is how a genuine update prompt reads, not a tell." (`whyFine.urgencyCalibrated`, scn `:383` to `:385`).
- v21 (the lesson): "Most updates fix a hole attackers already know about. When your device or IT asks, install it and restart the same day" (concept panel "Updates close known holes", scn `:513` to `:514`).
- S2 search over this script's own text (VO, cards, chips, tabs, captions): no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment. The brief's scope note never appears (t02 retired).
- S6: "Remind me tomorrow" is what most people click on a busy afternoon; "Leave it on the desktop" is where most people keep a file they are working on; the 15:30 notice has a deadline and a self-restart warning, and a viewer fresh from "spot the fake" may report it (its `falseAlarmCost`, scn `:388`).

## Owner questions

1. **Niamh's line has no game subtitle in the take** (bubbles hidden for Darren's sake), so it carries a burned caption, an M12 minor until a re-take with her bubble on. Keep, or drop niamh (6.22 s) and end the first half on led_save (the cut would be 65.1 s, under M10, so another shot would have to grow).
2. **Choices panels in 9:16 and 1:1 render at 16 px** (hook, topic, picks): the narrow CSS did not apply in t03b. Accept with the narrator captions carrying the meaning, or re-take t03c at 540 px (a cheap silent take, but outside CA0's "re-cut from t03" ruling).
3. **led_restart in 9:16:** a page-colour patch hides card 2 for 4.5 s, or accept card 2 on screen (CA spoilers are fine; it shows the second consequence before its pick).
4. **The episode name is 31 characters** on the open and close cards. Check that `ca-open` and `CaClose` break it ("Malware, ransomware" / "and updates") or give it as two lines.
5. **v1 clip:** the shared 5.112 s read (ca16 folder, as ca20 r8) or ca19's own 4.704 s read of the same words.
6. **v19 names a fake without saying why** (the 15:10 email asks you to allow what the security software blocked). Its lesson goes to the chip "Security alerts you allow"; the alternative "Two update emails arrive." keeps the list shot neutral.

## Episode text changes requested

None.

## New narrator lines to voice (exact text), 8

- **v14** "Ransomware runs as you, and locks what you can reach."
- **v15** "Here's what the attacker counts on."
- **v16** "Find a laptop that never restarted."
- **v17** "Lock the files nobody backed up."
- **v18** "Now it's your inbox."
- **v19** "Two update emails. One is fake."
- **v20** "This one has a deadline. It's real."
- **v21** "Updates close the holes attackers use. Restart the same day."

Reserves v14r, v20r, v21r are voiced only if needed. Kept as voiced: v3, v5b, v12, the shared v1 and the batch `only` and `cta`. Retired (voiced, unused): v1c (banned "This episode:"), v2, v4, v5, v6, v7 ("desk inbox", T8), v8 (filler, T8), v10, v11, v13 (old tagline close).
