# Agent rules: deduction / eh_lodge work (rebuilt 8 Dec 2026; the scratch copy was cleaned)

## Deleting things
- Never use `rm` or `rm -f` by hand.
- Delete only through the repo safe scripts in /data/be-deduction/tools: safe-rm.sh, disk-clean.sh, clean-logs.sh and relocate-to-data-finish.sh. Run a dry run first.
- `git worktree remove [--force] <path>` is allowed for your own agent worktrees. Check `git -C <wt> status` and `git log` first. The branch stays.
- Never use `git stash`, `git reset` or `git checkout -- <file>` in a shared tree.
- Never kill a process you didn't start.

## Tests and tools
- Run Rails tests only as `env -u RAILS_ENV flock /home/deploy/BreakEscape/tmp/tests.lock bin/rails test ...`.
- Use Node 22 from /home/deploy/.local/node-v22.11.0-linux-x64/bin. The default node is v10.
- Never run db: tasks.
- Never add Mission rows. Games made through new-game or swap-scenario-game.rb are fine.
- eh_lodge has no Mission row of its own. Make its games with `bin/rails runner tools/playtest/swap-scenario-game.rb test_seating eh_lodge [--start-room <room>] [--unlock-all]`.
- Ports 3000, 3085 and 3086 are reserved.

## Live runs
- Run them as `timeout 1200 flock -o /data/tmp/scratch/live.lock <script>`. Stop your own server by PID before the script exits.
- Check that session-start reports ok:true before you use the session.
- `window.__test.enterRoom` needs a doorway from the current room. To show a room, make a game that starts there instead.
- A live run from a SPARSE worktree can quietly serve /data/be-deduction's code. Grep the server log's "Sent file" paths, and treat the run as invalid unless they point into your worktree. Serving from /data/be-deduction itself is unambiguous.

## Worktrees
- Make them sparse:
  1. `git -C /data/be-deduction worktree add --no-checkout -b <branch> /data/<name> <base>`
  2. `mkdir -p /home/deploy/BreakEscape/.git/worktrees/<name>/info`
  3. `git -C /data/<name> sparse-checkout set <dirs>`
  4. `git -C /data/<name> checkout`
- Run `du -sh` straight away after creating one. A failed sparse step once checked out the whole tree and filled /data.
- Symlink node_modules to /data/be-deduction/node_modules when you need it. Leave the link untracked.

## Disk
- /data is about 30 GB and often tight. Stop heavy work below 800 MB free.
- Put bulky output under /data/tmp/scratch/<unit>/ and keep logs trimmed.
- Keep durable notes in /data/deduction-notes/. The scratch folder is cleaned automatically.

## Landing work
- Commit with explicit paths: `git commit -m ... -- <paths>`.
- Never push origin/main. Push only origin/vm/deduction-* branches, and only when the orchestrator asks.
- Gate with `MAPDRIFT_BASE=origin/main tools/playtest/train-check.sh` after `git fetch`. The local `main` is stale.
  - lab-ux-ui is an environmental flake on this box. Re-run it once and report both results.
  - Run train-check only when the 1-minute load average is under 20.
- eventMappings may only be APPENDED to an NPC's list, never inserted. The server keys them by index. Check with `ruby tools/check_mapping_index_drift.rb origin/main`.

## Lodge facts
- The sigil is a star sinking UNDER three wavy lines, with the waves on top.
- The weather is a flat calm with fog on the water. No storm and no rain.
