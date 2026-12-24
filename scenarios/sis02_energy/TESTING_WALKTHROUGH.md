# Testing Walkthrough: Case 2, Albion Battery Hall Crisis
**Scenario**: `scenarios/sis02_energy/scenario.json.erb`  
**Last updated**: 12 December 2026

> **Checked against the scenario on 2026-12-12 at 60b173b31b (sis02 Slices 1 to 5).** Every step below was read against `scenario.json.erb`, the four ink files in `ink/` and the minigames the scenario uses; the quoted choice text is copied from the ink. This pass was a read of the files, not a replay in a browser. Where this document and the scenario disagree, the scenario wins. Earlier checks (13 Nov at da5f53f34, 11 Dec regression) covered the rooms, minigames and objects, which the Slice 1 to 5 work did not touch. The story is set on Saturday 21 March 2026 (earlier drafts used January 2025 dates). Facts: `information_pack.md` and `scenario.json.erb`; the October 2026 pass log is `PASS_PLAYTEST.md`.
>
> **Not findings:** after a reload the player respawns at the start point by design (`resume-spawn.js`); the Mission Brief popup reappears after a resume (`show_scenario_brief: "on_resume"`).

This document describes what a player does to complete the scenario from start to finish, step by step. It is a combined player guide and tester's checklist. Each step notes what global variable changes to expect and which tasks and aims should complete. The aims are not a strict chain: most can be done in several orders, and the section order below follows the usual route.

For known gaps, placeholder substitutions, and development status, see [TODO.md](./TODO.md).

---

## Before You Start

### Prerequisites
- Scenario validator passes: `ruby scripts/validate_scenario.rb scenarios/sis02_energy/scenario.json.erb`
- All four ink files compiled: `npc_helen_marsh.json`, `npc_marcus_webb.json`, `npc_tom_hadley.json`, `npc_priya_s.json` present in `ink/`
- ScadaHistorianMinigame: `historian_trend_viewer` sub-object inside `hmi_ops_01` (`type: scada_historian`, `minigameId: scada-historian`); `completionActions` fire directly; **no flag station**
- LogFilterMinigame: `hmi_eng_02` (`type: log_filter_terminal`, `minigameId: log-filter`); `requireAllTabs: true`. The task completes when the session is **flagged**; `jump_server_confirmed` follows once the engineering tool history tab has also been viewed. **No flag station**
- The mission is browser-only: no VMs, no flags, and the ending has no gate (`concludeRequires: {}`)

### Start Room
`scada_control_room`: Helen Marsh (tile 6,4) and the SCADA workstations. No objectives are active except the first aim (Understand the Facility State).

### The Phone
The player has an **Albion Site Phone** in their inventory from scenario start. It is a text thread with Marcus Webb and Tom Hadley (both unvoiced). Tom's opening line is preloaded into his thread at game start.

---

## Aim: Understand the Facility State (`assess_control_room`)

**Objective**: Get a briefing from Helen, review HMI-OPS-01, read the Incident Response folder.

### Step 1: Receive Helen's Arrival Briefing (automatic)

On scenario load, a `timedConversation` fires immediately for `helen_marsh` (delay: 0, waitForEvent: `game_loaded`, skipped if `briefing_played`). It opens on the site exterior, cuts to Hall 1, then to the control room, where Helen gives a short briefing about the uneventful handover and her unease with the screens.

**Verify:**
- Cutscene triggers automatically on room load; no player action needed
- `briefing_played` = `true` (set when the cutscene starts, prevents replay on resume)
- `helen_briefed` = `true` (set at the end of the `arrival_briefing` knot) and `talk_to_helen` completes
- Helen's `helen_briefed` eventMapping unlocks the Battery Hall 1 Walkdown aim. It does **not** complete `check_hmi_readings`: that task completes when the player reads the SCADA Live Status file on HMI-OPS-01 (Step 3)
- `helen_briefed` also starts both hydrogen timers (Step 18)
- If `battery_hall_badge_collected` is still false, Helen hands over the Battery Hall Access Badge in this scene

> **If the cutscene does not fire:** check `timedConversation.waitForEvent: "game_loaded"` in the scenario and confirm the engine fires `game_loaded`. Check `skipIfGlobal: briefing_played`: if this is a resumed session, the briefing is correctly skipped.

### Step 2: Talk to Helen Marsh (optional depth)

Walk up to Helen and interact. Her hub offers, depending on state:
- **What am I looking for in the hall?** (before the dial is read)
- **That dial in the hall. Which do we believe?** (after the dial is read, while `gauge_verdict` is empty; not once the gas alarm is up or the ESD went in before the dial). Choosing it sets `helen_gauge_asked`, so her radio never asks the same question again. The answers:
  - **The screen. It's calibrated and logged, and an old dial can stick.** (`gauge_verdict` = `screen`). If nothing has gone in yet (no ESD, no gas alarm, no historian proof, and `shutdown_argument` is not `hazard`), Helen takes up a hold: "You're the response team. I'll hold the ESD on your word." sets `esd_held_by_helen`. See "Helen's hold" below. Otherwise she says dials stick but do not climb twenty-three degrees, and sends the player to the historian.
  - **The dial. It's mechanical, and no network can touch what it reads.** (`dial`). "That's my bet."
  - **Neither yet. The historian will show which one has drifted.** (`historian`; after an ESD it reads "Neither. The ESD was a precaution, and the historian will show which one drifted.")
  - **Let me think about it.** (not after an ESD) leaves it unset.
- **About that dial again.** (after a verdict, before the historian): a one-line nudge to the historian
- **Should we shut Hall 1 down now?** (after the dial is read, before any ESD, no gas alarm; sets `shutdown_argument`). Answers: **Then press it. The dial is enough.** (`hazard`, and it ends Helen's hold), **Give me five minutes with the historian first.** (`evidence`), **Not sure yet.**
- **About shutting down.** (once an argument is set, before the ESD): she points at the stations
- **The historian's flat. What does that tell you?** (after the historian)
- **Tell me about the emergency shutdown.** and **More about the ESD.**
- **The SIS trip's at eighty-five. What does that mean?**, **More about the SIS.** and **Why wasn't the SIS patched?** (after `sis_tamper_confirmed`)
- **The hydrogen alarm. How bad is it?** (in a gas alarm)
- **What next?** and **I'll get on.**

**Helen's hold (new in Slice 3, no gate).** The hold is her decision, not a lock: every station stays live (`esd_stations_live` never changes) and the player can press any of them at any time. While the hold is up, her "What next?" answer adds "I'm holding off on your word. Anybody can still press the ESD, mind." The hold stops mattering at the first of:
- the historian proof (`historian_flatline_found`): her radio says "Dead flat since twelve minutes past eleven. I'm taking my hold off. Get that ESD in, then message Marcus." (or without "then message Marcus" once Marcus has been contacted);
- the gas alarm (`hydrogen_alarm`): the radio says "Gas alarm in Hall 1. The dial was right. Door station, now. I'm ringing the fire service." and `hold_ended_by_alarm` is set (Priya reads it);
- the player arguing for the hazard shutdown, either to Helen (**Then press it. The dial is enough.**) or to Marcus (**The dial says fifty-one. Shut down on the hazard, find the cause later.**): both clear `esd_held_by_helen`;
- an ESD press.

Only the hazard argument clears `esd_held_by_helen`. After the historian, the gas alarm or an ESD it stays `true` as history and Helen's, Marcus's and Priya's lines check the other globals to see whether the hold is still live.

**Verify**: choices return to the hub. Only the decision globals (`gauge_verdict`, `shutdown_argument`), `helen_gauge_asked`, `esd_held_by_helen` and `helen_patch_view_heard` change here. Exit via "I'll get on." -> `#exit_conversation`.

### Step 3: Open HMI-OPS-01 Workstation

Interact with the `hmi_ops_01` PC. **It is not locked**: there is no password and no sticky note (`locked: false`).

> **Click targets:** the Facility Status Board (a wall strip) overlaps the top two pixels of the PC sprite, and the Cup of coffee is within tap range. A click on the PC body raises the interaction menu with HMI-OPS-01 in it (choose it); the E key from the south, east or west opens the PC at once. The test bridge's `interact()` clicks the object's top-left origin, which falls inside the status board's hit box, so it reports the board instead. That is a harness artefact, not a game fault.

Inside the PC (container mode):
- **SCADA Live Status** text file: shows Battery Hall 1 at 28.0°C on all four racks, all alarms green. Read it. Sets `hmi_reviewed = true`, which completes `check_hmi_readings`.
- **Export PLC-BMS Register Table** text file: sets `bms_registers_exported`. Read **before** any ESD it also sets `bms_registers_saved` (Helen's mapping); after an ESD it shows the reset values. See Step 12 for the Marcus scene that points at it.
- **Historian Trend Viewer**: an in-game minigame (no VM). See Step 10.

**Verify**: `hmi_reviewed` = `true` after reading the Live Status file.

### Step 4: Read the Incident Response Folder

Find the `incident_response_folder` (a ring binder on the duty desk in the control room). Read it.

Contents: the ESD rule (anyone may press a station on a credible hazard, no permission needed), hydrogen thresholds (1.0% alarm, 2.0% evacuate, burns at 4.0%), the NIS Regulations 2018 notification duty (Ofgem and DESNZ as competent authority, NCSC told alongside, without undue delay and within 72 hours), who may instruct CastleTech, and the Trent Water shared infrastructure note. There is no COMAH content.

**Verify**: `incident_folder_read` = `true` -> Helen's eventMapping completes `read_incident_folder`.

### Step 5: View the Facility Alarm Panel (optional but recommended)

Interact with the `alarm_panel` on the west wall by the Battery Hall door. Opens the AlarmPanelMinigame: a live panel with 7 indicator lamps.

**Initial lamp state** (all globals false at start):
| Lamp | Initial state |
|------|--------------|
| BATTERY HALL 1 | GREEN, NORMAL |
| RACKS ISOLATED | OFF |
| SIS STATUS | GREEN, WITHIN SETPOINTS |
| JUMP SERVER | GREEN, CONNECTED |
| NETWORK STATUS | GREEN, NORMAL |
| H₂ GAS | GREEN, NORMAL (3-state: NORMAL, ADVISORY, EVACUATE) |
| SAFE STATE | OFF |

The alarm panel can be opened at any time to check the current facility state. As the scenario progresses, lamps change state in real time as globals update. Lamp variables: BATTERY HALL 1 follows `historian_flatline_found` (not the dial reading), RACKS ISOLATED follows `esd_activated`, SIS STATUS follows `sis_tamper_confirmed`, JUMP SERVER follows `jump_server_isolated`, NETWORK STATUS follows `scada_manual_mode` / `historian_leg_cut` / `network_isolated`, H₂ GAS follows `hydrogen_alarm` / `facility_evacuated`, SAFE STATE follows `facility_safe_state`.

**No global variable changes on interaction**: the alarm panel is a read-only status display.

### Step 5b: View the Network Architecture Diagram (optional)

Interact with `network_architecture_diagram` (`type: network_architecture`). Opens the Purdue model SVG minigame.

Shows: 6 Purdue levels, the site nodes, 5 attack paths with marching-ant animation, and a Trent Water sidebar. IT/OT boundary weaknesses (EN-001, EN-002, EN-011) are highlighted.

**Verify**: `network_architecture_reviewed` = `true` on first open. (Informational: not tied to any task or aim unlock.)

> **Aim completion**: the three tasks (`talk_to_helen`, `check_hmi_readings`, `read_incident_folder`) are each individually completable; the aim completes when all are done. The walkdown aim does not wait for that: Helen's `helen_briefed` mapping unlocks it.

---

## Aim: Battery Hall 1 Walkdown (`conduct_walkdown`)

**Objective**: Enter Battery Hall 1. Read the local dial gauge at Rack A2. Compare it with the HMI reading.

### Step 6: Receive the Battery Hall Access Badge from Helen

Helen holds the `Battery Hall Access Badge` keycard in her `itemsHeld` list. It is transferred to the player's inventory via `#give_item:keycard` in the Ink dialogue:

- **Happy path**: given during the `arrival_briefing` cutscene (if `battery_hall_badge_collected` is still `false` at that point).
- **Fallback path**: if the player reaches her `start` knot without the cutscene having run, the badge is given there.

**Verify**: `battery_hall_badge_collected` = `true` (set by `onPickup` on the badge item). The badge appears in inventory.

### Step 7: Enter Battery Hall 1

Use the badge on the north door RFID reader. The door unlocks.

**Verify**: `battery_hall_1` room is now accessible. Task `enter_battery_hall` complete (type: `enter_room`, fires on room entry).

### Step 8: Read the Local Dial Gauge (critical moment)

Find the `analog_thermometer` ("Local Dial Gauge: Rack A2") at the end of the first rack row. Interact with it.

The dial reads **51°C**. SCADA shows 28°C. The text flags the gauge as a legacy mechanical instrument on no network.

Also present in the battery hall (read for atmosphere and teaching content):
- **Battery Rack Status Panels (Digital)** (`rack_status_panel`): all showing 28.0°C, all green: the falsified data
- **H₂ Gas Detector Panel** (`hydrogen_detector`): 0.4% hydrogen by volume (10% LEL), rising; hardwired to the SIS and ventilation, not on SCADA
- **ESD Station: Inside Battery Hall 1** (`esd_pushbutton`), the fire suppression panel and the safety sign

**Verify**:
- `anomaly_detected` = `true` (set by `triggerOnInteract` on the gauge)
- Helen's texts come from her phone thread "Helen Marsh (radio)" (`helen_marsh_phone` on the site phone), so each arrives as a toast and stays in the phone's Messages list. Her mapping fires 3 seconds later, as a text asking which reading the player believes (one of three variants: normal ("Fifty-one on that dial? Come and tell me which one you believe."), "we needed that ESD" if the ESD went in before the dial was read, or no text at all in a gas alarm). The normal text is skipped if the player has already put the question to Helen in person (`helen_gauge_asked`), so she never asks twice
- Task `check_thermometer` complete (same eventMapping)
- The Check the Historian and Shut Down Hall 1 (ESD) aims unlock
- The alarm panel's BATTERY HALL 1 lamp does **not** change yet; it turns amber when the historian is found (Step 10)

---

## Aim: Check the Historian (`verify_anomaly`)

**Objective**: Return to HMI-OPS-01. Review the historian temperature trend. Annotate the flat-line anomaly.

### Step 9: Return to SCADA Control Room

Go south back to the control room.

### Step 10: Open the Historian Trend Viewer Minigame

On HMI-OPS-01, open the **Historian Trend Viewer** (sub-object inside the PC, `type: scada_historian`, `minigameId: scada-historian`). This is an in-game minigame; no external VM.

**What the minigame shows**: temperature trends for Battery Hall 1 Racks A1-A4 from 18:00 Friday to 06:30 Saturday (the window always ends at 06:30, so use 12h or 24h; at 1h, 3h and 6h the 23:12 step is off the chart). Normal racks show natural noise (about 0.3-0.5°C around a base near 30°C). Partway through the night, **all four racks go to a perfectly flat line**: zero variance. The chart draws raw values only: no red injection line, no "anomaly" tooltips, and the viewer does not say where the flat part starts. The player has to find it.

**Controls**:
- Rack selector tick boxes, time range buttons (12h and 24h show the step)
- **dZ/dt** toggle (rate-of-change overlay): sets `rate_of_change_viewed` = `true` (`progressActions: overlay_enabled`)
- **COMPARE RACKS** (side-by-side comparison): sets `compare_racks_viewed` = `true` (`progressActions: compare_racks_opened`). It shows all four racks together and a neutral banner; it no longer unlocks the annotation or names the time
- **Mark the moment**: click or tap a reading (or focus the chart with Tab, move the cursor with Left/Right, Shift+Left/Right for 10 readings, PageUp/PageDown for 60, Home/End, and press Enter or Space). Hover only shows the reading. The mark is judged. With a mouse or keyboard it must fall between 2 minutes before and 10 minutes after the first flat reading. A screen-pixel allowance helps fingers: a reading within 14 px after the cliff, or 4 px before it, also counts (measured on a 390px phone at 12h: about 13 minutes before and 31 minutes after). Too early gives "Still moving like a real sensor reading. The moment is later."; too late gives "Not moving, but it was already like this before. Find where it starts.", or, when the start is off the left edge of a short range (1h, 3h, 6h), "The start is before this time range: widen the range." An accepted mark draws a grey mark line and the hint reads "Marked 23:12:07. Now say what the data shows: press [ANNOTATE FINDING]." The button is locked until then ("Mark the moment on the chart first.")
- Press **[ANNOTATE FINDING]**. The report shows the variable and the marked time and asks **"What does the data show from that moment?"** with three choices: "Real cooling: the cells cooled fast, then held a steady temperature.", "Written in: values were put into the system, not read from the sensor." (right) and "Sensor dropout: the sensor failed, so the historian repeats its last good reading." The two wrong ones each give a one-line reason from the data (cooling: cells cannot cool by 8.5°C in 1 second, and a real sensor never reads exactly the same for hours) and are marked "(ruled out)"; the player chooses again. There is one X, the scene X at the top right: while the question is up it closes the report and keeps the mark, and ANNOTATE reopens it. Only the right choice shows the finding and interpretation rows and one confirm button; the scene X stays on screen and closes the report (Esc too). The chart then gains the red injection line and anomaly tooltips. Confirming fires `completionActions`. Reopening the viewer after confirming starts already revealed. **No flag station.** Esc closes the report first, and closes the viewer when no report is open.

**Verify**:
- `historian_flatline_found` = `true` (`completionActions: set_global`)
- Task `review_historian` complete (`completionActions: complete_task`)
- Helen's mapping on `historian_flatline_found` sets `incident_aware` (which **starts the NIS clock**, Step 27) and unlocks the Message Marcus Webb aim
- Helen sends a text 2.5 s later: the data has been flat since twelve minutes past eleven and someone is writing it. It ends with "Get that ESD in, then message Marcus" or a shorter form, depending on whether the ESD has gone in and Marcus has been contacted. If Helen is holding the ESD on the player's word about the screen, the same text says "I'm taking my hold off" before "Get that ESD in" (see Step 2)
- The alarm panel's BATTERY HALL 1 lamp changes to AMBER, ANOMALY DETECTED

### Press an ESD station now (do Steps 17 and 18 here)

Before going on to Marcus, the workshop or the jump server, press an ESD station for Battery Hall 1 (Steps 17 and 18 below; they stay under the ESD aim to keep the aim headings together). The hydrogen timers started when Helen briefed the player: the gas alarm fires at 25 minutes and an unclosable evacuation scene at 43 minutes skips `press_esd_button`, so a slow in-order run that leaves the ESD until after the jump server fails the Step 18 Verify block. Helen's own text after the historian says the same: ESD first, then Marcus.

### Step 11: Talk to Helen About the Historian (optional)

Return to Helen. Hub option: **The historian's flat. What does that tell you?** (`historian_anomaly`). She explains that real sensors have noise and that a perfectly flat line since 23:12 means the data is synthetic.

---

## Aim: Message Marcus Webb and Investigate (`contact_marcus_investigate`)

**Objective**: Message Marcus Webb. Find the Engineering Workshop RFID key. Unlock the workshop. Identify and flag the attacker's session on the jump server.

### Step 12: Message Marcus Webb

Open the **Albion Site Phone** inventory item. Select **Marcus Webb**. This opens the `npc_marcus_webb` text thread. It is texts, not a call, and it is unvoiced.

His first message is "Helen said you'd be in touch. Whitworth's on leave, so it's me and Helen this morning. What have you got?" It does not say where the workshop key is. That sets `marcus_webb_contacted` = `true` and completes `call_marcus_initial`. The first-message options depend on state (nothing is locked behind the choice):
- **The dial at Rack A2 has hit fifty-one. The HMI says twenty-eight.** (after the dial is read, not after the evacuation)
- **The historian's been flat at twenty-eight since 23:12.** (after the historian)
- **ENG-02 shows c.ellison on the jump server since 01:47.** (after the log filter; goes straight to his session briefing, Step 16)
- **We've pressed the ESD on Hall 1 already.** (ESD in, dial and historian not yet found)
- **Hall 1's in gas alarm. Nobody's read the dial yet.** (gas alarm, ESD not in, nothing found)
- **Hall 1's on fire. Helen got everyone out.** (after the evacuation)
- **Nothing solid yet. Helen doesn't like the look of the screens.** (nothing found, no alarm): he asks for the dial or the historian and goes to the hub with no further pointers

After the evidence options he adds, only for things not yet done: the gas-alarm door-station line, "Helen says Hall 1's already off. Good.", and "Get into the workshop and open the jump server log on ENG-02. The key's in the duty desk drawer." (until the session is confirmed) and "And look at the SIS panel while you're there." (until the SIS tamper is confirmed). The key location is therefore given only after the player reports something, not in his opening line.

Marcus **does not authorise the ESD**. Anyone may press a station (see Step 17); there is no authorisation text and no gate on it.

**The phone hub shows at most four choices a screen** (Slice 4; the phone's choice area used to scroll). "Where are we?" and "That's all for now." always stay on the main screen. The open topics are ranked, safety first, in this order: the ESD arguments, the NIS notification, the jump server session or isolation scope, Tom's sign-off, the boundary, the SIS patch, "What am I looking for on the jump server?". With two or fewer topics open they all show. With more, the main screen shows only the first plus **Something else.**, which opens a second screen with the next three topics and **Back.** (or the next two, **More.** and **Back.** when more than three remain). **More.** opens a third screen with the rest and **Back.** The topics, with the text as it appears:
- **I think Hall 1 should come off now.** (the shutdown argument; sets `shutdown_argument`; needs the dial read, no ESD, no gas alarm). Marcus argues for the logs first; the answers are **The dial says fifty-one. Shut down on the hazard, find the cause later.** (`hazard`, and it ends Helen's hold) and **Understood. I'll get you the logs first.** (`evidence`)
- **We're pressing the ESD now.** (after the hazard argument: the evidence scene on the PLC-BMS registers; answers **I'll save the registers, then press it.** and **No. We press it now.**; sets `evidence_before_esd`)
- **About the NIS notification.** and its follow-ons (Step 27)
- **What am I looking for on the jump server?** (until the session is confirmed)
- **Has anyone ever written up that jump server?** (sets `en001_claim_assessed`), then **About that boundary again.**
- **Why was the SIS patch deferred?** (after `sis_tamper_confirmed`)
- **Where are we?** (status line by state; with Helen holding the ESD it says "Helen's holding the ESD on your call. Get the evidence, one way or the other. If the screen's wrong, the hall's still on charge.")

**Verify**: `marcus_webb_contacted` = `true`; `call_marcus_initial` complete. This does **not** unlock "Isolate the Attacker": that aim opens when the jump server session is found (Step 15).

### Step 13: Find the Engineering Workshop RFID Key

Search the **Duty Officer Desk** (`duty_officer_desk`, in `scada_control_room`). It is unlocked. Inside: the `Engineering Workshop RFID Key` keycard. Marcus and the desk's handover sheet both point to it.

**Verify**: Key in inventory. Task `find_workshop_key` complete (type: `collect_items`, `workshop_key_group`).

### Step 14: Unlock the Engineering Workshop

Use the Engineering Workshop RFID Key on the east door RFID reader.

**Verify**: `engineering_workshop` room accessible. Task `unlock_workshop` complete (type: `unlock_room`).

### Step 15: Investigate the Jump Server

Enter the Engineering Workshop. Objects in this room include:

**Read the Jump Server Rack** (`jump_server_rack`). Shows:
- Active RDP session: `c.ellison` (a local account), started 01:47, from `10.2.4.12` (ALB-SRV-02, an enterprise server), 4h 43m at 06:30
- The account left 14 months ago, so the session should not exist; the cable to the SCADA switch is on the right-side panel, labelled JS-SCADA-LAN

**Open HMI-ENG-02 Engineering Workstation** (`hmi_eng_02`, `type: log_filter_terminal`, `minigameId: log-filter`). This is an in-game minigame; no external VM.

**Main tab: Jump Server Access Log** (40 entries, 12 to 21 March 2026): normal sessions use internal engineering addresses (10.4.22.x), all `CLOSED`. The anomalous entry:

| Field | Value |
|-------|-------|
| Timestamp | 2026-03-21 01:47 |
| Account | `c.ellison` |
| Source IP | `10.2.4.12` (ALB-SRV-02, a print management server on the enterprise VLAN) |
| Duration | 04:43+ |
| Status | **ACTIVE** |
| Access Level | CONTRACTOR |

**Controls**: select a row to open SESSION DETAIL, which has **[LOOK UP IP]**, **[INVESTIGATE ACCOUNT]** and **[FLAG SESSION]** (available on every row; a wrong row gets a "not this one" message).
- The IP lookup shows an internal address on the enterprise VLAN, a print management server that nobody logs in from, with a firewall note about HTTPS to Tor exit `198.51.100.45` every 15 minutes since 3 March (sets `jump_server_threat_intel_viewed`)
- The account history shows `c.ellison` as a commissioning engineer for Fosse Controls, deprovisioned 2025-01-17, with the jump server's **local account not removed** and the default password never changed
- **[FLAG SESSION]** on the c.ellison row opens "CONFIRM SESSION FLAG" with **[CONFIRM: FLAG ACTIVE SESSION]** and the X (Esc too) to go back

**Second tab: ENG TOOL HISTORY** (`sis_audit`): the engineering workstation's own record of SIS configurator commands. The safety controller keeps no change log, so this is the only trace. At 03:22 the c.ellison session wrote `THERMAL_RUNAWAY_T` 55°C to 85°C and `H2_ALARM_THRESHOLD` 1.0% to 3.8% by volume, with no change request. A 06:00 BACKUP_FAILED line closes the list.

> **`requireAllTabs: true` and the flag step.** Completion needs the **session flagged** *and* the ENG TOOL HISTORY tab viewed. The task `identify_rdp_session` completes on the flag confirm alone (`flagActions`), and its title now says to flag the session. `jump_server_confirmed` is set by the completion actions once both parts are done. Closing the window after the flag but before the tab sets it too; `sis_audit_reviewed` stays false until the tab is opened. Viewing both tabs and looking up the IP completes nothing on its own. After the flag, if the tab has not yet been viewed, a prompt with **[VIEW ENG TOOL HISTORY →]** appears in the session detail; before the flag there is no such prompt.

**Verify**:
- `sis_audit_reviewed` = `true` (`progressActions: tab_viewed:sis_audit`)
- `jump_server_threat_intel_viewed` = `true` (`progressActions: threat_intel_opened`)
- Task `identify_rdp_session` complete at the flag confirm
- `jump_server_confirmed` = `true` after flag and tab, or on closing after the flag (`completionActions: set_global`)
- Helen's mapping on `jump_server_confirmed` sets `incident_aware` and unlocks the Investigate the SIS and Isolate the Attacker aims
- Helen sends a text 2 s later about the Ellison account, that it was left over a year, and that the engineering workstation can reach the safety controller: have a look at the SIS panel
- Tom Hadley's mapping on `jump_server_confirmed` unlocks the optional Warn Trent Water aim and sends a text 9 s later about a file written to the shared server and opened on a Trent Water PC
- If `castletech_contacted` is still false after 7 minutes, Tom adds a nudge that he is still available (`timedMessages`)
- The HMI-ENG-02 log shows the session as CLOSED once the jump server cable has been pulled (Step 19)

### Step 16: Message Marcus Again (optional, important depth)

Text Marcus. The hub (at most four choices a screen, see Step 12) now includes:
- **ENG-02 shows c.ellison on the jump server since 01:47.** (`rdp_session_confirmed`): Marcus explains the dormant Fosse Controls account and the print-server source, mentions the second way in through the historian proxy, tells the player to pull the physical cable (this sets `cable_pull_agreed`), and says to message Tom for the enterprise side. It also sets `network_isolation_authorised` (his sign-off for CastleTech) and opens the next two options
- **How far do we cut them off?** (`isolation_scope`): cut the historian's enterprise leg too, leave the historian connected and watch it, or shut SCADA down (Hall 2 on manual rounds). Sets `isolation_scope`; "Let me think." leaves it unset
- **About the NIS notification.** (see Step 27)
- **Has anyone ever written up that jump server?** (`claim_en001`; sets `en001_claim_assessed`), then **About that boundary again.** (why it was not fixed, **Why wasn't it fixed?**; his air-gap view, **What should the safety system's network look like?**, sets `marcus_airgap_view_heard`)
- **Why was the SIS patch deferred?** (after `sis_tamper_confirmed`)
- **Tom at CastleTech needs your sign-off to isolate.** (after Tom has asked; Marcus will not sign if the player has no evidence at all yet: "Isolate on what? I'm not cutting the enterprise side off on a hunch.". With evidence: "Signed off. Tell Tom to ring me and I'll confirm.")
- **Where are we?** and **That's all for now.**

On the isolation scope screen the answers are **Cut the historian's enterprise leg too. We can live without the feed.**, **Leave the historian. Watch it, and cut it if it moves.**, **Shut SCADA down. Hall 2 gets manual rounds.** and **Let me think.**

---

## Aim: Shut Down Hall 1 (ESD) (`initiate_esd`)

**Objective**: Press an emergency shutdown station for Battery Hall 1.

### Step 17: Choose a station

There are three ESD stations, all wired to the same relays and **none gated** (`esd_stations_live` is always true):
- `esd_station_hall_door`: on the control room wall by the Battery Hall 1 door, outside the hall (the one to use in a gas alarm)
- `esd_station_console`: on the control room operator console
- `esd_pushbutton`: inside Battery Hall 1, labelled for use outside a gas alarm

### Step 18: Press the ESD Pushbutton (critical moment)

Interact with a station. The flow:
1. The ESD panel opens with the status "Flip guard to arm ESD control."
2. Flip the yellow guard (click it); the guard opens and the button arms. (In the harness, the guard and button have no accessible labels; click the `.esd-guard` element.)
3. Press the button: a confirmation modal "CONFIRM EMERGENCY SHUTDOWN?" shows what it does (takes Racks A1 to A4 off charge, opens the DC contactors, starts forced cooling, needs a manual reset at the hall panel) with **CONFIRM - INITIATE SHUTDOWN** and the X (Esc too) to go back
4. Confirm: ESD activates

**Verify**:
- `esd_activated` = `true` (completion action) and `press_esd_button` completes
- Both hydrogen timers cancel
- Helen's text arrives after about 2 s, one of several variants: "good call" if the ESD followed the dial before the historian; "nobody's read the dial yet" if pressed before the dial; a plain "the A racks are off charge" otherwise, with "now get them off our network" once the session is found; "ESD's in. I held off, and you didn't need my say-so. Right call." if the player pressed on the dial while Helen was holding (the "good call" text is not sent then); a scold if the inside station was pressed in a gas alarm
- **Alarm panel**: RACKS ISOLATED lamp changes to GREEN, ESD ACTIVATED

> **Early ESD flags**: pressed before the historian was found, `early_esd_activation` = `true`; pressed before the dial was read, `esd_before_dial` = `true` as well. Neither blocks the ESD. If the gas alarm has already gone off, both are cleared (a press in a gas alarm is never "early"). The inside station also sets `esd_pressed_inside_in_alarm` during a gas alarm.

### Hydrogen timers (run from the end of Helen's briefing)

Both start on `helen_briefed` and cancel on any ESD. A third, silent timer `h2_trace` also starts there:
- **T+15 min**: `h2_trace` = `true`. Only if Helen is still holding the ESD on the player's word (`esd_held_by_helen`, no ESD, no historian proof, no `hazard` argument), she texts "Trace of hydrogen on the Hall 1 sensor. Not at alarm yet. I'm still holding, on your word." Nobody else gets this text.
- **T+25 min**: `hydrogen_alarm` = `true`. Hall 1 racks pulse, the H₂ GAS lamp goes AMBER (ADVISORY), Helen texts to stay out and use the door station, and the fire service is called. Exactly one alarm text plays: the usual "Hydrogen alarm in Hall 1. One per cent and rising. Stay out of the hall and use the station by the door. I'm ringing the fire service." (not held, or the hold was already lifted at the historian), or "Gas alarm in Hall 1. The dial was right. Door station, now. I'm ringing the fire service." when the hold was still live (this also sets `hold_ended_by_alarm`). If the dial has not been read, the walkdown tasks are skipped and the historian and ESD aims open
- Entering Hall 1 from the control room during the alarm sets `entered_hall_in_gas_alarm` and Helen barks "Out of that hall" (`room_entered:battery_hall_1`; entry from the workshop does not count)
- **T+43 min** (ESD still not pressed): `facility_evacuated` = `true`. Helen's `evacuation_scene` plays over the site exterior (not closable): she presses the console ESD on the way out and Hall 1 is lost. This sets `esd_activated` and `priya_s_visible`, **skips** `press_esd_button`, and Marcus texts 20 s later. The H₂ GAS lamp goes RED (EVACUATE). This is the correct response, not a failure: the debrief still runs, with the title "HALL 1 LOST, EVERYONE OUT"

---

## Aims: Cut the Jump Server Off (`cut_jump_server`) and Isolate the Attacker (`isolate_network`)

**Objectives**: Pull the jump server Ethernet cable (`cut_jump_server`, Step 19). Get CastleTech to isolate the enterprise side (`isolate_network`, Step 20).

Both aims open when the jump server session is found (Step 15). They can be done in either order. Marcus recommends cable first, then CastleTech. The debrief needs both.

### Step 19: Pull the Jump Server Ethernet Cable

Return to the Engineering Workshop. Find the `jump_server_cable`. Interact with it: a confirm asks "Disconnect cable JS-SCADA-LAN?" with one button, **Disconnect**, and the X (Esc too) to leave it. Choose **Disconnect**.

**Verify**:
- `jump_server_isolated` = `true` (set by the confirm's Disconnect button) and Helen's mapping completes `pull_ethernet_cable`
- Marcus texts after 1.5 s. The wording depends on whether he had told the player to pull it (`cable_pull_agreed`), on `isolation_scope` and on whether CastleTech have already acted. If he had not agreed, he texts that someone pulled it without telling him
- **Alarm panel**: JUMP SERVER lamp changes to AMBER, ISOLATED
- The HMI-ENG-02 log shows the c.ellison session as CLOSED ("CUT: cable pulled")

> **Design note**: the cable object is always accessible (a solenoid-locked panel was never implemented).

### Step 20: Message Tom Hadley (CastleTech SOC)

Open the phone. Select **Tom Hadley**. The first-message options:
- Your message about the shared server and Trent Water (after the session is found)
- **We think something's wrong at Albion. Possibly the control systems.** -> Tom sees nothing on the enterprise side
- **Can you check the jump server for me?** -> on the edge of what CastleTech see; session logs are OT side
- **I need the enterprise side shut off from SCADA.** -> the isolation request

His hub also has **What exactly do you monitor for us?** (his scope excludes OT) and, after the session is found, **Now we've found that session. Would OT monitoring have caught it?**

**Isolation request**: Tom says a boundary change must come from someone on Albion's authorised list and he will ring them back on the number CastleTech hold. He asks who is signing it off. Choices:
- **Marcus has signed it off. Ring him.** If Marcus has already signed off (`network_isolation_authorised`, set in Step 16 or by Marcus's hub option), Tom confirms and acts. If not, Tom rings, Marcus has not heard, and he will not act: `tom_refused_unverified` and `tom_told_false_authority` are set and the player must get Marcus to message him
- **I'm running the response. My say-so should do.** -> refused (`tom_refused_unverified`); Tom asks for Marcus
- **I'm not on your list. I'll get Marcus.**

The routes stay open until CastleTech act, so an honest request can follow a refusal.

When Tom acts he reports the enterprise-to-SCADA block and the jump server's enterprise side, plus a line for the chosen `isolation_scope`.

**Verify**:
- `castletech_contacted` = `true` (set in the ink)
- Tom's mapping on `castletech_contacted` sets `network_isolated` = `true` (and `incident_aware`); `contact_castletech` completes at his `post_isolation` knot
- Marcus texts after 1 s about the enterprise side being shut and the notification (the wording depends on `esd_activated` and the form state)
- Helen's mappings set `facility_safe_state` = `true` once `esd_activated` and `network_isolated` are both true (in either order), then `priya_s_visible` = `true`
- Helen texts 5 s after the safe state (the wording depends on the NIS notification state)
- **Priya S. appears** in the SCADA Control Room (she is `initiallyHidden`) with a bark telling the player to finish what they are doing and then find her. **No debrief opens automatically.** Her mapping unlocks the Post-Incident Debrief aim
- **Alarm panel**: NETWORK STATUS lamp changes to RED, ENTERPRISE CUT OFF (SCADA MANUAL MODE if the scope was SCADA; HISTORIAN ALSO CUT if the scope was the historian leg); SAFE STATE lamp changes to GREEN, SAFE STATE ACHIEVED

> **Tom's post-isolation sequence**: after confirming isolation, Tom continues into the Trent Water topic (`trent_water_topic`) if the session has been found and the topic has not yet been raised (see Step 28).

---

## Aim: Investigate the SIS (`investigate_sis`)

**Objective**: Read the SIS configuration panel. Locate and read the SIS certification extract. Report the changes.

The aim opens when the jump server session is found (or when Message Marcus Webb and Investigate completes). It can be completed in parallel with the ESD and isolation aims; the workshop is accessible from Step 14.

### Step 21: Open the SIS Configuration Panel (Step 1 of 3)

In the Engineering Workshop, find the `sis_config_panel` (`type: sis_config_panel`). Interact with it. It opens the SIS Configuration Threshold minigame.

The minigame shows a table of SIS setpoints with deviation status:

| Parameter | Current Value | Status |
|-----------|--------------|--------|
| THERMAL_RUNAWAY_THRESHOLD | 85C | AMBER |
| H2_ALARM_THRESHOLD | 3.8% vol | AMBER |
| CHARGE_INHIBIT_TEMP | 45C | GREEN |

Clicking an AMBER row shows the detail text. Each row shows when it was last changed and by what. Certified values are not shown here: they appear only after **Compare with Certification Document**, which stays disabled until `sis_certification_seen = true`, and so is **Confirm SIS Tamper - Report to Security**. A "[!] Certification document needed to confirm tampering" line says why.

**Verify**:
- `sis_config_seen` = `true` (set when the minigame opens)
- Helen's eventMapping completes `read_sis_config`

### Step 22: Get the Filing Cabinet Key

The `Filing Cabinet Key` (an Albion keyring labelled ICS Docs) is on the lower desk by the electronics benches. Pick it up.

### Step 23: Open the Filing Cabinet

Interact with `engineering_filing_cabinet`. It is key-locked with a 4-pin tumbler (`keyPins: [35, 55, 45, 25]`). Use the filing cabinet key to open it.

Inside: two documents.

### Step 24: Read the SIS Certification Document (Step 2 of 3)

Read the **SIS Safety Requirements Specification (extract)**.

Shows certified setpoints: thermal trip 55°C, hydrogen alarm 1.0% by volume, charge inhibit 45°C. Also records the firmware advisory (SA-2024-09: configuration writes with no authentication and no change log), the deferral of the fix, and its estimate of eight weeks and £180,000.

**Verify**:
- `sis_certification_seen` = `true` (set by `onRead`)
- Helen's eventMapping completes `find_certification_doc`

### Step 24b: Confirm SIS Tamper on Config Panel (Step 3 of 3)

Return to the `sis_config_panel` and interact with it again. The **Compare with Certification Document** button is now enabled.

- Click **Compare with Certification Document** to see a side-by-side comparison of current and certified values (55C, 1.0% vol, 45C beside the current ones)
- Click **Confirm SIS Tamper - Report to Security**; a dialog "Confirm SIS Tamper Report" has the X and one **Confirm Tamper Report** button (the X and Esc go back without reporting)

**Verify**:
- `sis_tamper_confirmed` = `true` (set by the minigame's Confirm) and `confirm_sis_tamper` completes
- Helen's mapping on `sis_tamper_confirmed` also sets `incident_aware`
- Helen's hub shows the SIS and patch options; Marcus's hub shows **Why was the SIS patch deferred?**
- **Alarm panel**: SIS STATUS lamp changes to RED, SETPOINT DEVIATION (flashing)

### Step 25: Read the Deferred Patch Risk Assessment (optional)

Read the second document in the cabinet: **Deferred Patch Risk Assessment** (authored by Marcus Webb, September 2024).

Shows: the vulnerability, the recommendation to patch at the next window, deferral approved by the General Manager, and the compensating control (managed SOC monitoring) with a review date of March 2025 marked NOT REVIEWED. No variable changes: context and teaching content for the debrief.

### Step 26: Talk to Helen About the SIS Compromise (optional depth)

Return to Helen. New hub options after `sis_tamper_confirmed`:
- **The SIS trip's at eighty-five. What does that mean?** (`sis_compromise`), with sub-options on how they got in and how the 03:22 time is known (`sis_more`)
- **Why wasn't the SIS patched?** (`patch_situation`): the deferral and what patching means; sets `helen_patch_view_heard`

Other workshop objects: the IT/OT Boundary Rules Document (noticeboard), an engineering laptop, and the Shared File Server Access Extract (see Step 28).

---

## Aim: Send the NIS Notification (`nis_notification`)

**Objective**: Read the NIS form, then check Marcus Webb's draft of the initial notification and tell him whether to send it to Ofgem now or hold it (NCSC copied). The task reads "Read the NIS form, then finish Marcus Webb's draft".

The aim opens when Message Marcus Webb and Investigate completes.

### Step 27: Read the NIS Notification Form, then work Marcus's draft

Find the `nis_notification_form` on the wall clipboard in the SCADA Control Room (below the workshop door, on the east wall). Read it.

The form is blank: operator, OES reference, Ofgem as recipient with the NCSC copied, and fields to complete. Reading it does **not** send anything.

**Verify**: `nis_form_read` = `true` (set by `onRead`).

Then message Marcus. The NIS topic is open once the team knows of the incident by any route (historian, jump server session, SIS tamper, evacuation, isolation) and the notification has not gone. It is ranked second, behind the ESD arguments, so with several topics open it may sit behind **Something else.** (Step 12). It changes with state:

1. **About the NIS notification.** before the form is read: Marcus explains once that Albion is a designated OES, the notification goes to Ofgem jointly with DESNZ with the NCSC told alongside, without undue delay and within seventy-two hours at the outside, and that the form is on the clipboard by the workshop door ("Read it, then message me."). Sets `nis_briefed`. Asked again, he only repeats where the clipboard is.
2. **About the NIS notification.** after the form is read (and the draft not yet opened): "I've started the draft. Fix what's wrong, and say what we don't know yet." Sets `nis_briefed` too, so a player who read the clipboard first still counts as briefed (Priya reads it). The concern-form opens over the phone after about a second (the phone must stay open; there is no `#exit_conversation` on that line).
3. **Open the draft again.** if the form was closed with the X (nothing is saved): "Back to my draft. I didn't keep your earlier changes." The form reopens with the draft reset.
4. **The draft's ready to go.** once the form was closed with **Done** (`nis_report_done` = `true`). The phone reopens straight on the send/hold question below, once (`nis_decision_asked`), unless a safety item (the shutdown argument or the ESD choice) is open: that comes first and the question follows on the next hub run. After a hold, or after leaving the question with the X, the normal hub shows and this choice carries the decision.

**The draft** (concern-form, exercise `nis_initial`, title "NIS initial notification: Albion Energy Storage", intro "Marcus's draft. It goes to Ofgem as written."). Five groups: What happened, What's affected, What we've done, When, Not yet known (last). Chips offered depend on what the player has found (a chip is hidden unless its global is true):

| Group | Chip | Shown when |
|-------|------|-----------|
| What happened | "Historian feed frozen; operator screens showed false readings" (prefilled) | historian found |
| | "Safety system logic changed without authorisation" | SIS tamper confirmed |
| | "Unauthorised remote session on the engineering jump server" | jump server confirmed |
| | "They got in through the engineering jump server" (prefilled, an overclaim) | jump server **not** yet confirmed |
| What's affected | "Hall 1 battery storage control and safety systems" (prefilled) | always |
| | "Hall 1 overcharged; frequency blip on the local feeder" | always |
| What we've done | "Hall 1 shut down on the emergency stop" | ESD in |
| | "Jump server isolated from the control network" | enterprise side isolated (`network_isolated`) |
| | "Site evacuated; fire service called" | evacuation |
| When | "Detected this morning at the Hall 1 battery storage" (prefilled) | always |
| | "Historian readings frozen from 23:12" | historian found |
| | "Remote session on the jump server from 01:47" | jump server confirmed |
| Not yet known | "How they got in" (required) | jump server not yet confirmed |
| | "How they got in" (the session is found, but the first way in is still open: a fair answer) | jump server confirmed |
| | "Whether the safety system was changed" (required) | SIS tamper not yet confirmed |
| | same label (stale) | SIS tamper confirmed |
| | "Whether data was taken" (required) | always |

There are also two conclusion chips (only one can be kept): "Cause: ransomware attack" (prefilled) and "Incident contained, no further risk". The form needs at least four facts, will not finish with a conclusion in it (it gives the reason on the chip: nobody has seen a ransom note, or nobody knows how far they got), and will not finish while a required "not yet known" chip is missing ("Ofgem will ask what we don't know yet. Look down the Not yet known list again.", which names the group and no chip). Rows in the draft panel read "In the draft, what happened: ...", and "In the draft, not yet known: ..." for the unknowns. The player presses **Check my report**, then **Done** appears. The X abandons the draft and the phone stays closed. The `nis_report_picked_<chip id>` globals record what was in the draft at Done.

A minimal run (nothing investigated) removes the jump server claim and the ransomware conclusion and adds the three required unknowns. A player who found things sees the true chips unticked, and two "Not yet known" chips for things they have looked into. Ticking "Whether the safety system was changed" after confirming the change is wrong, and Priya says so. Ticking "How they got in" after finding the jump server session is accepted: the form's note says "Leaving it unknown is fair... Report the session itself as something you do know."; Priya says nothing against it, and it doesn't lose the player her "in good time" line.

**Send or hold.** After Done the phone reopens on this question once (`nis_decision_asked`; **The draft's ready to go.** is not shown first). After a hold, or if the question was left with the X, **The draft's ready to go.** brings it back. The question: "Before I sign it. Do we send what we've got, or wait till we know more?":
- **Send it now, as an initial report.** -> `nis_send`
- **Hold it until we know how far they got.** -> `nis_initial_choice` = `"wait"`. "Getting it right matters, fair. But the clock runs from when we knew, not from when we're sure." Then **Fine. Send what we know.** or **No. We wait.** ("Then I'll hold it. Ofgem will still ask when we became aware.")
- once holding, the options become **Send it now...** and **Not yet. Still holding.**; otherwise a third choice, **Not yet. Something else first.**, goes to the hub

**Verify** (send):
- `nis_notified` = `true` (set in `nis_send`) and `nis_initial_choice` = `"now"` if not already `"wait"`; `complete_nis_form` completes
- Marcus says "Sent. Ofgem have it, NCSC copied. We update it as we learn more." Then, only if they apply: "It names the jump server as the way in, and we haven't checked ENG-02. That will need correcting." (draft kept the overclaim and ENG-02 was not confirmed), then "We sat on that longer than we should have, and Ofgem will ask why." (clock missed) or "No undue delay, and well inside the seventy-two hours.", then the HSE line: 'The fire service already know. I'll ring HSE.' after a gas alarm, 'The ESD went in, so I'll ring HSE about the dangerous occurrence.' if the ESD was pressed with no alarm, otherwise 'No gas alarm or ESD yet, so HSE can wait.' and the NESO line ("And the grid operator, NESO, for the frequency blip on the local feeder last night.")
- Helen's mapping on `nis_notified` completes `complete_nis_form`
- Credits: "Initial NIS notice: facts stated, unknowns marked" (clean draft), or "Initial NIS notice named an entry route nobody had checked" (overclaim kept), alongside the existing sent, late, held and not-sent lines

**NIS clock**: `nis_deadline`, 45 game minutes (an abstract clock for 72 hours; the HUD label is "Notify Ofgem without undue delay" with "72 h left"), starts when `incident_aware` is set (the first of the historian flat-line, the jump server session, the SIS change, the evacuation, or CastleTech's isolation). A countdown widget shows it, and an on-screen message, once, headed **Ofgem clock started** says it runs faster than real time (72 hours in about 45 minutes) and that it stops once Marcus sends Ofgem an initial notification. If a minigame or chat is open, the message waits for it to close. If `nis_notified` is not set before it expires, `nis_deadline_missed` = `true` and Helen barks. It affects the debrief and the credits only: it never opens or forces the debrief. Holding the draft does not stop it.

---

## Aim: (Optional) Warn Trent Water (`trent_water_notification`)

**Objective**: Decide whether CastleTech should warn Trent Water about the shared file server, and when.

The aim unlocks when the jump server session is found (Tom's mapping on `jump_server_confirmed` reveals it and sends his text). It has no `unlockCondition`: reading the dial and finishing the walkdown does not open it, so the list does not hint at the jump server early.

### Step 28: Complete the Trent Water Thread via Tom Hadley

Message Tom Hadley. Either follow the post-isolation path (`post_isolation` -> `trent_water_topic`, automatic if the session has been found and the topic not yet raised), or select **Your message about the shared server and Trent Water.** from his hub.

Tom explains:
- the shared file server FS-ALBION-01, used by Albion and Trent Water
- CastleTech's `svc.deploy` account wrote a print driver package to it at 02:31; a Trent Water PC opened it at 05:52
- Albion and Trent Water are separate CastleTech clients, so he needs Albion's say-so to tell them

Choices:
- **Yes. Tell them now, and say what we don't know yet.** -> `trent_send`
- **Not yet. I want to see the evidence first.** -> sets `trent_water_verify_first`; he points to the printout on the workshop desk (the **Shared File Server Access Extract**, which sets `trent_lateral_ioc_viewed` when read). His hub then offers **About Trent Water: send that advisory now.**
- **svc.deploy? Isn't that your account?** (optional)

**Verify** (send):
- `trent_water_notified` = `true` (`#set_global:trent_water_notified:true`)
- Task `call_trent_water` complete (`#complete_task:call_trent_water`)
- Priya S.'s debrief includes the **Trent Water cross-sector dependency** question (`trent_review`)

---

## Aim: Post-Incident Debrief (`post_incident_debrief`)

**Objective**: Go through the incident with Priya S. (NCSC).

Priya S. appears in the SCADA Control Room when `priya_s_visible` is set: on the safe state (ESD plus isolation, either order) or after the Hall 1 evacuation. She barks that she is from the NCSC and the player should finish what they are doing and find her. The debrief is never forced.

The aim is the mission conclusion, with an empty gate (`concludeRequires: {}`). Nothing optional (Trent Water, NIS form, SIS tamper, cable pull) is required; the credits report those instead.

### Step 29: Priya S.'s arrival (no cutscene)

There is no `debrief_intro` cutscene: her mapping on `priya_s_visible` makes her visible, unlocks the aim and plays the bark. Talk to her to begin.

### Step 30: Work Through the Debrief

Talk to Priya S. Her opening is "Priya. I'm here to help, not to inspect. Ready to go through it, or is there something to finish?" with **I'm ready.** or **Give me a few minutes.** ("Take them. I'll be here." closes the chat cleanly; talking again asks "Ready now?" or "When you are."). The debrief is linear and shorter than it was (Slice 5): no section headers are spoken, each section gives only the verdict lines the player's own choices earned, and no run of Priya's lines is longer than nine. The safety case and the patch sections always ask a question; the isolation and notifications sections ask only on some routes; the rest are statements. After "I'm ready." she says Ofgem will want their own account, HSE may too, and nobody is being blamed.

1. **The hall** (`the_hall`): one ESD-timing verdict (evacuation: getting out was right; pressed over Helen's hold: "Helen held off on your word, and you pressed anyway. That's the rule working: anyone can press on a credible hazard."; before the dial; on the dial before the historian; after the gas alarm, with "You backed the screen, so Helen waited. The screen was the one thing an attacker could reach." first if the alarm ended Helen's hold; or before the gas). Then single lines for the inside station or entering the hall in a gas alarm, the dial-or-screen verdict, the shutdown argument, and the BMS registers (saved, or lost). No question.
2. **Safety case** (`safety_case`, `en002_question`): if the SIS panel was never confirmed she says what Helen found there ("Nobody reported the attackers' SIS changes. Helen found them afterwards. The thermal trip went from fifty-five to eighty-five degrees, the hydrogen alarm from one to three point eight per cent."). Then the claim and the argument as one line ending "Did that hold this morning?", with **No. The engineering port sat on the SCADA network, so SCADA could reach the trip.** (`en002_verdict` = `"broken"`) or **Yes. The trip logic ran as designed; only the number inside it was wrong.** (`"held"`). `claims_more` is statements, not choices: the ESD claim held ("...tests it every year with SCADA and the network switched off"), the dial claim held only in part (the second half is skipped when `the_hall` already said nobody weighed the dial against the screen), and Marcus's air-gap view if the player heard it. The old optional "What would the evidence have looked like?" question is gone.
3. **Isolation** (`isolation_review`): the scope verdict and the CastleTech call-back verdict (Tom rang Marcus back as he should, Tom refused an unverified request, or the player told Tom a false authority), or "The enterprise side was never cut off." If the cable was pulled before Marcus agreed (`jump_server_isolated` and not `cable_pull_agreed`), the question `cable_question`: **I cut it at once. Every minute that session stayed up made things worse.** or **Fair. A call to Marcus first would have taken ten seconds.** If the cable was never pulled (`not jump_server_isolated`), she asks why instead (`cable_left_in`, no scoring): **The firewall block covers it. Nothing can reach the jump server from the enterprise side.** (only when `network_isolated`), **Cutting them off mid-write could have left the safety controller half-configured.** or **No thinking. We missed it.**
4. **SIS patch** (`patch_review`): the player is the risk owner. **Patch. Eight weeks of manual rounds is a risk we can see and manage.** (`patch_decision` = `"active_management"`) or **Defer, with the safety controller in its own zone and someone watching it.** (`"deferral"`). Priya's reply asks who checks. Then, for both, the appetite line ("On paper, Albion's deferral was within the board's risk appetite, the risk it had agreed to accept. It rested on monitoring that never covered the plant."), then IEC 62443 ("wants every link between zones controlled") and "The safety controller's key belongs in run, so nobody can change its trip settings remotely". **After a defer only**, the Triton line: in 2017 attackers reprogrammed a Triconex safety controller because its key switch was left in program mode, and a bug in their code shut the plant down. After a patch there is no Triton line. The old "[Has that gone wrong before?]" choice is gone.
5. **Notifications** (`notifications`): one NIS verdict, the first that applies: sent after the clock ran out ("Ofgem will ask why.", with "Waiting for the full picture won't satisfy them." only if the player chose to hold the notice); held and then sent ("Sending it was the right call.", then, if the draft overclaimed or left the safety change unknown, that line as well); the draft kept an unchecked entry route ("Your notice named the jump server as the way in before anyone had checked it. Ofgem plan their response around what you tell them."); the draft left the safety system unknown after the player had confirmed the change ("You marked the safety system as unknown, after you'd found its trip settings changed. Ofgem can only act on what you tell them."); sent in good time with unknowns marked; clock ran out and nothing sent; held and never sent; or not yet sent. If Marcus never explained the notification (`nis_briefed` false) she adds the roles line: Ofgem is the competent authority with the energy department, the NCSC is told alongside, and the NCSC fines nobody. If Tom raised Trent Water, `trent_review`: a verdict line by what the player did, then "Did Trent Water need telling under NIS?" with **Yes. Water supply is an essential service, so they fall under NIS.** (she says no: size threshold, one small pumping station, and telling them is a duty of care) or **No. One small station is under the NIS thresholds, so it is duty of care.**
6. **Root cause** (`root_cause`): "It's early days for forensics.", with "Their route is marked on your network diagram." if the diagram was opened. Likely path: in through a printer, then CastleTech's management account, then the domain, with Ellison's old contractor account as the last step.

### Step 31: Closing Summary

`closing_summary` ("Nothing today was new...") leads to `closing_questions`: **What happens now?** (asked once; Ofgem decide whether to look further and she can help write a remediation plan) and **Nothing else from us.**, which ends the debrief. The old "Any advice for the team?" option is gone.

**Verify**:
- `debrief_complete` = `true` (set in `closing_end`, after Priya's last line)
- Task `talk_to_priya_s` complete (straight after `debrief_complete`)
- Credits roll once on `debrief_complete`, with the title INCIDENT CONTAINED (ESD, isolation and no evacuation) or HALL 1 LOST, EVERYONE OUT, and the mission concludes; there must be no "Not Yet" notice at any point. The ESD credit line differs when Helen was holding: "ESD pressed on the dial while Helen held off: anyone may press on a credible hazard" replaces "ESD pressed on the dial reading, before the historian was checked". The OUTCOMES lines appear one at a time as the roll reaches them (the cyber theme), so an early screenshot shows the header alone
- Each credits section heading shows alone for about 3.5 s before its first entry. With no extra evidence read, the EXTRA EVIDENCE YOU READ section shows 'Nothing beyond the main path'. The lines EVIDENCE PRESERVED and MONITORING RESTORED are the shared cyber credits ticker, not sis02 data.
- `patch_decision` = `"active_management"` or `"deferral"`; `en002_verdict` is set
- Talking to Priya after the end shows only a closing line (`debrief_over`) and re-sends `talk_to_priya_s` (a no-op on a completed task); it never replays the closing, so the credits and `/conclude` fire only once

---

## Complete Global Variable State (Happy Path)

```
START
  briefing_played = true           (Helen timedConversation auto-fires)
  helen_briefed = true             (Helen arrival_briefing knot; starts both hydrogen timers)
  incident_folder_read = true      (read Incident Response Folder)
  hmi_reviewed = true              (read SCADA Live Status on HMI-OPS-01)
  battery_hall_badge_collected = true (badge given by Helen in arrival_briefing, or her start knot)
  anomaly_detected = true          (read the local dial gauge; unlocks the historian and ESD aims)
  historian_flatline_found = true  (scada-historian minigame completionActions)
  incident_aware = true            (set by the first of historian, session, SIS tamper, evacuation, isolation; starts the NIS clock)
  workshop_key_collected = true    (pick up workshop RFID key; collection group workshop_key_group)
  marcus_webb_contacted = true     (first message to Marcus)
  en001_claim_assessed = true      (Marcus claim_en001 dialogue)
  jump_server_confirmed = true     (log-filter: session flagged and ENG TOOL HISTORY tab viewed)
  esd_activated = true             (any ESD station)
  cable_pull_agreed = true         (Marcus's go-ahead in rdp_session_confirmed)
  jump_server_isolated = true      (jump_server_cable, Disconnect)
  network_isolation_requested = true (Tom isolation_request)
  network_isolation_authorised = true (Marcus sign-off)
  isolation_scope = "historian" | "watch" | "scada"
  castletech_contacted = true      (Tom confirms after ringing Marcus)
  network_isolated = true          (set by Tom's eventMapping on castletech_contacted)
  facility_safe_state = true       (set by Helen's mappings when esd_activated and network_isolated)
  priya_s_visible = true           (set by Helen's mapping on facility_safe_state)
  sis_config_seen = true           (open the SIS config panel)
  sis_certification_seen = true    (read the SIS Safety Requirements Specification extract)
  sis_tamper_confirmed = true      (Confirm SIS Tamper on sis_config_panel)
  nis_form_read = true             (read the NIS Notification Form)
  nis_briefed = true               (Marcus explained the notification, or opened the draft)
  nis_report_done = true           (the draft was closed with Done)
  nis_report_picked_<chip id> = true (19 globals: the chips in the draft at Done; Marcus's send lines, Priya and the credits read what_jump_claim and the two stale unknowns)
  nis_notified = true              (Marcus nis_send)
  trent_water_notified = true      (optional: Tom's Trent Water thread)
  en002_verdict = "broken" | "held"  (Priya S. safety case question)
  patch_decision = "active_management" | "deferral" (Priya S. patch question)
  debrief_complete = true          (Priya S. closing_end)

DECISION GLOBALS (read by the debrief and credits)
  gauge_verdict = "dial" | "screen" | "historian"   (Helen); helen_gauge_asked (she put the question in person)
  esd_held_by_helen = true          (Helen holds the ESD on the player's word about the screen; cleared by the hazard argument; stays set afterwards as history)
  h2_trace = true                   (T+15 timer; silent, only used to send Helen's trace text)
  hold_ended_by_alarm = true        (the gas alarm, not the historian, ended Helen's hold; Priya reads it)
  shutdown_argument = "hazard" | "evidence"          (Helen or Marcus)
  evidence_before_esd = "save" | "press"             (Marcus); bms_registers_saved (register export read before the ESD)
  tom_refused_unverified, tom_told_false_authority   (Tom, if the player claimed authority)
  trent_water_raised, trent_water_verify_first       (Tom)
```

---

## Development Status: All Minigames Implemented

All minigames are implemented. The scenario can be played end to end without workarounds.

| Minigame | Object ID | Type / minigameId | Status |
|----------|-----------|-------------------|--------|
| ScadaHistorianMinigame | `historian_trend_viewer` (inside `hmi_ops_01`) | `scada_historian` / `scada-historian` | Implemented |
| LogFilterMinigame | `hmi_eng_02` | `log_filter_terminal` / `log-filter` | Implemented |
| ESD pushbuttons (three) | `esd_station_hall_door`, `esd_station_console`, `esd_pushbutton` | `emergency-button`, `interactionType: esd_button` | Implemented |
| AlarmPanelMinigame | `alarm_panel` | `alarm_panel` | Implemented |
| SisConfigThresholdMinigame | `sis_config_panel` | `sis_config_panel` | Implemented |
| NetworkArchitectureMinigame | `network_architecture_diagram` | `network_architecture` | Implemented |

**To set key globals from the browser console** (for development without playing through minigames; a run that uses these has exercised the dialogue, not earned the step):

```js
// Skip the historian minigame (the review_historian task still needs completing separately):
window.stateSync.writeGlobal('historian_flatline_found', true, { emitAlways: true });

// Skip the log-filter minigame (the identify_rdp_session task is separate):
window.stateSync.writeGlobal('jump_server_confirmed', true, { emitAlways: true });

// Fast-forward towards the debrief (safe state follows from Helen's mappings):
window.stateSync.writeGlobal('esd_activated', true, { emitAlways: true });
window.stateSync.writeGlobal('network_isolated', true, { emitAlways: true });
```

> `window.stateSync.writeGlobal` is the engine's own global writer (`systems/global-writer.js`). It writes `gameState.globalVariables`, the ink stories and then emits `global_variable_changed:<name>`, so eventMappings fire as in play. It emits only when the value changes; `emitAlways: true` re-emits when the global is already true. `window.npcManager.setGlobalVariable` does not exist in the engine (the minigames call it behind a guard and fall back to the same three steps), so calling it from the console throws "is not a function".

---

## Testing Checklist

### Core Path
- [ ] Helen's arrival briefing fires automatically on load
- [ ] `helen_briefed` set; the walkdown aim unlocks; `talk_to_helen` completes (`check_hmi_readings` completes only when the Live Status file is read)
- [ ] HMI-OPS-01 opens with no password; reading SCADA Live Status sets `hmi_reviewed` and completes `check_hmi_readings`
- [ ] Incident Response Folder read -> `incident_folder_read` = true -> task complete
- [ ] Battery Hall Access Badge in inventory (given by Helen in the arrival briefing, or her start knot); `battery_hall_badge_collected` = true; Battery Hall 1 unlocks with the badge
- [ ] Local dial gauge read -> `anomaly_detected` = true -> Helen's text fires -> `check_thermometer` complete; the historian and ESD aims unlock
- [ ] Historian Trend Viewer completed (annotate finding and confirm) -> `historian_flatline_found` = true -> `review_historian` complete -> Message Marcus aim unlocks -> Helen's text fires (2.5 s) -> alarm panel BATTERY HALL 1 amber -> NIS clock starts
- [ ] First message to Marcus -> `marcus_webb_contacted` = true -> `call_marcus_initial` complete (no ESD authorisation text; the ESD is never gated); his opening line does not say where the workshop key is
- [ ] Engineering Workshop RFID key found in the duty desk; workshop unlocks
- [ ] HMI-ENG-02: flag the c.ellison session (confirm) -> `identify_rdp_session` complete; view the ENG TOOL HISTORY tab (`sis_audit_reviewed` = true) -> `jump_server_confirmed` = true -> the SIS and isolation aims unlock; Helen's text (2 s) and Tom's Trent Water text (9 s) arrive
- [ ] ESD station interaction: guard flip -> confirm modal -> `esd_activated` = true -> Helen's text fires -> `press_esd_button` complete; both hydrogen timers cancel
- [ ] Jump server cable: Disconnect -> `jump_server_isolated` = true -> Marcus's text fires -> `pull_ethernet_cable` complete
- [ ] Tom Hadley: Marcus's sign-off first (Step 16), then the isolation request -> `castletech_contacted` = true -> `network_isolated` = true -> `facility_safe_state` = true -> `priya_s_visible` = true -> Priya S. appears with a bark (no automatic debrief) -> the debrief aim unlocks
- [ ] SIS config panel opens -> `sis_config_seen` = true -> `read_sis_config` complete; Compare button disabled
- [ ] SIS Safety Requirements Specification read -> `sis_certification_seen` = true -> `find_certification_doc` complete; Compare button now enabled
- [ ] SIS config panel reopened -> Compare works; Confirm SIS Tamper -> `sis_tamper_confirmed` = true -> `confirm_sis_tamper` complete; alarm panel SIS STATUS lamp -> RED (flashing)
- [ ] NIS Notification Form read (`nis_form_read` = true); Marcus's "About the NIS notification." opens the draft over the phone (concern-form); Check my report, then Done sets `nis_report_done`; the phone reopens straight on the send/hold question (no "The draft's ready to go." step); then **Send it now, as an initial report.** -> `nis_notified` = true -> `complete_nis_form` complete
- [ ] Marcus's phone never shows more than four choices on a screen, with several topics open (needs the dial read, the historian found and the NIS form read, for example): main screen, **Something else.**, **More.**, **Back.** all work and "Where are we?" and "That's all for now." stay on the main screen
- [ ] Priya S.: the debrief sections covered; `en002_verdict` and `patch_decision` set; `closing_end` reached
- [ ] `debrief_complete` = true; `talk_to_priya_s` complete; credits roll once; no "Not Yet" notice

### Optional Path
- [ ] Tom Hadley Trent Water thread: `trent_water_notified` = true -> `call_trent_water` complete -> Priya S.'s Trent Water question appears

### Edge Cases
- [ ] Early ESD (before the historian): `early_esd_activation` = true; Helen's text fires; the scenario does not block. Before the dial is read: `esd_before_dial` = true as well
- [ ] Helen's hold, press over it: read the dial, back the screen with Helen (`esd_held_by_helen` = true), open any station (it arms with no refusal), press: Helen texts "ESD's in. I held off, and you didn't need my say-so. Right call."; no "good call" text; the credits carry the "while Helen held off" line; Priya says Helen held off on the player's word
- [ ] Helen's hold, trace and alarm: back the screen and press nothing. At T+15 Helen texts the hydrogen trace (once, only on this route). At T+25 exactly one alarm text plays ("The dial was right."), `hold_ended_by_alarm` = true, the stations still arm, the credits show the margin-spent line, Priya says "You backed the screen, so Helen waited."
- [ ] Helen's hold, historian: back the screen, then complete the historian before T+15: "I'm taking my hold off" text and no "Get that ESD in" variant without it; pressing afterwards gives the ordinary later-ESD text
- [ ] Helen's hold, argued away: back the screen, then pick the hazard argument with Marcus or Helen: `esd_held_by_helen` = false and Marcus's "Where are we?" no longer says she is holding
- [ ] No hold when the historian is already found, an ESD is in, the gas alarm is up, or the player backed the dial, so no trace text on those routes
- [ ] Dial radio: after asking Helen "Which do we believe?" in person, her "Fifty-one on that dial?" radio does not also arrive
- [ ] NIS clock expires (45 game minutes after `incident_aware` without `nis_notified`): `nis_deadline_missed` = true; Helen's bark fires; no forced debrief
- [ ] H₂ advisory (T+25 min after Helen's briefing, ESD not pressed): `hydrogen_alarm` = true; H₂ GAS lamp -> AMBER (ADVISORY); Helen's text fires; the walkdown tasks are skipped if the dial had not been read
- [ ] H₂ evacuation (T+43 min after the briefing, ESD still not pressed): `facility_evacuated` = true; Helen's `evacuation_scene` plays; `esd_activated` and `priya_s_visible` set; `press_esd_button` skipped; H₂ GAS lamp -> RED flashing (EVACUATE); the debrief still runs with the title HALL 1 LOST, EVERYONE OUT
- [ ] ESD pressed before T+25 min: `h2_advisory` and `h2_evacuation` timers cancel; H₂ GAS remains NORMAL throughout
- [ ] Entering Hall 1 from the control room in a gas alarm: `entered_hall_in_gas_alarm` = true and Helen barks; pressing the inside station in a gas alarm sets `esd_pressed_inside_in_alarm`
- [ ] Marcus refuses to sign Tom's request when nothing has been found (dial, historian, session, SIS or evacuation)
- [ ] Tom refused when the player says Marcus signed before he had: `tom_told_false_authority` = true
- [ ] Reload: `briefing_played` = true suppresses the arrival briefing replay; the player respawns at the start point (by design)
- [ ] Reopening Priya S. after the debrief: closing line only, `talk_to_priya_s` re-sent, credits not replayed
- [ ] Priya S. patch question: both the patch and the defer answers set `patch_decision` and each draws a follow-up question; the Triton line plays after a defer only
- [ ] NIS draft: closing the form with the X saves nothing and the phone stays closed; "Open the draft again." resets it. Ransomware conclusion in the draft blocks Done; missing required unknowns block Done without naming a chip
- [ ] NIS draft overclaim: send with the jump server claim kept and ENG-02 never confirmed: Marcus says the draft names the jump server and Priya, then the credits, name an unchecked entry route; send with "Whether the safety system was changed" ticked after confirming the change: Priya says so; send with "How they got in" ticked after finding the session: Priya accepts it
- [ ] No debrief run is longer than nine Priya lines on any route

### Alarm Panel Lamp State Progression
- [ ] At scenario start: all 7 lamps in initial state (BATTERY HALL 1 green, RACKS ISOLATED off, SIS STATUS green, JUMP SERVER green, NETWORK STATUS green, H₂ GAS green, SAFE STATE off)
- [ ] After `historian_flatline_found`: BATTERY HALL 1 -> AMBER (ANOMALY DETECTED); the dial reading alone does not change it
- [ ] After `sis_tamper_confirmed`: SIS STATUS -> RED flashing (SETPOINT DEVIATION)
- [ ] After `esd_activated`: RACKS ISOLATED -> GREEN (ESD ACTIVATED)
- [ ] After `jump_server_isolated`: JUMP SERVER -> AMBER (ISOLATED)
- [ ] After `network_isolated`: NETWORK STATUS -> RED (ENTERPRISE CUT OFF); `scada_manual_mode` shows SCADA MANUAL MODE; `historian_leg_cut` shows HISTORIAN ALSO CUT
- [ ] After `facility_safe_state`: SAFE STATE -> GREEN (SAFE STATE ACHIEVED)
- [ ] If `hydrogen_alarm` triggers (T+25 min after the briefing, ESD not pressed): H₂ GAS -> AMBER (ADVISORY); Helen's text fires
- [ ] If `facility_evacuated` triggers (T+43 min, ESD still not pressed): H₂ GAS -> RED flashing (EVACUATE)
- [ ] If `esd_activated` fires before T+25 min: both hydrogen timers cancel; H₂ GAS stays NORMAL

### Dialogue Coverage
- [ ] Helen: hub branches reachable (`gauge_decision` with all four answers including the hold, `shutdown_decision`, `historian_anomaly`, `esd_explanation` and `esd_more`, `sis_compromise` and `sis_more`, `patch_situation`, `hydrogen_alarm_response`, `next_steps` with the hold line, `evacuation_scene`)
- [ ] Marcus: `shutdown_argument_scene`, `evidence_scene`, `rdp_session_confirmed`, `isolation_scope_scene`, `nis_scene`, `nis_draft`, `nis_draft_again`, `nis_send_or_hold` and `nis_send`, `claim_en001` and `boundary_more`, `sis_patch_view`, `tom_signoff`, `jump_server_question`, `hub_more` and `hub_more2`, `current_status` (including the hold line) all reachable
- [ ] Tom: `ot_scope`, `ot_caught_after`, `isolation_request`, `isolation_ask`, `isolation_verify`, `trent_water_topic` and `trent_water_action` all reachable
- [ ] Priya S.: both patch answers (`active_management` and `deferral`) tested; both `en002_question` answers tested; the NIS verdict variants (late, held then sent, overclaim, stale unknown, clean, not sent) tested; "Give me a few minutes." tested
