# Live proof 3b: Patricia's suspect retry and back-out (m05)

Branch fix/m05-debrief-trim at 747b984bc1, worktree .claude/worktrees/m05-debrief. Keyless server on 3890 (PID 1250016, stopped). Headless (load about 18). No commits made.

## Result

| Check | Result | Evidence |
|---|---|---|
| 1. Name Torres with the partial reason, expect "enough to look in his office" and the menu back | PASS | Patricia: "It's enough to look in his office. I'll tell Owen you can have the spare." The reason menu came back with "That's all I have for now." as option 1. Log seq 89. |
| 2. Pick "That's all I have for now.", expect "Then keep looking. Come back when you have the rest." and her hub | FAIL (not observed) | The player line showed. The chat closed about 9 s later with no Patricia line. Her next hub line was "Quickly, now. The CEO's prowling." The expected "Then keep looking" line never appeared. |
| 3. Close, reload, talk again, retry with the right reason (badge/door log), check Torres is named | NOT RUN | Run stopped at the handover limit after check 2. |

## Game

- Game id 24720 (m05_insider_trading, id 50). Only game I created and drove. Recorded in games.txt.
- An earlier `new-game.sh` call used a placeholder mission name. It aborted with the list (no game id printed). I did not drive it.
- Session log: tmp/handover/missions/m05_trim/proof3b/session.jsonl (115 commands). I did not run verify-run.rb.

## Route deviations

1. Seeding: `--complete-task receive_mission_briefing --complete-task meet_handler --set briefing_played=true --set halloran_questioned=true` did not open Patricia's name menu. It offered only "I've got a feeling. Nothing I can show you yet." The Torres options appeared after I read the security incident log, talked to Owen, and returned to Patricia. Some other gate is involved. I did not work out which.
2. The r84 step for Owen with "Lean over" opened the RFID cloner instead of continuing the talk. The cloner reported "didn't get a clean read" and set found_door_log and door_log_held. The chat then closed with "Leave it for now." Owen's remaining picks were not run. The server hallway and it_access_notice steps were skipped.
3. The loop guard in converse re-picked the same partial-reason line three times (seq 89), and then closed the chat. This is a harness effect from my regex, not a game issue. Use clickText for repeated menu picks.

## Findings for the planner

- Check 2 contradicts r84. Its note says "That's all I have for now." backs out "to the hub with no new line." The brief expects "Then keep looking. Come back when you have the rest." Either the line is not in the build, or the chat closes before it plays. The one-line check needs a DOM read right after the click, which I did not do. Decide which is intended before the trim lands.
- Player confusion: the chat closes by itself after the back-out. A player may not know whether the conversation is over, and the hub line that follows on the next visit ("Quickly, now. The CEO's prowling.") does not say that she is waiting for more evidence.
- Owen's "Lean over" option opens a cloner minigame with a failed-read message. Playtesters who pick it will not expect a dead end. The route script and the on-screen option text need a fresh check.
- The Torres name menu depends on more progress than the r84 seeding gives. A seeded start cannot reach check 1 without the Owen and incident-log steps.

## Open

- Check 2 needs a rerun with a DOM read right after the back-out click (MutationObserver on the person-chat text).
- Check 3 is not run.

Assumption: the route file's "no new line" note is current and the brief's expected line is the target, not the other way round.
Assumption: the Owen "Lean over" branch is intended content and not a broken pick; I did not verify it against the ink.
Assumption: the 9-second close after the back-out is game-driven and not caused by my converse call at seq 104; the brief at seq 103 still showed the open chat with only the player line.
