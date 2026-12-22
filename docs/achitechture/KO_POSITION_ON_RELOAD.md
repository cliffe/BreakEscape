# KO position on reload

A knocked-out NPC should stay where it fell after a page reload, including when
it was knocked out in a room other than its home (scenario) room. Before this
change a KO saved only `isKO` and `currentHP`, so the NPC came back lying at its
spawn point, and a needs NPC knocked out on an errand reappeared KO in its home
room.

User decision (verbatim): "D5 KO position on reload: a. Save the KO position and
room as one small delta".

## Design (5 lines)

1. When an NPC falls, the client records the room it fell in and its `x`,`y` once,
   onto the same per-NPC hostility entry that already carries `ko` and `facing`.
2. That entry rides the existing `npcHostility` ring-keyed delta sync: one small
   delta, keyed per NPC, merged server-side, never a growing re-sent blob.
3. The server validates `koRoom`/`koX`/`koY` as untrusted input and stores only
   those three plain fields, first fall wins (like `facing`).
4. On a room fetch the server places the NPC at `koX`,`koY`: in its home room for a
   same-room KO, and for a cross-room KO it removes the NPC from its home room and
   injects it into `koRoom` at that spot.
5. Position only exists while `ko` is true; a revive/clear drops `ko`, so the
   position stops being written and the overlay stops.

## Data shape

Stored under `player_state['npcHostility'][npc_id]` beside the existing fields:

```
{ "hostile": true, "ko": true, "facing": "down-left",
  "koRoom": "break_room", "koX": 412, "koY": 268 }
```

`koRoom` is a scenario room id, `koX`/`koY` are the sprite's body centre (`sprite.body.center`,
falling back to `sprite.x`/`sprite.y`) in world pixels, rounded to integers, written once at the
moment of the KO (npc-hostile.js).

## How it travels (the delta)

`npcHostility` is one of `RING_KEYED_SECTIONS` in the games controller, so the
sync ring records a per-NPC claim key and the server merges only the entries that
changed. The client's `exportHostility()` returns the per-NPC map; adding three
small fields to one entry does not make `player_state` grow per sync, because the
section is keyed and merged, bounded by the NPC count, and the position is written
exactly once (first fall wins both client and server). Repeated syncs carrying the
same entry are idempotent: `merge_npc_hostility!` rebuilds each record from known
keys only, so the stored size is stable. (Covered by a Rails test that syncs the
same KO twice and asserts `npcHostility` is unchanged.)

## Server-side validation (untrusted client input)

In `Game#merge_npc_hostility!`, only when `ko` is true and only these fields:

- `koRoom`: must be a `String` that is a real room id in this game's scenario
  (`scenario_room_ids`, read from `scenario_data` when loaded, else a narrow jsonb
  query like the existing `ko_claimable_room_npc_ids`). A wrong/unknown room is
  dropped. This also rejects another game's room id.
- `koX`, `koY`: must be finite `Numeric` within `-MAX_KO_COORD..MAX_KO_COORD`
  (+/-100000). Rejects strings, `NaN`/`Infinity` and huge numbers of either sign.
  The bound is symmetric because world coordinates are legitimately negative for
  rooms laid out left of or above the origin (test_needs_sims' kitchen is at
  x <= -260); an earlier `0` lower bound silently dropped those cross-room KOs.
- Extra keys: the record is built field by field from known keys, so any extra key
  the client sends is never stored.
- Another game's NPC: already gated by `known = scenario_npc_ids` and by
  `koRoom` having to be a room of this scenario.
- First fall wins: a stored valid `koRoom`/`koX`/`koY` is kept over a later
  incoming one (same rule as `facing`).

If any field is invalid the position is dropped but the KO itself is kept (an NPC
still comes back KO, just at its served spawn point, never worse than before).

## Restore on load

The server does the placement when a room is fetched (`filtered_room_data` ->
`apply_room_state_changes!` -> new `apply_ko_positions!`), so the client needs no
new position code; the NPC simply registers at the served `x`,`y`:

- Same-room KO (`koRoom == room_id`, NPC native to this room): set the NPC's
  `x`,`y` to `koX`,`koY`.
- Cross-room KO: when rendering the NPC's home room, drop the NPC (it is not here);
  when rendering `koRoom`, inject a copy of the NPC's scenario def at `koX`,`koY`
  with `isKO: true`, `currentHP: 0`.

Because rooms load lazily (`npc-lazy-loader.js` registers NPCs when their room
loads) and `restoreHostility` runs before any room loads, the per-NPC KO/facing is
already in place when the sprite is made, so the injected NPC shows its KO pose and
stays down. The needs system treats a KO'd NPC as unavailable, so it is not walked
home.

## Revive / KO cleared

The server never un-KOs (`ko` is sticky in `merge_npc_hostility!`), matching the
existing rule "once down, an NPC stays down". If a future path clears KO, the
client stops sending `ko: true`, the position fields are no longer written into the
record, and `apply_ko_positions!` ignores an entry whose `ko` is not true, so the
NPC returns to normal placement. koImmune NPCs never record a KO or a position.

## Files touched

- `public/break_escape/js/systems/npc-hostile.js` — capture `koRoom`/`koX`/`koY`
  at KO, carry them in `recordHostility`/`restoreHostility`.
- `app/models/break_escape/game.rb` — `merge_npc_hostility!` validation,
  `scenario_room_ids`, `apply_ko_positions!`, call in `apply_room_state_changes!`.

## Test results

- Rails: `test/controllers/break_escape/reload_persistence_test.rb` 76 runs, 291
  assertions, 0 failures (5 D5 tests: same-room placement, cross-room
  placement + not-at-home, hostile-input validation, first-fall-wins + no growth,
  negative-coordinate acceptance + huge-negative rejection);
  `forged_ko_drop_test.rb` + `game_test.rb` 109 runs, 480 assertions, 0 failures.
- JS: `node --test test/js/npc-hostility-persistence.test.mjs` 12 tests pass (4 new
  D5 tests); full `bin/test-js` 671 files passed, 0 failed.
- rubocop: `bin/rubocop app/models/break_escape/game.rb <test>` 0 offences.

## Live proof

Keyless server on 127.0.0.1:3095 from the worktree, headless Chromium at
setFPS(20), a real reload (navigate to about:blank so pagehide flushes, then back).
Games made in-run with `new-game.rb test_needs_sims`. The cross-room KO is set up
by moving marek's sprite into the `kitchen` through the test bridge and knocking
him out there (the needs errand to the kitchen does not fire headless); the kitchen
sits at world x <= -260, so this is also the case that exercised the negative-coord
fix above. The authoritative "where is the NPC served" check reads the room-fetch
endpoint directly (`GET .../room/<id>`).

### The 30 px question (measurement, not a bug)

The earlier run read `npcPos('amara')` as (224,124) at KO and (194,61) after the
reload and asked whether the 30 px x shift was real. It is a measuring artefact.
`world.npcPos` returns `sprite.body.center`, while the KO records `sprite.x`,
`sprite.y`. Measuring like with like (amara, game 5348, already KO'd and reloaded):

| quantity                     | before reload | after reload |
| ---------------------------- | ------------- | ------------ |
| `sprite.x`, `sprite.y`       | 224, 65       | 224, 65      |
| `sprite.body.center` (npcPos)| 194, 61       | 194, 61      |
| stored `koX`, `koY`          | 224, 69       | 224, 69      |

The sprite's own x,y are identical across the reload (pixel-identical in x, within
4 px in y from the death-pose origin), so the body lands in the same place on
screen. The 30 px is `sprite.x` (224) minus `body.center.x` (194), a constant body
offset, present before and after; it is not a placement change.

### Live proof table

| run | game | case       | stored koRoom/koX/koY | served after reload (room/x/y, isKO) | not at home | sent once |
| --- | ---- | ---------- | --------------------- | ------------------------------------ | ----------- | --------- |
| 1   | 5354 | same-room  | office / 224 / 69     | office / 224 / 69, isKO              | n/a         | yes       |
| 1   | 5354 | cross-room | kitchen / -238 / 132  | kitchen / -238 / 132, isKO          | office: absent | yes    |
| 2   | 5355 | same-room  | office / 224 / 69     | office / 224 / 69, isKO              | n/a         | yes       |
| 2   | 5355 | cross-room | kitchen / -262 / 127  | kitchen / -262 / 127, isKO          | office: absent | yes    |

"Sent once": the `sync_state` body carrying `koRoom` is seen exactly once per NPC;
syncs after the KO and after the reload carry no `amara`/`marek` entry (keyed delta).
Client render confirmed too: after the reload the kitchen loads with marek in its
`npcSprites`, visible and KO (games 5354 and 5355), and the office serves and renders
only amara, tom, grace, sanjay (marek dropped from his home room).

Pre-fix baseline: game 5348, cross-room, the server rejected the negative koX and
marek came back in the office (his home) at his spawn, not in the kitchen. The fix
in commit `f4149bfc3` (symmetric coordinate bound) is what makes runs 1 and 2 pass.

## R1 fixes (code review outcomes)

The five R1 findings are fixed in commit efd1cba7e; see
`KO_POSITION_REVIEW_R1.md` "Outcomes" for one line each. In short:

- M1: `ko_position_from` now also requires `koRoom` in `player_state['unlockedRooms']`
  (`ko_room_reachable?`), so a forged KO cannot relocate a met NPC into a
  never-entered room. The position is dropped, the KO kept.
- m1 and the y-offset share one root cause and one fix. The client used to store the
  sprite anchor (`sprite.x`/`sprite.y`) as `koX`/`koY`, but the server restores an
  NPC's `x,y` as its body centre: npc-sprites.js:118-126 explicitly shifts the sprite
  so `body.center` lands on the stored `x,y`, and `roomIdAtFeet` is documented to take
  the body centre. So the former capture was in the wrong frame, off by each NPC's
  anchor-to-centre offset (about 30 px for marek, 4 px for amara: the "30 px question"
  the earlier note waved away as a pure measuring artefact, which it is not for a
  live-fall-vs-reload comparison). The capture now reads `sprite.body.center`, matching
  both the server restore frame and the drop path, so the body lands where it fell.
- m2, m3, m4: see the review doc.

### Measurement caveat (why npcPos misleads for a reloaded KO)

A reloaded KO'd NPC has its physics body disabled (npc-sprites.js:195), so
`body.center` (what `world.npcPos` returns) goes stale and no longer tracks the
rendered sprite. The authoritative signals for a reloaded KO are the served `koX`/`koY`
and the sprite anchor `sprite.x`/`sprite.y`, plus the visual crop, not `npcPos`.

### Live re-proof status (R1)

- Same-room (amara, game 5379): valid. KO captured at body centre (224, 96), KO kept,
  position stored, served back in the office, isKO. bin/test-js (671 files), the Rails
  reload_persistence + forged_ko_drop suites (90 runs, 380 assertions) and rubocop all
  pass on efd1cba7e.
- Cross-room crop: OUTSTANDING. The committed harness drives marek to the kitchen via
  the needs system, which did not fire headless in this run (marek stayed in the office,
  game 5379), and a same-room crop retry was blocked by the title-screen minigame.
  The body-centre fix is correct by the npc-sprites.js:118-126 contract and is covered
  by the Rails cross-room injection test, but a before/after kitchen crop of marek
  should still be captured to close the visual proof. Run a crop script from inside the
  worktree (playwright resolves from the worktree node_modules, not the scratchpad), and
  force marek into the kitchen by a reliable route rather than the flaky needs walk.

### Live proof (after R1)

Harness: `tools/playtest/ko-pos-proof.mjs` (run from inside the worktree, `OUT=<dir>` for
crops). Keyless server on 3095, two fresh `test_needs_sims` games, headless at setFPS(20).
The cross-room case enters the kitchen as the player, then moves marek's sprite and body
into it through the game objects (needs and behaviour updates frozen, `body.moves = false`)
and knocks him out with the bridge's `debugKO`. Amara is moved off her desk first so a
same-room restore cannot be confused with her spawn. Reload is about:blank then back.

| game | case | stored koRoom / koX / koY (body centre) | sprite x, y when it fell | sprite x, y after reload | difference x, y (px) | KO after reload |
| ---- | ---- | --------------------------------------- | ------------------------ | ------------------------ | -------------------- | --------------- |
| 5395 | amara office, same-room | office / 128 / 240 | 128, 214 | 224, 65 | 96, -149 | True |
| 5395 | marek kitchen, cross-room | kitchen / -160 / 192 | -160, 161 | -267, 97 | -107, -64 | True |
| 5396 | amara office, same-room | office / 128 / 240 | 128, 214 | 224, 65 | 96, -149 | True |
| 5396 | marek kitchen, cross-room | kitchen / -160 / 192 | -160, 161 | -267, 97 | -107, -64 | True |

Also read in both games: the server serves the kitchen entry for marek at x,y equal to the
stored koX,koY and the office room without marek (ids amara, tom, grace, sanjay); the
`sync_state` body carries each NPC's entry once (1 for amara, 1 for marek, across the whole
run including after the reload); marek is KO'd and in the kitchen after the reload.

**Result: the body does NOT land where it fell.** The server side is right, the client
restore is not. After the reload both sprites sit at their scenario spawn tile, not at the
served x,y: amara at (224, 65) (her desk) instead of near (128, 214), marek at (-267, 97)
(his home-room tile position 1.65, 4 applied to the kitchen's origin) instead of near
(-160, 161). Nothing in `createNPCSprite` / `calculateNPCWorldPosition` reads the served
`x`/`y`: it positions from `npc.position` (px, or tile units) only, so the restored
fall spot is dropped on the client. Crops: see the scratchpad `ko-live` sheets
(before left, after right). Note the stale `body.center` after reload is a disabled body,
see the measurement caveat above.

## Live proof (after the D5 client-read fix)

The R1 table above ended with "the body does NOT land where it fell": the server stored
the right spot but served it as a top-level `x`/`y` the client never read
(`createNPCSprite` places from `npc.position` only). The fix serves the fall spot as
`position: { px, py }` (absolute world pixels, the frame `koX`/`koY` was captured in) and
drops the unused `x`/`y`.

Harness: `tools/playtest/ko-pos-proof.mjs`, unchanged. Keyless server on 3095, two fresh
`test_needs_sims` games, headless at setFPS(20). Amara is moved off her desk first; Marek
is moved into the kitchen and knocked out there. Reload is about:blank then back. Sprite
x,y is the reliable reloaded-KO signal (the disabled body's `center` goes stale); it is
compared with the sprite x,y when it fell.

| game | case | stored koX / koY (served px / py) | sprite x, y when it fell | sprite x, y after reload | diff x, y (px) | KO after reload |
| ---- | ---- | --------------------------------- | ------------------------ | ------------------------ | -------------- | --------------- |
| 5405 | amara office, same-room | 128 / 240 | 128, 214 | 128, 209 | 0, -5 | yes |
| 5405 | marek kitchen, cross-room | -160 / 192 | -160, 161 | -160, 161 | 0, 0 | yes |
| 5406 | amara office, same-room | 128 / 240 | 128, 214 | 128, 209 | 0, -5 | yes |
| 5406 | marek kitchen, cross-room | -160 / 192 | -160, 161 | -160, 161 | 0, 0 | yes |

The body now lands where it fell. x is pixel-exact in every case and Marek is exact in y.
After the reload `koY - sprite.y = 31` for both NPCs, the standard 80x80 atlas
body-to-anchor offset, so the restored body centre sits exactly on the served `py` (= the
stored `koY`): the restore is faithful to the stored value. Amara's -5 px in y is not a placement error, and its cause is unverified.
The death path changes only the sprite origin, not `sprite.y`, so the death animation is
not an established explanation. A seating or needs nudge during the 2.5 s wait is as
likely, since the harness first moves her off her desk. The restore matches the stored
`koY` exactly, so the 5 px is a difference in the "when it fell" read, not in the
restore. The harness now records `sprite.y` and `body.center.y` immediately after `debugKO`
as well as at +2.5 s, so a later run can say which. Marek (cross-room) is 0 px. This is
independent of the client-read fix; before the fix these diffs were 96 / -149 and -107 / -64.

Also confirmed in both games: the kitchen serves Marek at `position.px/py` equal to the
stored `koX`/`koY` with `isKO: true`; the office serves without Marek (ids amara, tom,
grace, sanjay), so a cross-room KO leaves its home room; each NPC's `koRoom` rides the sync
exactly once (`syncsWithKoRoom` = 1 for amara and 1 for marek across the whole run,
including after the reload), so the delta stays single and bounded.

## Seated NPCs (22 Dec, bl1/ko-place)

`damageNPC` (npc-hostile.js) unseats a seated NPC at the KO, before the capture and the death
animation. Before that the unseat came on a later behaviour tick, after the death animation had
begun to lower the origin, so the live body and the restored one could differ by up to 40 px, or
the NPC was left standing until the reload. `koFeet()` works the feet out from the sprite position
and body offset, because `body.center` is out of date straight after `body.reset()`.
Tests: `test/js/ko-position-seated-reload.test.mjs`.
