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
