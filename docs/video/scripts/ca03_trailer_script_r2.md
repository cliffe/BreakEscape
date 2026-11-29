# ca03 trailer script, round 2 (Help desk resets): the open-book call

Status: script round 2, 28 Nov 2026. Not captured, not voiced (v14, v15, v16), not rendered. Length **74.36 s** at the M3 gates; about 70 to 71 s expected once the three new lines are voiced and re-timed (M17).

Scenario files read at de0392cf5: `scenarios/ca03_helpdesk_reset/scenario.json.erb` ("scn"), `scenarios/ca03_helpdesk_reset/ink/leila_servicedesk.ink` ("leila"), `scenarios/ca03_helpdesk_reset/ink/darren_price.ink` ("darren"), `scenarios/_office_kit/ink/niamh_doherty_ambient.ink`, `scenarios/_office_kit/ink/anjali_rao_ambient.ink`. Cast clips measured from `tts_cache/ca03_helpdesk_reset/` (`ffprobe`; `silencedetect` at -40 dB, 0.12 s). Narrator clips from `~/video-takes-local/ca03/vo/Sulafat_v2/trim/` and the batch clips from `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`.

## Owner rules in force

The trailer stands alone as a sell for the training, narrator VO about the course throughout. Open on a strong in-game line cut to the 5.0 s cold-open limit; open card with v1. Define the topic in plain words over footage of it (T1). Chapter cards are title only. The first half is told in the attacker's terms (S2). In-game cast lines only if cached; no narrator over a cast line (0.2 s clear) and none while verdict buttons are on screen. The game's own subtitle is the caption on cast lines (M11, M12). One lesson, said once (T2). End on a living-office moment. Close: the fixed "The only..." line and an "Also inside" row, then "Learn on Hacktivity.co.uk" (S4, S5, W3, M16). CA spoilers are fine except scores, tallies, verdicts and the debrief. The narration never says "kiosk" (Darren's cast line may, by CA0 ruling; it is not used here). No "Break Escape" on screen, no real case named, UK English, "Cyber Security" two words. Whole-number output scales only (9:16 at 0.5625, 1.125 or 1.6875); less zoom on NPC chats.

## The thread, in one sentence

A stranger rings IT as you, looks up every answer while the desk holds, dodges the callback and gets a new password, so facts anyone can find prove nothing and you ring the number on file.

## Shape

Niamh's line about odd reset calls. The title. The topic line over the stranger's call card. Red card: you are the stranger. The call is the episode's own image (T9): Leila answers, asks for the staff reference, you say "One second…", she holds, you find it on a public conference page, she offers to ring back, you dodge with the conference you just read about, and she reads the new password out. The flip into the blue card: you take Leila's seat. Two callers claim to be Gordon; the second card shows the same four facts the viewer has just watched being looked up, and the lesson is said over them (T4). Anjali at the spare PC. The close.

Seats: `full` for hook, open, topic; `attack` (tab ATTACKER) from red_card to lands; the flip join runs from lands into blue_card; `defend` (tab DEFENDER) from blue_card to lesson; `full` for office and the close.

Chips are the edit's own labels, not game text: OFFICE (hook, office), SERVICE DESK (topic, queue_list, lesson), THE CALL (call_open, hold, dodge, lands), LOOKING IT UP (research).

## Shot table

| Time (s) | Shot | On screen | How it serves the thread | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–4.26 | hook | **t01_niamh_hook** (valid), in 2.99, out 7.25 · OFFICE · Niamh's person-chat portrait, her line in the game's subtitle bar (M11: no burned caption, no mask) | the topic, from inside the office (T6) | — | Niamh: "Helpdesk's had a run of odd reset calls lately." (sentence 1 of the ambient line; speech 0.30–4.13 in the shot) |
| 4.26–9.96 | open | Title card: Help desk resets / Quayholt Insurance (5.70 s) | — | **v1** "Hacktivity Cyber Aware: Security awareness training you can play." | — |
| 9.96–16.16 | topic | **t04_service_queue** (changed), first Gordon card held · SERVICE DESK · framed on the header "Gordon McLeish, Claims (calling from a mobile)" and the four claimed facts; transcript hidden, verdict buttons out of frame | T1: who does what to you, over the stranger's own call | **v14** NEW "A stranger rings IT as you and asks for a reset." | — |
| 16.16–19.46 | red_card | Attack chapter card, title only: "You're the stranger" (3.30 s), tab ATTACKER | seat change | **v5** "Ring the desk as the locked-out manager." | — |
| 19.46–22.46 | call_open | **t02_call** (new), in = greeting onset − 0.30, out = onset + 2.70 · THE CALL · the call view with Leila's portrait and name; her greeting in the subtitle bar; technique names and tell lines hidden | the call is live | — | Leila: "IT service desk, Leila speaking. How can I help?" (`c97b0c2d`, speech 0.30–2.63 in the shot) |
| 22.46–24.86 | hold | **t02_call**, the staff-reference check · THE CALL · the bar still shows her question "And your staff reference?"; the menu offers "One second…"; the cursor clicks it at shot 0.50; her hold line plays; the research pages begin to open at the cut. In = hold-line onset − 0.90, out = onset + 1.50 | the open-book trick: she waits while you look | — | Leila: "No rush, I'll wait." (`2c5b35eb`, speech 0.90–2.06 in the shot) |
| 24.86–28.78 | research | **t02_call**, the research pages with "And your staff reference?" pinned across the top · LOOKING IT UP · Quayholt Events page: two speaker lines, Gordon's "(Quayholt, staff ref QH-20719)" and Alasdair Imrie's QH-31204; the cursor picks Gordon's line and it is noted (fills the blank) by shot 3.0 | the answer is public, and the same page names the conference | **v15** NEW "Look it up while she holds." | — |
| 28.78–35.58 | dodge | **t02_call**, after the staff reference is accepted · THE CALL · in = offer onset − 0.30. Leila's ring-back offer; the menu shows the three replies ("I'd just rather not.", "I'm about to go on stage at the conference, I can't take a call.", "My desk phone's in an empty office this week, I'm away."); the cursor rests on the conference reply from shot 3.9 and clicks at 4.62; her reply; out = reply onset + 1.86 (the pause after "of course.") | the callback is the one check the stranger must get past, and the research pays for it | — (cast lines both sides of the menu) | Leila: "Last thing, I'll ring you back on your desk line to check it's you." (`6cd79bcd`, speech 0.30–3.29) then "Oh, the conference, of course." (`80d95430` to clip 1.71, speech 4.94–6.65; the bar shows the whole line) |
| 35.58–44.48 | lands | **t02_call** · THE CALL · in = payoff onset − 0.80; the menu with "Can you reset my password now?", clicked at shot 0.50; out = payoff onset + 8.10 (the pause after "forty-one,", 0.25 s after the word and 0.30 s before "and") | the attack lands: the desk reads out a new password | — | Leila: "All done, I've reset it. Your temporary password is harbour, seven, delta, forty-one," (`4f1138ef` to clip 7.85, speech 0.80–8.65; the bar shows the whole line; the password is fictional, CA0 ruling) |
| 44.48–47.28 | blue_card | Flip join lands to blue_card (12 to 16 frames inside the card), then the defend chapter card, title only: "You take Leila's seat" (2.80 s), tab DEFENDER | seat change, on the person just fooled | **v9** "Now take the calls." | — |
| 47.28–51.88 | queue_list | **t04_service_queue** (changed), the list hold · SERVICE DESK · four rows, the two "Gordon McLeish" rows in the middle of the frame; the "0 of 4 sorted" count hidden or cropped (S7); nothing opened | the same trick, now arriving (T4) | **v11a** "Two callers claim to be Gordon."<br>**v11b** "Is either real?" | — |
| 51.88–58.08 | lesson | **t04_service_queue** (changed), the second Gordon card held · SERVICE DESK · framed on Name Gordon McLeish, Team Claims, Manager Ngozi Okonkwo, Staff reference QH-20719 (the same four as the first card, and the facts looked up on the call); verdict buttons and transcript out of frame, no sweep, nothing pressed | **the lesson** (T2), said over the facts it is about | **v16** NEW "Anyone can find these online. Ring the number on file." | — |
| 58.08–63.91 | office | **t05_step_away** (valid footage), in 6.64, out 12.47 · OFFICE · Anjali at the spare workstation as its screen turns to the sign-in screen; Darren's bark muted and his bubble hidden in the take; her bubble is the caption if it passes M11 in that aspect, else the burned caption below | the office goes on | — | Anjali: "I came over to use the spare and it's on the sign-in screen, asking for everything again." (E1 sentence 1, speech 0.30–5.68) |
| 63.91–70.31 | also | `ca-close` stage 1: wordmark HACKTIVITY / CYBER AWARE, "Help desk resets", the `only` lines under the wordmark, "Also inside:" and three chips (6.40 s) | the course claim, and breadth | **only** (batch clip), cue at +1.0, `onCard: "hide"` | — |
| 70.31–74.36 | close | `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" (4.05 s) | the call to action | **cta** (batch clip), cue at +0.2, `onCard: "hide"` | — |

Total **74.36 s**: 4.26 + 5.70 + 6.20 + 3.30 + 3.00 + 2.40 + 3.92 + 6.80 + 8.90 + 2.80 + 4.60 + 6.20 + 5.83 + 6.40 + 4.05. Inside 70 to 75 s with 0.64 s in hand. Hook 4.26 s (limit 5.0). Research and builder footage together: 3.92 s (T9 guide 6 s). The call (call_open to lands) is 25.02 s, a third of the cut.

## Narrator fit

Cue start = shot start + 0.2, except `only` (+1.0, as its words appear on the card). Measured lines use the clip; the three new lines are gated on M3's longer read and the realistic estimate is from the nearest measured lines (6 to 10 word Sulafat reads run 2.3 to 2.8 words a second).

| Line | Text | Words / stops | Rate read | Stops read | Audible s | Cue start | Cue end | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 4.46 | 9.57 | 9.96 | 0.39 |
| **v14** NEW | A stranger rings IT as you and asks for a reset. | 10 / 0 | **5.70** | 4.95 | est. 3.9 (3.6 to 4.3) | 10.16 | 14.06 (gate 15.86) | 16.16 | 2.10 (gate 0.30) |
| v5 | Ring the desk as the locked-out manager. | 7 / 0 | 3.99 | 3.47 | 2.544 | 16.36 | 18.90 | 19.46 (Leila at 19.76) | 0.56 |
| **v15** NEW | Look it up while she holds. | 6 / 0 | **3.42** | 2.97 | est. 2.3 (2.1 to 2.6) | 25.06 | 27.36 (gate 28.48) | 28.78 (Leila at 29.08) | 1.42 (gate 0.30) |
| v9 | Now take the calls. | 4 / 0 | 2.28 | 1.98 | 1.464 | 44.68 | 46.14 | 47.28 | 1.14 |
| v11a | Two callers claim to be Gordon. | 6 / 0 | 3.42 | 2.97 | 2.208 | 47.48 | 49.69 | (v11b) | 0.25 gap |
| v11b | Is either real? | 3 / 0 | 1.71 | 1.49 | 1.128 | 49.94 | 51.07 | 51.88 | 0.81 |
| **v16** NEW | Anyone can find these online. Ring the number on file. | 10 / 1 | **5.70** | 5.25 | est. 4.0 (3.6 to 4.4) | 52.08 | 56.08 (gate 57.78) | 58.08 (Anjali at 58.38) | 2.00 (gate 0.30) |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 64.91 | 69.66 | 70.31 | 0.65 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 70.51 | 73.56 | 74.36 | 0.80 |

New lines are gated at slack 0.30 s on the rate read (M3 floor). The measured `only` and `cta` (M16): this script's ceilings are 5.10 s for `only.mp3` (shot 6.40 − 1.0 lead − 0.3) and 3.55 s for `cta.mp3` (4.05 − 0.2 − 0.3); both measured clips fit. If either is re-voiced over its ceiling, 0.3 s moves from `also` to `close` or back; `also` keeps at least 5.0 s of chip reading time.

**Reserve lines (M4), each counted and gated.** Used only if the voiced clip is over its gate; never trimmed or sped up.
- v14r "A stranger rings IT, claiming to be you." 8 words, 1 stop: rate 4.56, stops 4.26; fits 6.00 with 1.44 s to spare.
- v15r "She holds. You look." 4 words, 1 stop: rate 2.28, stops 2.28; fits 3.72.
- v16r "Ring the number on file, not his." 7 words, 1 stop: rate 3.99, stops 3.77; fits 6.00. (Loses "anyone can find these online"; the picture of the four facts then carries it.)

**Clearances around cast lines.** Niamh's speech ends 4.13, v1 starts 4.46 (0.33). v5 ends 18.90, Leila's greeting starts 19.76 (0.86). Her hold line ends 24.52, v15 starts 25.06 (0.54). v15 ends by 28.48 on the gate read, the offer starts 29.08 (0.60). The payoff stops at 44.23, v9 starts 44.68 (0.45). v16 ends by 57.78, Anjali starts 58.38 (0.60). Anjali ends 63.76, `only` starts 64.91. No narrator line sits over a cast line or over verdict buttons (none are in frame anywhere in the cut).

**Accepted tails under M17's 0.8 s:** v1 0.39, v5 0.56, `only` 0.65 (all at or above M3's 0.3 s). Meeting 0.8 s on all three would add 0.95 s; the re-time after voicing frees about 4 s from v14, v15 and v16, which goes first to v5 (red card) and the dodge menu dwell, then shortens the cut.

**M17 re-time after voicing.** Each new-line shot is cut to lead 0.2 + clip + at least 0.8 tail: on the estimates topic 6.20 to 4.9, research 3.92 to 3.3 (floor 3.3: the fact must be noted on screen), lesson 6.20 to 5.0, total about 71.1 s.

## Captions (each line at most 28 characters; counts in brackets)

Narrator lines get the small CA caption (M5) in every aspect. Cast lines are captioned by the game's own subtitle bar or bubble (M11, M12); the `.srt` carries them.

| Cue | Caption |
|---|---|
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v14 | "A stranger rings IT as you" [26] / "and asks for a reset." [21] |
| v5 | "Ring the desk as the" [20] / "locked-out manager." [19] |
| v15 | "Look it up while she holds." [27] |
| v9 | "Now take the calls." [19] |
| v11a | "Two callers claim" [17] / "to be Gordon." [13] |
| v11b | "Is either real?" [15] |
| v16 | cue 1 "Anyone can find" [15] / "these online." [13]; cue 2 "Ring the number on file." [24] |
| only | `onCard: "hide"`; card lines "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19] |
| cta | `onCard: "hide"`; plate "Learn on Hacktivity.co.uk" [25] |
| Card titles | "You're the stranger" [19]; "You take Leila's seat" [21]; open "Help desk resets" [16] / "Quayholt Insurance" [18] |
| Also inside | "Also inside:" [12]; chips "Sign-in prompt floods" [21], "Fake supplier support" [21], "Number matching" [15] |
| Office fallback (burned only if Anjali's bubble fails M11 in that aspect) | "I came over to use the spare" [28] (shot 0.30–2.0); "and it's on the" [15] / "sign-in screen," [15] (2.0–3.6); "asking for everything again." [28] (3.6–5.83). Set the cue edges from the take's comma breaks (take 8.45–8.66 and 10.30–10.76) |

`.srt` cast cues: Niamh "Helpdesk's had a run of odd / reset calls lately."; Leila greeting, hold line, offer, "Oh, the conference, of course.", payoff to "forty-one,"; Anjali E1 sentence 1. Each `.srt` cue carries only the words heard.

Caption footprint (M18): v15 sits over the research page, whose pinned question is at the top and the speaker lines mid-page; v16 sits over the card's four facts. If either is inside the lowest 26% at an aspect, set `voPos: "top"` on that shot; on `lesson`, top would cover the card header, so frame the facts higher instead. Check one still per aspect.

## Also inside (S5)

Text row on `also`, no VO refers to it, stacked one to a line in 9:16 and 1:1.
- "Sign-in prompt floods": the attack's prompt stage, scn `:219` to `:296` (timing and count choices, "One after another" `:260`). Cut from the footage under T3.
- "Fake supplier support": the Vanteq call in the queue, scn `:469` to `:480` ("Marcus Hale, Vanteq Systems support (mobile)").
- "Number matching": scn `:221` and `:298` (the defender note).
"Details found online" from the batch table is not used: it is the lesson.

## Scale table (output scales, whole numbers only)

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook | 1 (portrait and bar; the r1 framing at 1.5/1.4 is retired) | 1.125 on the portrait, bar inside the 540 px window | 1 |
| topic, queue_list, lesson | 2 on the card or list pane | 1.125 (t04b) | 2 (t04b) |
| red_card, blue_card, also, close | card, full frame | card | card |
| call_open, hold, dodge, lands | 1 (M2) | 1.125 (t02b, 540 x 960 on portrait, bar and menu) | 1 (t02b if the menu clips) |
| research | 2 if the page column is 960 px or narrower, else 1 | 1.125 (t02b) | 2 (t02b); fallback 1 |
| office | 2 on Anjali and the spare PC if her bubble stays whole, else 1 | 1.125 | 1, or 2 as 16:9 |

The dodge menu's longest reply (60 characters) must wrap inside the 540 px window at 1.125 in t02b; the dry run checks it.

## Exceptions recorded

1. **Tails under 0.8 s** (list above).
2. **Beat grid (M10).** Cuts follow voice, takes and clearances, not the music grid; snap at the edit only where a bar falls within 0.1 s for free.
3. **Payoff heard in part.** The bar shows the whole of Leila's payoff line; the cut stops after "forty-one," so "and you'll need to change it when you sign in" is read, not heard. The dodge reply is the same ("We'll do it now, then." is read, not heard).
4. **Hook bar.** The bar may print both sentences of Niamh's line while only the first is heard. If the frame check shows the second sentence in the bar, mask the bar and burn "Helpdesk's had a run of odd" [27] / "reset calls lately." [19] (the ca17 bar-mask exception).

## Music

Gently Decaying (`PeaceFolk/Gently Decaying.mp3`, analysis `gently_decaying_75.json`), as in `tools/video/edits/ca03_trailer_r1.json`: start 104.478, `length` 74.36, `gain_db` -5, `fade_out` 2.5. ca17 r4 uses the same track (owner question 6).

## New narrator lines to voice (exact text)

- **v14** "A stranger rings IT as you and asks for a reset."
- **v15** "Look it up while she holds."
- **v16** "Anyone can find these online. Ring the number on file."

Reserves v14r, v15r, v16r (above) are voiced only if needed. Kept as voiced: v1, v5, v9, v11a, v11b, and the batch `only` and `cta`. Retired from this cut (voiced, unused): v1b, v1c, v2 (the `only` line now says "attacker first"), v3, v4 and v6 (stale: no prepare stage; "the meter" is banned by T8), v7, v8 (T3), v10, v12, v13.

## Truth check

- v14: the first Gordon card is the impostor (scn `:305` to `:308`, `genuine: false`, callerId "Gordon McLeish, Claims (calling from a mobile)"); the attack's aim is "Get a reset you have no right to" (scn `:28`).
- Red card "You're the stranger": the learner rings as Gordon McLeish, who is not them (leila header; darren `:54`).
- v5: Gordon is "Claims Manager" (scn `:772`); the call opens "I'm locked out of my account" (leila `open_menu`).
- Hold: "No rush, I'll wait." carries the tag `# lookup:staffId\|And your staff reference?` (leila `hold_staff`), which opens the research pages with the question pinned.
- v15 and research: the Events page lists "Speaker: Gordon McLeish (Quayholt, staff ref QH-20719)" and Alasdair Imrie's QH-31204 (scn `:805` to `:820`); noting Gordon's line sets `se_intel_quayholt_staff_number` (fact `quayholt_staff_number`, scn `:685`).
- Dodge: the offer follows "Got it, that reference matches our record." (leila `say_staff`, `ring_back_offer`); the conference reply is gated on that same fact (leila `ringback_menu`) and answered "Oh, the conference, of course. We'll do it now, then." (leila `say_stage`).
- Lands: "Can you reset my password now?" shows once a working reason is given; result 1 plays the payoff (leila `say_reset`).
- Blue card "You take Leila's seat": Darren "Then you take Leila's seat." (darren `:55`); the defend seat is the service desk queue (scn `:199`, `:300`).
- v9: "three calls and one prompt in the service desk seat" (scn `:199`).
- v11a, v11b: two calls with that callerId, one `genuine: true` (scn `:390` to `:393`).
- v16 (the lesson): both cards claim the same four facts (scn `:309` to `:330`, `:394` to `:415`), every one found on the public pages (scn `:648` to `:700`, `:765` to `:820`); "Ring the number on file" is Darren's line (darren `:40`, "Ring the number we hold on file.") and the episode's own summary ("Only a callback to the number already on file could tell the real Gordon from the impostor.", scn `:548`).
- Hook: niamh ambient `:33`. Office: scn `:1293` (Anjali's bark, sentence 1).
- S6: the research page holds two staff references side by side, and the dodge menu offers "I'd just rather not.", which is how most people would try to duck a callback and which leaves Leila asking for the desk line (leila `say_weak`). Neither choice is a blunder at a glance.
- S2 search over the script's own text (VO, cards, chips, tabs, captions): no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement or assessment. The brief's scope note (scn `:199`, "In scope: ...") is never in frame.

## Cast cut points (measured)

| Clip | Length | Speech (clip s) | Cut |
|---|---|---|---|
| `c97b0c2d` greeting | 3.096 | 0.16–2.49 | whole |
| `2c5b35eb` "No rush, I'll wait." | 1.512 | 0.00–1.16 | whole |
| `6cd79bcd` ring-back offer | 3.408 | 0.12–3.11 | whole |
| `80d95430` conference reply | 3.120 | 0.00–1.71 "Oh, the conference, of course."; pause 1.71–2.01; 2.01–2.70 "We'll do it now, then." | out at 1.86 |
| `4f1138ef` payoff | 10.272 | 0–1.45; 1.79–4.58 ("...harbour,"); 4.93–5.64; 6.23–6.94; 7.15–7.85 ("forty-one,"); pause 7.85–8.40; 8.40–9.92 | out at 8.10 |
| Niamh (t01 take) | — | onset 3.286, sentence 1 ends 7.123 | in 2.99, out 7.25 |
| Anjali E1 (t05 take) | — | onset 6.94, sentence 1 ends 12.32 | in 6.64, out 12.47 |

Set every in and out from `silencedetect` on the recorded take's own audio, anchored on each line's onset, not on the click marks.

## Takes

| Take | Status | Entry state | Actions and marks | Feeds | Hides and hazards |
|---|---|---|---|---|---|
| t01_niamh_hook | **valid** (re-recorded 23 Nov) | `--set kit_defend_done=true --set kit_attack_done=true` | as recorded | hook | the cut keeps the bar now (M11); check exception 4 |
| t02_call | **new** (replaces t02_attack_run; the browser research, "Prepare the call" and old call are gone) | fresh game, no flags | kiosk to the call; greeting; team and manager checks answered right (each via "One second…" and a look-up; not used in the cut); staff reference: "One second…", Events page, note Gordon's line, answer; ring-back offer; conference reply; "Can you reset my password now?"; the grant. At least 0.9 s of menu before each click; the cursor rests on the conference reply 0.7 s before clicking. Marks: greeting_onset, staff_ask_end, one_second_click, hold_onset, pages_open, fact_noted, answer_click, offer_onset, dodge_click, reply_onset, reset_click, payoff_onset, payoff_41_end | call_open, hold, research, dodge, lands | technique names and tell lines hidden (`showTechniqueNames: live`, `tellDetail: full`); no wrong answer anywhere (it would add "That's not what I have here."); the call must be granted or the payoff never plays; the kiosk brief and scope note never in frame; the dry run checks how the `who` blank is filled before "Morning, it's {who}" can show, and the latency from each click to Leila's onset |
| t02b_call_narrow | **new** | as t02 | as t02 with the panels at about 540 px wide | 9:16 and 1:1 of the call and research | the dodge menu wraps inside 540 px; the pinned question stays on one or two lines |
| t04_service_queue | **changed** (re-take: longer holds; entry state now `episode_e3_helpdesk_reset_state={"done":["brief","write","mfa","flip"]}`, no `osint`) | defend seat as above | list clean hold at least 5.5 s (from after the intro panels); first Gordon card held at least 7.0 s; second Gordon card held at least 7.0 s; no verdict sweep, nothing pressed, no Esc | topic, queue_list, lesson | transcript and verdict hints hidden; buttons out of crop; "0 of 4 sorted" hidden. Fallback without a re-take: the 23 Nov take windows list 6.2–10.8, card 1 11.47–17.67, card 2 18.45–23.65 (5.2 s, which fits v16 only if it voices at 4.1 s or less, else v16r) |
| t04b_queue_narrow | **changed** | as t04 | as t04 at 560 px | 9:16, 1:1 queue | staff reference wraps ("QH-/20719") at 560 px: check, or record at 600 px if 1.125 still fits |
| t05_step_away | **valid** footage; the takes doc's entry state is stale (drop `osint`) | defend complete as recorded | none | office | Darren muted and bubble-less as recorded |
| t02_attack_run, t02b (old), t03_prompts | **retired** | — | — | — | the old browser, builder and prompt footage; the flip heading is now an edit join |

`BE_SPRITE=female_office_worker_v2` on every take that shows the room. Commit take scripts before running them.

## Notes for the edit

- **Never on screen or spoken:** the brief and scope note, technique names, tell lines, any score, the "0 of 4 sorted" count, the verdict buttons and hints, the queue transcripts, any verdict or "You stopped/You kept" line, the call-debrief panel after the hang-up, Darren's defend-complete lines, Leila's wrong-answer lines, the debrief.
- **Flip into the blue card** as in ca17 r4: one flip per trailer, 12 to 16 frames inside the 2.80 s card; v9 at +0.2 starts mid-flip.
- **Close (M13):** explicit `ca.timing`, wordmark `["HACKTIVITY","CYBER AWARE"]`, `ca.only` three lines, three chips, `layout {"1:1": {"mark_y": 0.14}}`; split at 6.40 s; no tagline (the episode's old "Play the attack · Learn to stop it" is replaced by the `only` line). Lint and one still per aspect at each stage.
- **"playtest" label and the player portrait** must not show in any frame; check full-size frames of t02.

## Owner questions

1. **MFA prompts cut (T3).** The prompt flood is footage that still works, but it is a second attack squeezed into the thread, so it goes to the "Also inside" row. Putting it back (v8 over the phone, about 4.5 s) takes the cut over 75 s unless the payoff is shortened (question 2).
2. **Payoff length.** Heard to "forty-one," (8.10 s of the 10.27 s clip), the longest shot in the cut. Fallback: cut after "harbour," (clip 4.75), which saves 3.35 s but loses the password being read out.
3. **End line.** Anjali's E1 (valid take, office life, off the topic) as written. Alternative: Anjali's ambient "We've had a few callers pushing for password resets this week." (`3c70d445`, speech 0.29–3.46, shot about 3.8 s; on the topic, but a new person-chat take with defend flags and `kit_ep` ca03).
4. **Darren's welcome as a format line** ("ring the service desk as Gordon, look things up while Leila holds, and try for a reset you've no right to.", `c1b4a943` from clip 3.55 to the end, about 7.9 s with a bar mask): the best spoken description of the open-book call, but it does not fit inside 75 s. Kept as a reserve; it could replace v5 and v15 if the owner prefers the cast voice (a new take, and the cut grows about 2 s after the re-time).
5. **t04 re-take** (silent, scripted, cheap) so the lesson has a 7 s card hold, against living with the 5.2 s window and the v16r reserve.
6. **Music.** Gently Decaying is also ca17's track. Keep for ca03, or pick another PeaceFolk track at the edit.
