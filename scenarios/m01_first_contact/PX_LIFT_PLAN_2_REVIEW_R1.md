# m01 lift plan 2: adversarial review, round 1

Tree: .claude/worktrees/m01-lift-2 at 77b58ffc5a. Plan: scenarios/m01_first_contact/PX_LIFT_PLAN_2.md. Reviewer read-only; this file only.
Paths below are relative to the worktree unless marked MAIN. `erb` = scenario.json.erb.

## Findings (filled as checks complete)


Paths: erb = scenarios/m01_first_contact/scenario.json.erb in the worktree; ink files under scenarios/m01_first_contact/ink/.

### M1 (major, C3, row C): the text C3 moves no longer exists
- erb:1344-1347 is the surrender text ("Backup's meeting Derek at the front...") and is already retired in place (`condition: "false"`, R3 comment). No row holds "Backup has Derek". The surviving text is erb:1184-1193 (on derek_confronted, delay 6000): "Derek's dealt with, and ENTROPY's full picture is in your hands..." It names no place or walk, so it cannot contradict the walk-out even if it lands 0.6 s in.
- NIT-1 is also already fixed (m01_phone_agent0x99.ink:498 "forty-two to eighty-five").
- Fix: drop C3's npc_left row. Keep the one surrender leg as an owed check only. Row C is clean in files.

### M2 (major, C4, rows 1 and C): the KO beat already exists; the real fault is HaX's text
- A fight KO opens person-chat fight_outcome (erb:1788-1794; m01_derek_confrontation.ink:326-341): Derek "You think... you think this changes anything?" and the martyr line, then Narrator "SAFETYNET backup arrives and restrains Derek Lawson. The launch device lies on the floor where he fell." Live: tmp/handover/px/postland/m01_437/RESULT.md:37, m01_10b3b/RESULT.md:20. R4-4 predates this or missed it.
- C4's narrator line would be a third telling of the dropped device (L2). The live fault: erb:1314-1317 sends "Derek's down. He dropped the launch device: pick it up. Backup's on the way." at +2 s, while the chat is open (RESULT.md shows +2.67 s), repeating the device and saying backup is coming after the narrator said it arrived.
- Fix: retire erb:1314-1317 in place (condition "false"). Append two rows last on agent_0x99, same eventPattern: (a) fight route, condition adds `&& globalVars.derek_fight_triggered === true`, `waitUntilIdle: true`, text "Good work. Pick up that device before anyone else does." or no text at all; (b) unprovoked route, `&& globalVars.derek_fight_triggered !== true`, the old text unchanged (there the device and backup lines are news). Run check_mapping_index_drift. Drop C4 as written.
- The unprovoked KO (erb:1311-1313, 1838-1842) is the only route with no spoken beat; if one is wanted, one Derek bark ("You'll regret this.") on that row, not a narrator line.

### M3 (major, C2 facts): m01 has one phone contact, not three
- erb:1432 and erb:2324 are desk phone objects (reception and Patricia's desk, voicemail), not phone contacts. player_phone lists only agent_0x99 (erb:550-551).
- Proven pattern: m04 robert_vance_phone (m04 erb:1679-1715: id, displayName, npcType "phone", voice, storyPath, avatar, phoneId "player_phone", currentKnot, timedMessages, eventMappings) plus its id in the phone's npcIds (m04 erb:605). Copy that: a `derek_lawson_phone` entry with storyPath ink/m01_phone_derek.ink (one knot, one line, no choices or one "[Ignore]" exit), and add the id to erb:551. npc-manager.js:941-951 also lists a contact once it has a thread, but follow m04 rather than lean on that.
- Name: use a distinct displayName ("Derek Lawson (mobile)"). A phone NPC registers at start and wins a display-name tie (person-chat-minigame.js:178-200), so a second "Derek Lawson" captures the "Derek Lawson:" lines of the confrontation. m04 hit exactly this and fixed it with "Robert Vance (ops desk)".
- The sendTimedMessage must sit on the new contact's own eventMappings (it sends from the mapping's NPC, npc-manager.js:2978-2993).

### M4 (major, C2 timing): the text fires inside HaX's thread
- operation_shatter_reported is set at m01_phone_agent0x99.ink:519, before "Good work discovering this..." (:522) and #exit_conversation, so a 4 s delay can land while HaX's chat is still open. On the device route shatter_reported_after_device (:527-543) runs even longer.
- Fix: key the mapping on `conversation_closed:agent_0x99` with condition `globalVars.operation_shatter_reported === true && ...` and onceOnly (the m04 lesson-20 shape, m04 erb:1706-1715), or keep the global trigger and add `waitUntilIdle: true`. Add `skipIfGlobal: "derek_confronted"`.

### M5 (major, C2 opener): the new opener doubles two lines
- Derek's start already says "You're not an IT contractor. And you've found Operation Shatter." (m01_derek_confrontation.ink:65), so the plan's variant "You came. Good. You're not an IT contractor, are you?" says it twice (L2). :63 "I've been watching you..." also restates the text just read.
- Fix: replace only :61 with `{m01_derek_summoned: You came. Good.|{m01_derek_walk_heard: I said I'd want to know why you were in my server room.|Still auditing? You've been busy.}}` and wrap :63 in `{not m01_derek_summoned: ...}`. Declare `VAR m01_derek_summoned = false` in the ink and the global in erb.
- Slice C misses test/js/m01-r5-derek-ko.test.mjs (:35, :52, :63 pin "I've been watching you" and "IT contractor"). Add it to the grep list beside m01-derek-stale-hub.test.mjs and person-chat-seeded-restart.test.mjs.

### m1 (minor, C2 routes)
- A player already standing in the break room when they report gets "Break room. We'll talk." from the man in front of them. Add `&& globalVars.m01_player_in_break_room !== true` (latch erb:1542-1544, global erb:2879).
- A player who reached Derek's menu, left, then reported gets a summons to a talk already started. derek_choice_reached is an ink VAR only (no scenario global), so it cannot gate the row. Accept, or have the confrontation ink set a declared global at :66 and add it to the condition.
- Derek having the number: Sarah takes no number at check-in (m01_npc_sarah.ink:62). An IT manager could pull it from the contractor booking; say so in O1 rather than add a line.

### m2 (minor, C1)
- Settled: doc_it_incident_log is declared (erb:2836), so a mapping condition can read it. Reading the "IT Incident Log" (erb:2208-2216) applies its onPickup set and takes it into the Notepad (interactions.js:2246-2276), so "on the desk" (not read) and "Hang on to my paper log" (read) are both state-true.
- Line a ("My paper log on the desk is the only copy left.") points at the clue beside it (L8 is borderline). It is a fair nudge on a first mission; keep.
- Retire the S3 row (erb:2050-2054) in place and append both rows last with the same condition plus `&& globalVars.doc_it_incident_log !== true` / `=== true`.

### M6 (major, row 11): C1 and C2 still leave the cost told, not handled
- LIFT_LIST.md part (c) asks that the act remove one option and leave another open. After C1 the paper log still gates nothing: no lock, choice or line reads it except the debrief (m01_closing_debrief.ink:175-180). R3 (PX_REVIEW_R3.md:82) said 4 needs part (c) or a mechanical cost. C2 is a threat, not a cost.
- Stronger and cheaper change (S, 0 new mechanics): put the door log into Derek's evidence menu (m01_derek_confrontation.ink:66-85), where the player spends it:
  - `+ {found_casualty_projections && not m01_door_log_wiped} [Your server room badge entries, every night this week.]` -> one Derek line, e.g. "Logs. Anyone can fake a log." then confrontation_choice.
  - `+ {found_casualty_projections && m01_door_log_wiped && doc_it_incident_log} [You wiped the door log. Kevin kept a paper copy.]` -> Derek: "Kevin. Of course Kevin kept paper." then confrontation_choice.
  - Wiped and the paper log not read: neither option shows. The wipe has visibly taken one line of attack; the other openers stay, so nobody is stranded.
  - Add `VAR m01_door_log_wiped = false` and `VAR doc_it_incident_log = false` to the ink. 2 Derek clips, 2 player choices. Routes: ink route set gains wiped+paper, wiped+none, not-wiped (Derek confronted before the walk).
- With C1's "Hang on to my paper log", the screen ("Entries: 0"), Kevin's line, the missing or present choice and the debrief line, all four parts of the recipe are in play. This is what can earn row 11 a 4.
- Office life and physical security: the plan's rejections hold (below). A Fatima-Graham exchange adds nothing to rows 2 or 11. No first-mission physical change found that beats the menu option on cost.

### Section 3 rejections (Q5): both hold
- revoke_card: apply-actions.js ~725-740 appends to revoked_card_ids; game.rb:5241-5249 reads it grow-only and a revoked card opens no rfid lock; server room is rfid (erb:2673). Revoking on the walk would strand the archive and VM work. Rejection correct.
- Ops log: ops_log_events.rb:23-83 registers badge, sign-in, MFA, net and helpdesk events, nothing that removes or marks rows deleted, so the wipe cannot be shown there without a new event and UI. Rejection correct.

### Q6 lines (line-patterns.md)
- "You were in my server room. I know what you opened. Break room. We'll talk." L3 fine (he wants to learn what the player knows). Third "server room" in a row with the walk-on bark (erb:2164-2170) and :61 (L2); M5's fix removes the :61 repeat. Keep the text.
- "He's just wiped the server room door log. Hang on to my paper log. It's the only copy left." Plain, state-true. Fine.
- C4 narrator line: L2 repeat (M2). Drop.

### Q7 O1
- Keep O1 with the owner: Derek texting is a new antagonist channel and a tone call for the first mission. Add to it the two silent story calls C2 makes: Derek has the player's number (from the booking), and Derek summons rather than runs or hides evidence after learning what was opened.
- The M6 menu option can be taken without asking (two lines, no new mechanic, closes R3's ask).

### Process note
- Two slips by this reviewer early on: one grep and one sed -n over .erb files (m04 erb lines 1660-1679 and a text search), against the brief's rule. No secrets were in the output. Not repeated.

## Per-row verdict
- Row 1: 3 holds. Files carry the fix (debrief :923); needs the owed live check. C4 does not help (M2).
- Row 2: 3. C2 adds one tense beat if built with M3-M5; the opening still needs its live proof. Not a 4 on this plan.
- Row 4: can reach 4 with C2 built with M3-M5 (enemy on the player's own screen, plus the wipe screen).
- Row 5: 3 holds; no change aims at it; camera proof owed.
- Row 11: 3 as planned. 4 needs M6.
- Row C: clean in files; 4 once the surrender leg is proven. C3 not needed.

Verdict: revise.
