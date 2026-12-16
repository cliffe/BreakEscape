# m06 phone hub live proof, run 2: RESULT

**Verdict: FAIL.** With HaX's thread open, the ready trigger did not add the exit "I'm done here. Bring me in." at about 8 s or at about 15 s. The exit appeared only after the phone was closed and reopened (control). The live refresh path in `phone-chat-minigame.js` did not update the open thread.

## Setup

- Worktree: `/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/.claude/worktrees/m06-retest`, head `ed5dbc39e6`. The served `public/break_escape/js/minigames/phone-chat/phone-chat-minigame.js` has `refreshChoicesForGlobals` (line 1394) and `_watchChoiceGlobals` (line 1421).
- Keyless server: port 3872, PID 2092057 (log `tmp/keyless-3872.log` in the worktree).
- Game: id 24564 (mission m06_follow_the_money, id 136). Recorded in `games.txt` in this folder.
- Session: tag 24564, driver PID in `tools/playtest/24564.pid` (worktree). Session log: `/home/cliffe/Files/Projects/Code/BreakEscape/BreakEscape/tmp/handover/missions/m06_phone_hub/live2/session.jsonl`.
- Seed: the recipe command with `guard_resolved=true`, plus `--set flag4_submitted=false` (see deviations).

## Steps

Setup before step 1: the title screen, a Mission Brief note, and the tutorial prompt were open. Closed the first two and dismissed the tutorial with "NO, I'LL FIGURE IT OUT".

1. Phone opened (`openInventoryItem`), HaX's thread opened with `{"cmd":"mg","action":"clickText","args":["Agent HaX"]}`. The `text` key did not match; `args` did.
2. Choices before trigger: `1. Where do I start on the money trail?`, `2. Remind me where we are.`, `3. I'm good for now.` These are hub choices, so the seed is correct (no "Holding fine...").
3. Trigger with the phone open: eval returned `true` (ready_to_extract).
4. Choices, nothing clicked:
   - About 8 s after the trigger (my first read; I was about 7 s late on the planned 1 s read because of tool-call latency): the same three choices. Screenshot `shot-1s.png` (named for the planned read; taken at about 8 s).
   - About 15 s: the same three choices, and HaX's delayed text had arrived ("That's both calls made, and the backend's done. Look round if you want, then call me and I'll bring you in. Hi..."). Screenshot `shot-2.png`.
   - Exit not listed at either time.
5. Replays: thread at 15 s had 9 lines, 9 distinct. No repeats.
6. Control: closed the phone (`clickControl` on "×"), reopened the phone and HaX's thread. Choices: `1. I'm done here. Bring me in.`, `2. The whole estate is mapped. Where does that leave us?`, `3. Where do I start on the money trail?`, `4. Remind me where we are.`, `5. I'm good for now.` Thread 11 lines, 11 distinct. Screenshot `shot-control.png`.
7. Do-not-break: clicked `4. Remind me where we are.` The reply ("That's everything. Look round if you want, then tell me to bring you in.") played once. Thread 18 lines, 18 distinct. The exit is still listed first.

## Reading of the result

- The seed is correct: the hub is shown and `ready_to_extract` is true after the trigger.
- The reopen path works (the exit appears on reopen), so the ink can offer the exit when the global is set.
- The live path does not: with the thread open, neither the trigger nor HaX's delayed text added the exit. The fix in `refreshChoicesForGlobals` / `_watchChoiceGlobals` did not update the open thread's choices in this live run.
- The second case from the recipe (text arrives first, then the exit should show) was not run, because the first case already failed.

## Deviations from the recipe

- `--set flag4_submitted=false` was passed. The recipe does not list it. It is the same as unset for the ready mapping, but it is a deviation.
- Step 1 `clickText` needs the `args` form. The `text` form returned `no-control-matching`.
- The recipe's step 4 timing: the 1 s read was not achieved (about 8 s).
- The page log had two "Failed to load resource: 404" console errors. I could not identify the resource from the session log. Not checked further.

## Process

- Driver: session 24564 (PID in `tools/playtest/24564.pid`). Closed at the end (see below).
- Server: PID 2092057 on :3872. Stopped at the end.
- Screenshots (this folder): `shot-1s.png`, `shot-2.png`, `shot-control.png`.

## Assumption lines

- Assumption: the planned 1 s read is not essential to the verdict, since the exit was missing at 8 s and 15 s, and the 15 s check is the pass criterion.
- Assumption: the 404s are unrelated to the phone-chat fix.
