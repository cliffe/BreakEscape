# ca00 trailer script, round 2 (How it works): the course induction

Status: script round 2, REVISED 29 Nov 2026 after R1 and R2 and the owner rulings (R3 delta review next, `ca00_trailer_script_r2_review_R3.md`). Not voiced (v6, n1, n2 new), not rendered. Length **71.06 s** on the music beat grid.

Scenario files read: `scenarios/ca00_first_play/scenario.json.erb` ("scn"), `scenarios/ca00_first_play/ink/anjali_rao.ink` ("anjali"). Takes in `~/video-takes-local/ca00/takes/` (own: t01, t02, t03, t03b, t05_anjali; symlinked from ca12: t04_osint_note, t05_pretext_card, t06r_the_call, t07_flip).

## Owner rules in force

House rules `docs/video/recipes/ca-trailer-rules.md`. Narrator VO throughout (S1). Attacker's side sold first where the course allows (S2): ca00 has no attacker seat (scn `:79-81` `"stages": ["brief"]`, `disableAttacks: true` `:7`), so the attack is shown from a later episode, labelled, straight after the title. Owner ruling (29 Nov, via orchestrator): footage from later episodes is fine in ca00 because it introduces the whole course. No answers spoiled (S7: no score, tally, verdict buttons or debrief). Whole-number scales (M1). Cast lines captioned by the game's own bar (M11); where a hook speaker's bar is hidden or shows more than is heard, mask the bar and burn a caption, as on the ca08 hook (owner ruling). The banned trailer words in `docs/video/recipes/ca-trailer-rules.md` and the owner list are not used anywhere in the script. UK English.

## The thread, in one sentence

Before episode one, the welcome shows how every episode runs (most start with you as the attacker, then you defend), what the course will and will not ask of you, and the one habit it teaches.

## Privacy: what the owner decided (quoted)

r1's v11 ("never anything you type") and v13 ("never blamed") are retired (orchestrator ruling; T11). The privacy line says only what these decisions say and what card 4 shows.

- **D267** (decisions archive `tmp/handover/ac0/decisions_answered_archive_2026-11-22.html`, main tree), question: "Keep the ca00 line "Your choices here are practice and are never used for discipline"? ... It is a policy promise, and no code enforces it". Owner's pick: **(c) "Cut it. Nothing over-promised."**
- **D269**, question: "Widen ca00 card 4 to list everything organisers can see?" Owner's pick: **(a) "Say "your name, email, progress and results", and point to the organisation's privacy notice."**
- Card 4 as shipped and as filmed (scn `:100-101`; frame-checked in t03 at 30.3 s and t03b at 30.3 s): "We record the items, your verdicts, the flags you tick and the times. The record holds no free text. / Your game is linked to your account. Your organiser, the person who runs this course for your team, can see your name, email, progress and results. For how your organisation handles that information, see your organisation's privacy notice."

So **n2** is D269's own words: "Your organiser sees your name, email, progress and results." No discipline promise (D267), no "nothing you type". Card 4 needs no new take (owner ruling; the takes post-date 69d078d21).

## Changes since R1/R2

R1 (B0 M3 m6 n6) and R2 (B2 M8 m9 n6) are in `ca00_trailer_script_r2_review_R1.md` and `_R2.md`. Orchestrator rulings of 29 Nov are folded in. Measurements are in `tmp/handover/ca0/script_ca00_HANDOVER.md` (not redone).

| Item | Finding | What the script now does |
|---|---|---|
| R1 M1, R2 M7 | call and door used the retired `t06` take (stale Delphine line) | both from ca12 `t06r_the_call`; Delphine says "Go on then. Studio's through the side door on your left."; cast-line rows, clearances and truth check use the t06r words and audio |
| R1 M2, R2 B2 | n1 failed its gate | n1 = "The course never asks for your real password." (ruling); 8 words, rate read 4.56 s, tail 1.17 s; the contradictory n1 note is deleted; reserve "Never your real password." |
| R1 M3 | v6 "Make the call." says phone call | v6 = "Make your approach." (ruling); 3 words; re-time after voicing |
| R2 B1 | flip showed the hooded default avatar in its last 0.1 s | flip out 23.66, before the panel closes at 23.70; t07 has no avatar before that (player is behind the panel) |
| R2 M1 | 9:16 and 1:1 framing of the chat shots cut the bar or the portrait | chat shots use window x 360 to 1440 in 9:16 (scale 0.5625, bars) and 1:1 (scale 1); every bar ends by x 1340 |
| R2 M2 | flip: card half the shot, 2x crop hid the tabs | flip in 19.705 / out 23.66, 16:9 scale 2 window x 480-1440, y 200-740 (tabs, both headings, body); card to 21.867, Defend panel after |
| R2 M3 | 32 px text rule failed in 1:1 and 9:16 | 16:9: research scale 2, pretext scale 2, flip scale 2. 9:16 and 1:1: M15 insets at 2x on pretext (cover-story line 2) and flip (body line 1). Research stays an action shot, no inset (owner ruling); no re-take |
| R2 M4 | call sold nothing a muted viewer can read | call window shows menu 2 (1.33 s) then the click and the player's own line in the game bar; row says "the second pick, option 4"; accepted without a 2x menu crop because the pick is spoken by the bar line that follows (R3 to judge) |
| R2 M5, R1 m4 | three or four cards back to back | room moves between record and habit: cards 12.4 s, room 3.96 s, card 5.3 s, then Anjali (R1 m4's order; the 1 s Niamh cutaway is dropped) |
| R2 M6, R1 n6 | `only` over its ceiling; the 0.1 s move broke `cta` | `also` 6.15 (ceiling 4.85, clip 4.752), `close` 3.60, `ca.stages.split` 6.15 (ruling) |
| R2 M8 | no beat table | beat table below, from `tools/video/edits/music/quietly_cinematic_75.json`; `music.start` 25.864 (ruling) |
| R1 m1 | chip "Report, and no blame" re-promises | chip "Report when unsure" (ruling) |
| R1 m2 | v12 caption three lines | two lines, no comma |
| R1 m3 | n2 caption could cover the privacy-notice pointer | still-checked in R3: the pointer sits at 58-65% of frame height in all three aspects, the three-line caption starts at 74%; no `voPos` change |
| R1 m5, R2 m5 notes | hook sells the setting | Darren stays as the hook (ruling) |
| R1 m6 | flip heading "Take the calls" | game note only, below; no fix, no re-take |
| R1 n2, n3 | citation offsets | truth check cites `:93` card 2, `:97` card 3, `:109` card 6, `:113` card 7, Darren's source, the `room_aw_*` rooms |
| R2 m1 | cast-line timings 0.5 s long | Darren 0.44-3.40, Delphine 0.306-3.194 in the new door window, Anjali 0.26-6.27; anjali_end out 10.042, hook out 6.705 |
| R2 m2 | 7 px of card frame clipped in 9:16 / 1:1 | noted as seen; card text is whole |
| R2 m3 | research row wrong | row reads "Friendface profile; the post is pinned and Noted" |
| R2 m4, m5 | Skip, close X, Influence panel in frame | masks, below: Influence panel, Skip, close X, and the "playtest" speaker name |
| R2 m6 | v3 tail 0.40 s | 0.85 s on the new grid |
| R2 m7 | room reads as a training room | accepted; the chip says THE TRAINING ROOM and the in-point 0.90 puts Niamh's rise in the last 0.6 s |
| R2 m9 | "scored" and "debrief" in card text | noted only; no score or debrief page in frame |
| ruling | `also` / `close` lengths, music start | `also` 6.15, `close` 3.60, `music.start` 25.864 |

## Shot table

Chips are edit labels: THE BRIEF (card shots `how`, `real`, `record`, `habit`), FROM A LATER EPISODE (the four ca12 shots, with tab ATTACKER on research to door and DEFENDER on flip), THE TRAINING ROOM (`room`), THE TEAM (`hook`, `anjali_end`).

Film time on the beat grid (beat 0.6592 s; every cut up to `also` is a whole number of beats from film 0). Lengths are whole beats.

| Film (s) | Shot | Source, in to out | Beats | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|---|
| 0.000-3.955 | hook | t02_darren_hello 2.75-6.705 | 6 | Darren's person-chat; the bar shows his whole line | you are joining an office; the welcome | none | Darren: "Welcome aboard. Good to have you on the floor with us." (audio 0.44-3.40 in shot; source `_office_kit/ink/darren_price_ambient.ink:36`) |
| 3.955-9.888 | open | `ca-open`: "How it works" / Quayholt Insurance, stripe #6b4c9a | 9 | title | none | **v1** | none |
| 9.888-15.821 | how | t03 (16:9) / t03b 10.44-16.373 | 9 | card 2 "How it works", the sentence "In most episodes you play the attacker and build the attack from a company's public details" in frame | the format, over the course's own words (T1) | **v2** "Most episodes start with you playing the attacker." | none |
| 15.821-19.776 | research | ca12 t04_osint_note 4.95-8.905 | 6 | Friendface profile; the post is pinned and Noted (Pin turns into the green Noted box at 6.80) | attacker step 1 | **v4** "Research the company and its people." | none |
| 19.776-22.413 | pretext | ca12 t05_pretext_card 5.30-7.937 | 4 | the aim, found detail, three cover-story lines, recipient picked (5.90) | attacker step 2 | **v5** "Write the cover story." | none |
| 22.413-25.050 | call | ca12 t06r_the_call 15.30-17.937 | 4 | menu 2 (five options) until the second pick, option 4 "Any chance you can buzz me through to the studio?", clicked at 16.633; then the player's own line in the game bar (silent) | attacker step 3, the approach | **v6 NEW** "Make your approach." | none (player line silent) |
| 25.050-29.005 | door | ca12 t06r_the_call 17.937-21.892 (menu 3 starts fading in at 21.967: 0.075 s margin, two frames; if the render shows it, take both in-points 0.03 s earlier) | 6 | Delphine's portrait returns at 18.10; the bar shows her whole line on one line; toast "Door unlocked: Studio" (18.25-20.55) | the attack lands: the episode's own image (T9) | none | Delphine: "Go on then. Studio's through the side door on your left." (audio 0.306-3.194 in shot, film 25.356-28.244) |
| 29.005-32.960 | flip | ca12 t07_flip 19.705-23.660 | 6 | the "Now you're the one on the desk" card to 21.867, then the "Take the calls" Defend panel, tabs tick to Defend; out before the panel closes at 23.70 | the seats swap (T4) | **v3** "Then you take the other seat and defend." | none |
| 32.960-38.893 | real | t03 / t03b 19.49-25.423 | 9 | card 3 "Nothing real is asked for" | what the course will not ask (privacy, part 1) | **n1 NEW** "The course never asks for your real password." | none |
| 38.893-45.485 | record | t03 / t03b 26.97-33.562 | 10 | card 4 "What we record, and who sees it" | what it records and who sees it (part 2, D269) | **n2 NEW** "Your organiser sees your name, email, progress and results." | none |
| 45.485-49.440 | room | t01_room_wide 0.90-4.855 | 6 | the Quayholt training room with Anjali, Darren and Niamh; Niamh rises at 4.25 | the setting, and a break in the card run | **v10** "Every episode is set in a working office." | none |
| 49.440-54.714 | habit | t03 / t03b 36.40-41.674 | 8 | card 6 "The habit to keep" | **the lesson** (T2) | **v12** "One habit: check it yourself, by a route you trust." | none |
| 54.714-61.306 | anjali_end | t05_anjali_end 3.45-10.042 | 10 | Anjali's person-chat; the bar shows the whole line | the ending closes the loop | none | Anjali: "That's you set. Start your first episode whenever you're ready, and report anything that doesn't sit right." (audio 0.26-6.27 in shot; `anjali_rao.ink:25`) |
| 61.306-67.456 | also | `ca-close` stage 1, layout C | (6.15 s, ruling) | mark, `only` lines, name, "Also inside:" and two chips | the course claim, and breadth | **only** at +1.0, `onCard: "hide"` | none |
| 67.456-71.056 | close | `ca-close` stage 2 | (3.60 s) | plate "Learn on Hacktivity.co.uk" | the CTA | **cta** at +0.2, `onCard: "hide"` | none |

Total **71.06 s**: 3.955 + 5.933 + 5.933 + 3.955 + 2.637 + 2.637 + 3.955 + 3.955 + 5.933 + 6.592 + 3.955 + 5.274 + 6.592 + 6.150 + 3.600. Inside 70 to 75. Hook 3.955 s (limit 5.0). Cards: `real` + `record` run 12.5 s, then `room`, then `habit` 5.3 s. Research plus pretext footage 6.6 s (T9 guide 6 s; accepted, the steps are the picture of an induction).

`call` and `door` are one continuous stretch of t06r, split only to mark the narrator caption position; there is no visible cut at 25.050.

Dropped from r1: v1b, v7, v8, v9, v11, v13, v14, the welcome card shot, the report card shot, m_sort (S7/M9).

## Beat table (M10)

Track: Quietly Cinematic, `tools/video/edits/music/quietly_cinematic_75.json` (91.02 bpm, beat 0.6592 s, offset 0.155, downbeats at beats 1 mod 4). `music.start` **25.864** (track beat 39), so film 0 is a beat. `length` 71.06, `gain_db` -5, `fade_out` 2.5. Track end 96.92 is before the 101.016 drop.

| Cut at film (s) | Beat from film 0 | Between | Downbeat |
|---|---|---|---|
| 3.955 | 6 | hook / open | yes |
| 9.888 | 15 | open / how | no |
| 15.821 | 24 | how / research | no |
| 19.776 | 30 | research / pretext | yes |
| 22.413 | 34 | pretext / call | yes |
| 25.050 | 38 | call / door (same take, no visible cut) | yes |
| 29.005 | 44 | door / flip | no |
| 32.960 | 50 | flip / real | yes (the track's drop, 58.826, lands here: the privacy cards open quiet) |
| 38.893 | 59 | real / record | no (the lift at 64.100 is film 38.236, 0.66 s earlier) |
| 45.485 | 69 | record / room | no |
| 49.440 | 75 | room / habit | no |
| 54.714 | 83 | habit / anjali_end | no |
| 61.306 | 93 | anjali_end / also | no |
| 67.456 | 102.33 | also / close | off the grid by ruling (6.15 s `also` is set by the batch clip ceiling) |

## VO table (M3 gates)

Cue = shot start + 0.2 (`only` +1.0). Measured clip length for voiced lines; rate read (words x 0.57 s, plus 0.2 s per stop, as the r1 table) for new lines. Tail = next cut or voice minus end.

| Line | Text | Words / stops | Rate read | Audible | Cue | End | Next cut or voice | Tail |
|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 5.112 | 4.155 | 9.267 | 9.888 | 0.62 (M17 exception: the series opening line, fixed clip) |
| v2 | Most episodes start with you playing the attacker. | 8 / 0 | 4.56 | 3.072 | 10.088 | 13.160 | 15.821 | 2.66 |
| v4 | Research the company and its people. | 6 / 0 | 3.42 | 2.544 | 16.021 | 18.565 | 19.776 | 1.21 |
| v5 | Write the cover story. | 4 / 0 | 2.28 | 1.536 | 19.976 | 21.512 | 22.413 | 0.90 |
| **v6** NEW | Make your approach. | 3 / 0 | 1.71 | est. 1.1 | 22.613 | 24.323 (rate read) | 25.050 (Delphine 25.356) | 0.73 on the rate read; about 1.3 on a real clip. Re-time after voicing |
| v3 | Then you take the other seat and defend. | 8 / 0 | 4.56 | 2.904 | 29.205 | 32.109 | 32.960 | 0.85 |
| **n1** NEW | The course never asks for your real password. | 8 / 0 | 4.56 | est. 3.4 | 33.160 | 37.720 (rate read) | 38.893 | 1.17 (gate 0.2 + 4.56 + 0.3 = 5.06 < 5.933) |
| **n2** NEW | Your organiser sees your name, email, progress and results. | 9 / 2 | 5.13 | est. 3.9 | 39.093 | 44.223 (rate read) | 45.485 | 1.26 |
| v10 | Every episode is set in a working office. | 8 / 0 | 4.56 | 2.688 | 45.685 | 48.373 | 49.440 | 1.07 |
| v12 | One habit: check it yourself, by a route you trust. | 10 / 2 | 5.70 | 3.864 | 49.640 | 53.504 | 54.714 | 1.21 |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 4.752 | 62.306 | 67.058 | 67.456 | 0.40 (ceiling 6.15 - 1.0 - 0.3 = 4.85; clip 4.752 passes) |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 3.048 | 67.656 | 70.704 | 71.056 | 0.35 (ceiling 3.60 - 0.2 - 0.3 = 3.10; passes) |

v6 note: the rate read shows the new line at its slowest; the voiced clip will be shorter, so the tail only grows. Voice v6 as a single clip and re-run this row.

Reserves (M4): v6r "Make your move." (3 / 0, same gate); n1r "Never your real password." (4 / 0, rate read 2.28 s, 2.7 s spare); n2r "Your organiser sees your progress and results." (7 / 0, rate read 3.99 s, still D269's words).

Clearances: Darren ends 3.40 in shot (film 3.40), v1 at 4.155. v6 ends 24.32 at the latest, Delphine speaks from 25.356. Delphine ends 28.244, v3 at 29.205 (0.96). v12 ends 53.504, Anjali speaks from 54.974 (1.47). Anjali ends 60.984, `only` at 62.306 (1.32). No VO over a cast line or the player's silent line.

## Captions (each line 28 or fewer)

| Cue | Caption |
|---|---|
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v2 | "Most episodes start with" [24] / "you playing the attacker." [25] |
| v4 | "Research the company" [20] / "and its people." [15] |
| v5 | "Write the cover story." [22] |
| v6 | "Make your approach." [19]; `voPos` top in all aspects (the game bar shows the player's line) |
| v3 | "Then you take the other" [23] / "seat and defend." [16] |
| n1 | "The course never asks for" [25] / "your real password." [19] |
| n2 | "Your organiser sees your" [24] / "name, email, progress" [21] / "and results." [12]; `voPos` stays at the bottom (R3 still: pointer line clear) |
| v10 | "Every episode is set" [20] / "in a working office." [20] |
| v12 | "One habit: check it yourself" [28] / "by a route you trust." [21] |
| only / cta | `onCard: "hide"`; card lines below |
| Chips | THE BRIEF [9]; FROM A LATER EPISODE [20]; THE TRAINING ROOM [17]; THE TEAM [8] |

Game-bar shots (hook, door, anjali_end) take the bar as the caption in every aspect (M11); no narrator caption there.

## Close card (layout C, as ca20 r8)

```json
"ca": {
  "name": "How it works",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.08 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "only_pos": "top",
  "alsoInside": ["Why anyone targets you", "Report when unsure"],
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 6.15 }
}
```

No `ca.tagline`. Layout C pass test as ca20 r8 "Close card" (gaps 24 / 48+ / 32 px at 1080 high; name at least 1.25 times the `only` size; name does not move at the split; stills per aspect at both stages). Two chips, so `mark_y` 0.08 is allowed (M13) if the stills pass; else 0.14. Layout C because ca00 has no attacker seat: the line must read as the course's.

Also inside (S5), each in the scenario: "Why anyone targets you" (scn `:104`, card 5); "Report when unsure" (card 7's own words, scn `:113`: "Reporting when you are unsure is never wrong"). Neither repeats the lesson (card 6).

## Framing and masks

Three aspects: 16:9 (1920 x 1080), 9:16, 1:1. Scales are whole at output (9:16 0.5625 = output scale 1, 1.125 = 2).

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, door, anjali_end | 1, full frame | 0.5625, window x 360-1440, bars above and below | 1, window x 360-1440 |
| call | 1, full frame | as above | as above |
| research | 2, window x 380-1340, y 300-840 (post and Noted at 32 px) | 0.5625, window x 418-1498; action shot, no inset | 1, window x 418-1498; action shot, no inset |
| pretext | 2, window x 480-1440, y 45-585 (aim whole, found detail, three lines, recipient; the Approach button text is the last row) | 0.5625, window x 420-1500, plus M15 inset 2x of cover-story line 2 (take px 686-1196, y 375-400, 1024 x 50 out), label COVER STORY, whole shot | 1, same window and inset |
| flip | 2, window x 480-1440, y 200-740 | 0.5625, window x 420-1500, plus M15 inset 2x of body line 1 (px 600-990, y 548-574), label DEFEND, from take 21.90 to the out | 1, same window and inset |
| how, real, record, habit (cards) | 2 on t03 (panel 755 x 390 to 520 fits 960 x 540; text 32 px) | 1.125 on t03b (panel 554 wide in a 540 window: 7 px of frame border clipped each side, all text inside, R2 m2) | 2 on t03b (same 540 window) |
| room | 1 | 0.5625 | 1 |

Insets (M15) sit in the top band: the upper letterbox in 9:16, the top 20% of the 1:1 frame, clear of the bottom caption and of the Influence mask. Chat shots: portrait sits at x 1130-1610 and every bar ends by x 1340, so window x 360-1440 holds both (a player's or Delphine's right shoulder clips, and about 20 px of Delphine's hair at x 1440; her face is inside).

Masks (black, whole shot unless stated):

| Mask | Where | Take px | Shots |
|---|---|---|---|
| speaker name "playtest" (account name) | call, door | x 355-540, y 955-995, from 16.67 to the cut (the player's line shows 16.70-18.10) | call, first 0.16 s of door |
| Influence panel | call, door | x 355-705, y 700-890 (it sits higher in the menu phase; the black covers both) | call, door, all aspects |
| HUD strip | all chat takes | x 0-1200, y 0-20 (dim game toolbar, black it) | all chat shots, all aspects |
| Skip button | hook, call, door, anjali_end | x 1377-1562, y 972-1040 | all chat shots, all aspects |
| top-right close X | same | x 1874, y 0, 46 x 60 (as ca12 r10) | all chat shots |

The toast "Door unlocked: Studio" (px about 830-1090, y 540-600) sits inside every window and is kept.

## Takes

New takes: none. Research stays an action shot in 9:16 and 1:1 without an inset, no optional re-take (owner ruling). Sprite lint: it errors only on a `cliffe_schreuders` marker (`tools/video/remotion/scripts/lint-edit.mjs:56-80, 292-296`); ca12 t04, t05, t06r and t07 carry no sprite marker, so no verdict and no re-take (owner ruling). Player avatar: t06r is portrait chat on black (the player's portrait is the office-worker figure, `female_office_worker_v2`); t07 shows the hooded default avatar only after 23.70, outside the window.

Own takes (`~/video-takes-local/ca00/takes/`: t01, t02, t03, t03b, t05_anjali) and the symlinked ca12 takes t04_osint_note, t05_pretext_card, t06r_the_call, t07_flip (add the t06r symlink). Take lengths: t01 12.90, t02 8.40, t03 51.04, t03b 51.27, t05_anjali 12.00, ca12 t04 11.03, t05 9.84, t06r 24.04, t07 24.33.

Narrator clips `~/video-takes-local/ca00/vo/Sulafat_v2/trim/`; batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s) and `cta.mp3` (3.048 s). **New TTS lines: 3** (v6, n1, n2). v1 to v12 and the batch clips are measured.

## Truth check

- v2: card 2 "In most episodes you play the attacker" (scn `:93`).
- v4/v5/v6/door: ca12 shows the research, the cover-story panel, the approach (the second pick, option 4) and the door opening (t06r frames viewed). v6 "Make your approach." is true of every attacker seat (a visit, a call, a message) and the pretext panel's own button reads "Approach" (in the frame, under the caption in 16:9).
- v3: card 2 "Then comes a scored defend half" (scn `:93`); t07 "Now you're the one on the Merrin & Sallow desk".
- v10: every `scenarios/ca*/scenario.json.erb` uses a `room_aw_*` office (Quayholt, Brightwell, Tarrowby, Merrin & Sallow, Carrholme).
- n1: card 3 "The course never asks for your real password, bank details or personal information." (scn `:97`); n1 says the first noun only.
- n2: card 4 (scn `:100-101`) and D269 (a), quoted above.
- v12: card 6 "stop and check it yourself through a route you already trust" (scn `:109`).
- Chip "Report when unsure": card 7 (scn `:113`) "Reporting when you are unsure is never wrong".
- Darren: `scenarios/_office_kit/ink/darren_price_ambient.ink:36`, word for word. Anjali: `anjali_rao.ink:25`. Delphine: `delphine_reception.ink`, `ask_reaction` (line 107).
- S2 search over the trailer's own text: none of the banned or trade words (audit, authoris-, booked, scope, pen test, engagement, assessment and the rest of the list in the rules file). In-frame game text: card 2 says "kiosk" (game text, allowed); the pretext panel shows the label "Pretext card" (game text; W5 applies to trailer words).

## Owner questions

None open. The rulings of 29 Nov (n1, n2, v6, chip, hook, room position, `also` 6.15, `close` 3.60, music start 25.864, masks, research without inset, no sprite re-takes) are applied.

## Episode text changes requested

None required. Game note (no fix, owner ruling): the ca12 Defend panel heading reads "Take the calls" for a visitor desk, because the engine ignores ca12's `flipHeading` (`episode-runner-minigame.js:128`). It is on screen in `flip` for about 1.8 s under v3.
