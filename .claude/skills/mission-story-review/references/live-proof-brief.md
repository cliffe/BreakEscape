# Live-proof briefs

Three variants: the transcript recorder, a blind route run, and a targeted proof. All share the safety block. Recorder and scripted proofs run on Haiku; blind runs, and checks of a Haiku "stuck" claim, on Sonnet.

## Where this differs from playtest-scenario

- **Port.** `playtest-scenario` and AGENTS.md send draft playtests to the shared keyless server on :3001. That server runs the main checkout's code. A story rework lives on a branch in a worktree, so the proof needs a keyless server started from that worktree, on :3002 or another free port. Never :3000 (the owner's), never :3001 (shared), never :3085 or :3086 (train checks). Use :3001 only when the code under test is already in the main checkout.
- **Event emits.** `playtest-scenario` allows emitting an event yourself after setting a global (a way to fire a mapping keyed on `global_variable_changed`). Here that is a shortcut: allowed in a targeted proof of a mapping, never in a recorder part or a blind run, and always logged.
- **Database.** AGENTS.md "Housekeeping" applies: every server shares one dev database, so no `db:` task and no game ids but your own.

## Safety block (paste into every live brief)

```
Worktree <path>, branch <branch> at <hash>. Commit nothing unless this brief says so.

Server: your own keyless server from the worktree on :3002 (check it is free with
`ss -ltn | grep :3002`; if taken, use another free port; never 3000, 3001, 3085 or 3086):
  cd <worktree> && tools/playtest/start-keyless-server.sh 3002
It finds the main checkout's gems from a worktree, unsets GEMINI_API_KEY, writes
tmp/keyless-3002.log and test/dummy/tmp/pids/server-3002.pid. Stop it with
`tools/playtest/stop-keyless-server.sh 3002` when done (it kills only that pid). Never pkill,
never touch :3000. A missing voice (503 on /tts) is expected on a keyless server.

Database: shared with every other session. NEVER run db:create, db:schema:load, db:migrate,
db:reset, db:drop or db:setup. If the server fails for a schema reason, stop and report.

Games: create every game yourself with
  PLAYTEST_PORT=<port> tools/playtest/new-game.sh <scenario> [shortcut flags]
and use only the id it prints in this run. Never a guessed, typed or reused id. Before any
write (a browser session, a flag submit), confirm read-only that the game is this mission:
  cd <worktree> && BREAK_ESCAPE_STANDALONE=true BUNDLE_PATH=<main checkout>/vendor/bundle \
    bin/rails runner 'puts BreakEscape::Game.find(<id>).mission.name'
(read-only; a psql query against a guessed table name went wrong once in m02)
and that it prints <scenario>. Never edit a game row's scenario copy or state. Pass the
printed FLAGS_XML to tools/playtest/session-start.sh --url <URL> --flags <path> --headless true
(start it from the worktree), then drive it with tools/playtest/cmd.sh <game id> '<json>' and end
it with session-stop.sh <game id>.

Browser: headless only, one at a time, closed before the next game. Call
window.__test.throttleFps(20) after load and after every reload (or start the session with
--throttle-fps 20); physics fixedStep must stay true, and the call refuses if it is off.
Reload by navigating to the game URL with ?skip_resume=1, not location.reload(). Pass a
label to window.__test.dismissBlockingUi("<button text>") and check its ok field.

Shortcuts: new-game.sh flags only (--complete-task, --set, --unlock, --submit-flag,
--start-room, --give, --carry-npc). --complete-task does not set the globals the ink reads:
add --set for those. Submit VM flags for real at the flag station with the seeded values;
emitting the event alone leaves rewards locked. Log every shortcut, and never claim to have
proved a path you skipped. Any in-page event emit is a shortcut too: log it.

Evidence: exact quotes, game ids, screenshots (named files, not folders). Count distinct
.npc-bark elements, never MutationObserver additions. Before filing a toast, credits or
missing-line problem, read the "Harness artefacts" section of
.claude/skills/mission-story-review/references/gotchas.md.

Do not run bin/test-js while a browser is open.

At about 150k tokens or 80 tool calls: close the browser, stop the server by PID, append a
"Handover" section (done, not reached, game ids used, stop state), report in 15 lines, stop.
```

## Variant A: transcript recorder

```
Record <mission> part <N> (<start beat> to <end beat>) into <transcript path>, appending as
you go. Header: mission and id, game id (created by you), server and head, flags file, sprite.
Write, in order: every line with its speaker; every choice menu with all options and the one
taken marked [chose]; notes, terminals, toasts, objectives, barks, phone messages; a door log
line per door ("<door>: opened with <key|PIN|card|lockpick|already open>").
Play for real: no --complete-task or --set in the part you are recording (shortcuts only to
reach its start). Read lines without Skip where you can; if you use Skip, say so, because it
hides lines. Never use an auto-explore converse for a choice that matters; choose explicitly.
```

## Variant B: blind route run

```
Play <mission> as a first-time player using only the student materials: <briefing, lab
sheet's visible nudges>. Do not read the scenario, ink, walkthrough or earlier playtest
reports. Route: <route>. Start: <shortcut list>. Goal: reach the credits on this route.

Report to <slices/BLIND_PLAYTEST_<n>.md> as you go: setup and every shortcut; timeline with
exact quotes; where you did not know what to do and why; drag; which choices felt meaningful
and what each cost; what you learned; bugs with evidence. If you are stuck, report it; do
not look up the answer. Choose explicitly at every decision.
```

## Variant C: targeted proof

```
Question: <yes/no question>. Evidence that settles it: <what to observe>.
First read the code path (file:line) and write what should happen. Then make the fewest fresh
games that answer it, one browser at a time. Report to <slices/<NAME>_PROOF.md>: verdict
first, then code answer, method and shortcuts, a table per message/state (delivered? where?
evidence), screenshots, game ids, what was not run live.
```
