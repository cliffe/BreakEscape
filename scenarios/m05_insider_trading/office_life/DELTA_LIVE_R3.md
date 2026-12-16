# m05 office delta: live run R3 (Patricia and Halloran), NOT RUN

Driver: Haiku. Build: `feat/m05-office-delta`. No game was created for R3 (the R2 rerun used game 24600 only).
Server: keyless port 3874 (ruby PID 3295022), started for the rerun and now stopped. No R3 session was opened.

## Checks

- **R3a: NOT CHECKED.** Fresh game with `--unlock patricia_office` not created: the run stopped at the handover limit after the R2 rerun.
- **R3b: NOT CHECKED.** Fresh game with `--unlock research_lab` not created: same reason.
- **R3c: NOT CHECKED.** Fresh game with `--unlock patricia_office` not created: same reason.

## Handover

Run these three in fresh games, one at a time, per `DELTA_PROOF_RECIPE.md` "Run R3". Before R3a, read `qdc_staff_struck` (must be false). The R2 rerun shows the leash for Owen only; Patricia's and Halloran's leash checks are still open. The R2 rerun's chase finding (hostile Owen walking to the player inside his room) should be checked on Patricia's leash too.

## R3 rerun

Driver: Haiku (fresh agent). Server: keyless port 3876, ruby PID 3795512 (stop by PID at hand-back). Output: `tmp/handover/missions/m05_office_delta/runs_r3/` (games.txt, session logs, shots/r3a/). Game ids: see that folder's games.txt (R3a game 24615).

- **R3a: PASS.** Game 24615, `--unlock patricia_office`, scenario "Break escape", room `patricia_office` loaded. Before: `qdc_staff_struck` false, `qdc_staff_upset` false, `patricia_ko` false. Two real punches (the first after `moveToNear`, the second after a `moveTo` step straight at her). Patricia HP 100, then 90 after the approach punch, then 80 once I had left (she was hostile at 80). My HP 100, then 60 after she hit back, then 30 on leaving. Leash holds: sampled every 5 s for 25 s, she stayed in `patricia_office` at world (409, 96) (spawn (416, 96)), never left the room. After: `qdc_staff_struck` true, `qdc_staff_upset` false, `patricia_ko` false. HaX: "Leave QDC's staff alone" once in `agent_0x99_handler` (1 of 3 messages). Shot `shots/r3a/hax_text.png`. Finding: `combat.outcomes().started` read 0 after both punches, though HP fell; the HP reading is the reliable signal here. The first punch's damage only showed on the next step.
- **R3b: PASS.** Game 24618, `--unlock research_lab`. Route finding: `research_lab` is not adjacent to the reception lobby or main corridor, so `enter` returns `no-doorway`; the lab is reached through `open_office_area` (main corridor to open office to lab). Before: `qdc_staff_struck` false. Dr Halloran wanders inside the lab and stepped away from two approach attempts with no hit (HP 100, `started` 0). The third approach (a step straight at him, then a punch) landed: Halloran HP 100 to 90, my HP 100 to 80, `qdc_staff_struck` false to true. I left at once to `open_office_area`: my HP 50 (he hit again on the way out). Leash holds: sampled every 5 s for 25 s, he stayed in `research_lab` (settled at world (-128, -197), with one wander inside the room). HaX: "Leave QDC's staff alone" once in `agent_0x99_handler` (1 of 3 messages). `qdc_staff_upset` false. Shot `shots/r3b/hax_text.png`.
- **R3c: NOT CHECKED (blocked by combat, not by the scenario).** Game 24620, `--unlock patricia_office`, fight in her office. Before: `qdc_staff_struck`, `qdc_staff_upset`, `patricia_ko` all false. HP per punch: punch 1 (after `moveToNear`) no hit, Patricia 100, me 100; punch 2 (step at her) Patricia 90, me 80, struck true; step-in punch Patricia 80, me 30; step-in punch Patricia 70, me 0 (KO on my side, `isKO` true). Patricia was never knocked out: `patricia_ko` false, her items did not drop. Her hits cost me 20 to 50 each; my punches cost her 10. A KO from full HP needs about seven more landed punches while she lands three or four hits, so this check cannot pass by real punches as the fight stands. The HaX warning appears once in `agent_0x99_handler`. Needs an owner or build decision (tune her damage or the KO path, or a respawn-and-continue rule), not a rerun.

## R3 rerun summary

R3a PASS, R3b PASS, R3c NOT CHECKED. Games: 24615 (R3a), 24618 (R3b), 24620 (R3c). Server 3876 (ruby PID 3795512) stopped by its PID file; all three sessions closed; no driver PIDs of mine left (checked with `ps`). R3c ended with my own KO, so Patricia's KO relay and item drop are untested.

