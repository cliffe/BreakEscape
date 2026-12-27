# Live-proof briefs

Six variants: the transcript recorder, a blind route run, a targeted proof, the proof driver, a matrix batch run from the driver, and the sync comparison with main. All share the safety block.

Order of work for the proof matrix: **driver first, then rows.** An agent sent to prove a late-game state with no driver spends its context finding out how to get there (on m02 a Haiku agent managed about three rows that way). So a Sonnet agent first builds a driver that reaches each story state through real play (Variant D); matrix batches then start from a named state and only do the last step (Variant E).

Models are as in SKILL.md "Model routing" (Haiku for the recorder and matrix batches, Sonnet for the rest and for diagnosis). A Haiku failure is not a finding until Sonnet has reproduced it: on m02 five of five were script misreads. The usual causes, to rule out first:

- the script read the bridge's hint or minigame text and never the toast DOM;
- the step that sets the state was never run (a note not opened, a container's contents not taken);
- scripted actions landed seconds apart and two timed texts collided, which a player's pace would not do;
- the control is not a bridge control (container contents), so a text click found nothing;
- an overlay from the previous step swallowed the click;
- the bridge returned `ok:false` for "no effect confirmed" and the script read it as failure.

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

Never write a global, emit an event or edit state from the page to reach a state: reach it by
play or by new-game.sh shortcuts. (A targeted proof of one mapping may emit; it says so.)
Record every game id you create in your results file as you create it.

Results file <path>: create it first and append each row's result as soon as you have it
(row id, PASS / FAIL / STUCK / NOT RUN, game id, the quoted evidence). End it with a "Not run"
list (rows, parts or routes you did not reach, and why). No flag values, passwords or codes
in it.

Do not run bin/test-js while a browser is open.

At about 150k tokens or 80 tool calls: close the browser, stop the server by PID, append a
"Handover" section (done, not reached, game ids used, stop state), report in 15 lines, stop.
```

Notes on the block:

- **One headless browser on the machine at a time**, across all agents, so live agents run in sequence. Leaked browsers have frozen the machine and failed a train check.
- **A server serves the worktree's working files.** While a driver or batch is running, nobody edits that worktree: fixers use a side worktree and the story branch is fast-forwarded when the run ends, then the server is restarted.
- **After any merge that touches sync, objectives or reload code** (a merge of main counts), re-run the matrix rows for lost sync and for reload. They pass before the merge and break after it more often than any other rows.
- `window.__test` is gone once the debrief closes and the ending page loads. Read phone threads, globals and boards before that step; read the credits from the ending page's own DOM.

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

## Variant D: proof driver (Sonnet; build this before any matrix row)

```
Build a proof driver for <mission>: a node module that takes a fresh game to each named story
state through real play, so later agents can start a proof from that state.

Where: <tmp/handover/<m>_dialogue/proofs/lib/> in the MAIN checkout (not a worktree's tmp/,
which is lost when the worktree is removed). Files: <m>_driver.mjs, README.md, runs/.
Start from tools/playtest/ (new-game.sh, session-start.sh, cmd.sh) and the playtest-scenario
skill's bridge notes.

States, in order: <briefing_done, ..., crisis_armed, crisis_resolved{how}, decision_made{route},
ending_terminal_open, debrief_started, credits>. Options: <routes; ways the crisis can end>.

API: newGame() -> {gameId, page} (creates the game with new-game.sh, checks the mission,
records the id and the browser pid); reachState(page, name, opts) chains from wherever the
game is; reloadAndWait(page); clearOverlays(page); converse(page, {id, choices:[regex]});
chooseByText; readVisibleDialogue; readToast (from the DOM); readPhoneThread(page, npcId);
readOpsBoard; readCredits or collectCredits; getGlobal (read-only); getHttpLog (every
non-GET with status and body size); close(page).
Rules for the driver: real actions only; VM flags seeded by new-game.sh and submitted at the
station; no global writes; explicit choices, never auto-explore; clear overlays before each
interaction; labelled dismiss with the ok field checked.

Prove each state twice from a fresh game, and once across a reload in the middle. README.md,
kept current as you go, read-first section at the top:
- a table: state | proven (game ids) | seconds from the previous state | runs;
- how to run one route to one state from the command line;
- pitfalls, each with the fix now in the driver (objects that open a contact list, ending
  check overlays, timers that must lapse, places the walk stops short);
- game ids created; what is not done.
Start with the earliest states and commit to the README after each one works: a driver that
reaches half the states is still useful to the next agent.
```

Give the driver agent the start room trap in the brief: a game started in a room other than the mission's real start room can leave NPC event mappings unregistered, so the driver always starts at the real start and walks.

## Variant E: matrix batch (Haiku, from the driver)

```
Run proof rows <ids> for <mission>. Use the driver at <path>; read its README first and do
not explore the game yourself. For each row: newGame, reachState(<state>, <opts>), then only
the steps the row lists. One row per game unless the row says otherwise.

Rows (from <plan's proof matrix path>):
| id | start state and opts | steps | expected (quoted text or value) | evidence to save |
| <P7> | <decision_made {route:'x'}> | <talk to A twice> | <"...", then "..." once only> | <dialogue dump> |

Mark each row PASS, FAIL, STUCK or NOT RUN in <results file> as soon as it finishes, with the
game id and what you saw. FAIL means you saw something different and quote it; STUCK means
you could not get there; do not guess which. Also record any 400 or 422 response.
At most <6> rows; stop when they are done or at the handover limit, whichever is first.
```

Keep batches to about six rows and one batch at a time. Rows a reviewer marked "needs live check" join the matrix. Reload rows (state survives; nothing replays; nothing is lost) and lost-sync rows are part of every matrix.

## Variant F: sync comparison with main (Sonnet)

A story rework adds globals, phone threads and timers, and synced player state must not grow and be re-sent. Compare with main on the same route so that a pre-existing cost is not blamed on the branch and a new one is not missed.

```
Compare /sync_state traffic for <mission> between main and <branch>.
Main: a worktree at <main hash> (`tools/wt-new.sh <m> base <main hash>`; finish with
`tools/wt-done.sh`), its own keyless server on a free port. Branch: the story worktree's server. One server and one browser at a
time. Use the driver for the same route to the same state (<state>) on both, with
throttleFps(20), and play for the same wall time after it.
Record every non-GET /sync_state: count, body size (min, median, max, total), first-half and
second-half averages, and for the largest bodies which top-level keys hold the bytes and
whether each is a delta or the whole value re-sent.
Report to <path>: the two tables side by side, any key that grows on the branch and not on
main, any key that grows on both (an engine issue for the main orchestrator, not a branch
fault), and how alike the two runs were.
```

