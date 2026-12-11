# sis01_healthcare gate playtest 2026-12-11 (IN PROGRESS)

HEAD c3e4466a4e, branch sis-gate-1211, game 21803, port 3414. Blind run, Sonnet.
Status: IN PROGRESS (stages 1-2 done: ward 7, IT office up to briefing Ravi).

## Stage 1: Ward 7 arrival
- Opening: briefing narration then Sarah Mitchell, who sends the player to Bed 4's monitor. Notes minigame opened after the briefing; closed it.
- Bed 4 monitor (HR 47, SpO2 91%, BP 88/52, "CENTRAL STATION: OFFLINE", "Remote notification: UNAVAILABLE"). Clear. Shot: shots/01_bed4.png.
- Sarah hub: asked Bed 4, then she asks "minutes or hours?" for the central station. Chose "Hours at least". Her escalation follows. Meaningful, visible consequence (Amy sits with Ahmed).
- Hub repeats "Same as I said" for "What should I do first?" with no new info (minor).

## Tap-to-walk
- Sarah Mitchell: `moveTo` on Sarah from ~95px south: the harness walked by keyboard (avoids click trigger), ended standing north of her (y 75 vs her 97) and no talk opened. `interact` (real click, walks over) from ~93px south: player walked up, talk opened. OK.
- Ravi Anand: `interact` from ~85px south-west (a few tiles): player walked over and the talk opened. OK. (`moveTo` near him went by keyboard because the infected workstation sits in the way.)

## Stage 1b: Bed 2 pump (optional)
- Bed 2 pump terminal shows the paper MAR (2.0 mg/hr) beside a pump whose library range is 20-40 mg/hr. Entering 2.0 raises "DOSE BELOW LIBRARY MINIMUM ... The pump and the paper prescription disagree." with KEEP MY ENTRY / ENTER A NEW RATE. Kept 2.0, "PRESCRIPTION MATCHED". Shots 02-05. Strong teaching beat (tampered drug library); Sarah then reacts ("That's ten times her prescription") and sends the player to David Osei. A real choice with a consequence.
- The pump is a Phaser canvas: the harness has no text control for it, so I tapped canvas pixels by synthetic pointer events (harness limit, not a game bug).
- Objective "Assess Ward 7" completed once the MAR charts were collected, before the pump. MAR charts are collected simply by examining the stack (no inventory item shows, toast "Collect the paper drug charts" only).

## Stage 2: IT security office
- Pass opens the door (rfid, `ravi_rfid_card`) on a single click, no lock minigame.
- Ravi hub: VPN login, isolation needs two sign-offs (Ravi + David Osei), NAS backups question offers "Scan it / Not yet" (I closed the dialog before choosing; revisit).
- SIEM: 16 alerts, a timer (3:59), and new alerts prepend to the top of the list while you work, so rows jump under the pointer (m). Header said "1/3 Escalate the real attack alerts" but there were 4 real CRIT chain alerts (FINWKS-047 PowerShell, DC01 LSASS, SMB-AUDIT, RDP-MON). Toast: "INCIDENT TEAM NOTIFIED. 4 of 4 critical alerts escalated. 1 other escalated. 12 dismissed, 7 not triaged." I mis-escalated IDS-CORE port 445 by index (my harness error, the list shifted) and still got 100% triage score (m: a wrong escalation seems not to cost anything visible).
- VPN log: the m.blake row from 185.220.101.47 (RO, MFA NO) is already coloured orange before any filtering (m: answer given away; the Look up IP / Investigate account steps are still good). IP lookup: Tor exit node. Account: "IMPOSSIBLE TRAVEL - 30 min, 2100 km". Flag login + confirm. Shots 06-12.
- Log timestamps read 2025-11-03 08:52 while the SIEM and HUD show 07:12-07:35 today; Ravi said "yesterday morning" (m, time story is muddled).
