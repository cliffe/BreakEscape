# m04 office delta: live proof, Run A2 (Haiku), 16 Dec

Head 1e28a06236. Keyless server on :3870 from the worktree (puma PID 1025423, boot log shows the GEMINI_API_KEY warning). Validator: 0 errors, 40 warnings.

The mug is dropped. Vance has no needs block, so `window.__test.needs.state('robert_vance')` returns null and no sip can happen. Per the recipe, A2.1 runs as a plain talk with Vance at his post, and A2.2 and A2.3 run as plain clone and keycard checks.

Games: 24527 (A2.1), 24529 (A2.2), 24530 (A2.3). Shots in `tmp/handover/missions/m04_office_delta/runA2B/shots/`.

## Results

**A2.1 PASS (game 24527).** Vance at spawn, world (159.99, 479.99), drift about 0.02 px before the talk. `moveToNear('robert_vance')` ended with the player at (150, 429) and Vance the nearest NPC in range (22.9 px, inRange true). `converse` with `choices: []` stopped at the first choice, with his line on screen: "A grid-safety audit at four in the morning. You regulator lot keep strange hours." Shot `vance_talk_midsip.png` (the name is from the recipe; the talk is at post, so there is no sip). Escape did not close the talk: `pressKey` was refused with `minigame-active` (person-chat open). Closed with `window.__test.minigame.close()`, as the hint says. Afterwards Vance is at (159.98, 479.98), drift about 0.02 px, well inside 12 px.

**A2.2 PASS (game 24529).** Clone route through his talk: "This isn't an audit, Mr Vance. We need to talk in private." then "You deserve the truth. ENTROPY are inside your facility." then "Deadly serious. At least three of them, and your battery systems are the target." then "I can stop it, but I need your help." then "I'll need into the halls." That last option opened the `rfid` minigame. No option was labelled as the clone; the route was found by walking the choices. The Darkside label is not in this build: `mg getState` listed × (minigame-close), Save and Abandon read. The card is a Level 1 facility card with no encryption, read at 100%, so there was nothing to crack. I did not skip the step: waited 15 s, clicked Save. The drain log shows `global_variable_changed:vance_card_cloned` with `oldValue: false`, `value: true`. Closed the talk through the bridge. Vance is at (159.99, 483.34) afterwards, drift 3.3 px.

**A2.3 PASS (game 24530).** No clone, so no keycard handed over. Route: "Just doing the job, Mr Vance." then "I'll need the staff records." Vance replied "Staff records? Fine. We've nothing to hide." then "A regulator gets escorted, not carded." The talk closed with no new step and nothing blocked. Inventory before and after is identical: Notepad, Your Phone, RFID Cloner, Lock Pick Kit, Grid Regulator Credentials, CyberChef Workstation. `vance_card_cloned` stays false. Vance is at (159.99, 479.99) afterwards. Shot `vance_keycard.png` (taken after the talk closed, so it shows the room, not the inventory panel).

Note on A2.3: the recipe expects a keycard from the talk. The ink says otherwise. In `m04_npc_robert_vance.ink` (`vance_provides_access`, the PASS 3 P2 comment), no card is handed over without the clone. I checked the base behaviour, not a keycard transfer.

## Sessions and processes

- 24527: session opened and closed. Driver PID 1028550 (exited).
- 24529: session opened and closed. Driver PID 1041117 (exited).
- 24530: session opened and closed. Driver PID 1071954 (exited).
- Server: puma PID 1025423 on :3870, still running for Run B.
