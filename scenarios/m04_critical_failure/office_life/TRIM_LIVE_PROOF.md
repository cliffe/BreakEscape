# m04 friction trim: live proof (16 Dec)

Branch `feat/m04-office-delta`, head `2f5a766a30` at the start of the run. Keyless server from this worktree on port 3884 (the brief's port; the recipe's 3870 was not used). Output folder: `tmp/handover/missions/m04_office_delta/trim_proof/` in the main tree (screenshots, session logs, labels, games.txt).

## Verdicts

| Check | Verdict | Short reason |
|---|---|---|
| T1 briefing length | PASS | Shortest path 2 choice screens; longest path 5 (all three topics); stance shown; `promised_voltage_alive` true after the "Stop the trigger" label (two runs). |
| T2 "Gate first" toast | NOT CHECKED | The timed message was already in the HaX thread before the guard was admitted, so the admit-before-fire condition could not be met. |
| T3 HaX text count | PASS (count only, early stretch) | 3 texts from the start through Battery Hall 1. Full-run count not taken. |
| T4 ending overlay | NOT CHECKED | Seeding did not open `call_in_after_sweep`, so the `endingCheck: false` exclusion was not exercised. |

## Games

| Game | Use |
|---|---|
| 24631 | autoBrief bootstrap run, closed early. No choice labels captured, so not used as T1 evidence. Its state showed `guard_admitted` true because autoBrief drove past the gate. |
| 24635 | T1 shortest briefing path (manual). Closed after the stance. |
| 24638 | T1 longest path (manual), then gate, Vance, SCADA room and Battery Hall 1. Used for T1, T2 and T3. |
| 24648 | T4 seeded with `--complete-task` for ten main tasks. |

## T1, briefing length

Shortest path (game 24635): 2 choice screens.
- Screen 1 (hub): "What happens if it fires?", "Who's running it on site?", "Is this part of something bigger?", "I've got what I need. What are my orders?" Picked the last.
- Screen 2 (stance): "Stop the trigger, and bring Voltage in alive if I can.", "The trigger first. Whatever it takes." Picked the first.
- After screen 2: `window.gameState.globalVariables.promised_voltage_alive` is true.

Longest path (game 24638): 5 choice screens, all three topics visited.
- Screen 1 (hub, 4 options): as above. Picked "What happens if it fires?".
- Screen 2 (hub, 3 options): "Who's running it on site?", "Is this part of something bigger?", orders. Picked "Who's running it on site?".
- Screen 3 (hub, 2 options): "Is this part of something bigger?", orders. Picked the topic.
- Screen 4 (hub, 1 option): "I've got what I need. What are my orders?" Picked it.
- Screen 5 (stance): same two labels. Picked "Stop the trigger, ...".
- After screen 5: `promised_voltage_alive` true. The briefing ends with HaX "Good luck." and a Mission Brief notes popup.

Findings for the friction review:
- Screen 4 has only one option. The player has to click through a forced choice before the stance. It counts toward the five-screen limit.
- The third topic label is "Is this part of something bigger?". The plan text said "Is this the attack the Zero Day directive warned about?". The shipped label is the shorter one.
- After the briefing, a "Welcome to Hacktivity Games!" prompt came back in game 24638 even though the bootstrap declined it. Dismissed by hand. Not a friction-trim issue, but noted.

## T2, "Gate first" toast

Not checked. In game 24638 the HaX thread, read after the briefing and before the guard was reached, already held:
- text 0: "Agent, status check. Are you inside ..."
- text 1: "Gate first. Regulator badge, routine audit, ..."

The globals read at the same point were `guard_admitted` false and `guard_hostile` false. The player then talked to the guard and was admitted, so the timed message fired before admission.

I did not read the delay. `scenario_grep` masks it as `[N]`, and my brief does not allow raw reads of the .erb. The fire time looks tied to the briefing or scenario start (an inference from the thread order, not checked). Getting the admission ahead of the timer needs a run that reaches the guard faster, or the delay value from the orchestrator. The `skipIfGlobal: guard_admitted` fix cannot be tested on a message that has already been delivered.

## T3, HaX text count (early stretch, game 24638)

Thread, from the start through reaching Battery Hall 1 (briefing, gate, Vance, SCADA room, Hall 1):
- 0: "Agent, status check. Are you inside ..."
- 1: "Gate first. Regulator badge, routine audit, ..."
- 2: "The workshop wants a Level 2 ..."

Count 3, against 26 by the end of the old full run. Not checked: the full-run count. Screenshot `hall1_thread_24638.png` shows the scene only. I did not take a phone-thread shot (`hax_text.png`), so the texts are from the bridge read, not a screenshot.

## T4, ending overlay

Game 24648 was seeded with `--complete-task` for enter_facility, meet_robert_vance, identify_scada_anomalies, neutralize_operative_relay, locate_compromised_systems, submit_network_scan_flag, submit_ftp_intel_flag, submit_privesc_flag, submit_erlang_rce_flag and disable_attack_vectors.

Live state (`window.gameState.objectives`): get_inside, confirm_the_lie, reach_the_workshop and map_the_attack are completed. take_back_the_plant and stop_the_runaway are active. `call_in_after_sweep` has no live record, so it is not open. `window.endingCheck.openOptional()` returned find_infiltration_evidence, scan_scada_network, investigate_compromised_services, exploit_erlang_ssh_vulnerability and neutralize_operative_cipher (saved in `T4_openOptional_24648.txt`). `call_in_after_sweep` is absent, but that is because it is not open, not because of the `endingCheck: false` flag. So the check says nothing about the flag.

Notes:
- `window.gameScenario.objectives` is a static copy and still shows the seeded tasks as active. Read the live state from `window.gameState.objectives`.
- The unlock for `call_in_after_sweep` is an eventMapping with `unlockTask` (scenario line 1138 per `scenario_grep`). Its event pattern and condition are masked, so I could not tell what opens it without a raw read. The trigger has to be seeded or played.

## Open items

1. T2: needs a run that reaches admission before the timer, or the delay value.
2. T4: needs the call-in unlock trigger (the eventMapping's condition) so the task is open before the ending check.
3. T3: full-run count and a phone-thread screenshot, if wanted.

## Processes

- Server: puma PID 660952 (port 3884), stopped; port 3884 free.
- Drivers: 663556 (24631), 685401 (24635), 807346 (24638), 1047566 and wrapper 1047575 (24648). All closed with `session-stop.sh` or stopped by PID. Other sessions on the machine (ports 3872, 3880, 3888) were not touched.
