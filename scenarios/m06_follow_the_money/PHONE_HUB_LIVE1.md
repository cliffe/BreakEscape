# m06 phone hub live proof, run 1: verdict FAIL

Commit under test: feef849ad8 (branch fix/m06-vm-retest-ink, worktree .claude/worktrees/m06-retest).
Game: 24558 (m06_follow_the_money, mission id 136), seeded on a keyless server on :3872.
Session log: /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/missions/m06_phone_hub/live1/session.jsonl

## Verdict

FAIL. With the phone and HaX's thread open, `ready_to_extract` became true and HaX's follow-up text arrived, but "I'm done here. Bring me in." never appeared in the choice list. It was still missing 17 s after the trigger, and it was still missing after the phone was closed and the thread reopened (the control step). Nothing replayed.

The fix is in the worktree HEAD and the watcher is registered on the live phone instance. The cause is not established: the ink story holds `ready_to_extract = true`, so the refresh either did not run, returned early, or the exit's ink condition needs something this seed does not set. I did not check ink line 170's condition, so this run does not say which.

## Choices at each step

Recipe step numbers. Choice labels are the `.choice-button` text (the DOM prefixes a number).

| Step | When | Choices |
| --- | --- | --- |
| 2 | Thread open, before trigger | 1. Holding fine. Nobody's looked twice. / 2. What should I focus on first? / 3. I'll message if I need you. (no exit) |
| 3 | Trigger, phone still open | eval returned `ready_to_extract: true` |
| 4 | About 1 s after trigger, no click | same three, no exit |
| 4b | About 10 s after trigger, no click | same three, no exit; `ready_to_extract` still true |
| 5 | About 17 s after trigger, no click | same three, no exit; "That's both calls made..." present in the thread |
| Control | Phone closed, reopened, thread reopened | same three, no exit |

Minigame state at about 17 s (`window.MinigameFramework.currentMinigame`): `watch: true`, `conversation` active, npc `agent_0x99_handler`, `canContinue: false`, 3 current ink choices, `variablesState.ready_to_extract: true`. So the story has the flag. The reopen-refresh did not put the exit on screen.

## Eval results

- Step 2 eval (`.choice-button`): works, returns the three labels above.
- Step 3 eval: returned `true`.
- Step 4 and later reads used a `setTimeout` inside the eval, so the read happened after the delay.

## Replay and duplicates

- Thread body grew from 384 to 809 characters when the new text arrived, then to 945 after the reopen.
- "That's both calls made" appears once at every read.
- A line-by-line duplicate count over the thread returned 13 lines, 13 distinct, 0 repeated.

## Screenshots

All in the output folder:

- /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/missions/m06_phone_hub/live1/shot-step2-before-trigger.png
- /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/missions/m06_phone_hub/live1/shot-step4-1s.png
- /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/missions/m06_phone_hub/live1/shot-step4-after-check.png
- /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/missions/m06_phone_hub/live1/shot-step5-15s.png
- /home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/missions/m06_phone_hub/live1/shot-control-reopen.png

## Deviations from the recipe

- The seed also passed `--set flag4_submitted=false`. The recipe says leave it unset. The effect should be the same, but it was not run exactly as written.
- The recipe names the contact "Agent 0x99". The `mg getState` contact row reads "Agent HaX", and `clickText("Agent HaX")` opened the thread.
- Step 6 (no replay) and the "second case" were handled as above; the second case was skipped as allowed.
- The baseline `mg getState` dump was written to the output folder by mistake. It was moved to tmp/delete/m06_phone_hub-live1/ and the rest of the run used counts only.

## Cleanup

- Session closed (session-stop.sh, `session-closed` event, 59 commands, 0 flags used). The wrapper process had already exited by the time I checked.
- Keyless server on :3872 stopped by PID 2004456 (puma). Port 3872 returns no answer.
- Game id 24558 recorded in games.txt in this folder. No other game was driven.
- Processes on :3870 (session_24560, m04 runW) belong to another session and were not touched.
