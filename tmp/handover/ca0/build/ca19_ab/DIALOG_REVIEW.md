# ca19 train B: npc-dialog-review, new lines only (4 Dec)

Scope: Darren's ask and four replies, Darren's three after-lines, Anjali lines 8, 9, 10. Lint (dialoguelint, loopcheck) clean on the new lines; the only warnings are pre-existing exit-no-reply ones elsewhere in the kit.

Judgement
- Choices matter: the answer sets kit_ca19_restart_choice, which changes Darren's after-line, Anjali's follow-up and the debrief montage. Four answers, four different outcomes (silence is its own branch and says nothing). Choice phrasing is in the player's voice and the wrong answer ("It's only an update") is the natural busy-afternoon one, no tell.
- Attribution and hub: Darren's knot sticks after the bark (no second answer); Anjali's line is said once through a tunnel and never loops.
- Dialect: Darren is Bristol/West Country. "Champion" is Northern. Changed.
- Register: "I've the quarterly claims open" reads stiff and Northern/Irish. Changed.
- Anjali line 9: "they" had no antecedent in the room, and "a laptop like that" pointed at nothing. Rewritten with the plain actor ("attackers", the word the scenario already uses; "crew" does not appear in ca19).
- Left alone: "Still says restart pending. Monday, unless it does it itself first." (slightly clumsy, but it is Darren's voice and short); "that hole" in Anjali's line 8/10 echoes the montage wording on purpose.

Final text
- Ask (bark = ink, one shared clip): Mine wants to restart again, and I've got the quarterly claims open. It only came through yesterday. Can it wait till Monday?
- Monday: Lovely. Monday it is. #delivery: relieved
- Now: Fair enough. Saving now.
- Tonight: Tonight, then. I'll leave it switched on.
- After (now): Restarted, and the updates are in. I'm back at the sign-in screen.
- After (tonight): It's set to restart tonight, and I'm leaving it on.
- After (monday/silent): Still says restart pending. Monday, unless it does it itself first.
- Anjali 8: Leo's locked screen didn't reach me straight away this time, and that delay is what cost claims work that afternoon.
- Anjali 9: Darren's still waiting on his restart. A laptop left waiting is exactly what attackers look for, so I'll have a word.
- Anjali 10: You got Darren's restart sorted today. That's one more laptop that won't have the hole by tomorrow.

Applied via: kit JSON (quayholt_insurance.json), apply_training_room.py --kit into scratch, scenario + ledger copied back (only the two bark lines and two ledger hashes changed; shell timer order unchanged), ink recompiled.
