# sis02_energy blind regression run, 11 Dec (PARTIAL)

- Worktree HEAD at write time: 9e8650e917 (branch below the tested main commit ce6f6000fb; engine is main ce6f6000fb per brief)
- Game: 21569. Port: 3411 (keyless). Session: 21569.
- Verdict: no blocker through Stage 5 (decisions with CastleTech and Marcus). Not played to credits: tool-call budget reached with the NIS form open. Ending, debrief, credits and stored score are NOT verified.

## verify-run.rb
Not produced. `BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/verify-run.rb 21569` failed in the worktree with Bundler::GemNotFound (rubocop-rails-omakase 1.1.0, pg 1.4.4, puma 6.6.1, and about 20 more gems missing for ruby 2.7.8). This is an environment problem in the worktree, not the game. The resumer should run it from a checkout with gems installed (or `bundle install`).

## Stage notes (blind, screen text only)
Per-stage clock times were not recorded; session log is tools/playtest/sis02-regress-session.jsonl (start about 16:56).

0. Briefing, SCADA control room. Narrator: "Albion Energy Storage, on the Trent near Newark. Saturday, half past six." Helen Marsh hands over a hall badge: "Read the dial and come straight back." Tutorial prompt declined. Tasks: talk_to_helen, check_hmi_readings, read_incident_folder. Clear.
1. Control room recon. Incident Response Folder gives ESD rules ("Anyone may press an ESD station... You do not need permission"), hydrogen limits (1% alarm, 2% evacuate, burns at 4%), NIS rules (72h, Ofgem/DESNZ, NCSC alongside), who may instruct CastleTech (Marcus Webb or James Whitworth, who is on leave) and the Trent Water consent rule. HMI-OPS-01: SCADA Live Status (all racks 28.0 C, SoC 72%), PLC-BMS register export ("The ESD trip will overwrite these registers; this file keeps what was in them."), Historian Trend Viewer. Historian minigame: mark the flat spot, ANNOTATE FINDING, pick one of three readings, CONFIRM. Hint "Not moving, but it was already like this before. Find where it starts." was useful. I marked 23:22; it snapped to the injection at 23:12:07 (36.5 C to a flat value, 8.5 C in 1 s). Picked "Written in": accepted. Badge doors to Battery Hall 1 and RFID key doors opened normally.
2. Battery Hall 1. Rack A2 dial: "51 C. The local analogue gauge for Rack A2. Twenty-three degrees above what SCADA says." Helen on radio: "Fifty-one on that dial? Come and tell me which one you believe." Objective became "Shut Down Hall 1 (ESD)". NIS clock (game time) started around 44:24 and counts down as play goes on. ESD button: lift guard, press, confirm ("Takes Racks A1 to A4 off charge, opens the DC contactors and starts forced cooling. Undoing it needs a manual reset at the hall panel."). esd_activated set. Good, earned moment.
3. Helen debrief: five hub options. Cost of ESD shown: "Half the site. Fifty megawatts off the grid". "What next?" answers "Message Marcus. Then the workshop." Clear next step.
4. Phone and workshop. Marcus asks for the ENG-02 jump server log and the SIS panel; says the NIS form is on the clipboard by the workshop door. Boundary Rules doc ("Jump server permits bidirectional RDP... Historian has its Modbus proxy enabled"). Trent shared-server extract shows svc.deploy writing print_driver_update.pkg at 02:31 and TW-WS-07 opening it at 05:52. HMI-ENG-02 Access Log Analyser (40 entries): found c.ellison from 10.2.4.12, ACTIVE since 01:47, CONTRACTOR; LOOK UP IP shows print server ALB-SRV-02 with Tor beaconing; INVESTIGATE shows Fosse Controls, DEPROVISIONED 2025-01-17, account not removed, default password. ENG TOOL HISTORY: WRITE_CONFIG 03:22 changed THERMAL_RUNAWAY_T 55 to 85 C and H2_ALARM 1.0 to 3.8%. Flagged and confirmed (jump_server_confirmed). Filing cabinet key lock opened via lock; SIS Requirements extract and Deferred Patch Risk Assessment inside. SIS panel "Compare with Certification Document": 85 C / 3.8% vs certified 55 C / 1.0%; tamper confirmed (sis_tamper_confirmed). Jump server cable: "Disconnect cable JS-SCADA-LAN?" confirmed; jump_server_isolated set. Marcus: "Who pulled the jump server cable? It needed doing. Tell me next time."
5. Decisions. Tom Hadley (CastleTech SOC): told him the shared server story; "svc.deploy? Isn't that your account?" - "It's ours... If someone's driving it, I've got an incident of my own". Chose "Yes. Tell them now, and say what we don't know yet." (trent_water_notified). Marcus "How far do we cut them off?": cut historian enterprise leg / leave and watch / shut SCADA down / let me think. Chose the historian leg (cost: lose dispatch feed and NESO reporting); network_isolation_authorised set. Tom: "I need the enterprise side shut off from SCADA" then "it has to come from someone on your authorised list"; chose "Marcus has signed it off. Ring him." Tom confirmed firewall rules, historian leg cut, CastleTech major incident started. contact_castletech completed; talk_to_priya_s opened.
6. NIS form (in progress). Opened nis_notification_form by the workshop door. It displayed as a read-only game-display dialog: type INITIAL/UPDATE/FINAL, when aware, when started, what happened/affected/how they got in, safety systems affected, effect on service, actions taken, what you don't know yet, "Also told: Fire and rescue [ ] HSE [ ] NESO [ ] Others sharing your systems [ ]", signed off by the OT Security Manager. No input fields found in the visible DOM (only close buttons and the objectives toggle). See finding 1.

Open tasks at stop: complete_nis_form, talk_to_priya_s, call_trent_water (maybe already done).

## Drag and confusion
- Where the form is completed is unclear: the clipboard form looks read-only (finding 1).
- HUD objective "0/2 Pull the jump server's network cable" while only one cable exists (finding 2).
- Historian chart needs precise marking; the hint text carried it.
- Phone chat history is the only place dialogue persists; fine.

Screenshots (main checkout tmp/handover/sis02/regress_1211/shots/): 01_historian.png, 02_dial.png, 03_boundary_doc.png, 04_cable.png.

## Meaningful choices
- Historian interpretation (written in vs natural).
- Tell Trent Water now vs wait (consent rule in the folder makes this a real choice).
- How far to cut the network: three options each with a stated cost.
- Who authorises the firewall change to CastleTech (the authorised-list gate).
Choices carry visible costs in the text, which works.

## What a new player learns (in their words)
"Never trust one sensor: the dial said 51 and SCADA said 28, and the historian line was flat because someone wrote it in. Press the ESD first, you don't need permission. A contractor account that was never removed was the way in. Tell the people who share your systems, and only the named person can instruct the supplier. The NIS report has a 72 hour clock."

## Scores (partial play, 1-5)
Fun 4. Pacing 4 (briefing to ESD is fast; workshop is the longest stretch). Goal clarity 4 (one gap: the NIS form). Teaching 5.

## Findings
1. MAJOR? (unconfirmed) The NIS form appears read-only: no input visible after interacting with nis_notification_form; task complete_nis_form is still open. Either filling it is a separate step I missed (clipboard may be completed via Marcus or the phone) or it is broken. Resume step 1 settles it. New since 3 Dec? Unknown, form not checked then.
2. MINOR. HUD shows "0/2" for "Pull the jump server's network cable" with one cable and one confirm. New since 3 Dec? Unknown.
3. MINOR. In battery_hall_1, `brief` lists scada_control_room objects as nearby, and player y is negative (about -44 to -191). Probably a camera or layout quirk; no player-visible effect seen. New since 3 Dec? Unknown.
4. MINOR (a11y). The file window's close control has an empty label; reachable only by #pc-file-close. New since 3 Dec? Unknown.
5. NOTE. Harness: converse regex "historian" matched a Helen reply and I picked the unintended "Neither..." option; harmless.
6. NOTE. verify-run.rb could not run in the worktree (missing gems).
No refused unlock, no broken lockless-door reach, no failed honest action seen.

## 4xx list
tmp/keyless-3411.log: 2500 "Started" lines, 0 "Completed 4xx" lines (grep over the whole file, so no request-id pairing was needed). None seen.

## Ending, debrief, credits, stored score
Not reached. Not verified.

## HANDOVER
- Game 21569, server port 3411, browser session 21569 (still open). Run from the worktree .claude/worktrees/sis-regress; harness is `tools/playtest/cmd.sh 21569 '<json>'`.
- Stopped in scada_control_room with the NIS form game-display dialog open.
- Resume: `{"cmd":"mg","action":"close"}` (or dismiss), reopen `interact nis_notification_form` and look for how it is completed (maybe via Marcus on the phone); talk to Priya S.; optionally call Trent Water; then play to ending, debrief and credits. Re-run `await window.stateSync.sync()`, then verify-run.rb from a checkout with gems, and record the stored score. Re-check the 4xx grep.
- Cleanup when finished: `tools/playtest/session-stop.sh 21569`, `tools/playtest/stop-keyless-server.sh 3411`, `tools/playtest/restore-sprite.sh 21569`.
