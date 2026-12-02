# Spike: the "draw them away" carry lever (EH_LODGE_PLAN §6.1, §5.3 conditions 9 to 11)

Status: **spike done, 2026-12-02.** Throwaway scenario `scenarios/test_spike_carry_lever/` (never tracked;
moved to `tmp/delete/test_spike_carry_lever-2026-12-02` at the end). Games 707, 719, 724-733, 741 (swap tool,
host `test_ko_countdown`, `--unlock-all`), keyless server on :3050, driven headless through `window.__test`
(`enterRoom`, `moveTo`, `moveToNear`, `inventoryAct(..., 'Drop here')`, `interact`, `minigame.choose`), with
an in-page recorder on the needs world's `emit`, the event dispatcher and `barkSystem.showBark`. Times are
needs-clock seconds; wall time matched to within 0.1 s in every run. Driver and raw JSON: scratch
`ded-spike-carry/` (not kept).

## Verdict

**The carry works, through a door, with three changes to the plan.** Two of the plan's lever details break it
outright on the shipped engine, and one plan promise (repeatable) is false:

1. **A trigger `where: { "itemId": "<lever item>" }` makes that item uncarriable.** The server reads every
   `itemId` key anywhere in the scenario as a lock reference (`LOCK_REFERENCE_KEYS`, `app/models/break_escape/game.rb:1495-1500`,
   walked by `collect_lock_references`, :1517-1533) and drops the item from the carry index (:1417, :1444).
   The carry POST then gets 422 (`carry_object!`, :1569-1578), the client undoes the pick-up and the NPC
   **loops forever**: walk, pick up, bark, "deliver", item back at the drop spot, again every 33 s, and
   `npc_returned_post` never fires (game 707). The plan's hand-over holding trigger (§6.1 item 2, §5.3
   condition 9) is exactly this shape.
2. **The hand-over copy (`revealOnGlobal`) is never server-carriable.** `carriable_object?` refuses any object
   with a `revealOnGlobal` key (`game.rb:1547`), but the client treats it as a plain item (its slot rule needs
   `outputOf` or `leftBehindChance` as well, `npc-needs.js:5624-5627`). Same 422 loop (game 728). The
   reveal itself is fine: the copy showed and Ravi started for it 0.25 s after the global turned true.
3. **A delivered item is consumed, not placed.** A plain carried item is `consumeHeld` at the `accepts`
   object (`npc-needs.js:4059`; server `consume_carried` 200, game 741). It is gone: the player cannot take it
   back off the table and use it again. Only reveal slots are placed (:4050-4058). §6.1 "Repeatable (n5)"
   and its `_npcPlacedBy` citation do not hold.

## Measured (one door each way; 10 x 10 rooms; item dropped about 4 tiles from the NPC, near the door; `accepts` object at the far wall of the next room)

| Run | Game | Drop → `npc_left_post` | → pickup (bark) | → at `accepts` | → delivered | → `npc_returned_post` | Away (left → returned) |
|---|---|---|---|---|---|---|---|
| carry 1 | 719 | 1.0 | 6.0 | 12.75 | 32.75 | 43.25 | **42.25** |
| carry 2 | 724 | 1.0 | 3.5 | 10.5 | 30.5 | 41.25 | **40.25** |
| carry 3 | 725 | 1.0 | 6.0 | 12.75 | 32.75 | 40.0 | **39.0** |
| shut door, then opened | 726 | 62.5 (0.25 s after the door opened) | 64.75 | 74.0 | 94.0 | 107.0 | **44.5** |
| `useSeconds: 4` on the `accepts` object | 741 | 1.0 | 5.25 | 15.25 | 19.25 | 29.5 | **28.5** |
| hand-over (copy), times from the global | 728 | 1.0 | 2.5 | 10.25 | 30.25 | never (422 loop) | — |

- **Against the 20 to 40 s band:** with the default 20 s dwell at the `accepts` object (the `accepts` object
  has no preset, and the carry "uses" it for the default 20 s) the absence is **39 to 42 s**, at or just over
  the top. The walking alone is 19 to 24 s. With `"useSeconds": 4` it is **28.5 s**, mid-band. So the dwell,
  not the distance, is the knob: set `useSeconds` on every `accepts` object (4 to 8 s) and the one-door band
  holds with room to spare.
- **`npc_left_post` fires about 1 s after the drop** (the 700 ms wind-up), when the NPC sets off for the
  item, not when it leaves the room. The pickup comes 2.5 to 5 s later, still in its own room.
- **The desk is reachable in the window, comfortably.** The player reached the PC 2 to 3 s after
  `npc_left_post` in every run, while the NPC was still walking to the item in the same room, and
  interacted with it. No `npc_caught_at_post` in any run: the engine checks for the player at the post only
  while the NPC is returning (or heading for its own post) and is back in its home room
  (`_checkCaught`, `npc-needs.js:3744-3756`, called at :1593, :1598, :3856). So the real exposure is the
  last few seconds of the return, and being seen at the desk while it walks out costs nothing.
- **The pickup bark fires every time**, at the pickup tick (`npc_picked_up:<id>` eventMapping, 0 to 0.1 s), in
  the NPC's voice; it shows **twice**, the second about 2.5 s later (every run). The cause of the second
  showing was not traced; check it before the barks are written (it reads as a repeat, not a reply).

## Failure modes seen

| Mode | What happened | Player sees |
|---|---|---|
| **Door never opened** (game 726) | Nothing for 60 s. The other room is not loaded until the player opens the connecting door (Gwen registered with the needs system only then), so the `accepts` object does not exist for the needs system and the item is not a candidate. The carry started 0.25 s after the player opened the door | Nothing: a silent lever. The validator already warns ("accepting object ... is in room 'foyer', not the NPC's home room; it may be unloaded when needed") |
| **Dropped outside the notice room** (game 727, dropped in the foyer) | Never seen in 45 s, as designed (`noticeRooms`) | Nothing |
| **Item not carriable on the server** (games 707, 728) | 422 on every pick-up; endless walk, bark and fake delivery; never returns | A repeating bark every 33 s and an NPC that never sits down |
| **Another NPC taking it** | Not seen: neither Kwame (same room, no interest) nor Gwen (the hand-over witness, no interest) touched it in any run. Only an NPC with the same `interests` tag would | — |
| **Blocked path** | Not seen with the door open; the player walking past the NPC to the desk did not stall the carry (runs 719, 724, 725), though it may explain the 3.5 to 6 s spread in pickup time | — |

## The plate (cakes)

| Run | Drop | Who came | Timing | Away from post |
|---|---|---|---|---|
| cakes 1 (729), cakes 2 (730) | office, about 3 tiles from Ravi's desk, at clock 10 s | Ravi and Kwame (both saw it, `npc_saw_magnet` at +0.25 s) | left post +1.0 s; eating +2.25 s (Ravi) and +3.25 s (Kwame); done +22.25 s and +23.25 s; back +23.0 s and +28.5 s | 22 s and 27.5 s, **inside the same room** |
| cakes 3 (733) | office, same spot, at clock 119.5 s (about minute 2) | Ravi and Kwame again | identical to runs 1 and 2 to the quarter second (left +1.0, eating +2.25 / +3.25, back +23.0 / +28.5) | 22 s and 27.5 s, same room |
| foyer (732) | foyer, at clock 11.5 s | Gwen only. Nobody in the office heard of it in 150 s (`npc_told` never fired) | left +1.0 s, back +23.0 s | 22 s |

The three office runs are identical to the tick (one seed; `decayPerMin` 0.5 barely moves `snack` in two minutes). One cake each lifted 58 to 73, out of
the 40 to 60 tempt band, so nobody came back in the 150 s watched. The drop hint (`magnet_placed`) fired
every time.

**What it means:** the plate draws by sight only within a room in practice, so it **does not empty a room**;
it moves people to the plate for about 20 s (the plate's `useSeconds`). If the plate is in the suspect's own
room, they are still in the room, a few tiles from their bag; if it is in the next room, only the people in
that room come. As a lever for "get them away from their desk" it works only when the plate goes in a room
next door that the suspect is in at the time, or by word, which did not happen in this layout (word needs a
teller back at its post within `newsRadius` of the listener).

## The exact config that worked

On the NPC (Ravi):

```json
"needsHome": "ravi_pc",
"needs": { "snack": { "urgentAt": 40, "initial": 58, "decayPerMin": 0.5 } },
"interests": { "av_clicker": { "weight": 3, "noticeRooms": ["office"] } },
"eventMappings": [
  { "eventPattern": "npc_picked_up:spike_clicker", "cooldown": 0, "bark": "Who left the clicker out? I'll put it away before it walks." }
]
```

The lever item (a start item here; a room prop works the same), plain prop type, no `where` on it anywhere:

```json
{ "type": "book1", "id": "spike_clicker", "name": "Slide clicker", "takeable": true, "droppable": true,
  "needsTag": "av_clicker", "observations": "..." }
```

The `accepts` object in the next room (no preset type, so nobody else uses it):

```json
{ "type": "filing_cabinet_steel1", "id": "av_cupboard", "name": "AV cupboard", "position": { "x": 1, "y": 3 },
  "takeable": false, "affordance": { "accepts": ["av_clicker"], "useSeconds": 4 } }
```

The plate: the plan's §6.1 item 3 block as written (start item, `snack` 15 / 20 s / capacity 2, magnet
`tempt` 20, `servings` 12, `perPerson` 2, `announce` pool, `newsRadius` 6; `*_servings` global at 12), with
one change: **the line "There's Welsh cakes going, if you're quick." is 43 characters and the validator
rejects it** (a bubble holds 40). "Welsh cakes going, if you're quick." passes.

## What the plan must change

1. **Hand-over holding trigger:** never `where: { "itemId": ... }`. Give each lever item its own sprite type
   and trigger on `item_picked_up:<that type>` with no `where` (works: game 728 set the holding global on a
   re-pick-up), or ask the engine to skip the `triggers` subtree in `collect_lock_references`. Note also the
   validator's DL16 warning on `once: false` pickup triggers, which §5.3 condition 9 asks for: expected, say so.
2. **Hand-over copy:** either an engine change (server `carriable_object?` refuses `revealOnGlobal` only for
   reveal slots, to match the client's `isSlot`), or cut the hand-over. Without one of the two it loops.
3. **Repeatable (n5):** false. A delivered item is consumed. Either each lever is one shot per item (say so to
   the player in the item's text and the handler's line), or the engine needs a "place on the `accepts`
   object" outcome for plain items.
4. **Band:** set `useSeconds` on every `accepts` object (4 to 8 s); with the default 20 s every carry sits at
   39 to 42 s. Re-word the play check: `npc_left_post` fires on setting off, about 1 s after the drop.
5. **Loading:** §3 "always-loaded neighbours" is not what the engine does: a room the player has not opened
   is not loaded, and a carry to it never starts. The lever only works once the player has opened the door
   between the two rooms; state it, and make each drop room's route to its `accepts` object one the player
   will already have walked (or give a hint when the item lies untouched).
6. **The plate:** treat it as a same-room draw of about 20 s, not a way to empty a room or desk. Its
   "nobody's coming" case also covers "the plate is in a room nobody is in", which `magnet_unreachable`
   does not report.
7. **Engine question (not for the plan to fix):** a 422 on a carry should cool the item for that NPC, not let
   it loop; and the pickup bark showing twice.
