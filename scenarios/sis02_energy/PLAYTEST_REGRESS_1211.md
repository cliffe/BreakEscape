# sis02_energy blind regression run, 11 Dec (COMPLETE)

- Worktree HEAD at write time: 9e8650e917 (branch below the tested main commit ce6f6000fb; engine is main ce6f6000fb per brief)
- Game: 21569. Port: 3411 (keyless). Session: 21569.
- Verdict: completes. Played start to credits with no blocker, no refused unlock and no 4xx/5xx. Stored score 100, 19 of 19 tasks complete, about 770 s wall clock at fast speed (16:56 to 17:09).

## verify-run.rb (run from the main checkout, game 21569, after a sync)
```
game 21569 (mission 28), played for 770s of wall clock, current room scada_control_room
unlocked rooms 3: scada_control_room, battery_hall_1, engineering_workshop
unlocked objs 3: hmi_ops_01, duty_officer_desk, engineering_filing_cabinet
NPCs met 5: helen_marsh, priya_s, helen_marsh_phone, marcus_webb, tom_hadley
flags submitted 0
globals set 43, including __ending_committed, debrief_complete, nis_form_read, nis_initial_choice, nis_notified, patch_decision, shutdown_argument, evidence_before_esd, esd_activated, historian_leg_cut, trent_water_notified
access model: nothing recorded
tasks 19 in objectivesState, 19 completed (last: talk_to_priya_s 17:09:19Z; complete_nis_form 17:08:23Z)
score 100
VERDICT: progress recorded - 2 rooms beyond the first, 3 objects unlocked, 0 flags submitted.
```
(The first attempt from the worktree failed with Bundler::GemNotFound; the main checkout has the gems.)

## Stage notes (blind, screen text only)
Per-stage clock times were not recorded; session log is tools/playtest/sis02-regress-session.jsonl (start about 16:56).

0. Briefing, SCADA control room. Narrator: "Albion Energy Storage, on the Trent near Newark. Saturday, half past six." Helen Marsh hands over a hall badge: "Read the dial and come straight back." Tutorial prompt declined. Tasks: talk_to_helen, check_hmi_readings, read_incident_folder. Clear.
1. Control room recon. Incident Response Folder gives ESD rules ("Anyone may press an ESD station... You do not need permission"), hydrogen limits (1% alarm, 2% evacuate, burns at 4%), NIS rules (72h, Ofgem/DESNZ, NCSC alongside), who may instruct CastleTech (Marcus Webb or James Whitworth, who is on leave) and the Trent Water consent rule. HMI-OPS-01: SCADA Live Status (all racks 28.0 C, SoC 72%), PLC-BMS register export ("The ESD trip will overwrite these registers; this file keeps what was in them."), Historian Trend Viewer. Historian minigame: mark the flat spot, ANNOTATE FINDING, pick one of three readings, CONFIRM. Hint "Not moving, but it was already like this before. Find where it starts." was useful. I marked 23:22; it snapped to the injection at 23:12:07 (36.5 C to a flat value, 8.5 C in 1 s). Picked "Written in": accepted. Badge doors to Battery Hall 1 and RFID key doors opened normally.
2. Battery Hall 1. Rack A2 dial: "51 C. The local analogue gauge for Rack A2. Twenty-three degrees above what SCADA says." Helen on radio: "Fifty-one on that dial? Come and tell me which one you believe." Objective became "Shut Down Hall 1 (ESD)". NIS clock (game time) started around 44:24 and counts down as play goes on. ESD button: lift guard, press, confirm ("Takes Racks A1 to A4 off charge, opens the DC contactors and starts forced cooling. Undoing it needs a manual reset at the hall panel."). esd_activated set. Good, earned moment.
3. Helen debrief: five hub options. Cost of ESD shown: "Half the site. Fifty megawatts off the grid". "What next?" answers "Message Marcus. Then the workshop." Clear next step.
4. Phone and workshop. Marcus asks for the ENG-02 jump server log and the SIS panel; says the NIS form is on the clipboard by the workshop door. Boundary Rules doc ("Jump server permits bidirectional RDP... Historian has its Modbus proxy enabled"). Trent shared-server extract shows svc.deploy writing print_driver_update.pkg at 02:31 and TW-WS-07 opening it at 05:52. HMI-ENG-02 Access Log Analyser (40 entries): found c.ellison from 10.2.4.12, ACTIVE since 01:47, CONTRACTOR; LOOK UP IP shows print server ALB-SRV-02 with Tor beaconing; INVESTIGATE shows Fosse Controls, DEPROVISIONED 2025-01-17, account not removed, default password. ENG TOOL HISTORY: WRITE_CONFIG 03:22 changed THERMAL_RUNAWAY_T 55 to 85 C and H2_ALARM 1.0 to 3.8%. Flagged and confirmed (jump_server_confirmed). Filing cabinet key lock opened via lock; SIS Requirements extract and Deferred Patch Risk Assessment inside. SIS panel "Compare with Certification Document": 85 C / 3.8% vs certified 55 C / 1.0%; tamper confirmed (sis_tamper_confirmed). Jump server cable: "Disconnect cable JS-SCADA-LAN?" confirmed; jump_server_isolated set. Marcus: "Who pulled the jump server cable? It needed doing. Tell me next time."
5. Decisions. Tom Hadley (CastleTech SOC): told him the shared server story; "svc.deploy? Isn't that your account?" - "It's ours... If someone's driving it, I've got an incident of my own". Chose "Yes. Tell them now, and say what we don't know yet." (trent_water_notified). Marcus "How far do we cut them off?": cut historian enterprise leg / leave and watch / shut SCADA down / let me think. Chose the historian leg (cost: lose dispatch feed and NESO reporting); network_isolation_authorised set. Tom: "I need the enterprise side shut off from SCADA" then "it has to come from someone on your authorised list"; chose "Marcus has signed it off. Ring him." Tom confirmed firewall rules, historian leg cut, CastleTech major incident started. contact_castletech completed; talk_to_priya_s opened.
6. NIS form. The clipboard form is read-only by design. Opening it showed no fields, but the HUD objective then read "Read the NIS form, then message Marcus Webb to send it" (0/1), which says so plainly. Stuck point: about 6 tool calls (a few minutes) when I first looked for inputs, before I read the objective pill; no peeking at scenario files was needed. Marcus phone thread, "About the NIS notification": "Before I sign it. Do we send what we've got, or wait till we know more?" with "1. Send it now with what we've got. We'll update it as we go." or "2. Hold it until we know how far they got, so the report is accurate." I chose 1. Marcus: "Right. Initial notification: an intrusion, safety setpoints changed at 03:22, the rest unknown. It goes to Ofgem, NCSC copied." "Where are we?" gives "Contained and notified. Priya from the NCSC is with you. Go through it with her."
7. Priya S. debrief (NCSC). Opens "Ready to go through it, or is there something to finish?" (a warning that the ending follows, good). She reflects the player's own actions back: "The ESD went in before the gas came up. That was the right time." / "You wanted the historian before you'd back the dial. Fair, as long as it's quick." / "You took ten seconds to save the BMS registers. The ESD wiped them." / "You pulled the jump server cable before Marcus knew about the session. My view is he should have been told first." / the historian cut "was the price of closing the second way in". Quiz-style choices: dial vs gauge ("Act on it"), did the SIS isolation claim hold (engineering port on the SCADA network), cable vs call Marcus first, patch vs defer, did Trent Water need telling under NIS (no, under thresholds, duty of care). Her answers confirm each choice; the tone is "nobody is being blamed". Closing lines: "Nothing that failed today was new. A commissioning link nobody closed, a dead account nobody removed, a patch nobody rescheduled. Each one was written down, accepted, and never looked at again." and "Helen didn't trust a perfect screen. Look after people like that." Then "Then thank you, all of you. My notes go to Marcus this week."
8. Ending. Credits arrived about 4 s after the last Priya line: scenario "Albion Battery Hall: Code Red", review log with outcomes tied to my choices ("Dial or screen: you wanted the historian first", "ESD pressed before the hydrogen alarm: Racks A1 to A4 off charge and cooling", "CONTROLS UNDER REVIEW", "MONITORING RESTORED"). brief showed missionEnd kind credits, closable false, exitMission true. Screenshot 05_credits.png.

Task order observed in the stored times: briefing 16:56, hall and ESD 16:58-16:59, workshop 17:00-17:03, cable 17:03, Trent Water and CastleTech 17:04-17:05, NIS 17:08, Priya 17:09.

## Drag and confusion
- NIS form: first look finds no fields; only the collapsed HUD objective says to message Marcus (finding 1, now MINOR). The phone is the only way to send it, so the form dialog itself could name that.
- HUD objective "0/2 Pull the jump server's network cable" while only one cable exists (finding 2).
- Historian chart needs precise marking; the hint text carried it.
- Phone chat history is the only place dialogue persists; fine.

Screenshots (main checkout tmp/handover/sis02/regress_1211/shots/): 01_historian.png, 02_dial.png, 03_boundary_doc.png, 04_cable.png, 05_credits.png.

## Meaningful choices
- Historian interpretation (written in vs natural).
- Tell Trent Water now vs wait (consent rule in the folder makes this a real choice).
- How far to cut the network: three options each with a stated cost.
- Who authorises the firewall change to CastleTech (the authorised-list gate).
Choices carry visible costs in the text, which works.

## What a new player learns (in their words)
"Never trust one sensor: the dial said 51 and SCADA said 28, and the historian line was flat because someone wrote it in. Press the ESD first, you don't need permission. A contractor account that was never removed was the way in. Tell the people who share your systems, and only the named person can instruct the supplier. The NIS report has a 72 hour clock."

## Scores (full run, 1-5)
Fun 4. Pacing 4 (briefing to ESD about 3 minutes; workshop is the longest stretch; the debrief is a long run of Priya lines before the first choice). Goal clarity 4 (one gap: finding 1). Teaching 5: concrete lessons (independent dial vs screen, ESD authority, dormant contractor account, safety system isolation, patch vs defer, NIS thresholds), each confirmed back to the player's own choices in the debrief and in the credits log.

## Findings
1. MINOR (was MAJOR pending). The NIS form is read-only by design and sending it is done by messaging Marcus on the phone (objective: "Read the NIS form, then message Marcus Webb to send it"). It is just unclear on first look: the form dialog shows no fields and no hint. Suggest a last line on the form such as "Message Marcus to send". New since 3 Dec? Unknown, not checked then.
2. MINOR. HUD showed "0/2" for "Pull the jump server's network cable" with one cable and one confirm. New since 3 Dec? Unknown. Not re-seen after the task completed.
3. MINOR. In battery_hall_1, `brief` lists scada_control_room objects as nearby and player y is negative (about -44 to -191). Probably a camera or layout quirk, no player-visible effect. New since 3 Dec? Unknown.
4. MINOR (a11y). The file window's close control has an empty label, reachable only by #pc-file-close. New since 3 Dec? Unknown.
5. MINOR (pacing). Priya's debrief runs 8 to 11 lines between choices several times; skippable only by reading. Not a defect, a drag for repeat players. New since 3 Dec? Unknown.
6. NOTE. Harness: converse regex "historian" matched a Helen reply and I picked the unintended "Neither..." option; harmless.
7. NOTE. tmp/keyless-3411.log lines carry no request id, so "Completed" lines cannot be paired to "Started" lines by id; I counted over the whole file instead.
No refused unlock, no broken lockless-door reach, no failed honest action, no stuck state.

## 4xx list
tmp/keyless-3411.log at the end of the run: 2576 "Started" lines, 0 lines matching `Completed [45][0-9][0-9]`. No 4xx or 5xx at all, so there is nothing to pair. (The only log noise is a Ruby 2.7 Net::Protocol constant warning at boot.)

## Ending, debrief, credits, stored score
All arrived. Debrief by Priya S., then credits (not closable, exitMission true). Stored score 100; 19 of 19 tasks; `__ending_committed` and `debrief_complete` set. Game 21569 on port 3411.

## Final cleanup state
Session 21569 stopped, keyless server on 3411 stopped and sprite restored by the end of the run (see the final message if any step failed).
