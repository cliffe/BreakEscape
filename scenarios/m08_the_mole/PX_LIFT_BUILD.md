# m08 PX lift: build note (slices 2 and 3, static checks of slice 4)

Plan: `PX_LIFT_PLAN.md`. Branch `design/mi3-m08-px-lift`. No live proof and no TTS yet.

## Built

- Slice 2 (`ba06b78f0e`): Nightshade walks from his bench to ATHENA's desk (`nightshade_lobby`, `ns_move`), with ATHENA's barks, the clock-known latch and the KO, hostile and named exits. Same A and B changes in `test_ns_move`.
- Slice 3 (`daf31b7fe0`): clear-out at locker 0x47 (`nightshade_clearout`, new ink), HaX steps out, phone copies, 15 s locker tidy, archive tip-off record, object variants, credits, confrontation and debrief branches.

## Decisions

- A, tidy after a reload: `ns_tidy_hold` is set on `game_loaded` and cleared on `room_entered` of any room but `main_lobby`. The lobby tidy mappings require it false. `previousRoom` could not be used: it is `''` after a reload and null on ordinary doorway crossings.
- B, two Nightshades: `ns_bench_walking` is set by the bench copy before its walkOut and cleared on `npc_left:agent_nightshade` or `game_loaded`. The lobby walk-ins wait for it, and `npc_left` walks him in. ATHENA's bark can still play a few seconds before he reaches the desk if the player runs there. Not live-proven.

## Departures from the plan

- `test_ns_move` used `ns_move !== ''` in `hiddenIf`, which the condition reader does not support, so it never hid. Both scenarios now use `globalVars.ns_move && globalVars.ns_move !== 'done'`. Any earlier live probe of hiddenIf in `test_ns_move` ran with it broken. `PROBE.md` is not updated.
- The "named while at the desk" beat moves `ns_move` to `done` on `npc_left:nightshade_lobby`, so no stale bark plays.
- One extra exit: `ns_move === 'lobby' && mole_identified && all_flags_submitted` goes straight to `done`, so the walk does not start when he is already in the suite.
- Two narration lines and two NPC observations added (below), to clear a silent-knot lint finding and describe the new records.
- Tests: the twelve new HaX mappings are appended, so the positional m08 tests were re-offset; the tidy test accepts `ns_move === 'locker'` in place of the tip-off term (plan, slice 2). Combat golden gained the new records and `test_ns_move` (additions only).

## Spoken lines

New, voiced:

| Speaker | Line |
|---|---|
| ATHENA | Agent, a courtesy notice. Your server-room entry has been read from a planning-access account. |
| ATHENA | Agent Nightshade, your access is suspended. Return to your desk. The Director will send for you. |
| Nightshade | I know the way. |
| Nightshade | Agent. Personal things. I'll be a minute. |
| Nightshade | As you like. |
| Nightshade | You made me put the bag back. So I told my people I was burned before I reached the lab. |
| Nightshade | You stood there and let me empty that bag. I took it for nerves, so I warned nobody. |
| Nightshade | ATHENA logs the archives door too. You read the audit, and I read your entry. So I emptied my go-bag and wiped the file off the stick. |
| Netherton | You made him put the bag back, so we have his passport and his ticket. He also had time to warn ENTROPY that he was burned. |
| Netherton | You let him empty that bag in front of you. The passport went with him. ENTROPY doesn't know he's burned, though. |
| Netherton | And he warned ENTROPY from the break room tonight. We'll have to check everything he gives us. |

Changed, voiced (Nightshade):

- "You put me on the floor of my own lab. I've had worse from people I liked less." → "You put me on the floor before you had a case. I've had worse from people I liked less."
- "You hit me in my own lab and walked away. I've been deciding ever since whether that was nerves or a message." → "You hit me and walked away. I've been deciding ever since whether that was nerves or a message."

Narration (new): the three clear-out lines in `ink/m08_nightshade_clearout.ink`, plus "Nightshade keeps his eyes on the reception desk and does not answer." and "He has nothing more to say."

Text only: the two locker choices, "[Step back.]", HaX's phone copies, two object variants, two observations, six credit entries.

## Not done

- Live proof (another agent held the browser), TTS, push.
