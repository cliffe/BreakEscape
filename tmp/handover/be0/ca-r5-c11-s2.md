# CA R5 C11 handover (session 2)

Branch fix/ca-r5-c11, worktree .claude/worktrees/b-ca-r5-c11, keyless server :3465 (stop by PID from tmp/pids/server-3465.pid).
Main merged at b13e453759 ("Merge main into fix/ca-r5-c11", main 4f0bae9ab3). Data/engine code unchanged this session.

## Done
- Merge main: done (b13e453759).
- proof5 and mapping drift: see test counts in the session 2 report.
- Live proof, fresh games 16785 (approve) and 16786 (deny). Driver: scratchpad s2/ca05-proof.mjs (not committed).
  Evidence: tmp/handover/be0/ca-r5-c11/ (approve-*.png, deny-*.png, approve-log.json, deny-log.json).

## Live results
- Approve (3a): PASS, with a caveat. Timeline from approve-log.json and the engine console:
  choice 26.2 s; chat closed between 29.4 and 31.3 s (engine closes it on the exit tag after the reply);
  Anjali bark fired at 34.0 s (8 s after choice) and was deferred ("conversation/minigame open", queue draining);
  bubble visible from about 37.4 s (screenshot approve-05 shows it).
  CAVEAT: the chat did not stay open past 8 s after the choice on the approve path, so the literal "linger past 8 s"
  case was not reached. The engine closes the approve reply itself. The driver's chat_closed timestamp in the JSON is
  wrong (it records the post-linger check, 39.6 s); the true close is the 31.3 s conversation_closed event.
- Deny (3b): PASS. Chat stayed open 28.2 s to 41.9 s (real linger past 8 s); no Anjali bark in the 25 s watch.
  Final choice "stop", done true, moved false.

## Driver detection note
Barks are not always DOM nodes: the speech bubble is drawn on canvas. Detect via window.npcWorldBubbles.bubbles.has(id)
and the bubble log; .npc-bark-text only catches toasts.

## Noticed, not acted on
- Anjali logs "No path found to waypoint" repeatedly during the approve run (patrolOverride to 7.4/8.3 never reached).
  Engine/pathing lane.
- Other W56 follow-throughs (ca02/ca13/ca14) may have the same lingering-drop shape (from session 1).

## Left
- Commit tmp/handover/be0/ca-r5-c11/ and this note (force-add: tmp/ is gitignored; some tmp/handover files are tracked).
- Stop server 3465 by PID; confirm no leftover browsers from the driver runs.
