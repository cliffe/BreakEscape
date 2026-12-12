# Critical Cases pair trailer, Round 3 VO: sell and truth review

Reviewer: Opus, sell and truth (10 Dec 2026). Scope: the Round 3 VO proposal in `sis_pair_trailer_script.md` (sv1, sv2, sv3 and the two reserves), checked against the recipe `docs/video/recipes/critical-cases-trailer.md` and, on main, `scenarios/sis01_healthcare/` and `scenarios/sis02_energy/` (scenario.json.erb, mission.json, ink). No walkthroughs, solution files, lab sheets or flags were opened.

Counts: **B 1, M 3, m 4, n 3.**

## Truth: are the three topics earned?

All three are earned by what the player does in both cases. Evidence:

- **Cyber-physical ("where physical meets Cyber Security").** sis01: ransomware takes out ward monitoring; Bed 4's monitor is offline; the pump drug library is tampered with and a wrong rate harms Ms Okafor (`npc_sarah.ink` 298 to 317). sis02: an intrusion reaches the battery hall; hydrogen, the ESD, a tampered safety instrumented system (`npc_marcus_webb.ink` 403 to 407, scenario.json.erb has 42 SIS references). True.
- **Incident response.** Both mission.json files map CyBOK TGSIS "Incident Response and Resilience" and SOIM "Human Factors: Incident Management" (handle: actual incident response). In play: sis01 has the Major Incident Command Board, Major Incident Log, Incident Timeline, isolation, restore and the ICO clock; sis02 has the duty desk's Incident Response folder, isolation sign-off, the ESD call and the NIS notification. sis02's own description says "Players lead the response". True, and "lead" is fair.
- **Risk management.** Both map CyBOK RMG (risk assessment in cyber-physical systems and OT, residual risk, risk communication; sis02 adds risk acceptance). The player makes real risk calls: sis01 asks the Board's risk appetite (`npc_helen.ink` 228 to 230: "For patient harm, close to zero"), chooses a backup source against RPO and RTO, decides on the ransom and the ICO timing, and weighs isolating against clinical access (Hartley). sis02: shut down on the hazard or keep logs first (MAR-1), how far to isolate, with each scope costing something stated (lose dispatch and NESO reporting, or Hall 2 on manual gas rounds; `npc_marcus_webb.ink` 278 to 297), and the deferred SIS patch accepted against a control that never existed ("risk pretence"). True as decisions under risk. Not true as a formal process (no risk register, no scoring of risk), so say "manage the risk", not anything implying a qualification.
- **Security-informed safety.** The collection's lab sheets live under `security_informed_safety/`, and both cases map TGSIS (safety cases, requirements reconciliation, patching systems with safety cases). In play: sis01's safety case HC-007 on when to isolate clinical systems and the drug library integrity check; sis02's SIS patch deferral and tamper. True. It is also the course's own name, which helps adoption.

The script's own "Not claimed" list holds: no real site, no score, no brand names. The script's note that the ICO deadline and the Incident Response folder support "incident response" is confirmed above.

## Findings

### B1. As proposed, two of the three topics will drop out at voicing, so the owner's ask is not met

sv3 already fails its gate on the stops read (2.88 s against 2.50 s), and the M4 rule then swaps it for its reserve, which loses "risk management". sv2 is very likely over too once real syllable counts are used (M1), and its reserve loses "incident response". The likely outcome is a cut whose VO says only "Where physical meets Cyber Security" and "Security-informed safety". Fix: reallocate and rephrase (see the recommendation below) so all three topics and the cyber-physical framing fit with margin before voicing.

### M1. The word-count gate underestimates these lines; add a syllable check

The terms are long. Measured Sulafat lines in `docs/video/ca_final5_vo_manifest.md` run at about 3.0 to 3.9 syllables a second (for example "Tailgating: a stranger follows staff through the door.", 12 syllables in 4.08 s; "An AI assistant reads your email...", 21 in 5.95 s), median about 3.3. At 3.3 syllables a second plus 0.3 s per internal stop:

| Line | Syllables | Estimate | Gate | Result |
|---|---|---|---|---|
| sv1 "Incident Simulations: Critical Cases." | 12, 1 stop | 3.4 to 3.9 s | 3.00 s | likely over |
| sv2 "Where physical meets Cyber Security: incident response." | 16, 1 stop | 4.4 to 5.1 s | 4.15 s | over |
| sv3 "Risk management. Security-informed safety." | 12, 1 stop | 3.4 to 3.9 s | 2.50 s | well over |

Even sv1, which the table shows with +0.4 s slack, is at risk. Add syllables to the gate table for every VO line in this script.

### M2. Spoken labels sell less than a role

Three noun phrases in a row ("incident response", "risk management", "security-informed safety") read as a syllabus. The CA trailers sell by saying what the player does. Imperatives give the viewer the job: "Lead the incident response. Manage the risk." The truth check above supports "lead" and "manage" in both cases. Keep "Security-informed safety" as a noun phrase: it is the course name, and as the last spoken words over the crescendo it lands as a tagline.

### M3. Reallocate: the title slot is better spent on the framing line

The series name is on the title card and the end card already, and the 16:9 cut keeps both as picture. The title slot (the longest clean window apart from the montages) is where the cyber-physical framing fits. A tagline spoken over a title card is a normal trailer pattern and pairs the idea with the name on screen. If the spoken brand is wanted, the recipe already allows a narrator line on the end card (n1).

### m1. "Where physical meets Cyber Security" sounds slightly off spoken

"Physical" as a bare noun reads better in print than aloud ("where the physical meets..." would be the spoken form, at 12 syllables). "Where Cyber Security gets physical." says the same thing in 9 syllables, ends on the strong word, and fits the title slot with margin. If the owner wants the wording verbatim, use "Where physical meets Cyber Security." (11 syllables, about 3.3 to 3.7 s) and voice it first to check it against the 3.45 s gate.

### m2. "Security-informed safety" is jargon to a player

A viewer who has not met the term gets the gist from the two lines before it and the crescendo pictures (ESD guard, gas lamp, Bed 4 monitor). Educators and adopters recognise it as the CyBOK topic. Keep it, captioned on 9:16 and 1:1 as planned, and listed in the 16:9 `.srt`.

### m3. The VO windows can widen; check with the timing review

sv1: Helen's "normal" line ends about 12.55 and Sarah's Ahmed line starts 16.90, so a window of 12.75 to 16.70 (gate 3.45 s) keeps 0.2 s clear on both sides; the proposal uses 13.00 to 16.50 (gate 3.00 s). sv3: the hydrogen window closes at 47.20 (speech end about 47.05) and Sarah's end line starts 50.70, so 47.25 to 50.45 (gate 2.70 s) is clear; the proposal uses 47.40 to 50.40. These are from the R2 shot table, not measured clips; the Sonnet timing review should confirm against the take marks.

### m4. Do not let "risk management" grow into a claim

The game has the player make risk calls and hear them argued; it does not teach or assess a risk-management method. "Manage the risk" is true. Avoid any later rewrite such as "learn risk management" or "master risk", which the game does not support.

### n1. Optional fourth line on the end card restores the spoken brand

The recipe's narrator note allows "Play now, on Hacktivity.co.uk." over the end card. A fourth cue there, for example "Critical Cases. Play now on Hacktivity." (12 syllables, about 3.6 to 4.0 s; Sarah's end line ends about 54.2, end card runs to 58.97), would voice the brand without spending a content slot. Owner call; not needed for the ask.

### n2. Caption lengths fit

"Where Cyber Security" / "gets physical." (20, 14); "Lead the incident response." (27) / "Manage the risk." (16); "Security-informed safety." (25). All within the 28-character limit.

### n3. The thread sentence holds

"When a cyber attack reaches a ward or a plant, the player has to respond to the incident, weigh the risk and keep people safe at once." The recommended lines say exactly this, in that order, across the cut.

## Recommended three lines

| Id | Window (edit time) | Over | Spoken text (exact) | Words | Syllables | Word gate (rate / stops read) | Syllable estimate | Gate |
|---|---|---|---|---|---|---|---|---|
| sv1 | 12.75 to 16.70 | title card (cc_open, 12.70 to 16.70) | Where Cyber Security gets physical. | 5 | 9 | 2.85 / 2.48 s | 2.3 to 3.0 s | 3.45 s |
| sv2 | 25.90 to 30.55 | montage_a and montage_b (investigation tools, both sites) | Lead the incident response. Manage the risk. | 7 | 11, 1 stop | 3.99 / 3.77 s | 3.1 to 4.0 s | 4.15 s |
| sv3 | 47.25 to 50.45 | crescendo (music only) | Security-informed safety. | 3 | 8 | 1.71 / 1.49 s | 2.1 to 2.7 s | 2.70 s |

Reserves, used only if a voiced clip is over its gate (swap, never trim):
- sv1r: "Where physical meets Cyber Security." (owner's wording; use first if the owner wants it verbatim and it voices under 3.45 s).
- sv2r: "Lead the incident response." (8 syllables, about 2.4 to 2.7 s). "Manage the risk" would then be lost, so prefer a re-roll of sv2 before swapping.
- sv3r: none shorter keeps the term; re-roll up to three times and keep the slowest take that passes, as the CA manifest did.

All three topics and the cyber-physical framing are covered, in UK English, "Cyber Security" with a space, no dashes in the spoken text, and nothing claimed that the two cases do not deliver.
