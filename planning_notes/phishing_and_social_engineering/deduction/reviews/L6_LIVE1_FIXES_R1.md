# L6 live run 1 fixes: delta review R1

Scope: 44e14cd1b (combat term), b6f5459ce (stand-down on close), 6c6268408 (doom wait opts in, silent late marks, CONTRACT note, doc). Read-only review; no code edited, no live game.

Tests run (Node 22, `bin/test-js`): player-idle*, doom-bar*, deduction-fight-gate*, social-deduction-runtime*, combat*, npc-hostile*, phone-defer-combat*, lodge-tide-sim: 17 files, 17 passed, 0 failed.

## Verdict

**Approve, no blockers, no majors.** Three minors and two test-strength notes. The fixes do what the live run asked; they are opt-in, fail safe and leave the debrief and open-case behaviour unchanged.

## Findings

### Minor

**m1. `hostileInRangeOfPlayer` has no progress cap, unlike the chaser path** (`player-damage-interrupt.js` hostileInRangeOfPlayer, ~L252-270; compare the cap in `playerInCombat`, ~L190-240). A live hostile within `attackRange` (32 px default, Euclidean) in the player's room holds the rite confirm for as long as it stays there. Scenario: a hostile behind a one-tile wall, grille or counter that never reaches the player (distance under 32 px but no path), or a koImmune/zero-damage hostile standing beside the player. The wait never resolves while the player stands there. It is not forever: moving 32 px away or KO'ing it releases it, a hostile that can hit the player produces hits (then KO or flee), and the poll only needs 1 s of quiet. No such arrangement exists in eh_lodge today (non-suspect hostiles are the startHostile crowd, doormen and stands). Suggest, if it ever bites: reuse `collectChasers`' reachability test (`npcCombat.canReachPlayer`) or skip a `stuck` hostile.

**m2. A closed case is re-calmed on every `game_loaded`, not just the first close** (`deduction-runtime.js` L1303, `standDownHostiles` L605-619). Any suspect who is hostile after the close by later design (a scenario that turns the culprit on the player after "Go below", a player who re-punches a suspect post-close) is calmed again on reload. eh_lodge has no such case (checked `set_hostile` in scenario and ink: none for suspects; non-suspect hostiles are never in `suspects`), so this is latent only. It is idempotent and runs once per load, so no loop. Worth a line in CONTRACT if a later mission wants a post-close boss suspect.

**m3. Late-created behaviour of a calmed suspect keeps a red tint after a reload** (`npc-behavior.js` ~L672-690 with `standDownHostiles` L605-619 on `game_loaded`). If the suspect's behaviour does not exist yet at `game_loaded` (other room), the bare `npcHostileSystem.setNPCHostile(s, false)` fallback calms the system state and records it. When the behaviour is built later it still reads `takeRestoredHostility` (saved `hostile: true`), sets `this.hostile = true` and the 0xff6666 tint, but `announceRestoredHostile` returns false because `state.isHostile` is now false, and every chase/attack decision reads the hostile system (npc-behavior.js L479, L1190, L2061), so she does not fight. Result: cosmetic tint on a calm NPC. Only when a closed-case game is reloaded and the suspect is in an unloaded room. Not reachable in the lodge flow I traced (the suspect is in the player's room or the start room).

### Test strength (notes, not defects)

- `social-deduction-runtime-events.test.mjs` close/stand-down test: has no non-suspect hostile in the fixture, so "doormen and robed figures keep fighting" is true by reading `for (const s of suspects)` (deduction-runtime.js L606) but not pinned by a test. It also does not pin the `ded_fl` walk-out interplay (below). Add one assertion each.
- `doom-bar.test.mjs` closed-case test ends with `assert.equal(h.view ? h.view().level : 35, 35)`, which is true whichever branch runs. The silent-latch, no-card, events-still-fire and replay assertions above it are meaningful; the open-case twin is a good control. The "nothing held for later" claim is covered only indirectly (no card on replay).
- Combat-term tests (`player-idle.test.mjs`, `phone-defer-combat.test.mjs`) are meaningful: default off, other terms unaffected, throwing probe and missing probe read as calm, range / KO / hidden / other-room / recent-hit / old-hit cases. The doom test stubs `window.playerInFight`, so the real chain `playerBusy -> playerInFight -> hostileInRange` is tested only in the two halves.

## Answers to the review questions

**Combat term**
- Starvation: no hard starvation found (m1 for the soft case). A chaser that cannot reach the player is capped by the existing `cappedRun` logic in `playerInCombat` and stops counting after COMBAT_CHASE_CAP_MS; cowering chasers are skipped in `collectChasers`. A hidden hostile is skipped when hidden by a mapping (`isHiddenByMapping`). A hostile with `initiallyHidden` and `startHostile` is not yet hostile in the system (`_startHostileOnReveal`), so it cannot hold the wait. A hostile hidden by sprite visibility after turning is the one unchecked case (only the mapping is tested); it still needs to be within 32 px of the player to count. A KO'd hostile is skipped. The hit term decays after COMBAT_QUIET_MS (4 s). The idle wait itself has no timeout (by design, the effect waits for a quiet player and a reload re-offers it).
- Fail safe: yes. `playerBusy` calls `w.playerInFight?.()` inside try/catch and requires `=== true`; no combat code, a throw or a missing hostile system or behaviour map all read as calm (`hostileInRangeOfPlayer` returns false when either is missing; `playerInCombat` returns false). Tested.
- Opt-in: yes. `combat` defaults to false (player-idle.js L14). The only caller that passes it is `doom-bar.js` L193. The debrief's check (`deduction-runtime.js` L818 `playerBusy({ minigame })`) is unchanged.
- Side effect to know about: the doom poll (250 ms) now calls `playerInCombat`, which updates its shared chase-run state. State is time-based, so a different sampling cadence does not change the phone/call deferral result; no problem found.

**Stand-down**
- Calms only deduction suspects: yes, it iterates `suspects` (the case's list) and requires `hostileNow(s) && !koNow(s)`. Non-suspect hostiles (lodge crowd, doormen, stands, L7 robed figures) are never touched, so they keep fighting.
- Runs when a close answer lands (`applyCloseAnswer`, also reached by the retry/decline answers; there it is a no-op when the case reopens, and idempotent when it stays closed) and once on `game_loaded`. Reload survives: the calm is recorded by `setNPCHostile` (`recordHostility`), and the load-time pass covers a hostile restored from an older save. It is gated on `kase.closed`, and `kase` is replaced from the server answer (L246) before `applyCloseAnswer` runs.
- EP1 `ded_fl` walk-out (4fc8430a9, 7c101340b): calming emits `npc_hostile_state_changed` with `isHostile: false`, whose handler (L1296-1299) clears `flPending` and runs `settleWalkOut`, so a fight-verdict suspect walks out on the close. That is the documented "calm ends the fight" path and the fix note says so. On load, `standDownHostiles` runs before `settleWalkOuts({ keepWhileHostile: true })`; by then the suspect is calm so the walk-out settles once and the key is cleared, so no double walk-out. Design question for the owner (not a bug): a living guilty suspect now walks out at the close; if the debrief or L7 needs her in the room, set that deliberately.
- KO'd suspects stay down (skipped; their `ded_fl` is dropped by the `npc_ko` handler). EP3 area attack: the runtime has no area-attack code to interact with; nothing found that re-hostiles suspects after the close, so no conflict.
- A failed stand-down is swallowed per suspect and never blocks the close (try/catch).

**Silent late marks**
- Latching, `announced`, `doom_threshold` and `doom_threshold:<id>` emits are unchanged (doom-bar.js L276-286); only the toast/hold branch is skipped, so L7 triggers on `doom_threshold:<id>` still fire (the emit carries `held: !shown`, which stays false only when the card was showable; for a closed case the card is simply never shown). The gate reads the global `deduction_closed`, which the server sets as a fixed server global (`deduction_case.rb` FIXED_SERVER_GLOBALS), so it is live for any case-bearing scenario. When it is unset or false the old path runs unchanged (tested: open-case card shows). Marks already in `heldMarks` before the close are still shown when the bar becomes visible.

## Doc check
CONTRACT section 8 note and L6_LIVE_RUN.md "Engine fixes" text match the code (range, any state, same room, not KO/hidden, 4 s hit window; silent latch). The "Resolved after live run 1" line sits above the original, now outdated "no combat term" paragraph (L186-191); harmless, as it is labelled resolved.

## Fixes (round 1)

- **m1:** `hostileInRangeOfPlayer` now has the chaser's progress cap. Each in-range hostile is timed from when it first came in range; after COMBAT_CHASE_CAP_MS it stops counting unless the player has been hit within that window. A koImmune hostile never counts. Leaving range forgets the run. Tests in `phone-defer-combat.test.mjs`.
- **m2:** kept. The re-calm on `game_loaded` is recorded in a code comment at `standDownHostiles` as intended for v1, and in CONTRACT.md section 8.
- **m3:** `npc-behavior.js` now reads the hostile system (`isNPCHostile`), not the saved flag, when applying restored hostility. A calmed suspect built after a reload gets no red tint and no `hostile` flag.
- **Tests:** a non-suspect hostile (`door_guard`) in the stand-down fixture stays hostile and untouched; a new `deduction-fight-gate` test pins the `ded_fl` walk-out at the close (walked once, key cleared); the doom closed-case test now asserts `getView().level === 35` (it was `view ? ... : 35`, true on either branch); a new test runs the real `playerBusy({ combat })` to `window.playerInFight` to `hostileInRangeOfPlayer` chain with nothing stubbed between.
- **Design note:** a fight-verdict suspect still hostile at the close walks out. Accepted; recorded in CONTRACT.md section 8 (doom/CONTRACT.md) and the `standDownHostiles` comment.
