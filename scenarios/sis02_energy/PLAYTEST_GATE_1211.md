# sis02_energy blind gate playtest, 11 Dec 2026 (IN PROGRESS)

HEAD 3f6b34e028 (branch sis-gate-1211, main c3e4466a4e). Game id 21815, port 3415, session tag 21815.
Credits reached: not yet.

## HANDOVER
- Game 21815 on :3415, session tag 21815 (drive with `tools/playtest/cmd.sh 21815 '<json>'`, PATH needs ~/.cache/ms-playwright-go/1.57.0).
- Player stands: engineering_workshop. Done: Helen, hall walkdown, ESD, historian, Marcus, jump server log flagged, SIS tamper confirmed, cable pulled.
- Open tasks: contact_castletech (Tom Hadley, phone), complete_nis_form (control room), call_trent_water (optional). A NIS clock (game time) counter is showing in the HUD (was 42:29 when first seen).
- Next: phone Tom Hadley, then NIS form in control room, Priya S. (hidden npc in control room), Trent Water call, then the credits.
- Harness notes: fps throttled to 20 already; bootstrap done (tutorial declined).

## Stage notes
1. Briefing (auto-opened narrator + Helen Marsh): clear premise (night on charge, readings too normal, go read the analogue dial at Rack A2, "about thirty"). Badge granted.
2. Helen second chat via real tap: moveTo (192,160) due south then interact: opened chat first try, no "Can't reach".

3. Hall 1 (badge door opened on interact, no lock minigame). Dial at Rack A2 read 51C vs SCADA 28C (shown as a game-display popup + Helen radio line). H2 detector 0.4% "RISING" (static on re-read). Digital rack panels identical to SCADA (28.0, 72%). Pressed the inside ESD (flap, button, confirm modal). Early press set early_esd_activation; Helen then said "The ESD's in" and her radio "ESD's in. Good call." Good reaction.
4. Helen second chat: "which do we believe" three options, took the dial. Then historian chart minigame: dZ/dt toggle shows the flatline at 23:16 clearly; annotate then pick "Written in" then confirm. Task done, Marcus objective appears.
5. Phone: Marcus thread gives a clear next step (workshop, ENG-02 jump server log, SIS panel, key in duty desk drawer). Duty desk gave key; workshop door opened.
6. Workshop: ENG-02 log filter (40 rows, one ACTIVE session from c.ellison at 01:47 on 10.2.4.12). The IP lookup and account investigation buttons teach the point well (deprovisioned contractor, print server, Tor beacon). Flag needs a confirm. Tool history tab shows c.ellison WRITE_CONFIG at 03:22 (thermal runaway 55 to 85C, H2 alarm 1.0 to 3.8%). SIS panel: needs filing cabinet key (picked up, lockpick UI solved by key), cabinet gives the SIS spec and Marcus's own deferred-patch risk assessment; Compare shows current vs certified; confirm report. Pulled the jump server cable with a confirm dialog ("Disconnect cable JS-SCADA-LAN?").

## Tap-to-walk results
- Helen Marsh: walk-up from due south then tap worked, chat opened first try.

## Findings
- m: Historian annotate step shows "Marked 23:16:00" in the status line but the confirm button says "MARK AS INJECTION EVENT AT 23:12" (and the texts say 23:12). Clicked x=712 on the flat start. Probably snapping, but the two numbers differ on screen. Shot: shots/05_annotate.png
- m: Marcus phone choices end in "▼ more choices" hidden under a scroll; a new student may not see option 5 or hubs. (shot not taken)
- m: Closing the hall H2/dial game-display popups needs the small x; no problem for a player, noted for harness only.
- m: Timeline: historian goes flat at 23:12 but the rogue session in the jump server log only starts 01:47 and writes the SIS at 03:22. A careful student asks how 23:12 data got faked by a session that began 2.5 hours later. Not explained in what I read. (Possibly an earlier foothold; check story.)
- m: Filing cabinet toasts "Unlock Successful: Successfully unlocked with the correct key!" fire twice for one cabinet (second after taking the second document). Cosmetic.
- m: Pulling the cable has no stated consequence or warning about evidence/volatile logs. Student gets no sign whether this was a good call (see later stages).
