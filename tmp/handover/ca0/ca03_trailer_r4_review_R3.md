# ca03 trailer script r4: review R3 (sell/truth and timing, with probe stills)

Reviewed: `docs/video/scripts/ca03_trailer_script_r4.md` at b495f6e58 against r3 (577ca8ed6), review R2 (`ca03_trailer_r3_review_R2.md`, 03c2be138), the probe handover (items 1 to 6) and its stills (`scratchpad/ca03-probe/{b,c,d}/`), `ca-trailer-rules.md`, `course-trailer.md`, the measured VO (ca03 `Sulafat_v2/trim` v1 5.112, v5 2.544, v11a 2.208, v11b 1.128; batch `only` 4.752, `cta` 3.048: all match the script). 28 Nov 2026. Script not edited. Crops used for the checks are in `scratchpad/r3rev/`.

CA0 rulings taken as settled (hook 3.10 grid, 74.98 s; bar masks and burned captions; t02b dropped; t04/t04b re-take; voice-start anchors; Gently Decaying; no BE_SPRITE; T7; ring-back out; greeting and v9 out).

**Counts: B 0, M 2, m 9.**

Verdict: every R2 finding is fixed, the arithmetic is clean and the call still sells. The two Majors come from opening the stills: the topic crop cannot be built at a whole scale without putting verdict buttons under v14, and the button the office shot has to lose is "Skip (SPACE)", not "See you later.", and it can be hidden at source.

## R2 findings

| R2 | Status |
|---|---|
| B1 total 75.14 | Fixed: 4.10 + 104 beats = 74.98; all 14 cuts recomputed on 4.10 + n x 0.6815 and match (10.23, 15.69, 19.09, 22.50, 25.91, 30.00, 39.54, 48.40, 51.12, 53.17, 59.30, 64.75, 70.89, 74.98). `music.start` + `beat.offset` puts the beat at film 4.10 exactly (104.4665 + 4.10 = 104.4775 + 6 beats). |
| M1 bars print unspoken text | Fixed on paper; see M2 below for the button it names and the line-2 box. |
| M2 t02b | Fixed (dropped, crops given). |
| M3 t04 card 2 | Fixed (re-take, ≥ 7.0 s, no sweep, no `osint`). |
| M4 anchors | Fixed: accept, dodge, office anchored on the voice; tolerances given and the sums hold (accept 4.09 = VS − 1.35 to VS + 2.74; dodge in = offer VS − 1.33 + L; lands 0.80 + 8.06 = 8.86; office 2.162 − bar-to-onset). Realistic against the 1.0 to 1.2 s probe latency: every case keeps the click on screen or accepts the "YOU:" bar in frame 1. |
| m1 to m9 | All fixed (m2 reworded with BE_SPRITE now ruled unset). |

## Grades (CA rubric, brief)

- **Fun 4/5.** The call is a heist in 29 s: "One second...", the page, "that reference matches our record", the stage dodge, the password read out. Still held back by the two near-identical queue cards (topic and lesson) and the 23 s narrator-free stretch.
- **Accuracy 4/5.** Lines, gates, menus, Events blocks and the impostor card all match the probe and ink. Wrong today: the topic crop, the office button, two gate figures, the music lift wording.
- **USP 5/5.** Red card, v5 and v15 in the attacker's voice, the call played from the caller's side, "The only..." closes. S2 search clean.

## Majors

**M1. The topic crop cannot exclude the claims, and at scale 2 card 1's verdict buttons are under v14 (M9).**
Location: shot table `topic` ("cropped to the 'Incoming call' label and the caller line ... the four claims, the transcript and the verdict buttons are below the crop"); Scale table "topic, list, lesson | 2".
Evidence (`d/t04/t04_service_queue_03_card1.png`, 1920 take): card 1's caller line (in its focus outline) is x850–1388, y220–258 (22 px); the claims box starts directly under it at y265 and ends y415; **card 1's buttons start at y618** (card 2's at y643, because card 1's pane sits 15 px higher with the focus outline on the caller line). A 16:9 window at scale 2 is 540 source px tall, so it cannot hold the caller line without the claims, and any window from y100 or lower down reaches y618 and shows the top of Comply/Escalate/Refuse/Ring back while v14 plays. Scale 4 (480 wide) is narrower than the 537 px caller line.
Fix: frame topic at **scale 3** (640 x 360 source): window about **x810–1450, y165–525** on card 1: "INCOMING CALL", the caller line (66 output px) and the four claims (48 px) inside, no buttons (y618), no tabs (y60–95), no tally chip (x≤778). Rewrite the row: the claims are in frame and are the stranger's claims, which is what v14 says. For a visible difference from `lesson`, frame lesson at scale 3 too, on card 2's claims box (about **x840–1480, y250–610**, Staff reference row at 48 px, buttons at y643 out) so "Staff reference QH-20719" is the biggest thing on screen and no inset is needed; topic leads on the caller line, lesson on the facts. 9:16 and 1:1 from t04b stay to be framed on its stills; the same rule applies (no button row in any topic or lesson window). Measure both windows on the re-take's stills.

**M2. The office shot's button is "Skip (SPACE)", not "1. See you later.", and the line-2 box covers Anjali's body; hide both buttons at source.**
Location: shot table `office`, "Bar mask rectangles" (Anjali bullets), Exception 1, t06 row.
Evidence (`d/anjali/probe_anjali.dry.json` and frames 03, 04): the bar and portrait are up at take 3.91–3.94 and her audio runs 4.16–9.27; frame 03 (3.94) shows the bright **"Skip [SPACE]" button at x1383–1557, y977–1033** for the whole line. "1. See you later." only replaces it after the audio ends (frame chat_c at 14.36; chat_a at 9.84 already shows it). The shot ends at onset + 3.29 (take about 7.74), so "See you later." is never in frame and "Skip" is in every frame from the bar on. The bar is translucent and her hands and trousers show through it at x1170–1560 (pixel at 1250,1040 is 30,19,15 against the band's 24,25,26 elsewhere), so the proposed line-2 box x360–1360 and a flat box on the button both paint dark patches over her.
Fix:
- t06 is a new take: add take CSS `#continue-button { visibility: hidden !important } .person-chat-choice-button { visibility: hidden !important }` (precedent: ca12 `t14_lorna_noblame.mjs:16`, ca20 `t10_zainab_wifi.mjs:31`). No button mask in any aspect.
- Line 2: measured on frame 04, line 1 glyphs x362–1290, y960–988; line 2 "Worth a second look." x362–657, y1008–1027. Mask **x352–668, y996–1038** only (12 px below line 1's descenders, entirely over the plain band left of her body), fill 24,25,26. Optional, try in the dry run: `.person-chat-dialogue-text { max-height: 45px; overflow: hidden }` (line pitch 45 px) clips line 2 at source; if the bar keeps its layout, drop the mask.
- 1:1: the check the script asks for fails. Line 1 starts at x360 and her face reaches x1447 (hair) and the glasses x1440, so no 1080 window holds both (x350–1430 clips her glasses; still `r3rev/anj_1x1_350.png`). Use the script's own fallback: 1:1 window **x800–1880, y0–1080** on her (whole figure, centred), the whole bar band masked as for the hook, the three-line caption burned (`r3rev/anj_916_11.png`, right).
- Exception 1 and the never-on-screen list: say "Skip button" for both bars; Anjali's is hidden by take CSS, Niamh's (t01, recorded) is masked.

## Minors

**m1. Hook: say how the masked band looks over Niamh, and give the 1:1 window.** Her jacket shows through the translucent bar at x1090–1645 (frame `hook_5.0.png`), so a flat x0–1920 fill makes an opaque strip across her body. That is acceptable as "an empty bar", but sample the fill from x0–340 (24,25,26) and check one still; or fill at the band's opacity. 1:1 window not stated: **x820–1900, y0–1080** (Niamh x1090–1645 inside). 9:16 window x1090–1630 checked: whole head and shoulders, the y895–960 strip carries no text at that x range.

**m2. Call window edges cut UI slivers.** Column trace at x800 on `c/probe_call_13_menu_staff.png`: status row y30–78, "ON CALL" row y80–114, avatar box y126–196, bar y354–436, menu from y450, "more choices" y612–641, hang-up y636–696, phone bottom y720. `hold` y100–640 cuts through the "ON CALL" text and the top 4 px of the hang-up button: use **y80–620**. accept, dodge, lands y180–720 leave the bottom 16 px of the avatar box as a black-edged sliver at the top: use **y197–737** (17 px of black under the phone, 34 output px), 16:9 and 1:1 alike. The payoff frame (`probe_call_21_payoff_8s.png`) puts the 4-line bar at y512–627: inside either window.

**m3. Research: "QH-20719)" fits; the x456 edge clips the pinned question.** On `c/probe_call_15_page_staff.png` Gordon's line runs x471–1049 and "QH-20719)" ends at **x899** (16 px font, 32 output px at scale 2), so `t02b_research_narrow` is not needed: mark it dropped. The pinned "And your staff reference?" starts at x453 and its box border is at x440, and the dashed speaker blocks start at x456, so a window starting at x456 shaves the "A". Use **x438–978** in 9:16 (y110–1070) and 1:1 (y180–720), and x430–1390 in 16:9 (x440 sits on the box border).

**m4. The queue shows a tally the script does not name.** Every t04 frame has "Phish stopped for the team: 0" (x512–778, y130–158) under "0 of 4 sorted". Add it to never-on-screen; `list` must start below y160 (at scale 2, window x500–1460, y165–705 holds the four rows and the empty pane) and the t04b crops must exclude it too.

**m5. Office timing note is stale.** "the bar leads her audio by 0.25 s, so it is up from about shot 1.25": with onset at shot 2.162 and bar-to-onset 0.54, the bar is up at **shot 1.62**. Give the 9:16 window: **x1065–1605, y0–960** (her whole figure; `r3rev/anj_916_11.png`, left); the y895–960 strip holds no text there, so "bar cropped" is true for the text.

**m6. Three gates disagree with the rule the script states** (gate = next cut − cue − 0.30, as the VO manifest uses). v16a + v16b: 59.30 − 53.37 − 0.30 = **5.63**, not 5.38 (the clearances paragraph already uses 59.00, i.e. 5.63); v16r's gate likewise 5.63. `only`: 70.89 − 65.75 − 0.30 = **4.84**, not 5.10 (the measured 4.752 still fits, tail 0.39 as listed). `cta` 3.59, not 3.55. The v16r-in-same-batch call stands; the swap threshold moves to 5.63.

**m7. Music: the first lift is not on the dodge menu.** With in = offer VS − 0.23 and the menu at offer VS + 4.45, the menu appears at film **34.68**; the lift at 35.45 lands 0.77 s later, 1.13 s before the click (36.58). Reword; no change to the start (CA0 ruled).

**m8. Anchor `hold`'s out-point on the `pages_open` mark, not VS + 1.43.** The probe has pages opening 1.4 to 1.5 s after the hold VS, so a fixed VS + 1.43 either shows a frame of the research window at the end of `hold` or skips up to 0.07 s. Out = the last frame before pages_open; research in at pages_open (+0 to 0.15) as written.

**m9. Anjali's bar line 1 is 30 px at scale 1 in 16:9** (`fs: 30px` in the probe), under M11/M18's "about 32". List it in Exception 1 as accepted (as it was for the hook bar before it was masked), or note that 16:9 keeps it because the 1:1 and 9:16 burn the caption.

## Checks that pass

- **Sum and grid.** 104 beats + hook 4.10 = 74.98; beats per shot add to 104; every cut on the grid (above).
- **Cast anchors against 1.0 to 1.2 s latency.** hold: click at shot 1.98 − L (0.78 to 0.98), menu up ≥ 0.32 s before the in-point by the take spec; research: in at pages_open + 0 to 0.15 for a fact click at + 3.35 to 3.50; accept: click 0.15 to 0.35 into the shot, "record." 0.13 s before the out; dodge: in ≤ offer VS − 0.20 up to L 1.13 at 1.9 s dwell; lands: both ends on VS; office: 1.62 s lead at 0.54.
- **Clearances.** Niamh end 4.02 to v1 4.30; v5 end 18.43 to hold VS 21.07; hold speech end 22.23 to v15 22.70; v15 gate end 25.61 to accept VS 27.26; payoff end 48.19 to v11a 48.60; v16b by 59.00 (at gate 5.63) to Anjali onset 61.46. No VO over a cast line or a button (after M1).
- **Captions** all at 28 or under; v16a break fixed; `.srt` cast cues carry only heard words.
- **Fit.** Call phone x760–1160 inside x690–1230 (9:16 and 1:1) and x480–1440 (16:9); menu text 16 px = 32 output px; 9:16 call at 1.125 (output 2). Research window inside the browser (x410–1510) in every aspect, no room behind. Lesson 16:9 framing (card 2) clears the buttons at y643.
- **Truth.** v14 over the impostor card; hold tag, Events blocks (both refs as shown on the still), acceptance, dodge menu (third choice clipped, as filmed), payoff gating; "One is." true (one `genuine: true`); "Ring the number on file." is Darren's wording. A muted viewer follows: name on the topic card and the Events line, the reference in the "YOU:" bar and on card 2, every narrator line captioned.
- **Take specs** are reproducible: entry flags, click timings relative to marks, hide CSS, marks list, re-take conditions per tolerance.
