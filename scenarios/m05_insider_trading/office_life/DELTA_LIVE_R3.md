# m05 office delta: live run R3 (Patricia and Halloran), NOT RUN

Driver: Haiku. Build: `feat/m05-office-delta`. No game was created for R3 (the R2 rerun used game 24600 only).
Server: keyless port 3874 (ruby PID 3295022), started for the rerun and now stopped. No R3 session was opened.

## Checks

- **R3a: NOT CHECKED.** Fresh game with `--unlock patricia_office` not created: the run stopped at the handover limit after the R2 rerun.
- **R3b: NOT CHECKED.** Fresh game with `--unlock research_lab` not created: same reason.
- **R3c: NOT CHECKED.** Fresh game with `--unlock patricia_office` not created: same reason.

## Handover

Run these three in fresh games, one at a time, per `DELTA_PROOF_RECIPE.md` "Run R3". Before R3a, read `qdc_staff_struck` (must be false). The R2 rerun shows the leash for Owen only; Patricia's and Halloran's leash checks are still open. The R2 rerun's chase finding (hostile Owen walking to the player inside his room) should be checked on Patricia's leash too.
