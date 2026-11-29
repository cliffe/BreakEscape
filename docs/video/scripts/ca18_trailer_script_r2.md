# ca18 trailer script, round 2 (Password guessing at scale): one password, every account

Status: script r2, revised after reviews R1 (sell and truth), R2 (silent viewing and timing) and R3 (delta, B0 / M1 / m4 / n3, all closed), 29 Nov 2026. R3 is in `ca18_trailer_script_r2_review_R3.md`; no B/M remain, so no R4. Not voiced (v12, v15, v16, v17 are new or reworded), not rendered. Length **73.43 s** at the M3 gates. Two new takes: **t02c** (staff roster for the build shot) and **t05r** (Lorna's question, bubble on), both approved by the owner on 29 Nov.

Sources: `scenarios/ca18_credential_attacks_at_scale/scenario.json.erb` ("scn"), `scenarios/ca18_credential_attacks_at_scale/ink/ama_owusu.ink` ("ama"), takes in `~/video-takes-local/ca18/takes/`, frames pulled 29 Nov by full decode (see "Marks and picture" below). Narrator clips `~/video-takes-local/ca18/vo/Sulafat_v2/trim/`; batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/`. Rules: `docs/video/recipes/ca-trailer-rules.md`.

## Changes since R1/R2

| Finding | Change |
|---|---|
| R1 M1 (T1 cost) | v12 is now "Attackers try one password firm-wide. Weak ones open." (R3 m1: was "everywhere") |
| R1 M2 (lockout with no cause) | v16 is now "IT spots it. Then come the lockout alerts." (scn `:224`) |
| R1 M3 (reuse never set up) | Lesson framed on the "Passwords from somewhere else" heading and its intro ("…the ones that open are where someone reused that password at work"); caption moved to the top (voPos top) so the heading, intro and three rows stay clear (M18). Inset labels "REUSED AT WORK" and "USED NOWHERE ELSE" at 1:1 only |
| R1 M4 (T7 question) | New take t05r: Lorna's scn `:1065` question, bubble on, cached audio confirmed. v17 answers it. Chip 3 swapped to "Prompts you didn't start" |
| R1 M5 / R2 M3 (build shows no staff list) | Frames show no clean window in t02b (below). New take t02c holds the list on "Who works here" while the staff addresses and words turn "collected" |
| R2 M1 (alerts title cropped) | Alerts at 16:9 zoom 2, window x 470–1430, y 90–630 (also closes R1 m3) |
| R2 M2 (lesson dead air) | Lesson in 54.00, out 59.40 (5.40 s); "did not work" lands at shot 2.97, inside v17 |
| R1 m1 | Refs corrected: Password spraying `:593`–`:594`; flipDefenderLine `:581` |
| R1 m2 | v17 second sentence "None off the website." |
| R2 m1 | Guess-list footage figure corrected (below) |
| R2 m3 | Insets at 1:1 only (16:9 and 9:16 bases are already at 3x and 2x) |
| R2 m5 | Per-shot windows on the guess list (scale table) |
| R2 n1 (owner ruling) | Spray tidy applied: in 44.27, out 52.05 (7.78 s) |
| Not from a review | All picture times re-measured: the take marks run up to 1.0 s behind the picture (below). Research, alerts and spray re-pinned to the picture |
| Not applied | R2 m2 (topic trim) waits for the measured v12 (M17). R2 m4 (alerts trim) no longer fits: v16 is longer and the card opens 0.73 s earlier than its mark. R1 m4 (counter button at 1:1 and 9:16): kept, see Takes |

## Changes since R3

| Finding | Change |
|---|---|
| R3 M1 (t05r entry state omits the ask cue) | t05r row: the `:1065` mapping also fires the "!" marker and the toast "Lorna Easton is asking you something" (6 s). Both are kept (they say she is asking), recorded as the game draws them, and checked on stills against the bubble, the window and the v17 caption |
| R3 m1 (v12 "everywhere") | v12 is "Attackers try one password firm-wide. Weak ones open." Same 8 words and one stop, so the M3 gate holds; captions 26 / 26 |
| R3 m2 (v17 caption over Lorna) | v17 caption cue 1 appears at 56.98 only if the t05r stills show neither bubble nor toast under the top band; otherwise it enters at 57.13. Audio unchanged |
| R3 m3 (t02c method) | Fallback if the guesser re-scrolls itself: record the steps at 330 ms and pin in and out from stills; the shot may grow to 4.0 s (total 73.73) |
| R3 m4 (lesson window) | 16:9 window y 488–848 (whole result box, rows end at 845, no sliver of "Finish and see the results" after the scroll) |
| R1 m4 | Closed, accepted by the owner: the "(n to go)" button label stays |
| R3 n1–n3 | Truth notes below; no change |

## Owner rulings in force

- The spray shot stays whole; the 0.38 s tidy is the only cut allowed (29 Nov).
- The panel-colour patch over the alert verdict buttons stays.
- 9:16 on t04b uses 0.5625 with bars.
- t06_delphine_sofa is not used.
- ca18's attacker seat is real: S3 is met, the ATTACKER tab is used.
- Re-takes t05r and t02c approved (29 Nov).
- The step counter "(19 to go)" on the button at 9:16 and 1:1 stays: not a score or an answer (29 Nov, R1 m4 closed).

## The thread, in one sentence

Attackers read a firm's public pages, build a guess list and try one password on every account so none locks; the predictable and reused ones open, IT's lockouts bring alerts that include fakes, and a different password for every account, none off the website, is what holds.

## Shape

Ama's hook. Title. Topic over the guess list's "One password, every account" section, with the cost. Red card. The attack in three steps: the public pages, the staff and word lists filling, the spray to "3 of 5 accounts opened". Ama's flip line. Blue card. IT spots it; the two lockout alerts, the genuine one opened, "Is this one real?" with no answer. Lorna asks whether changing the season will do. The lesson answers her over the guess list's reuse rows, where the one account "used nowhere else" did not work. Close, layout C.

Seats: `full` for hook, open, topic; `attack` (tab ATTACKER) from red_card to spray; ama_flip `full`; `defend` (tab DEFENDER) from blue_card to alerts; `full` for lorna, lesson and close. Chips (edit labels): THE PUBLIC WEBSITE (research), THE GUESS LIST (topic, build, spray, lesson), YOUR INBOX (alerts), THE OFFICE (lorna).

## Marks and picture

The trimmed marks in t02b, t04 and t04b lag the picture. Times below come from a full decode (`ffmpeg -i take -vf select=eq(n,N)`); an input seek (`-ss` before `-i`) on these files lands about 1 s late because keyframes are sparse, so never pin a frame that way.

| Event | Mark | Picture |
|---|---|---|
| t02b People "Noted" | 14.426 | 13.867 |
| t02b Contact page | — | 16.167 |
| t02b pattern "Noted" | 18.066 | 17.500 |
| t02b Projects page | — | 19.733 |
| t02b list scrolls to its foot | — | 32.633 |
| t02b Verrow!, Autumn2026 collected | words-built 42.476 | 40.867, 41.700 |
| t02b pass 1 to 4 | 44.419, 46.149, 47.853, 49.590 | 43.400, 45.133, 46.867, 48.600 |
| t02b "3 of 5 accounts opened" | 50.627 | 50.300 |
| t02b list scrolls (reuse rows up) | — | 53.967 |
| t02b work email, supplier portal open | — | 54.333, 55.667 |
| t02b wiki row "did not work" | — | 56.967 |
| t02b list scrolls to "Finish" | — | 58.200 |
| t02b flip | — | 59.967 |
| t04 / t04b card opens | 10.902 / 11.092 | 10.167 / 10.400 |
| t01 chat closes | 13.81 | 13.700 |
| t03 chat closes | 31.292 | 31.167 |

Cast-line audio (t01, t03) was measured by silencedetect in R2 and stands.

**Build shot, frames checked (R1 M5 against R2 M3).** In t02b the staff rows ("Who works here", the two fact rows, five addresses) are in view only from 31.0 to 32.6: all "waiting", with the list's top note (banned word) above them. The list then sits at its foot; the roster turns "collected" out of view. From 32.633 to 43.4 the only change in view is Verrow! and Autumn2026 turning "collected". R1's 40.4–44.1 shows two word rows and pass 1, never a staff list. No clean window exists, so t02c is taken.

## Shot table

Guess-list and research shots use **t02b_attack_run_narrow** (panel content x 692–1228), the build shot **t02c**. Times are trimmed-take seconds, picture-pinned.

| Time (s) | Shot | On screen (take, in to out) | How it serves the thread | Narrator (VO) | Game voice |
|---|---|---|---|---|---|
| 0.00–3.60 | hook | **t01_ama_hook** 9.995–13.595 · Ama's portrait, the whole line in the bar (bar text from 9.733; chat closes 13.700) | T6: the topic from the episode's host | — | Ama: "Attackers rarely pick one person and crack them." (ama `:61`; speech 0.15–2.92) |
| 3.60–9.30 | open | Title card: "Password guessing at scale" / "Merrin & Sallow Architects" (5.70 s) | — | **v1** | — |
| 9.30–15.00 | topic | **t02b** 33.0–38.7 · "One password, every account" and "Each candidate is tried once on every account, so no single account is tried often enough to lock."; Calderbank2026, DesignThatLasts1, Verrow!, Autumn2026 waiting. Static at 16:9 (R2 m2) | T1: who does what, and the cost | **v12** NEW "Attackers try one password firm-wide. Weak ones open." | — |
| 15.00–18.00 | red_card | Attack card, title only: "You play the attacker" (3.0 s), tab ATTACKER | seat change (S3) | **v2** "First, you play the attacker." | — |
| 18.00–22.50 | research | **t02b** 13.70–18.20 · THE PUBLIC WEBSITE · People page, the staff line turns "Noted" (shot 0.17); Contact page (shot 2.47); "Noted: Staff email addresses are built as firstname.lastname@merrinsallow.example." (shot 3.80); out before Projects (19.733) | the targets come from public pages | **v3** "Their website gives the staff and the address pattern." | — |
| 22.50–26.20 | build | **t02c** (new) 3.70 s · THE GUESS LIST · "Who works here" at the panel top, the fact rows and five staff addresses turn "collected", then the four website words. In and out pinned on t02c frames: in = 0.3 s before the first address row turns "collected"; the five addresses must all turn inside the shot | the staff list and word list, built from the firm's own pages | **v4** "Turn them into a staff list and a word list." | — |
| 26.20–33.98 | spray | **t02b** 44.27–52.05 · THE GUESS LIST · Calderbank2026 already "tried once on every account"; passes 2, 3, 4 tick (shot 0.86, 2.60, 4.33); "3 of 5 accounts opened" (shot 6.03) | the attack lands, nothing locks | **v5** "Try one password on every account, so nothing locks." (shot 0.2)<br>**v6** "Some of them open." (shot 6.25) | — |
| 33.98–40.18 | ama_flip | **t03_ama_flip** 24.76–30.96 · Ama, the whole line in the bar (bar changes 24.367; chat closes 31.167) | the turn: alerts are arriving, some fake | — | Ama: "Now it's your seat, and the alerts are arriving, some real, some fakes meant to finish the job." (ama `:58`; speech 0.15–5.58) |
| 40.18–42.98 | blue_card | Flip join into "You defend the firm" (2.80 s), tab DEFENDER | seat change | **v15** NEW "Now defend the firm." | — |
| 42.98–50.98 | alerts | **t04_defend_list** 5.60–13.60 (9:16 and 1:1 **t04b** 5.83–13.83) · YOUR INBOX · six-row list with both lockout rows (Fenlow Managed IT 08:54, Merrin & Sallow Security 09:06); the genuine 08:54 card opens at shot 4.57 (picture). Panel-colour patch over the verdict buttons from shot 4.57 | T4: IT's precautionary lockout and its fake follow-up (scn `:224`, `:610`) | **v16** NEW "IT spots it. Then come the lockout alerts." (shot 0.2)<br>**v8b** "Is this one real?" (shot 5.07) | — |
| 50.98–57.58 | lorna | **t05r_lorna_question** (new) 6.60 s · THE OFFICE · Lorna seated at her desk, her bubble on with the line. In = her `:1065` audio start − 0.15; out = audio end + 1.0 | the cost reaches a colleague, and she asks the episode's question (T7) | v17 starts at her audio end + 0.4 (0.6 s before the cut) | Lorna: "Kept my old one, changed the season. One less thing to remember. That'll do, won't it?" (scn `:1065`; cached clip 5.448 s) |
| 57.58–62.98 | lesson | **t02b** 54.00–59.40 · THE GUESS LIST · window (y 488–848 at 16:9) holds the result box, "Passwords from somewhere else", its intro "A password leaked from another site was tried across many services; the ones that open are where someone reused that password at work.", and the three rows: work email opens (shot 0.33), supplier portal opens (1.67), "A staff wiki login, used nowhere else" struck through, "did not work" (2.97). At 4.20 the list scrolls up 92 px (game motion; rows stay in the window). Caption at the top (voPos top) | **the lesson** (T2), and the answer to Lorna (T7) | **v17** NEW "A different password for every account. None off the website." (cue from 56.98, across the cut) | — |
| 62.98–69.38 | also | `ca-close` stage 1, layout C (6.40 s) | the course claim, and breadth | **only** (batch), cue +1.0, `onCard: "hide"` | — |
| 69.38–73.43 | close | `ca-close` stage 2: "Learn on Hacktivity.co.uk" (4.05 s) | call to action | **cta** (batch), cue +0.2, `onCard: "hide"` | — |

Total **73.43 s**: 3.60 + 5.70 + 5.70 + 3.00 + 4.50 + 3.70 + 7.78 + 6.20 + 2.80 + 8.00 + 6.60 + 5.40 + 6.40 + 4.05. Inside 70 to 75 with 1.57 s in hand. Trims stacked and checked: spray tidy −0.38, lesson −1.40, lorna +2.60 against r2's 72.61. R2 m4's alerts trim is not taken (Changes table). Guess-list footage (topic, build, spray, lesson): 22.58 s; with research 27.08 s. The longest single stretch of list panel is build plus spray, 22.50–33.98 (11.48 s), across a take change (t02c to t02b) at 26.20. Research plus builder footage 8.2 s against T9's 6 s guide: over, because the lists are this episode's image (R2: the floor is the clip lengths).

## Narrator fit

Cue start = shot start + 0.2 unless stated. New lines gated on the longer M3 read.

| Line | Text | Words / stops | Rate read | Stops read | Audible s | Cue start | Cue end | Next cut or voice | Tail s |
|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 3.80 | 8.91 | 9.30 | 0.39 |
| **v12** NEW | Attackers try one password firm-wide. Weak ones open. | 8 / 1 | **4.56** | 4.26 | est. 3.4 | 9.50 | 14.06 (gate) | 15.00 | 0.94 (gate) |
| v2 | First, you play the attacker. | 5 / 1 | 2.85 | 2.78 | 2.400 | 15.20 | 17.60 | 18.00 | 0.40 |
| v3 | Their website gives the staff and the address pattern. | 9 / 0 | 5.13 | 4.46 | 3.792 | 18.20 | 21.99 | 22.50 | 0.51 |
| v4 | Turn them into a staff list and a word list. | 10 / 0 | 5.70 | 4.95 | 3.144 | 22.70 | 25.84 | 26.20 | 0.36 |
| v5 | Try one password on every account, so nothing locks. | 9 / 1 | 5.13 | 4.76 | 4.272 | 26.40 | 30.67 | (v6) | 1.78 gap |
| v6 | Some of them open. | 4 / 0 | 2.28 | 1.98 | 1.152 | 32.45 | 33.60 | 33.98 (Ama 34.13) | 0.38 |
| **v15** NEW | Now defend the firm. | 4 / 0 | **2.28** | 1.98 | est. 1.5 | 40.38 | 42.66 (gate) | 42.98 | 0.32 (gate) |
| **v16** NEW | IT spots it. Then come the lockout alerts. | 8 / 1 | **4.56** | 4.26 | est. 3.0 | 43.18 | 47.74 (gate) | 48.05 (v8b) | 0.31 (gate) |
| v8b | Is this one real? | 4 / 0 | 2.28 | 1.98 | 1.248 | 48.05 | 49.30 | 50.98 (Lorna 51.13) | 1.68 |
| **v17** NEW | A different password for every account. None off the website. | 10 / 1 | **5.70** | 5.25 | est. 4.3 | 56.98 | 62.68 (gate) | 62.98 | 0.30 (gate) |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 63.98 | 68.73 | 69.38 | 0.65 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 69.58 | 72.63 | 73.43 | 0.80 |

v17's cue is pinned to Lorna's measured audio end in t05r (+0.4), which sits 0.6 s before the lorna/lesson cut; its gate runs to the lesson's out-point less 0.3. If t05r's line runs longer or shorter than the cached 5.448 s, the lorna shot moves with it and the lesson keeps its 5.40 s.

Batch ceilings (M16): `only.mp3` 5.10 s (6.40 − 1.0 − 0.3), `cta.mp3` 3.55 s (4.05 − 0.2 − 0.3). Both fit.

**Reserve lines (M4).**
- v12r "Attackers try one password firm-wide." 5 words: rate 2.85 (loses the cost; v6 then carries it alone).
- v16r "IT spots it. Lockout alerts follow." 6 words, 1 stop: rate 3.42, stops 3.27.
- v17r "A different password for every account." 6 words: rate 3.42 (the struck "used nowhere else" row still carries reuse; the website half is lost).
- v15 needs none.

**Clearances (M9).** Ama ends 2.92, v1 at 3.80. v6 ends 33.60, Ama starts 34.13 (0.53). Ama ends 39.56, v15 at 40.38 (0.82). v8b ends 49.30, Lorna starts 51.13 (1.83). Lorna ends 56.58, v17 at 56.98 (0.40). No narrator over a cast line; verdict buttons patched from 47.55 (card open), before v8b.

**Gaps with no voice.** spray 30.67–32.45 (1.78 s, passes 3 and 4 tick), alerts tail 49.30–51.13 (1.83 s, the opened card). None over 4 s.

**M17 after voicing.** On the estimates the four new lines free about 3.5 s. Give 0.4 s to `only`'s tail first, then trim topic (R2 m2: measured v12 + 0.2 + 0.8) and the lesson's tail; if the lesson's out comes to 58.15 or earlier, the 58.20 scroll leaves the shot. Keep the cut at 70 s or more.

## Captions (each line at most 28 characters)

| Cue | Caption |
|---|---|
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v12 | "Attackers try one password" [26] / "firm-wide. Weak ones open." [26] |
| v2 | "First, you play" [15] / "the attacker." [13] |
| v3 | "Their website gives the" [23] / "staff and the address" [21] / "pattern." [8] |
| v4 | "Turn them into a staff list" [27] / "and a word list." [16] |
| v5 | "Try one password on every" [25] / "account, so nothing locks." [26] |
| v6 | "Some of them open." [18] |
| v15 | "Now defend the firm." [20] |
| v16 | "IT spots it. Then come" [22] / "the lockout alerts." [19] |
| v8b | "Is this one real?" [17] |
| v17 (voPos top, both cues) | cue 1 "A different password" [20] / "for every account." [18]; cue 2 "None off the website." [21] |
| Lorna `:1065` | her bubble (M11) where it shows the whole line, stays up while she speaks and its text is about 32 output px or more; any aspect that fails keeps a burned caption: cue 1 "Kept my old one," [16] / "changed the season." [19]; cue 2 "One less thing to remember." [27] / "That'll do, won't it?" [21] |
| Ama A2, A6 | the game bar (M11) in 16:9 and 1:1; 9:16 see scale table |
| only, cta | `onCard: "hide"`; card "The only security awareness" [27] / "training where you play" [23] / "the attacker first." [19]; plate "Learn on Hacktivity.co.uk" [25] |
| Cards | open "Password guessing at scale" [26] / "Merrin & Sallow Architects" [26]; red "You play the attacker" [21]; blue "You defend the firm" [19] |
| Inset labels (1:1 only) | "REUSED AT WORK" [14]; "USED NOWHERE ELSE" [17] |

## Also inside (S5)

Text row on `also`, layout C, no VO refers to it, one chip to a line in 9:16 and 1:1.
- "Free breach checkers" [20]: scn `:350`.
- "'New sign-in' alerts" [20]: scn `:288` (09:14) and `:314` (09:21).
- "Prompts you didn't start" [24]: scn `:995` (Lorna is told to turn down sign-in prompts she didn't start) and `:1296`.
Not used: "A new password, not a tweak" (Lorna's question and v17 now carry it), "Credential stuffing" (the lesson shows it), "Fake lockout alerts" (in the cut).

## Close card (layout C, as `tools/video/edits/ca17_trailer_r3.json`)

`ca.name` "Password guessing at scale"; `only_pos: "top"`; wordmark `["HACKTIVITY","CYBER AWARE"]`; `ca.only` three lines as above; `alsoInside` the three chips; `cta` "Learn on Hacktivity.co.uk"; no tagline; `stages.split` 6.40; `timing {slide_end 0.4, shrink_end 0.8, text 0.8, url 0.9, tag 1.0}`; layout `{"1:1": {"mark_y": 0.14}, "16:9": {"mark_y": 0.12}}` (M13: three stacked chips need 0.14 at 1:1). Duration 10.45. Lint, then one still per aspect at each stage.

## Scale table (whole numbers only)

Guess-list windows are fixed for each shot (no pan within a shot). 16:9 windows at 3x are 640 x 360 on x 640–1280.

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, ama_flip | 1, full frame with the bar | 1.125, window x 1000–1540, y 0–960 on Ama; burned caption (bar too wide, M11 exception) | 1, window x 300–1380 |
| topic (t02b) | 3, y 186–546 (word rows, heading, the four candidates; stops above the empty result row at 548) | 1.125, x 690–1230 (whole panel, R2 n2) | 1, whole panel |
| research (t02b) | 3, 640 x 360 on the noted lines | 1.125 (browser 560 px, 5 px of frame lost a side) | 1 |
| build (t02c) | 3, window set on t02c stills: the five address rows turning "collected" sit above the 2-line caption (output y 885 and above); the word rows may fall below | 1.125, whole panel | 1, whole panel |
| spray (t02b) | 3, y 360–720 (passes, then the result row at 548–640) | 1.125, whole panel | 1, whole panel; inset at 2x of the result row (x 692–1228, y 497–587) from shot 6.03, no label |
| alerts | 2 (t04), x 470–1430, y 90–630: list, full title, From/To/Time, "Hello,", patch area (R2 M1) | 0.5625 with bars (t04b), inset at 3x of the two lockout rows (label none) | 1 (t04b), same inset |
| lorna (t05r) | 2, 960 x 540 on Lorna's desk with her bubble inside (set on t05r stills) | 1.125 (t05rb), 540 x 960 on Lorna and her bubble | 2, 540 x 540 on Lorna and her bubble |
| lesson (t02b) | 3, y 488–848: the "3 of 5 accounts opened" box (496–584) whole, heading (614), intro (640–705), the three rows (716–845); button row (875) out. After the 4.20 scroll (a 2–3 frame jump, game motion): box and heading above the window, heading at 522, rows 624–752, the greyed "Try the next guess" and "Run them all" with no counter at 800–830; "Finish and see the results" (top 848) stays out | 1.125, whole panel | 1, whole panel; inset at 2x of the three rows (y 716–845) from shot 0.33, label "REUSED AT WORK" to shot 2.97, then "USED NOWHERE ELSE" |
| cards, close | card | card | card |

Caption position: bottom on every shot except lesson (voPos top in all aspects). v17 cue 1 starts at 56.98, over Lorna's last 0.6 s: it shows then only if the t05r stills at 56.98–57.58 have no bubble, toast or "!" marker in the top band; if any does, the caption enters at 57.13 (toast gone, 6 s after its fire) or at the cut 57.58, whichever the stills allow. Audio is unchanged. No push-ins, no animated scale (M1).

## Truth check (T11)

- Hook: ama `:61`. A6: ama `:58`.
- v12: "firm-wide" because the spray is aimed at the one practice's accounts, as the heading "One password, every account" says; scn `:593`–`:594` "Password spraying": "One likely password, tried just once against every account… The accounts that open are the predictable ones." "Weak ones open" = the predictable ones open.
- v2, red card: scn `:35` "Run the campaign against the practice".
- v3: People page names the staff, Contact page gives the address pattern (t02b picture 13.867, 17.500).
- v4: staff list and word list built from the website (scn brief `:5`; t02c roster and word rows).
- v5, v6: scn `:593`–`:594`; result row "3 of 5 accounts opened" (t02b picture 50.300).
- v15: scn `:61` "Handle the security alerts". "Firm" for "practice" (W5).
- R3 n1: v5 "so nothing locks" is the spray's own design (no account is tried often enough); v16 "IT spots it" is Fenlow's precautionary lock after "a run of unusual sign-in attempts" (scn `:224`), so both hold and v16 supplies the reason.
- R3 n2: over "None off the website" (about 60.1–61.3) the picture shows the struck "used nowhere else" row (60.55). It supports the first sentence more than the second; the website half is carried by the topic and build shots. Left.
- R3 n3: on t02c the staff rows turn over shot 0.3–1.9 and the words over 1.9–3.1, which matches v4 ("staff list" 0.2–1.8, "word list" 2.0–3.1).
- v16: scn `:224`, the genuine 08:54 notice: "After a run of unusual sign-in attempts across the practice this morning, some staff accounts were briefly locked as a precaution." "IT" is Fenlow Managed IT, the sender. The fake 09:06 (scn `:242`–`:249`) is the attacker's follow-up (scn `:610`). Nothing contradicts v5: the spray locks nothing; IT locks accounts as a precaution.
- v8b: asked, not answered. The opened card is the genuine one.
- Lorna: scn `:1065`, fired after L1 by `kit_ca18_there` (scn `:1060`–`:1067`); "changed the season" ties to the "Autumn2026" candidate on screen (scn `:594` "a season and a year").
- v17: scn `:581` flipDefenderLine "A different password for every account, and not a word off the website, is what would have stopped it"; scn `:601` "The one habit". The lesson's rows are the stuffing section (scn `:597`–`:598`: "Where someone reused that password at work, the attacker is straight in"); the struck "used nowhere else … did not work" row is the take's own picture (56.967).
- S6: the opened card is genuine and sounds like the fake.
- S7: "3 of 5 accounts opened" is the attack's result, not a learner score; "0 of 6 sorted" hidden by CSS in t04.
- S2 search (VO, cards, chips, tabs, captions, insets, and now the toast text): no word from the S2 banned list in `docs/video/recipes/ca-trailer-rules.md`. In-frame hazards: the guess list's top note (banned word) is out of every t02b window used and must be out of t02c's panel view; Ama's welcome line ends 9.171, before the hook's in-point.

## Takes

| Take | Status | Entry state | Used for | Hazards |
|---|---|---|---|---|
| t01_ama_hook | valid | fresh game | hook | bar shows line 2 from 9.733 |
| t02b_attack_run_narrow | valid | fresh game | topic, research, spray, lesson | top note out of frame from 32.633; counter button "(n to go)" visible at 9:16 and 1:1 on topic, spray (to 50.300) and lesson (to 58.200): kept, accepted by the owner (R1 m4 closed 29 Nov); lesson frames at 54.00, 54.67, 55.67, 57.00, 58.67 and 60.00 (flip) re-checked in R3: three rows waiting, then opened, opened, "did not work", scroll at 58.20, flip heading from 59.97 |
| **t02c_roster_narrow** | NEW, approved | fresh game, `BE_SPRITE=female_office_worker_v2`, narrow 560 px as t02b; same steps as t02b to "Open the guesser" | build | Press the guesser's Step from `page.evaluate` (`button.click()`, no focus) and pin `.epr-gs-root` scrollTop so "Who works here" sits at the panel's top edge with the top note scrolled out of view, from guesser-open until the last word row is "collected"; assert at every step that the note is above the visible region. Step interval about 280 ms for the 11 build steps (2 fact rows, 5 addresses, 4 words) so all turn inside about 3.1 s. GUESSER_HIDE_CSS as t02b (result row text, passphrase panel, live log). Stop after the words; no passes needed. Same five pins as t02b before the guesser (the four words come from the project, strapline and street notes; fewer pins gives fewer words). If the guesser re-scrolls itself on each step (a scroll listener holding scrollTop every frame is not enough), accept its own motion: record at 330 ms a step, pin in and out from stills (the shot may grow to 4.0 s, total 73.73) and keep the note out of every frame. Mark each row's change from the picture (marks lag) |
| t02_attack_run | not used | — | — | wide panel |
| t03_ama_flip | valid | `--set guess_e18_landed=true` | ama_flip | chat closes 31.167, out 30.96 |
| t04_defend_list / t04b | valid | defend seed (`docs/video/takes_ca18.md` line 7) | alerts | patch wide `{x:832,y:268,w:575,h:205,color:[36,44,72]}`, narrow `{x:862,y:300,w:445,h:260,color:[36,44,72]}` from the picture's card-open (10.167 / 10.400), not the mark |
| t05_lorna_reset / t05b | fallback only | step-away seed (takes doc line 8) | lorna, only if t05r fails | bubble hidden; L1 statement (R1 M4 unmet) |
| **t05r_lorna_question** (+ **t05rb** narrow 560 px) | NEW, approved | step-away seed as t05, `BE_SPRITE=female_office_worker_v2`; `kit_ca18_reset_choice` empty and `kit_ca18_done` unset (scn `:1062` condition) | lorna | As t05 (open the kiosk, hold 0.8 s, press Look up), but **bubbles on** (no HIDE_BUBBLES) and keep recording through L1 and then the `:1065` bark (`kit_ca18_there` fires it 5.5 s after; `whenPerceivable`, so the player stays at the kiosk in Lorna's room) plus 2.0 s. Do not click the bubble (`targetKnot: ca18_reset`). The same delay (5.5 s after `kit_ca18_there`) also fires the ask cue (scn `:1070`, `askCue`): a pixel-art "!" over Lorna's head and the toast "Lorna Easton is asking you something" for 6 s (`ask-cue.js`). Keep both, do not hide them, and log their start marks. The bark waits for no open minigame and for Lorna to be on camera or in the room, so the kiosk must be closed by Look up and the player stays in her room (as t05). Entry also needs `kit_ca18_asked` unset and `kit_quiet` true. Marks: l2 bubble, l2 audio start and end from the game's audio edge. Check on stills: the "!" marker does not cover the bubble text and the toast sits outside the 2x window (or is part of it on purpose, "asking you something" reads as the question); L1's bubble gone before the in-point; the `:1065` bubble shows the whole line (not paged) and stays up while she speaks; its text size at each aspect's scale (M11, M18) |
| t06_delphine_sofa | not used (owner) | — | — | — |

Lorna's `:1065` line has cached audio: `tts_cache/ca18_credential_attacks_at_scale/aaf6c65389babd101785c5e3ff31574b.mp3` (sidecar text matches; voice Erinome; 5.448 s).

## New narrator lines to voice (4)

- **v12** "Attackers try one password firm-wide. Weak ones open."
- **v15** "Now defend the firm."
- **v16** "IT spots it. Then come the lockout alerts."
- **v17** "A different password for every account. None off the website."

Reserves v12r, v16r, v17r only if needed. Reused as voiced: v1, v2, v3, v4, v5, v6, v8b, batch `only` and `cta`. Retired: v1b, v1c, v3b, v7, v8a, v10, v11.

## Owner questions

None.
