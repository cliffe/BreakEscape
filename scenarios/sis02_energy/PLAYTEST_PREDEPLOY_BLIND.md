# sis02 predeploy blind playtest

## Leg 1
Game 15362, port 3002, sprite female_office_worker_v2 pinned.

## Leg 1 (short: stopped at the context guard, about 40 tool calls)
Played from the start: briefing, control room, Battery Hall 1, ESD, workshop, jump server log. Sprite female_office_worker_v2 (SPRITE_PINNED line printed by new-game.rb).

### Stuck moments
- None longer than a few actions. Objectives panel always said what was next.
- Minor: after "Message Marcus Webb" completed, nothing told me to talk to Helen about the dial; she just wanted me back ("Come and tell me which one you believe" radio toast). I went back because of that toast.
- Harness only: chart click in the historian and the ESD flap/button needed a raw DOM click (clickCanvas says "no canvas"). Not a game issue.

### Drag
- Briefing (6 narrator/Helen lines): I clicked through six lines without reading them (harness skipped them blind). Treat as unrated.
- Incident Response folder: one dense page (ESD, hydrogen thresholds, NIS 72 h, who may instruct CastleTech, Trent Water). It is useful and later steps lean on it, but it is a wall of text. Mild drag, a student will skim it.
- NIS notification form: moderate length, mostly a blank form, skimmed. Mild.
- Marcus's phone hub: each answer is 1 to 3 short lines. "Where are we?" is two lines. No drag there.
- Helen: short lines, no drag.

### Decisions
- Dial vs screen (Helen, 3 options): felt like a real choice, and the evidence (51 C dial, 28.0 flat historian, 95% charge command in the register export) made one answer defensible. Helen's reply was a short acknowledgement ("A dial can stick, but it doesn't climb to fifty-one on its own"). Saw no larger consequence yet.
- ESD: pressing it is a flap then button then a confirm box that spells out the effect. Felt weighty. Objective just ticked, no visible consequence beyond that.
- Historian annotate: choose what the flat line means (real cooling / written in / sensor dropout). Real reasoning, good.

### Dialogue
- Good: Marcus, "I have. Twice. Quarterly risk reports. Both times the board noted it and moved on." and "Nobody gets thanked for closing a link that still works." Helen: "I'm staying on this desk while that screen's telling us fairy stories."
- Slightly stiff: none noticed so far.

### Fun observations
- Historian chart with annotate and the 51 C dial reveal were the best moments so far: clear mystery, quick payoff.
- Access log analyser: the odd session is highlighted amber in the table, so spotting it takes no deduction. The IP lookup (print server beaching to Tor every 15 minutes) and account investigation (deprovisioned contractor, local account never removed) carry the teaching. The "NEXT STEP: press CONFIRM" text in the flag dialog is a lot of hand-holding.
- UI: in the session detail panel at 1400x1000 the three buttons (LOOK UP IP / INVESTIGATE ACCOUNT / FLAG SESSION) sit half cut off at the bottom of the pane, and the Session Log table needs scrolling to reach the final row (no scroll cue). Minor.
- NIS clock at top ticks in real time (about 44:40 at start, 42:xx after about 6 minutes of play); it adds pressure.
- Duplicate toast "Note Added: NIS Notification Form" appeared twice. Trivial.

### Learning (written from memory)
- A SCADA screen can lie: historian flat at an exact value is a sign the data is written in, compare against a local analogue instrument.
- Hydrogen thresholds (1% alarm, 2% evacuate, burns at 4%) and that anyone may press ESD.
- NIS: 72 hours, notify Ofgem with NCSC alongside, unknowns can be marked unknown.
- Dormant contractor accounts and flat IT/OT networks (jump server with two-way RDP) are how attackers get in.

### Time
- Roughly 70% doing, 30% reading so far.

### Provisional scores (1 to 5)
- Fun 4: strong mystery and payoffs in the first stretch.
- Pacing 4: quick, tasks short.
- Clarity of goals 5: objectives panel and radio toasts always clear.
- Openness of decisions 3: one real choice (dial vs screen), the rest is linear.
- Teaching 4: facts land through objects rather than lectures.

### Severity table
| Sev | Finding | Evidence |
| --- | --- | --- |
| minor | Session-detail buttons clipped at bottom of pane, table scroll has no cue | screenshot at 1400x1000 |
| minor | "NEXT STEP" hand-holding in flag confirm | flag dialog |
| minor | Duplicate "Note Added: NIS Notification Form" toast | toasts after reading form |

### Handover
- Game id: 15362, port 3002 (server left running, sprite not restored, per relay rules). Sprite female_office_worker_v2.
- Room: engineering_workshop, standing near the jump server rack and ENG-02 (browser session closed).
- Done: briefing, check HMI readings, historian anomaly annotated, incident folder, message Marcus (all his hub topics read), battery hall entered, dial gauge read (51 C), ESD pressed in Hall 1, told Helen I believe the dial, got workshop key, read NIS form, unlocked workshop, flagged c.ellison session on jump server (ACTIVE from 10.2.4.12, the print server).
- Open (panel): read SIS config, find certification doc, confirm SIS tamper, pull the ethernet cable, contact CastleTech, complete NIS form.
- Not yet touched in the workshop: SIS Configuration Panel, jump server rack, jump server ethernet cable, filing cabinet (key lying in the room), engineering laptop, IT/OT boundary rules document, Trent shared server access extract. Priya S. exists in the control room but has not appeared yet.
- Harness tips: tools/playtest/session-start.sh --url http://127.0.0.1:3002/break_escape/games/15362 --speed fast --headless; popups with non-canvas elements need an eval that dispatches pointer/mouse events on document.elementFromPoint; mg getState text is clipped, read DOM via eval for long lists.
- Provisional scores: fun 4, pacing 4, clarity 5, decisions 3, teaching 4.

## Leg 2 (finishes the mission)
Took over game 15362, port 3002, standing in the engineering workshop. Played blind to the credits.

### What happened
- Read the SIS configuration panel: THERMAL_RUNAWAY_THRESHOLD and H2_ALARM_THRESHOLD both tampered (85C/3.8% vs certified 55C/1.0%), CHARGE_INHIBIT_TEMP untouched.
- Unlocked the filing cabinet (key-type lockpick, one clickCanvas), read the SIS Safety Requirements Specification extract and the Deferred Patch Risk Assessment (both short, concrete, no padding).
- Compared SIS values with the certification document, confirmed the tamper report. Objective "Investigate the SIS" complete.
- Read the IT/OT Boundary Rules Document (noticeboard) and the Jump Server Rack details (active c.ellison RDP session from the enterprise print server, 4h43m).
- Pulled the jump server's Ethernet cable — Marcus Webb immediately radioed a mild rebuke for not telling him first ("It needed doing. Tell me next time."), a nice bit of reactivity.
- Phoned Tom Hadley (CastleTech SOC): a genuinely branching conversation about what CastleTech's contract covers (enterprise IT only, not OT) and what OT monitoring would have caught. Asked him to isolate SCADA; he refused without sign-off from someone on Albion's authorised list, so I told him "I'm not on your list, I'll get Marcus" rather than bluffing authority I didn't have.
- Phoned Marcus Webb, got his sign-off for the isolation, then rang Tom back to confirm it. Objective "Isolate the Attacker" complete.
- Read the NIS Notification Form (dense but short, one screen) and chose to send it immediately with unknowns marked as unknown rather than waiting for full certainty — matches the 72-hour duty the form itself states.
- Debrief with Priya S. (NCSC): a long but well-paced walk back through my own specific choices (ESD vs waiting, dial vs screen, saving BMS registers, pulling the cable before telling Marcus, patch-vs-defer). Ends on the Triton/TRISIS 2017 reference and a clear attack-chain recap (printer firmware → CastleTech admin account → domain → dormant c.ellison account on the jump server, default password). Reached the credits screen (a terminal/waveform visualiser scrolling an accurate log of my actual decisions, "THANK YOU FOR PLAYING"). Server-side `missionEnd.kind` confirmed `credits`, `exitMission: true`.

### Stuck moments
None. Every step was clearly signposted by the objectives panel or a toast. No hint layers needed.

### Drag
- The SIS Configuration Panel and Compare-with-Certification screens were data-dense but short (one table each) — not drag, genuinely interesting to read since the numbers matter for the decision.
- The NIS Notification Form (flagged by earlier legs as a long read) was dense with regulatory fields but fits on one screen; I didn't find it dragged, though it's drier than the dialogue around it.
- Priya's debrief is the longest single stretch in the game (roughly 30+ lines) but it never repeats itself and keeps citing specifics from my own run, so it read more like a payoff than a slog. The only mechanical friction was that `mg continue` sometimes needed 2-3 calls per line because of the test harness, not the game.

### Decisions
- Tom Hadley: three real branches (ask what CastleTech monitors, claim authority I didn't have, or defer to Marcus). I played it straight (deferred to Marcus) and got a consistent, logical consequence — Tom wouldn't move until Marcus rang him back.
- NIS form: send now vs wait for certainty — a genuine trade-off with a real-world correct-ish answer (notify within 72h, update later), not a trick question.
- Debrief: "sure the hazard is real" vs "wait for one more reading" — framed as an ethics/judgement call, not a quiz.
- Debrief: patch now (8 weeks manual rounds) vs defer with real compensating controls — no single correct answer, which felt honest; Priya's follow-up ("patched or not, zone it and watch it") covered both outcomes rather than punishing either choice.
- Debrief also explicitly challenged my earlier action (pulling the cable before informing Marcus), which is a genuine use of the "did you see a consequence" bar: it named the real trade-off (cutting a live RDP session fast vs risking leaving the SIS half-configured) and let me agree or defend it.

### Dialogue
- Stiff/machine-sounding: none noticed — dialogue throughout the workshop/debrief leg was unusually clean, no "As you know" exposition.
- Lines that sounded like real people: "Which is either good news, or it's somewhere I can't see." (Tom); "Nobody gets thanked for closing a link that still works." (Marcus); "Air gaps get bridged, usually by a laptop or a USB stick." (Priya); "Look after people like that. They're your last line of defence." (Priya, closing line, callback to the dial-vs-screen choice).

### Debrief/ending
- No numeric verdict or pass/fail screen — the credits are a stylised terminal/visualiser that scrolls a log of the player's actual choices (e.g. "Jump server cable pulled before telling Marcus Webb: attacker's RDP session cut", "Dial or screen: you backed the dial"), which is accurate to what I actually did; nothing praised an action I hadn't taken. There's no explicit numeric score shown to the player on this credits screen (unlike sis01's debrief verdicts) — the "why" is baked into the review-log lines themselves rather than a separate score+reason pair.
- The in-conversation debrief with Priya did carry the "why": every beat she raised was something specific I'd actually done, with her own reasoning attached, not generic praise or generic criticism.

### Learning (written without looking back)
1. A safety instrumented system is only as isolated as its engineering/configuration port — if that port sits on the same network as everything else, "it's air-gapped" claims don't hold.
2. Defer-with-compensating-controls only works if the compensating control is real and gets checked; "accepted, never reviewed" is the actual failure mode, not the technical vulnerability itself.
3. Isolating an attacker fast is good, but telling the people who own the asset you're about to cut matters almost as much — a safety controller mid-write can end up half-configured if you sever a session without warning.
4. Enterprise SOC monitoring contracts commonly exclude OT/SCADA by scope, so "we have a SOC watching us" can be quietly false for the part that matters most.
5. NIS/OES incident notification duty is "without undue delay, 72 hours at the outside" and explicitly allows marking things unknown — you don't need the full picture to meet the legal duty.

### Time
Roughly 60% doing / 40% reading for this leg specifically (more reading-heavy than Leg 1, driven by the SIS panel, notes, and the debrief), call it 65/35 doing/reading for the mission as a whole.

### Final scores (1 to 5), whole mission
- Fun: 4 — strong mystery opening (Leg 1), and this half pays it off with a debrief that actually reflects what you did rather than generic praise. Not a 5 because most of this leg's "puzzles" are read-and-click rather than skill or deduction.
- Pacing: 4 — brisk; no padding, no backtracking for its own sake. The debrief runs long but earns it.
- Clarity of goals: 5 — the objectives panel and radio/phone toasts never left me guessing across either leg.
- Openness of decisions: 4 (up from Leg 1's provisional 3) — this half had several real branches (Tom Hadley's three options, NIS timing, the debrief's judgement calls) with consequences that tracked logically, better than Leg 1's single dial/screen choice.
- Teaching: 5 — SIS/IT-OT boundary failures, OT monitoring gaps, NIS notification timing, and the "accepted risk, never reviewed" pattern all land through objects and conversation rather than lecture, and the debrief ties them together explicitly.

### Severity table
| Sev | Finding | Evidence |
| --- | --- | --- |
| minor | No explicit numeric score/pass-fail shown on the credits screen (unlike sis01's debrief verdicts); the "why" is present but distributed across review-log lines rather than a single score+reason | credits screenshot, `missionEnd.creditsText` |
| minor | `mg action:"continue"` sometimes had to be called 2-3 times to advance one dialogue line during the debrief (harness-side pacing quirk, not a game bug) | repeated identical getState replies during Priya's debrief |
| minor (carried from Leg 1) | Session-detail buttons clipped at bottom of pane, table scroll has no cue | Leg 1 |
| minor (carried from Leg 1) | "NEXT STEP" hand-holding in flag confirm dialog | Leg 1 |
| minor (carried from Leg 1) | Duplicate "Note Added: NIS Notification Form" toast | Leg 1 |

### Fun ideas (at most three)
1. Give the credits screen one explicit line (even a single sentence) summarising how the player did overall, the way sis01's debrief verdict does — right now the player has to infer "how well did I do" from the log lines themselves.
2. Let Tom Hadley's "I'm running the response, my say-so should do" option (the one I didn't take) lead somewhere visibly worse — even a short rebuke — so a less careful player feels the cost of skipping the authorisation chain, not just the careful player feeling rewarded.
3. A one-line nod inside the debrief to the CastleTech conversation specifically (what Tom said about contract scope) would tie the "monitoring doesn't cover OT" lesson as tightly to the debrief as the dial/screen and cable-cutting choices already are.

### Handover
- Game id: 15362, port 3002. Mission reached, credits screen confirmed via `missionEnd.kind: "credits"`, `exitMission: true`.
- Sprite restored (`tools/playtest/restore-sprite.sh 15362`, exit 0), keyless server on :3002 stopped, browser session closed, no playtest-session processes left running.
- Nothing further to do: this leg finished the mission and gave final whole-mission scores above.
