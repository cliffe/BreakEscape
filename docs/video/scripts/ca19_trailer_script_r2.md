# ca19 trailer script, round 2 (Malware, ransomware and updates): the restart put off

Status: script round 2, revised 29 Nov 2026 after review R1 (sell and truth, `ca19_trailer_script_r2_review_R1.md`) and R2 (silent viewing and timing, `ca19_trailer_script_r2_review_R2.md`), with CA0's rulings on both, then after R3 (delta, `ca19_trailer_script_r2_review_R3.md`, B0 M1 m4 n5, all fixed). R4 (delta) is next. Not voiced (v14 to v21 are new), three new takes (t03c, t08, t08b), nothing rendered. Length **71.32 s** at the M3 gates. Rules: `docs/video/recipes/ca-trailer-rules.md` (27 Nov). Layout model: `ca03_trailer_script_r2.md`. Replaces `ca19_trailer_script.md` (r1) and the r1 edit plan in `tmp/handover/ca0/HANDOVER_edit_ca19.md`, whose measured in and out points are reused here.

Scenario read at 172541ad0: `scenarios/ca19_malware_and_updates/scenario.json.erb` ("scn"). Narrator clips: `~/video-takes-local/ca19/vo/Sulafat_v2/trim/`; v1 is the **shared** clip `~/video-takes-local/ca16/vo/Sulafat_v2/trim/v1.mp3` (5.112 s, as ca20 r8; ca19's own `v1.mp3` reads older words, R2-M1); batch clips from `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/` (`only.mp3` 4.752, `cta.mp3` 3.048; all measured with `ffprobe` on 29 Nov). Takes: `~/video-takes-local/ca19/takes/`, marks from `*.trimmed.markers.json`. Frames viewed for this revision (extracted with ffmpeg): t03 at 5.0, 5.6, 6.2, 6.5, 6.8, 7.0, 9.3, 10.0, 11.4, 12.8 and 25.4 s; t05b at 6.65 and 9.5 s; t07 at 8.0 s.

## Changes since R1 and R2

| Ref | Change | Where |
|---|---|---|
| R1-M1 | v20 is now "From IT's own address. This one's real." The sender's domain is the cue that tells the two emails apart (`device-management@quayholt.example` against `support@quayholt-it-support.example`); the deadline stays on screen in the subject line. Thread sentence and S6 truth line follow it | card, narrator, captions, truth |
| R1-M2 (and owner question 6) | v19 is now "Then the same restart comes back." It says the T4 link aloud and names no fake | list |
| R1-M3 | v14 is now "Malware runs as you. Ransomware locks what you can reach." Its first sentence sits over "a file tried to run". The freeze stays on beat 3: on the frames viewed, beat 2 (the macro) has the same layout and gains nothing, and moving it would cost a chip swap | topic |
| R1-m2 | The reserve v21r is now the main v21, "Updates close known holes. Restart the same day.", the concept panel's own heading (scn `:513`) | lesson |
| R1-m3 | v18's caption is `onCard: "hide"` (the blue card shows the same words) | blue_card, captions |
| R1-m4, R2-m3 | Chip "Security alerts you allow" is now "Allowing what was blocked" [25]. It reads one way only and echoes the topic frame's "Threat blocked", so the repeat of beat 3 reads as a second angle | also |
| R1-m5 | Chip citations tightened (`e19_enable_content` `:286`, `e19_consent_unknown` `:188`) | Also inside |
| R1-m6, R2-m6 | niamh is written as the episode's one picture (T9). Its chip is "NIAMH'S DESK", and a 4x M15 inset of the isolated PC ("ISOLATED BY IT") runs in 9:16 only, during cue 2 | niamh |
| R1-m7, R2-M7 | New take **t03c** (approved): the Choices modal is capped at 520 px and the beat 1 intro paragraph is hidden. Hook, topic and picks in 9:16 and 1:1 move to it at 1.125 and 2 (32 px text) | Takes, framing |
| R1-m8, R2-M2 | Topic 16:9 window y 165–525 (cy 0.319), checked on a crop of the 12.80 frame: "What do you do?" (y 512) stays in, option 1's box (y 531) is out. `voPos: "top"` | framing |
| R2-M1 (and owner question 5) | Shared v1 (5.112 s), tail 0.39 accepted | narrator |
| R2-M3 | led_restart 16:9 window y 40–580 (cy 0.287) and `voPos: "top"`; 9:16 led_restart and led_save `voPos: "top"` | framing |
| R2-M4 | pick_restart 16:9 window y 440–980 (cy 0.657) leaves out the intro's "not scored ... debrief" text. Measured on frames 5.0 to 9.3: before the pick the intro ends at y 419 and "Choice 1 of 4" starts at y 440; after the pick the modal drops 16 px (intro ends at 435, "Choice 1 of 4" at 456). The window holds both states. t03c hides the intro for the narrow aspects | framing, Takes |
| R2-M5 | niamh in 5.26, out 11.48 (same 6.22 s); her last word ends 0.235 s before the cut | niamh, captions |
| R2-M6 | The list shot is cut from t08b with the pointer parked (the list held 4.5 s). The crops are 2x cx 0.5 in 16:9, 1.125 cx 0.5 in 9:16 and 2x cx 0.5 in 1:1, and they leave out the heading, tabs and "0 of 6 sorted". Fallback: t05 or t05b, out before the pointer moves, with the reserve v19r | list, Takes |
| R2-M8 | t08 and t08b fully specified: entry state, CSS hides (body kept), click target, proofs, pointer parking, the list hold and the auth lines | Takes |
| (self, R3 check) | card in/out was "row_open + 0.60 to + 4.50", which is 3.90 s against a 4.50 s shot. It is now + 0.60 to + 5.10; lesson + 5.10 to + 11.30; t08 holds the card 13.5 s (R3-m3) | card, lesson |
| R2-m5 | 9:16 led_restart patch runs from card 2's top to the panel's inner foot (t03b display y about 625–920), so card 2 and `Continue` both go | framing |
| R2-m7 | Restart-thread arithmetic corrected to 27.35 s | Shape totals |
| All takes | Entry state given for each, player sprite `female_office_worker_v2` (`BE_SPRITE`) | Takes |
| R3-M1 | t03c hides the beat 3 options, `Next choice` and hint for the topic freeze only (`visibility: hidden`, proof mark), because 1.125 shows 960 source rows and cannot leave option 1 out | Takes, framing |
| R3-m1 | t03c finds the 714 px modal with a dry-run `modal-chain` probe; placement of the c2 and c3 marks in `run()` given | Takes |
| R3-m2 | 9:16 niamh inset is 4x on the PC screen (2x was the shot's own scale) | niamh, framing |
| R3-m3, R3-m4 | t08 holds the card 13.5 s; the pointer is parked within 0.5 s of `row_open`, or the card in point follows `pointer-parked` | Takes |
| R3-n3, n4, n5 | auth lines called a false cue (the fake passes too); `sprite()` note corrected; caption cue 2 times from the measured second sentence | Takes, captions |
| Not adopted | R1-m1 (a new hook line, "Put off three times. Ransomware waits."): CA0 ruled the hook as restart footage under v3, v3 is voiced, and the stake now comes at 9.6 s with "Malware runs as you". Offered to the owner as an option below. R2-n4 (a beat table) belongs to the edit stage | — |

## Owner rules in force

Narrator VO sells throughout (S1). The episode has **no attacker seat** (stages brief, mistake, flip, defend, debrief, scn `:405` to `:411`), so S3 applies: no voice, tab or chip says the viewer plays the attacker. The first half is told from the attacker's side, as ca20 r8 does. The narrator names the attacker, then gives two imperative lines in the attacker's terms, built on the episode's own attacker text (scn `:522`, "To a real attacker, a restart put off, a macro enabled or a protection allowed off is a program running with the user's access. The next move is for that program to reach a shared drive and lock the machines behind it"). "You" means the member of staff throughout. CA spoilers are fine except scores, tallies, grades and the debrief (S7). One lesson, said once (T2). The trailer is choice-led: two picks, each followed straight away by its consequence (T5). None of the four phrases banned in the rules file, on screen or in VO; no real case named; UK English, "Cyber Security" two words. Whole-number output scales only (M1). The game's own subtitle is the caption on cast lines where it is in frame (M11, M12).

## The thread, in one sentence

An attacker counts on a restart put off and a file nobody backed up; at a quarter to four ransomware locks the machines that never restarted, so when the same restart comes back from IT's own address, it is the real one, and you restart the same day.

## Shape

Cold open on the laptop's restart prompt ("Postponed 3 times."), under the narrator. The title. The topic line over the security software's "a file tried to run" prompt. Red card: what the attacker counts on. Pick, consequence: "Remind me tomorrow", then the machines that never restarted are locked. Pick, consequence: the claims file left on the desktop, then locked with no backup. Niamh, on pen and paper beside her isolated PC. Flip into the blue card: your inbox. The same restart comes back; the notice opened, from IT's own address; the lesson over its body. "Also inside", the `only` line, the call to action.

Seats: `full` for hook, open, topic; `attack` (tab **YOUR CHOICES**) from red_card to led_save, where "you" is the member of staff; `full` for niamh; the flip join runs from niamh into blue_card; `defend` (tab **YOUR INBOX**) from blue_card to lesson; `full` for the close. No ATTACKER tab anywhere (S3).

Chips are the edit's own labels: YOUR LAPTOP (hook, topic, pick_restart, pick_save), LATER THAT AFTERNOON (led_restart, led_save), NIAMH'S DESK (niamh), INBOX (list, card, lesson).

## Shot table

| Time (s) | Shot | On screen (take, in to out) | How it serves the thread | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–3.70 | hook | **t03_choices_reveal**, `freezeAt` 5.60 (frame:c1-unpicked 5.582) · YOUR LAPTOP · beat 1 of the choices: "Your Quayholt laptop, mid-afternoon: 'Updates are ready. Restart to finish installing them. Postponed 3 times.'" and its two options, nothing picked | the topic from the first frame (T6): the restart put off | **v3** "A restart, put off three times." | — |
| 3.70–9.40 | open | `ca-open`: "Malware, ransomware and updates" / Quayholt Insurance, stripe `#6b4c9a` (5.70 s) | — | **v1** (shared clip) "Hacktivity Cyber Aware: Security awareness training you can play." | — |
| 9.40–15.60 | topic | **t03_choices_reveal**, `freezeAt` 12.80 (beat 3 unpicked, confirmed on the frame) · YOUR LAPTOP · "Choice 3 of 4", then "Quayholt Protect pops up: 'Threat blocked: a file tried to run. Action needed.' It keeps reappearing and the work feels slow." and "What do you do?"; option boxes out of frame | T1: what malware does ("runs as you", over a file trying to run), then what ransomware does with that access | **v14** NEW "Malware runs as you. Ransomware locks what you can reach." | — |
| 15.60–19.60 | red_card | Attack chapter card, title only: "Your afternoon, their way in" (4.00 s), tab YOUR CHOICES | names the attacker without giving the viewer an attacker seat (S3) | **v15** NEW "Here's what the attacker counts on." | — |
| 19.60–24.00 | pick_restart | **t03_choices_reveal** in 4.90, out 9.30 · YOUR LAPTOP · beat 1; the "Remind me tomorrow" highlight lands at shot 1.49 (c1_pick 6.386) and the modal drops 16 px as it does; "Next choice" lit, not pressed before 9.30 | pick 1, said in the attacker's terms (S2) | **v16** NEW "Find a laptop that never restarted." | — |
| 24.00–28.50 | led_restart | **t03_choices_reveal** in 20.90, out 25.40 · LATER THAT AFTERNOON · the montage page, heading "Later that afternoon" and card 1 only: situation line, then "At a quarter to four, ransomware swept the floor, and the machines that had never restarted were the ones it locked." Card 2 out of frame | consequence 1, straight after its pick (T5) | **v5b** "Ransomware locked the machines that never restarted." | — |
| 28.50–32.90 | pick_save | **t03_choices_reveal** in 15.00, out 19.40 · YOUR LAPTOP · beat 4: "The claims spreadsheet you've been working on all afternoon is sitting on your desktop; it's needed on Monday."; "Leave it on the desktop" highlight lands at shot 1.43 (c4_pick 16.431); "See where they led" not pressed before 19.40 (reveal 20.561) | pick 2, the attacker's second line (S2) | **v17** NEW "Lock the files nobody backed up." | — |
| 32.90–37.10 | led_save | **t03_choices_reveal** in 26.00, out 30.20 · LATER THAT AFTERNOON · card 2 and `Continue` (never pressed): "The file on the desktop was locked with everything else, and the desktop isn't backed up. The team spent Saturday rebuilding it by hand." The foot of card 1 shows above it | consequence 2, straight after its pick (T5) | **v12** "The desktop file was locked, with no backup." | — |
| 37.10–43.32 | niamh | **t07_niamh_end** in 5.26, out 11.48 · NIAMH'S DESK · **the episode's one picture (T9):** Niamh (red hair, green top) beside Darren's desk, her PC isolated with IT's red X on its screen (`kit_ca19_isolated`, scn `:921` to `:941`); her bubble hidden in the take, Darren muted; burned caption (M12, see captions). The scene plays after the defend half in the game; its line is about the afternoon's outbreak, so it sits here | the cost in the office: a machine being rebuilt, work on paper | — | Niamh: "IT have taken mine offline while they rebuild it, so I'm on pen and paper for the afternoon." (scn `:857`; speech at shot 1.280–3.615 and 3.716–5.985) |
| 43.32–46.12 | blue_card | Flip join niamh to blue_card (12 to 16 frames inside the card), then the defend chapter card, title only: "Now it's your inbox" (2.80 s), tab YOUR INBOX | seat change | **v18** NEW "Now it's your inbox." | — |
| 46.12–50.17 | list | **t08b_restart_notice_narrow** in list + 0.30, out list + 4.35 (pointer parked off the list throughout) · INBOX · six rows, with "Quayholt IT Support / Action needed: allow the required update" (15:10) and "Quayholt device management / Updates installed: restart within a day" (15:30) in full; heading, tabs and count out of frame; nothing opened | the same request comes back (T4), next to a look-alike | **v19** NEW "Then the same restart comes back." | — |
| 50.17–54.67 | card | **t08_restart_notice** (16:9) / **t08b** (9:16, 1:1) in row_open + 0.60, out + 5.10 · INBOX · the 15:30 card opened: subject "Updates installed: restart within a day", From "Quayholt device management <device-management@quayholt.example>", Time 15:30, and the body; verdict buttons, hints and count hidden in the take | S6: the hard item. It has a deadline and a "restarts itself" warning, which a viewer fresh from "spot the fake" may read as pressure and report (scn `:383` to `:388`); what makes it genuine is the sender, IT's own address | **v20** NEW "From IT's own address. This one's real." | — |
| 54.67–60.87 | lesson | same take continuing, in + 5.10, out + 11.30 · INBOX · a closer cut on the body: "Updates have been installed on your laptop. Restart within a day to finish. After three days it will restart itself at 19:00. Save your work first." | **the lesson** (T2) | **v21** NEW "Updates close known holes. Restart the same day." | — |
| 60.87–67.27 | also | `ca-close` stage 1, layout C: wordmark HACKTIVITY / CYBER AWARE, the `only` lines under it, the episode name, "Also inside:" and three chips (6.40 s) | the course claim, and breadth | **only** (batch clip), cue at +1.0, `onCard: "hide"` | — |
| 67.27–71.32 | close | `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" (4.05 s) | the call to action (W3) | **cta** (batch clip), cue at +0.2, `onCard: "hide"` | — |

Total **71.32 s**: 3.70 + 5.70 + 6.20 + 4.00 + 4.40 + 4.50 + 4.40 + 4.20 + 6.22 + 2.80 + 4.05 + 4.50 + 6.20 + 6.40 + 4.05. Inside 70 to 75 s with 3.68 s in hand. Hook 3.70 s (limit 5.0). Picks and consequences (pick_restart to led_save) 17.50 s; the restart thread (hook, pick_restart, led_restart, list, card, lesson) 27.35 s.

**T4 check.** First-half item: the laptop's restart prompt, postponed ("Remind me tomorrow", beat `restart_prompt`, scn `:422` to `:436`). Defend-half item: "Updates installed: restart within a day" (`e19_device_update`, scn `:364` to `:390`). They match: the same restart, now asked for by IT, and v19 says so. The second update email, "Action needed: allow the required update" (`e19_disable_protection`, scn `:328` to `:362`, `isPhish: true`, from `quayholt-it-support.example`), is the fake; the 15:30 notice is genuine (`isPhish: false`, from `quayholt.example`, `whyFine.urgencyCalibrated`).

## Narrator fit

Cue start = shot start + 0.2, except `only` (+1.0). New lines are gated on M3's longer read (rate 0.57 s a word; stops 0.495 s a word plus 0.3 a stop) with at least 0.3 s slack; measured lines use the clip.

| Line | Text | Words / stops | Rate read | Stops read | Audible s | Cue start | Cue end | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|---|---|
| v3 | A restart, put off three times. | 6 / 1 | 3.42 | 3.27 | 2.616 | 0.20 | 2.82 | 3.70 | 0.88 |
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 3.90 | 9.01 | 9.40 | 0.39 |
| **v14** NEW | Malware runs as you. Ransomware locks what you can reach. | 10 / 1 | **5.70** | 5.25 | est. 4.1 | 9.60 | gate 15.30 | 15.60 | 0.30 (gate) |
| **v15** NEW | Here's what the attacker counts on. | 6 / 0 | **3.42** | 2.97 | est. 2.4 | 15.80 | gate 19.22 | 19.60 | 0.38 (gate) |
| **v16** NEW | Find a laptop that never restarted. | 6 / 0 | **3.42** | 2.97 | est. 2.5 | 19.80 | gate 23.22 | 24.00 | 0.78 (gate) |
| v5b | Ransomware locked the machines that never restarted. | 7 / 0 | 3.99 | 3.47 | 3.480 | 24.20 | 27.68 | 28.50 | 0.82 |
| **v17** NEW | Lock the files nobody backed up. | 6 / 0 | **3.42** | 2.97 | est. 2.4 | 28.70 | gate 32.12 | 32.90 | 0.78 (gate) |
| v12 | The desktop file was locked, with no backup. | 8 / 1 | 4.56 | 4.26 | 3.168 | 33.10 | 36.27 | 37.10 (Niamh at 38.38) | 0.83 |
| **v18** NEW | Now it's your inbox. | 4 / 0 | **2.28** | 1.98 | est. 1.5 | 43.52 | gate 45.80 | 46.12 | 0.32 (gate) |
| **v19** NEW | Then the same restart comes back. | 6 / 0 | **3.42** | 2.97 | est. 2.4 | 46.32 | gate 49.74 | 50.17 | 0.43 (gate) |
| **v20** NEW | From IT's own address. This one's real. | 7 / 1 | **3.99** | 3.77 | est. 2.9 | 50.37 | gate 54.36 | 54.67 | 0.31 (gate) |
| **v21** NEW | Updates close known holes. Restart the same day. | 8 / 1 | **4.56** | 4.26 | est. 3.4 | 54.87 | gate 59.43 | 60.87 | 1.44 (gate) |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 61.87 | 66.62 | 67.27 | 0.65 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 67.47 | 70.52 | 71.32 | 0.80 |

Ceilings (M16): `only.mp3` 5.10 s (6.40 − 1.0 − 0.3), `cta.mp3` 3.55 s (4.05 − 0.2 − 0.3); both clips fit. If either is re-voiced over its ceiling, 0.3 s moves between `also` and `close`; `also` keeps at least 5.0 s of chip reading time.

**Clearances around the cast line.** v12 ends 36.27; Niamh starts 38.38 (2.11). Niamh ends 43.085; the cut is 43.32 (0.235 tail, her last word whole); v18 starts 43.52 (0.435 after her last word). No narrator over a cast line; no verdict buttons in frame anywhere.

**Accepted tails under M17's 0.8 s:** v1 0.39 (as ca03 r2), `only` 0.65, v16 and v17 at their gates (0.78; about 1.7 s on the estimates). M17 re-time after voicing: on the estimates topic 6.20 to 5.0, red_card 4.00 to 3.4, card 4.50 to 3.9, lesson 6.20 to 4.8 (v21 is shorter now). That frees about 3.8 s: give it first to the niamh lead-in if the walk reads better from 4.70, then shorten the cut, staying at 70 s or more.

**Reserve lines (M4).** Voiced only if a clip is over its gate; never trimmed or sped up.
- v14r "Malware runs as you. Ransomware locks your files." 8 words, 1 stop: rate 4.56, stops 4.26; fits 6.20 with 1.14 s spare. Caption "Malware runs as you." [20]; "Ransomware locks your files." [27].
- v19r "The restart comes back." 4 words: rate 2.28; fits 4.05, and also the 3.30 s t05 fallback list (0.2 + 2.28 + 0.3 = 2.78). Caption "The restart comes back." [23].
- v20r "This one's real." 3 words: rate 1.71; fits 4.50.
- v15, v16, v17, v18 have 0.3 to 0.8 s of gate slack at six words or fewer; no reserve written. If one comes in over, cut a word ("Here's what attackers count on." is the same length). v21 has 1.44 s of slack and needs none.

## Captions (each line at most 28 characters; counts in brackets)

Narrator lines get the small CA caption (M5) in every aspect. `voPos: "top"` where the framing table says so.

| Cue | Caption |
|---|---|
| v3 | "A restart, put off" [18] / "three times." [12] |
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v14 | cue 2 from the measured start of the second sentence. Cue 1 "Malware runs as you." [20]; cue 2 "Ransomware locks what" [21] / "you can reach." [14] |
| v15 | "Here's what the attacker" [24] / "counts on." [10] |
| v16 | "Find a laptop that" [18] / "never restarted." [16] |
| v5b | "Ransomware locked the machines" is 30, so: "Ransomware locked the" [21] / "machines that never" [19] / "restarted." [10] |
| v17 | "Lock the files" [14] / "nobody backed up." [17] |
| v12 | "The desktop file was locked," [28] / "with no backup." [15] |
| niamh (burned, bubble hidden in the take) | cue 1 shot 1.280–3.615 "IT have taken mine offline" [26] / "while they rebuild it," [22]; cue 2 shot 3.716–5.985 "so I'm on pen and paper" [23] / "for the afternoon." [18] |
| v18 | `onCard: "hide"` (the card title is the same words) |
| v19 | "Then the same restart" [21] / "comes back." [11] |
| v20 | "From IT's own address." [22] / "This one's real." [16] |
| v21 | cue 2 from the measured start of the second sentence. Cue 1 "Updates close known holes." [26]; cue 2 "Restart the same day." [21] |
| only | `onCard: "hide"`; card lines "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19] |
| cta | `onCard: "hide"`; plate "Learn on Hacktivity.co.uk" [25] |
| Card titles | red "Your afternoon, their way in" [28]; blue "Now it's your inbox" [19]; open and close name "Malware, ransomware" [19] / "and updates" [11] (the one-line name is 31 characters: check the break on the render) |
| Chips and labels | "NIAMH'S DESK" [12]; 9:16 inset label "ISOLATED BY IT" [14]; 9:16 card inset label (fallback only) "FROM IT" [7] |
| Also inside | "Also inside:" [12]; chips "Macros in documents" [19], "Allowing what was blocked" [25], "Apps asking for access" [22] |

Caption footprint (M18): `voPos: "top"` on topic (all aspects), led_restart (16:9 and 9:16) and led_save (9:16), where the bottom caption would cover the panel text. On led_save 16:9 the bottom caption is clear (card 2 at output y 200–400, `Continue` 456–544). Check one still per aspect on card and lesson after t08.

## Also inside (S5)

Text row on `also`, no VO refers to it, stacked one to a line in 9:16 and 1:1.
- "Macros in documents": beat `enable_content` (scn `:438` to `:453`) and the Fernside credit note (`e19_enable_content`, scn `:286` to `:326`, subject `:292`).
- "Allowing what was blocked": beat `security_alert` (scn `:455` to `:470`, unsafe option "Click Allow so it stops" `:461`) and the fake 15:10 email (scn `:328` to `:362`, "click Allow when Quayholt Protect warns you" `:336`). The topic shot uses the same beat's frame for a different idea (malware runs as you); the chip names the act.
- "Apps asking for access": concept panel "Allow this app?" (scn `:521` to `:522`) and the Piledocs item (`e19_consent_unknown`, scn from `:188`, subject `:194`).
Not used: "Ransom messages: report" (mondayCard; a fourth chip would not stack at 1:1).

## Framing and scale (whole numbers only; M1, M14)

Source rectangles are 1920 x 1080 take pixels. t03 and t03b Choices modals are 714 px wide (x 603–1317); the t03b montage page and the t05b mail client are narrow (about 516 px). t03c caps the Choices modal at 520 px.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 3 on t03, window 640 x 360, x 640–1280, y 430–790 (cy 0.565): "Choice 1 of 4" (y 440) to the panel foot; the intro ends at y 419, above the window (measured) | 1.125 on **t03c**, freeze at its frame:c1-unpicked, window x centred on the 520 px modal; measure | 2 on t03c, freeze as 9:16; measure |
| topic | 3 on t03, window x 640–1280, y 165–525 (cy 0.319): "Choice 3 of 4", the situation in full, "What do you do?"; option 1's box (y 531) out. `voPos: "top"` (output above "Choice 3 of 4" is the dark room and panel frame, checked on a crop) | 1.125 on t03c, freeze at frame:c3-unpicked (options, `Next choice` and hint hidden for that frame only, proof mark); window x centred on the modal; `voPos: "top"`; measure | 2 on t03c, as 9:16; measure |
| pick_restart | 2 on t03, window y 440–980 (cy 0.657), whole panel width: "Choice 1 of 4" (y 440 before the pick, 456 after), both options, "Next choice"; the intro (ends y 419 before, 435 after) stays out | 1.125 on t03c (intro hidden), in and out from its c1 marks, cx on the modal; measure | 2 on t03c; measure |
| pick_save | 2 on t03, cx .5, cy .5 (window y 270–810; beat 4 has no intro) | 1.125 on t03c, from its c4 marks; measure | 2 on t03c; measure |
| led_restart | 2 on t03, window y 40–580 (cy 0.287): heading and card 1 (y 430–578); card 2 (from y 592) out. `voPos: "top"` | 1.125 on t03b (in 21.90–26.40), cards 504 px inside the 540 window; a page-colour patch from card 2's top to the panel's inner foot (display y about 625–920) hides card 2 and `Continue` for this shot only (exception 3); check the patch edge on a still. `voPos: "top"` | 2 on t03b, window placed so card 2 is out (measure) |
| led_save | 2 on t03, window y 540–1080 (cy 0.75): card 2 and `Continue`; the foot of card 1 shows above | 1.125 on t03b (in 27.00–31.20); `voPos: "top"` | 2 on t03b, card 2 and `Continue` |
| niamh | 2 on t07, cx .40, cy .62 (room at x 290–1245; nothing right of 1245) | 1.125, cx .318, cy .55 (x 340–880, y 120–1080); M15 inset of the isolated PC's screen at **4x** (source about x 676–733, y 746–790 on t07 at 9.0 s; 1.125 is already 2x) in the clear floor above the table, label "ISOLATED BY IT", during cue 2 (shot 3.716–5.985); if it covers Niamh or the caption, a timed chip instead | 2, cx .318, cy .62 |
| list | 2 on **t08b**, cx .5, rows window (t05b equivalent y 142–682); heading, tabs and count out; measure on t08b | 1.125 on t08b, cx .5 (t05b equivalent x 690–1230, y 142–682 inside the 960 height) | 2 on t08b, cx .5, same rows window |
| card | 2 on **t08**, the card pane (wide pane about x 826–1406): subject, From line, Time and the body's first lines; measure after t08 | 1.125 on t08b, the whole card pane (about 516 px) with the From line in frame; measure after t08b. Fallback only if the pane is wider than 540: 0.5625 with bars and a 2x M15 inset of the **From line**, label "FROM IT" | 2 on t08b; measure |
| lesson | 3 on t08, window 640 x 360 on the body's three lines (48 px text); measure | 1.125 on t08b, window moved to the body; measure | 2 on t08b, the body; measure |
| cards, also, close | full frame | full frame | full frame |

Masks: none. "0 of 6 sorted" is hidden in t08 and t08b (proof mark) and cropped out of the list windows; on the t05 fallback the rows window (t05 y 125–665) leaves it out too.

## Takes

Every take: player sprite `female_office_worker_v2` (`BE_SPRITE=female_office_worker_v2`; `sprite()` marks the key and throws if `BE_SPRITE` is set and the player is not `female_office_worker_v2`; `run-take.sh` defaults to that sprite), run as `tools/video/takes/run-take.sh ca19_malware_and_updates <take> "<new-game flags>" "--hide-hud --zoom-step 1"`, new game per take. Seeds are those of `docs/video/takes_ca19.md` (ST = `episode_e19_malware_and_updates_state`). Commit take scripts before running them.

| Take | Status | Entry state | Actions and marks | Feeds | Hides and hazards |
|---|---|---|---|---|---|
| t03_choices_reveal | **valid** (25 Nov; drop 0.09%) | none (fresh game); `BE_SPRITE` as above | as recorded: `Start`, `Make the choices`; beat 1 "Remind me tomorrow" (c1_pick 6.386), Next; beats 2 and 3 picked off camera; beat 4 "Leave it on the desktop" (c4_pick 16.431); `See where they led` (reveal 20.561); montage held | hook, topic, pick_restart, pick_save, led_restart, led_save (16:9) | modal drops 16 px when a pick lands (measured on beat 1); "Next choice" and "See where they led" not pressed before the out points (R2 checked) |
| t03b_choices_reveal_narrow | **valid** (25 Nov; drop 0.09%) | as t03 | as t03 (bezel capped at 560 px) | led_restart, led_save (9:16, 1:1); fallback for the Choices shots | its Choices modal stayed 714 px (16 px text at 9:16), hence t03c |
| **t03c_choices_narrow** | **NEW** (approved) | none (fresh game); `BE_SPRITE=female_office_worker_v2`; no flags: `run-take.sh ca19_malware_and_updates t03c_choices_narrow "" "--hide-hud --zoom-step 1"` | as t03b (`run(page, bridge, mark, { narrowed: true })`) plus two CSS rules before `Make the choices`: (1) the Choices modal (the minigame container that holds `.epr-sbx-*`, 714 px at x 603–1317 in t03b) capped at **520 px**, centred, as `narrow()` in `_ca16.mjs` does for the bezel; (2) `.epr-sbx-intro { display: none }`. Find the modal's class first with a dry-run probe mark `modal-chain` that walks up from `.epr-sbx-root` (capped at 640 px in `episode-runner.css`) recording each ancestor's class and width; narrow the one that measures 714 px to 520 (`.epr-sbx-root { max-width: 496px !important }` if the root then overflows); the bezel `narrow()` does not reach it. (3) Beat 3 topic frame: after the beat 2 `Next` and its sleep, add a style `.epr-sbx-options, .epr-sbx-confirm, .epr-sbx-hint { visibility: hidden !important }`, mark `c3_shown`, sleep 700, mark `frame:c3-unpicked` with `optionsVisible` (must be false), remove the style, sleep 400, then press "Leave protection on and tell the service desk" as t03 does. Marks as t03b, plus c2_shown (straight after the beat 1 `Next` and its sleep), c3_shown and frame:c3-unpicked; the beat 2 and 3 sleeps total 1100 ms as in t03, so the c1 and c4 offsets do not move; `modal-box` at each frame mark (box width at most 520), `intro-proof` (no element with "not scored" visible) | hook, topic, pick_restart, pick_save (9:16, 1:1) | the 16 px drop at each pick is 32 px at 1.125: keep the window large enough that "Choice N of 4" stays in through it; text wraps more at 520 px, so the modal is taller: measure every window from its marks; never press past `See where they led` |
| t05_inbox_list, t05b_inbox_list_narrow | **valid** (t05b drop 0.50%, usable per CA0); now **fallback** for list | defend seed: `--set ST={"done":["brief","mistake","flip"]}`; `BE_SPRITE` as above (t05b with `BE_NARROW_PX=520`) | as recorded | list, only if t08b fails | the pointer moves at list-held (t05 9.799, t05b 9.981) and hovers wrong rows: cut t05 6.45–9.75 or t05b 6.65–9.93 (3.30 s; list shot shrinks by 0.75 s and card grows by 0.75 s) with v19r; 16:9 must use t05b (t05 truncates both subjects) |
| t07_niamh_end | **valid** | stepAway seed: `--set ST={"done":["brief","mistake","flip","defend"]} --set episode_e19_malware_and_updates_defend_complete=true --set kit_defend_done=true --set kit_attack_done=true --set episode_e19_malware_and_updates_defend_percent=60 --set kit_quiet=true`; `BE_SPRITE` as above | as recorded: open kiosk, `Look up`, run to bark_start + 7 s | niamh (in 5.26, out 11.48) | bubbles hidden and Darren muted in the take, so the cast caption is burned (M12 minor until a re-take with her bubble on); sprites about 40 px tall |
| **t08_restart_notice** | **NEW** (approved) | defend seed: `--set episode_e19_malware_and_updates_state={"done":["brief","mistake","flip"]}` (opens on the Defend panel, `Open the inbox`); `BE_SPRITE=female_office_worker_v2`; `run-take.sh ca19_malware_and_updates t08_restart_notice "<seed>" "--hide-hud --zoom-step 1"`. Base: copy `tools/video/takes/ca19/t05_inbox_list.mjs` | (1) CSS before the inbox opens: `INBOX_HIDE` (from ca13: `.aw-team-tally`, `.tri-verdict-hint`, the Red flags blocks, the "clean" advisory) and `.tri-actions, .tri-hidden-btn, .tri-progress { visibility: hidden !important }`. **Not** `.mail-body` (t05's `CARD_HIDE` must not be copied). (2) Interact with the kiosk, `Open the inbox`, `Start`. (3) Park the pointer at the right margin outside the mail client (for example x 1800, y 900) before the list draws; mark `list` with rows and boxes; hold **4.5 s** with no pointer movement; mark `list-held`. (4) `mouseClick(page, '.mail-row', /Updates installed: restart within a day/i, ...)`; mark `row_open`, asserting subject "Updates installed: restart within a day", time 15:30, From name "Quayholt device management" and address `device-management@quayholt.example`. (5) Straight after `row_open`, move the pointer back to the right margin with `steps` of 6 or fewer; mark `pointer-parked`. If it is later than row_open + 0.50, the card's in point is `pointer-parked` + 0.10 and every later point moves by the same amount. (6) Proofs: `card-body-proof` (`bodyTextVisible` true for "Updates have been installed"; verdict buttons not visible; `.tri-progress` hidden); `auth-proof` (whether the SPF, DKIM and DMARC lines from the item's `auth` block show on the card, with their box). (7) Hold the card **13.5 s**; marks `frame:list`, `frame:card` (row_open + 0.6), `frame:lesson` (row_open + 6), `card-held`, `end`. Nothing pressed after the row click | card, lesson (16:9) | body visible (unlike t05); if the auth lines show, keep them out of the card and lesson windows (the fake 15:10 email passes SPF, DKIM and DMARC too, scn `:337` to `:340`, so they would be a false cue next to v20); check the card has settled by row_open + 0.60 (t05 marked its card frame at + 1.20); if not, card runs + 1.20 to + 5.70 and lesson + 5.70 to + 11.90, still inside the 13.5 s hold, with the t05 list fallback as well |
| **t08b_restart_notice_narrow** | **NEW** (approved) | as t08, plus `BE_NARROW_PX=520` | as t08, with the mail client narrowed as t05b does (`NARROW_MAIL` with 560 replaced by `BE_NARROW_PX`) | list (all aspects), card and lesson (9:16, 1:1) | required for 1:1 (the wide pane is about 580 px, over the 540 window); check that full subjects show on the list, as in t05b |
| t01_anjali_hook, t02_brief, t02b, t04_flip, t04b, t06_lookup_panel, t06b | **retired** from this cut | — | — | — | the hook opens on the restart prompt (CA0 ruling); the brief carries the authorisation box; the flip is an edit join; the debrief panel is game furniture |

## Notes for the edit

- **Never on screen or spoken:** the brief and its scope box, any score or count ("0 of 6 sorted", the Choices intro's "not scored"), verdict buttons and hints, the debrief and "Before the debrief" panel, Anjali's debrief lines, the 15:10 email's body. The montage's step strip shows a "5 Debrief" tab label in led_restart 16:9; it is a label, not the panel, as in r1.
- **Flip** as ca03 r2: one flip per trailer, niamh into blue_card, 12 to 16 frames inside the card; v18 at +0.2 starts mid-flip.
- **Close (M13), layout C** as ca20 r8 (no attacker seat): `ca.only_pos: "top"`, wordmark `["HACKTIVITY","CYBER AWARE"]`, `ca.only` three lines, three chips, `layout {"1:1": {"mark_y": 0.14}}`, `timing {slide_end 0.4, shrink_end 0.8, text 0.8, url 0.9, tag 1.0}`, `stages.split` 6.40, no `ca.tagline` (the old "Make the calls · See where they lead" goes). Lint, then one still per aspect at each stage.
- **Joins:** open `seam`, red_card `cut`, flip `flip`, blue_card `seam`, close `seam`, the rest `cut` (r1 plan).
- **Music:** Guitar Motif @ 75.35 from the r1 plan (unheard), `length` 71.32, `gain_db` -5, `fade_out` 2.5; duck and audio blocks as r1. The beat table (M10) is built at the edit stage.

## Truth check

- v3 and hook: "Postponed 3 times." (scn `:423`).
- v14: "A program, a macro inside a document, or an app you connect, runs with your access. It can read what you can read ... and reach the shared drives you reach" (concept panel "It runs with your access", scn `:509` to `:510`); the attacker's "next move is for that program to reach a shared drive and lock the machines behind it" (scn `:522`). "Malware runs as you" sits over "a file tried to run"; "Ransomware locks" is said of malware in general, not of that file (which in this episode is a password stealer, `:535`).
- Red card and v15: the attacker's view is the episode's own (scn `:522`, "To a real attacker, a restart put off ... is a program running with the user's access"). Neither claims a seat.
- v16: postponing is what the attacker counts on (`:522`); "the machines that had never restarted were the ones it locked" (scn `:527`).
- v5b: scn `:527`.
- v17 and v12: "The file on the desktop was locked with everything else, and the desktop isn't backed up." (scn `:539`); "lock the machines behind it" (`:522`).
- Niamh: scn `:857`, the step-away bark after the defend half; the isolated PC `:921` to `:941`.
- v18: the defend half is the inbox (brief, scn `:405` and strings `brief`).
- v19: the hook's "Updates are ready. Restart to finish installing them" (`:423`) and the 15:30 "Updates installed: restart within a day" (`:370`) are the same restart.
- v20: From `device-management@quayholt.example` (`:367`), envelope `quayholt.example` (`:377`); the fake is from `support@quayholt-it-support.example` (`:331`). "'Restart within a day, or it restarts itself at 19:00' is a clear deadline with a stated reason, from IT's own address. That is how a genuine update prompt reads, not a tell." (`whyFine.urgencyCalibrated`, scn `:384`).
- v21 (the lesson): panel heading "Updates close known holes"; "Most updates fix a hole attackers already know about. When your device or IT asks, install it and restart the same day" (scn `:513` to `:514`). The body says "within a day"; `:385` says "restart the same day".
- S2 search over this script's trailer text (VO, cards, chips, tabs, captions): no audit, authoris, booked, test, scope, pen test, exercise, engagement or assessment, and none of the four banned phrases. The brief's scope note never appears (t02 retired).
- S6: "Remind me tomorrow" is what most people click on a busy afternoon; "Leave it on the desktop" is where most people keep a file they are working on; the 15:30 notice has a deadline and a self-restart warning, and a viewer fresh from "spot the fake" may report it (its `falseAlarmCost`, scn `:387`). The sender is what settles it.

## Owner questions

1. **Hook stake (R1-m1, not adopted).** v3 restates the panel, and "ransomware" first comes at 9.6 s. Option: a new v3, "Put off three times. Ransomware waits." (6 words, 1 stop, 3.42 s rate read; hook grows to 4.00 s, total 71.62 s; one more line to voice). Default: keep v3.

Closed: Niamh kept with a burned caption (old 1); t03c approved (old 2); 9:16 patch kept, now covering `Continue` too (old 3); name break checked on the render (old 4); shared v1 (old 5); v19 rewritten (old 6).

## Episode text changes requested

None.

## New narrator lines to voice (exact text), 8

- **v14** "Malware runs as you. Ransomware locks what you can reach."
- **v15** "Here's what the attacker counts on."
- **v16** "Find a laptop that never restarted."
- **v17** "Lock the files nobody backed up."
- **v18** "Now it's your inbox."
- **v19** "Then the same restart comes back."
- **v20** "From IT's own address. This one's real."
- **v21** "Updates close known holes. Restart the same day."

Reserves v14r, v19r, v20r are voiced only if needed. Kept as voiced: v3, v5b, v12, the shared v1 (ca16 folder) and the batch `only` and `cta`. Retired (voiced, unused): ca19's own v1 (older words), v1c (banned "This episode:"), v2, v4, v5, v6, v7 ("desk inbox", T8), v8 (filler, T8), v10, v11, v13 (old tagline close).
