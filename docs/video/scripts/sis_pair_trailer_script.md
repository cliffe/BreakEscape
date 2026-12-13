# Critical Cases pair trailer script (sis01 Northgate General: Code Black + sis02 Albion Battery Hall: Code Red)

Status: ROUND 2 (amendments folded into the table, 7 Dec; R2 delta review pending). Round 1 (7 Dec 2026), drafted by the orchestrator from the two single-case scripts (`sis01_trailer_script.md`, `sis02_trailer_script.md`, both already through one Opus and one Sonnet round) and the recipe `docs/video/recipes/critical-cases-trailer.md`. Owner request (7 Dec): ONE trailer covering both cases together. Not voiced (no VO), no takes yet. Length **1769 frames at 30 fps = 58.97 s** (cap 65 s). Brand: "Incident Simulations: Critical Cases" only; never SAFETYNET, HaX, ENTROPY, Cyber Aware or "Break Escape". Theme code: `tools/video/remotion/src/cc.tsx` (cc_open, cc card, cc_close; owner's picks A and C already built). Cast lines only, all cached and already measured in the two single-case scripts; the windows below are copied from them and are re-checked against the take marks at the edit stage.

## The idea (why these two together)

The pair is a contrast in what the screens tell you. In the hospital the attack is loud: the monitoring is dead and a ransom note sits where six patients' hearts should be. In the battery hall the attack is quiet: every reading is normal, and that is the problem. Both leave one person on the floor who has to make a call with the wrong information, and both cases hand the player a rule that shapes the call (two signatures; an emergency shutdown anyone may press). The cards use the two cases' own words and alternate the case accent (clinical teal for Northgate General, hazard amber for Albion Battery Hall) so the viewer always knows which site they are in.

The turn card "Screens Dark. / Screens Fine." names the contrast once. Nothing else in the cut explains it.

## Shot table

All durations are whole frames at 30 fps. Cards are 50 frames. Join: "cut", "dissolve" (8 f pixel dissolve inside the incoming shot's first 8 f, no extra length) or "glitch" (hook to title only). Cast windows: in = speech start minus 0.2 s, out = speech end plus 0.15 s (0.30 s lead after a card). Every cut sits in a measured silence or a sentence break.


| Frames | Time (s) | Dur | Shot | Join | Picture | Cast line (key, window) | Caption and overlay |
|---|---|---|---|---|---|---|---|
| 0–74 | 0.00–2.47 | 74 | hook_a | cut | sis01 t01_cutscene · Sarah Mitchell in the portrait view on Ward 7, cutscene line 5, bar cropped | Sarah 024fc8, one continuous window 0.21 to 8.01 (hook_a and ransom share it); shot ends at clip 2.69: "That screen behind me's been showing" | "That screen behind me's been showing" · plate "Sarah Mitchell, charge nurse" and place tag "Northgate General" frames 0–45 |
| 74–234 | 2.47–7.80 | 160 | ransom | cut (audio runs on) | sis01 t02_ransom_station · headline, £1,200,000 and the countdown only; group name, wallet and onion address cropped or mosaicked in every aspect; hold 6.5 s (take t02/t02b) | same window: "…a ransom note since half ten last night. It should be showing six patients' hearts." (break clip 4.95–5.40) | "a ransom note since half ten last night." then "It should be showing / six patients' hearts." |
| 234–381 | 7.80–12.70 | 147 | hook_b (normal) | cut | sis02 t04_hmi_status · SCADA live status, 28.0 C on all four racks, all green, 0–2.70 s (81 f); cut inside the break to t05_cutscene Helen portrait, bar cropped, 2.70–4.90 s (66 f) | Helen 947018, window 3.756 to 8.656 (break 6.249–6.747): "Every reading on that screen's normal. Too normal for a night on charge." | "Every reading on that screen's normal." then "Too normal for a night on charge." · plate "Helen Marsh, control room engineer" and place tag "Albion Battery Hall" frames 0–45 (amber) |
| 381–501 | 12.70–16.70 | 120 | title | glitch | cc_open: series logo "Incident Simulations / Critical Cases" (60 f), then the two case names "Code Black" and "Code Red" (60 f) | — (music: CutScene) | — |
| 501–618 | 16.70–20.60 | 117 | ahmed | dissolve | sis01 t01_cutscene · Sarah, cutscene line 7 | Sarah 7ddd76, one continuous window 0.03 to 7.363 (ahmed and bed4 share it); ends at clip 3.93 (break 3.73–4.24): "Mr Ahmed in Bed 4 is two days after heart surgery." | "Mr Ahmed in Bed 4 is two days / after heart surgery." · place tag "Northgate General" (teal) |
| 618–721 | 20.60–24.03 | 103 | bed4 | cut | sis01 t03_bed4_monitor · HR 47, SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE"; bark bubble hidden, bark muted | same window, clip 3.93 to 7.363: "He should be on continuous monitoring. He isn't." | "He should be on / continuous monitoring." then "He isn't." |
| 721–771 | 24.03–25.70 | 50 | card_a | dissolve | card "Screens Dark. / Screens Fine." (one accent, cream). **Music: CutScene to Noir here, on the dissolve** | — | — |
| 771–846 | 25.70–28.20 | 75 | montage_a | dissolve | sis01 · patient records terminal "SYSTEM UNAVAILABLE" 29 f; infusion pump keypad and entry row only, two non-answer digits, nothing confirmed 23 f; security alert list scrolling from the noise rows, CRIT and HIGH rows out of frame 23 f | — (shot audio -6 dB) | labels: "Patient records", "Infusion pump", "Security alerts" · teal |
| 846–921 | 28.20–30.70 | 75 | montage_b | cut | sis02 · alarm panel at rest 25 f; network diagram levels, attack-path panel hidden 25 f; access log filter table, chips typing values that are not the answer, anomalous row and SESSION DETAIL hidden 25 f. Re-tag the site (amber label, place tag) on entry | — (shot audio -6 dB) | labels: "Alarm panel", "Network map", "Access log" · amber |
| 921–971 | 30.70–32.37 | 50 | card_b | dissolve | card "Two / Signatures" (teal) | — | — |
| 971–1027 | 32.37–34.23 | 56 | ravi | cut | sis01 t05_ravi_line · Ravi Anand, third choice, bar and choice list cropped | Ravi e1d540 sentence 1, window 0.06 to 1.927: "I can't sign that alone." | "I can't sign that alone." · plate "Ravi Anand, IT Security" frames 0–30 · place tag |
| 1027–1108 | 34.23–36.93 | 81 | mechanic | cut (hard cut, no card) | sis02 t09_esd_station · the hall-door ESD station, guard clicked open at 0.3 s, button not pressed. Place tag "Albion Battery Hall" on entry | Helen 849f3b, window 4.684 to 7.384 (lead 0.30): "Anybody can press one. Nobody needs to ask." | "Anybody can press one." then "Nobody needs to ask." |
| 1108–1246 | 36.93–41.53 | 138 | side_a | cut | sis02 t10_shutdown_chat · Helen, hub "Should we shut Hall 1 down now?", bar and choices cropped, 0–2.93 s (88 f); cut inside the 2.977–3.297 pause to t11_control_grid · Facility Status Board 2.93–4.60 s (50 f) | Helen 6b0a5b, window 0.19 to 4.79: "If I'm wrong, that's half the site off the grid and a penalty every hour." | "If I'm wrong, that's half the site off the grid" then "and a penalty every hour." |
| 1246–1296 | 41.53–43.20 | 50 | card_d | dissolve | card "Before the / Gas Alarm" (amber) | — | — |
| 1296–1416 | 43.20–47.20 | 120 | hydrogen | dissolve | sis02 t01_h2_chat · Helen, portrait view, bar and choices cropped, 0–2.0 s (60 f); cut to t02_hall_alarm · Hall 1 racks pulsing red, 2.0–4.0 s (60 f). Picture cuts, audio runs on | Helen 46aae3, window 0.04 to 4.04 (ends in the 3.752–4.112 break): "Hydrogen's at one per cent of the air in there. It burns at four." | "Hydrogen's at one per cent / of the air in there." then "It burns at four." |
| 1416–1515 | 47.20–50.50 | 99 | crescendo | dissolve | accelerating, 60 f then 39 f, alternating the two cases: sis01 HUD timer "ICO 72-HOUR DEADLINE" (seed `bed4_escalated`) 15 f; sis02 ESD guard flipping open 15 f; sis01 command board 8 f; sis02 H2 gas monitor readout 7 f; sis01 drug library checker title, status bar and rows 1 to 5 only, 8 f; sis02 alarm panel H2 GAS lamp 7 f; then 6 cuts of 4 f and 5 of 3 f (39 f): sis01 Bed 4 monitor, pump keypad, IT office door badge tap, Amy Clarke, Mrs Kowalski; sis02 network levels, hall racks pulsing, jump server, filing cabinet lock, Facility Status Board, Helen's face | — (shot audio -10 dB) | none |
| 1515–1629 | 50.50–54.30 | 114 | end (wide + close) | cut | sis01 t01_cutscene-style wide portrait of Sarah 36 f (hub take), cut at clip 1.28 (inside the 1.159–1.40 break) to a UI-free integer 2x close-up of the same take 78 f (owner rule: NPC chats use the lower integer) | Sarah de301f, one continuous window 0.07 to 3.86: "Please be quick. Every minute without monitoring, I'm guessing." | "Please be quick." then "Every minute without monitoring, / I'm guessing." |
| 1629–1769 | 54.30–58.97 | 140 | close | dissolve | cc_close: "Northgate General: Code Black" and "Albion Battery Hall: Code Red" (two lines), "Incident Simulations: Critical Cases", "Play now on Hacktivity.co.uk" | — | — |

Total check: 74 + 160 + 147 + 120 + 117 + 103 + 50 + 75 + 75 + 50 + 56 + 81 + 138 + 50 + 120 + 99 + 114 + 140 = **1769** = 58.97 s (cap 65 s; 181 f spare, so a side_b of 108 f could return if a review asks for it). Montage A 29 + 23 + 23; montage B 25 + 25 + 25. Crescendo 15 + 15 + 8 + 7 + 8 + 7 + 6 x 4 + 5 x 3 = 99.

Voice order on the timeline (speech start in s, R2 recomputed): Sarah hook 0.2, Helen normal 8.10, Sarah Ahmed 16.9, Ravi 32.57, Helen mechanic 34.5, Helen side_a 37.1, Helen hydrogen 43.40, Sarah end 50.70. Helen runs back to back at mechanic and side_a (gap from the single-case scripts, spec 0.2 s). Ahmed, Ravi and hydrogen start less than 0.30 s after their cut; the edit may shift those cuts by up to 3 f inside the neighbouring silence.


## Why this order

Cold open on each case's hook (the ransom note on Ward 7, then Helen's "every reading is normal" in the hall), then the series title, then who it hurts (Mr Ahmed). The turn card names the contrast. A montage per case, then each case's own rule (Ravi's two signatures, Helen's emergency button, hard-cut back to back), Helen's dilemma, a "Before the Gas Alarm" card and the hydrogen flash-forward, the crescendo that alternates the two cases, and Sarah's line, which is about the whole pair. The end card names both cases.

## Beat grid and music

- Music: `CutScene` from frame 0 (hook and title), `Noir` from card_a (frame 721, 24.03 s) on the 8 f dissolve to the end. Both are the game's own tracks. Not SpyAction (SAFETYNET sound). No Critical Cases row in the music table yet: add one when the edit is final. The beat grid comes from `analyse_music.py` at the edit stage; pick the Noir seek offset to fit the fixed card intervals, and let only the montages flex (up to 6 f), never a cast window, the crescendo or the end. R2 M2: cards sit at fixed intervals (card_b to card_d is 325 f of cast windows), so the Noir seek offset is chosen so that the nearest downbeats fall within 6 f of 721, 921 and 1246; a card that still misses lands on the nearest beat by moving the montage boundary, not by trimming a window. Accept up to 6 f drift off-beat on card_d.
- Card starts: 721, 921, 1246. Crescendo 1416. End line 1515. End card 1629.

## Takes needed (record in this order; fresh game each, `throttleFps(20)`, scripts already dry-run proven)

Scripts: `tools/video/takes/sis01/`, `tools/video/takes/sis02/`; rows and hazards in `docs/video/takes_sis01.md`, `docs/video/takes_sis02.md`. Take scripts set `BE_SPRITE` (female_hacker_hood_v2; both cases reject spy sprites) and restore the owner's pick after.

- sis01: t01_cutscene (hook, ahmed), t01h_sarah_hub (new: Sarah hub, de301f end line, wide plus 2x close), t02_ransom_station (+ t02b narrow), t03_bed4_monitor (+ t03b), t04_ward_minigames (EHR, charts walk) and t04p_pump (+ t04b), t05_ravi_line, t05b_rfid_door, t06_it_tools, t09_incident_room and t09b_ico_tablet (HUD timer), t10_drug_scan (+ t10b), t11_faces and t11c.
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
3. PLACEHOLDER (owner question) One trailer or two: this is a single 59 s cut for the pair; the two single-case scripts stay as the base for separate cases.
4. PLACEHOLDER (owner question) Card text: "Screens Dark. / Screens Fine.", "Two / Signatures", "Before the / Gas Alarm". The first is new for the pair; the others are the single-case cards. Cards carry no full stop on line one if the card style allows (decide at the edit).
5. PLACEHOLDER (owner question) Ransom note real-world names (wallet, group name) still need an invented replacement on the scenario side; the mosaic holds until then.
6. PLACEHOLDER (owner question) The title's second phase lists two cases ("Code Black / Code Red"); the close names each case in full.
7. PLACEHOLDER (owner question) Sell-and-truth checks to run again in review: the contrast claim ("in the hospital the monitoring is dead; in the hall the readings are normal") is true to both scenarios; the cut from sis01 to sis02 at 7.8 s reads as a second site, not a continuation.

## Changes from review

(Filled in after each review round.)


## Round 2 amendments (folded)

R1 reviews: `sis_pair_trailer_script_review_R1_sell.md` and `_R1_timing.md`. All five amendments are in the table above: end line is Sarah de301f (clip cached; take scripts t01_cutscene and t05 fixed separately); sis02 opens on "normal" with the hydrogen line moved after a "Before the / Gas Alarm" card; the Emergency Shutdown card and side_b are out; ransom hold 6.5 s and the montage splits are in; the owner (7 Dec) confirmed CutScene then Noir, no VO, the de301f end line at 2x, and the ransom wallet/group name staying mosaicked.


## Round 3 (10 Dec): owner verdict on v1 was "Revise"

Owner changes: (1) no burned captions on 16:9, `.srt` kept, 9:16 and 1:1 keep burned captions; (2) add narrator VO that names cyber-physical security, where physical meets Cyber Security: incident response, risk management and security-informed safety; (3) the crescendo quick cuts (shots c1 to c13, 47.20 to 50.50 s) carry no game audio, music only. (1) and (3) are done in both edit lists (`caption["16:9"]` false on every captioned shot, c1 to c13 at -120 dB). This section is only the VO proposal. Nothing is voiced until the reviews below pass.

This overrides the earlier "no VO" recommendation (owner question 1). The recipe cap on narrator use (title and end card only) is lifted by the owner's request for this round; the VO is kept to three short lines over footage, never on a bullet slide or card text.

Thread in one sentence: when a cyber attack reaches a ward or a plant, the player has to respond to the incident, weigh the risk and keep people safe at once.

### Voice

Sulafat, gemini-3.8-flash-tts, en-GB, the style the Cyber Aware trailers use: `A calm, warm British presenter introducing a training course. Friendly and assured, unhurried, lightly smiling; clear standard Southern British English.` Generator `tools/video/scripts/narrate.rb`, trim and level `tools/video/scripts/trim_vo.py` (-15 LUFS, no `--preroll`), as `docs/video/ca_final5_vo_manifest.md`. The recipe's own narrator note names Sulafat for Critical Cases too. Music ducks -9 dB under each cue (edit `duck`).

### VO table

Times are edit time. Cast speech edges are from the shot table above (R2 values). Gate: 3.0 words a second at most; rate read = words x 0.57 s; stops read = words x 0.495 s + 0.3 s per internal stop; the longer governs; 0.2 s lead, at least 0.3 s tail, 0.2 s clear of every cast line. No dashes in the spoken text.

| Id | Cue start | Window end | Over | Spoken text (exact) | Caption (9:16 and 1:1 only; 16:9 srt only) | Words | Rate read | Stops read | Gate (window - 0.5) | Slack |
|---|---|---|---|---|---|---|---|---|---|---|
| sv1 | 13.00 | 16.50 | title (cc_open, 12.70 to 16.70). Helen's "normal" line ends about 12.55; Sarah's Ahmed line starts 16.90 | Incident Simulations: Critical Cases. | "Incident Simulations:" / "Critical Cases." (21, 15) | 4 | 2.28 s | 2.28 s (1 stop, 2.58 s) | 3.00 s | +0.4 s |
| sv2 | 25.90 | 30.55 | montage_a and montage_b (25.70 to 30.70), no cast line, shot audio -6 dB | Where physical meets Cyber Security: incident response. | "Where physical meets" / "Cyber Security:" / "incident response." (20, 15, 18) | 7 | 3.99 s | 3.77 s (1 stop) | 4.15 s | +0.16 s (tight, reserve below) |
| sv3 | 47.40 | 50.40 | crescendo (47.20 to 50.50), game audio muted, music only; Sarah's end line starts 50.70 | Risk management. Security-informed safety. | "Risk management." / "Security-informed safety." (16, 25) | 4 | 2.28 s | 2.88 s (1 stop) | 2.50 s | negative on the stops read |

sv3 does not pass the gate as written (2.88 s against 2.50 s). Fix before voicing: start sv3 at 47.30 and end the window at 50.45 (window 3.15 s, gate 2.65 s), still short on the stops read. Prefer the reserve below. Voicing would settle the real length; the M4 rule applies (a clip over its gate is swapped for its reserve, never trimmed).

Reserves (counted, to be gated the same way): sv2r "Where physical meets Cyber Security." (5 words, rate 2.85 s, no stop; use if sv2 clip exceeds 4.15 s). sv3r "Security-informed safety." (3 words, rate 1.71 s, no stop; use if sv3 exceeds its gate). With both reserves the VO would claim only the owner's cyber-physical line and safety, and "incident response" and "risk management" would live only in the sell-and-truth check below.

Alternative placement for sv3 (reviewers to choose): move "Risk management." to card_d (41.53 to 43.20 s) as a lead-in to the hydrogen scene. It needs Helen's side_a line to end by about 41.40 s and the hydrogen cast to start at 43.40 s; the slot is 1.5 s, which fits two words (1.14 s rate read) only. Not recommended: tighter than sv3.

### What each line rests on (for the sell and truth review)

- sv1: the series name, already on the title card and the end card.
- sv2: "physical meets Cyber Security": sis01 is a ransomware attack that takes down ward monitoring (a patient at risk), sis02 is an intrusion that reaches battery hall controls (hydrogen, the shutdown button). "Incident response": the player investigates the incident and handles it in both cases (sis01 incident room and the ICO 72-hour deadline; sis02 Incident Response Folder). Reviewers to confirm each against the scenarios and ink, not from the old scripts.
- sv3: "Risk management": sis02's shutdown decision weighs half the site off the grid and an hourly penalty against a possible attack (Helen's line in side_a); sis01's two-signature rule. "Security-informed safety": both cases make a security call whose consequence is physical (Bed 4, the hall racks). The VO says no more than that. Review for any implied scoring, certification or "learn risk management" claim, which the game does not make.
- Not claimed: no "real hospital", no "real plant", no score, no mention of SAFETYNET, HaX, ENTROPY or Break Escape.

### Burned captions with the VO

9:16 and 1:1: each VO cue is burned as a caption (28-character limit shown above); captions on cast lines unchanged. 16:9: no burned caption at all (owner), the cues and cast lines are in the `.srt`. The title and close cards carry their own text, so sv1 uses `onCard: "hide"`.

### Reviews to run (BE0 launches them; not launched from here)

1. Opus, sell and truth: the three lines against both scenarios and the recipe's truth rules; is "risk management" earned by what the player does; is "security-informed safety" understood by a viewer who has not seen the game; does the thread land.
2. Sonnet, silent viewing and timing: the 16:9 render without VO (path in the hand-off report) plus this table; do the lines sit clear of cast speech by 0.2 s, do the gates hold, does the crescendo read with only music, does the cut still make sense muted (srt only on 16:9).
3. Then TTS (owner accepts voicing without asking), retime per M17, re-render all three aspects.
