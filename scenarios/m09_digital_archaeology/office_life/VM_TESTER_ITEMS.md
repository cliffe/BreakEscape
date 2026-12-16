# m09 real-VM tester items (three fixes)

Branch `fix/m09-vm-tester-items`. The tester finished 4/4 flags, score 100; none of these blocked.

## 1. Wipe race lost on an ordinary walk

Timer `beta_wipe` (`scenario.json.erb`, `timers`), started by `beta_wipe_started` (the `[Understood.]` tap on Tesseract's call), cancelled by `beta_uplink_cut`.

Walk, from the salvage cage drop terminal (where flag 4 is submitted) to the uplink lead in the server closet. Tile 32 px, `MOVEMENT_SPEED` 150 px/s (no run assumed). Room positions from `tools/eh_art/room_layout.mjs`.

| Leg | Approx. px |
|---|---|
| Terminal to the cage's south door | 260 |
| Tape room | 275 |
| Restricted stacks | 315 |
| Reading room (south-west door to east door) | 295 |
| Open stacks (640 wide, guard patrol) | 700 |
| Closet door to the lead | 72 |
| Total | about 1,900 |

Pure walking is about 13 s. With a tap per room, door transitions and room loads, 20 to 35 s. The 90 s limit was already 3 to 4 times that, so geometry alone does not explain the loss. The likely causes are the driver's per-step latency, a KO or a Tran/guard encounter on the route, or the player stopping to chat during the count. I could not prove which from the files.

Fix: `delayMs` 90000 to 120000. The 1.5x rule would give 40 to 60 s, but the evidence (a loss at 90 s) outweighs it, so I added margin instead of cutting. 120 s is still 4 to 6 times a clean walk, so the count stays on screen as pressure. No spoken or ink line gives the duration. Updated: `test/js/m09-s4-wipe-race.test.mjs`, `STORY_FACTS.md`, `CONTRACT.md`, `WALKTHROUGH_R1.md`.

## 2. Enrolment crate is lockpick-only

The binder in `enrolment_crate` carries the Tomb Beta enrolment site address and its `onRead` sets `tomb_beta_login_found`. HaX's flag-3 steer and the status rows point at it, and CONTRACT.md says flag 3 needs the cage, crate and binder. So the content matters, and a lockpick-only crate is a hole for players who do not pick.

Fix: a second diegetic way in. `beta_crate_key` (brass padlock key on a stencilled tag, `opens_lock` `beta_crate`, same `keyPins` as the crate lock) now sits in `director_safe` next to `tape_room_keycard`, so it is always collected before the tape room and cage. The crate lock is unchanged, so lockpicking still works. The server's `has_key_in_inventory?` accepts it because it is a scenario-declared item. New text: the key's `observations` line (not spoken).

## 3. Recruiter call late until re-entering the reading room

Rings (a) and (c) hang on room events only: (a) on exiting the cage, (c) on any `room_entered` with a 15 s delay. `ledger_read_heard` is set in HaX's thread, usually while the player stands outside the cage already. The cage exit and the room entry have both passed, so the call waited for the next room entry plus 15 s (the roughly 20 s the tester saw).

Fix: two mappings appended last to the Recruiter's list (`rec_maps`): `global_variable_changed:ledger_read_heard` (ring d) and `global_variable_changed:cage_opened` (ring e), each with the existing `ring_c` condition, 6 s delay, `onceOnly`. The delay waits out the open chat and re-checks the condition; whichever fires first sets `recruiter_call_started`, so the others find it set. `tools/check_mapping_index_drift.rb main`: 0 failures.

## Live-proof recipe (Haiku-drivable)

Seed with `tools/playtest/new-game.sh` for m09 with the flag globals set so the run starts after flags 1 and 2 (`flag1_submitted`, `flag2_submitted`), `cage_opened`, and the cage visited. Real tap-to-walk, close the browser between runs.

1. Recruiter: with those set, read the ledger from HaX's thread while standing in the reading room. Watch for the ring about 6 s after the chat closes, without leaving or re-entering a room. Also check the ring does not double when you then walk out of the cage.
2. Crate: seed `flag3` prerequisites, take `beta_crate_key` from `director_safe`, open `enrolment_crate` with no lockpick, read the binder, confirm `tomb_beta_login_found`. Then repeat on a fresh game with a lockpick and confirm that still opens it.
3. Race: seed through flag 4 and the call, tap `[Understood.]`, then walk from the drop terminal to the closet by real taps. Record the elapsed seconds on the HUD count when the lead is pulled. Expect 20 to 60 s used out of 120 s. Anything over 90 s used is a real finding to report with the cause (KO, Tran, chat).

## Live proof (Haiku driver, 16 Dec, server :3880, commit 3375d53a6a)

Record: `tmp/handover/missions/m09_vmtest/proof/` (session logs, drains, shots). Games: Recruiter 24630, crate (no lockpick dropped) 24637, crate with key 24639, race 24640, plus one id I did not drive (24638 is a peer's, not mine). Recruiter and crate ids are in `games.txt` in that folder.

1. Recruiter: PARTIAL PASS. In reading_room, HaX thread gave `ledger_read_heard` at 98193 ms (the ledger scene plays when the HaX thread is reopened, since the support hub routes to `ledger_read` once `flag2_submitted` is set). The HaX chat stayed open until 117413 ms (`conversation_closed`), and `recruiter_call_started` plus `recruiter_offer` fired at 118395 ms, about 1.0 s after the chat closed and 20 s after the read. The 20 s is my driver holding the chat open, not the mapping. Pass against "6 to 10 s after the read" is not shown. Not run: the cage-exit no-double check.
2. Crate: PASS for the key path, FAIL for the safe step. `director_safe` is a six-digit PIN keypad, which I did not solve, so the key was seeded with `--give beta_crate_key`. The crate (`lockType: key`) opened through the key minigame (`Key inserted successfully`, `item_unlocked` at 57543 ms), the Enrolment Binder came out of the contents, and reading it set `tomb_beta_login_found` at 84055 ms. The Lock Pick Kit stayed in the inventory (the drop action did not confirm), but the key minigame was used, not lockpicking. Not run: the fresh lockpick-only repeat.
3. Wipe race: NOT RUN. The race game (24640) starts in salvage_cage with flags 1 to 4 seeded, but no Tesseract call rang. The call starts from the HaX support-hub knot (ink line ~745, `tesseract_call_started`), and the flag 4 seed did not trigger it. I reached the HaX thread hub (choices: "Ledger or stacks first?", "She's shredding Series R?", "Something else.") and stopped there. Without the call there is no `[Understood.]` tap, so no timer figures.

Gotchas for the next driver: `scenario_grep` shows room ids as `room_m09_*` in validator output, but the engine ids are `reading_room`, `salvage_cage`, `tape_room`, `restricted_stacks`, `open_stacks`, `server_closet`, `sorensen_office`. The phone "Your Phone" opens the HaX thread by `clickText "Agent HaX"`, not the agent_0x99_handler key (that key is empty in m09). Canvas `clickCanvas` coordinates are offset from the screenshot by about (400, 327) in the crate minigame. The Recruiter chat did not end after about 16 choices; close it with `mg close` if it allows, and report that the session needed a fresh game.
