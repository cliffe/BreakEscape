# m06 office-life delta plan: review R1

Reviewed: `office_life/DELTA_PLAN.md` at `5e072b80cd`. Line numbers are `scenarios/m06_follow_the_money/scenario.json.erb` (`sc`) at that commit unless a file is named.

**Counts: 1 Blocker, 3 Major, 8 minor.**

## Blocker

### B1. HaX's mapping list does not end where the plan says (`sc:1797`, `sc:1927`)
Plan 4.1 says HaX's `eventMappings` "ends after the safe-opened `triggers.each` loop that starts at `:1797`". It does not. After that loop (`sc:1797` to `:1806`) and the bare comma at `:1807`, 25 more mappings follow: the S1-11 Kemal text (`:1809`), the S3 sweep wiring (`:1816` to `:1921`) and the KO checkpoint `room_entered:trading_floor` / `ko_floor_passed` (`:1922` to `:1927`). The array closes at `:1928`. A builder who appends "after the loop" inserts seven mappings in the middle and shifts 25 saved indexes, the thing the index rule forbids.
**Fix:** anchor the seven new mappings after the `ko_floor_passed` mapping (`:1927`, add a comma after its `}`), immediately before `]` at `:1928`. Say "after the mapping whose `setGlobal` is `ko_floor_passed`", so the anchor survives line drift.

## Major

### M1. `test/js/m06-sweep.test.mjs:61-78` pins HaX's tail exactly; the plan's test list misses it
The test finds the S1-11 mapping and `deepEqual`s every eventPattern after it, ending with `room_entered:trading_floor`, and checks `tail[17]`. Seven appended mappings make it fail (RED on the next train). `maps.slice(-17)` at `:56` also shifts onto the new mappings (their conditions are `value === true`, so that check still passes, but it no longer covers the sweep conditions it was written for).
**Fix:** add `test/js/m06-sweep.test.mjs` to 10.1's known hits; the builder extends the expected tail with the seven new patterns in order (`npc_attacked:trader_npc`, `...:lerato_dlamini`, `...:tomasz_wisniewski`, `...:blockchain_analyst`, `...:irina_volkova`, `global_variable_changed:staff_struck`, `global_variable_changed:irina_struck`) and moves the `slice(-17)` window to `slice(-24, -7)` so it still reads the sweep block.

### M2. The upset opening never plays on a first talk (`ink/m06_npc_lerato.ink:13-21`, `ink/m06_npc_tomasz.ink:12-20`)
Plan 6.2 says "`start` diverts to `hub` on every talk, so the first talk after trouble also opens on it". On a first talk `start` sets `hub_quiet = true`, prints the greeting ("Evening. I'm on the phones and the rota tonight." / "Sorry, I am in the middle of a ticket. How can I help?") and diverts to `hub` with `hub_quiet` still true, so the guard `{floor_staff_upset and not hub_quiet: -> upset}` is skipped. A player who hits Dani before ever speaking to Lerato gets her cheerful greeting and full menu. That is the likeliest order (Dani is the first floor NPC most players meet). The m05 shape works there because m05's `start` is a bare `-> choices`; m06's `start` is not.
**Fix:** put the guard in `start` as its first line too, before `~ hub_quiet = true`: `{floor_staff_upset: -> upset}`. `upset` sets `hub_quiet`, exits and diverts to `hub`, so the next talk re-enters cleanly; `met_player` stays false, which is harmless (nobody gets a greeting after trouble). Keep the `hub` guard for re-talks. Add a P3 check: (d) a fresh game, hit Dani, then the first-ever talk with Lerato opens on her upset line.

### M3. A punched Irina forces a knock-out to finish the mission; the plan says the opposite (`sc:1430-1456`, `sc:1774`, `ink/m06_phone_agent_0x99.ink:189,211,213,356,580`)
Checked: a punch on a calm NPC sets it hostile (`public/break_escape/js/systems/player-combat.js:64-73`), a talk tap on a hostile NPC gives "She's past talking." (`combat-input.js:12-18`), and nothing in m06 calms her (the only calm paths are the debug helper and the influence bridge, `npc-game-bridge.js:985`, which m06 does not drive). So after a hit:
- `irina_fate_decided` is set only by her ink (`ink/m06_npc_irina_volkova.ink:638`, `:669`) or her `npc_ko` mappings (`sc:1430` to `:1456`). The `ready` latch needs it (`sc:1774`). With the talk closed, a KO is the only way to the ending, unless she was already detained (then `irina_taken` still fires on the next room entry and hides her).
- The executive badge (main path to the wing), the CTO badge and the wordlist come from her talk or her KO. HaX's relay options open only on `irina_ko or irina_taken` (phone ink `:189`, `:211`, `:213`), so they stay shut for a hostile, standing Irina. A recruited Irina who is hit also loses her slot checks.

Plan 2.2 says "a leash closes no route", and 4.1's text "You hit Volkova. She won't talk to you now." "points nowhere". It is true, but it leaves the player with no next step on the main path, against the one-clear-next-step aim. The dead end is on the base already; this pass owns the attack reaction, so it should close it.
**Fix (planner picks one, records why):**
(a) Preferred, no forced violence for items: add `or irina_struck` to the three relay gates and the two "ask me for a copy" branches (`:356`, `:580`) in the HaX phone ink, so copies open once she is hostile. Make the text say what is still open and what is not, plainly, e.g. "You hit Volkova. She won't talk to you now. Ask me for copies of anything she was carrying. Her part still has to be settled, and talking is off the table." Then add a P4 check that the relay options appear after a hit.
(b) Minimum: keep the inks, and the text names the only route left in plain words, e.g. "You hit Volkova. She won't talk to you now. Whatever she was carrying, you'll have to take off her." The planner should also say in 2.2 that the hit, not the leash, closes the talk route.
Either way, re-check the `assets_decided` nag at `sc:1507` ("nobody has decided what happens to her. That's yours too.") for a hostile Irina; it should not suggest a talk.

## minor

### m1. `offWhen` swap assumes every KO follows `npc_attacked` (`sc:2369`, `:2379`, `:2388`; `sc:1791-1794`)
`npc_attacked` fires only when the NPC was calm at the punch (`player-combat.js:64`). An NPC already hostile by another route (influence threshold, deduction fight) can be knocked out with no `npc_attacked`, so `floor_staff_ko` turns true and `floor_staff_upset` does not, and the machines stay on. `offWhen` takes one condition or an all-must-match object, never an either (`npc-work.js:32-41`).
**Fix:** add `"floor_staff_upset": true` to the `setGlobal` of the four existing `npc_ko` mappings at `:1791` to `:1794`. Same indexes, no new mapping.

### m2. Mapped breaks and the print command still read `!floor_staff_ko` (`sc:2239`, `:2240`, `:2284`, `:2327`, `:2329`)
After a hit short of a KO these still set caffeine to 20, so Dani, Lerato or Tomasz head for a machine that is off, every 120 s to 240 s. "Finds nothing to use, which is the intent" holds, but it is needless needs churn and a confusing debug label in the live runs.
**Fix:** change the five conditions to `!globalVars.floor_staff_upset` (with m1, upset covers every KO). Same indexes.

### m3. The Irina and staff hit texts can land with the KO texts (`sc:1434`, `:1442`, `:1449`, `:1456`, `:1569`)
A short fight sends "You hit Volkova..." at 2.5 s and "Volkova's down..." at 2.5 s after the KO. If the KO comes within a few seconds the two texts say opposite things side by side.
**Fix:** add `"skipIfGlobal": "irina_ko"` to the Irina text. The staff text covers four NPCs, so leave it, or note in 4.1 that it can precede a KO text by design (as m03 and m05).

### m4. Combat golden: name the command and the expected diff (`test/fixtures/combat_stats_golden.json:2248-2370`)
Today `irina_volkova` and `blockchain_analyst` sit in m06's `defaultNpcs`. The change moves both into `hostile` with `leash: true`, nothing else. `node tools/combat-stats-dump.mjs --write` rewrites the whole file, so any drift from main would ride along.
**Fix:** 2.2 names the command and says: the diff shows only those two moves in m06; anything else is reverted.

### m5. Priya's leash insertion point (`sc:2777`)
`"taskOnKO": "question_the_analyst"` is Priya's last key and has no trailing comma. Say "add a comma after `taskOnKO`" so the build does not produce invalid JSON.

### m6. P7(b) seeds two exchanges at once (`sc:2268`, `:2270`)
Seeding `irina_taken` true with `monitoring_enabled` true also opens `ex_floor_after_irina`, which is listed first. **Fix:** P7(b) seeds `heard_ex_floor_after_irina: true` as well, or expects the Irina exchange first and then the Satoshi one.

### m7. Docs step misses `office_life/SPOKEN_LINES.md`
The two new upset lines and the five new pool shapes should be listed there, as every November line is. Add it to 11.6.

### m8. Player KO near a leashed hostile Irina (`sc` `combat.respawnCheckpoint` trading_floor 4,3)
The respawn point is about two tiles from her post (5,5). Add a P4 check: Irina knocks the player out; confirm the restart calms her or the respawn is outside her chase, so there is no KO loop.

## Checked and correct

- **Recruit route and `irina_taken`.** The only setter is HaX's `room_entered` loop (`sc:1759-1767`), condition `irina_arrested === true && irina_taken !== true && irina_ko !== true`. No ink sets it. The recruit route never sets it, so the 6.3 gate keeps "More police ... Again" off that route. A detained-then-KO'd Irina never sets it either, but her KO sets `floor_staff_ko`, which already closes the exchange. `irina_arrested` would work as the gate too; `irina_taken` is fine.
- **Leashes.** `behavior.hostile.leash: true` with no `chaseRange` keeps the chase to her start room (`npc-chase-leash.js:25-37`), so Irina's KO drops on the trading floor and Priya stays in the lab. Same form as Dani (`sc:2228`).
- **Hit globals and texts.** Seven globals, false to true only, set by `onceOnly` mappings. Bounded; nothing grows in `player_state`. No new mapping writes `cover_strained`.
- **Credits.** Every cited line (`:270`, `:277` to `:285`, `:296`) matches. The new conditions are mutually exclusive with each NPC's KO line. The fallback at `:296` is unreachable (`!(!satoshi_ko) && !(satoshi_ko)`), as the handover says; adding the terms is harmless.
- **`floor_staff_upset` not set by a Priya hit.** Agreed: the lab is off the floor and Priya's own hit makes her hostile.
- **Upset lines.** "Stay back. I saw what you did." and "Please keep away from me." are plain, short, in ink (voiceable), give nothing away, and fit who can see the floor.
- **Room tone.** Room types (`sc:2085` trading, `:2738` lab, `:2463` servers, `:2594` vault) and the profiles (`office` 1.0 with typing and spots, `it` 0.8, `server` ventilation 0.6) match `room-tones.json`; `office-room-tone.js:74` filters the spots as the plan says.
- **Story re-check.** `STORY_FACTS.md:123` does quote a line not in the game; `ink/m06_npc_lerato.ink:59` reads "Ten minutes and this phone won't stop." Pool lines, laptop and handover sheet text carry no codes, wallets or amounts.
- **Maps.** Since 21 Nov only `room_hce_lab` (`70ab1cf46d`) and `room_hce_servers` (`894124336f`) changed; the trading floor did not.
- **Other cited lines.** `:685`, `:810`, `:830`, `:1791-1794`, `:2140`, `:2201-2242`, `:2228`, `:2246-2287`, `:2268-2270`, `:2289-2332`, `:2364-2390`, `:2391-2458`, `:2777` all match. The only wrong anchor is B1.
