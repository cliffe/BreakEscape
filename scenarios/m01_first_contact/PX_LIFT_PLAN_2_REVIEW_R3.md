# PX_LIFT_PLAN_2 review R3

Head 2e49c4802e. Read-only.

## Checks run

- conversation_closed:agent_0x99 is emitted by every real close of HaX's thread: back to the list (phone-chat-minigame.js:3745), phone teardown (:3953), a form forced shut (:2652), and the ringer adapter for a displaced thread (phone-ringer-dom.js:709). It is held back only while the phone is closed for a call or suspended for a child form (:3673-3676), and fires at the real close. OK.
- Phone contact outside npcIds: listed only once it has history (phone-chat-ui.js:851-863); preload filters to npcIds (inventory.js:653-658), and the stub has no NPC line anyway. Shipped precedent: m03 victoria_sterling_phone (m03 erb:1918-1950, "Not in npcIds, so she appears as a new contact when the first text lands (m09 recruiter)"), with the same stub ink (m03_phone_victoria_sterling.ink). Validator only warns for call entries outside npcIds (scripts/validate_phone_calls.rb:575-577). Pending texts survive a reload (npc-manager.js:4765-4800). Timed texts from a phone NPC are not voiced (npc-manager.js:4640 useTTS person only). Avatar exists. OK.
- skipIfGlobal read at delivery (npc-manager.js:4612-4616) and by the bark's stillValid. OK.
- Throwaway ink compile (inklecate) of derek ink with the C2 opener, the wrapped line, the talk_started tag, the `- (openers)` gather and both C4 choices: compiles clean. inkjs runs: wiped without paper -> Derek's line -> menu returns without that choice, three sticky openers left; wiped with paper -> confrontation_choice; not wiped -> neither choice; summoned -> "You came. Good." then "You're not an IT contractor..." with the tag on the first line. OK.
- C3: derek_fight_triggered is set by #set_global in choice_fight while the chat is still open (derek:321), and a fight needs entropy_reveal_read (derek:54-56), so on every fight route it is true before npc_ko, and the fight row's "entropy_reveal_read === true" holds. The fight_outcome chat is combat-exempt (npc-manager.js:1505-1506, 3686) so it opens at once and waitUntilIdle has a chat to wait for. Unprovoked KO opens no chat (erb:1790 needs derek_fight_triggered). OK.
- C1: delayMs rows are checked at schedule (npc-manager.js:1155-1160) and re-checked at fire (:1220 log, _handleEventMapping). See m2.

## Findings

### M1 (major, C2): a report sent from inside the server room gets the summons before Derek's walk-on, and the walk-on then repeats and contradicts it
- Evidence: the archive is in the server room and HaX's text 2.5 s after reading it says "Report in before you go after Derek" (erb:1004-1010), so reporting before leaving is the natural move. The walk-on fires on the first IT room entry after the server room, with no check on the report or the summons (erb:2165-2170: `server_room_entered && !derek_confronted && !derek_fight_triggered && !m01_derek_ko && !m01_derek_walk_done`). The plan's own row 5 "thorough route" (every room, then leave the server room) is this order. C2's send condition (plan:85) does not read m01_derek_walk_done.
- Player sees: phone text "You were in my server room. I know what you opened. Break room. We'll talk." Then, one room later, Derek walks in and says "You've been in my server room. I'll want to know why." and wipes the log, then "You came. Good." in the break room. Same fact twice in a minute, and "I'll want to know why" after "I know what you opened".
- Fix: add `&& globalVars.m01_derek_walk_done === true` to the C2 row's condition, and append a second row on derek_lawson_phone: eventPattern `global_variable_changed:m01_derek_walk_done`, condition `value === true && data.oldValue !== true && globalVars.operation_shatter_reported === true && globalVars.m01_derek_summoned !== true` plus the same exclusions as the first row, onceOnly, setGlobal m01_derek_summoned true, sendTimedMessage delay 3000 (after the walk-out; it shares the 4.5 s gap with HaX's wipe texts, erb:1373-1382), skipIfGlobal m01_derek_talk_started, message without the first sentence (e.g. "I know what you opened. Break room. We'll talk."), since he has just said it. Add to slice E's node test and live proof: report from inside the server room, then leave; expect the walk-on, then one text, then the new opener.

### m1 (minor, slice D): the probe is already answered by shipped code
- Evidence: m03 victoria_sterling_phone (m03 erb:1918-1950) and m09's recruiter are second phone senders outside npcIds, sending from their own eventMappings with the same stub. The plan cites m04's robert_vance_phone, which is in npcIds (m04 erb:605).
- Fix: point C2's "copy the shape" at m03 victoria_sterling_phone, and replace slice D with a grep for that contact's existing tests (or fold the "second sender" assertion into slice E's node test).

### m2 (minor, C1): picking up the paper log in the gap before Kevin's line silences both rows
- Evidence: each new row's condition is checked when it is scheduled and again when it fires (npc-manager.js:1155-1160, then _handleEventMapping). With the log unread at walk_done only the "not read" row is scheduled; if the player picks the log up before it fires (600 ms, longer while a minigame such as the station holds it), its re-check fails and the "read" row was never scheduled. HaX's rows need Kevin KO'd or the player gone (erb:1375, 1380).
- Player sees: nobody mentions the wipe; only "Entries: 0" if they open the station. C4's choice text is then the first they hear of it.
- Fix: add this case to the "One gap" paragraph (plan:63) as accepted, and add it to slice A's live proof (walk ends, pick up the log at once: expect silence, so the record matches). A twin row keyed on the pickup would need a latch the bark row cannot read itself (the bark's condition is re-run after the row's own setGlobal, erb:1538, 2030), which is more than this case is worth.

## Not checked
- Whether a reload in the 1-2 s between HaX's close and delivery can lose the pending text while m01_derek_summoned (a global delta) survives, which would play "You came. Good." with no text. exportTimedMessages exists (npc-manager.js:4765); how often state-sync sends it was not traced.
- Server-side filtering of the new NPC and its storyPath: not read; the m03 precedent ships the same shape.
- C2 opener states: "You came. Good." plays wrongly only in the race the plan names (plan:88) and the unchecked reload case above. A reload after the opener replays it, as the current opener already does.

## Counts
0 blocker, 1 major, 2 minor. Verdict: revise.
