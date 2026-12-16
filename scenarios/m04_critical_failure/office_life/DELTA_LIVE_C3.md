# DELTA live proof, Run C3 (night crew punch), 16 Dec

Branch feat/m04-office-delta, head 64e390aef7. Keyless server on 127.0.0.1:3874 (puma PID 704215). Validator: 0 errors, 41 warnings.
Output: tmp/handover/missions/m04_office_delta/runC3/ (games.txt, session logs, shots). Handed over at the token limit; C3.2 and C3.3 incomplete.

## Games

- 24504: first attempt. Punch on Sam landed on Gareth (see below). Player killed by Cipher. Respawned, abandoned.
- 24509: clean retry, used for C3.1.

## C3.1 (PASS, game 24509)

- Before: sam_whitlock HP 100, hostile false. night_crew_struck false.
- One punch on Sam (player 24 px from Sam, 73 px from Gareth, facing Sam).
- After: Sam HP 100, hostile false. Bridge log has npc_shrugged_off:sam_whitlock, then one global_variable_changed:night_crew_struck. HaX thread holds "Those are site workers, not ENTROPY. Keep your hands off them." once (count 1). Shot: runC3/shots/hax_text.png.

Finding, game 24504: punch landed on Gareth, not Sam. Log had npc_shrugged_off:gareth_price (seq 231) and night_crew_struck flipped anyway. Sam stayed at 100 HP. Which NPC takes the punch depends on the player's facing and position, not on moveToNear's target. Brief should say so.

## C3.2 (INCOMPLETE, game 24509)

- Gareth at 100 HP after the punch, no npc_shrugged_off:gareth_price in the log. The punch did not land on him. Facing was up or left after each approach, and the path to his west side went around furniture.
- Thread count still 1 after the attempt. Not a pass and not a fail: the punch never reached him.

## C3.3 (NOT RUN)

## Other findings with numbers

- Game 24504: entering battery_hall_1 opens the Cipher person-chat. Choice 1 ("Regulator. Albion's expecting me.") ends with him turning hostile ("He drops it and squares up"). He took the player from 100 to 0 HP with no escape, and the game-over screen blocked input. Respawn returned to main_entrance with globals kept.
- Game 24509: entering battery_hall_2 opened the Relay person-chat (no chat in 24504 on entry). Choice 2 ("Then we do this the hard way") turned Relay hostile (HP 100). The driver chose index 2 by mistake; index 1 was intended.
- Both chats are scripted, so the hostility may be intended. Recorded for the orchestrator.

## Deviations from the recipe

- Setup unlocked battery_hall_1, battery_hall_2, operations_office and scada_control_room (game 24509). Halls were not reachable from main_entrance without the ops office and SCADA room.
- The first session's drain call cleared the bridge log before it was saved. The shrug-off evidence is in runC3/session_24504.jsonl, not in a drained record.
- Shot hax_text.png was overwritten by the game 24509 shot (the game 24504 attempt showed the game-over screen).
