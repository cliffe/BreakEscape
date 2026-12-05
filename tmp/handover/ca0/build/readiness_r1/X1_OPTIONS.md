# X1: ending fires as soon as the CA debrief closes (options for CA0)

## Cause (read from code, not yet proved live because I stopped before building)
- Every CA episode has one `missionConclusion` aim (`pa_inbox_aim` in ca04) with `concludeRequires` on
  `<episode>_defend_complete`. Defend completing concludes the mission and calls `showSuccessScreen`
  (objectives-manager.js:1484). The debrief comes AFTER that.
- `ui/success-screen.js` only waits for "no minigame open" plus a 1 s idle (`busy()`), and for named holds
  (`successScreenHolds`). Only stepAway episodes register a hold (episode-starter.js `installStepAwayHold`),
  and it releases the moment the debrief is Finished or the kiosk is closed (`debriefSeen`).
- So in all CA episodes (stepAway or not) closing the kiosk after the debrief makes the player idle, and the
  overlay opens 1 s later. Nothing in the world is left to "look around" at.
- `endingCheck` does not help: it only warns about OPTIONAL objectives still open. CA episodes have none
  (ca12, ca15, ca20 set it false anyway), so it never asks.
- Debrief copy inviting a closing beat: ca01 "take a look around the office and have a word with Adaeze",
  ca04 "have a word with Thandiwe" (both in `debrief.conceptPanel.text`, not voiced). Thandiwe/Adaeze are
  reachable only after pressing Close on the overlay.

## Options
A. Generic hold + explicit finish control. Register a success-screen hold from the debrief close until the
   player presses a "Finish the episode" button (kiosk re-open shows the read-only debrief plus that
   button, D263 currently has none). Needs a cue so players know to go back (toast: "Come back to the
   kiosk when you're done"). Engine change, covers every CA episode including defend-only, needs unit tests
   and live proof. Risk: a player who does not return never reaches the credits.
B. Use the existing endingCheck convention. Add an OPTIONAL task per episode ("Have a word with
   Thandiwe", completed by conversation_closed:<npc>). The existing warning then lists it with
   "End the mission now / Keep going"; keep-going leaves a panel button "End the mission" and ends
   automatically once the task is done. No engine change for ca01/ca04 (and any episode with a closing
   beat); episodes without a closing beat keep today's behaviour. Needs endingCheck not false (ca12/15/20
   would need it on). Content-only, but a per-episode edit and the closer must be reachable.
C. Copy only. Drop the "before you leave" line from the debrief; the closing NPC talk stays reachable
   after Close. Smallest, but gives up the closing beat the owner's convention asks for.

My lean: B for episodes with a closing NPC, plus A only if the owner wants every episode held.

## Extra evidence from CA0 (ca17, defend-only)
Finish shows the runner's "Episode finished" card (episode-runner-minigame.js:142 FINISHED_TEXT, "You have
finished this training. You can close this window.", generic for standalone/shell use). Closing it raises the
mission success screen ("talk to Nilesh"). Two end screens disagree. Any option above also needs the finish card
text to agree: under A or B, the card should read for the in-world case (e.g. "That's the episode done. Have a
word with <NPC> if you like, then finish from the kiosk") and only keep "close this window" where there is no
world (facilitated or shell-hosted runs). That wording is per-episode content or a new strings key; I did not
guess it.
