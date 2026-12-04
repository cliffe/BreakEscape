# m02 live check: Ghost's terminal speaks (feat/terminal-theme-voice)

Headless browser, keyless server on :3137 (pidfile PID 4008711, stopped at the end). Script: `tools/playtest/terminal-voice-m02-live.mjs`. `POST /tts` intercepted by pathname; every GET passes. Each POST answered with a 1.5 s silent WAV, so no 503s were used.

## Verdicts

- **A. Pickup path: PASS.** Game 16489. The device was picked up once (one terminal open). The opening was three `>` lines with no POST, then "You found it." and five more Ghost lines, six POSTs in order, all `npc_id: "ghost"`, text matching the chat log. At most one line typing at a time.
- **B. Choice mid-opening: PASS.** Game 16486. The choice was clicked while only the first `>` line was typing. The rest of the opening appeared in one step (10 bubbles, nothing typing 58 ms after the click). No POST for those lines. The five reply lines were POSTed in order after the click. No missing text, no empty bubble, at most one line typing at a time.
- **C. Reopen: FAIL.** Two conditions:
  - Reopen after the opening has finished (game 16489): PASS. The thread redrew nine rows at once, with no POST and no typing.
  - Close while the opening is still streaming, after a Ghost line has been voiced (game 16492, reproduced; also seen in game 16488): FAIL. On reopen the thread restarted from the top, typed its rows again, and POSTed "You found it." a second time. The line after it, "You call yourself an incident responder...", was new to the player, so its POST was correct.

## POST lists (Ghost lines only, in order; ambient NPC lines such as narrator, Ernesto and Hodan also POST during these windows and are excluded)

A (game 16489):
1. You found it.
2. You call yourself an incident responder, but I know SAFETYNET, and I've been watching since you arrived.
3. Took you rather longer than I'd allowed for. I'd pencilled in ninety minutes and you've had rather more than that.
4. It went on this network six weeks ago, during a fire drill. It's been listening ever since.
5. Through the budget meetings. Through the patch that never happened. Through a man in IT sending his seventh email.
6. And I want you to sit with the word "drill" for a moment, because a drill is a thing somebody has to authorise.

B (game 16486), after the choice "Somebody let you in.":
1. Somebody agreed with me. That's not the same thing, and I'd thank you to keep the distinction.
2. You'll work it out. It will take you most of the night and you will be furious when you do.
3. We're not here for profit. St. Catherine's ignored security warnings for six months.
4. Gary Whitlock's email, May 17th: "ProFTPD vulnerability, critical severity, immediate patching required."
5. Hospital response: "Budget constraints. Defer to next fiscal year."

No POST before the click for "You found it." or the five lines before the choice. Under the rule for fast-forwarded opening lines they are never voiced in this path (see notes).

C, reopen after the opening finished (game 16489): no new Ghost POSTs.

C, close mid-stream (game 16492): new POSTs on reopen:
1. You found it. (already voiced before the close: repeat)
2. You call yourself an incident responder, but I know SAFETYNET, and I've been watching since you arrived. (new to the player)

## Errors

- Page errors: none in any run.
- Console errors: none (the "Failed to load resource" lines are filtered by the script).
- Failed responses: none. No 503s were used.

## Games and runs

- 16478: created before the `--unlock` option. The walk stopped at the IT door (key lock). Not used for a verdict.
- 16485, 16487, 16488: superseded attempts. Reports kept under `tmp/handover/terminal-voice/m02-live/report-*.json`. 16488 shows the mid-stream reopen repeat (the first A used a 2.5 s wait).
- 16486: case B.
- 16489: cases A and C (verdicts above).
- 16490: early close, 2.5 s after the first choice showed, before any Ghost line was voiced. Reopen voiced only the unread lines, which is correct.
- 16492: mid-stream close, 1 s after the first Ghost POST. Reproduces the C failure.

All games were made with `tools/playtest/new-game.sh m02_ransomed_trust --unlock it_department` (the IT door is a key lock). The script pins the neutral sprite `female_office_worker_v2` for each game. The owner's saved sprite is untouched, so there was nothing to restore. No game row was edited.

## Screenshots (tmp/handover/terminal-voice/m02-live/)

- A-1-opening.png (game 16489)
- C-1-reopen-list.png, C-2-reopen-thread.png (game 16489)
- B-1-mid-opening.png, B-2-just-after-choice.png, B-3-after-reply.png (game 16486)
- early-A-1-opening.png, early-C-1-reopen-list.png, early-C-2-reopen-thread.png (game 16490)
- midstream-A-1-opening.png, midstream-C-1-reopen-list.png, midstream-C-2-reopen-thread.png (game 16492)

## Notes for the decision

1. The C failure is reproducible. The likely area is the reopen path for a conversation that is still streaming: the rows marked read during typeout are not kept across close and reopen. This is a hypothesis from the behaviour, not checked in code.
2. Choosing early in B skips the voice for the six Ghost lines before the choice ("You found it." and the five lines). The brief expects this, but a player who acts early never hears them. Decide whether that is acceptable.
3. On the reopened contact list, one screenshot from an earlier run (game 16485, `C-2-reopen.png`, now moved to `tmp/delete/`) showed the preview "And I want you to sit with the word 'dri...'" while the thread showed only "You found it.". The list may preview a line the player has not reached. Not confirmed; check it.
4. Earlier, the `start` knot's choice buttons appear while the first `>` line is still typing. The opening's remaining lines arrive after the choices show. A check that waits for "choices shown and nothing typing" can end before the opening is finished. The final runs wait for a quiet stream.
5. Not run: the Space-to-skip check and the `503` path (the brief asked for WAV or 503; WAV was used).
