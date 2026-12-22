# m08 PX lift: build review R1

Reviewer: R1 (Opus, fresh, read-only on game files). Commit under review: `ed8925bdd1` on `design/mi3-m08-px-lift`, against `origin/main`. Excludes the hiddenIf engine field, its demo and docs.

Line refs are `erb:N` for `scenarios/m08_the_mole/scenario.json.erb` at ed8925bdd1 unless stated.

## Findings

(in progress)

Counts: 0 blockers, 4 majors, 5 minors. Line numbers are scenario.json.erb unless named.

### M1 (major): two Nightshades after a hostile reset
Route: the player punches the lobby or clearout record (phase moves to done), is KO'd and picks Restart. resetHostilesForRespawn (public/break_escape/js/systems/npc-hostile.js:273-301) clears nightshade_hostile. On reload the lobby record (around 864) restores visible at the desk with no done-phase exit, the bench copy shows in the lab (hiddenIf at ~2614 is false at done, plus the room_entered show at 2654-2668), and the clearout record (2957) stays in the break room. Talking to it and closing sets clearout_outcome "let" through conversation_closed (2945-2952), giving the wrong credit (272-275, 295) and debrief line (m08_closing_debrief.ink:232).
Fix: a room_entered hide on both records keyed `globalVars.ns_move === 'done' && globalVars.nightshade_ko !== true && globalVars.nightshade_hostile !== true`, and an `ns_move !== 'done'` term on the conversation_closed setter.

### M2 (major): the lobby walk-in is cut short and ATHENA speaks to an empty desk
Route: the setter fires on lab entry with the player present; the player follows him to the lobby. The lobby beats (HaX 1608-1623) fire 4000 ms after lobby entry with whenPerceivable, which passes as soon as the walk-in starts in the player's room (ask-cue.js:112-117, npc-world-bubbles.js:848-858). The beat's walkOut cancels the walk-in (npc-walk.js:1061-1110), so he turns round before he reaches the desk. ATHENA's bark at 1500 ms (752-757, "being read. From this desk.") plays to an empty desk. The bench copy also walks through into the lobby and fades in view while a second copy appears off camera (npc-walk.js:725-728): a visible seam.
Fix, mapping only: set a latch global on `npc_arrived:nightshade_lobby` and require it in the beats and ATHENA's barks; add a reload backstop with arriveIfPresent, since walkIn on a visible NPC emits no arrival.

### M3 (major): ns_bench_walking can stick at true, and nothing tests it
Set at ns_move -> 'lobby' (2691). walkNPCOut returns 'noop' with no npc_left when the bench sprite is already hidden, and a walk-in turned back ends 'cancelled' with no npc_left (npc-walk.js:837-890, 1061-1110). Most of those cases also move the phase to done, so the visible harm is small today, but any later mapping that trusts the flag inherits a stuck true. The 2500 ms delayed walk-in always schedules (nightshade_lobby registers at boot before the lazy lab record) and is guarded only by its fire-time check (npc-manager.js:1155-1219, 2003-2051); a double walk-in is harmless ('already'). Decision A (ns_tidy_hold) and Decision B have no unit tests or demo coverage at all; only the combat golden and ink routes r80-r82 touch this work.
Fix: clear ns_bench_walking on the done move and on game_loaded; add unit tests for both decisions against real dispatcher paths.

### M4 (major): no live proof
Probe items 3-13 in the builder handover were not run, and no browser run shows the lobby walk, the clearout, a reload per phase or a KO respawn. The "new features need full tests" rule applies.

### Decision A: ns_tidy_hold holds (no finding)
game.js:2504-2536 boots with no checkpoint or resumeSpawn into startRoom main_lobby (171). game_loaded (game.js:3092) sets the hold before update-loop room detection, and the bare room_entered mapping with `data.roomId !== 'main_lobby'` and cooldown 0 clears it; rooms.js:3813-3822 emits the bare event before the suffixed one. The hold only lasts while the player stays in the lobby, which is harmless. It cannot be bypassed by a reload because every reload lands in the lobby.

### m1 (minor): HaX and clearout flash
In the locker phase with the break room never loaded, HaX shows on load until room_entered hides her (she has no hiddenIf). The clearout backstop also walks in behind the player while the narration says he already has the holdall down (m08_nightshade_clearout.ink:12).

### m2 (minor): closing the chat counts as "let" with no on-screen cost
conversation_closed sets "let" (2945-2952) but the player who closes the chat never sees the narration of the bag going (clearout ink:22). The cost shows only later on the go-bag text (3228-3235) and credits. Suggest a short narration bark on that close, or a HaX line.

### m3 (minor): tidy test loosened
m08-breach-tipoff now accepts `ns_move === 'locker' && clearout_met !== true` as an OR per mapping. Exact counts (7 + 7) would be stricter. The other re-offsets (blind-fixes-r1, friction, office-delta, wait-idle count 146 and its flagged/unflagged indices) are consistent with the twelve new HaX mappings and are not weakened.

### m4 (minor): test_ns_move hiddenIf
The old string `"ns_move !== ''"` had no globalVars prefix, so safeEvaluateCondition (npc-manager.js:27-125) treated it as unsupported and returned false: it never hid. The demo now has no hiddenIf strings (only comments at test_ns_move/scenario.json.erb:79-80), so it no longer exercises the hide. m08's string (~2614) parses: one bare truthy term and one `!==` term, no `||`.

### m5 (minor): tidy can fire next door
The tidy can fire while the player is in the lab next to the break room (the lab is not a tidy room), so he walks out in view. Acceptable cost; noted.

### Dialogue and freedom
Lines are true per route: confrontation stopped/let branches come first (m08_nightshade_confrontation.ink:138-141), the Montana question is gated on `clearout_outcome != "let"` (208), debrief lines match (m08_closing_debrief.ink:230-233, 251-252). No reveal before the evidence found. Choice labels state their cost plainly ("He'll know he's caught", "The bag goes with him"). Plain UK English, no riddles.

## Verdict
Not ready to land. Fix M1-M3 in mappings, add the tests, then run the live proof (M4). Decision A is sound.
