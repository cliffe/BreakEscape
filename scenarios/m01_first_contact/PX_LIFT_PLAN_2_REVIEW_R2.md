**0 major, 1 blocker, 3 minor. Verdict: revise.**

All eight round 1 findings are addressed in the plan. The M3 fix, as written, causes the blocker below. I found no struck text, no "changed in R1" notes and no planned map edits.

**B1 (blocker, C2): Derek's summons would arrive as soon as the game starts**
- Putting the id in `npcIds` (erb:551) lists the contact from the start, and preload runs its ink and stores any NPC line as unread (`systems/inventory.js:660-668`, `phone-chat-conversation.js:1475-1560`). A timed text also doesn't count as thread history, so opening the thread would run the line again (`phone-chat-minigame.js:699-700`).
- Fix: leave the id out of `npcIds`, so the contact appears once the text gives it a thread (`phone-chat-ui.js:855-864`). Make the ink a stub with no NPC line, only `+ [(Close.)] #exit_conversation -> start`, as in `m04_phone_robert_vance.ink`.
- Also set `storyPath` to the compiled `.json`, and declare the NPC in `reception_area.npcs` beside `agent_0x99`. Add a live check that there is no contact and no badge at game start.

**m1 (minor, C2): the text can still arrive after a talk, a fight choice or entering the break room**
- `skipIfGlobal` takes one name (`npc-manager.js:1414`), here `derek_confronted`. The mapping's condition is read when HaX's thread closes, not at delivery. A talk or break-room entry inside the 4 s still gets the text. With MS2 it can be held until after a fight choice, and `m01_derek_summoned` is already true.
- Fix: skip on a new global, `m01_derek_text_void`. Set it from rows on `m01_derek_talk_started`, `derek_confronted` and `room_entered:break_room`.

**m2 (minor, C3): the fight-route row has no delay**
- "Same eventPattern, onceOnly and condition" drops the 2000 ms at erb:1317. With no delay, the text can be delivered before the `fight_outcome` chat opens, so `waitUntilIdle` has nothing to wait for.
- Fix: in both new rows write `sendTimedMessage: { delay: 2000, ... }`, with `waitUntilIdle: true` inside it on the fight row (`npc-manager.js:2990`).

**m3 (minor, tests): some changed rows and states aren't covered**
- Slice E tests no exclusion in the send condition except "confront first". Slice C has no case where the log isn't wiped, and slice B names no assertion for the two new rows.
- Fix: add a node test that runs the C2 condition against each excluding global and checks both C3 rows. Add an ink route with `m01_door_log_wiped` false that expects neither wipe choice.

Assumption: B1 comes from reading the preload and contact-list code; I ran nothing.

Assumption: I didn't recheck whether the validator objects to a phone contact left out of `npcIds`, so the builder should run it.
