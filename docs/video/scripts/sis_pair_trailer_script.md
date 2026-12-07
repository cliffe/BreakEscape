# Critical Cases pair trailer script (sis01 Northgate General: Code Black + sis02 Albion Battery Hall: Code Red)

Status: ROUND 2 AMENDMENTS BELOW (authoritative where they differ from the round 1 table). Round 1 (7 Dec 2026), drafted by the orchestrator from the two single-case scripts (`sis01_trailer_script.md`, `sis02_trailer_script.md`, both already through one Opus and one Sonnet round) and the recipe `docs/video/recipes/critical-cases-trailer.md`. Owner request (7 Dec): ONE trailer covering both cases together. Not voiced (no VO), no takes yet. Length **1929 frames at 30 fps = 64.30 s** (cap 65 s). Brand: "Incident Simulations: Critical Cases" only; never SAFETYNET, HaX, ENTROPY, Cyber Aware or "Break Escape". Theme code: `tools/video/remotion/src/cc.tsx` (cc_open, cc card, cc_close; owner's picks A and C already built). Cast lines only, all cached and already measured in the two single-case scripts; the windows below are copied from them and are re-checked against the take marks at the edit stage.

## The idea (why these two together)

The pair is a contrast in what the screens tell you. In the hospital the attack is loud: the monitoring is dead and a ransom note sits where six patients' hearts should be. In the battery hall the attack is quiet: every reading is normal, and that is the problem. Both leave one person on the floor who has to make a call with the wrong information, and both cases hand the player a rule that shapes the call (two signatures; an emergency shutdown anyone may press). The cards use the two cases' own words and alternate the case accent (clinical teal for Northgate General, hazard amber for Albion Battery Hall) so the viewer always knows which site they are in.

The turn card "Screens Dark. / Screens Fine." names the contrast once. Nothing else in the cut explains it.

## Shot table

All durations are whole frames at 30 fps. Cards are 50 frames. Join: "cut", "dissolve" (8 f pixel dissolve inside the incoming shot's first 8 f, no extra length) or "glitch" (hook to title only). Cast windows: in = speech start minus 0.2 s, out = speech end plus 0.15 s (0.30 s lead after a card). Every cut sits in a measured silence or a sentence break.

| Frames | Time (s) | Dur | Shot | Join | Picture | Cast line (key, window) | Caption and overlay |
|---|---|---|---|---|---|---|---|
| 0–74 | 0.00–2.47 | 74 | hook_a | cut | sis01 t01_cutscene · Sarah Mitchell in the portrait view on Ward 7, cutscene line 5, bar cropped | Sarah 024fc8, one continuous window 0.21 to 8.01 (hook_a and ransom share it); shot ends at clip 2.69 (gap before "a ransom note"): "That screen behind me's been showing" | "That screen behind me's been showing" · plate "Sarah Mitchell, charge nurse" and place tag "Northgate General" frames 0–45 |
| 74–234 | 2.47–7.80 | 160 | ransom | cut (audio runs on) | sis01 t02_ransom_station · headline, £1,200,000 and the countdown only; group name, wallet and onion address cropped or mosaicked in every aspect | same window: "…a ransom note since half ten last night. It should be showing six patients' hearts." (break clip 4.95–5.40) | "a ransom note since half ten last night." then "It should be showing / six patients' hearts." |
| 234–354 | 7.80–11.80 | 120 | hook_b | cut | sis02 t01_h2_chat · Helen Marsh, portrait view, bar and choices cropped, 0–2.0 s (60 f); cut to t02_hall_alarm · Hall 1 racks pulsing red, 2.0–4.0 s (60 f). Picture cuts, audio runs on | Helen 46aae3, window 0.04 to 4.04 (ends in the 3.752–4.112 break): "Hydrogen's at one per cent of the air in there. It burns at four." | "Hydrogen's at one per cent / of the air in there." then "It burns at four." · plate "Helen Marsh, control room engineer" and place tag "Albion Battery Hall" frames 0–45 |
| 354–474 | 11.80–15.80 | 120 | title | glitch | cc_open: series logo "Incident Simulations / Critical Cases" (60 f), then the two case names "Code Black" and "Code Red" (60 f) | — (music: CutScene) | — |
| 474–591 | 15.80–19.70 | 117 | ahmed | dissolve | sis01 t01_cutscene · Sarah, cutscene line 7 | Sarah 7ddd76, one continuous window 0.03 to 7.363 (ahmed and bed4 share it); ends at clip 3.93 (break 3.73–4.24): "Mr Ahmed in Bed 4 is two days after heart surgery." | "Mr Ahmed in Bed 4 is two days / after heart surgery." |
| 591–694 | 19.70–23.13 | 103 | bed4 | cut | sis01 t03_bed4_monitor · HR 47, SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE"; bark bubble hidden, bark muted | same window, clip 3.93 to 7.363: "He should be on continuous monitoring. He isn't." | "He should be on / continuous monitoring." then "He isn't." |
| 694–841 | 23.13–28.03 | 147 | normal | cut | sis02 t04_hmi_status · SCADA live status, 28.0 C on all four racks, all green, 0–2.70 s (81 f); cut inside the break to t05_cutscene Helen portrait, bar cropped, 2.70–4.90 s (66 f) | Helen 947018, window 3.756 to 8.656 (break 6.249–6.747): "Every reading on that screen's normal. Too normal for a night on charge." | "Every reading on that screen's normal." then "Too normal for a night on charge." |
| 841–891 | 28.03–29.70 | 50 | card_a | dissolve | card "Screens Dark. / Screens Fine." (accent: teal line one, amber line two if the card allows, else cream). **Music: CutScene to Noir here, on the dissolve** | — | — |
| 891–966 | 29.70–32.20 | 75 | montage_a | dissolve | sis01 · patient records terminal "SYSTEM UNAVAILABLE" 25 f; infusion pump keypad and entry row only, two non-answer digits, nothing confirmed 25 f; security alert list scrolling from the noise rows, CRIT and HIGH rows out of frame 25 f | — (shot audio -6 dB) | labels, 25 f each: "Patient records", "Infusion pump", "Security alerts" |
| 966–1041 | 32.20–34.70 | 75 | montage_b | cut | sis02 · incident response folder header 15 f; network diagram levels, attack-path panel hidden 20 f; access log filter table, chips typing values that are not the answer, anomalous row and SESSION DETAIL hidden 25 f; jump server rack 15 f | — (shot audio -6 dB) | labels: "Incident folder", "Network map", "Access log", "Jump server" |
| 1041–1091 | 34.70–36.37 | 50 | card_b | dissolve | card "Two / Signatures" (teal) | — | — |
| 1091–1147 | 36.37–38.23 | 56 | ravi | cut | sis01 t05_ravi_line · Ravi Anand, third choice, bar and choice list cropped | Ravi e1d540 sentence 1, window 0.06 to 1.927: "I can't sign that alone." | "I can't sign that alone." · plate "Ravi Anand, IT Security" frames 0–30 |
| 1147–1197 | 38.23–39.90 | 50 | card_c | dissolve | card "Emergency / Shutdown" (amber) | — | — |
| 1197–1278 | 39.90–42.60 | 81 | mechanic | dissolve | sis02 t09_esd_station · the hall-door ESD station, guard clicked open at 0.3 s, button not pressed | Helen 849f3b, window 4.684 to 7.384 (lead 0.30): "Anybody can press one. Nobody needs to ask." | "Anybody can press one." then "Nobody needs to ask." |
| 1278–1416 | 42.60–47.20 | 138 | side_a | cut | sis02 t10_shutdown_chat · Helen, hub "Should we shut Hall 1 down now?", bar and choices cropped, 0–2.93 s (88 f); cut inside the 2.977–3.297 pause to t11_control_grid · Facility Status Board 2.93–4.60 s (50 f) | Helen 6b0a5b, window 0.19 to 4.79: "If I'm wrong, that's half the site off the grid and a penalty every hour." | "If I'm wrong, that's half the site off the grid" then "and a penalty every hour." |
| 1416–1524 | 47.20–50.80 | 108 | side_b | cut | sis02 t07_hall_walk · Hall 1 racks, quiet, a static whole-pixel framing on one rack row (no push-in: owner rule) | same clip, window 5.175 to 8.775: "If I'm right and we wait, we lose the hall." | "If I'm right and we wait," then "we lose the hall." |
| 1524–1574 | 50.80–52.47 | 50 | card_d | dissolve | card "The Clock / Is Running" (accent amber) | — | — |
| 1574–1673 | 52.47–55.77 | 99 | crescendo | dissolve | accelerating, 60 f then 39 f, alternating the two cases: sis01 HUD timer "ICO 72-HOUR DEADLINE" (seed `bed4_escalated`) 15 f; sis02 ESD guard flipping open 15 f; sis01 command board 8 f; sis02 H2 gas monitor readout 7 f; sis01 drug library checker title, status bar and rows 1 to 5 only, 8 f; sis02 alarm panel H2 GAS lamp 7 f; then 6 cuts of 4 f and 5 of 3 f (39 f): sis01 Bed 4 monitor, pump keypad, IT office door badge tap, Amy Clarke, Mrs Kowalski; sis02 network levels, hall racks pulsing, jump server, filing cabinet lock, Facility Status Board, Helen's face | — (shot audio -10 dB) | none |
| 1673–1789 | 55.77–59.63 | 116 | end_wide + end_close | cut | sis01 t01_cutscene · Sarah, cutscene line 9, wide 77 f; cut inside the pause (clip 2.41–2.79, cut at 2.587) to a UI-free integer 3x close-up of the same take 39 f | Sarah 498a90, one continuous window 0.02 to 3.887: "Whatever you decide up there lands down here." | "Whatever you decide up there / lands down here." |
| 1789–1929 | 59.63–64.30 | 140 | close | dissolve | cc_close: "Northgate General: Code Black" and "Albion Battery Hall: Code Red" (two lines), "Incident Simulations: Critical Cases", "Play now on Hacktivity.co.uk" | — | — |

Total check: 74 + 160 + 120 + 120 + 117 + 103 + 147 + 50 + 75 + 75 + 50 + 56 + 50 + 81 + 138 + 108 + 50 + 99 + 116 + 140 = **1929** = 64.30 s (script-verified when the edit list is built; the lint checks it again). Montage A 25 + 25 + 25; montage B 15 + 20 + 25 + 15. Crescendo 15 + 15 + 8 + 7 + 8 + 7 + 6 x 4 + 5 x 3 = 99.

Voice order on the timeline: Sarah (hook, 0.2 s), Helen (7.9 s), Sarah (Ahmed, 16.0 s), Helen (normal, 24.0 s), Ravi (36.6 s), Helen (mechanic, 40.2 s; side_a 42.8 s; side_b 47.4 s), Sarah (end, 55.97 s). Two Helens run back to back (mechanic, side_a, side_b), with the gaps from the single-case script (0.34 and 0.35 s, spec 0.2 s).

## Why this order

Cold open on each case's hook line (the ransom note, then the hydrogen), then the series title, then who it hurts (Mr Ahmed) and the contrast (normal screens). The turn card names the contrast. A montage per case, then each case's own rule on its own card with its payoff line (Ravi, Helen). The dilemma is Helen's, both sides, because the energy case has the cleanest two-way pull ("wrong: half the site off the grid; right and we wait: we lose the hall"). The clock card, a crescendo that alternates the two cases, and Sarah's line, which is about both ("Whatever you decide up there lands down here"). The end card names both cases.

## Beat grid and music

- Music: `CutScene` from frame 0 (hook and title), `Noir` from card_a (frame 841, 28.03 s) on the 8 f dissolve to the end. Both are the game's own tracks (recipe question B). Not SpyAction (it is the SAFETYNET sound). The Critical Cases line has no row in the mission-to-music table yet: add one when the edit is final. The beat grid comes from `analyse_music.py` at the edit stage; cards may move by up to 6 frames (0.2 s), the slack taken from the two montages (75 f each), never from a cast window, the crescendo or the end card.
- Card starts: 841, 1041, 1147, 1524. Crescendo 1574. End line 1673. End card 1789.

## Takes needed (record in this order; fresh game each, `throttleFps(20)`, scripts already dry-run proven)

Scripts: `tools/video/takes/sis01/`, `tools/video/takes/sis02/`; rows and hazards in `docs/video/takes_sis01.md`, `docs/video/takes_sis02.md`. Take scripts set `BE_SPRITE` (female_hacker_hood_v2; both cases reject spy sprites) and restore the owner's pick after.

- sis01: t01_cutscene (hook, ahmed, end), t02_ransom_station (+ t02b narrow), t03_bed4_monitor (+ t03b), t04_ward_minigames (EHR, charts walk) and t04p_pump (+ t04b), t05_ravi_line, t05b_rfid_door, t06_it_tools, t09_incident_room and t09b_ico_tablet (HUD timer), t10_drug_scan (+ t10b), t11_faces and t11c.
- sis02: t01_h2_chat (+ t01b framing), t02_hall_alarm, t03_alarm_panel (+ b), t03c_gas_monitor (+ d), t04_hmi_status, t05_cutscene, t06_control_room (+ b), t07 hall walk, t08 workshop (log filter, jump server, cable, cabinet, phone), t09_esd_station, t10_shutdown_chat, t11_control_grid, t13_dial_chat (Helen's face only).
- The 9:16 and 1:1 cuts use the narrowed takes where listed, otherwise integer crops of the wide takes (9:16 zooms 0.5625, 1.125, 1.6875).

## Spoilers and truth (inherited from the two single-case scripts, unchanged)

- sis01: ransom group name, wallet and onion address mosaicked in every aspect (owner question 10 there is still open); pump framed on the keypad and entry row only (no LIBRARY RANGE row, no prescription panel); drug library checker framed on title, status bar and rows 1 to 5 (never MORPHINE); no VPN anomalous row, no filter pane, no SESSION DETAIL; SIEM CRIT and HIGH rows out of frame; no Hamza Iqbal, no debrief, no outcome barks.
- sis02: no attack-path panel, no c.ellison, no ACTIVE, no 03:22, no SESSION DETAIL, no gas monitor numbers beyond the single-case rules, no historian plot, no pressed ESD button, no outcome barks.
- Names on screen: Sarah, Helen Marsh and Ravi get plates, 1.5 s, Press Start 2P (Ravi 1.0 s). The two place tags ("Northgate General", "Albion Battery Hall") are the same device, so the cut from the ward to the hall is never ambiguous. "Mr Ahmed" is named in the line before the monitor.
- No jargon is spoken. ICO appears on the HUD only and the crescendo carries it for 0.5 s.
- Nothing is pointed at before it is shown: "that screen behind me" is spoken over Sarah (0.2 to 0.9 s) and the station arrives on "a ransom note".

## Owner questions

1. PLACEHOLDER (owner question) VO: none, as the recipe recommends. The cast carry the pair. If wanted: Sulafat over the title and the close only.
2. PLACEHOLDER (owner question) Music: `CutScene` then `Noir`, as the recipe recommends; no Critical Cases row in the music table yet.
3. PLACEHOLDER (owner question) One trailer or two: this is a single 64 s cut for the pair; the two single-case scripts stay as the base for separate cases.
4. PLACEHOLDER (owner question) Card text: "Screens Dark. / Screens Fine.", "Two / Signatures", "Emergency / Shutdown", "The Clock / Is Running". The first is new for the pair; the others are the single-case cards.
5. PLACEHOLDER (owner question) Ransom note real-world names (wallet, group name) still need an invented replacement on the scenario side; the mosaic holds until then.
6. PLACEHOLDER (owner question) The title's second phase lists two cases ("Code Black / Code Red"); the close names each case in full.
7. PLACEHOLDER (owner question) Sell-and-truth checks to run again in review: the contrast claim ("in the hospital the monitoring is dead; in the hall the readings are normal") is true to both scenarios; the cut from sis01 to sis02 at 7.8 s reads as a second site, not a continuation.

## Changes from review

(Filled in after each review round.)


## Round 2 amendments (authoritative; from R1 reviews `sis_pair_trailer_script_review_R1_sell.md` 1B/4M/8m and `_R1_timing.md` 1B/4M/10m)

Not yet re-reviewed. Apply to the table above, then run R2 (opus55 sell/truth, Sonnet timing; stop at the first round with no B or M).

1. **B1 end line is gone from the game** (498a90 cut from ink 29 Nov, clip pruned). Replace with Sarah de301f, "Please be quick. Every minute without monitoring, I'm guessing." (ink `npc_sarah.ink:390`, cached; window 0.07 to 3.86 = 114 f; break 1.159 to 1.40). Shot: wide portrait 36 f, cut at clip 1.28, then a 2x UI-free close-up 78 f (M3: owner rule, NPC chats use the lower integer, not 3x). Needs a hub take (dry run: from a `briefing_played` game Sarah's start knot goes to `bed4_concern` first). Fix `t01_cutscene.mjs`, which waits for the deleted line 9, and `t05_ravi_line.mjs`, which waits for the deleted fdd5cf (e1d540 is still there).
2. **M1 hook order.** The hydrogen line is the late gas-alarm state and undercuts "Screens Fine". sis02's cold open becomes Helen 947018 ("Every reading on that screen's normal. Too normal for a night on charge.", 147 f, the old `normal` shot) at frame 234, so the contrast is in the first 12 s. The hydrogen line (46aae3 + hall alarm racks, 120 f) moves to after the clock card, which becomes "Before the / Gas Alarm" (the single-case card) so the flash-forward is honest.
3. **M4 cards.** Drop the "Emergency / Shutdown" card; hard-cut Ravi's "I can't sign that alone." to Helen's "Anybody can press one. Nobody needs to ask." (two obligations back to back). Drop side_b (the pair keeps side_a only). Card_a text stays "Screens Dark. / Screens Fine." in one accent (cream, amber underline off); optional swap of the card line to Mrs Kowalski's cached b8d111 "That big screen went dark last night." as a spare.
4. **Timing fixes.** ransom take hold raised to 6.5 s (t02, t02b). Montage_a 29/23/23 f, montage_b three 25 f shots (alarm panel at rest, network map, access log), no 15 f labels. Re-tag the site on screen (case accent on plates and labels, place tag) at the cuts into montage_b, Ravi and mechanic. Voice-order times: Helen at 8.00 s and 23.43 s in round 1 numbers (recompute). side_a's static rack shot: no `t07_hall_walk` still exists for it, so use the Facility Status Board and a quiet hall frame from t07. Beat grid: pick the Noir seek offset to fit the fixed card intervals; only the montages flex.
5. **Revised order and length.** hook_a 74, ransom 160, hook_b (normal, sis02) 147, title 120, ahmed 117, bed4 103, card_a 50, montage_a 75, montage_b 75, card_b "Two / Signatures" 50, ravi 56, mechanic 81, side_a 138, card_d "Before the / Gas Alarm" 50, hydrogen 120, crescendo 99, end 114, close 140. Sum 1769 f = 58.97 s; spare 181 f under the 65 s cap, so side_b (108 f) can return if the sell reviewer wants the full dilemma (total 1877 f, 62.57 s). The title glitch join now follows the normal shot.
