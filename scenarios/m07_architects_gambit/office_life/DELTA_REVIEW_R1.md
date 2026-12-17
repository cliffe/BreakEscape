# m07 office-life delta plan: review R1

Plan: `office_life/DELTA_PLAN.md` at `6c59b2fa1a`. Line numbers are `scenario.json.erb` at that commit unless a file is named.

**Counts: 0 Blocker, 2 Major, 6 minor.**

Checked and holding: the cited lines in section 0 and 2.2 (`:851`, `:1275`, `:1287`, `:1299`, `:1662`, `:1766`, `:2174` to `:2177`, `:2581`, `:2847`, `:3001`, `:3021`, `:3074`; the observation is at `:2306`, one line off). The leash code does what 2.2 says: a leashed patroller that gives up returns `'patrol'` (`npc-behavior.js:1300-1302`), its post is the nearest waypoint of a single-room route (`npc-behavior.js:1340-1345`), and Hollis's route is single-room (`:1774-1792`). So the three HaX promises become true and his patrol resumes. `requiredGlobalsHold` uses strict equality (`npc-needs.js:401-407`), and both gate globals are declared `false`, so the pool gates open at the start. The three new mappings go after `ko_servers_passed` (`:1657-1662`), the current last entry. The room-tone profiles `quiet_office` and `server` exist in `room-tones.json`. The m04 control-room precedent fits the control room and the generator hall, and leaving the checkpoint and vault unmapped is reasonable. The Hollis, Park and Mercer leash adds no difficulty: their stats stay as they are and chases only get shorter. Nothing in the plan's spoken lines gives away a code or a route. The one new global is a boolean that only goes false to true, so player_state does not grow.

## Major

### M1. The pools and exchanges play after the red screens, and the cascade gate comes too late to stop that
`scenario.json.erb:1856-1863`, `:2174`, `:2186`, `:2219`; plan 0 gap 3 ("Holds ... 'Don't jinx it' stays true until the cascade runs") and 6.1.

`architect_contact` is set by the Architect's T-30 row 5 s after the player first enters `operations_floor` (`:1856-1860`). From then on the floor lighting is red (`:2111`, `:2134`), Adaeze barks "Every screen just went red." and Gwen "That isn't ours. Nobody touch anything." Adaeze's thirst starts at 40, decays 10 a minute and is urgent at 30, so her first cooler trip comes about a minute after entry. That means nearly every pool line and both exchanges play after the red screens and the two barks. "The load is holding. Don't jinx it." and "Almost there. Almost." then read as if nothing has happened. The plan's re-check measured the lines against the cascade and missed the contact beat, which comes much earlier and which every player sees. This breaks "stakes shown through action": the operators have just watched a hostile takeover and go back to small talk.

Fix: in 6.1 or 6.2, rewrite the two lines that ignore the contact, keeping the pool at four lines so the gate and the cache keys of the other six stay as they are. For example, Adaeze's "The load is holding. Don't jinx it." becomes "Board's still red. I'm not touching it." and "Almost there. Almost." becomes "Two minutes, then I'm out." Re-voice them with Adaeze's two hub lines (4 clips, not 2), and run `npc-dialog-review` on all four. Keep the `cascade_armed` gate. Check the exchanges the same way. `ex_going_now` fits after the contact, and `ex_last_two` (muster board, coffee) works as nervous small talk, so both can stay, but the plan should say it made that check. Update the "Holds" bullet in section 0, and the V6 office-lines expectation in 10.1, since the pool lines change. Gating the pools on `architect_contact: false` is the wrong fix: the gate would close 5 s after entry, so no pool line would ever be heard.

### M2. Elena would become the hardest hitter in the mission, posted in the hub room
Plan 2.2 (`elena_rodriguez`: `"behavior": { "hostile": { "leash": true } }`); `hostile-config.js:54-63`, `combat-config.js:93-99`; `scenario.json.erb:2350-2354`, `:2402-2413`.

A `behavior.hostile` block with no numbers makes Elena an authored brawler at the engine defaults: chase 145 (the player walks at 150), 10 damage a hit and 100 HP. The PASS 5 tuning said those defaults "made every fight a KO" (`:2577-2579`). Hollis hits for 4, Park for 4 and Mercer for 3, so the frightened engineer would hit harder than the guard. The leash makes it worse in one way. The server hall is the hub: the Kali field console is there (`:2404`), and so are the doors to the control room and the generator hall (`:2350-2354`). A leashed hostile Elena stays in the hall for the rest of the run (until a Restart) and chases again on every crossing (`npc-chase-leash.js:13`), with a 400 px default range that probably covers the whole room. Before this change she followed the player out once. Now she waits on the main path. The plan's balance note covers only the three fighters. The new HaX text also opens "Elena wasn't going to fight you", but a brawler Elena swings back every 2 s.

Fix: give her `{ "leash": true, "fightStyle": "cower", "attackDamage": 2, "chaseSpeed": 60 }`. `cower` runs from the player and jabs only when cornered (`fight-styles.js:18-19`, `:63-75`), and m01 and m10 already use it. That fits the character and the text, and it keeps the hub passable. Add a check to R4: after the hit, cross the server hall twice (ops floor to control-room door, then to the Kali console) and record any damage taken and whether she closes in. Record the chosen numbers in the combat golden and in the balance note in 2.2.

## minor

### m1. A Restart calms Elena but leaves `elena_struck` set
Plan 4.1, `scenario.json.erb:1301-1315`.

A Restart after a player knock-out calms every NPC that was not knocked out (`npc-hostile.js:259-294`). The mission already clears the "ko" latches for Hollis, Park and Mercer at that point (`:1308-1315`). Elena would be talkable again, but `elena_struck` stays true. A player who then gets the password from her, without turning her, still sees "Struck at the rack, said nothing more". And because the setting row is `onceOnly`, a second hit after the Restart would not set the global again. Fix: make the `npc_attacked:elena_rodriguez` row `"cooldown": 0` instead of `onceOnly` (the HaX text row's `onceOnly` already limits the text to one). Append a fourth mapping, last: `npc_hostile_state_changed` with `data.npcId === 'elena_rodriguez' && data.isHostile === false && data.reset === true`, setting `elena_struck: false`. Add it to the node test and to R5.

### m2. "Exactly one Elena line always prints" is not true
Plan 4.1, `scenario.json.erb:260-264`.

A turned Elena stays at the rack (`ink/m07_npc_elena_rodriguez.ink:65-66`, post_turn_hub), so she can still be knocked out, and turned plus KO prints both `:260` and `:262`. This is an existing bug, but the plan claims the opposite and its node-test states leave the case out. Turned plus struck leaves no trace, and the credits still say "cooperating". Fix: add `&& !globalVars.elena_ko && !globalVars.elena_struck` to the turned line, and make the struck line's condition `globalVars.elena_struck && !globalVars.elena_ko && globalVars.elena_outcome !== 'fled'`. Add "turned then struck" and "turned then KO" to the node test's states.

### m3. Stale ERB comments after the leash
`scenario.json.erb:1262-1264` says "the chase has no leash, so no promise that walking away ends it". `:2577-2579` (Mercer: "no leash") and `:2843-2845` (Park chased to the control-room door) describe the old behaviour too. Fix: slice B updates all three comments to name the delta's leash.

### m4. Hollis's sight cone after an unprovoked punch
`scenario.json.erb:1734-1738`, `:1795-1805`; `npc-sight-challenge.js:226-240`; `npc-manager.js:1529`, `:2002`.

A punch that is not a knock-out sets no `hollis_resolved` (the handover notes this), so his `challengeOnSight` stays live. With the leash he goes back to patrolling the checkpoint while still hostile. Once the combat linger ends, his cone can fire `player_spotted:ray_hollis`, and a conversation opens for an NPC that was hostile when the mapping fired (`wasHostile` true lets it through). The player would then meet the `start` knot from a guard who was just fighting them. The checkpoint is also the badge-station backtrack. Fix: add to R3(a): after giving up, walk back into his cone outside the fight, record whether a chat opens, then use the badge station once with him hostile. If a chat opens, the smallest fix is to append a `skipIfGlobal` latch set on `npc_hostile_state_changed` for `ray_hollis`, or to hand the "no latch on a punch" gap to the story stream as the handover already suggests.

### m5. `CONTRACT.md` is not updated
`scenario.json.erb:2949-2953` says the `globalVariables` block must match `CONTRACT.md` exactly and that "nothing may be added here without adding it to CONTRACT.md". The plan adds `elena_struck` without touching it. The November `ops_staff_upset`, `adaeze_ko`, `gwen_ko` and `heard_ex_*` are not in `CONTRACT.md` either. Fix: in step 6 (docs), add `elena_struck` and the five office-life globals to `CONTRACT.md`.

### m6. Cooler preset claim unchecked
Plan 3.2, last bullet ("`roomTone: true` also turns on the cooler's `startSound`/`outputSound` presets and the duck"). The plan gives no file:line for this. If the preset depends on `officePresets` rather than `roomTone`, the cooler sound is already live, and R6 would test something new. Fix: cite the engine line, or drop the bullet and add a cooler-sound check to R6.
