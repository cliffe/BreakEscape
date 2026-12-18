# m06 office-life delta plan: review R2

Reviewed: `office_life/DELTA_PLAN.md` at `88cb8b29da` (diff against `51ba89dbd4`). `sc` is `scenarios/m06_follow_the_money/scenario.json.erb`, `phone` is `scenarios/m06_follow_the_money/ink/m06_phone_agent_0x99.ink`, `plan` is `DELTA_PLAN.md`.

**Counts: 0 Blocker, 0 Major, 5 minor.** All R1 fixes hold against the code. The Restart reset is correct. Clean enough to build once the minors are taken; no R3 needed unless the owner wants the nag wording re-read.

## Findings

### m1. Struck nag: "put her down" and "until she calms" (`plan:134`)
The text reads: "She won't talk while she's hostile. Until she calms, the only way to settle her is to put her down."
- "Put her down" reads as killing. The mission's own KO texts say "Volkova's down" and "That's one way to settle it" (`sc:1434`); the player punches and knocks out, nothing more.
- "Until she calms" is a hint the player cannot act on. The only thing that calms a hostile Irina is the player's own Restart after a knock-out (`npc-hostile.js:257-300`; no m06 mapping or ink calms her). A player who reads it may wait or walk off and expect her to cool down. It also costs the line its one clear step.
- The claim is true, so the nag is worth keeping: the KO is the only way to settle a hostile Irina, and a player who has just punched her should hear it once, plainly. It does not push beyond what the player already chose, since they started the fight.

**Fix:** use the plainer line, with no hedge and no prompt to talk: "That's the money settled. Nobody has decided what happens to Volkova, and she won't talk while she's hostile. Knocking her out settles it." Update `plan:134`, the 4.1 bullet at `plan:144`, and `DELTA_HANDOVER.md` ("hedges 'until she calms'").

### m2. `:227` "How do I play Volkova?" stays on offer for a hostile Irina (`phone:227`, `plan:161`)
The plan leaves it as opt-in. Its two answers (`phone:279-298`) say "How do I turn her?" and "Then you detain her", both talk routes, and the knot ends "Try the other way first". After a hit, three texts and the recap say talking is closed; this menu item says the opposite. It is the one place HaX still tells the player to talk to a hostile Irina.
**Fix:** add `and not irina_struck` to the `:227` gate. One word, no new line, no voicing. A Restart clears `irina_struck` and the item returns when she can be talked to again. Add it to the 4.3 site list and P4 (e).

### m3. Hit text on an open fate gives no next step when the money is already settled (`plan:128`, `plan:134`)
The "fate open" hit text says "Her part is still open, and talking is off the table." and stops. The only line that names the way (the nag, `plan:134`) fires on the `assets_decided` event. A player who settles the money first and then punches Irina gets the hit text and never the nag. They are left to infer a knock-out. It is not a dead end (the fight is already on, and the task list shows `decide_irina_fate`), but it is the one clear step the aims ask for.
**Fix:** either (a) split the open text on `assets_decided`: the `=== true` variant ends with the m1 sentence "Knocking her out settles it." in place of "Her part is still open...". That is a twelfth mapping, so update the count in 4.1, 7, 10.1, the handover and the `m06-sweep` tail list, or (b) accept it and say so in 4.1. (a) is the better of the two.

### m4. Hit texts offer copies when none may be on offer (`plan:128`, `plan:131`)
"Ask me for copies of anything she was carrying." sends whatever the player holds. If the badge and wordlist are already in the kit, or the fund is not yet found, the menu shows no relay option (`phone:189`, `:211`, `:213`; each knot says "I've nothing left to send" if forced). The text promises more than the menu offers.
**Fix:** "If you need her badge or her wordlist, ask me for a copy." (conditional wording, same length). Keep the "settled" variant's meaning.

### m5. The cited precedent is not in the repo (`plan:149`, `DELTA_HANDOVER.md`)
The plan and handover cite "the m07 `elena_struck` pattern". No file under `scenarios/`, `public/` or `test/` contains `elena_struck`. The real precedents are on this branch: `sc:1661-1667` (m06's own reset mapping for the minder, `data.isHostile === false && data.reset === true`), m03 `:1751`, m04 `:1327-1339` and m10 `:1820-1872`.
**Fix:** cite those instead, so the builder can read the shape. The mechanism itself is sound (see below).

## Checked and correct

**R1 fixes**
- **B1.** `ko_floor_passed` is the last HaX mapping (`sc:1922-1927`) and the array closes at `sc:1928`. The `triggers.each` loop (`sc:1797-1806`) and its bare comma (`sc:1807`) are correctly named as the wrong anchor. Appending after `:1927` with a comma keeps every saved index.
- **Count.** The 4.1 block holds 11 rows: five setters, the staff text, two Irina texts, the nag twin, two clear rows. 4.1, 7, 10.1 and the handover all say eleven.
- **M1.** `test/js/m06-sweep.test.mjs:64-78`: `tail` is 18 rows today (index 0 to 17, `ko_floor_passed` at 17). After the build it is 29. `slice(-17)` today covers `tail[1..17]`. `slice(-28, -11)` on 29 rows covers `tail[1..17]`, the same 17 rows, exactly. The new expected-pattern list has the eleven in the same order as the 4.1 block. `tail[2]`, `tail[10]`, `tail.slice(14, 17)` and `tail[17]` do not move. The `||`/bracket regex (`:58`) still passes on the new conditions (`!globalVars.floor_staff_ko` has no bracket).
- **M2.** `m06_npc_lerato.ink:13-21` and `m06_npc_tomasz.ink:12-20`: `start` sets `hub_quiet` and diverts to `hub`, so the `hub` guard alone would be skipped on a first talk. A guard on the first line of `start` fixes it. `upset` sets `hub_quiet`, exits and diverts to `hub`, which consumes the flag at its top, so the saved state has `hub_quiet = false` and the next talk re-enters `hub` and plays the line once. No loop. Valid ink.
- **M3.** The phone sites are as cited: `:189`, `:211`, `:213`, `:315-320`, `:356-364`, `:580-584` (block runs to `:593`; the `exec_reader_help` outer switch is `:580-593`). The relay knots (`:598-632`) guard on what the player holds and give `relayed_*` items whose only server gate is `giveRequires: { npcMet: irina_volkova }` (`sc:1118`, `:1127`, `:1137`). `npcMet` is `encounteredNPCs` (`game.rb:8831`), recorded when the room's NPCs load, not on a talk. So a player who punches Irina without ever speaking to her still gets the copies. No server change needed. The new `:356` and `:580` branches order `irina_ko`, then `irina_taken`, then the struck branch, so the police line stays for `irina_taken` only.
- **Minors.** `sc:2239`, `:2240`, `:2284`, `:2327`, `:2329` are the five `!floor_staff_ko` conditions; `sc:2368-2388` the three `offWhen`; `sc:2268-2270` and `:2310` the four exchanges. Credits lines `:270`, `:277-285`, `:296` match. `sc:1791-1794` are the four KO mappings.

**Restart reset**
- `resetHostilesForRespawn` (`npc-hostile.js:257-300`) walks every hostile NPC that is not KO'd, calms it (nobody in m06 sets `keepHostileOnRespawn` or `startHostile`; zero hits in the scenario) and emits `NPC_HOSTILE_CHANGED { npcId, isHostile: false, reset: true }` for each. `events/combat-events.js:4` maps that to `npc_hostile_state_changed`. A KO'd NPC gets no event, so its struck record would be cleared by another NPC's event in the same Restart; that is harmless because the credits line for it keys on `*_ko`.
- The first clear row has no `npcId`, so it fires once per reset NPC (Kemal and the guard included). All non-KO hostile NPCs reset in the same Restart, so clearing all five struck globals together is consistent. Repeats write false to false; `setGlobal` (`npc-manager.js:2006-2020`) re-emits `global_variable_changed` with `value: false`, and every text row needs `value === true`, so nothing re-sends. No loop: the rows listen to `npc_hostile_state_changed`, not to the globals.
- Second clear row: `floor_staff_upset` goes false only while `floor_staff_ko` is false, so a floor that still has someone down stays quiet. Right.
- The setter rows (no `onceOnly`, `cooldown 0`, `!== true`) set again after a Restart; the text rows stay `onceOnly`, so a second hit sends no second text. Right.
- **Relay gates closing after a Restart.** Right. By then she is calm and her own talk route works again. A player who took copies keeps them (the items are in the inventory; each relay knot already says "nothing left to send" when the player holds the item, `phone:598-632`). The recap lines revert to "Get it from her", true again. The one cost is a player who relied on the copy rather than her conversation; they must now talk to her, which is the base route.
- Live proof is still needed for the reload after Restart: the clear fires before the reload, and the globals must have reached the server by then. P4 (i) covers it.

**Other**
- `floor_staff_upset` also set by the four KO mappings: same indexes, no new mapping. Right.
- The base nag edit is in place (`sc:1503-1508`, same index) and its twin is mutually exclusive with it.
- `irina_taken` gate (`sc:1759-1767`) and the six-line recap logic are unchanged and correct.
- Synced `player_state` does not grow: seven booleans, false-to-true and back, no arrays. The text rows read globals only.
- Aims: VM flags untouched; no lock or key moves; new mappings go last; the hit gives HaX voice and credits trace without a new quest.
- One judgement kept as is: after a Restart the credits read "left alone" for an NPC the player hit and who is calm again (`plan:175`). It matches the world state and P6 (0) pins it.
