# DELTA MEASURE R1: Owen at-post mug, and the Lisa and Niamh trips on the current base

Base: branch feat/m05-office-delta at c63a73bd64. Keyless server on :3872 (puma PID 448456, stopped). Mission m05_insider_trading. Prototype edits to scenario.json.erb are reverted (`git diff --stat` on it is empty). Games: 24495 (look at the room, no edits), 24496 (placement 1), 24497 (placement 2 and 10 min forced run), 24501 (natural sip, talk, clone, suspend, mug interaction; prototype in), 24505 (clean scenario, Task B). Raw output, screenshots and helper scripts: `tmp/handover/missions/m05_office/measure_r1/`.

## A. owen_mug (dirty_mugs1 on the desk, owner Owen)

Owen body centre (room px) (192,128), standing, never moves. His desk is zds_desk1 at room (120..198, 139..178), with a monitor, photo frame and phone (phone 172..190, depth -205). Desk art depth is -205.

| Item | Result |
|---|---|
| Placement 1 (game 24496) | position (5.70, 4.375, elevation 16): mug depth -213 is below the desk (-205), so it drew UNDER the desk and was invisible. Rejected. |
| Placement 2 = final (game 24497) | position (5.75, 4.406, elevation 32), sprite 15x14, top-left room (184,141). Depth -196.3 draws above desk and phone. 2 of 6 attempts. |
| Runtime sprite centre | room (191.5, 148) |
| useFrom | { dx 0.016, dy -0.625 } = (body - sprite)/32 |
| Approach (home) cell | room (196,132); 5.7 px from body centre (HOME_EPS 12): PASS |
| Branch | elevated item with useFrom: approachTarget returns null (npc-needs.js :270), so approachCell takes the useFrom branch (:6019 to :6022) |
| Picture | `place2_crop.png`: mug cluster sits on the desk's right end, on the surface, in front of the phone; it overhangs the desk edge by about 1 px and covers the phone's right side. Not floating. Owen stands just north of it. |

The only free desk surface is the right end (x 190..198), narrower than the 15 px sprite, so the mug overlaps the phone. Clear of the talk spot and of the RFID lean spot (open floor beside Owen, not on the desk).

Forced sips, game 24497, throttleFps(20), fixed steps on, thirst forced to 5 every 90 s (6 forces), 600 s real = 10.0 needs-min (the 1.00 ratio is from the m03 measurement, not re-measured here). 14 sips:
- Max drift from spawn 0.35 px (limit 2): PASS.
- npc_left_post never fired. Events seen: npc_need_urgent 7, npc_needs_leashed 14, npc_use_started:owen_mug 14, npc_used 14. atPost false for 0 samples. `returning` mode for 19 samples (about 4 s total), no walk.
- Pose key `npc-owen_gallagher-pose_drink-down`; each sip 3.8 to 4.0 s (useSeconds 4). Each forced 5 gave two sips back to back (5 to 35 to 65), about 4.6 s apart.
- Natural rhythm (45/4/35), game 24501, nothing forced: first npc_use_started at 163.0 s after page load (about 2.7 needs-min; need_urgent at 162.7 s). Drift 0.10 px.
- Talk opened mid-sip (game 24501, player beside him, `interact`): chat opens, Owen goes `frozen` and stays at post (0.11 px), faces the player, then after close sips again and finishes: PASS.
- RFID clone mid-sip: chat opened mid-sip, took the "lean over his log screen" choice, cloner opened, Save: saved_cards 1 ("Staff Badge - O. Gallagher"). After close Owen resumed, thirst 5 to 64.8, drift 0.17 px, no npc_left_post: PASS. (Number not recorded.)
- Suspend then resume mid-sip (control('suspend') 1.2 s into the sip, resume 3 s later): suspend aborts the sip (idle, at post); after resume he sips again (8 samples of 1 s with pose_drink: aborted half-sip plus a full one), then idle. Drift 0.20 px, no leave: PASS.
- dirty_mugs1 is not in DRINKABLE_CUPS (consumables.js :83 ff; the header says dirty mugs are not cups). Scenario data takeable false. Player `interact` opened the examine popup only; inventory count 5 before and after; hp 100.

Verdict: placement 2 passes every threshold. Caveat for the build: it needs elevation 32 (not 16) to draw above the desk; check `depth` against the neighbouring desk objects whenever it moves. The overlap with the phone is the cost of a 15 px mug on an 8 px free end.

## B. Re-measure on the current base (game 24505, clean scenario, throttleFps(20), player parked in break_room at (-45,-79))

Lisa Park (break_room home (-192,0), tea forced to 5):

| Trip | expectedAwayMs | Real away (leave to returned_post) | Min distance to Niamh / Thandiwe / Bernadette | Stop vs start cell |
|---|---|---|---|---|
| lisa1 | 13988 | 14.2 s | 77.4 / 112.7 / 74.7 px | 25.6 px short of post (-192,0) |
| lisa2 | 13653 | 14.0 s | 87.5 / 112.7 / 99.3 px | about 26 px (started at lisa1's stop; stops 2.1 px from that spot) |
| lisa3 | 13632 | 14.0 s | 89.2 / 113.6 / 101.4 px | about 27 px (stops 3.6 px from the same spot) |

Distances are the minimum over the whole trip, so walk-out clearance is at least that; no near-collision. Lisa stops about 26 px short of her home, matching November (22 to 32 px, limit 47): PASS, she parks at the same spot each time. Real away tracks the estimate within 0.6 s.

Niamh Doherty cooler trip (thirst forced to 5): left post, used `corridor_cooler` in main_corridor (npc_use_started at 6.7 s, npc_used at 21.7 s after the force; a second use_started at 18.4 s is the pair partner or a re-claim, not investigated), returned. expectedAwayMs 20472, real away 29.5 s. Returned 26.4 px from where she started (that start was about 6 px from home), under 47: PASS. Min distance to Thandiwe 24.1 px, to Bernadette 40.6 px during the trip, to Lisa 86.6 px.

## Not measured
- The needs-clock to real-time ratio under the throttle (taken from m03 MEASURE_R1, 1.00).
- Machine-count check (recipe 2) and a lights-off or night view of the mug.
- Niamh's second use_started event, and Niamh and Thandiwe walking out together.
- A screenshot of the RFID cloner was taken and deleted because it showed a card number (moved to `tmp/delete/m05_measure/`).

## Stops
None. No classifier denials.
