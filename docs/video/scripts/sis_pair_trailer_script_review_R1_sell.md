# Review R1, sell and truth: Critical Cases pair trailer script

Script: `docs/video/scripts/sis_pair_trailer_script.md` (round 1, 1929 f). Reviewer: Opus, sell and truth. Desk review only: no browser, no server, no SecGen or exploit guides opened.

**Counts: 1 B, 4 M, 8 m.**

What I checked: every cast key against the current ink and `tts_cache` in this worktree, clip lengths and silences re-measured (ffprobe, `silencedetect=noise=-35dB:d=0.15`, `nice -n 19`), the shots against both `scenario.json.erb` files, the take scripts in `tools/video/takes/sis01/` and `sis02/` that the script calls "dry-run proven", the frame sums, and `tools/video/remotion/src/cc.tsx`.

What holds: seven of the eight cast lines exist in the ink with a matching sidecar and mp3. Their windows and cut points match my measurements (024fc8, 7ddd76, e1d540, 46aae3, 947018, 849f3b, 6b0a5b). The frame total is 1929. No SAFETYNET, ENTROPY or Break Escape text appears in either scenario or its ink. The base contrast holds: sis01's monitoring station shows a ransom note and every bedside monitor reads `CENTRAL STATION: OFFLINE` (`scenarios/sis01_healthcare/scenario.json.erb:1576-1590, 1807`). sis02's live status shows 28.0 C and NORMAL on all four racks (`scenarios/sis02_energy/scenario.json.erb:1328`), and the brief says "Every screen in the control room said the night had been normal" (`:44`). The hook lands inside 5 s ("ransom note" at about 2.5 s), and the sis01 to sis02 cut at 7.8 s is marked by a new voice, a name plate and a place tag.

---

## Blockers

### B1. The end line no longer exists in the game

- Evidence: script line 35 (end_wide + end_close, Sarah 498a90, "Whatever you decide up there lands down here.", "cutscene line 9"); line 3 ("all cached"); line 44 (the order rests on this line "about both"). The current cutscene, `scenarios/sis01_healthcare/ink/npc_sarah.ink:54-71`, ends Sarah's part at line 8 ("Ravi left you this pass..."), then `#exit_conversation`. No `.ink` file in sis01 contains "lands down here", and `tts_cache/sis01_healthcare/498a90*` does not exist. It was cut in `6141384dfa` ("Sarah arrival under maxRun 9") and the clip was pruned in `4233579e54`. `tools/video/takes/sis01/t01_cutscene.mjs:6,17` still waits for the line, so the t01 take will not give an end shot. The single-case script (`sis01_trailer_script.md:29-30`) has the same dead reference.
- Fix: replace the end beat with a cached line that is still in the ink. My pick is Sarah's de301f, "Please be quick. Every minute without monitoring, I'm guessing." (`npc_sarah.ink:390`, hub "I'll come back when I know more.", `else` branch, so it needs `network_isolated` false and no Bed 2 escalation). I re-measured it: clip 4.008, speech 0.274 to 3.710, sentence break 1.159 to 1.400. Window 0.07 to 3.86 is 114 f, against a 116 f slot. Cut from the wide shot to the close-up inside the 1.16 to 1.40 break (a real sentence end, which is better than the old mid-sentence pause). It names the monitoring stake from the hook, and with Helen's "Be quick, mind." (a0fe34 sentence 2, cached, speech 1.26 to 1.92) hard-cut after it, the pair ends on one request heard at both sites. The Helen line takes about 30 f: take it from the card saved under M4. Rewrite the line 44 rationale, change line 3, and add a new Sarah hub take (the `start` knot sends a `briefing_played` game to `bed4_concern` first, so dry-run the route to the hub). Spare: Helen's 0a97d7 "Don't think too long." alone.

---

## Major

### M1. The hydrogen hook contradicts the "Screens Fine" contrast and points at the twist

- Evidence: line 19 (hook_b: "Hydrogen's at one per cent of the air in there. It burns at four." over Hall 1's racks pulsing red), then lines 23-24 (Helen: "Every reading on that screen's normal", card "Screens Fine"). In the game the 1% state is the 25-minute `h2_advisory` timer (`scenario.json.erb:456`), and when it fires the alarm panel's H2 GAS lamp goes amber and the racks pulse (sis02 script t03, scout S2). At that point the screens do not say fine. In the pair, a viewer sees a hall venting gas and then hears 15 s later that every screen reads normal. That is false to the game, and it nudges the viewer towards "the alarms were silenced", which sits next to the hidden twist (the hydrogen alarm trip raised from 1.0% to 3.8%, `sis02_scout.md:16`). The single-case script made the flash-forward honest with its clock card "Before the / Gas Alarm" (`sis02_trailer_script.md:155`, its owner question 2). The pair swaps that card for "The Clock / Is Running" (line 33), so the framing is gone.
- Fix (recommended): use sis02's own spare hook. hook_b becomes 947018 "Every reading on that screen's normal. Too normal for a night on charge." over the HMI live status and then Helen (the current `normal` row, 147 f, lead 0.30 is fine after a cut). The cold open then is the contrast: a ransom note where hearts should be, then screens that look too good. Move the hydrogen line (120 f, same window) to straight after card_d, as the first beat of the clock, with the red racks. There it reads as the escalation of "too normal", which is how the game plays. The `normal` slot after bed4 (147 f) is freed. Use it for Mrs Kowalski's b8d111 (see m1) or for B1 and M4. If the owner keeps the current order, card_d has to say what the sis02 clock is ("Before the / Gas Alarm" in amber), and the edit needs a flash-forward cue on the hook.

### M2. "Scripts already dry-run proven" is no longer true for two of the takes the pair needs

- Evidence: line 51. `t01_cutscene.mjs:2,6,17` waits for cutscene line 9 (see B1). `t05_ravi_line.mjs:1,4` waits for fdd5cf "You're the response team. Good. I've been waiting for someone who can make a call." That line is gone: the first talk is now "You're the response team? Good. I've been on my own with this for nine hours..." (`npc_ravi.ink:70`), and `tts_cache/sis01_healthcare/fdd5cf*` does not exist. Its `line()` helper throws after 30 s, before it reaches the third choice that gives e1d540 (the choice list now follows the second line, `npc_ravi.ink:71-82`).
- Fix: change line 51 to "dry-run proven before the sis01 reading pass; t01 and t05 need updating". In t01, drop the `end` target and stop after line 7, or after line 8 for the keycard toast check. In t05, drop the ravi1 wait, match the current first two lines and then pick "Why not cut the link now? It's still spreading.". Re-run both dry runs before recording. Check the other sis01 take regexes against the current ink as well: the reading pass voiced 137 new lines and pruned 195.

### M3. The end close-up breaks the owner's NPC chat zoom rule

- Evidence: line 35 ("a UI-free integer 3x close-up of the same take"). The owner rule (25 Nov, trailer integer scale) allows 1, 2 or 3 on 16:9, but "NPC chats use the lower integer, usually 2x". An end line in a chat portrait is an NPC chat shot.
- Fix: make the close-up 2x (9:16: 1.125), or hold the wide shot for the whole line. With de301f (B1) the cut moves to the 1.16 to 1.40 sentence break.

### M4. Three cards in 11 s, and the second contrast is wasted

- Evidence: lines 24, 27, 29. card_a at 28.03 s, card_b at 34.70 s, card_c at 38.23 s. Between card_b and card_c there is one 1.9 s shot, so the middle runs card, montage, card, short line, card. The pair also has a second contrast the script does not use: sis01 needs two people to sign before anyone cuts the link, and in sis02 "Anybody can press one. Nobody needs to ask." The "Emergency / Shutdown" card sits between those two lines and blunts the cut.
- Fix: drop card_c (50 f). Hard-cut from Ravi's "I can't sign that alone." to the ESD station with Helen's "Anybody can press one. Nobody needs to ask.", and burn the montage-style label "Emergency shutdown" on the station for its first 30 f so the mechanic is still named on screen. The recipe's rule (the mechanic card's payoff comes straight after it) still holds for "Two / Signatures". Use the 50 f saved for the Helen tail of B1 (about 30 f) and for m3.

---

## Minor

### m1. "Screens Dark." follows two bright screens, and the "own words" claim does not hold

- Evidence: line 7 ("The cards use the two cases' own words"); line 24. The 28 s before the card show a lit ransom note and a working Bed 4 monitor reading HR 47. The card's text and its full stops are not in either case's ink, and the other cards have no punctuation.
- Fix: the game does say it. Mrs Kowalski: "That big screen went dark last night." (`npc_bed5_patient.ink:61`, sidecar b8d111, cached). Measured: speech 0.363 to 3.219, sentence break 3.219 to 3.712, window 0.16 to 3.37, 96 f. Put it just before card_a (in the slot M1 frees) over the ransom station, and the card is then earned. Drop the full stops so it matches the other cards: "Screens Dark / Screens Fine". If the line is not used, "Screens Down / Screens Fine" is the safer wording.

### m2. Which site is which after the title

- Evidence: line 20 (title phase 2 "Code Black" and "Code Red", with no site names); lines 21 and 23 (ahmed and normal have no place tag or plate). The script says on line 7 that the alternating accents tell the viewer the site, but only four cards carry an accent, and the gameplay shots between them carry none. The bed4 to normal cut is screen text to screen text, which is where a viewer is most likely to lose track.
- Fix: in title phase 2, give each case name in its accent, "Northgate General: Code Black" (teal) over "Albion Battery Hall: Code Red" (amber), or at least colour each code. Repeat the place tag for 30 f on ahmed ("Northgate General") and on the first sis02 shot after the title ("Albion Battery Hall").

### m3. Montage B labels cannot be read, and two of its shots are weak

- Evidence: line 26: four labels in 75 f, two of them on screen for 15 f (0.5 s). "Incident folder" is a folder header, the weakest investigation picture in the case. The jump server comes back in the crescendo (line 34).
- Fix: three shots of 25 f, the same as montage A: network map, access log (non-answer chips) and jump server. Drop the folder header. Then take the jump server out of the crescendo.

### m4. Card accents for shared cards, and the per-line accent card_a needs

- Evidence: line 24 ("teal line one, amber line two if the card allows"); line 33 (card_d amber). In `cc.tsx` the accent is a single value per card (`ccCfg` `accent`, `CcFrame`), so there is no per-line colour. An amber clock card reads as sis02's clock, while the crescendo opens on sis01's ICO timer.
- Fix: shared cards (card_a, card_d) use cream with no case accent, or the script asks for a two-line accent in `cc.tsx` before the edit and lists it under owner questions. Keep teal on "Two / Signatures".

### m5. Voice order note does not match the table

- Evidence: line 40. Helen's `normal` line starts at 23.13 + 0.30 = 23.43 s, not 24.0 s. Helen's hook starts at 7.80 + 0.20 = 8.00 s, not 7.9 s. "Two Helens run back to back" then lists three shots.
- Fix: correct the times (re-derive them once M1 or B1 move shots) and write "Three Helen shots run back to back".

### m6. The Ahmed line starts under the title dissolve with a 0.2 s lead

- Evidence: line 13 ("0.30 s lead after a card"); line 21 (ahmed, dissolve from the title, window 0.03 to 7.363, speech starts at 0.232, so the lead is 0.20 s). The first word lands at frame 6 of the 8-frame dissolve.
- Fix: start the clip audio 3 f into the shot (audio offset, 0.30 s lead) and make ahmed 120 f, taking the 3 f from montage A.

### m7. Crescendo and side_a: spoiler limits not restated, plus repeats

- Evidence: line 31 (Facility Status Board 50 f) and line 34. The single-case script limits the board to "no reading text legible beyond the board header" (`sis02_trailer_script.md:192`). The pair does not say so. The board's observation prints "Temperature: 28°C" (`scenario.json.erb:1611`), which is fine alone but must never sit next to the dial. The crescendo repeats the ESD guard flip (15 f, already seen at 39.9 s) and the red hall racks (the gas-alarm state again, see M1). It also flashes Helen's face, though the recipe says faces are for NPCs who have no line (recipe line 41).
- Fix: add the board limit to the side_a row and to the spoilers section. In the crescendo, replace the guard flip with the access log chips typing, and Helen's face with the Marcus and Tom phone avatars as one integer 4x cut (as the single script does). Keep the red racks only if the hydrogen line has moved to the clock beat (M1).

### m8. Crop shots have no zoom stated

- Evidence: lines 18, 25, 34 (ransom crop of headline, amount and countdown; pump keypad and entry row; checker rows 1 to 5; HUD timer). None gives a zoom, and each tight crop pulls towards a fractional scale.
- Fix: give each crop shot its zoom (16:9 and 1:1: 1, 2 or 3; 9:16: 0.5625, 1.125 or 1.6875). Where a crop only works at a fraction, mark it `scaleOk` as a reviewed exception or mosaic instead of cropping.

---

## Not raised

- Brand: nothing to fix. No SAFETYNET, ENTROPY or Break Escape in either scenario's text. "NHS Trust" and the ICO stay under the existing owner questions (sis01 script 10 and 11, pair question 5).
- Owner rule on push-ins: side_b is already static (line 32). No other push-in.
- "Two / Signatures" is still the game's wording (`npc_david.ink:385`), and "The Clock / Is Running" echoes `npc_hartley.ink:275` and `npc_helen.ink:151`.
- Pair question 7 asks for the contrast check: the base claim is true (see the top). The problem is the hook's state (M1), not the claim.
