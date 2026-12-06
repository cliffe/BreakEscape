# ca11 trailer script r3: review R2 (delta), sell/truth and timing

Script: `docs/video/scripts/ca11_trailer_script_r3.md` (7f033e75d), against r2, the two R1 reviews (`ca11_trailer_r2_review_sell.md`, `ca11_trailer_r2_review_timing.md`), the probe handover and its outputs (`scratchpad/ca11-probe/np`, `np2`, `inbox2` marks and screenshots), `ca-trailer-rules.md`, `course-trailer.md`, `ca_final5_vo_manifest.md` / `ca_final5_vo_measured.json`, and `scenarios/ca11_misdirected_data/scenario.json.erb`.

Treated as settled (CA0): ATTACKER seat; hook "That Monday email was mine."; printout out; six inbox items; all R1 sell line changes and chips; the R1 timing fixes; the four r3 exceptions (hook cut 0.13 s off-grid, both Yusuf bubbles hidden with burned captions, v1 0.49 s tail, no tagline).

**Counts: 0 B, 2 M, 8 m.**

Answer to the open items: **column 11 in the narrowed panel blocks the `t03n_narrow` take as written** (the arithmetic is in M1; the fix needs no new take). **`landed_top` only needs the dry run** (m4).

## R1 status

### Sell and truth (R1: 0 B, 2 M, 7 m)

| R1 | Finding | r3 | Status |
|---|---|---|---|
| M1 | v8 named the screen | v8 "Now you know what that file's worth." | Resolved |
| M2 | v9 "He's" pointed at Yusuf | v9 "Sam says he's deleted it. Still tell anyone?" | Resolved |
| m1 | v6 reserve "is yours" overstated | reserve "Three details. Her pay is redirected." | Resolved |
| m2 | v10 never said the email was fake | v10 "Her real details. A fake sender." | Resolved; the insets follow the two halves (Priya line 0.4 to 1.7 s, From line after) |
| m3 | five lines one shape | v5 is one clause, v8 one clause, v9 fragment second | Resolved |
| m4 | weak v7 and v11 reserves | "Then take the sender's desk."; "...officer today." | Resolved |
| m5 | TRAINING ROOM chip | CARRHOLME SERVICES [18] | Resolved |
| m6 | chip leaned on the lesson | "Same name, wrong address" [24], cited | Resolved |
| m7 | "3 calls left" | "Calls left: 3" in the shot table and hazards | Resolved |

### Timing (R1: 1 B, 4 M, 7 m)

| R1 | Finding | r3 | Status |
|---|---|---|---|
| B1 | notepad framing could not run, M18 text size | 16:9 at 1 whole bezel; insets at 2 with 540 px source rects; narrow take for 9:16 and 1:1 | Resolved for 16:9. The 9:16 and 1:1 route through `t03n_narrow` cannot hold column 11: **new M1** |
| M1 | body taller than the frame, focus moves the scroll | scroll plan per beat, measured 152 bottom, `scroll_set` marks | Resolved; `landed_top` wording to settle (m4) |
| M2 | close stage 2 overloaded, cta tail 0.35 | chips on stage 1, split 6.59 (10 beats), plate alone 4.05 s, explicit `ca.timing`, cta tail 0.805 | Resolved |
| M3 | land payoff tight, blue card long | `landed` at 2.4 s or earlier; land 5.274 s; blue card 3.955 s | Resolved |
| M4 | caption breaks inside phrases | all eight re-broken | Resolved except v8 (m7) |
| C1 | cast cut points | hook 2.30, end two cues 0.20–4.10 and 4.10–cut, end and principle one clip | Resolved |
| C2 | accepted tails list | Exceptions 3 lists v1 and Yusuf's end | Resolved; extend it after voicing (m1) |
| m1 | v2 tail | red card 3.296 s, tail about 1.0 | Resolved |
| m2 | v7 cue in the join | cue 35.73 after the join end 35.66 | Resolved |
| m3 | v7 pace | pace note and pace reserve | Resolved |
| m4 | beat grid | grid stated, every cut checked (below) | Resolved |
| m5 | t06b cap 560 | 520 | Resolved |
| m6 | key caption, inset, chip at once | inset unlabelled from 0.6 s; the caption now says other words than the inset | Resolved; 16:9 inset redundancy is new m5 |
| m7 | six or seven rows | six, measured | Resolved |

## Major

### M1. `t03n_narrow` cannot show column 11, so the 9:16 and 1:1 land swap fails; crop `t03n` instead

- **Where:** Framing table, notepad row (9:16 and 1:1); "Both notepad takes also carry..." paragraph; Takes, `t03n_narrow`.
- **Problem:** the probe boxes give the margins: container 1180, `.smk-root` 1116 (32 px a side), `.smk-layout` and `.smk-sheet-wrap` 1088 (14 px a side), table 1084. Capping the container at 1060 leaves about 968 px for a 1084 px table: 116 px short. Home postcode (x 1403–1500, 97 px) is wholly hidden behind `overflow-x`, plus about 19 px of Next-of-kin. Even if the cap landed on `.smk-root` instead, 52 px is still missing. Cell padding is about 5 px a side (Hours: 54 px column for a 44 px word), so taking it all out saves about 110 px, which is still short and leaves the text touching the borders. The script's last fallback, `scrollLeft`, slides the Name column (x 418–530) out of view, so Priya Nair's row loses its name in the shots where the viewer has to follow her. The land shot clicks `cell-postcode`, and the call log names Home postcode, so this column is the one that has to be in view. The dry run can only confirm the failure.
- **Fix:** drop `t03n_narrow` and take 9:16 and 1:1 from `t03n` itself with an off-centre 1080 px window, **x 412–1492** (centre 952), full height. From the probe frames, every glyph sits inside it: the title "The notepad" from x 413, the goal line from x 417, the Name cells from x 424, the postcode cells' text ending by about x 1477, and the pad box's right border at x 1490. It drops the bezel sides, the table's right border and half of the close X. 9:16 at 0.5625 and 1:1 at 1 both show 1080 source px, so the same window serves both. Keep the 520 px wrap caps on the landed paragraph and "What Payroll asked" (they keep `landed_box` at 540 px or less). Add a still at each aspect and each notepad beat to the pre-render checks. The take count drops by one.

### M2. `t09` is 0.7 s too short for the one 10.55 s clip, and Yusuf's stillness is measured only to +8 s

- **Where:** Takes, `t09_yusuf_finished` ("hold 12 s"); shot table, end and principle ("measured 8 s, no cooler walk").
- **Problem:** in = `audio_start` − 0.20 = write + 2.15 s; one clip of 5.274 + 5.273 = 10.547 s ends at write + 12.70 s. The take stops at write + 12.0, so the principle shot runs out about 0.7 s before its cut. The probe watched him for 8.0 s after the write. The shot needs him seated to +12.7 s, and `t01b` notes that his thirst sends him to the cooler about 30 s after load. `t09` carries no load-time limit.
- **Fix:** hold 14 s after the write. Do the write within 10 s of load (as `t01b` does within 15). Add `yusuf_pos` marks at +8, +10 and +12.7, and set the out point from the last mark that shows him seated. If he stands before +12.7, cut the principle from `t08_yusuf_cooler` as the script's fallback already allows.

## Minor

### m1. Stop and question lines are planned at 0.42 s a word; the measured analogues run 0.44 to 0.54, and v5 has no reserve

- **Where:** VO table and the Pace paragraph ("Every plain line has at least 0.4 s of slack...", "only v1b and v11 carry real insurance reserves").
- **Problem:** measured Sulafat lines with an internal stop run longer than plain ones: "Set five calls, then see what held." 7 words 3.072 s; "Write an invoice email. Hide a line." 3.288; "The stronger signal wins. You sign in." 3.336; ca17 v9 "Not sure it's allowed? Ask first." 2.520 on take 2 and 3.216 on take 1 (0.54 a word). Colon definitions: ca12 v20 8 words 4.080, ca17 v1c 9 words 3.792. Predicted ranges against the r3 gates:

| Line | Words, stops | Script est. | Predicted (analogue) | Gate | Worst slack | Worst tail to cut |
|---|---|---|---|---|---|---|
| v1b | 8, colon | 4.56 | 3.8–4.4 | 5.43 | 1.03 | 1.33 |
| v2 | 4, comma | 2.10 | 2.0–2.2 | 2.80 | 0.60 | 0.90 |
| v4 | 6, stop | 2.52 | 2.5–3.2 | 3.46 | 0.26 | 0.56 |
| v5 | 7, comma | 2.94 | 2.9–3.4 | 3.45 | **0.05** | **0.35** |
| v6 | 7, stop | 2.94 | 3.0–3.4 | 3.98 | 0.58 | 0.88 |
| v9 | 8, stop + question | 3.36 | 3.4–4.3 | 4.47 | 0.17 | 0.47 |
| v10 | 6, stop | 2.52 | 2.6–3.2 | 3.36 | 0.16 | 0.46 |
| v11 | 8, none, 13 syllables | 3.36 | 3.2–3.8 | 4.67 | 0.87 | 1.17 |

Every line still fits its gate at the slow end, but v5 comes within 0.05 s, and M4 wants a reserve written for any line at risk. v3, v7 and v8 (no stops) are as the script says.
- **Fix:** plan stop and question lines at 0.47 s a word in the Est. column (v4 2.82, v5 3.29, v6 3.29, v9 3.76, v10 2.82). Write reserves for v5 "Miss one, they tell you which." (6 words, about 2.8) and v9 "Sam says it's gone. Still tell anyone?" (7 words, about 3.3). Replace the "at least 0.4 s of slack" sentence with the table's worst case. After voicing, add any tail under 0.8 s to Exceptions 3 (M17).

### m2. The panel moves inside the pad shot, so a fixed `pad_box` inset jitters

- **Where:** pad shot (inset at 2 on `pad_box` from 0.9 s "as the list fills"); land shot (the swap).
- **Problem:** the bezel is centred vertically and grows as the pad fills. The probe recorded `.smk-root` at y 153 (first screen, h 774), y 113 (four jotted, h 854) and y 52 (after call 1, h 976). That is about 10 px up for each pad line, 20 output px inside a 2× inset, and the rect is taken at one mark. During the swap, un-jotting Rate removes a pad line. If the pad has no min-height, `scrollHeight` drops about 28 px and `scrollTop` clamps from 152 to about 124, so the sheet slides down between `swap_off` and `swap_on`.
- **Fix:** add a third take-page style: pin the bezel's top at y 20 from the first screen (for example `.minigame-container { align-items: flex-start; padding-top: 20px }`), so the panel grows downwards and nothing above the pad moves. The probe shows the bezel reaching y 20 after call 1 anyway. In 16:9 the empty band falls at the foot, under the caption. Record `scroll_set` with `scrollTop` at `swap_off` and `swap_on` in the dry run. If it clamps, accept it (the game's own scroll, no inset on the sheet then) and note it.

### m3. Inset boxes must be the text, not the elements; `log1_box` is taller than the 9:16 band

- **Where:** Framing ("source rectangle of 540 px wide or less"); marks `goal_box`, `pad_box`, `log1_box`.
- **Problem:** the elements behind these marks are 1060 to 1088 px wide (`.smk-goal` 1088, pad and `.smk-log` 1060). A mark that stores the element's rect breaks the 540 rule. The text itself is short: goal about 280 px, pad lines under 200, the longest log line ("Give me a second, I haven't got it to hand.") about 310. In 9:16 the 1080-tall source is letterboxed in a 1920 frame, so the band above the panel is 420 px. The whole call-1 log (h 222) is 444 output px at 2, which overlaps the panel's title bar by about 24 px.
- **Fix:** define each box as a 540 px wide rect starting at the text's left edge (x 425–965 for pad and log, x 412–952 for the goal line), with the height from the mark. In 9:16 either let `log1` overlap the title bar (no text lost), or crop it to "Home postcode? / Give me a second, I haven't got it to hand. / Ring back when you have." (3 lines, about 160 output px). The stall is the point of v5.

### m4. Caption and inset placement contradict on call and land; `landed_top` has two meanings

- **Where:** "Caption footprint" paragraph; shot table, land ("scrollTop set to `landed_top` so the landed paragraph sits mid-frame"); scroll plan ("`landed_top` (the bottom value `ring()` lands on)").
- **Problem:** call and land get `voPos: "top"`, yet the same paragraph puts each inset "above the caption footprint (the lowest 26%)". With the caption at the top, the band to avoid is the top one. `landed_top` is defined as the bottom value, which `ring()` already sets (no write needed). At the bottom the landed paragraph sits at about y 800–840 (probe 09), the top of the lowest 26%, which is not mid-frame. A mid-frame position needs a smaller value. Nothing here blocks capture: the inset carries the paragraph wherever the panel sits.
- **Fix:** `landed_top` = the bottom value, read in the dry run (no extra scroll write; delete "mid-frame"). Start the `landed_box` inset from the `scroll_set` mark after ring 2 (the shot table gives no start time). State the inset's place per aspect for call and land: 16:9 caption top, inset in the y 320–800 band; 9:16 inset above the panel; 1:1 inset over the sheet area, with the caption at the foot as normal.

### m5. 16:9 key and fake are already at scale 2, so their insets repeat the text at the same size

- **Where:** shot table, key (`line_tell_anyone_box`) and fake (`priya_line_box`, `from_box`); framing row "key, fake: `t06` at 2".
- **Problem:** at scale 2 the card's 16 px text is already 32 output px, so a 2× inset is a second copy of the line beside the first. The 1:1 (`t06b` at 2) is the same. Only 9:16 (`t06b` at 1.125, 18 px) needs them. In `t06` the tell-anyone sentence wraps mid-paragraph ("...by mistake too. Since it's gone, do we still / need to tell anyone?"), so its union box is the full 563 px body width and takes in the previous sentence.
- **Fix:** insets on key and fake in 9:16 only. In 16:9 and 1:1 the scale-2 framing carries the line. Measure `line_tell_anyone_box` in `t06b` from `getClientRects()` of the sentence's range and record its width (at most 540).

### m6. Take actions are written as holds, not as the times the cuts need

- **Where:** Takes, `t03n` and `t06` action lists.
- **Problem:** adjacent shots from one take are contiguous, so each action has to happen at a fixed offset from the previous mark. As written:
  - pad to call: `ring_1` must be at `row_pick` + 3.955. The take does "jot ×4 about 0.6 s apart; hold 1 s; Ring" (probe: first jot 0.81 s after the pick, so jot 4 at about +2.63, then the hold, then travel), which gives +3.9 to +4.2.
  - call to land: `swap_off` must be at `ring_1` + 3.955. "Set scrollTop; hold 4 s" plus travel gives +4.1 to +4.5, which pushes the swap, ring 2 and `landed` late against the 2.4 s mark.
  - key to fake: `click_0935` must be at `click_0852` + 5.274. "Hold 5.3 s" plus travel gives 5.5 to 5.8, a cursor jump at scale 2.
  - list: needs 4.814 s of list before `click_0852`. "Hold 4.5 s" is short unless the in point slides into the pre-roll.
  - land: the flip join (0.40–0.53 s) needs clean land frames after the out point. "Hold 3.5 s" after `landed_top`, then "See what happened", leaves about 0.6 s of handle at best.
- **Fix:** write both take scripts as timelines of wait-until times from the shot table: ring 1 at `row_pick` + 3.955; `swap_off` at `ring_1` + 3.955 (travel starts earlier); `click_0935` at `click_0852` + 5.274; list hold 5.0 s; hold 4.2 s after `landed` before "See what happened". Each mark then sits where the edit cuts.

### m7. v8 caption breaks inside the clause

- **Where:** Burned captions, v8 "Now you know what [17] / that file's worth." [18].
- **Problem:** "what that file's worth" is one clause, and the break separates its first word from the rest (M5).
- **Fix:** "Now you know [12] / what that file's worth." [23].

### m8. `t06` pre-roll may also fire the Monday bark

- **Where:** Takes, `t06` pre-roll ("wait for Yusuf's 'Whitaker and Whitlow' bark ... `bark_end`").
- **Problem:** the hook's mapping (`scenario.json.erb:742-746`, `stage === 'defend'`, onceOnly) fires on the first state write that carries `stage: 'defend'`. The `--set` entry state has no `stage`, so if the kiosk writes it at Start, both Yusuf barks are queued or overlap. The edit mutes the take under list, key and fake, and the room is not in frame, so only the pre-roll length is at stake.
- **Fix:** in the dry run, log every `/tts` response and bubble after Start. Set `bark_end` from the last bark to finish.

## Checked, no finding

- **Lines together (sell):** read in order, v1b to v11 move from the stranger's seat (v2 to v6, three imperatives or attacker-voiced lines, S2) to the desk that sent the file (v7, v8), then the question (v9), the evidence that deleting was not the end (v10, the file already in use), Yusuf's answer and the principle (v11). The fake shot between the question and the answer is the reason "It isn't" holds, so T7's loop closes. "Now you know what that file's worth." is the one line that joins the halves, and it lands on Yusuf's row. "Details" occurs four times (v1b, v4, v6, v10). That is the thread's own word and does not read as filler.
- **Truth:** v3 is the goal line word for word (`sheet-marker-defaults.js:32`); v4 padSize 4; v5 the stall and "Ring back when you have." plus the pad note "you'll hear what they asked for"; v6 `landedLine` (`:487`, "Three columns out of eleven"; booked for Friday, so "comes to you" holds); v7 `flipPlay.landed` (`:459`); v8 concept panel (`:456`); v9 the 08:52 subject and body; v10 `e11_payroll_lookalike` with the look-alike domain; v11 `habitLine` (`:449`) and the `defendIntro` gloss of DPO (`:447`). Yusuf's lines: `:742-746` and `:761-766`. No other mapping fires on `kit_defend_done` with a bark (`:597` sets it, `:626` and `:783` are a step-away flag and a kiosk observation), so the principle shot carries no second voice.
- **Chips:** CARRHOLME SERVICES [18], HOLLINSBROOK HOUSE [18], CARE LAUNDRY DESK [17]; "Also inside" 23, 24, 19, each cited (`:221`, `:423-437`, defaults `DEFAULT_SENDER`); none repeats the DPO lesson; none in `vo[]`.
- **Beat grid:** beat k = 0.19 + 0.6592k checked for every cut: k12 8.100, k21 14.033, k26 17.329, k33 21.944, k39 25.899, k45 29.854, k53 35.128, k59 39.083, k66 43.697, k74 48.971, k80 52.926, k88 58.200, k96 63.473, all within 1 ms. Split k106 is 70.065; the script's 6.59 split puts it at 70.063 (2 ms, under a frame). The film ends at 74.113, 0.09 s past k112. That is an end, not a cut, and it holds the cta tail at 0.805.
- **Total 74.11 s:** the sum checks (2.30 + 5.80 + 5.933 + 3.296 + 4.615 + 3.955 + 3.955 + 5.274 + 3.955 + 4.614 + 5.274 + 3.955 + 5.274 + 5.273 + 10.64 = 74.113). Inside 70 to 75. Hook 2.30.
- **Close:** text at 0.8, `only` cue at +1.0 (64.47), ends 69.22, 0.84 s to the split (ca17 r6 had 0.55, ca07 1.41); chips readable while the line plays. Stage 2: cta 70.26 to 73.31, tail 0.805. `onCard: "hide"` on both. Explicit `ca.timing` given. Stills at both stages in three aspects are listed.
- **Cast clearances:** hook sentence 1 ends 1.99 in the shot, cut 2.30 (0.31), sentence 2 would start 2.70; v1 at 2.50. End: v10 ends by 52.47 at its slowest predicted read, Yusuf starts 53.126 (0.66 clear); Yusuf ends 57.476, v11 at 58.50 (1.02). Cue 2 "It isn't." 57.03 to 58.20, word at 57.10 to 57.48.
- **Room framing:** 16:9 at 2 (960 x 540), 9:16 at 1.125 (540 x 960), 1:1 at 2 (540 x 540), Yusuf at (684, 520) inside all three. All are whole-number output scales.
- **16:9 notepad at 1** (whole bezel, 1176 x 838 then 1040) and **list at 1** with the first-row inset at 2 (285 x 52, fits). Key and fake windows at 2 (x 480–1440, y 170–710) hold the subject, From line and body and exclude the tally (y 113–160) and the hidden verb row.
- **Probe screens agree with the scroll plan:** at `scrollTop` 152 after call 1, Priya's row is at y 158, Rate at x 705 and Home postcode at x 1450, Ring Payroll at y 697, and the whole call 1 log at y 780–1002 (np2 frame 02).
- **Captions:** every line counted at 28 or under. Breaks fall between phrases except v8 (m7). Card titles 25 and 28.
- **Not on screen:** tallies, team badge, verdicts, debrief. "Calls left" and "Jotted" are resource counts. No "Break Escape" string in any captured kiosk text.
