# ca00 trailer script, round 2 (How it works): the course induction

Status: script round 2 DRAFT, 29 Nov 2026. Review rounds not run yet (R1 sell and truth, R2 silent viewing and timing to follow). Not voiced (n1, n2 new), not rendered. Length **70.63 s** at the M3 gates.

Scenario files read: `scenarios/ca00_first_play/scenario.json.erb` ("scn"), `scenarios/ca00_first_play/ink/anjali_rao.ink` ("anjali"). Takes in `~/video-takes-local/ca00/takes/` (own: t01, t02, t03, t03b, t05; symlinked from ca12: t04_osint_note, t05_pretext_card, t06_the_call, t07_flip). Narrator clips `~/video-takes-local/ca00/vo/Sulafat_v2/trim/`; batch clips `~/video-takes-local/ca_batch/vo/Sulafat_v2/trim/only.mp3` (4.752 s) and `cta.mp3` (3.048 s).

## Owner rules in force

House rules `docs/video/recipes/ca-trailer-rules.md`. Narrator VO throughout (S1). Attacker's side sold first where the course allows (S2): ca00 has no attacker seat (scn `:79-81` `"stages": ["brief"]`, `disableAttacks: true` `:7`), so the attack is shown from a later episode, labelled, straight after the title. Owner ruling (29 Nov, via orchestrator): footage from later episodes is fine in ca00 because it introduces the whole course. No answers spoiled (S7: no score, tally, verdict buttons or debrief). Whole-number scales (M1). Cast lines captioned by the game's own bar (M11); where a hook speaker's bar is hidden or shows more than is heard, mask the bar and burn a caption, as on the ca08 hook (owner ruling). No "Break Escape", "red team", "authorised exercise", "and that's the point". UK English.

## The thread, in one sentence

Before episode one, the welcome shows how every episode runs (most start with you as the attacker, then you defend), what the course will and will not ask of you, and the one habit it teaches.

## Privacy: what the owner decided (quoted)

r1's v11 ("never anything you type") and v13 ("never blamed") are retired (orchestrator ruling; T11). The privacy line says only what these decisions say and what card 4 shows.

- **D267** (decisions archive `tmp/handover/ac0/decisions_answered_archive_2026-11-22.html`, main tree), question: "Keep the ca00 line "Your choices here are practice and are never used for discipline"? ... It is a policy promise, and no code enforces it". Owner's pick: **(c) "Cut it. Nothing over-promised."**
- **D269**, question: "Widen ca00 card 4 to list everything organisers can see?" Owner's pick: **(a) "Say "your name, email, progress and results", and point to the organisation's privacy notice."**
- Card 4 as shipped and as filmed (scn `:100-101`; frame-checked in t03 at 30.3 s and t03b at 30.3 s): "We record the items, your verdicts, the flags you tick and the times. The record holds no free text. / Your game is linked to your account. Your organiser, the person who runs this course for your team, can see your name, email, progress and results. For how your organisation handles that information, see your organisation's privacy notice."

So **n2** is D269's own words: "Your organiser sees your name, email, progress and results." No discipline promise (D267), no "nothing you type". Card 4 needs no new take (owner ruling; the takes post-date 69d078d21).

## Shot table

Chips are edit labels: THE BRIEF (card shots), FROM A LATER EPISODE (the four ca12 shots, with tab ATTACKER on research to door and DEFENDER on flip), THE TRAINING ROOM, THE TEAM.

| Time (s) | Shot | Source, in to out | On screen | How it serves the thread | Narrator | Game voice |
|---|---|---|---|---|---|---|
| 0.00–4.13 | hook | t02_darren_hello 2.75–6.88 | Darren's person-chat; the bar shows his whole line (frame at 4.5 s), so no mask | you are joining an office; the welcome | — | Darren: "Welcome aboard. Good to have you on the floor with us." (audio about 0.44–3.94 in shot; marks run 0.29 s ahead of audio) |
| 4.13–9.83 | open | `ca-open`: "How it works" / Quayholt Insurance, stripe #6b4c9a | title | — | **v1** | — |
| 9.83–15.33 | how | t03 10.44–15.94 | card 2 "How it works", the sentence "In most episodes you play the attacker and build the attack from a company's public details" in frame | the format, said over the course's own words (T1) | **v2** "Most episodes start with you playing the attacker." | — |
| 15.33–18.93 | research | ca12 t04_osint_note 4.9–8.5 | browser: Merrin & Sallow site, then the Friendface profile ("On site all week again, so the sample boxes are stacking up at reception"), pinned | attacker step 1 | **v4** "Research the company and its people." | — |
| 18.93–21.53 | pretext | ca12 t05_pretext_card 5.3–7.9 | the aim "talk the front desk into buzzing you through the badge door without a badge", the found detail and three cover-story lines, recipient picked | attacker step 2 | **v5** "Write the cover story." | — |
| 21.53–23.53 | call | ca12 t06_the_call 12.2–14.2 | Delphine's portrait, her previous line still in the bar, the reply menu; option 2 clicked at 13.23 | attacker step 3 | **v6** "Make the call." | — |
| 23.53–28.53 | door | ca12 t06_the_call 14.85–19.85 | the bar shows her whole line; influence panel and "Door unlocked: Studio" toast in frame | the attack lands: the episode's own image (T9) | — | Delphine: "Go on then, I'll buzz you through. Studio's up the stairs on your left." (audio about 0.45–4.83 in shot) |
| 28.53–32.03 | flip | ca12 t07_flip 20.3–23.8 | kiosk flips to "Take the calls": "Now you're the one on the Merrin & Sallow desk..."; stage strip ticks to Defend | the seats swap: same visitors, now you are the desk (T4) | **v3** "Then you take the other seat and defend." | — |
| 32.03–35.73 | room | t01_room_wide 0.5–4.2 | the Quayholt training room with Anjali, Darren and Niamh (the "..." bubble at 6.0 s is outside the window) | the setting | **v10** "Every episode is set in a working office." | — |
| 35.73–41.93 | real | t03 19.49–25.69 | card 3 "Nothing real is asked for" | what the course will not ask (privacy, part 1) | **n1 NEW** "The course never asks for your real password or bank details." | — |
| 41.93–48.43 | record | t03 26.97–33.47 | card 4 "What we record, and who sees it" | what it records and who sees it (part 2, D269) | **n2 NEW** "Your organiser sees your name, email, progress and results." | — |
| 48.43–53.93 | habit | t03 36.4–41.9 | card 6 "The habit to keep" | **the lesson** (T2) | **v12** "One habit: check it yourself, by a route you trust." | — |
| 53.93–60.98 | anjali_end | t05_anjali_end 3.45–10.50 | Anjali's person-chat; the bar shows the whole line (frame at 6.0 s) | the ending closes the loop: you're set, and report what feels wrong | — | Anjali: "That's you set. Start your first episode whenever you're ready, and report anything that doesn't sit right." (audio about 0.27–6.93) |
| 60.98–67.03 | also | `ca-close` stage 1, layout C (6.05 s) | mark, the `only` lines, the name, "Also inside:" and two chips | the course claim, and breadth | **only** at +1.0, `onCard: "hide"` | — |
| 67.03–70.63 | close | `ca-close` stage 2 (3.60 s) | plate "Learn on Hacktivity.co.uk" | the CTA | **cta** at +0.2, `onCard: "hide"` | — |

Total **70.63 s**: 4.13 + 5.70 + 5.50 + 3.60 + 2.60 + 2.00 + 5.00 + 3.50 + 3.70 + 6.20 + 6.50 + 5.50 + 7.05 + 6.05 + 3.60. Inside 70 to 75 with 0.63 s over the floor. Hook 4.13 s (limit 5.0). Research plus cover-story footage 6.2 s (T9 guide 6 s; accepted, since in an induction the steps themselves are the picture).

Dropped from r1: v1b, v7, v8, v9, v11, v13, v14, the welcome card shot, the report card shot, m_sort (the t11 frame at 6.0 s shows "0 of 6 sorted" and the verdict buttons beside the list; no whole-number crop isolates the list column, S7/M9).

## VO table (M3 gates)

Cue start = shot start + 0.2 (only +1.0). Measured clips used where voiced.

| Line | Text | Words / stops | Rate | Stops | Audible | Cue | End | Next cut or voice | Tail |
|---|---|---|---|---|---|---|---|---|---|
| v1 | Hacktivity Cyber Aware: Security awareness training you can play. | 9 / 1 | 5.13 | 4.76 | 5.112 | 4.33 | 9.44 | 9.83 | 0.39 |
| v2 | Most episodes start with you playing the attacker. | 8 / 0 | 4.56 | 3.96 | 3.072 | 10.03 | 13.10 | 15.33 | 2.23 |
| v4 | Research the company and its people. | 6 / 0 | 3.42 | 2.97 | 2.544 | 15.53 | 18.07 | 18.93 | 0.86 |
| v5 | Write the cover story. | 4 / 0 | 2.28 | 1.98 | 1.536 | 19.13 | 20.67 | 21.53 | 0.86 |
| v6 | Make the call. | 3 / 0 | 1.71 | 1.49 | 0.864 | 21.73 | 22.59 | 23.53 (Delphine about 23.98) | 0.94 |
| v3 | Then you take the other seat and defend. | 8 / 0 | 4.56 | 3.96 | 2.904 | 28.73 | 31.63 | 32.03 | 0.40 |
| v10 | Every episode is set in a working office. | 8 / 0 | 4.56 | 3.96 | 2.688 | 32.23 | 34.92 | 35.73 | 0.81 |
| **n1** NEW | The course never asks for your real password or bank details. | 11 / 0 | **6.27** | 5.45 | est. 4.3 | 35.93 | gate 42.20 | 41.93 | **−0.27 on gate** (see note) |
| **n2** NEW | Your organiser sees your name, email, progress and results. | 9 / 2 | **5.13** | 5.06 | est. 3.9 | 42.13 | gate 47.26 | 48.43 | 1.17 |
| v12 | One habit: check it yourself, by a route you trust. | 10 / 2 | 5.70 | 5.55 | 3.864 | 48.63 | 52.49 | 53.93 | 1.44 |
| only | The only security awareness training where you play the attacker first. | 11 / 0 | 6.27 | 5.45 | 4.752 | 61.98 | 66.73 | 67.03 | 0.30 |
| cta | Learn on Hacktivity.co.uk. | 3 / 0 | 1.71 | 1.48 | 3.048 | 67.23 | 70.28 | 70.63 | 0.35 |

**n1 gate fails on the rate read by 0.27 s at 6.20 s.** Fix for R1: either the `real` shot grows to 6.50 (total 70.93) or n1 is shortened. Recommended text change, to apply in R1: **n1 "It never asks for your real password or bank details."** is ambiguous after v10 ("It" reads as the office), so prefer the reserve wording below.

Reserves (M4):
- **n1r** "Never your real password or bank details." 7 / 0: rate 3.99. Fits 6.20 with 1.91 s spare.
- **n2r** "Your organiser sees your progress and results." 7 / 0: rate 3.99. Still D269's words, shorter.

Batch ceilings (M16): `only` 6.05 − 1.0 − 0.3 = 4.75 (measured 4.752: over by 0.002; move 0.1 s from close to also at the edit, split 67.13), `cta` 3.60 − 0.2 − 0.3 = 3.10 (3.048 fits).

Clearances: Darren audio ends about 3.94, v1 at 4.33. v6 ends 22.59, Delphine about 23.98. Delphine ends about 28.36, v3 at 28.73 (0.37). v12 ends 52.49, Anjali about 54.20. Anjali ends about 60.86, `only` at 61.98. No VO over a cast line or verdict buttons.

## Captions (each line 28 or fewer)

| Cue | Caption |
|---|---|
| v1 | "Hacktivity Cyber Aware:" [23] / "Security awareness training" [27] / "you can play." [13] |
| v2 | "Most episodes start with" [24] / "you playing the attacker." [25] |
| v4 | "Research the company" [20] / "and its people." [15] |
| v5 | "Write the cover story." [22] |
| v6 | "Make the call." [14] |
| v3 | "Then you take the other" [23] / "seat and defend." [16] |
| v10 | "Every episode is set" [20] / "in a working office." [20] |
| n1 | "The course never asks for" [25] / "your real password" [18] / "or bank details." [16] |
| n2 | "Your organiser sees your" [24] / "name, email, progress" [21] / "and results." [12] |
| v12 | "One habit: check it yourself," [29] **over by 1, fix in R1**: "One habit: check it" [19] / "yourself, by a route" [20] / "you trust." [10] |
| only / cta | `onCard: "hide"`; card lines as below |
| Chips | THE BRIEF [9]; FROM A LATER EPISODE [20]; THE TRAINING ROOM [17]; THE TEAM [8] |

## Close card (layout C, as ca20 r8)

```json
"ca": {
  "name": "How it works",
  "cta": "Learn on Hacktivity.co.uk",
  "wordmark": ["HACKTIVITY", "CYBER AWARE"],
  "layout": { "1:1": { "mark_y": 0.08 } },
  "only": ["The only security awareness", "training where you play", "the attacker first."],
  "only_pos": "top",
  "alsoInside": ["Why anyone targets you", "Report, and no blame"],
  "timing": { "slide_end": 0.4, "shrink_end": 0.8, "text": 0.8, "url": 0.9, "tag": 1.0 },
  "stages": { "split": 6.05 }
}
```

No `ca.tagline`. Layout C pass test as ca20 r8 "Close card" (gaps 24 / 48+ / 32 px at 1080 high; name at least 1.25 times the `only` size; name does not move at the split; stills per aspect at both stages). Two chips, so `mark_y` 0.08 is allowed (M13) if the stills pass; else 0.14. Layout C matters here for the same reason as ca20: ca00 has no attacker seat, so the line must read as the course's.

Also inside (S5), each in the scenario: "Why anyone targets you" (scn `:104`, card 5); "Report, and no blame" (scn `:112`, card 7). Neither repeats the lesson (card 6).

## Scale table

| Shot | 16:9 | 9:16 | 1:1 |
|---|---|---|---|
| hook, call, door, anjali_end | 1 (M2) | 1.125 on portrait and bar | 1 |
| how, real, record, habit (cards) | 2 on t03 (panel 755 x 390 to 520 fits 960 x 540; text 32 px) | 1.125 on t03b (panel 554 wide in a 540 window: 7 px of frame border clipped each side, all text inside; check by still) | 2 on t03b (same 540 window) |
| research | 1 (browser 1100 wide); page text 16 px, an action shot, no must-read | 0.5625 | 1 |
| pretext | 2, crop y 30–570 (aim, found detail, three lines, recipient) | 0.5625 (panel 635 wide) | 1 |
| flip | 2 on the panel (755 x 395) | 0.5625 (panel wider than 540) | 1 |
| room | 1 | 0.5625 | 1 |

Caption footprint (M18): on card shots the spoken sentence sits in the upper half of each panel; buttons and "Card n of 7" fall under the caption, which is fine.

## Takes

No new takes. All in/out points are on existing takes (t01, t02, t03, t03b, t05; ca12 t04, t05, t06, t07). Not yet frame-checked: ca12 t07 and t06 for the player avatar (the call view shows no player portrait in the frames checked at 13.0 and 16.5 s); the room frame at 2.0 s (`room.png` in scratch) was extracted, not viewed.

## Truth check

- v2: card 2 "In most episodes you play the attacker" (scn `:92`).
- v4/v5/v6/door: ca12 shows research, the cover-story card, the call and the door opening (frames viewed).
- v3: card 2 "Then comes a scored defend half" (scn `:92`); t07 "Now you're the one on the Merrin & Sallow desk".
- v10: every CA episode is in an office; ca00's own room (scn `:143`).
- n1: card 3 "The course never asks for your real password, bank details or personal information." (scn `:96`).
- n2: card 4 (scn `:100-101`) and D269 (a), quoted above.
- v12 (lesson): card 6 "stop and check it yourself through a route you already trust" (scn `:108`).
- Anjali: anjali `:25`.
- S2 search over the trailer's own text: no audit, authoris, booked, test, scope, red team, pen test, exercise, engagement, assessment. In-game text in frame: card 2 says "kiosk" (game text, allowed); the pretext panel shows the label "Pretext card" (game text; W5 applies to trailer words; R1 to judge).

## Owner questions

None needed so far. CA0 items: the batch `only` clip is 0.002 s over this script's ceiling (fixed by a 0.1 s move at the split).

## Episode text changes requested

None.
