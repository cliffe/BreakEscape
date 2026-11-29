# ca18 trailer script, round 2 (Password guessing at scale): one password, every account

Status: script r2 draft, 29 Nov 2026. **No review round run yet** (see `tmp/handover/ca0/script_ca18_HANDOVER.md`). Not voiced (v12, v15, v16, v17 are new), not rendered. Length **72.61 s** at the M3 gates. Every take exists; no new take is required.

Sources: `scenarios/ca18_credential_attacks_at_scale/scenario.json.erb` ("scn"), `scenarios/ca18_credential_attacks_at_scale/ink/ama_owusu.ink` ("ama"), take marks in `~/video-takes-local/ca18/takes/*.trimmed.markers.json`, speech points from `tmp/handover/ca0/HANDOVER_edit_ca18.md`, frames pulled 29 Nov from t01, t02, t02b, t03, t04, t04b, t05. Narrator clips `~/video-takes-local/ca18/vo/Sulafat_v2/trim/`; batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`. Rules: `docs/video/recipes/ca-trailer-rules.md`. Layout model: `ca03_trailer_script_r2.md`.

## Owner rulings in force (29 Nov)

- The 8.16 s spray shot stays; if a timing round finds it drags, cut inside it, no re-take.
- The panel-colour patch over the alert verdict buttons stays.
- 9:16 on t04b uses 0.5625 with bars.
- t06_delphine_sofa is not used.
- ca18's attacker seat is real (public research, the guess list, one password on every account): S3 is met, the ATTACKER tab is used.

## The thread, in one sentence

Attackers read a firm's public pages, build a guess list and try one password on every account so none locks; the predictable and reused ones open, the alerts that follow include fakes, and a different password for every account, none taken from the website, is what holds.

## Shape

Ama's hook (attackers go after everyone at once). Title. Topic over the guess list's own "One password, every account" section. Red card. The attack in three steps: the public pages, the guess list filling, the spray to "3 of 5 accounts opened" (T9: the guess list sprayed across every account is this episode's image). Ama's flip line. Blue card. The two lockout alerts from the same morning, the genuine one opened, "Is this one real?" with no answer (T4, no defence answer given). Lorna has had to reset her password. The lesson over the guess list's last rows, where the one account with a password used nowhere else "did not work" (T2, T7). Close, layout C.

Seats: `full` for hook, open, topic; `attack` (tab ATTACKER) from red_card to spray; ama_flip `full`; `defend` (tab DEFENDER) from blue_card to alerts; `full` for lorna, lesson and close. Chips (edit labels, not game text): THE PUBLIC WEBSITE (research), THE GUESS LIST (topic, build, spray, lesson), YOUR INBOX (alerts), THE OFFICE (lorna).

## Shot table

All guess-list and research shots use **t02b_attack_run_narrow** in every aspect (one set of in and out points; panel about 600 px, browser 550 px). Times are trimmed-take seconds.

| Time (s) | Shot | On screen (take, in to out) | How it serves the thread | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–3.60 | hook | **t01_ama_hook** 9.995–13.595 · Ama's person-chat portrait; the game bar shows the whole line (frame 12.0 checked) | T6: the topic from the episode's own host | — | Ama: "Attackers rarely pick one person and crack them." (ama `:61`; speech 0.15–2.92) |
| 3.60–9.30 | open | Title card: "Password guessing at scale" / "Merrin & Sallow Architects" (5.70 s) | — | **v1** | — |
| 9.30–15.00 | topic | **t02b** 33.0–38.7 · the guess list scrolled to "One password, every account" and "Each candidate is tried once on every account, so no single account is tried often enough to lock."; candidates Calderbank2026, DesignThatLasts1, Verrow!, Autumn2026 waiting (frame 32.9 checked: the list's top note is scrolled away) | T1: who does what, over the thing itself | **v12** NEW "Attackers try one password on every account at once." | — |
| 15.00–18.00 | red_card | Attack card, title only: "You play the attacker" (3.0 s), tab ATTACKER | seat change (S3: real seat) | **v2** "First, you play the attacker." | — |
| 18.00–22.50 | research | **t02b** 14.2–18.7 · THE PUBLIC WEBSITE · the People page line noted (note-team 14.426, shot 0.23), then the Contact page and "Noted: Staff email addresses are built as firstname.lastname@merrinsallow.example." (note-pattern 18.066, shot 3.87; frame 18.6 checked) | the targets come from public pages | **v3** "Their website gives the staff and the address pattern." | — |
| 22.50–26.20 | build | **t02b** 38.9–42.6 · THE GUESS LIST · the website words turn "collected" (words-built 42.476, shot 3.58) | the guess list is made from the firm's own words | **v4** "Turn them into a staff list and a word list." | — |
| 26.20–34.36 | spray | **t02b** 44.12–52.28 · THE GUESS LIST · the four passes step to "tried once on every account" (pass-1 44.419), then "3 of 5 accounts opened" (result 50.627, shot 6.507) | the attack lands, nothing locks | **v5** "Try one password on every account, so nothing locks." (shot 0.2)<br>**v6** "Some of them open." (shot 6.557) | — |
| 34.36–40.56 | ama_flip | **t03_ama_flip** 24.76–30.96 · Ama's portrait, the whole line in the bar (frame 27.0 checked: two lines); chat closes 31.29 | the turn: the same attack now sends alerts, some fake (T4 bridge) | — | Ama: "Now it's your seat, and the alerts are arriving, some real, some fakes meant to finish the job." (ama `:58`; speech 0.15–5.57) |
| 40.56–43.36 | blue_card | Flip join into the defend card, title only: "You defend the firm" (2.80 s), tab DEFENDER | seat change | **v15** NEW "Now defend the firm." | — |
| 43.36–51.36 | alerts | **t04_defend_list** 6.0–14.0 (9:16 and 1:1 from **t04b** 6.1–14.1) · YOUR INBOX · the six-row list with both lockout rows: Fenlow Managed IT 08:54 "Some accounts were briefly lo…" and Merrin & Sallow Security 09:06 "Your account is locked - act n…"; at shot 4.90 (card-open 10.902) the genuine 08:54 card opens: subject, From, To, Time, "Hello,". Panel-colour patch over the verdict buttons from shot 4.90 (owner ruling) | T4: the defend item is the lockout that the spray causes; the fake is its follow-up (scn `:610`) | **v16** NEW "Two lockout alerts arrive the same morning." (shot 0.2)<br>**v8b** "Is this one real?" (shot 5.40) | — |
| 51.36–55.36 | lorna | **t05_lorna_reset** 5.85–9.85 (9:16 from **t05b** 5.63–9.63) · THE OFFICE · the room after the kiosk panel closed; Lorna seated at her desk; her bubble is hidden in the take | the cost reaches a colleague | — | Lorna L1: "Fenlow have made me reset my password after this morning." (speech 0.67–3.66; burned caption, M12 minor) |
| 55.36–62.16 | lesson | **t02b** 52.6–59.4 · THE GUESS LIST · "3 of 5 accounts opened" at the top; the reused passwords open a work email account and a supplier portal; "A staff wiki login, used nowhere else" is struck through, "did not work" (seen at 57.2, shot about 4.4); inset of that row at 3x from its appearance, label USED NOWHERE ELSE | **the lesson** (T2), and the answer to Lorna's reset (T7) | **v17** NEW "A different password for every account. No words off the website." | — |
| 62.16–68.56 | also | `ca-close` stage 1, layout C: wordmark, `only` lines, "Password guessing at scale", "Also inside:" and three chips (6.40 s) | the course claim, and breadth | **only** (batch), cue +1.0, `onCard: "hide"` | — |
| 68.56–72.61 | close | `ca-close` stage 2: plate "Learn on Hacktivity.co.uk" (4.05 s) | call to action | **cta** (batch), cue +0.2, `onCard: "hide"` | — |

Total **72.61 s**: 3.60 + 5.70 + 5.70 + 3.00 + 4.50 + 3.70 + 8.16 + 6.20 + 2.80 + 8.00 + 4.00 + 6.80 + 6.40 + 4.05. Inside 70 to 75 with 2.39 s in hand. Hook 3.60 s. Research plus builder footage: 8.2 s; over T9's 6 s guide because the guess list is this episode's image (build is the list filling). Guess-list footage in all: 28.36 s (topic, build, spray, lesson): R2 to judge whether it reads as one long white panel.

## Narrator fit

Cue start = shot start + 0.2 unless stated. New lines gated on the longer M3 read.

| Line | Text | Words / stops | Rate read | Stops read | Audible s | Cue start | Cue end | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 3.80 | 8.91 | 9.30 | 0.39 |
| **v12** NEW | Attackers try one password on every account at once. | 9 / 0 | **5.13** | 4.46 | est. 3.5 | 9.50 | 14.63 (gate) | 15.00 | 0.37 (gate) |
| v2 | First, you play the attacker. | 5 / 1 | 2.85 | 2.78 | 2.400 | 15.20 | 17.60 | 18.00 | 0.40 |
| v3 | Their website gives the staff and the address pattern. | 9 / 0 | 5.13 | 4.46 | 3.792 | 18.20 | 21.99 | 22.50 | 0.51 |
| v4 | Turn them into a staff list and a word list. | 10 / 0 | 5.70 | 4.95 | 3.144 | 22.70 | 25.84 | 26.20 | 0.36 |
| v5 | Try one password on every account, so nothing locks. | 9 / 1 | 5.13 | 4.76 | 4.272 | 26.40 | 30.67 | (v6) | 2.09 gap |
| v6 | Some of them open. | 4 / 0 | 2.28 | 1.98 | 1.152 | 32.76 | 33.91 | 34.36 (Ama 34.51) | 0.45 |
| **v15** NEW | Now defend the firm. | 4 / 0 | **2.28** | 1.98 | est. 1.5 | 40.76 | 43.04 (gate) | 43.36 | 0.32 (gate) |
| **v16** NEW | Two lockout alerts arrive the same morning. | 7 / 0 | **3.99** | 3.47 | est. 2.8 | 43.56 | 47.55 (gate) | 48.76 (v8b) | 1.21 |
| v8b | Is this one real? | 4 / 0 | 2.28 | 1.98 | 1.248 | 48.76 | 50.01 | 51.36 | 1.35 |
| **v17** NEW | A different password for every account. No words off the website. | 11 / 1 | **6.27** | 5.75 | est. 4.4 | 55.56 | 61.83 (gate) | 62.16 | 0.33 (gate) |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 63.16 | 67.91 | 68.56 | 0.65 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 68.76 | 71.81 | 72.61 | 0.80 |

Note on v1 rate read: M3's rate read is 5.13 against a 5.112 clip, fine. v2 and v4 are measured clips; their rate reads are over the windows' estimates but the clips fit.

Batch ceilings (M16): `only.mp3` 5.10 s (6.40 − 1.0 − 0.3), `cta.mp3` 3.55 s (4.05 − 0.2 − 0.3). Both measured clips fit. Fallback: move 0.3 s between `also` and `close`; `also` keeps at least 5.0 s.

**Reserve lines (M4).**
- v12r "One password, tried on every account." 6 words, 1 stop: rate 3.42, stops 3.27.
- v16r "Two lockout alerts arrive." 4 words: rate 2.28.
- v17r "A different password for every account." 6 words: rate 3.42 (loses the website half; the struck-through row still carries reuse).
- v15 needs no reserve at 4 words.

**Clearances.** Ama A2 ends 2.92, v1 at 3.80. v6 ends 33.91, A6 starts 34.51 (0.60). A6 ends 39.93, v15 at 40.76 (0.83). v8b ends 50.01, Lorna starts 52.03 (2.02). Lorna ends 55.02, v17 at 55.56 (0.54). No narrator over a cast line; no verdict button visible under v8b (patched from 48.26).

**Gaps with no voice.** spray 30.67–32.76 (2.09 s, the passes ticking), lorna 51.36–52.03. None over 4 s.

**M17 after voicing.** On the estimates the four new lines free about 4 s; give 0.4 s first to `only`'s tail, then shorten the cut, keeping it at 70 s or more.

## Captions (each line at most 28 characters)

| Cue | Caption |
|---|---|
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v12 | "Attackers try one password" [26] / "on every account at once." [25] |
| v2 | "First, you play" [15] / "the attacker." [13] |
| v3 | "Their website gives the" [23] / "staff and the address" [21] / "pattern." [8] |
| v4 | "Turn them into a staff list" [27] / "and a word list." [16] |
| v5 | "Try one password on every" [25] / "account, so nothing locks." [26] |
| v6 | "Some of them open." [18] |
| v15 | "Now defend the firm." [20] |
| v16 | "Two lockout alerts arrive" [25] / "the same morning." [17] |
| v8b | "Is this one real?" [17] |
| v17 | cue 1 "A different password" [20] / "for every account." [18]; cue 2 "No words off the website." [25] |
| Lorna L1 (burned) | "Fenlow have made me reset" [25] / "my password after" [17] / "this morning." [13] |
| Ama A2, A6 | the game bar (M11), no burned caption in 16:9 and 1:1; 9:16 see scale table |
| only, cta | `onCard: "hide"`; card "The only security awareness" [27] / "training where you play" [23] / "the attacker first."[19]; plate "Learn on Hacktivity.co.uk" [25] |
| Cards | open "Password guessing at scale" [26] / "Merrin & Sallow Architects" [26]; red "You play the attacker" [21]; blue "You defend the firm" [19] |
| Inset label | "USED NOWHERE ELSE" [17] |

## Also inside (S5)

Text row on `also`, layout C, no VO refers to it, one chip to a line in 9:16 and 1:1.
- "Free breach checkers" [20]: scn `:350` (the 09:33 page that asks for your password).
- "'New sign-in' alerts" [20]: scn `:288` (09:14) and `:314` (09:21).
- "A new password, not a tweak" [27]: scn `:624` (Lorna's reset and the season moved on).
Not used: "Credential stuffing" (the lesson shot shows reuse unnamed; a chip would point at the same rows), "Fake lockout alerts" (in the cut).

## Close card (layout C, as `tools/video/edits/ca17_trailer_r3.json`)

`ca.name` "Password guessing at scale"; `only_pos: "top"`; wordmark `["HACKTIVITY","CYBER AWARE"]`; `ca.only` three lines as above; `alsoInside` the three chips; `cta` "Learn on Hacktivity.co.uk"; no tagline; `stages.split` 6.40; `timing {slide_end 0.4, shrink_end 0.8, text 0.8, url 0.9, tag 1.0}`; layout `{"1:1": {"mark_y": 0.05}, "16:9": {"mark_y": 0.12}}` as ca17 r3 (check the 27-character chip at 1:1). Duration 10.45. Lint, then one still per aspect at each stage.

## Scale table (whole numbers only)

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, ama_flip | 1, full frame with the bar | 1.125, window x 1000–1540, y 0–960 on Ama; the bar cannot fit 540 px, so this aspect carries a burned caption (M11 exception) and a 20 px strip of bar background shows at the foot | 1, window x 300–1380 (bar text and Ama inside, "Skip" button cut) |
| topic, build, spray, lesson (t02b) | 3, 640 x 360 window on the rows (panel about 600 px fits; text about 33 px) | 1.125 (540 x 960): panel 600 px loses about 30 px a side: check the right-hand labels on a still; fallback 0.5625 with bars. Insets at 3x for "3 of 5 accounts opened" (spray, from 6.5) and the wiki row (lesson) | 1 (whole panel) with the same two insets |
| research (t02b) | 3, 640 x 360 on the noted lines | 1.125 (browser 550 px: 5 px a side cut) | 1 |
| alerts | 3 (t04), window x 470–1110, y 105–465: list column and card header, patch inside | 0.5625 with bars (t04b, owner ruling), inset at 3x of the two lockout rows (label none; the VO names them) | 1 (t04b), same inset |
| lorna | 2 (t05), window 960 x 540 on Lorna's desk and the kiosk | 1.125 (t05b), x 320–860 | 2 (t05), 540 x 540 on Lorna |
| cards, close | card | card | card |

No push-ins, no animated scale (M1).

## Truth check (T11)

- Hook: ama `:61`. A6: ama `:58`.
- v12: the guess list tries each candidate once on every account (scn `:597` "Password spraying": "One likely password, tried just once against every account, so no single account locks"); the panel heading in frame says the same.
- v2, red card: the attack seat is real: task "Run the campaign against the practice" (scn `:35`).
- v3: People page names the staff, Contact page gives the address pattern (t02b note-team and note-pattern lines).
- v4: guess list built from names and website words (scn brief `:5`; t02b roster-built, words-built).
- v5, v6: scn `:597`; result row "3 of 5 accounts opened" (t02b result mark).
- v15: defend half "Handle the security alerts" (scn `:61`). "Firm" for "practice" per W5.
- v16: genuine 08:54 (scn `:216`–`:224`) and fake 09:06 (scn `:242`–`:249`); the genuine one says "this morning".
- v8b: asked, not answered. The opened card is the genuine one; neither the trailer nor the VO says which is fake.
- Lorna L1: the t05 take (her bark after the defend half).
- v17 (the lesson): scn flipDefenderLine (`:580`) "A different password for every account, and not a word off the website, is what would have stopped it"; "The one habit" (scn `:601`). The struck-through "used nowhere else … did not work" row is the take's own picture (t02b 57.2).
- S6: the opened card is a genuine lockout notice that sounds like the fake; a viewer primed by Ama's "some fakes" could easily distrust it.
- S7: "3 of 5 accounts opened" is the attack's result, not a learner score; no tally, grade or debrief in frame ("0 of 6 sorted" hidden by CSS in t04).
- S2 search (VO, cards, chips, tabs, captions, insets): no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment. Hazards in frame: the guess list's top note (contains a banned word) is scrolled away before 33.0 and must stay out; Ama's welcome line (also banned word) ends at 9.171, before the hook's in-point.

## Takes

| Take | Status | Entry state | Used for | Hazards |
|---|---|---|---|---|
| t01_ama_hook | valid | fresh game | hook | bar shows line 2 only from 9.995 |
| t02b_attack_run_narrow | valid | fresh game | topic, research, build, spray, lesson (all aspects) | the list's top note out of frame; "did not work" appearance time to pin on frames (between 56.0 and 57.2) |
| t02_attack_run | not used | — | — | wide panel 720 px; text too small at 2 |
| t03_ama_flip | valid | `--set guess_e18_landed=true` | ama_flip | chat closes 31.29, out 30.96 |
| t04_defend_list / t04b | valid | defend seed (`docs/video/takes_ca18.md` line 7) | alerts | patch wide `{x:832,y:268,w:575,h:205,color:[36,44,72]}`, narrow `{x:862,y:300,w:445,h:260,color:[36,44,72]}` from card-open |
| t05_lorna_reset / t05b | valid | step-away seed (takes doc line 8) | lorna | bubble hidden: burned caption (M12 minor) |
| t06_delphine_sofa | not used (owner) | — | — | — |

**Optional new take (not required):** t05r_lorna_bubble, step-away seed as t05, Lorna's bubble left on and the room held 3 s past L1, so the game bubble captions L1 (closes the M12 minor) and the lesson could play over her. Only if a review asks for it.

## New narrator lines to voice (4)

- **v12** "Attackers try one password on every account at once."
- **v15** "Now defend the firm."
- **v16** "Two lockout alerts arrive the same morning."
- **v17** "A different password for every account. No words off the website."

Reserves v12r, v16r, v17r only if needed. Reused as voiced: v1, v2, v3, v4, v5, v6, v8b, batch `only` and `cta`. Retired: v1b, v1c (T1), v3b ("practice"), v7 ("practice"), v8a (T8), v10 (T8), v11 (old close).

## Owner questions

None required. Noted for CA0: the M12 minor on Lorna's burned caption stands unless t05r is taken.
