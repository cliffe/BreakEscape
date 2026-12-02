# P10-BL blind playtest results (orchestrator's judgement against `solution`)

| Run | Calls right | Stake understood | Nudge read as a direction | Debrief named the lesson | Notes |
|---|---|---|---|---|---|
| D hasty (game 792) | 5/5 | yes | no ("check the counts" went to a guilty and an innocent alike) | yes | Stopped on the debrief without Finish; reload re-offers it (runtime.js:700-706). verify-run now says so |
| D careful (game 794) | 5/5 | yes | no (all "card", Mensah "counts") | yes | Score 100, 2/2 tasks, finished |
| A hasty (game 790) | none made | partly | not seen | yes, but spoiled | **Bug:** the handler's sanctum call closed the case at 0/18 clues from the opening chat. Fix in progress, then a fresh A-hasty run |
| A careful | pending | | | | |

## Findings for P10-R2 (not yet acted on)
- D: the stop warning ("anything here you haven't picked up ... may be gone") never pays off for a hasty player who skips the optional items; no signal of what was lost.
- D: the board's verdict radios shift when profile rows appear after "Cultist", so a quick clicker can mis-mark the next suspect.
- D: the carriage-3 bin re-opens its minigame when the player walks past (it may be the harness's moveTo; check in a real click run).
- D: the careful player only understood how marked clues combine with profiles once the board showed 18/18; the brief could teach it earlier.
- D: carriage doors are named by stop number (harness confusion only).
