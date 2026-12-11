# sis02_energy blind gate playtest, 11 Dec 2026 (IN PROGRESS, handed over at Priya debrief)

HEAD 3f6b34e028 (branch sis-gate-1211, main c3e4466a4e). Game id 21815, port 3415, session tag 21815.
Credits reached: not yet.

## HANDOVER
- Game 21815 on :3415, session tag 21815 (drive with `tools/playtest/cmd.sh 21815 '<json>'`, PATH needs ~/.cache/ms-playwright-go/1.57.0).
- Player stands: scada_control_room, Priya S. (NCSC) chat is OPEN at her first choice ("1. I'm ready." / "2. Give me a few minutes."). Answer it with `{"cmd":"converse","choices":["^I.m ready"]}` (no id) to start the debrief.
- Done: all investigation objectives, ESD, isolation (historian leg cut), Trent Water warned, NIS sent. Only open task: talk_to_priya_s (Post-Incident Debrief), then credits.
- Not yet checked: network_architecture_diagram, Hall 2 / other rooms, engineering laptop, Helen's final report, anything new Helen says after the NIS. NIS clock HUD vanished after the form was sent.
- Harness notes: phone replies are not in converse transcripts, read mg getState text; mg choose uses regex, chooseIndex is 1-based; close game-display popups with mg close; screenshots in tmp/handover/sis02/gate_1211/shots/.
- Harness notes: fps throttled to 20 already; bootstrap done (tutorial declined).

## Stage notes
1. Briefing (auto-opened narrator + Helen Marsh): clear premise (night on charge, readings too normal, go read the analogue dial at Rack A2, "about thirty"). Badge granted.
2. Helen second chat via real tap: moveTo (192,160) due south then interact: opened chat first try, no "Can't reach".

3. Hall 1 (badge door opened on interact, no lock minigame). Dial at Rack A2 read 51C vs SCADA 28C (shown as a game-display popup + Helen radio line). H2 detector 0.4% "RISING" (static on re-read). Digital rack panels identical to SCADA (28.0, 72%). Pressed the inside ESD (flap, button, confirm modal). Early press set early_esd_activation; Helen then said "The ESD's in" and her radio "ESD's in. Good call." Good reaction.
4. Helen second chat: "which do we believe" three options, took the dial. Then historian chart minigame: dZ/dt toggle shows the flatline at 23:16 clearly; annotate then pick "Written in" then confirm. Task done, Marcus objective appears.
5. Phone: Marcus thread gives a clear next step (workshop, ENG-02 jump server log, SIS panel, key in duty desk drawer). Duty desk gave key; workshop door opened.
6. Workshop: ENG-02 log filter (40 rows, one ACTIVE session from c.ellison at 01:47 on 10.2.4.12). The IP lookup and account investigation buttons teach the point well (deprovisioned contractor, print server, Tor beacon). Flag needs a confirm. Tool history tab shows c.ellison WRITE_CONFIG at 03:22 (thermal runaway 55 to 85C, H2 alarm 1.0 to 3.8%). SIS panel: needs filing cabinet key (picked up, lockpick UI solved by key), cabinet gives the SIS spec and Marcus's own deferred-patch risk assessment; Compare shows current vs certified; confirm report. Pulled the jump server cable with a confirm dialog ("Disconnect cable JS-SCADA-LAN?").
7. Phone threads (Tom Hadley, Marcus). Tom refused the isolation until someone on the authorised list approved, so I told him I wasn't on the list and went to Marcus (good authentication test, matches the folder). Marcus asked "How far do we cut them off?" (cut historian leg / leave it / shut SCADA down / think), I chose cut the historian's enterprise leg. Marcus also explained the 23:12 vs 01:47 gap (second way in via the historian proxy). Told Tom to warn Trent Water (consent), then went back to Tom: "Marcus has signed it off" worked. NIS: chose "Send it now with what we've got" over "hold it". Marcus noted he saw "Who pulled the jump server cable? It needed doing. Tell me next time."
8. Priya S. appeared in the control room after isolation and NIS. Opens with "Ready to go through it, or is there something to finish?" which is the expected warn-before-debrief.

## Tap-to-walk results
- Helen Marsh (twice, from (192,160) due south): tap worked, chat opened both times.
- Priya S.: walked to (256,175) south of her, she had stepped to y143 so shortfall 12px; interact opened chat first try.
- Marcus Webb, Tom Hadley: phone only, not met in person.

## Findings
- m: Historian annotate step shows "Marked 23:16:00" in the status line but the confirm button says "MARK AS INJECTION EVENT AT 23:12" (and the texts say 23:12). Clicked x=712 on the flat start. Probably snapping, but the two numbers differ on screen. Shot: shots/05_annotate.png
- m: Marcus phone choices end in "▼ more choices" hidden under a scroll; a new student may not see option 5 or hubs. (shot not taken)
- m: Closing the hall H2/dial game-display popups needs the small x; no problem for a player, noted for harness only.
- m: Filing cabinet toasts "Unlock Successful: Successfully unlocked with the correct key!" fire twice for one cabinet (second after taking the second document). Cosmetic.
- m: Pulling the cable has no stated consequence or warning about evidence/volatile logs. Student gets no sign whether this was a good call (see later stages).
- m: NIS Notification clock (game time) counts down on the HUD from about 42:00 and vanishes once Marcus sends the form. No stated penalty for letting it run, but nothing in what I saw says what it counts or why it matters beyond "72 hours". Shot: shots/08_control_room_nis_clock.png
- m: The NIS "form" is not filled in by the player. Reading it and answering one send-now-or-hold question to Marcus completes the objective. Low interactivity for a task billed as a form.
- m: Task completions arrive only when the phone chat closes (Tom isolation, Trent Water); the player sees several toasts at once ("+4 earlier updates (see Objectives)").
- Choices that felt like they did not matter: Helen's "which do we believe" (all three got an answer and the next step was the same); "Send now vs hold" NIS (not seen to change anything yet).
