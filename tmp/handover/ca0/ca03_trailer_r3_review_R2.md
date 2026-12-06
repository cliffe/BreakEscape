# ca03 trailer script r3: review R2 (sell/truth and timing together)

Reviewed: `docs/video/scripts/ca03_trailer_script_r3.md` at 577ca8ed6, against r2 (6a1b1f28a), the R1 reviews (`ca03_trailer_r2_review_sell.md`, `_timing.md`), the probe handover both passes (65e5b1c09 and 8d6b7e04d, items 1 to 6), `ca-trailer-rules.md`, `course-trailer.md`, `leila_servicedesk.ink`, scn `:300-330`, `:800-822`, and the t01 trimmed take (`~/video-takes-local/ca03/takes/t01_niamh_hook.trimmed.mkv`: frames and silencedetect at 2.8 to 4.0 s). 28 Nov 2026. Script not edited.

CA0 rulings taken as settled: greeting and v9 dropped; ring-back answer out; close keeps the lift; T7 exception (v16b on the lesson card before Anjali); lands opens on "YOU: Can you reset my password now?"; reserves for v14/v15/v16; **hold takes the spare beat (5 beats)**.

**Counts: B 1, M 4, m 9.**

Verdict: r3 fixes every R1 Major on paper and still sells. The open-book call is the trailer's spine, told in the attacker's words, and the accept beat is the proof R1 asked for. The Blocker is arithmetic: there is no spare beat, so the hold ruling takes the cut to 75.14 s. One cheap fix brings it back to 74.98 s with every cut on the grid. The Majors come from the second probe (bars printing unspoken text, t02b has no phone layout, t04 card 2 is shorter than the lesson) and from in/out points that now have no slack at all.

## Grades (CA rubric, brief)

- **Fun 4/5.** "One second...", the page, "that reference matches our record", the dodge, the password read out: a heist in 20 s. Held back by the 23 s narrator-free stretch reading as one long UI shot to a cold viewer, and by the queue half being three still cards.
- **Accuracy 4/5 after the fixes below.** Every Leila line, gate and menu matches the ink (`:150`, `:154`, `:158-160`, `:193-201`); the Events blocks match scn `:805-820`; the impostor is card 1 (scn `:306-308`). Wrong today: total length, t04 fallback windows, t02b layout, "Anjali at the spare PC", the 0.70 s office threshold.
- **USP 5/5.** Red card "Now you're the stranger", v5 and v15 are attacker imperatives, the call is played from the caller's side, and "The only..." closes it. S2 search over the script's own text: clean.

## Blocker

**B1. The hold ruling puts the cut at 75.14 s; r3's "spare beat" does not exist.**
Location: header ("0.55 s in hand"), "What had to give" ("Any one of them costs 0.68 s, so only one fits under 75"), shot table, Music.
Numbers: r3 is 4.26 + 103 beats = 74.45 s. A beat is 0.6815 s, more than the 0.55 s in hand, so hold at 5 beats gives 4.26 + 104 beats = **75.14 s**, over M10's 75 s. None of the levers fits either; every shot after the hook is at its floor (topic gate 4.95 against a 4.0 to 5.0 estimate, accept tail 0.13, dodge exact, office exact, open/red/blue/list/also/close tails at their minimums, worked below).
Fix (preferred, costs nothing on screen): shorten the hook by 0.11 s and re-phase the grid to it.
- Hook in **3.10** (was 2.99), out 7.20: 4.10 s. Checked on the take: the frame at 2.99 is already fully up (mean luma 105, same as 3.15), and Niamh's first word starts at **3.286** (silencedetect -35 dB), so the lead is 0.19 s. Niamh's speech ends at film 4.02.
- No fold into `open`: the grid starts at the hook's end. `beat.offset` **0.011**, `music.start` **104.4665** (= 104.988 - 0.5215; the post-hold cuts move +0.5215, so every music event keeps its place against them and the close lift stays exact at 70.88 vs the close cut 70.89). Check: 104.4665 + 0.011 = 104.4775 = the old beat phase (105.159) minus one beat.
- New cuts (4.10 + 104 beats = **74.98 s**):

| Shot | Beats | Start to end |
|---|---|---|
| hook | — | 0.00–4.10 |
| open | 9 | 4.10–10.23 |
| topic | 8 | 10.23–15.69 |
| red_card | 5 | 15.69–19.09 |
| hold | **5** | 19.09–22.50 |
| research | 5 | 22.50–25.91 |
| accept | 6 | 25.91–30.00 |
| dodge | 14 | 30.00–39.54 |
| lands | 13 | 39.54–48.40 |
| blue_card | 4 | 48.40–51.12 |
| list | 3 | 51.12–53.17 |
| lesson | 9 | 53.17–59.30 |
| office | 8 | 59.30–64.75 |
| also | 9 | 64.75–70.89 |
| close | 6 | 70.89–74.98 |

- Cue starts (+0.2; `only` +1.0): v1 4.30 (ends 9.41, tail **0.82**, now meets M17), v14 10.43, v5 15.89 (ends 18.43, tail 0.66), v15 22.70, v11a 48.60 (tail 0.31), v11b 51.32 (tail 0.72), v16a 53.37, only 65.75 (tail 0.38), cta 71.09 (tail 0.84).
- Clearances re-checked: Niamh end 4.02 to v1 4.30 (0.28); v5 end 18.43 to hold VS 21.07 (2.64); hold line ends 22.23 to v15 22.70 (0.47); v15 gate end 25.61 to accept VS about 27.26; payoff end (lands in + 0.80 + 7.845 = 48.19) to v11a 48.60 (0.41); v16b by 59.00, Anjali onset 59.30 + 2.04 or later. All hold.
- Hold shot: in = hold VS - **1.98**, out = VS + 1.43 (pages open), click at shot 0.88 (VS - 1.10). The question "And your staff reference?" sits in the bar from frame 1.
- Update the header length, "in hand" (0.02 s), the levers paragraph (no lever is left; a long voiced line goes to its reserve, M4), Music (`length` 74.98, lifts at 35.45 / 38.17 / drop 65.43 / lift 70.88; the drop is now 0.32 s ahead of `only` at 65.75, as before), and the clearances paragraph.

Fallback if the owner does not want the hook touched: office to 7 beats with a 0.94 s world-view lead (shot = 0.94 + 0.54 bar-to-onset + 3.29), total 74.45 s. It halves the room footage R1 asked for, so I prefer the hook trim.

## Majors

**M1. Both chat bars print an unspoken sentence, and the hook shows a Skip button (probe items 3 and 6).**
Location: hook and office rows, Exception 1 ("Hook bar"), Captions 9:16 row.
Problem: Niamh's bar shows both sentences whole from 2.91 to 9.22 s; line 1 ends "...Keeps us all on our" and "toes." is orphaned on line 2, so the heard sentence and the unheard one share line 1 and no line mask can separate them. "Skip (SPACE)" (x1383-1557, y977-1033) is on screen the whole shot. Anjali's bar (x360 y950 w1000 h90, 30 px) prints "We've had a few callers pushing for password resets this week." on line 1 and "Worth a second look." on line 2 from its first frame, plus a dim "1. See you later." button (x1380 y978). Exception 1 leaves both bars as printed in 16:9 and 1:1, so a muted viewer reads two lines nobody says, and the second Anjali line is a full sentence. M11 only tolerates the game bar as caption when it is the line; exception 1 was never put to CA0.
Fix:
- **Anjali (office): mask line 2 only**, in 16:9 and 1:1: a box in the bar's own colour over x360-1360, y995-1040 (measure line 2's box on a still), and over the "See you later." button. Line 1 is exactly the heard sentence, so the game's bar stays the caption (M11) and nothing is burned. The bar leads the audio by 0.25 s, so it is on screen from about shot 1.25 onwards; the mask must be on from the bar's first frame. 9:16: crop the bar and burn the three-line caption as r3 says.
- **Hook: mask the whole bar and the Skip button and burn sentence 1 in all three aspects**, as ca08 r3 does for Anjali ("Helpdesk's had a run of odd" [27] / "reset calls lately." [19]). The alternative (cut after the full line, audio end 8.69) makes the hook 5.6 s, over the 5.0 s cold-open limit.
- Rewrite exception 1 to say this, and put it to CA0 as a ruling (it is a mask, which ca17 r5 asked about and is still open).

**M2. t02b has no phone layout; the 9:16 and 1:1 call rows rest on it (probe item 5).**
Location: Scale table (call and research rows, "1.125 (t02b, 540 x 960 viewport, phone layout)"), Takes t02b, M18 paragraph.
Problem: at 540 x 960 the phone is the same 400 x 700 panel (x70 y20), 16 px text, 240 px of dead space below it. A 9:16 window at 1.125 on the 1920 take (540 x 960 source) already contains the 400 px phone with the same 70 px margins, so t02b adds nothing for the call shots and costs a second full call run whose latencies would differ from t02's.
Fix: **drop t02b; crop the 1920 t02 take.**
- Call shots (hold, accept, dodge, lands): 9:16 at **1.125**, window x690-1230, y0-960 (phone x760-1160 y20-720 inside): 16 px text becomes 32 output px (M18 passes). 1:1 at **2**, window 540 x 540 at x690-1230, y180-720 (bar y355-437, menu y450-598, "more choices" y612-641, phone bottom at the window's bottom edge): 32 px. 1.6875 is out (360 px is narrower than the 400 px phone).
- Research: the 1920 browser's page column is 760 px wide, wider than 540. 9:16 at 1.125 and 1:1 at 2 with the window starting at the column's left edge, **x456-996** (9:16 y110-1070; 1:1 y180-720): pinned question (y187), Events link (x680 y447) and the start of both speaker lines are inside. At 16 px the first 540 px holds about 60 to 65 characters, and "Speaker: Gordon McLeish (Quayholt, staff ref QH-20719)" is 55, so the reference should fit; "on claims automation." is cut. Check on a still that "QH-20719)" ends left of x996. If it does not, record a research-only t02b at 540 x 960 (browser 508 x 928, no dimmed room, text 14 to 16 px, which is 28 to 32 output px at 1.125: borderline M18) and use it for research in both narrow aspects.
- Remove t02b's "phone layout" and "research window narrows to 540 px" checks; the dodge reply wrap check is moot (same 356 px bar as 16:9).

**M3. t04: card 2 is held only 5.3 s in the current script, and the 23 Nov fallback cannot cover the lesson (probe item 4).**
Location: Takes t04 row ("The 23 Nov take windows ... cover every use ... lesson 6.13 s").
Problem: the 23 Nov card 2 window is 18.45-23.65 = **5.20 s**, short of the lesson's 6.13 s (9 beats); the row's claim is wrong. The 28 Nov dry run of the existing `t04_service_queue.mjs` gives card2 17.16, buttons/sweep 22.47 to 24.3: about 5.0 s of clean card after it settles, also short. Card 1 (10.53 to 17.16, 6.6 s) covers topic's 5.45 s; the list (5.51 to 10.53) covers 2.04 s.
Fix: the re-take is required, not optional: edit `t04_service_queue.mjs` to hold card 2 at least 7.0 s with **no sweep** (remove the move to the buttons at 22.47), then cut lesson from card2 + 0.5 (after the card settles). Delete the "if no re-take is done" sentence. Also drop "osint" from the script header of the take, as the probe found (the handover seed works). The lesson crop must end above the buttons (y643); the claims rows sit above them in the 960 px panel (x480-1440).

**M4. With no beat in hand, three in/out points are anchored on clicks and break if the latency is not 1.1 s.**
Location: accept, dodge and office rows; "Levers"; t06 hazards.
Problem:
- accept: in = answer click - 0.25, out = shot 4.09. At 1.1 s latency the speech ends at 3.96 (tail 0.13); at the probe's 1.2 s it ends 4.06 (tail 0.03) and "record." is clipped by the join. The "accept to 7 beats" lever is gone (B1).
- dodge: in = offer VS - 0.30, out = reply VS + 1.86; the shot is 9.54 only if reply VS is at shot 7.68, which needs the click at exactly 6.58 and a 1.10 s latency.
- office: "the shot is 8 beats only if [portrait-up to onset] is 0.70 s or less": 1.5 + 0.70 + 3.29 = 5.49 > 5.452. The limit is **0.66 s**. The probe gives bar-to-onset 0.54 s (bar 3.91, audio 4.16, onset +0.29), so it fits with 0.12 s spare if portrait-up and bar are the same frame.
Fix: anchor every cast shot on the line it carries, and let the click land where the latency puts it:
- accept: out = accept VS + 2.74 (0.13 s after "record."), in = out - 4.09 (click then falls at shot 1.35 - latency, 0.15 to 0.35, still on screen).
- dodge: out = reply VS + 1.86, in = out - 9.54; check in ≤ offer VS - 0.20 (offer speech starts at VS + 0.12) and the menu dwell before the click ≥ 1.7 s. Take spec: click the conference reply 1.9 s after the menu appears, so a slow latency eats the lead, not the reading time.
- office: out = onset + 3.29 (clip 3.58, 0.14 s after the s1 end at 3.44 and 0.34 s before s2 at 3.92, -30 dB probe); in = out - 5.452; the world-view lead is whatever is left (1.62 s at 0.54 bar-to-onset). Replace "0.70 or less" with this.

## Minors

**m1. The muted viewer does follow who the caller is, but only through two text glimpses.** With the greeting gone, the name is on the topic card's caller line ("Gordon McLeish, Claims (calling from a mobile)", 10.23-15.69) and on the Events line the cursor picks ("Speaker: Gordon McLeish ..."), with v5 "the locked-out manager" between them and v11a confirming later. That holds. Keep "Gordon McLeish" inside every research crop (M2's x456 window does) and keep the topic crop on the caller line, as r3 says. No change otherwise.

**m2. "Anjali at the spare PC" is the t05 defend state, not t06's.** t06 uses t01's flags (`kit_defend_done`, `kit_attack_done`); the probe's world frame shows a partial room (top cut off), Anjali and Darren overlapping at x960 y550, and a "..." icon over the NPC behind her. Reword the row ("Anjali in the room") and add to t06: camera framing on the room (not cut off), Anjali clear of Darren, the "..." icon hidden or out of crop, `BE_SPRITE` set.

**m3. t01b does not exist.** The scale table says "1.125 on t01b / t06b (540 x 960 viewport)"; t01 is VALID at 1920. Crop it: 9:16 at 1.125, window x1090-1630, y0-960 on Niamh's portrait (x1090-1640; 10 px of her right edge clipped), with the bar strip (y895-960) under the M1 mask and the burned caption. Or record t01b and mark it NEW.

**m4. Tails under 0.8 s on the new lines will need accepting, and line 83 is stale.** "Re-time after voicing, giving freed time first to hold (5 beats)" no longer applies: hold has the beat, and M17 can only shorten now. v14 tails 0.26 to 1.26, v15 0.6 to 1.1, v16b 0.5 to 1.0. State: a voiced line swaps to its reserve if its tail is under 0.3; tails 0.3 to 0.8 are accepted and listed (as v5, v11a, `only` are).

**m5. v16a + v16b will probably need v16r.** The estimate (3.4 + 0.25 + 2.3 = 5.95 at the top, 5.35 mid) sits at or over the 5.38 gate. Voice v16r in the same batch as v16a/b so the swap does not cost a round.

**m6. v16a caption break splits "find these".** "One is. Anyone could find" / "these online." Use "One is. Anyone could" [20] / "find these online." [18].

**m7. Hold take spec is stale.** "staff hold click 0.2 s after the shot opens" becomes 0.88 s (B1). Spec: click "One second..." at least 1.2 s after the menu appears, so the 0.88 s dwell is all menu and the question's audio is long over at the in-point.

**m8. Call windows disagree.** The scale table gives one 960 x 540 window for hold/accept/dodge/lands at y100-640; the paragraph below says the accept, dodge and lands windows "start at y340". Give each shot its own window: hold y100-640 (header name and small avatar in the top third); accept, dodge, lands y180-720 (drops the avatar and most of the hidden y204-345 gap, keeps bar, menu and cue, ends at the phone's bottom so no black under it).

**m9. Ruled items still read as open.** Owner questions 1 and 2 and exception 4's "For CA0: accept, or move v16b..." are settled (ring-back out; T7 exception accepted). Mark them ruled. Probe item 4's t05 step-away panel (no panel in the dry frame): no r3 shot uses it (t05 is only the fallback room lead-in), so nothing to change; say so in the t05 row.

## Checks that pass

- **Sums.** r3 as written: 4.21 + 6.18 + 94 beats = 74.45 s; every cut on 4.26 + n x 0.6815 (checked all 14). Beats add to 103.
- **Captions.** Every line counted at 28 or under (v14 26/23, v15 27, v16a 25/13, v16b 24, cards 21-23, chips 21-22, burned 17-27).
- **Cast cuts in gaps.** Payoff out VS + 8.06 (0.21 after "forty-one,", 0.34 before "and"); reply 1.86 (0.16 each side of 1.70-2.015); hook out 7.20 (0.077 after, 0.10 before "Keeps"); Anjali 3.58 (above). The debrief panel opens at VS + 10.28, far past the payoff cut.
- **Reading times.** Hold menu 0.88 s on a two-word choice (B1); research page about 2.4 s with the cursor resting 1.35 s on Gordon's line; accept: the number is in the bar about 1.1 s; dodge: 1.83 s of menu, then the pick in the bar about 1 s (2.9 s on the reply in all); lands: the "YOU:" bar for about 0.75 s in frame (CA0 ruled).
- **Fit at 1920 x 1080.** Call window x480-1440 holds the phone (x760-1160); research window x440-1400, y180-720 holds the pinned question (y187), link (y447), both speaker lines (y553, y605) and the page column (x456-1216), all inside the browser (x410-1510), so no room shows; 16 px text at scale 2 = 32 px. Lesson inset label "STAFF REFERENCE" 15 characters, scale 2.
- **Truth.** v14 over the impostor card (scn `:306-308`); hold tag `# lookup:staffId|And your staff reference?` (`:154`); answer choice gated on the filled blank (`:160`); dodge menu as probed (`:193`, `:195`, `:201`, third clipped); "Can you reset my password now?" after the stage reply (`:199`); Events blocks verbatim (scn `:808-819`); Anjali's line and render (41589-byte attack-dir file played, probe 6).
- **S/T/W.** S1 (no shot over 4 s without a voice), S2, S4 (one "The only"), S5 (three chips, none the lesson), S7, T1, T2 (one lesson, v16a/b), T3, T4 (staff reference looked up, then on the defend card), T6, T7 (exception ruled), T8, T9 (research 3.41 s), M9 (no VO over cast or buttons), W1-W3.
