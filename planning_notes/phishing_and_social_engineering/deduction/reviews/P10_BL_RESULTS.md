# P10-BL blind playtest results (orchestrator's judgement against `solution`)

| Run | Calls right | Stake understood | Nudge read as a direction | Debrief named the lesson | Notes |
|---|---|---|---|---|---|
| D hasty (game 792) | 5/5 | yes | no ("check the counts" went to a guilty and an innocent alike) | yes | Stopped on the debrief without Finish; reload re-offers it (runtime.js:700-706). verify-run now says so |
| D careful (game 794) | 5/5 | yes | no (all "card", Mensah "counts") | yes | Score 100, 2/2 tasks, finished |
| A hasty (game 790) | none made | partly | not seen | yes, but spoiled | **Bug:** the handler's sanctum call closed the case at 0/18 clues from the opening chat. Fix in progress, then a fresh A-hasty run |
| A careful (game 791) | 5/5 (Okafor, Marsh named; 3 left alone) | yes | HaX's CCTV line on the brass key read as a lean (it is a true clue); Marsh's "Count what's left" | yes ("Counting what was left settled as much as finding it") | Score 100, 2/2 tasks, finished |

## Findings for P10-R2 (not yet acted on)
- D: the stop warning ("anything here you haven't picked up ... may be gone") never pays off for a hasty player who skips the optional items; no signal of what was lost.
- D: the board's verdict radios shift when profile rows appear after "Cultist", so a quick clicker can mis-mark the next suspect.
- D: the carriage-3 bin re-opens its minigame when the player walks past (it may be the harness's moveTo; check in a real click run).
- D: the careful player only understood how marked clues combine with profiles once the board showed 18/18; the brief could teach it earlier.
- D: carriage doors are named by stop number (harness confusion only).
- A: the ops-log "Where they were" clue stayed Hidden ~25 steps until FLAG SWIPE on the double swipe; nothing says flagging is the step (also C's garage log). Engine fix running.
- A: the board's Cultist / Not a cultist radios look decisive, but only naming through dialogue counts.
- A: HaX's warning made the careful player skip Marsh's favour (S4: does the favour reward show up front?).
- A: an awkward repeat loop in NPC chats; Marsh's 18th clue (burner SIM) never surfaced, so the call rested on count inference.
- A: is the per-suspect nudge "how" (count vs card) a lean when only a guilty suspect gets "count"? D gave "counts" to an innocent too.
