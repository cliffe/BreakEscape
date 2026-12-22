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
| Nightshade | I took your silence at the locker for nerves, so I warned nobody. (Accused out loud as well: You let me empty that bag, and you named me to my face. So I told my people I was burned.) |
| Nightshade | ATHENA logs the archives door too. You read the audit, and I read your entry. So I emptied my go-bag and wiped the file off the stick. |
| Netherton | You made him put the bag back, so we have his passport and his ticket. He also had time to warn ENTROPY that he was burned. |
| Netherton | You let him empty that bag in front of you. / Triple agent: The passport went with him. Arrest: By the time we had him, he'd got rid of the passport. / ENTROPY doesn't know he's burned, though. Accused out loud: You also accused him out loud, so he had time to warn ENTROPY that he was burned. |
| Netherton | With ENTROPY warned, we'll have to check everything he gives us. |

Changed, voiced (Nightshade):

- "You put me on the floor of my own lab. I've had worse from people I liked less." → "You put me on the floor before you had a case. I've had worse from people I liked less."
- "You hit me in my own lab and walked away. I've been deciding ever since whether that was nerves or a message." → "You hit me and walked away. I've been deciding ever since whether that was nerves or a message."

Narration (new): the three clear-out lines in `ink/m08_nightshade_clearout.ink`, plus "Nightshade keeps his eyes on the reception desk and does not answer." and "He has nothing more to say."

Text only: the two locker choices, "[Step back.]", HaX's phone copies, two object variants, two observations, six credit entries.

## Not done

- Live proof (another agent held the browser), TTS, push.

## Fix round 1: ownership rule (written before the code)

**The record on screen owns the end of its phase.** A scene never writes `ns_move` while it walks its Nightshade out. It writes the target to `ns_next` ('locker' or 'done') and walks him out; `npc_left:<that record>` then copies it into `ns_move`. So the next record cannot appear until this one has gone.

- Applies to every lobby beat and to both clear-out chat endings.
- While `ns_next` names the next phase, nothing walks that record back in.
- Backstops, where no `npc_left` will come: KO or hostile moves to `done` at once (he stays where he is); `game_loaded` copies `ns_next` into `ns_move` (a walk-out saves him as gone).
- Direct writes of `done` stay where no walk can be doubled: the locker tidy (player two rooms away), naming during the locker phase, and the suite move. Any lobby or clear-out record still standing is hidden on the next entry to its room.
- A lobby beat also needs `ns_at_desk` (set on his arrival), and fires on whichever comes second: the player entering or him arriving.

## Fix round 1: outcomes (build review R1 and the live run)

| Finding | Outcome |
|---|---|
| L1 two Nightshades | Fixed by the ownership rule. Every lobby beat and both clear-out endings. |
| L4 overlap on the way to the locker | Fixed by the same rule. Because `locker` now comes later, the clear-out chat also opens on his arrival if the player got to the break room first (`ns_in_break_room`). |
| L3 / M2 beats at an empty desk | Fixed: beats and ATHENA's line need `ns_at_desk`, with arrival twins and a reload walk-in. The wait in the lobby is his walk plus 3 s (0.5 s for ATHENA). In the worst case the bench copy is still crossing (about 10 s, in view as he passes) before the walk-in starts. |
| M1 two Nightshades after a hostile reset | Fixed: both records hide on entry in `done`; a late `conversation_closed` cannot write "let". |
| M3 `ns_bench_walking` stuck | Fixed: cleared on `done` as well as on load. Unit tests for decisions A and B. |
| m1 HaX flash | Fixed with `hiddenIf`. |
| m2 closed without choosing | Unvoiced hint: "Nightshade empties the holdall into his coat and walks out." |
| m3 tidy test | Exact counts, 7 + 7. |
| m4 `test_ns_move` | No change: the demo has a working `hiddenIf` at HEAD; the two comments describe it. |
| m5 | Left. |
| L2 bench copy flash | Fixed: its `hiddenIf` reads `ns_bench_gone` (lobby, locker, or in the suite). |
| L5 walks east | Left. `walkOut` picks the cell out of view itself; steering it needs hand-picked lab tiles and a live check. |

Also: ATHENA's lines and "I know the way." now bark off a global change, because a bark whose own mapping writes a global it reads is dropped as stale. Ink routes r80 to r82 send the arrival and left events, and the m08 route runner emits the bare `room_entered`. `test_ns_move` keeps the old shape: it does not have the ownership rule.

Not live-proven.

## Fix round 2: outcomes (build review R2, four minors)

| Finding | Outcome |
|---|---|
| KO in the lobby, second Nightshade at the bench | Fixed: `ns_bench_gone` is not cleared on `done` when `nightshade_ko` is set. The hostile flag is left out, as the review advised. |
| Named in the locker phase with the chat never closed | Fixed: `nightshade_clearout` walks out on `done` when `clearout_met` is true and no walk-out is already under way. Appended last. |
| Lobby wait | Beat delay 3000 to 1500 ms; the bench copy's walk to the lobby has `speed: 150` (default 100). No new lines. Worst case is about 7 s of bench walk (the builder's 10 s scaled, not measured), then the walk-in from offscreen (not measured), then 1.5 s. |
| No test for a reload mid walk-in | Added. The walk stub now reports `already` for `arriveIfPresent`, starts `initiallyHidden` NPCs off screen, and the harness restores saved visibility on reload (it did not before). |

The KO and naming tests fail on the scenario as it was before this round. Not live-proven.
