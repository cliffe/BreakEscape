# ca16 trailer script r4, review R1 (sell and truth)

Reviewed: `docs/video/scripts/ca16_trailer_script_r4.md` (commit a3373e722) against `docs/video/recipes/ca-trailer-rules.md`, `scenarios/ca16_insider_risk/` (scenario.json.erb, ink/), `scenarios/ca16_insider_risk_defend/scenario.json.erb`, `scenarios/_office_kit/ink/niamh_doherty_ambient.ink` and the CA fun/USP rubric. Quality bar: `ca13_trailer_script_r8.md`. Seconds and gates are left to the timing review. "erb" below is `scenarios/ca16_insider_risk/scenario.json.erb`; "script" line numbers are the r4 file.

Counts: **3 B, 3 M, 9 m.**

## Findings

### B1. The attacker seat in the trailer is Ross the leaver, who is not an attacker; the episode's real attacker seat is left out (S2, S3, T9, O1, O4)

Script :25, :33, :67, :179, :263. The script calls v22 "It's your last day here. Clear your desk." and v23 "Take it home, and it leaves the firm." the attacker's own words, and offers `ATTACKER` as the default seat tab on `desk_seat`. Ross is a genuine leaver. The episode says so outright: "Nobody meant any harm" (erb:1120) and "Ross is a genuine leaver" (erb:571). The desk beat is the "mostly by accident" half of the definition, not an attack. If a careless leaver is labelled the attacker, the episode's fairness point (facts, not a verdict) is turned upside down, and the trailer does to Ross what the cooler beat warns against.

The episode has a real attacker seat, and the cut never shows it. The "Their seat" stage (`stages` erb:662, `stepLabels` erb:667, panel erb:956-959 "That offer came from someone. Take their seat for a minute and see what they were waiting for.") is a reply-board (erb:764-862). You sent the "25%. Anonymous." offer to eight numbers. Some never answer, one says "Not interested.", one asks "Who is this?", and the outcome line reads "a reply was what you were waiting for" (erb:850). It ends with the payoff "Number 7 never answered you. At 19:50 they sent a screenshot to security." (erb:843-846) and "Earlier this week you sent that offer to security. From this seat, you were number 7." (erb:852). That is the picture only this episode has (T9). It is the attacker's goal and method in their own terms (O1, O2), and it sets up the report lesson.

Fix:
- Add a first-half attack beat over the reply-board (new take of the `play` stage, kiosk, rows and replies in frame, no "last" summary tally), after a red chapter card such as "Take their seat" (15). The narrator speaks in the attacker's voice, built from the episode's own lines, for example "Send one offer to a whole office." then "One reply is all you need." (erb:850). If the take shows the reveal, add a third: "Number seven sent it to security." (erb:844).
- Recast `desk_seat` as the accident half. The corner chip and seat tab read `YOU'RE THE LEAVER`, never `ATTACKER`. Strike the S2 claim for v22/v23 at :67 and replace it with v-lines over the reply-board.
- Update :16, :25, :33, :63, :67 and the O1/O2 rubric rows.

### B2. Ross's desk has no client-list printout and no "box to take home"; `desk_led` shows the consequence of a pick the trailer never shows (T11, A1, T5 logic)

Script :11, :25-26, :50-51, :112, :181, :221, :223, :279.

- The desk items are Ross's mug, photo, "USB stick (account notes)", pass and handover notes (erb:3131-3208). The receptacles are "Ross's box", "the handover folder", "IT and security returns" and "confidential waste" (labels erb:3221, :3260, :3278, :3296). No receptacle reads "box to take home"; the box label is "Ross's box".
- The client-list printout (`ca16_client_list`, erb:3324-3337) is on the copier tray. It only appears in the later `corner` world beat (`ca16_list_show` set at erb:1476, after `play`), not at Ross's desk.
- `desk_led` shows "The client list sat in a personal inbox outside the firm." (erb:1255). That is the outcome of the kiosk `leaver_favour` pick "personal_email" (mistake stage, erb:725-740), an email export. It is not the outcome of anything placed at the desk. Putting it straight after `desk_seat`, with v23 "Take it home", shows a cause and effect with the middle missing.

Fix: build the pair from the desk's own item and outcome.
- `desk_seat`: you are Ross (the `set_costume` action, erb:1462-1465). Pick up "USB stick (account notes)" and drop it into Ross's box, the risky path shown as an action. Optional cast line, already in the game: Craig's bark when Ross walks into the open plan, "Leaving do's at six, Ross. Don't forget your stick, all your contacts are on it." (erb:2810, check its cached audio).
- `desk_led`: the "A week later" world card `room_stick` / `box` (erb:1116-1121), first sentence or two: "The stick went home in Ross's box. Nobody meant any harm, but twelve years of client notes now sit in a drawer the firm can't reach or wipe." The takes agent must confirm that `flipMontageWorld` cards render on the montage page and can be shown alone.
- v23 becomes a line true of that card, for example "Into the box, and the client notes walk out with him." (10 words, caption "Into the box, and the client\nnotes walk out with him."; check the 28-character count). Update the v23 source at :112 and the truth note at :279.
- Fix the panel-text list at :181 ("Ross's box", not "box to take home").

### B3. The cooler shot as specified does not exist in the game (T11, A1, S6)

Script :12, :27, :52, :69, :113, :225, :280.

- The world cooler beat is Craig's bark with an ask cue (erb:2824-2850). It opens his conversation knot `ca16_turn` (`craig_pickering.ink:24-41`), which has **three** replies: "If you're worried about something, take it to your manager. Not the cooler." / "Yeah, I'd heard that too." / "No idea. Anyway, how's your week?".
- "Craig reckons Samira's involved" (erb:917) is a conclusion chip on the concern form, which the script itself keeps off screen at :35.
- The two replies quoted at :52 and :225 ("Say you'd wondered about her leaving too", "Suggest he takes it to security or his manager", erb:690-706) are the kiosk `rumour` card in the mistake stage, not the cooler.
- Craig's world line does not mention the client list. It is "You heard? Ross and Samira, both in with HR this week. Bet they're off to the same place. What do you reckon?" (erb:2832, ink:28), or the re-ask after the Sofia exchange, "She'd know, wouldn't she? What do you reckon?" (erb:2844, ink:26). So v24's source at :113 and the claim at :27 ("taking the list") are kiosk text laid over a world shot.

Re-ask truth: yes, Craig re-asks. There is a variant after you overhear him and Sofia at the cooler (erb:2838-2850), and another on re-entry (erb:2852-2860). CA_RESUME logs one failed run of the re-ask after a reload with backdated timers, so the take must prove it live without backdating.

Fix: rewrite `t24` as the real person-chat at the cooler.
- Craig's voiced ask is the cast line, with no narrator over it (M9).
- Then the three replies, held still, and the safe one picked.
- S6 item: the tempting wrong answer is "No idea. Anyway, how's your week?". It feels polite and neutral, and the debrief says it is not enough: "pointing Craig to his manager would have stopped it" (erb:1033). Say so at :69.
- Drop v24 or move it off this shot. As written, "a rumour about a colleague's week" misstates the rumour, which is about two colleagues leaving together, and "week" can be heard as "weak" (W).
- M2 now applies to this shot (person-chat view: 1 / 1.125 / 1).

### M1. The second half does not open on the first half's trick (T4)

Script :33, :65. The beat table puts the defend-colour card (`lesson`, beat 7) before `offer` (beat 8). The first half (desk, montage, cooler) never shows an offer. So the defend half opens on a trick the viewer has not seen built, and :65's claim that the offer is "the trick shown last in the first half" contradicts the table. ca13 r8 is the model: the hidden line is built in the first half and the same sender and subject open the second.

Fix: comes with B1. Reply-board in the first half (you send the offer), then the blue card, then `offer` (the same offer lands on you, t03) and `report` (t04). Now "Now you report that offer." (v26) and the reply-board's "you were number 7" pay off the same thing. Rewrite :65 to name the pair side by side.

### M2. The Niamh bookend is off-thread, picked from cached r2 audio, and its last question is never answered (T6, T7, T3)

Script :31, :33, :47, :57, :63, :107, :118.

- Hook: "Hang on, my screen's thrown me out." (erb:2340) hints at a lockout and a lent login, not at insider risk. It is the r2 bark kept because its audio is cached (`takes_ca16.md:24`), which is the case T6 names.
- Ending: "Could I borrow your login for an hour?" (`niamh_doherty_ambient.ink:67`) cuts straight to the close, so nothing answers it, despite the claim at :33 that "the trailer answers its loop". Lent logins are also an "Also inside" chip (:163), so the cut ends on a topic it hands to the chips.

Fix (preferred, ca13's shape: a colleague's question, the pick on screen, one narrator principle, then the close). Bookend on the cooler:
- Hook: the Craig and Sofia exchange, "Ross and Samira, both in with HR." / "Same new job, d'you reckon?" (`craig_pickering.ink:51-52`, exchange at erb:2795-2801; check cached audio, since exchanges play once).
- Last gameplay shot: Craig's ask to you, the three replies, and the pick "If you're worried about something, take it to your manager. Not the cooler.", with v28 over the pick as the lesson.
- This frees the mid-cut `cooler` beat and the `lesson` card for the reply-board (B1).

Fallback if the owner keeps Niamh: show her reply list and the pick "I can't lend mine, but the service desk can sort yours." (ink:71). That adds a second lesson, though (T2), so it is not recommended.

### M3. v27 and the thread: "the next one" reads as the next offer, and the lesson does not cover the data beats (T2, T3, T11)

Script :20, :56, :88, :117, :284.

- v27 "Then you catch the next one yourself." follows "Now you report that offer." To a first-time viewer "the next one" is the next offer, but the picture is a printout. The idea is not set up before the shot (T3 fail).
- The thread sentence at :20 and v28 "Facts to the right person, not a verdict on anyone." fit the cooler and the report. The desk and the copier are about where data goes (handover folder, confidential bin), which is a second habit.

Fix:
- Give v27 the episode's own data line, for example "A client list left on a copier is for anyone who walks past." (erb:1053, 12 words; check against the timing gate), or the shorter "A client list on the copier. Bin it." (8).
- Widen the thread at :20 so it covers both halves of the definition: careless data handling (desk, copier) and deliberate offers and rumours (reply-board, report, cooler). Keep the single spoken lesson as v28 over the cooler pick. If the copier no longer fits the thread after B1 and M2, cut it (owner question 5) rather than add a second lesson.

### m1. Owner question 2 is out of date: the custom sprites are wired

Script :243, :262. Commit 89a95ece6 ("CA: wire custom sprites for Ross, Craig, Samira (ca16)…") is in this branch's base: `ross_garside` uses `spriteSheet: "ross_garside"` (erb:2491, :2671). Fix: delete question 2, record with the current build, and drop "Subject to question 2" from the F4 row.

### m2. Wrong citations for the definition, and a "rarely/sometimes" mismatch in the episode

Script :24, :110, :277.
- `erb:640-641` is Hana's inbox item. The brief's definition is erb:5 (`scenario_brief`, "mostly by accident, sometimes on purpose").
- `ink/anjali_rao.ink:57` is the shared-login recap. Anjali's definition is `anjali_rao.ink:73`.
- The debrief at erb:979 says "rarely on purpose", while the brief, Anjali and the defend twin (`ca16_insider_risk_defend/scenario.json.erb:5`) say "sometimes". v21 matches the brief, so it is true.

Fix: correct the citations, and add "erb:979 'rarely on purpose' vs brief 'sometimes on purpose'" to "Episode text changes requested" (:251).

### m3. M2 is waved off wrongly

Script :198, "None of these is an NPC chat portrait view, so M2 does not bite". After B3 the cooler is a person-chat, and the Niamh ask is too if she stays. Fix: give those shots 1 / 1.125 / 1 and say so.

### m4. The "Also inside" chip "Rumours about colleagues" names a featured beat

Script :163, :176. The cooler is in the cut and carries the lesson (S5: no chip repeats the featured lesson). Fix: replace it with "A colleague's hard week" (23). Samira's story is in the episode (erb:1017-1018, montage erb:1258-1261) and it is not otherwise in the cut. If M2 removes Niamh, "Lent logins" stays a clean chip.

### m5. Close tagline Alt B still opens on "See"

Script :154. "See how your choices play out" keeps the word that was misheard. Fix: offer only the default ("Play the attack · Learn to stop it", printed, not spoken) and Alt A.

### m6. Inconsistent count of world beats

Script :16 says "five of the trailer's thirteen beats", :61 says six, and the F4 row at :262 says five. Fix: one figure, recounted after B1 to M2.

### m7. Entry states need live proof before recording

Script :215-227, :247.
- The copier drop works on paper: `item_dropped:ca16_client_list` into `ca16_copier_bin` sets `ca16_list_to = "waste"` (erb:2201-2206), and the debrief reads "The spare client list went in the confidential waste. A duplicate, so that's fine." (erb:1048). CA_RESUME still lists "bin drop at the final position" as an open gap, so prove it live.
- The corner beat (cooler and copier) starts on `episode_world_beat` `corner` after `play` (erb:1468-1482, :1290-1298). Its warnings fire at 80 s (erb:257) and Sofia takes the list at 90 s (erb:299-307), so `t25` must drop before 80 s.
- Ross's desk starts after `mistake` (erb:1449-1466, :1281-1289).
- State these entry routes in the takes section rather than "re-derive".

### m8. `t21` "Ross on his desk-clearing routine" is unverified

Script :49, :219. During the desk beat the player wears Ross's costume (erb:1462-1465). Outside it, `ross_garside` is an ambient NPC (erb:2664) with no box-up routine that I found. Fix: either film the wide during the desk beat (the player as Ross, boxing up) or drop "Ross boxing up" from the shot description.

### m9. "Exercise" watch item can be narrowed

Script :251. No "exercise" in either ca16 scenario file. The only hit is a code comment (`anjali_rao.ink:5`), which is never shown. Fix: say so, and keep the brief out of frame anyway.

## Spoken lines check

- v20, v21, v22, v26 and v28 read naturally aloud, UK English, no dashes, no trade words, no "authorised exercise".
- v24 "a colleague's week": the rumour is wrong, and "week/weak" can be misheard (B3).
- v27 "the next one" is ambiguous (M3).
- v23 is untrue over its picture (B2).
- The tagline is not spoken by default, so the "she where" risk is gone. Keep Alt B out (m5).

## Rubric (CA_FUN_USP_RUBRIC.md), the trailer as a sell of the episode

Scored as r4 is written. The right-hand column is the expected score if B1 to M3 are fixed as proposed. F6 (replay intent) is not a trailer measure. A1 and A2 are 0-3 items in the rubric, not pass gates as the script treats them (:268-269).

| Item | r4 | After fixes | Evidence |
|---|---|---|---|
| F1 hook | 2 | 3 | Niamh's lockout bark is about logins, not insider risk, and was kept because its audio is cached (M2). The topic shot follows inside 10 s. The Craig and Sofia exchange would put the topic in the first line. |
| F2 challenge | 1 | 2 | The S6 item is described with replies that are not in the world shot (B3). The real cooler has a tempting third reply (erb:1033) that would carry S6. |
| F3 agency | 1 | 3 | The desk pick is followed by an unrelated kiosk outcome (B2). The cooler card does not exist (B3). With the stick into the box and its "A week later" card, plus the cooler pick, two picks visibly lead somewhere. |
| F4 living world | 3 | 3 | Ross's desk, the open plan, the cooler and the copier, with custom sprites already wired (89a95ece6). This answers the owner's "only the kiosk?" note. |
| F5 pace | 3 | 3 | 72 s, shots of 3.4 to 8.4 s, no silent stretch over 4 s (timing review to confirm). |
| O1 attacker shown | 1 | 3 | No attacker's goal or method is shown. The "seat" is a leaver clearing his desk (B1). The reply-board shows the goal (one reply) and the method (one offer to many). |
| O2 reasoning | 1 | 3 | Only the offer card's own words (v3). Nothing says why the offer works. The reply-board says it: "a reply was what you were waiting for" (erb:850). |
| O3 transfer | 2 | 3 | v28 is concrete and repeatable, but v27 muddles it (M3). After the fixes the lesson lands over the cooler pick, with the cue in frame. |
| O4 tone | 2 | 3 | No fear language, and Samira is never accused, but an `ATTACKER` tab on a genuine leaver would blame the careless insider (B1). |
| A1 accuracy | 1 | 3 | Three specified shots contradict the game: printout at the desk, "box to take home", the cooler card (B2, B3). The definition and the offer are accurate. |
| A2 safe takeaway | 3 | 3 | The offer stays at pattern level (erb:709). No lure that could be lifted. The advice is proportionate: report, don't reply, no suspicion of colleagues. |
| P1 practice / outcome | 2 | 3 | The copier is a real unprompted habit (erb:2032-2056, :2201-2206), but v27 blurs it. The stick and box consequence card would show a bad path, and the reply-board's "number 7" a good one. |
| **Total (12 items)** | **22 / 36** | **35 / 36** | The script's self-score at :272 (29/30) is high, because it rests on shots that do not exist as described. |

Against the ca13 r8 bar: ca13 shows the attacker building the trick in the first half, the same trick opening the defend half, and a colleague's question answered on screen by a pick and one narrator line before the close. r4 meets ca13 on world footage (better, in fact) and on the definition. It falls short on all three of those structural points (B1, M1, M2), and its world shots need re-specifying from the scenario (B2, B3) before any take is recorded.
