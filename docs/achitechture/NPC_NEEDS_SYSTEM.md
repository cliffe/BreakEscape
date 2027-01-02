# NPC Needs System (Sims-lite) — Design Contract

Status: **design locked 2026-11-04; partly implemented** (sections 11–13 are
marked as built; the rest is the design, and the file has no section 14 or 15). This document is the contract for three roles:

- **Engine implementer** builds the generic system (sections 1–11).
- **Cyber Security agent** builds device behaviour and captures against the hooks
  in section 13 only, without touching the generic engine.
- **Scenario author** wires the demo lab from section 12.

The generic system is cyber-neutral. It moves NPCs, moves items, and emits generic
events. It never knows what an item *is* or what using an object *reveals*.

Field names marked **(prov.)** were invented for this system. Rename them in the
engine, schema, validator and this doc together, or not at all.

---

## 1. Model in one paragraph

NPCs that opt in carry **needs** that decay over game time and **interests** in
tagged items. Objects advertise **affordances**: which need they satisfy, how much
they restore, how long a use takes, how many NPCs fit, and which item tags they
**accept**. At each fixed tick an idle NPC scores its options: an urgent need with
a reachable free affordance, or a reachable item whose tag it is interested in.
It takes the best, walks there, uses it (or picks the item up and carries it to an
accepting object, then uses it), and walks back to its post (`needsHome`). With no
option it **holds still**. Idle NPCs never wander and never search.

Rules that hold throughout:

1. **Opt-in.** An NPC with no `needs` and no `interests` runs exactly today's code.
2. **No idle wandering, no searching.** No option → stand still.
3. **Stillness.** A needs NPC stays put when the player walks up, unless it is
   heading somewhere because an option won (urgent need or present item).
4. **Conversation freezes** the NPC being talked to, even mid-walk and even if a
   need turns urgent; it resumes afterwards. Other needs NPCs carry on.
5. **Scripts win.** Any scripted move suspends needs for that NPC (section 8).
6. **Deterministic.** Same seed + same inputs → same decision log (section 9).
7. **Objects carry no content.** Anything an NPC "supplies" when it uses an
   object lives on the NPC (`usePayload`), never on the object.

---

## 2. Engine facts this builds on (checked 2026-11-04)

| Fact | Where |
|---|---|
| `goToAndStay(worldX, worldY, speed)` sets one waypoint, `patrol.enabled = true`, `_stopOnArrival = true` | `systems/npc-behavior.js` `goToAndStay` |
| Arrival (`_triggerGoToStayArrival`) disables patrol, resets `homePosition`, emits `npc_arrived:<npcId>` once. No automatic resume | same |
| Paths use `pathfindingManager.findWorldPath` (unified grid), so world targets in other **loaded** rooms route through **open** doors | `npc-behavior.js` patrol, `systems/npc-pathfinding.js` `findWorldPath` |
| Locked doors are not walkable; `openDoor` marks the door walkable and destroys the door sprite. **Doors never re-close** | `systems/doors.js` `openDoor` |
| A `goToAndStay` move never pauses for the player (`!this._stopOnArrival` guard) | `npc-behavior.js` `determineState` |
| Every sprite NPC gets a behaviour, even with no `behavior` block; patrol is off by default | `core/rooms.js` (`registerBehavior(..., npc.behavior \|\| {})`), `parseConfig` |
| NPC records are built by `registerNPC(npcDef)` with `Object.assign`, so extra scenario fields (`needs`, `usePayload`…) arrive on the record. NPCs register lazily per room | `systems/npc-manager.js` `registerNPC`, `systems/npc-lazy-loader.js` |
| `patrolOverride` reads only `targetTile` (current-room relative) and `speed`; `stopOnArrival` is ignored | `npc-manager.js` `_handleEventMapping` |
| eventMappings match `eventPattern` exactly; the dispatcher also supports `prefix*` listeners (called with `(data, eventName)`) | `npc-manager.js`, `systems/npc-events.js` |
| Mapping `condition` strings can test event-data keys (`value === true`) and `globalVars.x` | `npc-manager.js` `safeEvaluateCondition` |
| Behaviour manager ticks every 50 ms; all NPCs freeze while the player is on the VM (`window.isVmContextActive`) | `npc-behavior.js` `update`, `freezeAll` |
| `gameClock.elapsedMs()` = wall time since start minus closed time; survives reload; never pauses; `rate`/`anchors` change only time of day | `systems/game-clock.js` |
| Objects live at `window.rooms[roomId].objects[<scenario id>]` once their room is loaded | `core/rooms.js` |
| Person-chat sets `window.currentConversationNPCId` (and swaps it briefly around nested calls) and emits `conversation_closed:<npcId>` on close | `minigames/person-chat/person-chat-minigame.js` |
| Inventory clicks go to `handleObjectInteraction(itemImg)`; inventory items have `scenarioData.takeable = false`; `removeFromInventory` does not sync to the server | `systems/inventory.js`, `systems/interactions.js` |
| NPC KO drops already create a world item sprite and register it in `room.objects` (pattern reused by the player drop) | `systems/npc-hostile.js` drop code |

---

## 3. Scenario schema

### 3.1 NPC fields

```json
{
  "id": "clerk",
  "needsHome": "clerk_pc",
  "needs": {
    "caffeine": { "decayPerMin": 10, "urgentAt": 30, "initial": 55, "maxUnmetMin": 5 },
    "work":     { "decayPerMin": 6,  "urgentAt": 50, "initial": 80 }
  },
  "interests": { "found_item": { "weight": 3, "noticeRooms": ["office"] } },
  "usePayload": { "any": "JSON value, opaque to the engine" },
  "onUse": { "clerk_pc": { "setGlobal": "clerk_used_pc", "emitEvent": "clerk_at_pc" } },
  "needsSpeed": 90
}
```

`needs` and `interests` are top-level NPC fields beside `behavior`. An NPC with
`behavior.patrol.enabled: true` must not also declare them (validator error).

**Need** (key = need name, any string, matched against `affordance.satisfies`):

| Field | Bounds | Default | Meaning |
|---|---|---|---|
| `decayPerMin` | >0, ≤600 | required | Level points lost per needs-clock minute |
| `urgentAt` | 1–99 | required | Level at or below which the need is urgent |
| `initial` (prov.) | 0–100 | 100 | Level at start and after a reload. Sets when the first beat happens |
| `weight` (prov.) | 0.1–10 | 1 | Scales the need's score |
| `maxUnmetMin` (prov.) | >0 | none | Starvation guard: this long since last satisfied → wins outright |
| `jitterPct` (prov.) | 0–50 | 0 | Seeded ± spread on `initial` and each top-up |
| `deferrable` (slice 14) | bool | true | `false` marks a story need: it ignores the avoid and queue checks (5.8) and goes to the nearest source anyway. Validator warns when set on caffeine, thirst, hunger or rest |

Levels are clamped to 0–100; 100 = fully satisfied.

**Interest** (key = item tag) (prov.): a number (the weight) or
`{ "weight": 0.1–10, "noticeRooms": [roomId…], "noticeRadius": tiles }`. `noticeRooms` defaults to the
room of `needsHome`. `noticeRadius` (q53, 2026-11-12) is the distance in tiles from where the NPC
stands within which it sees an item in those rooms; default 24, which spans any 20 x 10 room, so
only a small value changes anything (test_npc_needs uses 4). An interest has **no level and no decay**. It produces an
option only while a matching item is present (section 5.2).

**Other NPC fields** (all prov.):

| Field | Meaning |
|---|---|
| `needsHome` | Object id (preferred; the NPC stands at its approach cell) or `{room, x, y, facing?}` tile. Where the NPC idles and returns. Default: spawn point. `facing` (coordinate homes only; one of the 8 compass names `south`, `south-east`, `east`, `north-east`, `north`, `north-west`, `west`, `south-west`) is which way the NPC faces at the home when there is no object to face: a standing NPC turns to it whenever it is idle at home (after a conversation or a turn to the player), on each return from a trip, and at spawn and reload once it is at its home (within 24 px; one that starts further away turns on arrival). A seated NPC takes it from the sit. A sitter takes it too: a swivel chair turns to match; a static chair cannot turn, so one that faces more than 67 degrees off `facing` is refused (the validator warns) and at its post the NPC stands or fetches a loose swivel chair within 192 px. Pair it with a `fixed` chair (Tiled property, see the mission-room-dressing skill) so the chair never moves |
| `usePayload` | Any JSON value. **Opaque and NPC-owned.** Never read, logged or interpreted by the engine; a clone rides on every `npc_used` event this NPC emits |
| `onUse` | Object id → `{ setGlobal?: name, emitEvent?: name, revealOutput?: producerId }`. Applied when **this** NPC completes a use of **that** object (need or carry). `setGlobal` sets the global to `true`; `revealOutput` shows the producer's next free reveal slot (3.3a) |
| `needsSpeed` | Walk speed for needs moves (px/s). Default `behavior.patrol.speed`, else 80 |
| `needsRooms` | Room leash, allow list: the only rooms this NPC's needs use objects in or walk through. The home room is always allowed. Fixed per NPC (no global conditions) |
| `needsAvoidRooms` | Room leash, deny list: rooms its needs never use or cross, even as a short cut; it goes round or waits. May not list the home room |
| `needsMinHomeS` | 0 to 300, default off. After a job (any kind), no new need is picked until the NPC has reached home and stood there this many seconds of the needs clock; an urgent need waits too. It never holds for good: once they have given up getting home (it is unreachable or taken), the same time runs from there and an urgent need passes at once. Not held: a dropped-food lure, sent visits, mends, a borrowed PC, a mapping that sets a need to urgent, suspend and resume, interests and print errands. A turn-back's fallback to another source is part of the same trip |
| `awayTiming` | `{minSeconds, warnLeadSeconds}`: a real leave lasts at least `minSeconds`; `npc_return_warning:<id>` fires `warnLeadSeconds` before the return (5.12) |

**Room leash and private objects (slice 2a, built 2026-11-06).** Room field `needsPrivateTo: [npcIds]`
keeps every other NPC's needs out of a room (someone's office). Object fields
`affordance.private: true` and `affordance.owners: [npcIds]` limit **uses** to the owners
(`owners`, else `screenOwner`, else the NPC whose `needsHome` is the object); any NPC may still
deliver to it (`accepts`). The home room comes from scenario data (coordinate home, the needsHome
object's room, else the spawn room), so a provisional home never forbids it. Candidates are
filtered in `_useCandidate`/`_carryCandidate`; routes carry `avoidRooms` into `reachable` and
`goToAndStay`, and the behaviour passes them to `findWorldPath` at every planning point, which
avoids each loaded forbidden room's inner floor ring (corners included) for that search only,
skipping the room the search starts in. Scripts and route patrols ignore the leash. When the leash
removes an option (a forbidden room: `needsRooms`, `needsAvoidRooms`, a `needsPrivateTo` room)
the log gets `leashed {need, skipped, chose}` and the system emits `npc_needs_leashed:<npcId>`
(once per job, or once per urgent episode when nothing is left); `skipped` lists only the
room-removed targets. Passing over another owner's `private` object is expected (colleagues'
desks), so it is logged as `private_skipped {need, skipped, chose}` and emits nothing. A
mapping that wants "went the long way" can key on `npc_needs_leashed`, or on the
`npc_used:<object>` it expects conditioned on `data.npcId` (one mapping per NPC: conditions have
`&&` but no `||`), as `test_needs_sims` does for its kitchen-coffee task. The debug overlay marks
such jobs ` leashed`, and ` private` where a private object was passed over (section 4.1). Live proof: `scenarios/test_needs_leash` (four rooms in a loop; game
587: leashed, 0 of 1,966 samples on the private floor over three round trips, out and back by
the corridor; unleashed, 32 of 86 samples on it, out and back through it) and
`scenarios/test_needs_sims` (game 585: private PCs, the lounge private to Rosa and Grace).

### 3.2 Object fields

```json
{ "id": "coffee_machine", "affordance": { "satisfies": "caffeine", "restores": 70, "useSeconds": 45 } }
{ "id": "clerk_pc", "affordance": { "satisfies": "work", "restores": 50, "useSeconds": 30, "accepts": ["found_item"], "useFrom": {"dx": 0, "dy": 1} } }
```

| `affordance` field | Bounds | Default | Meaning |
|---|---|---|---|
| `satisfies` | name or array | — | Need(s) a use tops up |
| `restores` | 1–100 | 0 | Points added on completion |
| `useSeconds` (prov.) | 0–600 | 20 | Dwell at the object before the use completes |
| `useFrom` (prov.) | `{dx, dy}` tiles | nearest walkable cell | Where the NPC stands, relative to the object's centre |
| `capacity` (prov.) | ≥1 | 1 | NPCs that can hold a job on it at once |
| `accepts` (prov.) | array of tags | none | Carried items with these tags can be used here ("usable as") |
| `onDeliver` | `"place"`, `"stow"` | `"place"` | What happens to a delivered reveal slot (3.6): set down here, or filed at once (a shredder, a filing cabinet). Plain items are always consumed |
| `placeAt` | `{dx, dy}` tiles | halfway from the centre to the approach cell | Where a delivered slot is set down, from this object's centre |
| `breakable` | object | none | The player can spoil this object (5.13) |
| `placeSeconds` | 0–3600 | 60 | Needs-clock seconds a placed slot stays before it is filed (0: until a reload). On a producer: how long a cosmetic copy stays when no slot is free |

An affordance carries **no content**.

**Presets by object type (office life slice 4, `OFFICE_LIFE_PLAN.md` 2.1).** With the scenario
field `"officePresets": true`, a declared object gets an affordance from its exact `type`
(`pc`, `laptop`, `coffee_station1`, `kettle1`, `water_cooler1`, `qdc_fridge1`, `microwave1`,
`leather_sofa1`, ...) or from `officeType`, a preset id that wins over `type` (`filing`,
`post_tray` and `desk_phone` are reached only that way). The table is
`public/break_escape/js/data/office-presets.json`; `systems/office-presets.js` resolves it and the
validator reads the same file. The object's own `affordance` fields win field by field, and
`"affordance": false` means none. No preset for an object with no `id`, with `decor: true`
(unreserved Tiled items get a synthetic `scenarioData` whose `type` is the image name), `takeable`,
or with a `lockType`. Presets give default `useSound`s (`drink_gulp` for coffee and the cooler,
`eat_snack` for the fridge and microwave, `drawer_open` for filing), set no `seat`, and never make
a workstation. The live adapter's `listObjects`/`getObject` and the action-icon target lookup all
go through the one resolver (`window.officePresets.spriteAffordance`, cached on the sprite);
`core/game.js` installs it and fetches the table before the needs system starts. The validator
lists each object that gained a preset (`ℹ️ Office preset: ...`), errors on an unknown
`officeType`, and warns about an `officeType` with the switch off.

**Household presets.** Six more presets, reached only by `officeType` (no `type` picks them up,
so no existing object changes): `window` (look out; satisfies `fresh_air`), `fire` (`warmth`,
capacity 2), `stove` (`hunger`, `eat_snack`), `sink` (`thirst`, `drink_gulp`), `washer`
(`chores`) and `bed` (`rest`, 30 s, no approach cell). Each is overridable field by field, so a
stove can satisfy a scenario's own `tea` need with `"affordance": { "satisfies": "tea" }`.

```json
{ "id": "tom_pc", "type": "pc", "affordance": { "private": true } }
{ "id": "office_coffee", "type": "coffee_station1", "affordance": { "useFrom": { "dx": -1, "dy": 0 } } }
{ "id": "grace_laptop", "type": "laptop", "affordance": false }
```

### 3.3 Item fields (tagged, droppable)

| Field | Meaning |
|---|---|
| `needsTag` (prov.) | One tag string. NPCs with a matching interest are drawn to it |
| `droppable` (prov.) | `true`: clicking the item in the inventory drops it (section 6). Its inventory hover label reads "`<name>` (click to drop)" |

### 3.3a Reveal slots (office life slice 7, `OFFICE_LIFE_PLAN.md` 2.2 Part A)

A **reveal slot** is a declared object with `outputOf: "<producer id>"` and its own
`revealOnGlobal`, which the engine owns: it sets the global `true` when it shows the slot and
`false` when it files it away, so no condition, mapping or other object may use it (validator
error). The slot starts hidden (the usual `revealOnGlobal` rule) and is shown by an NPC's
`onUse` hook `{ "revealOutput": "<producer id>" }` (3.1, `onUse`).

```jsonc
{ "id": "copier_out_b", "type": "notes1", "name": "Printout", "takeable": false, "readable": true,
  "readDisplay": "gameDisplay", "text": "...", "outputOf": "office_copier",
  "revealOnGlobal": "copier_out_b_shown", "needsTag": "printout", "position": { "x": 4.65, "y": 2.9 } }
"onUse": { "sanjay_pc": { "revealOutput": "office_copier" } }       // on the NPC who prints
```

- **Pool.** `revealOutput` takes the producer's first **free** slot by id (free: loaded, not
  destroyed, `active !== false`, global not `true`, not held, placed or in the inventory), sets its
  global, shows it with a direct `showRevealedObject` call (after a reload there is no reveal
  listener), lifts it above the producer's depth and emits `object_revealed:<slotId>`. With no free
  slot, a cosmetic copy (the first slot's texture, else `notes1`) stands on the producer for the
  producer's `placeSeconds` (default 60); nobody can take it. Logs `revealed` (`item`, or
  `reason: "no_free_slot"`).
- **Outcome follows the item's kind.** A plain item (anything not a slot: the parcel, mugs, a
  player drop) is consumed when delivered, exactly as before. A slot is **placed** on the target
  (sprite registered under the room it now sits in, keyed by its object id; `sp.roomId` stays the
  declared room, which is the one a player pickup reports to the server), or **stowed** at once when
  the target says `onDeliver: "stow"`. The `used` log entry gains `outcome: "place" | "stow"`.
  A placed slot is not a carry candidate (`pickable` is false while `_npcPlacedBy` is set). After
  the target's `placeSeconds` the engine files it: hidden at its declared spot, re-inserted into its
  declared room's `objects` under its original key, global `false`, no server call. A slot the
  player took meanwhile is left alone. An abort while carrying a slot files it rather than dropping
  it (the server could not keep a dropped position).
- **Reading.** A readable `notes*` object opened the default way goes through the notes minigame,
  which removes it on first read. A non-takeable readable `notes*` slot must use
  `"readDisplay": "gameDisplay"` (validator error otherwise); it reads in place and cycles for ever.
  A takeable slot is one beat: once taken (or read through the notebook) it is gone server-side.
- **Reload: stow on sight.** Needs state resets, globals do not, so a revealed slot comes back on
  its tray. When the needs system first sees a room (every loaded room at install, later rooms as
  they load) it files every revealed slot nobody holds. The tray is empty after a reload; the next
  print shows a slot again. A taken slot is not in the room payload, so it never comes back.
- `core/rooms.js` exports `showRevealedObject` and `hideRevealedObject` and puts both on `window`
  (the adapter reaches them there, so `npc-needs.js` has no static import of `rooms.js`).

### 3.3b Left-behind items (office life slice 11, `OFFICE_LIFE_PLAN.md` 2.10)

A **left-behind item** is a declared object at an NPC's post with `leftBehindBy: "<npcId>"`, a
`leftBehindChance` (0-1, default 0) and its own engine-owned `revealOnGlobal`. It is a slot by
3.3a's definition (same global rule, same read-in-place rule, same stow on sight).

```jsonc
{ "id": "tom_badge", "type": "id_badge", "name": "Tom's ID badge", "takeable": true,
  "position": { "x": 1.75, "y": 5.25 }, "leftBehindBy": "tom", "leftBehindChance": 0.7,
  "revealOnGlobal": "tom_badge_left" }
```

- **On a real leave** (2.11's rules: own-desk work is not a leave), `s.leaveCount` goes up by one
  and each of the owner's free items (loaded, not taken, not already showing) rolls
  `roll(npcId, "left:<leaveCount>:<itemId>") < leftBehindChance`. A hit shows it at its declared spot
  by a direct `showRevealedObject` call, sets its global, lifts its depth just above the owner's
  `needsHome` object when that is within two tiles (desk dressing shares the desk's depth), emits
  `object_revealed:<itemId>` `{npcId, objectId, leftBehindBy}`, and logs `left_behind`
  `{item, leave}`. `npc_left_post` gains `leftBehind: [ids]` when something was left.
- **On return** (`npc_returned_post`), the owner collects each item it left: hidden, global
  false, declared depth back, no server call; logged `stowed` with `reason: "collected"`. A later
  leave can show it again.
- **Taken by the player:** gone for good (server-side removal, as any takeable item). On return the
  owner logs `left_item_gone` and emits `npc_left_item_gone:<npcId>` `{npcId, itemId,
  playerNearby, playerDistance}` once; the item is never offered again.
- **Reload:** the needs state resets (`leaveCount` 0); an item that was showing is filed on sight.
- **Determinism:** a world without `leftBehindItems` (or a scenario with no such items) rolls
  nothing and logs nothing, so existing decision logs are byte-identical.

### 3.4 eventMapping field

`"needs"` (prov.): `"suspend"` | `"suspend_at_post"` | `"resume"` | `{ "set": { "<need>": level } }` |
`{ "print": ... }` | `{ "visit": { "npcId" | "objectId": "<id>", "useSeconds": 1-60 } }`.
Runs after `patrolOverride` in the same mapping.

**`needs.visit`** sends the NPC to a person or an object, as the needs system's own visits do. Exactly
one of `npcId` (the NPC walks to a cell beside that person) and `objectId`; `useSeconds` is how long it
stays (default 8). The kind is always `visit`, so a mapping cannot queue `check`, `workaround` or
`open_room` visits. A running job is never interrupted: the walk starts when the current use ends.
Events: `npc_visit_done:<npcId>` with `{ npcId, kind: 'visit', at, data }` when the stay ends (a
mapping or a scenario trigger can use it, for example `where: { "kind": "visit" }`), then the NPC walks
home; `npc_visit_dropped:<npcId>` with a `reason` when the visit cannot start within 120 s of the NPC
being free. The drop clock starts on the first attempt, so time frozen in a chat or spent in a use
does not count. The drop
rule: a target in a room the NPC may not enter (`needsRooms`, `needsAvoidRooms`, a `needsPrivateTo`
room; its home room is always allowed), a missing or unreachable target, or any other block, drops the
visit cleanly (`room_forbidden`, `no_object`, `no_target`, `unreachable`, else `timeout`); nothing
waits on it. An `npcId` target's room must already be built whenever the mapping can fire (on every
route to the visitor, or the start room); otherwise the visit waits as `no_target` and drops after
120 s of the NPC being free; after a resume this can lose the visit. A malformed command (both
targets, neither, a non-string id, `useSeconds` outside 1 to 60) returns false and queues nothing.
Queued visits are not saved: a reload during the walk drops it, and a `onceOnly` mapping that already
fired does not queue it again. The validator (`scripts/validate_npc_needs.rb`) errors on a bad shape,
a missing target, a visitor with neither a `needs` nor an `interests` block, or a phone-NPC target,
and warns when every room the target may stand in (declared room plus `needsRooms`) is outside the
visitor's rooms, or when only some of those rooms are.

### 3.5 Scenario field

`npcNeedsSeed` (prov.): number or string. Default: the scenario name.

`needsDebugOverlay`: boolean, default false. Turns on the need-bar debug overlay (section 4.1).

`needsDepartLimit`: `{ "count": 1–50, "windowS": >0–600 }`, default unset (no limit). Keeps a room
lively without everyone standing up at once: once `count` needs NPCs have left their posts within
the last `windowS` seconds of the needs clock, the next one who would leave for an urgent (or
starved) need of their own, picked at their post, waits 3 s and tries again, at most 15 s in all,
then goes. Every departure from a post counts, whatever started it, and so does anyone winding up
to leave. Never held: a lure (a magnet or tempted pick), a sent visit, a borrow, a mapping's `set`
that makes a need urgent (marked at the send by `noteDepartSend`), a phone at the seat, a use of the
NPC's own post object, interests and print errands, and every job started outside the idle tick
(visits, exchanges, call-outs, mends, phone answers, walks home). Nothing is saved or synced: a
reload starts the count again, and who waits depends only on timing, never on role or dealt data.
The log shows `depart_wait {need, setOff, waitedMs}` and `depart_wait_over`. Code:
`systems/npc-needs-depart-limit.js` (import-free; harnesses that copy `npc-needs.js` copy it too).
The validator errors on a bad shape (the engine treats one as off) and warns when no NPC has needs.

`ttsPregenerateChatter`: boolean, default false. Lets `TtsLineExtractor` list chatter lines for batch
voice generation (5.6a).

`officePresets`: boolean, default false. Affordance presets by object type (section 3.2).

`showPressingNeeds`: boolean, default false. Pressing-need thought bubbles and the no-job icons
`noticed` and `blocked` (section 4.1, slice 3b). The old name `showNpcIntentBubbles` is no longer
read; the validator warns on it.

`npcThoughts`: boolean, default true (D77). `false` draws no NPC action icon and no thought bubble
(pressing need, avoidance, parked need), whatever `showPressingNeeds` says. It also turns off picture
chat (the icon-only chatter bubbles: grumbles, news, workaround starts, failure mutters, unheard
turns, the desk-phone picture), since an icon bubble shows what an NPC wants. Barks, speech bubbles,
spoken chatter lines, conversation UI and held items (`officeVisuals`) are untouched. The campaign
missions m01 to m10 and the sis missions set it false; the labs and `test_needs_sims` keep their
icons. The icons read it through `npcThoughtsOn()` in `systems/npc-action-icons.js`; the needs system
reads it through its own world hook (`npcThoughtsOn` in `createEngineWorld`, `systems/npc-needs.js`).

---

## 4. Runtime architecture

- Module `public/break_escape/js/systems/npc-needs.js` (exists): `NPCNeedsSystem`
  core (pure logic, takes a `world` adapter), `createEngineWorld()` (live adapter),
  `installNpcNeeds()`. No static imports, so node tests import it directly and no
  test-harness copy list needs it.
- Module `public/break_escape/js/systems/item-drop.js` (exists): the drop action.
- `core/game.js` imports both after the behaviour manager loads and calls
  `window.npcNeedsSystem.update(delta)` each frame after `npcBehaviorManager.update`.
- `npc-lazy-loader.js` calls `npcNeedsSystem.register(id)` after each `registerNPC`.
- `isAvailable(npcId)`: true when the sprite exists and the NPC is not knocked out, hostile or
  hidden. `_tickNpc` blocks on it (decay only while there is no sprite), and the workstation
  layer's presence test uses it (`ACCESS_MODEL_PLAN.md` 5.4). `onTick(fn)` runs `fn(system)` at the
  end of every tick, after every NPC; listeners survive `reset()`. The workstation auto lock uses it.
- Movement goes **only** through `goToAndStay(x, y, speed, {owner:'needs', yieldToPlayer})`.
  The needs system never writes velocities or waypoints, so collision, wall
  escape, stalls and depth sorting work as they do today.

**Home resolution.** `s.home` is resolved on the NPC's first tick with a sprite. When
`needsHome` names an object that isn't registered yet (start-room NPCs register before
the room's objects; an object in a room that loads later), the home is **provisional**:
the NPC's current spot, `objectId: null`, retried once a second (every 4 ticks) until
the object exists. The resolved home replaces it, the log gets `home_resolved`, and it
is never looked up again. A coordinate home or one found first time is cached at once.
`getState().home` carries `objectId` and `provisional`. The live adapter's `reachable()`
treats a target whose approach cell is within one tile as reachable (EasyStar returns
no path when start and end share a tile, which used to send an NPC at its own desk to
a colleague's).

### 4.1 Debug overlay (`systems/npc-needs-debug.js`)

Off by default. On with the scenario flag `"needsDebugOverlay": true`, or from the
console / a test with `window.__test.needs.overlay(true)` (`false` hides it, `null`
goes back to the scenario flag). Above each needs NPC it draws a small panel: one bar
per need, in name order, with the need's initial (green above `urgentAt`, amber at or
below it, red once unmet for `maxUnmetMin`), and a line `<npc>: <job>` (`idle`,
`windup <target>`, `goto_target <target>`, `using 4s <target>`, `returning`, `frozen`,
`suspended`). The line ends in ` leashed` when a room rule removed an option: on a job chosen
that way (`job.leashed`, also in `getState().job.leashed`), or while the NPC has no job and an
urgent need was left with nothing permitted (`leashNoted`); and in ` private` the same way when
another owner's private object was passed over (`job.privateSkipped`, `privateNoted`).

**What the player sees (office life slice 3, `OFFICE_LIFE_PLAN.md` 2.12).** Action icons
(`npc-action-icons.js`) take textures: `"icon:<name>"` (assets/icons) or `{ "sprite": "<object
texture>" }`, at native size, defaults from existing art (caffeine coffee cups, thirst cup, work
clipboard, social talk, curiosity question mark, `post`/`printout` mail; hunger `F` and rest `Z`
stay text); a carry looks up its `needsTag`, a use its `need` before the target's `satisfies`.
Icons show only for NPCs in the player's room while it is lit. An icon's bottom sits 2 px
(`ICON_HEAD_GAP`) above the head: the first opaque row of the NPC's current frame, read once per
texture and frame (`npc-office-visuals.js` `npcIconAnchor`), so it holds for seated frames too. The
80 px frame's top is about 14 px above the head, and a text glyph's backing is sized from the 16 px
font, not the measured line box (an emoji measured 34 px high); together they had the icon
floating clear of the head (fixed 2026-11-06). A text glyph and a sprite never show together. `npc-office-visuals.js` keeps a
carried item visible in the carrier's hand (follows on `postupdate`, behind the body facing
north) and plays an object's `affordance.useSound` when a use completes, heard by distance (silent
at eight tiles) and room (`room-hearing.js`: own room 1, through a door 0.4, else 0), at most one
per second, emitting `npc_use_heard:<objectId>`. Seated NPCs bob 1 px every 600 ms of the needs
clock during a `work` use (`seating.js` `typingBob`, off under reduced motion).

**Icon set and pressing needs (office life slice 3b, `OFFICE_LIFE_PLAN.md` 9).** The defaults are
the 16x16 set `assets/icons/npc-<name>.png` (caffeine, thirst, hunger, rest, social, work,
curiosity, post, printout, print, queue, file, blocked, noticed, avoid, closed, workaround,
barrier), referenced by name only; the fallback stays the text `•`. `workaround` and `barrier`
belong to access slice 9.2 (user decisions q21, q27): `workaround` while an NPC does a workaround
(`getState().job.workaround`, a workaround visit or a borrowed PC's use, or `getState().workaround`
for 4 s after an `emit`, a done workaround visit or a borrowed PC's use, counted from the end of any line showing; a new job clears it), `barrier` for 4 s after a counted failure's line has gone
(`getState().failed`). A queued check visit waits while either shows, and nothing else is selected
meanwhile, so the order is line, icon, then the check. With no job the order is `noticed` (when it shows), `workaround`,
`barrier`, the frustration `blocked` (pulsing, or faded once the cause clears, q17), then the
leashed `blocked`. Tests: `test/js/npc-workaround-barrier-icons.test.mjs`. Art clean-up (one
shared outline, exact pixel edits): `tools/npc_icon_cleanup.py`. Lookup keys: a queued job shows `queue` first, and a workaround visit or a borrowed PC's use `workaround` (a scenario `workaround` entry overrides it; the PC's own id is not tried); otherwise a use tries the object id, then `print` (a copier or
printer by preset, `officeType` or type, or a use whose `onUse` has `revealOutput`:
`job.prints`), then the need, `satisfies` and type; a carry tries `file` (a reveal slot carried to
an `onDeliver: "stow"` target: `job.files`), then its tag, then `curiosity`. Every scenario entry
is tried before any default, so the lab's `work` glyph beats the default `print`. With no job, the
action slot shows `noticed` for `NOTICED_MS` (3 s of the needs clock) after
`npc_caught_at_post`, else `blocked` while an urgent need has nothing permitted (`leashNoted`, the
leashed back-off); both only with `showPressingNeeds` or an explicit `actionIcons` entry, so a
scenario that has not opted in looks as before. `queue` is registered for slice 10. `getState()`
gains `pressing` (`{ need, ratio } | null`: needs at or below `urgentAt`, not the current job's
need, lowest `level / urgentAt`, ties by name), `blockedNeed` and `noticed`; the job gains
`prints` and `files`. With `showPressingNeeds`, `pressing` draws as a thought bubble (Phaser
graphics: light rounded backing, two trailing dots toward the head, the need's icon) to the
upper right of the head, clear of the action icon, under the same room/dark rule; below half
`urgentAt` it pulses slowly (off under `prefers-reduced-motion`). Starting a job for that need
removes it from `pressing`, so the bubble goes as the action icon takes over. Tests:
`test/js/npc-pressing-needs.test.mjs`.
`"officeVisuals": false` turns the held item, sounds and bob off. Installed beside the action icons in `core/game.js` with a dynamic
import, so no test-harness copy list needs it. It reads `npcNeedsSystem.states` and
writes nothing back; positions follow the sprite each frame, bars redraw every 200 ms,
graphics are made once per NPC and destroyed when the sprite goes (room unload, NPC
removed) or the overlay is turned off. Depth 5001, no physics, no input. The pure
helpers `barColour`, `barLayout` and `jobLabel` are tested in
`test/js/npc-needs-debug.test.mjs`.

Per-NPC state: `levels`, `lastSatisfiedAt`, `mode` (`idle | job | returning | frozen`),
flags `scriptSuspended`, `blocked`, `atPost`, the current `job`
(`{need|null, tag|null, kind:'use'|'carry', phase, targetId, itemId, carrying, deadline, useUntil}`),
`home`, per-target `cooldowns`, and its own seeded RNG.

---

## 5. Runtime behaviour

### 5.1 Needs clock and decay

- Each frame: `Δ` is the frame step the engine passes to `update(frameMs)` (Phaser's smoothed
  loop delta, the step the physics world moves bodies by), or `gameClock.elapsedMs() − last`
  when none is passed (node tests); add `min(Δ, 1000)` to an accumulator. Skip (no
  accumulation) while `isVmContextActive()`. The frame step keeps decisions and walks on one
  timeline: below 5 fps Phaser holds the physics step near one normal frame, and a clock on
  wall time used to run far ahead of the walks, so a walk's deadline passed with the NPC a few
  steps from its post.
- Run one **tick** per 250 ms in the accumulator. All decisions happen in ticks.
- Per tick, each need loses `decayPerMin × 250 / 60000`, except the need being
  serviced during its `using` dwell. Crossing `urgentAt` downward emits
  `npc_need_urgent:<npcId>` once.
- Decay continues during conversations and minigames; servicing waits (5.5).
- "Per minute" means needs-clock minutes (real speed). The story `rate` and clock
  anchors are ignored on purpose.
- NPCs are processed in sorted id order every tick.

### 5.2 Selector (bounded utility)

Run for an NPC in mode `idle` or `returning` (a new job cancels the walk home).
A running job is never preempted.

```
best = none
for each need n in declaration order:
    urgent  = level(n) <= urgentAt(n)
    starved = maxUnmetMin(n) && now - lastSatisfied(n) >= maxUnmetMin(n)
    if not (urgent or starved): continue
    score = starved ? 1000 + weight(n) : weight(n) * (urgentAt(n) - level(n)) / urgentAt(n)   // 0..weight
    if best and score <= best.score: continue
    target = nearest reachable free object whose affordance.satisfies includes n
    if target: best = {kind:'use', need:n, target, score}
for each interest tag t in declaration order:
    score = weight(t)                                   // flat, same 0.1–10 scale
    if best and score <= best.score: continue
    item   = nearest reachable, visible, unclaimed item with needsTag == t in noticeRooms(t)
    target = needsHome object if it accepts t and is free, else nearest reachable free object whose affordance.accepts includes t
    if item and target: best = {kind:'carry', tag:t, item, target, score}
start best, or hold still
```

- **Presence-driven collection.** An interest gives utility only while a matching,
  reachable item exists. No item, no option. Tags filter: an NPC never picks up an
  item whose tag it has no interest in, and nothing is "searched for".
- **Fair competition.** A need's score runs 0..weight as it empties. An interest
  scores its weight flat. So `interests.found_item.weight = 3` beats any need of
  weight ≤ 3 that is not starved; weight 0.5 loses to a need half-empty at weight 1.
  `maxUnmetMin` lets a real need win when it matters.
- **Nearest:** straight-line distance, ties by object id. **Reachable** (implemented; `world.reachable` turns EasyStar sync on for the one call, because 0.4 otherwise hands the result to its callback through `setTimeout`): the object's room is loaded **and** either it is the NPC's
  current room or `findWorldPath` from the NPC to the approach cell returns a path
  (it is synchronous: `calculate()` runs inside the call). Unreachable targets are
  skipped, not failed. This is what stops an NPC choosing a cabinet behind a locked door.
- **Free:** fewer than `capacity` other NPCs hold a job on it, and it is not on
  this NPC's failure cooldown.
- **Claimed item:** an item already in another NPC's carry job is skipped.

**Tick cost (built 2026-11-05, `OFFICE_LIFE_PLAN.md` 2.0).** An NPC with no urgent or
starved need and no interests skips the selector without looking at any object. The
object list is built at most once per tick (rebuilt after a pickup, consume, drop,
emit or `setGlobal`, since a listener can reveal or move things), and each
(NPC, object) reachability answer is reused within the tick. None of this changes a
decision. One thing authors can see: an NPC whose selection ran a path search and still
found nothing (a free target it cannot reach, or an item with nowhere to take it, such
as the showcase's abandoned mugs before the kitchen loads) **re-selects after 1 s**
instead of every tick. Any job completing or aborting, a room loading, or one of its
needs newly going urgent clears that wait, so contention timing is unchanged (an NPC
waiting on a claimed target runs no search and still checks every tick). The worst case
is a blocked NPC starting up to four ticks (1 s) later than before, when what unblocks it
is something else (a failure cooldown ending, an item appearing that nobody dropped
through the needs system, a path opening). `window.npcNeedsSystem.stats` counts
`ticks`, `selects`, `objectScans`, `pathSearches` and `backoffs` for live measurement.

### 5.3 Jobs and moves

```
use:   goto_target → using(useSeconds) → complete → returning → idle
carry: goto_item → pick up → goto_target → using(useSeconds) → complete → returning → idle
```

- Each move: approach cell (5.4), `deadline = now + max(20 s, 3 × distance / speed)`,
  `goToAndStay(..., {owner:'needs', yieldToPlayer:false})`. Already there (≤12 px) →
  treated as arrived.
- Arrival comes from `npc_arrived:*` with `owner === 'needs'`, queued and handled
  at the next tick.
- **Pick up:** hide the sprite, make it non-interactive, remove it from
  `room.objects`, keep it on the NPC record (`_needsCarried`). Emit
  `npc_picked_up:<itemId>`. If the item is gone (player took it back), abort and go home.
- **Using:** face the object; after `useSeconds` → complete.
- **Complete:** add `restores` (± jitter) to the need if the object satisfies it
  (a carry use by an interest changes no level); set `lastSatisfiedAt`; destroy a
  carried plain item, or place/stow a carried reveal slot (3.3a); emit `npc_used:<objectId>` (section 7); apply `onUse[objectId]`.
- **Returning:** `goToAndStay(home, {owner:'needs', yieldToPlayer:true})`; on arrival
  emit `npc_returned_post:<npcId>`. **The yield is bounded (2026-11-06):** if the NPC has not
  moved 4 px in `RETURN_YIELD_MS` (3 s of needs clock) it logs `return_resumed` and the walk is
  re-issued with `yieldToPlayer:false`, which also re-plans the path. Before this, the behaviour
  layer's `face_player` (player within 96 px and in sight) had no time limit and also skipped the
  one-tile arrival check, so a player standing near the route or the desk held the NPC in
  `returning` for good: in `lab_physical_pentest` (games 614, 619, 622, 623) staff stood by the
  coffee station or beside their desk for 50 s+ and never sat back down. The walk itself ends
within a tile of home, so seating looks for the post's chair from the home cell
(`seating.js` `needsSeatRef`, `SEATING.md`).
- **A job that ends at the own post is the return.** An NPC that has really left
  (`atPost` false) and arrives at its `needsHome` object for a job there, either a need
  for it that turned urgent on the walk home or a carry that delivers to it (a printout
  taken back to the desk), emits `npc_returned_post:<npcId>` on that arrival, once, before
  the session, and the session then ends without a second emit. On the walk to it
  (`goto_target`) the caught check below runs every tick, as on an ordinary walk home.
- **Failure:** deadline passed or no approach cell → `npc_job_failed:<npcId>`,
  cancel the move, drop any carried item at the NPC's feet, 60 s cooldown on that
  target for this NPC, go home.
- `npc_left_post:<npcId>` is emitted when a job starts while the NPC is at its post.
- **At-post jobs (own-desk work).** A `use` whose target is the NPC's `needsHome` object
  is not a leave (b642594be, slice 2 of `OFFICE_LIFE_PLAN.md`): no wind-up, no
  `npc_left_post`, `atPost` stays true, and the NPC is never moved, before or after the
  use (a seated NPC's body sits about 30 px off its home cell, and a move would stand it
  up). The use still emits `npc_used:<objectId>`. It ends through one `returning` tick
  with `atPost` true, which emits nothing; seating's `needsStop` keeps the home stop
  through the whole use and that tick, so the NPC stays seated. Carry jobs are never at
  post. `npc_returned_post` is gated on `atPost` being false, not on a matching
  `npc_left_post`: a script move clears `atPost` without emitting (open question 12 of
  the office-life plan), so a later needs return emits an unpaired `npc_returned_post`.
- **Caught at the desk.** While an NPC walks back from a real leave and is in its home
  room, the player within 48 px (1.5 tiles) of its home object's approach cell, or with
  a minigame open whose params carry that object (`lockable`, `sprite`,
  `containerItem`), emits `npc_caught_at_post:<npcId>` once per return. It can fire on
  the first returning tick, while the NPC is still at the coffee machine across the
  room, and a player walking past the desk at that moment counts. Coordinate homes
  never catch.

### 5.4 Approach cells

`useFrom` offset from the object's centre, snapped with
`findNearestWalkableWorldCell(x, y, 1)`; otherwise
`findNearestWalkableWorldCell(centre, 3)` (ring scan, deterministic). A floor item
resolves to its own cell. On arrival the NPC turns to face the object.

### 5.5 Stillness, urgency, conversation

Per needs NPC per tick, in order:

```
if KO / hostile / body disabled:    abort job (drop carried item), blocked; on recovery walk home
elif scriptSuspended:               do nothing
elif inPersonChatWith(npc):         mode = frozen: remember mode, pause dwell timer, cancelMove
elif mode == frozen:                restore mode; re-issue the remembered move from where it stands
                                    (deadline extended by the frozen time) or continue the dwell
elif idle / returning:              selector (5.2); nothing → hold position
elif job:                           advance (5.3)
```

`inPersonChatWith(id)`: the open minigame is a person-chat for this NPC. Base it on
the minigame instance's own `npcId`, not on `currentConversationNPCId` alone
(person-chat swaps it briefly).

Behaviour-layer guard (exists): in `NPCBehavior.update`, a needs NPC in a chat with
the player gets velocity 0 and returns before `executeState`. Without it an
in-flight `goToAndStay` keeps walking during the chat.

`goToAndStay(..., {yieldToPlayer:true})` lets the existing `face_player` branch fire
during the walk home (exists). Player-facing behaviour:

| NPC is… | Player walks up | Player talks to it |
|---|---|---|
| idle at post | faces player, stays | freezes |
| heading to an option (urgent need or present item) | keeps going | freezes, resumes after |
| walking home | stops and faces player; carries on when player leaves, or after 3 s still (`RETURN_YIELD_MS`) without yielding again | freezes |
| using an object | stays (dwell continues) | freezes, dwell paused |

---

### 5.6 Social pairing, chatter and compatibility (office life slice 8, `OFFICE_LIFE_PLAN.md` 2.4, 7.3)

- **Pairing.** When an NPC enters `using` on an object whose affordance has `chatter: "<pool>"` and
  `capacity` 2 or more, it pairs with a compatible NPC already using that object (one pair per
  object). Both turn to face each other. The first speaker is a seeded roll; then they alternate.
  A lone NPC at a chatter object says nothing. The cooler preset sets `chatter: "cooler"`.
- **Timing.** A line shows for 2.5 s + 50 ms a character, at most 4 s, then a 0.5 s gap, on the
  needs clock. A line starts only if it ends before the first of the two uses does, so a 15 s
  overlap gives three or four lines and a short one gives one. Dwell times never stretch.
- **Coupled pairs.** A pair sent to a capacity-2 object by an eventMapping on `npc_use_started`
  (the partner's need set so it follows the first user) overlap only for the use less the
  partner's walk. Give such an object a `useSeconds` of at least the partner's measured walk to it
  plus 20 s, so the pair have time for an exchange or several barks (the test_needs_sims cooler is
  40 s; at the preset's 15 s the pair had 3 to 7 s together).
- **Pools.** Since slice 15 there are no built-in lines (5.6a): a scenario's `chatter` pools
  (`coffee`, `cooler`, `greet`, `grumble`) and an NPC's own `chatter` lines for that topic make up
  what an NPC can say, and with none it shows picture chat. `"chatter": false` turns chat off
  entirely. A pool is a list or `{ lines, hush, overhearRadius, requireGlobal }`.
  `chattiness` (0..1, default 1) is the seeded chance an NPC speaks on its turn. Lines are at most
  40 characters, one line (validator error).
- **Ends** when either NPC is frozen in a conversation, finishes, or is interrupted; the other
  finishes its use in silence. A `hush` pool stops after the current line once the player is
  within 96 px (same room, clear line). Without `hush`, chatter carries on with the player close.
- **Compatibility** (`needsCompany: { groups, avoids }` on the NPC). Two NPCs chat only if neither
  avoids the other and they share a group (or either has none); a group mismatch alone means they
  share the object in silence. An avoidance (an NPC id, `group:<name>`, `"*"`, or
  `{ npc | group, requireGlobal }`) is declared one way and **acts both ways**, and it also stops
  sharing: in `_free`, a capacity-2+ object claimed by someone this NPC avoids, or who avoids it,
  counts as full, so the NPC waits (and emits `npc_avoided`). `requireGlobal` is a name (truthy)
  or `{ name: value }`; it is read when `_free` runs and when a pair forms, so a global that flips
  mid-chat lets the pairing finish. With no `needsCompany` anywhere, `_free` never checks, and the
  decision log is byte-identical.
- **Second user's spot.** The live adapter's `besideCell` puts the second NPC heading for a shared
  object one walkable tile beside the first one's approach cell (right, left, below, above). Since
  E7 to E9 (`OFFICE_LIFE_MISSIONS_PLAN.md` 9.1) that side must also be reachable from where the
  second NPC stands, with its leash (`besideCell(cell, taken, { from, avoidRooms })`): a side with a
  definite "no path" (`routeLength(..., { detail: true })` gives `known: true, length: null`) is
  passed over, and a side whose route is unknown (no pathfinder answer) counts as reachable, as
  `reachable()` treats it. With no side passing, the job fails at once with `npc_job_failed`
  `reason: "no_beside_cell"`: the object goes on the NPC's fail cooldown (60 s) and the NPC walks
  home. Before, such a partner stood on the first user's cell or walked to a cut-off cell until its
  20 s deadline.
- **Order of events on a failed second user.** `_startJob` emits `npc_left_post` and places any
  left-behind items (`_leavePost`) before `_moveForPhase` picks the cell, so a partner that fails
  with `no_beside_cell` has already "left" its post. Harmless where nothing is left behind and
  nothing is mapped on `npc_left_post`; a mission that combines left-behind items or
  `npc_left_post` mappings with a capacity-2 object states in its plan what a failed partner's
  leave does.
- **Bubbles** (`systems/npc-world-bubbles.js`) draw `getState().talking`: the speaker's line in a
  white rounded box above the head. Only for NPCs in the player's room, not while it is dark, not
  under any open minigame, at most four on screen (nearest the player). While an NPC talks its
  action icon and pressing-need thought bubble are hidden. The phone-style barks are separate.
- **Read-outs.** `getState()` gains `talking: { line, partnerId, topic, objectId, remainingMs } | null`
  and `chatPartner`. Chat lines are events only; they are not written to the decision log. The
  decision log gains `avoided` (`avoided`, `target`).
- Nothing is saved; only loaded NPCs chat.

### 5.6a Voiced chatter, scripted exchanges and picture chat (office life slice 15, `OFFICE_LIFE_PLAN.md` section 11)

- **Thought pictures for a scenario's own needs.** A need with no built-in icon (anything but
  caffeine, thirst, hunger, rest, social, work: `tea`, `fresh_air`, `warmth`...) takes its grumble
  and word-of-mouth picture from the scenario's `actionIcons[need]`, the same entry its action icon
  uses, when that is a texture: `"icon:tea_cup"` (assets/icons/tea_cup.png) or
  `{ "sprite": "kettle1" }` (assets/objects/kettle1.png). A text glyph or no entry keeps today's
  picture (the topic's). `npc-needs.js needPicture` picks the name and `npc-world-bubbles.js
  pictureTexture` reads it; built-in needs never change. Example:
  `"actionIcons": { "tea": "icon:npc-caffeine", "fresh_air": { "sprite": "window1" } }`.
- **Turning picture chat off.** Two switches: `"chatter": false` (all chat) and `"npcThoughts": false` (picture chat and the action icons; spoken lines stay, see the flag paragraph earlier in this document).
- **Where lines live.** Barks are strings in a scenario `chatter` pool or an NPC's `chatter`; they are
  voiced by the speaker's TTS voice on first play and cached like any bark. The server accepts them
  (`ScenarioBarkValidator.bark_texts`, `validate_shared`; `/tts` and `TtsExpectedLines`), so the pruner
  and `tts:wasted` never count a chatter clip as unrequested. `ttsPregenerateChatter: true` (scenario)
  makes `TtsLineExtractor` batch-generate them too. Lines are plain text: `{ }` is a validator error.
- **Bag.** An NPC draws from a seeded shuffle-bag per NPC and topic over the pool it speaks (shared
  plus own lines). It refills when empty and a refill never starts with the line just said. Bags are
  in memory only (not saved).
- **Gated pools (`requireGlobal`).** A pool in its object form may carry `requireGlobal`: a global
  name (truthy) or `{ name: value }` (every entry matches by strict equality), judged by
  `requiredGlobalsHold`, as an exchange's gate is. `chatterPool(topic, scenario, own, thoughts, holds)`
  asks `holds` for each pool at the moment a line is drawn (pair chat at a chatter object, queue
  chat, grumbles, mutters, announces, phone-pool lines and the has-lines checks all go through it),
  so the gate reacts live to the global changing and, being read from the saved globals, holds after
  a reload. A closed pool contributes nothing: no lines, no `hush`, no `overhearRadius`. With several
  pools under one key (the scenario's and the NPC's own) only the closed ones are skipped. A plain
  array pool has no gate. Exchanges are unchanged. **A closed pool silences the speech only.** The
  pair still forms, walks to the object, uses it for the same time and takes its chat turns, so trips
  and use timing do not change; with no open lines a turn is picture chat as for any topic with no
  lines (`"chatter": false` or `"npcThoughts": false` removes those too). In a campaign mission
  (`npcThoughts` false) a closed pool therefore leaves the pair standing silent. The validator warns
  (V12) when a gate names a global that `globalVariables` does not declare, when a `{ name: value }`
  value has a different JSON type from the declared global (`"2"` against `2`), and when a gate sits on
  a security pool (`login_aloud`, `usb_refused`, `work_fail*`, `station_fail`, `social_blocked`, `wk_*`), because a closed gate then
  silently closes the window. V10 ignores gates. Showcase: `scenarios/test_chatter_pool_gate`.
  - A desk call draws its pool lines when it starts, so a gate that closes mid-call does not cut them.
  - A mutter queued while its gate was open keeps that choice: if the gate closes during the wait, it still waits for the speech lock (at most `MUTTER_WAIT_MS`) and then shows the picture for its topic (or nothing, with `npcThoughts` off, as in the campaign missions), not a line. Nothing is spoken from the closed pool.
  - A gate flip changes the merged pool, so that topic's shuffle-bag starts again (a line said just
    before the flip can come round again soon after).
  - A system whose world cannot judge a gate (no `globalHolds`) reads it as closed; the pure
    `chatterPool` with no `holds` ignores gates.
  - **Silence while upset, worked example.** Declare the global `false`, gate on the opposite value:
    ```json
    "globalVariables": { "ops_watch_upset": false },
    "chatter": { "cooler": { "lines": ["Quiet morning."], "requireGlobal": { "ops_watch_upset": false } } }
    ```
    The pool speaks while `ops_watch_upset` is `false` and the pair stands silent once it is `true`.
    `"requireGlobal": "ops_watch_upset"` is the inverse (speaks only while upset), and an undeclared
    global is `undefined`, which never equals `false`, so the pool would never open.
  - **A pool gate silences only its own pool.** Exchanges (their own `requireGlobal`), `grumble*`,
    `phone` and announce pools each need their own gate, so a "say nothing when upset" state lists
    every pool and exchange the NPCs can reach.
- **Earshot (E7 to E9).** A chat turn counts as heard by `playerHears(speakerId, radius)`: the
  player in the speaker's room, within the radius, the room lit, a clear line. The radius is one
  rule, `_chatRadius`: the object's `overhearRadius`, else the `overhearRadius` of that speaker's
  pool for the chat's topic, else 160 px (`OVERHEAR_RADIUS`). Bark turns, the exchange start gate
  and the exchange-line heard check all use it. It is stricter than the voice layer, which plays a
  faint line from out of earshot (see "Faint chatter" below) at a volume that falls with distance; an author who
  wants the whole of a room to count sets `overhearRadius` on the chatter object (the schema accepts
  it on an affordance).
- **Spent only when heard (E7).** A bark turn takes a line from the bag, and starts the speaker's
  cooldown, only when the player hears that speaker. Out of earshot the turn is a picture (or
  nothing, for a pool with `pictures: false`), no line is taken, the cooldown does not start and the
  speech lock is not held, so a bark turn nobody hears never delays a pair the player can hear. This
  is for bark turns only: an exchange voices every line through the speech lock whether or not the
  player is in earshot of it, so an exchange whose first line was heard holds the lock to its end
  even after the player walks away, and a pair the player stands beside waits behind it. An
  unheard turn with nothing to show does not count towards the 40 silent turns after which a
  meeting is given up. A break that starts before the player arrives still has a line ready for
  each speaker when the player walks in. A heard turn takes a line only if it can be said inside
  the overlap left (`_pickBark`'s `maxMs`, checked on the bag's next line before it is drawn): one
  that would outlast the overlap gives a picture if that fits, or ends the chat, with the bag and
  the cooldown untouched.
- **Faint chatter (D34, option c).** Out of earshot is not silent. A bark turn, grumble or mutter
  the player cannot hear in full, but within the falloff range (full volume to the pool's
  `overhearRadius`, fading to a floor at 3 times it) or next door through an open door (x0.4), still
  draws a bag line and is voiced faintly (the distance curve times 0.5, so at most 0.5 and still falling with distance), with a dimmed bubble; a faint grumble or mutter dims its bubble the same way. It never counts as
  heard: no `npc_overheard`, no `heard_<knot>`, no room-tone duck, so E9 and every gate are unchanged.
  It spends only its own throttle (`faintQuietUntil`, 25 s), not the chatter cooldown, so the E7 rule
  above still holds: the speaker has a line ready when the player walks up. A faint line never waits
  for or takes the speech lock from another line, and gives the lock to any line the player hears
  in full (bark, exchange line, desk call, mutter) at once, fading its voice in 0.3 s. It ducks under
  a scripted bark. While a person-chat or phone-chat is open, or a minigame opened from one (its
  `returnTo` names the chat; the chat is suspended under it), by the live minigame's scene type and
  not the sticky type, no chatter is overheard, voiced or toasted, and room tone ducks too. A priority
  mutter that carries a secret (`login_aloud`) the player does not overhear is not voiced at all. That line is a cue ("it's on the note"), not the credential: the credential comes from the server on a heard listening tick, and the window stays open after the line, so a player who walks into earshot after a silent cue can still get "Overheard" (the q42 design; playtesters should not report it). Authoring rule: credentials and secrets go only in priority mutters, never in exchange or pool lines, because out of earshot those are background voices (heard through an open door with no heard credit); the validator's V11 warns on a pool line that names one. The scenario flag `"faintChatter":
  false` and the player's "Background voices" switch in the music widget turn every background voice off. An
  exchange line voiced out of earshot keeps the lock, shows a dimmed bubble and is a background voice
  too (the same switch, the same 0.5 scale), though no full line cuts it. Design, tests and
  live proof: `CHATTER_FALLOFF.md`.
- **Cooldown.** After a spoken line the NPC stays quiet for `chatterCooldownMin` needs-clock minutes
  (NPC field, default 5). Pictures never start or wait for it.
- **Speech lock.** One global lock (`_speechUntil`, across rooms): bark and exchange turns wait for
  it; a turn that waits past the overlap ends the chat as before.
- **Picture chat.** With no line to say (empty pool, bag spent, cooldown running, lock busy) the
  speaker shows a speech bubble holding an icon, 2.5 s (`PICTURE_CHATTER`): coffee: caffeine, social,
  work; cooler: thirst, social, work; greet: social; grumble: avoid. `npc_chatted` fires with
  `line: null, picture`.
- **Exchanges.** NPC field `exchanges: [{ with: "<npcId>" | "group:<name>", knot, topic, requireGlobal }]`
  (the lower id's list is read first). A `knot` is an ink knot on the owner's story whose lines are
  prefixed `Name:` for the other speaker. An optional `topic` is a chatter pool name (an object
  affordance's `chatter`, e.g. `"cooler"`): the exchange then plays only on a chat whose topic
  matches, so an exchange written for one object does not fire at another the pair happens to share
  (for example a dropped cake, topic `"cake"`). With no `topic` it plays at any chatter object. When a compatible pair meets and the player hears the
  exchange's **first speaker** at the chat's radius (E9; checked every free turn, so walking up
  mid-meeting works), the first unheard exchange for the pair plays instead of a bark. Hearing only
  the partner gives a bark or picture turn instead. An entry skipped only because its
  `requireGlobal` does not hold yet keeps the meeting looking (E9): when the gate opens mid-meeting,
  the exchange starts on the next free turn with its first speaker in earshot. A meeting stops
  looking once no entry can become playable (none for the pair, all heard). Put anything the player
  must not miss in the first line, spoken by a named first speaker. Every speaker named in the knot must
  be one of the pair, or it is not played. It runs on a separate `inkjs` story (the player's
  conversation state is untouched), one line per bubble (`exchangeLineMs`, at most 6 s), each in its
  speaker's voice through `systems/npc-needs-chatter.js` (`window.npcChatterVoice`; plays only in the
  player's room, volume falls with distance, muted when barks are muted, `log` records every line).
  The pair's overlap is held for the lines left (moved on by lines that wait for the speech lock),
  capped at 60 s from the start (`EXCHANGE_MAX_MS`); the front of a queue in an exchange does not run
  out its queue wait until the exchange ends or reaches that cap. **The heard rule (E9):** an
  exchange counts as heard when the player overheard at least one of its lines (each line checked
  at the chat's radius for its speaker), whether it played to the end or was cut (the pair breaks
  up: a use or queue that ends, a player conversation, a knock-out). Heard: the global
  `heard_<knot>` is set and `npc_exchange_heard:<knot>` fires the moment the first overheard line
  plays (not at the finish), so a reload during the exchange, including while its last line is
  still showing, does not play it again and does not lose the event. The running exchange keeps
  going: the needs system reads the flag only when it chooses an exchange. Ink, `requireGlobal`
  gates and mapping conditions do see it from the first heard line. The flag goes up with the next
  sync or the page-hide flush, so once per game survives a normal reload (a crash before either
  can still replay it). The event carries no `complete` field; the finish logs `exchange_heard { complete }`
  (true, or false after a heard cut, which also logs `exchange_cut`). It is never played again, so the lines after a heard
  cut are lost. Phone calls keep the stricter rule: a call is heard only when every line reached the
  player and it ran to the end, so a reload mid-call replays it. No line reached the player (cut, or played to the end to
  an empty room, logged `exchange_unheard { knot, of }`): unplayed, and a later meeting in earshot
  plays it from the start; a meeting plays at most one exchange either way. With the start gate the
  first line is heard whenever it starts on that tick; the unheard case arises when the first line
  waits for the speech lock and the player leaves meanwhile. So an exchange gated on another's
  `heard_<knot>` always follows news the player heard. This replaces the rule in
  `EXCHANGE_HEARD_FIX_LOG.md` (played to the end, or cut after a heard line). A hush from an earlier bark in the same chat is
  cleared when an exchange starts. An event binding fires at the first heard line, so
  put anything the player must learn in the first line. The validator
  warns when a knot's lines add up to more than 60 s (the last lines would never play). Afterwards
  the same meeting carries on with barks, then pictures.
- **Order.** Each turn: unheard exchange (with audience), then a bark (if lines, off cooldown, lock
  free), then a picture. `_grumble` (5.8) uses the same bag, cooldown and lock, and shows `avoid`
  otherwise.
- **Dark rooms.** `playerHears` now needs the NPC's room lit (`roomLevel >= 0.5`), so `overheard`,
  `npc_overheard` (slice 8 and 14) and exchanges do not fire in a dark room.
- **Decision log.** `exchange_started` (`knot`, `with`), `exchange_cut` (`knot`, `reason`
  (`pair_ended`), `line`, `of`, `heardLines`, `heard`) and `exchange_heard` (`knot`,
  `complete`).
- **Not saved:** bags, cooldowns, the lock. Saved: `heard_<knot>`.

### 5.7 Queues at shared machines (office life slice 10, `OFFICE_LIFE_PLAN.md` 2.5, 7.3)

- **Authoring.** `affordance.queue: { cells: [{dx, dy}, ...], maxWaitSeconds }`: places in line, in
  tiles from the approach cell. The `coffee` preset (coffee stations, kettles) queues two at
  `(-1,1), (-2,1)`; `"queue": false` switches a preset queue off. No queue: the old behaviour (a
  second NPC waits at its post).
- **Choice.** A queue is an option only when the need has no free, permitted, reachable target: a
  free machine in another room still wins (the showcase's long way to the kitchen is unchanged).
  The nearest claimed machine with a queue place for this NPC is chosen; the job starts in phase
  `queued`, logs `queued` `{target, place}` and emits `npc_queued:<objectId>`
  `{npcId, objectId, need, place, playerNearby, playerDistance}`.
- **Order and places.** Claim order (a system-wide sequence; ticks run in NPC id order, so it is
  deterministic). Each queuer takes the first cell that is in a room it may enter (leash,
  `needsPrivateTo`) and that nobody ahead of it holds; with none left it waits at its post instead.
  Live cells snap exactly to a walkable 8 px cell (`findNearestWalkableWorldCell` radius 0); a cell
  on furniture is dropped. Queued jobs do not count as claims; while a queue exists only its front
  may take a freed place, so nobody jumps the line.
- **Advancing and leaving.** The front takes the machine as soon as `_free` allows (log
  `queue_front`); the rest step up. A queuer leaves (log `queue_left` with a reason, then walks
  home) when its need is met some other way (`need_met`), after `maxWaitSeconds` (default 30,
  counted from joining, paused while frozen in a conversation; `max_wait`, and that machine is
  skipped for 60 s), or when no permitted cell is left (`no_queue_cell`). A queuer that cannot reach
  its cell by the move deadline fails the job (`timeout`) as any job does.
- **Queue chatter.** The NPC using a machine with a `chatter` pool pairs with the first queuer once it
  stands in its cell within 1.5 tiles (48 px) of the approach cell, with 5.6's turn-taking, timing,
  overhearing and hush; the line must end before the user's use does. Only compatible pairs (7.3):
  an avoided or group-mismatched front queues in silence, and the second in line never chats.
- **Icon.** While queued the action icon is `queue` (`icon:npc-queue`, an hourglass) whatever the
  machine; a scenario `actionIcons.queue` entry overrides it. The pressing-need bubble does not show
  the need being queued for.
- **Arrival (slice 10 fix, shared `npc-behavior.js`).** Needs moves to a use, queue or pair cell pass
  `arriveWithin: 6` to `goToAndStay`, so the NPC walks on to the cell instead of stopping up to a
  tile short (the old 1-tile guard, which put cooler pairs two tiles north of the cooler and half
  overlapping). The 1-tile stop still applies after 1.5 s held inside the tile (cell occupied).
  Walks home are unchanged. The cooler preset now stands its users in front (`useFrom 0,1`): the
  cooler sprite has no body, so its own cell was walkable and an exact arrival stood on it.
- **`expectedAwayMs` (slice 11).** For a queued job, `npc_left_post`'s estimate adds
  `ceil(place / capacity) × useSeconds` to the walk and the dwell (place 1 is first in line).
- **Validator.** Malformed `cells` (error); `maxWaitSeconds` not positive, a queue on an object that
  satisfies nothing, a cell within a tile of a wall that has a door, a cell outside the room
  (warnings; plus one per NPC that needs the machine and may not enter the neighbour room). A
  capacity-1 chatter object with a queue no longer draws the "needs capacity 2" warning.

### 5.8 Avoidance at a distance, balking and parked needs (office life slice 14, `OFFICE_LIFE_PLAN.md` section 10)

- **Fields.** `needsCompany.avoidRadius` (tiles, 0 to 10; default 2 only for an NPC that declares
  `avoids`, otherwise 0, which keeps the slice 8 rule), `maxQueue` and `needsDeferMin` (minutes, default
  4) on the NPC record, `deferrable` on a need (3.1). `maxQueue` is the number already in a line at
  which this NPC will not join; no value means no limit.
- **Unacceptable targets (selector).** A source is skipped when an NPC this NPC avoids (the relation
  holds both ways, and any NPC counts, needs or not) is using it, queued for it, or stands in the same
  room within `avoidRadius` tiles of its approach cell; or when joining its queue would break
  `maxQueue`. The NPC's own `needsHome` object is exempt. The next acceptable source is tried. A story
  need (`deferrable: false`) skips both checks.
- **Re-check.** While committed (`goto_target` or `queued`) the NPC re-checks each needs tick and
  acts only when who is there has changed. It turns back at most once per need episode (first turn-back
  until the need is met), so the fallback or a retry never turns back twice.
- **Turn-back.** Logs `turned_back` `{need, target, reason, avoided}`, emits
  `npc_turned_back:<npcId>` `{npcId, need, targetId, reason, avoidedId?}` (`reason` `avoid` or `queue`),
  grumbles (a speech bubble from the `grumble` pool, `npc_overheard` only, no chattiness roll), aborts
  the job and falls back through the selector with the abandoned source left out of that one choice.
  After the grumble the thought bubble shows the avoided person's face beside a storm cloud for 4 s.
- **Parking.** When nothing acceptable is left the need parks: its level holds at `urgentAt + 1` (decay
  paused, so no starvation), the NPC goes about other needs or returns to its post, and the bubble is
  a greyed need icon (alpha 0.5) with a badge: `closed` (a door, `no_source`), `queue` (red cross) or
  the storm cloud (`avoid`). Log `parked` `{need, reason, avoided?, target?}`, event
  `npc_need_parked:<npcId>` `{npcId, need, reason, targetId, avoidedId?, untilMs}` with `reason`
  `no_source`, `avoid` or `queue`. Busy sources (claimed, cooling down) still mean wait, not park, and a
  leash that leaves nothing permitted keeps the slice 2a `blocked` behaviour.
- **Release.** After `needsDeferMin` (timer), or sooner when a room loads or a door opens
  (`door_opened`, woken). The level is set to `urgentAt` and the need is selected at once; the unmet
  clock shifts by the time parked. Wakes are staggered by id order: 1 s, then 0.5 s per further parked
  NPC. A `needs: {set}` mapping on a parked need unparks it first. Log `unparked` `{need, reason}`
  (`timer`, `woken`, `set`).
- **State.** `getState(id).parked` lists `{need, reason}`; `.avoiding` holds the avoided id while the
  face bubble shows. A thought bubble picks avoid, then pressing, then parked.
- **Compatibility.** Nothing changes for scenarios with no `needsCompany`, no `maxQueue` and sources
  that are always loaded. The sims-day golden log is byte-identical. `no_source` parking reaches every
  needs NPC (the lab regression, game 693, showed no `parked` or `turned_back` entries).

### 5.9 Judged uses, failures, visits and the kick (access slice 9.2, `ACCESS_MODEL_SLICE_9_2_PLAN.md` sections 5 and 7)

Author-facing rules are in `README_scenario_design.md`, "Work, frustration and workarounds". Code:
`systems/npc-work.js` (the verdict), `systems/npc-needs.js` (the hooks below) and
`systems/npc-reports.js` (the server reports).

- **Judged needs.** `work` for an NPC whose record carries a server `work` plan (a resolved list
  of resource ids with `kind`, `admitted`, `downIf`, `object` and, with networks, `routes`), and
  `social_media`. Every other use is unchanged: `npc_used` gains `met` only for a judged need, and
  a coffee or carry use's payload is as before.
- **The judged use.** `_completeJob` asks the adapter's `useVerdict` (`npcWork.useVerdict`) when the
  use ends. Met: the restore applies, `npc_used` carries `met: true` and an ease is reported. Failed:
  nothing is restored, no `npc_used` or `onUse` hook, `revealOutput` is skipped, `npc_use_failed:<npcId>`
  fires with `{ npcId, objectId, need, missing, station }`, and the job ends through
  `_turnBack(s, 'failed')`.
- **The `failed` turn-back.** `TURN_BACK.failed` grumbles, takes no fallback and parks the need for
  `needsDeferMin` (the park is the retry wait). The park records `targetId`, `wakeOn` (the globals
  whose clearing would fix the causes) and `missing`; `npc_need_parked` carries them. `onGlobalChanged`
  wakes such a park only when its recorded causes would now pass (`reachable` for an `unreachable`
  one); a door, a room load or another object coming back on does not (`_wakeParked` skips failure
  and `held` parks). A `no_access` park always waits out its time. The other needs drain by the
  plan's `breakDrain` (10 when the NPC has no plan, as for a `social_media` need; never more than
  50). A failure park (`failed`, `off`) shows the `closed` badge, as `no_source` does.
- **The `off` park.** `_giveUpReason` answers `off` for a judged need whose own station (its
  `needsHome`) is off, before the null returns, so the NPC never sits at a dead PC and never walks to a
  colleague's desk: a judged need takes no desk but its own (`_useCandidate`, `_queueCandidate`). The
  `off` park is counted (one report, one `station_fail` grumble, the drain) and is woken one use time
  after the station comes back on.
- **Re-arm.** A fail after a wake or a met use carries `rearmed`, so the server measures it from the
  use floor instead of the park floor; one after a timer expiry does not.
- **Visits.** `enqueueVisit(npcId, { kind, at, useSeconds, data })` queues a walk the selector did
  not choose: `at` is `{ objectId }` or `{ npcId }`. An idle or returning NPC starts the first
  reachable visit before the selector runs; a running job is never interrupted. A visit claims
  nothing (`_claims` skips it), honours the leash, ignores `private`, restores nothing and fires no
  `npc_used`; it emits `npc_visit_done:<npcId>`, and a check visit also `npc_checked:<objectId>`. A
  place not loaded is retried each second; a check visit is dropped after 60 s of the needs clock, a
  workaround visit after 120 s (`npc_visit_dropped:<npcId>`). The first `down` failure for a resource
  with an `object` queues one check visit per outage.
- **The outage kick.** `_tickKick` watches, for each NPC with a `work` plan (or a `social_media`
  need and `"phone": false`), the plan's `downIf` and route globals and the station's `offWhen`.
  When one turns on, or is on at `register`, the need's level drops to `urgentAt` (never raised),
  once per change, so the NPC tries within about one use time. A parked need is not kicked; a kick
  seen while the home is provisional waits until the home resolves.
- **Mutters are grumbles.** `_grumble(s, objectId, reason, topic, { ignoreCooldown, icons })`.
  For a judged need `_grumbleTopic` picks, from the `tell` held at the failure, `work_fail_fed_up`
  at `tell` 2, else the cause's own pool (`station_fail`, `work_fail_no_access`,
  `work_fail_<kind>`), else `work_fail`; with no line the topic stays the cause's pool for its
  `PICTURE_CHATTER` picture. `mutter(npcId, topic)` is the public entry the workaround runner uses.
  It emits `npc_mutter:<npcId>` with what was shown, whether or not the player heard it. A topic
  with lines that finds the speech lock taken (a workaround's hand-over arrives in the answer to
  the failure whose own grumble still holds it) joins a queue across all NPCs (`mutterWaits()`
  reads it), oldest first, and each is said in words when the lock frees, one per free lock; only
  one that waited `MUTTER_WAIT_MS` (20 s of the needs clock) falls back to its picture. A waiting
  mutter whose NPC is not placed or not available is held and, once that wait is over, dropped
  (`mutter_dropped` in the log), never said late. A mutter's bubble stays up at least
  `MUTTER_BUBBLE_MS` (6 s). `reset()` reports any workaround visit, running or queued, as
  `npc_visit_dropped` with `reason: 'reset'`.
- **Workarounds (sub-slice B).** `systems/npc-workarounds.js` runs what the server hands over.
  The needs system emits `npc_workaround_due:<npcId>` with `{ npcId, run, level }` for a `run` in
  an answer to `POST /npc_frustration`, and with `restored: true` for each `pending` run in
  GET /scenario once the NPC registers (a run that arrives before registration waits for it). The
  runner queues the visit and only then says the start line (`mutter(npcId, 'wk_<kind>')`, none
  for `emit`) and emits `npc_workaround:<npcId>` `started` (a visit that cannot be queued says
  nothing and is given back as dropped); it performs it (`writes_down`: an at-post `workaround` visit to
  the NPC's own `needsHome`, 6 s; `prop_door`: a visit to the prop, 4 s; `emit`: the event with
  `{ npcId, level }` and no visit), then on `npc_visit_done` sends `POST /npc_workaround` with
  `index` and `hand` (on `npc_visit_dropped`, or a visit that cannot be queued, `dropped: true`).
  A lost request is resent for as long as the page lives, after 2, 4, 8, 16 s and then every
  30 s; a 425 after the time left (`retryAfter`); only a 403 ends it (`ended`). An answer of
  `{ dropped: true }` (the hand was spent as dropped) is applied as `dropped`. The answer is applied
  once per hand-over: the sticky note mark, the propped room (every loaded door sprite to it
  opened, as `NPCGameBridge.unlockDoor` does), the `setGlobal`; then `done` (or `dropped`) and,
  for a prop, `door_propped:<roomId>`. On a load `restore(npcFrustration)` sets every done
  workaround's `setGlobal` again and remembers every propped room (`done[].door`);
  `syncRoom(roomId)`, called by `loadRoom` after each room is built (and for the start room),
  opens that room's door sprites to a propped room, so the door looks open after a reload.
- **Frustration.** `applyFrustration(answers)` queues the server's answers (`[{ npcId, level, tell, settled, ... }]`) for the next tick;
  `restoreFrustration(map)` applies GET /scenario's `npcFrustration` at `register`, with each
  need's `hold` as a `held` park (silent, uncounted, not woken by a door) so a reload does not send
  a fail the server would refuse. A level handed over before the NPC registers is applied when it
  does.
- **State.** `getState(id)` adds `frustration`, `tell`, `settled`, `failed` (`{ need, missing }`
  for 4 s of the needs clock after a counted failure, else null), `visits`, `visiting` and
  `judged`. The decision log adds `failure_counted`, `frustration` and `visit_done`.
- **Compatibility.** A scenario with no `resources` and no `social_media` need judges nothing: its
  decision log is unchanged (the `needs-sims-world` fixture's log is byte for byte the same), and the
  needs regression captures on `test_needs_sims`, `test_npc_needs` and `test_needs_leash` show no
  difference.

### 5.10 Social media and the `self` job (access slice 9.2 C, `ACCESS_MODEL_SLICE_9_2_PLAN.md` section 8)

- **The need.** `social_media` is an ordinary need with its own candidates, tried in order by
  `_socialCandidate`: a PC borrowed for it (a `borrow_session` in hand); the NPC's own `needsHome`
  when it is a desk (a workstation) whose effective policy does not block social media, whatever
  its `affordance.satisfies` says; any non-desk object whose `affordance.satisfies` lists it (a
  break room tablet), by the usual nearest rule; the phone, unless the record says
  `"phone": false`; last, the own desk under a blocking policy, a use that fails with
  `social_blocked` and goes through 5.9 as a `failed` turn-back. Another NPC's desk is never a
  candidate (`_otherDesk`), so a kiosk sign-in PC is used only when borrowed.
- **`"socialPhoneOnly": true`** on the record: the phone or nothing. No own PC, shared PC or
  tablet is a candidate (a borrow still is). With the phone gone the need has no source and stays
  unmet.
- **The phone never parks.** When the phone is taken, `s.giveUp` is cleared, so the need never
  parks for want of a source, and a dead own PC (`_deadStation`) counts nothing for an NPC with a
  phone. Only an NPC with `"phone": false` parks `off` for a dead PC, as for work.
- **A use at the own PC** is an at-post job (`job.socialDesk`): the NPC never gets up, and the
  use takes `socialUse.useSeconds` (default 20) and restores `socialUse.restores` (default 60). It
  is judged (`npc_used` carries `met`) and is not work.
- **The `self` job.** A phone use is `{ kind: "self", need: "social_media", phase: "using",
  targetId: null }`. It starts at once with no wind-up and no `npc_left_post`: an NPC at its post
  stays there (its screen stays attended, `atPost` kept), and one walking home stops, uses the
  phone and walks on. `_claims`, `_moveForPhase`, `_atOwnPost` and `_targetsOwnPost` are not asked
  about it. It shows the `social` action icon and no pose. A conversation freezes it and a
  knock-out aborts it, as any job. On completion it restores `socialUse.restores` and emits
  `npc_used_phone:<npcId>`; no `npc_used` (there is no object).
- **Distracted.** While a `self` job runs, `isDistracted(id)` and `getState().distracted` are
  true; `systems/npc-sight-challenge.js` skips that NPC, so a guard on his phone can be walked
  past once a period of the need. `seating.js` keeps a seated phone user at its post seated; one
  away from its post stands where it stopped (no stop, so it never takes a chair it was passing).
- **The desk phone.** An owner on its own phone does not answer its desk phone (slice 19,
  `_ownerCanAnswer` takes only an idle owner or one using its own desk): a colleague is claimed,
  or the phone rings out. The phone use runs on.
- **The own workstation with no affordance.** The engine adapter lists the `needsHome` desk of
  an NPC with a `social_media` need even when it has no `affordance` (it gets an empty one), so
  it is a source in the browser as on the server and in the validator.
- **The feed.** Each met `social_media` use (an `npc_used` with `met: true`, or `npc_used_phone`)
  asks the server for the NPC's next post (`systems/social-feed.js`, `POST /feed_post`); the needs
  system itself knows nothing of posts.

### 5.11 Opening a closed room to reach a source (`needsKnownRooms`)

Built on `feat/npc-open-room` (the `fix/open-room-2b` changes included). Plan and reviews: `tmp/handover/lpp-dispensers/NPC_UNLOADED_ROOM_PLAN.md`. Demo and proof table: `scenarios/test_needs_open_room/README.md`.

**What it is for.** A need source can sit in a room that is not locked but is not in the world yet (the player has never opened its door), or is loaded with its door still shut. Either way `reachable` is false, so the need would park `no_source`. An NPC that has been told the room holds a source opens the door itself, as the player's click would, and walks through to the source. The first user is `lab_physical_pentest`: with the snack machine switched off at its socket, hungry staff open the kitchen for `p2_fridge`.

**Authoring.** A per-NPC field beside `needsRooms`:

```json
"needsKnownRooms": { "kitchen": ["hunger"] }
```

Room id to a non-empty list of need names ("this NPC knows this room holds a source for these needs"). It rides in the NPC's own room payload, so the client learns nothing about the room's objects until the room loads. `register` copies it onto the state as `s.knownRooms`, and rooms are tried in id order. There is no scenario-wide form; repeat the field per NPC (ERB helps). Off unless an NPC carries it, and off in any world without `knownRoomDoor` (the node stubs that do not add it).

The room must be unlocked, not behind a gate, and have no second lock step. The validator (`check_known_rooms` in `scripts/validate_npc_needs.rb`) enforces this:

| # | Error when |
|---|---|
| 1 | the room does not exist, or is `locked`, or a `doors[]` entry on the doorway the NPC would use has `locked: true` (doors.js reads the door entry before the room; a stepped room is always locked, so this covers steps) |
| 2 | a listed need is not one of the NPC's needs, or no object in the room satisfies it |
| 3 | the room is not one door from the NPC's home room or the start room |
| 4 | the NPC's leash forbids the room |
| 5 | a `doors[]` entry on the doorway the NPC would use (the source room's entry to the room, or the room's entry back) has an enabled `gate` |
| 6 | the room is the `targetRoom` of an `unlock_room` task (an NPC open unlocks it on the server and fires `door_opened_by_npc`, never `door_unlocked`, so the task never completes; the client has no unlocked-room list and `discoveredRooms` starts empty on a reload, so the reconcile does not complete it either) |
| 7 | an eventMapping on `door_unlocked` or `door_opened` names the room (an NPC open removes the door sprite, so the player cannot fire it until a reload) |

A malformed value is a schema-shaped error. A known room that holds NPCs is a warning (the open records them as met). A listed room and need pair no longer gets the "target may be unloaded" warning.

**How a trip works.**

1. *The hook.* In `_select`, where a need with no candidate would park, `_openRoomHook` runs first when the reason is `no_source`, the need is urgent or starved (not merely tempted), and the world has `knownRoomDoor` and `openRoomForNpc`. It also runs when `noPark` is set, because it replaces the park with a job (a turn-back from a source switched off on the way is the lab case). For each known room that lists the need it skips a room the leash forbids, one in this NPC's cooldown (`s.cooldowns['open_room:<room>']`) and one in the system-wide room cooling (below). If another NPC is already on an `open_room` trip for that room (not frozen, inside its walk deadline, wind-up or hold), the need waits like a busy source: no park, and the opener's grid wake clears the back-off. Otherwise `world.knownRoomDoor(npcId, roomId, { avoidRooms })` returns the nearest shut, unlocked, non-gate door into the room from a loaded room, with a reachable cell on the loaded side. It skips doors whose own room the NPC may not stand in (its leash, a private room) and routes around those rooms. The candidate is an `open_room` visit at that cell and competes at the need's score like any other.
2. *The walk.* A normal job: wind-up, `npc_left_post`, walk deadline, stall rules. About once a second the job checks that the trip is still needed. If the need is no longer urgent or starved (`why: 'met'`), or the selector's quiet look now finds a source (the socket back on, a magnet dropped, the room opened by someone else; `why: 'source'`), it logs `open_room_superseded`, aborts with `npc_visit_dropped { reason: 'superseded' }` and no cooldown, and picks again in the same tick. A walk failure (deadline, stall, `no_approach`) cools `open_room:<room>` for this NPC only, for `FAIL_COOLDOWN_MS` (60 s), and the NPC walks home.
3. *At the door.* The job enters `using` with `useUntil = Infinity`, faces the door, logs `open_room_start`, sets a hold of `OPEN_ROOM_HOLD_MS` (20 s) and calls `world.openRoomForNpc`, which returns a handle `{ state, why, seqAtOpen, openedAt }`. The tick polls the handle and never awaits it. The world re-finds the door sprite from its descriptor and calls `window.openRoomForNpc` in `doors.js`: the same `POST /unlock` handshake a player's click sends, a room load if needed, then `openDoorForNpc`, which emits `door_opened_by_npc` (never `door_opened`) and plays a `lock_interact_N` sound if the player is in earshot or the door is on camera. Nothing changes on the server.
4. *The finish.* When the handle is `opened` and the path grid has rebuilt (`gridSeq()` above `seqAtOpen`, or 2 s after `openedAt`, `OPEN_ROOM_GRID_WAIT_MS`), the trip logs `open_room_done`, emits `npc_visit_done` and picks again in the same tick through `_nextOrHome`, usually the fridge. With no pick it walks home normally. The trip never goes through `_completeVisit`, and `atPost` stays false throughout, so `npc_returned_post`, the workstation return and the left-item collection happen once, on the real arrival at the desk.

**Refusal reasons and cooling.** The handle's `why` when it is `refused`:

| `why` | Meaning | Cools the room? |
|---|---|---|
| `locked`, `gate`, `step` | `doors.js` refuses before any request (defence only; the validator keeps authored data out of these) | yes |
| `server` | the handshake failed | yes |
| `load` | the room still does not exist after the load | yes |
| `no_door` | no sprite, or no `openRoomForNpc` on `window` | yes |
| `error` | the wrapper's promise rejected or threw | yes |
| `timeout` | the wrapper's own 25 s cap (`OPEN_ROOM_HANDLE_CAP_MS`), lifted while `window._npcOpenHolds` holds the room; or the 20 s hold ran out with the handle still pending | yes |
| `player_pending` | the player clicked this doorway under 5 s ago and has not finished | **no** |

Cooling a room sets `_roomCool[roomId]` to now plus `FAIL_COOLDOWN_MS`, read by the hook for every NPC: a refusal describes the door, so one handshake per room per minute at most however many NPCs are hungry. `player_pending` describes the player, not the door, so it cools nothing: the NPC is already at the door, the select usually starts a new trip at once, and its handshake goes out once the player's stamp is over 5 s old (at most one try per 5 s). After any refusal the trip aborts with `open_room_failed { why }` and `_nextOrHome` runs; the select inside skips the cooled room, so the need parks `no_source` or another need is picked.

Two settled-open cases are not refusals. `already_open` (the chosen door sprite has vanished because the player opened it from the far side, or `props.open`) settles `opened` with no cooling and no attempt on a different door. `player_opened` (the player's click won the doorway) also settles `opened`. Neither emits `npc_opened_room`. A missing door sprite is read as an open doorway because **rooms are never unloaded** (`unloadNPCSprites` is exported and nothing calls it). If room unloading is ever added, a vanished sprite could mean an unloaded room and this reading must be revisited.

After the wrapper's 25 s cap the handle stays `refused`/`timeout`, but if `doors.js` then really opens the door, the world sets `h.lateOpen` and calls `window.npcNeedsSystem.onLateOpen(h)`. That arms the grid wake and announces `npc_opened_room` once (only when `why` was `opened`). `reset()` clears the open handles, the grid wake, the room cooling and the late-open records (`_lateMeta`), so a pre-reset open neither wakes nor announces.

**Behaviour at the door.**

- *Hunger keeps decaying.* `_decay` skips a need whose job is `using`, except for a visit (`s.job.kind !== 'visit'`). The NPC is not eating while it waits at the door, so its level keeps falling. The wait is at most 20 s.
- *A chat at the door pauses the hold.* Freezing an `open_room` job in `using` stores `holdRemaining`; unfreezing sets `holdUntil = now + holdRemaining`. Without this a chat longer than 20 s would end in a false `timeout` and a cooled room. The handle may settle during the chat; the first tick after the unfreeze finishes or fails as above.
- *Walker doors do not wake parks.* Route walkers (`npc-walk.js`) emit `door_opened_by_npc` on every door they use, and waking parked needs on each would change every mission with route NPCs. The needs system does not subscribe to it. The player's `door_opened` wiring is unchanged.
- *The grid wake.* When one of the system's own handles turns `opened`, whether or not its job is still running, it arms `_gridWake`. A second open while a wake is armed keeps the highest `seq` and the earliest `at`, so colleagues never wake against a grid lacking the second doorway and the 2 s cap still bounds it. When `gridSeq()` passes `seq`, or 2 s after `at`, the system runs `_clearBackoffs` and `_wakeParked`. This rescues colleagues who woke on the room load while the door was still shut and parked again.
- *Doorway state.* `doors.js` keys a doorway by its room pair (`doorwayKey`), so both twin sprites share one entry holding the player's click stamp, the pre-load promise and the NPC's claim. A player click within `PLAYER_OPEN_WAIT_MS` (5 s) makes the NPC defer (`player_opened` or `player_pending`); an NPC claim makes the click wait, then return if the door is open. Two handshakes are possible in a rare race; the server answers the second as "already unlocked" and `openDoor` is idempotent.

**Events and state.**

- `npc_opened_room:<npcId>` `{ npcId, roomId, need, why: 'opened' }`, only when this NPC's own open opened the door. Not for `already_open` or `player_opened`. A late open after the cap announces once through `onLateOpen`. `npc_visit_done` and `npc_visit_dropped` fire for the trip as for any visit; `npc-workarounds.js` ignores visit kinds other than `workaround`, so neither reaches a server call.
- **Rooms that were already open stay silent.** `npc_opened_room` and the bridge's `door_unlocked_by_npc` do not fire when the room was already open: it was never locked in the client's scenario, or the server answers `alreadyUnlocked` for an unlock this page had not sent before (the run held the room from an earlier page: a reload, or a second device). The handle carries `repeat: true` then. "Start over" clears the server's record, so a restarted run announces again. A retry of this page's own unlock is not a repeat, for example after a lost answer or a room that failed to load: the bridge remembers, per page, which NPC unlocks it sent and which it announced, so the events fire exactly once (E-Gate R2 M2, R3 m1/m2). One edge is accepted (R1 m3): a first post on a reloaded page that is lost before it reaches the server still counts as sent, so the retry is announced once even though the room was open from an earlier page.
- Log entries: `open_room_start`, `open_room_done`, `open_room_failed { why }`, `open_room_superseded { why }`, and `visit_dropped` with the room as its target.
- `getState().job.visitKind` is `'open_room'` for such a job only. The action icon is the need's own icon (hunger at the door), falling back to `work`. The debug overlay reads `open P2 (hunger)`, with ` waiting door` while the handle is pending.
- `room_entered` and `room_discovered` stay player-only. After a reload the door is shut again (the server already holds the room in `unlockedRooms`, so the next open is a plain repeat handshake, and the player's own click still emits `door_unlocked`). Playtesters should not report an NPC-opened door closing on reload.

**Test hook.** `window.__test.doors` (`holdNpcOpen`, `heldAt`, `releaseNpcOpen`; `docs/test-bridge.md`) parks an NPC's open after the handshake with the door still shut.

### 5.12 Away timing and the return warning (`awayTiming`)

Opt-in per NPC: `"awayTiming": { "minSeconds": 0-120, "warnLeadSeconds": 0-60 }` (schema: `scripts/scenario-schema.json`). Absent, the timing is unchanged.

- **Dwell.** `normaliseAwayTiming` reads the field; `_awayDwellMs` stretches the dwell at the target so a real leave (`_isAwayLeave`: the NPC left its post for a source in another room) lasts at least `minSeconds`. It never shortens a dwell.
- **Warning.** `warnLeadSeconds` before the NPC turns for home, `_warnReturn` emits `npc_return_warning:<npcId>` once per leave with `{npcId, objectId, leadMs, awayMs, roomId, proximity}` and logs `return_warning`. A lead under 1 s is dropped.
- **Audibility.** `_warnAudible` lets the warning out only when the player is within 2x the overhear radius (320 px), is at the post, or has a minigame open at the post (`playerAtPost` reports `inMinigame`). A player in another room gets no event, so no bark.
- **Showing it.** Map the event to a bark with `"overMinigame": true`; the bark gets class `npc-bark--over-minigame` and shows over an open lockpick or container minigame instead of being held until it closes. Give the mapping a `condition` on a global set by `npc_left_post` and cleared by `npc_returned_post`: held barks are re-checked with `stillValid()` at drain time (`bark-release-policy.js` `pruneHeldBarks`), so a late warning is dropped once the NPC is back.
- **Log order for a leave:** `windup`, `arrival`, `using`, `return_warning`, `used`, `return_resumed`, `returned_post`.

Demo and live proof: `scenarios/test_away_timing` (20 s leave, 5 s lead; lockpick minigame on the owner's cabinet). Tests: `test/js/eh-lodge-menon-warning-still-valid.test.mjs`.

### 5.13 Break and mend (`affordance.breakable`)

The player can spoil an object: salt in the coffee, a pulled plug. NPCs find out, grumble and go
elsewhere, and someone may mend it. The block sits inside `affordance`, so it survives a preset.

| Field | Meaning |
|---|---|
| `spoil.label` | Required. The player's menu entry |
| `spoil.result`, `spoil.detail` | Line shown after it; line under the menu entry |
| `spoil.needsItem`, `spoil.missingText` | Item (id or type) the player must carry; without it the entry is greyed with `missingText` |
| `spoil.usesItem`, `mend.usesItem` | `true`: the player's entry takes its `needsItem` out of the bag. `needsItem` must then be one item's `id` (a type is a validator error), and only the item with that id is removed, never one that matches by type or name |
| `triedLine` | Said by an NPC that finds it spoiled; absent, the need's picture shows. Also shown to a player who uses it (default "Something's wrong with it.") |
| `useLabel` | Label of the object's own entry beside spoil or mend (else its `name`, else "Use it") |
| `mend.by` | An NPC id, a list of ids (may include `"player"`), `"player"`, or `"never"` (alone; also the default) |
| `mend.seconds` | 1 to 60: the mender's time at the object (default 20) |
| `mend.afterSeconds` | 0 to 3600: delay before the mender is sent (default 30) |
| `mend.label`, `detail`, `needsItem`, `missingText` | The player's mend entry, when `by` includes `"player"` |
| `mend.result` | Shown after the player mends; said by an NPC mender on finishing, if the player can hear them |

With `usesItem`, spoiling a second time can leave the player with no way to mend (the item for it is gone), so name an NPC in `mend.by` as well, or place a second item.

**State** is the global `<id>_spoiled`, declared `false` in `globalVariables`. A mapping may spoil or
mend with `setGlobal` on it, and the state comes back after a reload. A reload is quiet: no event
and no try. For an object in a room not loaded, the state stays in its global: the room's load picks
it up (as quietly as a reload, so no `object_spoiled`) and the mender is sent from then.

**While spoiled** the object is not picked, with one exception: if nobody was on the way when it was
spoiled, the next NPC to pick walks there once and finds out. Walkers already on the way finish the
walk and find out on arrival. Users stop at once (no restore, no `npc_used`; one in a chat stops
when it ends) and queuers turn back;
their reaction is that one try. Whoever finds it spoiled turns back with reason `spoiled` and takes
the next source or parks. Mending wakes parked needs.

**The player and a spoiled object.** Only the object's own use is refused (the drink, the snack,
the wash, the menu's use entry): the `triedLine` shows, with the object's `observations` under it.
Fitting something to it (`requiresItem`), opening its lock or contents, taking it, reading it and
mending it work as if it weren't spoiled. A readable dispenser still reads; only its take is
refused. A carried item is unaffected. With nobody in `mend.by` it stays spoiled for the rest of
the mission (validator warning).

**Menders.** After `afterSeconds`, the first mender in `by` who is registered and available is sent
on a `mend` visit, showing a toolbox (`npc-upkeep.png`; override with `actionIcons.mend`), and
writes the global back to `false`. A mender who is away, knocked out or gone leaves it spoiled; the
engine retries every 60 s of needs clock. A mender who becomes unavailable (knocked out, hidden)
drops the visit without that counting against them. A visit that fails (no route, room forbidden)
passes to the next in `by`. Only when every listed mender has failed does the list wait 5 minutes;
a single failure is also forgotten after 5 minutes. A mend by the player or a script cancels the mender's visit. A mender needs `needs` or
`interests`, and their room rules (`needsRooms`, `needsAvoidRooms`, private rooms) still apply.
There is no role form of `by`: NPC `role` is server-only, so list the ids.

The server does not check these globals against the block; the client writes them like any other.

```json
{ "id": "office_coffee", "type": "coffee_station1",
  "affordance": { "breakable": {
    "spoil": { "label": "Tip salt into the coffee", "result": "You tip the salt in.", "needsItem": "salt_cellar" },
    "triedLine": "Ugh, the coffee's salty.",
    "mend": { "by": "facilities_dan", "seconds": 20, "afterSeconds": 30 } } } }
```

with `"office_coffee_spoiled": false` in `globalVariables`. Events: section 7. Tests:
`test/js/npc-break-mend.test.mjs`, `test/unit/validate_needs_breakable_test.rb`.

### 5.14 Shared PCs (`affordance.shared`, `affordance.busyBlocksFitting`)

Both are opt-in; without them nothing changes.

`"shared": true` on a desk PC (a workstation, a sign-in PC or the `desk_pc` preset): anyone whose need the object `satisfies` may use it, `work` and `social_media` included, one person at a time unless `capacity` says more. A PC whose policy blocks social media is still no source for it. In the server's pace floors it counts for anyone the room limits let in (`needsRooms`, `needsAvoidRooms`, `needsPrivateTo`), as on the client, and one with no `restores` never lowers a floor to 0. Without the field a desk serves only the NPC whose `needsHome` it is (or a borrower) for judged needs. It cannot be combined with `owner` (validator error), so `workstation_owner_returned` does not fire there: capture each person's sign-in from `npc_used:<pc>` with `"condition": "data.npcId === '<id>' && globalVars.<logger>_planted"`.

`"busyBlocksFitting": true` or `{ "hint": "...", "of": "<pc id>" }` on the object carrying `requiresItem`: while an NPC is in its use phase on the watched object (the object itself, or `of` when the fitting place is a separate keyboard or socket), or sits idle at it as their own post, fitting is refused with the hint (default "Someone's using it. Wait until they've gone."). Nothing fires, is consumed or is recorded. It works the moment they leave. A sitter with nothing running gets up about 30 s after a refused try (for a need met elsewhere, else a short trip) and stays away at least 20 s; a story-held one (`suspend_at_post`) is not moved. After a refusal nobody new starts on the watched PC until it has been free for 10 s, or 60 s have passed.

A `shared` PC in use (or with its own sitter idle at it) does not open for the player either: a tap or E shows the same hint (that of whichever `busyBlocksFitting` watches it, else the default) and counts as a refused try. A PC without `shared` opens as before.

At a `shared` PC, anyone sitting on its chair counts as using it, whatever their home or job (the chair at the `useFrom` point, facing the PC). Another character does not set off for it (they choose something else or come back later), one who arrives to find the chair taken goes back, and their wanting it gets an idle sitter up on the same timer as a refused player. A story-held sitter still counts and is not moved; a knocked-out, hostile or removed one frees it. The bag's "Use" on a fitting item only shows its description; fit it by tapping the object.

A user who stays more than 60 s after a refused try finishes at the normal time and then leaves that object alone for 60 s (the failed-job cooldown, `FAIL_COOLDOWN_MS`), so the player gets a turn. This covers a use in progress; someone sitting idle at their own post has no use to end, and only leaves when a need takes them away.

### 5.15 Own rooms and calling a guest out (`gate.ownRoom`, `systems/npc-own-rooms.js`)

An own room is a locked room (a bedroom, a private office) that belongs to one or more guest NPCs. A guest goes in **offstage**: they walk to the door, the gate opens, they step into the doorway, fade out and the door shuts. The room is never loaded for this, so nothing in it reaches the page. Their needs are served by timers, then they step back out. The player cannot tailgate, and earns the room only by its own lock (key, pick, password, PIN, card). The server refuses every NPC unlock of it.

#### Fields

On the door's gate:

| Field | Meaning |
|---|---|
| `ownRoom: true` | Marks an own room. The connected room must be `locked` with a `lockType`. |
| `openFor` | The guest NPC ids (at least one). They must not be placed inside the room. |
| `serves` | What the room meets: `"bed"`, `"sink"` or `{ need, restores, seconds, officeType }`. With nothing matching, the need that brought the guest gets 60 over 30 s. |
| `knock` | `{ "event": true, "label": "Knock" }` (label optional). Only on an own room. |

A guest reaches their room through the needs system, so they also need the room listed in `needsKnownRooms` (5.11). `gate.playerMayPassIf`, `gate.activeIf`, `gate.enabled: false` and any NPC unlock route naming the room are validator errors.

#### Calling a guest out

Send the event `call_out:<npcId>` from a mapping (`emitEvent` with `emitEventData`) or from an action:

```jsonc
{ "type": "emit_event", "event_name": "call_out:ben", "callOut": { "to": "hall_phone", "staySeconds": 30 } }
```

| Payload | Meaning |
|---|---|
| `to` | An object id, or `{ room, x, y }` in room tiles. Absent: a floor tile of the outer room clear of their door (at least 1.5 tiles off, not in line with the doorway, a tile from anyone else). It must not be in a locked room or an own room. |
| `staySeconds` | How long they stay there. Default 40, held to 5-120. |
| `urgent` | `true`: out at once, and it always wins (see below). |

A guest who is inside comes out by the door about 2 s later and walks there as a needs visit, ahead of any queued visit (`needsMinHomeS` does not apply). After `staySeconds` they carry on with their usual routine. The stay the room had already served counts towards their needs. The door shuts behind them and stays locked for the player.

A guest who cannot come does not move. A guest still walking to their door counts as not inside, so they go in as planned.

An **urgent** call is refused only when the guest is knocked out or hidden by a mapping. It takes them wherever they are: walking to the door (they do not go in), inside, on an earlier call, or with needs suspended by a script (a `to` call resumes them). A hold a mapping had saved stays saved through either kind of urgent call, so a reload holds them again.

**Urgent with no `to`** (an alarm, a finale): the guest is put in the hall by the door at once, with no walk through it, and their needs are **suspended** until a mapping resumes them:

```jsonc
{ "eventPattern": "hall_all_clear", "cooldown": 0, "needs": "resume" }   // on that NPC
```

That hold is **not saved**. After a reload the guest is back at their usual spot with needs running, so a mission that still wants them held must do it again from a mapping: send the `call_out` again once they are inside, or set `"needs": "suspend"` on the NPC from its own saved global. Urgent with a `to` skips the 2 s delay and holds nothing.

#### Knocking

With `gate.knock`, a tap on the shut door offers **Knock** on the lock screen it opens (lockpicking, PIN, password), or on the refusal toast when there is no screen. A press sends `door_knocked:<roomId>` then `call_out:<owner>` with `{ source: 'knock' }` (default place and time). The owner is the first `openFor` guest inside, else the first listed. One knock per door every 10 s.

#### Events

| Event | Data | When |
|---|---|---|
| `npc_entered_own_room:<id>` | `npcId, roomId` | The guest starts going in. |
| `npc_left_own_room:<id>` | `npcId, roomId, how` | They are out. `how`: `walked`, `room_opened`, `shown`, `instant`, `called` (urgent). |
| `call_out_answered:<id>` | `npcId, roomId, urgent` | The call was taken. Not urgent: emitted only as they step out of the door, never while they wait for the player to step back. |
| `own_room_blocked:<id>` | `npcId, roomId` | A guest walking out on a call was kept blocked by the player for 1.5 s; once per trip, for a bark. |
| `call_out_no_answer:<id>` | `npcId, roomId, reason` | Nothing moved. |
| `door_knocked:<roomId>` | `roomId, npcId` | The player knocked. |
| `npc_visit_done:<id>` / `npc_visit_dropped:<id>` | see 3.4 | The called guest's stay ended, or they could not get there within the visit's time limit. A call has `data.callOut`. |

Reasons: `not_inside` (not in the room, or still walking to it; `roomId` may be null), `ko`, `chat` (in a conversation), `held` (hidden by a mapping, or needs suspended by the story). A second call to a guest who has answered, or a knock while they are still walking out, emits neither event.

A knock always says something: "You knock." on the press, then "No answer." if nobody is coming, unless an `eventMappings` entry handles `call_out_no_answer:<id>`, which then owns that line. A knock while the owner is still walking up to the door says nothing more: they go in. Only an `eventMappings` entry that would run now (its condition, `onceOnly` and cooldown) replaces "No answer.". A knocked-for guest comes out only once the player is two tiles (64 px) from the doorway's outer middle and off the straight line they will walk; until then the player is told "Step back from the door." (again at most every 8 s). After 30 s, not counting open screens and conversations, the knock lapses and a new one works. With no floor tile to walk to, they stay in: "No answer.". A player who walks into their way afterwards stops them; after 1.5 s (at once in the doorway) they take the first of: a route round the player, a step back or aside and a new try (twice at most), back inside with the door shut and the trip put off for 15 s if they are within 1.5 tiles of their doorway, else the trip ends. They never head within 40 px of the player. A knock while they step out by themselves joins that exit: nothing more is said and they make no second trip. A guest called by a mission (no knock) kept in by the player standing in the doorway waits without a notice; one whose doorstep the player is standing on goes to the nearest free cell. A mission should still answer both outcomes of a `call_out` sent from its own mappings.

#### Limits

- The door opens only for a guest within 2.5 tiles of the middle of its doorway. One who never gets that close stays out (`not_at_door`).
- A `to` object in a room that is not loaded has no fallback: the visit times out and is dropped. A `{ room, x, y }` in an unloaded room falls back to the doorstep.
- One thing is saved: that a guest is inside (global `own_room_in_<id>`). After a reload they are inside again behind the shut door, for a full stay (the time left is not saved), and `npc_entered_own_room` is not sent again. A saved story hold, a mapping that hides them or a knockout drops it and they stay where the reload put them.
- To have a guest speak when the player opens the room with them inside, map `npc_left_own_room:<id>` with `"condition": "data.how === 'room_opened'"` and a `bark`. The engine adds no line of its own.

Demo: `scenarios/test_own_rooms` ("Calling a guest out" in its README).

### 5.16 Calling somebody away (`needs.called_away`, `systems/call-away.js`)

The player gets somebody to leave their desk for a while, by phone, by email or by asking them. The person needs `needsHome` and a need called `called_away`, which sits full. A call empties it and the needs system walks them to whatever satisfies it. Demo: `scenarios/test_call_away`.

**The person.**

```json
"needsHome": "carol_pc",
"needsSpeed": 90,
"needsKnownRooms": { "server_room": ["called_away"] },
"needs": {
  "called_away": { "initial": 100, "jitterPct": 0, "decayPerMin": 0.01, "urgentAt": 50 }
},
"awayTiming": { "warnLeadSeconds": 10 },
"habits": { "locksScreen": "never" }
```

**The place they go**, in their home room or one door from it (here, `server_room` next to the office):

```json
{ "type": "servers", "id": "call_point", "name": "Test rack", "takeable": false,
  "position": { "x": 4, "y": 4 },
  "affordance": { "satisfies": "called_away", "restores": 100, "useSeconds": 60, "capacity": 2 } }
```

A source outside the home room also needs that room listed in the person's `needsKnownRooms` for `called_away` (5.11), whether or not its door is open.

**Events.** `call_away:<npcId>` asks them to go (`window.callAway.request(npcId, { via })` does the same). `via` is yours to choose and comes back on every answer.

| Event out | `reason` | Meaning |
|---|---|---|
| `call_away_started:<npcId>` | null | They have left their desk |
| `call_away_busy:<npcId>` | `busy` | Can't leave |
| | `no_route` | No way to the place |
| | `turned_back` | Stopped on the way, after `started` (before it the reason is `no_route`) |
| | `already_away` | Already on a call-away trip |
| `call_away_silent:<npcId>` | `no_answer` | Knocked out, gone or hostile |
| `call_away_back:<npcId>` | null | At their desk again |

Each carries `{ npcId, via, reason }`, and `started` adds `roomId`. A request that doesn't lead to a trip gets one `busy` or `silent`. Somebody knocked out, hidden or turned hostile after `started` sends nothing more. Somebody who can't go just yet (in a conversation, off screen) is waited for, up to 20 s, not counting time the player spends talking to them. A request made meanwhile joins the wait: if they go, nothing more is said; if not, each waiting email gets its own `busy` mail and the event is raised under the first `via` (and under any other phone or talk `via` that joined). Nothing is saved, so a reload drops trips and waiting requests.

`busy` and `no_route` share one fixed "can't come" line per person. `turned_back`, `already_away` and `silent` have their own. A line never differs by what a person is hiding or by the deal, so it never hints at anything. Somebody turned back has already said they were off, so they say it themselves, by either route, and the other `busy` mappings leave it out.

**Phone route.** The phone contact's ink adds 1 to a counter (`~ call_carol_count = call_carol_count + 1`), and its mappings raise the call and send the answers. Declare the counter in `globalVariables`.

```json
{ "eventPattern": "global_variable_changed:call_carol_count", "cooldown": 0,
  "emitEvent": "call_away:careless_carol", "emitEventData": { "via": "call" } },
{ "eventPattern": "call_away_busy:careless_carol", "cooldown": 0,
  "condition": "data.via !== 'chat' && data.reason !== 'already_away' && data.reason !== 'turned_back'",
  "sendTimedMessage": { "message": "Carol can't get away just now.", "delay": 0, "overMinigame": true, "urgent": true } },
{ "eventPattern": "call_away_busy:careless_carol", "cooldown": 0,
  "condition": "data.via !== 'chat' && data.reason === 'already_away'",
  "sendTimedMessage": { "message": "Carol is already out.", "delay": 0, "overMinigame": true, "urgent": true } },
{ "eventPattern": "call_away_silent:careless_carol", "cooldown": 0,
  "condition": "data.via !== 'chat'",
  "sendTimedMessage": { "message": "No answer from Carol.", "delay": 0, "overMinigame": true, "urgent": true } }
```

**Conversation route.** The person's own ink adds 1 to a second counter and closes (`I'll see if I can get away. #exit_conversation`). Their own mappings raise the call and bark the answers.

```json
{ "eventPattern": "global_variable_changed:chat_carol_count", "cooldown": 0,
  "emitEvent": "call_away:careless_carol", "emitEventData": { "via": "chat" } },
{ "eventPattern": "call_away_busy:careless_carol", "cooldown": 0,
  "condition": "data.via === 'chat' && data.reason !== 'already_away' && data.reason !== 'turned_back'",
  "bark": "I can't get away just now.", "overMinigame": true },
{ "eventPattern": "call_away_busy:careless_carol", "cooldown": 0,
  "condition": "data.via === 'chat' && data.reason === 'already_away'",
  "bark": "I'm already on that.", "overMinigame": true }
```

A reply said in the talk itself comes before the outcome is known, so it must also fit somebody who is already out ("Let me see.").

If what the player puts down to draw people away can be seen by nobody where it lies, say so on screen at once (`magnet_placed:<id>`, by `data.roomId`).

**Email route.** No mapping raises it. Mark an ask template and give each target offered it the line to send back:

```json
"templates": { "ask_come_to_server_room": { "part": "ask", "callAway": true, "text": "..." } },
"phishTargets": [ { "id": "carol_mail", "inRoom": "careless_carol",
  "templateSets": { "ask": ["ask_come_to_server_room"] },
  "replies": { "landed": "Thanks, got it.",
    "byChoice": { "ask_come_to_server_room": "I've seen your message. Let me see." },
    "busy": "Sorry, I can't manage that just now." } } ]
```

- The first reply is sent before they know whether they can go, so the marked ask's `replies.byChoice` line must not promise to come.
- The send-result banner reads "It landed. They believed you."; a `sentLine` still replaces it.
- A marked ask needs no link. A link attached anyway is judged as usual.
- A send that lands sets no `outcome.setGlobal`, foothold or landed count, and the composer's result is `called_away`. The trip starts when their reply is due, with `via` `email`. An unopened or refused send starts nothing.
- If they can't go (any `call_away_busy` reason), they email `replies.busy` back, once per send. Write one line that fits every reason, including already being out (there is no separate "already away" mail). Knocked out, gone or hostile: no second mail.
- `call_away_busy:<npcId>` still fires with `via: "email"`. To keep a spoken or phone line to the other routes, add `data.via !== 'email'` to its condition (the phone example's `data.via !== 'chat'` lets email through).
- A character target's email ink declares `VAR email_call_away = false` and branches on it before `email_landed`, which is also true.
- Name the place in the ask's text, and give targets who walk to different rooms their own asks.
- Mythos never offers a marked ask, and writes no mail to somebody whose asks are all marked.

**Turned back**, phone and conversation routes (the person's own mapping):

```json
{ "eventPattern": "call_away_busy:careless_carol", "cooldown": 0,
  "condition": "data.reason === 'turned_back'",
  "bark": "I've had to turn back.", "overMinigame": true }
```

**What the validator checks** (`check_call_away` in `scripts/validate_npc_needs.rb`; for email, `target_call_away` in `scripts/validate_social/mail.rb`):

- Errors: no `needsHome`; the only source is their own `needsHome`; no source in the home room or one door from it (a listed room one door from the start room also passes, 5.11); the source's room is missing from `needsKnownRooms`; a screen habit that differs from game to game (use `habits.locksScreen` `never` or `always`); no mapping on `call_away_busy:<npcId>`.
- Warnings: the need block differs from the one above; no `awayTiming.warnLeadSeconds`; a stay (`useSeconds`) outside 60 to 90 s; never locks but the PC's policy has `autoLockMin: 0`; no mapping on `call_away_silent:<npcId>`; a magnet that holds people as long as the shortest call-away stay, or longer.
- Email errors: a target offered a marked ask with no `replies.busy`, no `inRoom`, an `inRoom` person without `needs.called_away`, `serverJudge`, or a character whose email ink never reads `email_call_away`; `callAway` on a template that isn't an ask.
- Email warnings: one marked ask shared by targets who walk to different rooms; a target without a `character` with no `replies.byChoice` line for a marked ask.


## 6. General drop action (exists)

- An inventory item with `"droppable": true` is dropped when clicked in the
  inventory (branch in `handleObjectInteraction`, before consumables).
- It lands at the player's feet, snapped to a walkable cell, in
  `window.currentPlayerRoom`, as an ordinary takeable world object (the player can
  pick it up again) with its scenario `id` and `needsTag`.
- Emits `item_dropped:<itemId>` `{itemId, tag, roomId, x, y}`.
- **Hover label (2026-11-10).** A droppable item with a `name` and no `triggerOnInteract` shows
  "`<name>` (click to drop)" when the mouse is over it in the inventory (`inventoryHoverLabel`,
  `systems/inventory.js`). A touch screen has no hover, so a task title or the item's own
  `observations` should carry the instruction too.
- **Persistence (synced 2026-11-05):** the drop is saved as a room object (`update_room` `add_object`, `sourceType: 'player_drop'`, accepted only for a held `droppable` item, stored from the server's held copy) and the inventory entry is removed, so the world item and the emptied slot survive a reload. A player pickup removes it as any pickup does; an NPC consuming it removes the room object too. Earlier text, now out of date: client-side only. `removeFromInventory` does not tell the
  server, so after a reload an uncollected dropped item is back in the inventory,
  and an item an NPC used is also back (the server never heard of either). The
  scenario's globals (set from `item_dropped`/`npc_used`) persist and are what gate
  progress; mappings must be `onceOnly` so a second drop after reload does no harm.
  Server-side drop/consume sync is listed as optional work (15).
- A world-placed tagged item (not dropped, just `needsTag` in the room's objects)
  works the same way, including one revealed by `revealOnGlobal`.

What a dropped item *is* (a USB device, a QR card) and whether its target
"inserts" or "scans" it is scenario meaning; the engine only moves it and emits
events.

---

## 7. Events the system emits

| Event | Payload |
|---|---|
| `npc_need_urgent:<npcId>` | `{npcId, need, level}` |
| `npc_left_post:<npcId>` | `{npcId, need, targetId, expectedAwayMs, playerNearby, playerDistance}` (`need` null for an interest job; `expectedAwayMs` includes the queue wait, 5.7; `leftBehind: [itemIds]` when something was left, 3.3b) |
| `npc_returned_post:<npcId>` | `{npcId, playerNearby, playerDistance}` |
| `npc_caught_at_post:<npcId>` | `{npcId, objectId, playerDistance, inMinigame}` (5.3) |
| `npc_picked_up:<itemId>` | `{npcId, itemId, tag}` |
| `npc_used:<objectId>` | `{npcId, objectId, need, itemId, tag, payload, playerNearby}` |
| `npc_job_failed:<npcId>` | `{npcId, need, targetId, reason}` (`timeout`, `no_approach`, `no_beside_cell` (E8, 5.6)); `{npcId, need, targetId, itemId, reason: "item_gone"}` when the player took the item an NPC was fetching (slice 7) |
| `object_revealed:<slotId>` | `{producerId, npcId, objectId}` (a reveal slot shown by `revealOutput`, 3.3a); `{npcId, objectId, leftBehindBy}` for a left-behind item (3.3b) |
| `npc_left_item_gone:<npcId>` | `{npcId, itemId, playerNearby, playerDistance}` (back at the post, the item it left was taken, 3.3b) |
| `npc_placed:<itemId>` | `{npcId, itemId, targetId, roomId}` (a delivered slot set down, 3.3a) |
| `item_dropped:<itemId>` | `{itemId, tag, roomId, x, y}` (drop action) |
| `npc_arrived:<npcId>` | existing, now plus `owner` (`'needs'` or undefined) |
| `npc_use_failed:<npcId>` | `{npcId, objectId, need, missing: [{id, why}], station}` (a judged use failed, 5.9) |
| `npc_use_refused:<objectId>` | `{npcId, objectId, itemId, tag, usbClass}` (a USB policy refused a carried device) |
| `npc_used_phone:<npcId>` | `{npcId, need, playerNearby, playerDistance}` (a `self` job, the phone, completed, 5.10) |
| `npc_posted:<npcId>` | `{npcId, postId, index, site, person}` (from `social-feed.js`, not the needs system: the server revealed the NPC's next feed post) |
| `npc_checked:<objectId>` | `{npcId, objectId, data}` (a check visit reached the broken thing, 5.9) |
| `npc_visit_done:<npcId>` / `npc_visit_dropped:<npcId>` | `{npcId, kind, at, data}` (5.9) |
| `npc_opened_room:<npcId>` | `{npcId, roomId, need, why: 'opened'}` (this NPC's own open opened a closed room's door; not for `already_open` or `player_opened`; 5.11) |
| `npc_frustration_changed:<npcId>` | `{npcId, level, previous, tell}` (the server's answer moved the level, 5.9) |
| `npc_mutter:<npcId>` | `{npcId, topic, line, picture}` (a mutter was shown through `mutter()`: a workaround's start line, 5.9; heard or not) |
| `npc_workaround_due:<npcId>` | `{npcId, run, level}`, plus `restored: true` for a hand-over from GET /scenario's `pending` (5.9) |
| `npc_workaround:<npcId>` | `{npcId, index, do, phase}`; `phase` is `started`, `done`, `dropped` or `ended` (with `reason`: `refused` after a 403, `gave_up` after six tries) (`systems/npc-workarounds.js`) |
| `object_spoiled:<objectId>` | `{objectId, by}`; `by` is `player` or `script` (5.13). Not repeated after a reload |
| `object_spoil_tried:<objectId>` | `{objectId, npcId}` (an NPC found it spoiled) |
| `object_mending:<objectId>` | `{objectId, npcId}` (a mender arrived) |
| `object_mended:<objectId>` | `{objectId, by}`; `by` is an NPC id, `player` or `script` |
| `door_propped:<roomId>` | `{roomId, npcId}` (a `prop_door` workaround is done and the room is open) |

`npc_used` details:
- `need`: the need satisfied, or `null` for an interest (carry) use.
- `itemId`, `tag`: the carried item, or `null`.
- `payload`: structured clone of the NPC's `usePayload` (or `null`). Listeners
  cannot mutate the NPC's copy.
- `playerDistance`: px between NPC and player at use time (rounded), or `null`.
- `playerNearby` (prov., implemented): `true` when the player is in the
  NPC's room within 3 tiles (96 px) with a clear line (`canSeePlayerToFace`).
  A mapping reads it as `data.playerNearby === true` (a bare `playerNearby` is not resolved by `safeEvaluateCondition`). Lets a scenario condition on "the player was right there when the NPC used it",
  which the tailgating beat needs (12.3).

`npc_left_post` details:
- `expectedAwayMs`: straight-line walk out and back at the NPC's needs speed (via the
  item for a carry) plus the target's `useSeconds` (default 20). A lower bound: paths
  round furniture and a wait for a busy target make the real absence longer.
- `playerNearby`, `playerDistance`: as for `npc_used`, at the moment of leaving (also on
  `npc_returned_post`, at arrival).

- `npc_chatted:<objectId>` `{ speakerId, partnerId, topic, lineId, line, objectId, overheard,
  playerDistance }` for each chat line (slice 8). `overheard`: the player within `overhearRadius`
  (default 160 px; set on the object's affordance or the pool) in the same room with a clear line.
- `npc_overheard:<speakerId>` with the same payload, only when `overheard` is true.
- Slice 15: `npc_chatted` also carries `picture` (an icon name, with `line: null`) for picture chat
  and `exchange` (the knot) for an exchange line. `npc_exchange_heard:<knot>` `{ knot, ownerId, npcIds,
  objectId }` fires once per game (global `heard_<knot>`), with the global, at the first line of an
  exchange the player overheard, whether it is later played to the end or cut (5.6a, E9). It does
  not fire again after a reload.
  An exchange played to the end with no line overheard fires nothing (decision log `exchange_unheard`).
- `npc_job_failed:<npcId>` gains `reason: "no_beside_cell"` (E8, 5.6): a second user of a shared
  object found no reachable side cell.
- `npc_turned_back:<npcId>` `{ npcId, need, targetId, reason, avoidedId?, playerNearby, playerDistance }`
  when an NPC gives up a source it was walking to or queued for (5.8).
- `npc_need_parked:<npcId>` `{ npcId, need, reason, targetId, avoidedId?, untilMs }` when a need parks (5.8).
- `npc_queued:<objectId>` `{ npcId, objectId, need, place, playerNearby, playerDistance }` when an
  NPC joins a queue (slice 10); `place` is 1 for the front. Queue chat lines are `npc_chatted:<objectId>`.
- `npc_avoided:<npcId>` `{ npcId, avoidedId, objectId }` when `npcId` was refused a shared object
  because of an avoidance (either way); once per pair and object until the NPC next starts a job.

**Workstation events** (`systems/workstation-state.js`, for an object with `workstation: true`
and an owner; the screen rule is `ACCESS_MODEL_PLAN.md` 5.4):

| Event | Payload |
|---|---|
| `workstation_owner_left:<objectId>` | `{objectId, ownerId, screenLocked, reason}` (`reason`: `needs`, or `ko` for a knock-out) |
| `workstation_owner_returned:<objectId>` | `{objectId, ownerId, wasLocked}` |
| `workstation_auto_locked:<objectId>` | `{objectId, ownerId}` |

`wasLocked` (2026-11-10) is the screen's state just before the return cleared it, so a mapping can
tell "came back and typed a password to unlock" from "came back to an open screen":
`"condition": "data.wasLocked === true"`. A station whose room loaded after its owner left is
rolled before the field is read, so it does not depend on whether anything asked first.
`window.workstationState.isLocked(objectId)` answers "owner away and screen locked" without
emitting anything. These three events also drive the locked-screen look and the lock and unlock
sounds (`systems/screen-states.js`): a workstation whose sprite key has a `<key>_locked` texture
(today `"sprite": "pc_desktop"`, locked look `pc_desktop_locked`) shows the padlock while its owner
is away with the screen locked and the player holds no password session there; any other base
keeps its picture and still gets the sounds. See `README_scenario_design.md`, "Workstation
screens".

A mapping for the catch, e.g. a bark or a conversation:

```jsonc
{ "eventPattern": "npc_caught_at_post:tom", "cooldown": 30000,
  "bark": "Er, that's my desk. Can I help you?" }
```

`inMinigame: true` means the player had the owner's PC (or other home object) open; the
engine does not close it. A mapping can.

The decision log never contains payload contents (only `payloadPresent`).

---

## 8. Composition with scripts

1. Any `goToAndStay` without `owner:'needs'` (a `patrolOverride`, the
   conversation walk-home in `npc-manager.js`, anything else) calls
   `npcNeedsSystem.onExternalMove`: the job is dropped (carried item back on the
   floor), needs are suspended. The NPC stays where the script leaves it.
2. `"needs": "resume"` walks it home and re-enables selection. `"suspend"` stops
   it without moving. `"suspend_at_post"` stops it at its post: at once when it is
   there; away, the job is dropped and it walks home starting nothing on the way (no
   job, visit or phone answer), and stops on arrival (or where a stuck walk home
   finally gives up). A chat or knock-out on the way delays the arrival, it does not
   cancel the hold. The hold is saved when asked for (`needs_hold_<id>`), so a reload
   holds the NPC where it spawns. Already suspended by something else, it stays where
   it is, held and saved. `"resume"` ends a pending hold too (the NPC carries on
   home and may choose again); a plain `"suspend"` while one is pending holds it
   where it stands. `{set:{…}}` sets levels. This is how a scenario nudges a beat
   while still letting it play out through the needs path (e.g. set `work` to 0 so
   the NPC goes and uses its PC at the next idle moment).
3. `patrolOverride.resume` is not needed: the needs loop issues its own moves.
4. Mappings on `npc_arrived:<id>` see needs arrivals too. A scenario that keeps an
   old `npc_arrived` beat on a needs NPC must condition on `owner`; better, move
   the beat to `npc_used:<objectId>`.

---

## 9. Determinism

- Per NPC RNG: `mulberry32(fnv1a32(seed + ':' + npcId))`, used only for `jitterPct`.
- Every other choice is an ordering: declaration order, distance then id, NPC id
  order for capacity claims. No `Math.random()` in the module.
- Decision log: `{t: tick, npc, ev, need?, tag?, target?, item?, level?}`, ring
  buffer of 2000, `npcNeedsSystem.getLog()`. Events: `registered urgent job_start
  picked_up using used returned_post job_failed job_aborted frozen unfrozen
  suspended resumed level_set blocked unblocked hold_pending job_held`.
- **Manual clock** (`new NPCNeedsSystem(world, {manualClock:true})` / test
  bridge): the clock moves only through `step(ms)`; with a world whose moves
  complete at once the log is byte-identical for a seed (node tests do this).
- **Live:** the sequence `(npc, ev, need/tag, target, item)` repeats for the same
  seed and player actions; tick numbers can drift a few ticks because walking time
  depends on frame timing and the player's body.
- **Test bridge** (implemented in `systems/test-bridge/index.js`; `ids()` and `log(sinceTick)` added): `window.__test.needs` =
  `{ setSeed(n) /* resets */, setManualClock(bool), step(ms), state(npcId), log(), set(npcId, need, level), overlay(on) }`,
  all JSON in/out. It controls the needs clock only; it never moves an NPC or
  triggers a use directly (the bridge's "real input" rule).

---

## 10. Reload

- Need levels reset to `initial` (same seeded jitter). No state sync.
- Reveal slots and left-behind items showing before the reload are filed on sight (3.3a, 3.3b):
  hidden, global false. Placed positions are client only and are not restored. `leaveCount`
  restarts at 0, so the left-behind rolls replay from the first leave.
- Dropped items: see section 6.
- Globals set by `onUse` and by scenario mappings persist as usual.
- Workstation globals (`<id>_owner_away`, `<id>_screen_locked`, `workstation-state.js`)
  are written false at install for every workstation in a room loaded at that point, and
  **by name for the rest** (2026-11-06): the bootstrap scenario carries no objects for
  unloaded rooms, so install also resets every saved `<id>_owner_away` whose
  `<id>_screen_locked` partner is in the globals too (`_publish` always writes the pair).
  This closes the gap where the lab's `staff_pc_2` (open plan, unloaded after a reload
  into the briefing room) read "walked off without locking" while Melanie sat at it. A lone
  `*_owner_away` global with no partner is not touched.
- A workstation found after its owner left (its room loaded late) is rolled when first asked
  about (`isLocked`, a click, or the owner's return), and that roll writes the same two globals
  (2026-11-10), so the dots and any text variant agree with the screen. An auto lock time already
  past at that moment locks the screen at once, with no event and no sound.
- The locked-screen look and its sounds (`systems/screen-states.js`) are silent on load: after a
  reload every owner is at their post, so every screen shows its base picture and nothing plays.
- The same two globals drive the workstation indicator dots in `lighting.js` (office life slice
  5, `OFFICE_LIFE_PLAN.md` 2.3): blue while locked, a breathing white dot while the owner is away
  and the screen open. Nothing is saved for them; after a reload they follow the reset globals.

---

## 11. Validator and schema (implemented 2026-11-05: `scripts/validate_npc_needs.rb`)

`scripts/scenario-schema.json` (insert as text; do not re-serialise the file, which
reformats ~10k lines): NPC `needs interests needsHome needsSpeed usePayload onUse`;
item `affordance needsTag droppable`; eventMapping `needs`; top level `npcNeedsSeed`.

`scripts/validate_scenario.rb`: add the same names to the known-field lists
(`known_npc_fields`, `known_item_fields`, `known_event_mapping_fields`,
`known_top_level`). Put the checks in a new `scripts/validate_npc_needs.rb`
(`require_relative`, like `validate_social.rb`) called from the common-issues list:

- **Reveal slots (slice 7):** errors for a slot without `revealOnGlobal`, an `outputOf` or
  `onUse.revealOutput` naming no object, a slot global shared with another object or used anywhere
  else, and a non-takeable readable `notes*` slot without `readDisplay: "gameDisplay"`; a warning
  for `onDeliver` on an object whose `accepts` reaches no slot's `needsTag`, and for a
  `revealOutput` producer with no slots; an info line per producer with its takeable beats.
  `validate_scenario.rb` skips its pinned-proximity warning for a slot and its producer, or two
  slots of one producer (they share the tray on purpose).
- **Left-behind items (slice 11):** errors for `leftBehindBy` naming no NPC or an NPC without
  `needsHome`, `leftBehindChance` not a number from 0 to 1, no `revealOnGlobal`, a shared or
  used-elsewhere global, both `outputOf` and `leftBehindBy`, and a non-takeable readable `notes*`
  item without `readDisplay: "gameDisplay"`; warnings for no `leftBehindChance` (never left),
  `leftBehindChance` without `leftBehindBy`, and an item in a room other than its owner's post;
  an info line per item saying whether it is a single beat (takeable) or repeats. Schema:
  `leftBehindBy`, `leftBehindChance`.
- **Errors:** bounds; a need with no object anywhere that `satisfies` it; an
  interest tag with no object that `accepts` it, or no item with that `needsTag`;
  `needsHome`/`onUse` naming a missing object; `needs`/`interests` together with
  `behavior.patrol.enabled: true`; `droppable` without `needsTag` (warning only).
- **Report per need:** `T1 = (initial − urgentAt)/decayPerMin` and
  `P = (min(100, urgentAt + restores) − urgentAt)/decayPerMin` minutes, using the
  nearest satisfying object's `restores`.
- **Warnings:** T1 > 5 min for a need of an NPC that has any `onUse` entry; an
  affordance or `accepts` target in a room other than the NPC's `needsHome` room
  ("may be unloaded when needed"; rooms load lazily and the system only sees
  loaded rooms); an affordance behind a `locked` room from the NPC's room; an
  interest whose `noticeRooms` excludes every room an item with that tag starts in
  (fine for droppable items: say "player must drop it in …").

---

## 12. Demo scenario: `lab_physical_pentest` mechanical wiring (as built)

The lab (`scenarios/lab_physical_pentest/scenario.json.erb`) drives all three
physical-pentest beats through the generic system. No beat uses a scripted
`patrolOverride` any more — each NPC moves because a need or interest wins the
selector (§5.2), and the scenario only listens to the events the system emits
(§7). Three rooms, east–west: `briefing_room` (Ruth + kit table), `open_plan`
(the beats), `secure_area` (debrief, behind the badge door). `npcNeedsSeed` is the
scenario name. `social.captures.revealSecret: true` and `se_captures: {}` make the
real capture store live (§13).

### 12.1 Beat 1 — hardware keylogger (per-NPC credential)

Dale idles at his desk and periodically steps away for coffee, both through needs:

```jsonc
"dale": {
  "needsHome": "staff_pc", "needsSpeed": 100,
  "needs": {
    "work":     { "decayPerMin": 15, "urgentAt": 50, "initial": 65 },
    "caffeine": { "decayPerMin": 25, "urgentAt": 50, "initial": 100, "maxUnmetMin": 6 }
  },
  "usePayload": { "address": "d.ferreira", "secret": "Calderbank#Spring26", "host": "CM-RECEP-01" }
}
```

- `staff_pc` has `affordance { satisfies: "work", restores: 60, useSeconds: 8, useFrom:{dx:0,dy:1} }`.
  Dale's `work` need makes him sit and "log in" (a use of `staff_pc`) roughly once a
  minute; each use emits `npc_used:staff_pc`.
- `coffee_station` (far corner, ~8 tiles away) has `affordance { satisfies:"caffeine", restores:70, useSeconds:45 }`.
  When `caffeine` goes urgent Dale walks over, dwells 45 s and walks back — the catchable
  window in which the player plants the keylogger on the empty desk.
- Planting is the committed `requiresItem`/`consumesItem` primitive on `staff_pc`
  (the player interaction path; the NPC's need-use never runs `triggerOnInteract`),
  which sets `kp_keylogger_planted` and reveals the `planted_keylogger` read object.
- The capture fires from Dale's own mapping, gated on the plant:

```jsonc
{ "eventPattern": "npc_used:staff_pc",
  "condition": "globalVars.kp_keylogger_planted === true", "onceOnly": true, "cooldown": 0,
  "addCapture": { "targetId":"dale", "roleLabel":"Calderbank Mutual — reception staff",
                  "kind":"credential", "note":"Recovered from an inline hardware keylogger (simulated)." },
  "setGlobal": { "kp_creds_captured": true } }
```

`addCapture` (§13) merges Dale's `usePayload` (which rides on the event as
`data.payload`) over the static template, so the captured credential —
`d.ferreira` / `Calderbank#Spring26` on `CM-RECEP-01` — comes from the NPC, not
from `staff_pc`. A use **before** the plant fails the condition and does **not**
consume the `onceOnly` (count only increments on a fire, npc-manager.js), so the
first post-plant login is the one that captures.

**As built now (2026-11-10; the names and the trigger above are the first build's).** The
receptionist is Chris Hampshire (`hampshire`) at Ledgerwell, and his sign-in details live in
`creds`, which the server keeps out of room data. The capture no longer rides `npc_used:staff_pc`.
`staff_pc` is a workstation that locks on every leave (`"locksScreenOnLeave": true`, sprite
`pc_desktop`, so it shows the padlock), and Chris's mapping listens for his return to the locked
screen:

```jsonc
{ "eventPattern": "workstation_owner_returned:staff_pc",
  "condition": "data.wasLocked === true && globalVars.kp_deviceA_set === true",
  "onceOnly": true, "cooldown": 0,
  "addCapture": { "targetId": "hampshire", "kind": "credential",
                  "address": "c.hampshire", "host": "LW-RECEP-01", "note": "..." },
  "setGlobal": { "kp_creds_captured": true }, "bark": "Right, password again." }
```

The event carries no `usePayload`, so the address and host are written in the mapping; the server
matches the address to his `creds` and serves the password through `/capture_secrets`. The plant is
still `requiresItem` with `consumesItem` on `staff_pc`, now with `requiresItemHintVariants` giving
one refusal hint per state (no kit, planted, planted and locked, captured), because every click
after the plant is a refusal. Such a plant cannot sit on a `lockType: "login"` PC, which returns
before `requiresItem` is read: a scenario that later signs in with the captured password puts the
plant on a separate object (`README_scenario_design.md`, "Item plants"). Melanie Pierce at the next
desk (`staff_pc_2`, a sign-in PC with `"locksScreenOnLeave": false`) is the open half of the
contrast: her session is claimed while she is away, on `workstation_accessed:staff_pc_2`. Chris's
`caffeine.initial` is 90 and hers 100, so he always leaves first.

### 12.2 Beat 2 — three dropped devices (one primitive, three payoffs)

Three droppable kit items, each a real inventory item with a distinct `needsTag`:

| Item | `needsTag` | Priya carries it to | `npc_used:usb_target_pc` payoff |
|---|---|---|---|
| `kit_badusb` (BadUSB) | `dev_badusb` | `usb_target_pc` | `kp_usb_foothold` → `grant_remote_session` timer gives the Remote Session opener (SE-lab pattern) |
| `kit_usb` (storage USB) | `dev_usb` | `usb_target_pc` | `kp_usb2_foothold` → reveals `usb_malware_note` (a simulated lure-file read) |
| `kit_qr` (QR card) | `dev_qr` | `usb_target_pc` | `addCapture` (Priya's `usePayload`, a phished credential) + `kp_qr_phished` |

Priya has only `interests` (no needs), so she holds still until a matching item is
present: `interests: { dev_badusb:{weight:3,noticeRooms:["open_plan"]}, dev_usb:{…}, dev_qr:{…} }`.
The player carries a device onto the floor and **drops** it (clicks it in the
inventory — the §6 drop action; the dropped world item keeps its `needsTag`).
Priya notices it, walks over, picks it up (carry job, §5.3), carries it to her PC
(`usb_target_pc` has `affordance { accepts:["dev_badusb","dev_usb","dev_qr"], useSeconds:6 }`,
which is also her `needsHome`) and uses it. The use emits `npc_used:usb_target_pc`
with the carried item's `tag`; three `onceOnly` mappings on Priya, each conditioned
on `data.tag === "dev_…"`, select the one payoff. `kp_usb_dropped` (the `drop_usb`
task) is set by `item_dropped:kit_*` mappings on Priya (loaded in `open_plan`).

**As built now (2026-11-10).** The finder is Sofia Lord (`lord`), the BadUSB is `kit_deviceB`
(tag `tag_deviceB`) and there is a fourth device, the charging cable (`dev_cable`). Only the
BadUSB's drop completes `drop_usb` (one mapping on `item_dropped:kit_deviceB` in `open_plan`, which
also sets `kp_usb_dropped`); the other devices still earn their own findings on use. Her interest
covers the whole room and an interest has no notice distance, so the texts say "anywhere on the
open-plan floor". She speaks when she picks the BadUSB up (`npc_picked_up:kit_deviceB`) and when
she plugs it in.

### 12.3 Beat 3 — tailgating (hi-vis + parcel)

`secure_area` stays a real access barrier: `lockType:"key"`, `requires:"cm_records_badge"`,
and **no item opens it** (the validator warns; that is the taught point). The
disguise is two carried/worn kit items whose `onPickup.setVariable` sets globals:
`kit_hivis` → `has_hivis`, `kit_parcel` → `has_parcel` (the old `kit_lanyard` →
`has_lanyard` is kept as optional cover).

**As built now (corrected 2026-11-06; the earlier `rounds` need is gone).** Len has no
needs block. He walks a multi-room `behavior.patrol.route` (`waypointMode: "sequential"`,
`pauseForPlayer: false`): a dwell in `open_plan`, then a waypoint beside the records door
with the route action `{ "unlockRoom": "secure_area", "useObject": "badge_reader" }`, then
two points inside `secure_area`, and back. The route action faces the reader and opens
the door through Len's `unlockDoor` mapping (a mapping on `len_never_fires` that must stay:
the client and server both check for it before an NPC may unlock a room). The door gate
emits `door_gate_opened` / `door_gate_closed`, which the scenario maps to the global
`len_at_door`; `room_entered:secure_area` while `len_at_door` is true sets
`kp_badge_tailgated`. His `los.challengeOnSight` (`near: { door: "secure_area", radius: 64 }`,
skipped once `courier_ready` or `records_clone_held` is set) emits `player_in_view_near:len`,
which challenges the player at the door, or records the PIN capture when he is at the
keypad. The scenario file is the reference for the exact mappings.

**Len turns back at a barred gate (door-gates.js + npc-behavior.js, 2026-11-06).** The
records door is a gate (`openFor:["len"]`, `playerMayPassIf:"courier_ready"`). `_playerBarred`
keeps it shut, with no guard override, while an undisguised player's body centre is within
`openRadius` (56 px): staff don't badge through with a stranger at their shoulder. A shut gate
is a wall in the pathfinding grid, so a barred crossing used to trap Len on either side (his
route leg retried every 2 s for ever, his patrol stopped and `len_at_door` never re-fired).
Now, when a near `openFor` guard whose route leg wants him across the gate
(`NPCBehavior.wantsToCrossGate`: his route segment is in the gate's other room) has been held
for `GUARD_TURN_BACK_MS` (5 s), door-gates calls `turnBackFromGate`: he glances at the player,
resumes his route at the next segment in the room he stands in (Len inside records walks his
records loop again; Len on the floor walks back to his dwell point), and tries the door on his
next cycle. Event `door_gate_guard_turned_back` (`npcId`). A guard who only dwells beside the
gate is never timed. A guard physically in the doorway is never shut in, by the barred close or
by a forced `closeDoor`; a path merely planned through the door no longer holds it open past a
barred player. (Commit 1e6e6dbba's earlier fix opened the gate for him after 5 s instead, which
let an undisguised camper follow him in; replaced in 7721dcf50.)

**Gate hold, scope and known limit.** While a gate is held, an openFor guard or needs walker
waits at it (`heldGateAhead`), stands rather than glides when a replan fails near it
(`heldGateNear`), and `DoorGates._keepSides` puts back one who is put into or jumps across the
doorway (only when she was seen near it a moment ago and is still close; a placement elsewhere is
not undone; a placement, such as a teleport, from within 64 px of a held doorway across to its far
side, in line with it and within openRadius + 48 of the gate, is treated as a crossing and undone). Scripted walk-in/walk-out walkers (`npc-walk`, `_walk`) are excluded: they behave as
before the hold. Known limit: the no-path glide fix applies only near a held gate. Elsewhere a
failed replan still keeps the last velocity for the retry back-off (an NPC can drift through any
shut door that has no NPC collider); the general re-path fix is planned (BE0).

The PIN surf is unaffected: it needs the gate open (`len_at_door`) and the player within 64 px
of the door by sprite centre, in Len's view; the bar measures the body centre (about 31 px
lower) against 56 px, so the player can watch from just outside the bar. The badge-reader
fallback works from about 85 px. Live, game 671: passive surf fired with the body 57 px from
the gate; a camp at 46 px kept the gate shut for 122 s while Len turned back 7 times; with the
hi-vis on, his next crossing opened beside the player and `tailgate_in` completed (score 100).

**As built now (2026-11-10).** The scenario file is the reference; what changed from the text
above:

- **The credit needs the cover.** `tailgate_in` is a `manual` task. It completes, with
  `kp_badge_tailgated`, on `room_entered:secure_area` while `len_at_door` and `courier_ready` are
  both true, or, with `kp_records_cloned`, on `door_gate_player_opened`. An entry with no hi-vis
  and no clone earns nothing, Len's challenge recurs (at most every 20 s, only while the gate is
  open for him) and Ruth's debrief sends the player back out.
- **`len_at_door`** is set and cleared with `"cooldown": 0` and reset to false on `game_loaded`,
  because the global is saved while the gate is rebuilt shut.
- **The PIN is read from the ledger shelves**, not from Len's sight event: a click on
  `ledger_shelves` (about 100 px from the door, outside the gate's radius and his 64 px challenge
  circle) emits `player_watched_reader`, credited while `len_at_door` is true and `courier_ready`
  is false.
- **The gate's `openRadius` is 72** (default 56), so Len, who ends his loop inside records about
  62 px from the door, is always in reach of it.
- **Guard recovery (door-gates.js, npc-behavior.js).** A guard held at his shut gate by a barred
  player for `GUARD_TURN_BACK_MS` (5 s) turns back and tries again next cycle (12.3 above; there
  is no priority open). When the gate does open it tells its guards (`gateOpened`), so a waiting
  path request lands at once; and a routed guard whose next leg is unreachable walks to the spot
  in front of his own shut gate (`approachPoint`). So a player standing at the door, or pushing
  Len along the wall, cannot stop his patrol for good.
- **A click on a gate door** is `granted` (a held clone), `pass` (open to the player: nothing
  shown) or `denied` (the refusal with the door's hint) (`DoorGates.clickOutcome`).

### 12.4 Capture view

An `open_plan` `page-builder` object (`captures_terminal`, `minigameData:{ view:"captures" }`)
opens the read-only captures list, which reads `se_captures` and reveals the secret
because `social.captures.revealSecret` is true. The keylogger (Dale) and QR (Priya)
credentials show there as role-labelled rows.

## 13. Cyber Security hook contract (as built)

The generic system stays cyber-neutral; all device/credential meaning is scenario
data plus one small, reusable capture hook. Nothing below reads an object's content:
an object only advertises an `affordance` and (for items) a `needsTag`.

### 13.1 Per-NPC secrets ride on `usePayload`

An NPC's `usePayload` is opaque to the engine (§1 rule 7, §7). A structured clone of
it rides on every `npc_used:<objectId>` that NPC emits, as `data.payload`. So the
same object (`staff_pc`, `usb_target_pc`) yields a different credential depending on
which NPC used it — the secret lives on the NPC, never on the object. Mapping
conditions read event data as `data.<key> === <literal>` (a bare key is not resolved
by `safeEvaluateCondition`); the lab uses `data.tag === "dev_badusb"` and
`data.playerNearby === true`.

### 13.2 The `add_capture` hook

A new reusable action writes the SE/physical capture store (`se_captures`), reusing
`captures.js` (`makeCaptureEntry` + `mergeCapture`, first-capture-wins, the closed
key set that `state-sync.js` enforces):

- **`apply-actions.js`** — action `{ type:"add_capture", capture:{…} }` for the
  static-descriptor sources (timers, `triggerOnInteract`). It calls a module helper,
  `recordSECapture(input)`, also exposed as `window.recordSECapture`. `captures.js`
  is pulled in by a **lazy dynamic import** (not a static import), so the node
  harnesses that copy `apply-actions.js` need no new copy-list entry.
- **`npc-manager.js`** — a new eventMapping key `addCapture: { targetId, roleLabel,
  kind, host?, note?, … }`. When the mapping fires, the engine overlays the event's
  `data.payload` (the NPC's `usePayload`) onto this template and calls
  `window.recordSECapture`. This is how a credential is read from the NPC at
  `npc_used` time. No new static import is added to `npc-manager.js`.

`kind` is `"credential"` (address/secret) or `"foothold"` (host/note). The authored
secret is only ever shown when `social.captures.revealSecret` is true (§12.4,
`captures.js` `displaySecret`); an awareness build leaves it off and the view only
acknowledges that a sign-in was captured.

### 13.3 Footholds reuse existing primitives

Device payoffs are ordinary scenario wiring driven off `npc_used`/`setGlobal`:
a BadUSB foothold reuses the SE-lab `startOnGlobal` timer that gives a `type:"pc"`
Remote Session opener for a hidden `active:false` container; a storage-USB foothold
reveals a read object with `revealOnGlobal`. The generic drop+collect+use primitive
is identical for all three devices; only the mapped payoff differs.