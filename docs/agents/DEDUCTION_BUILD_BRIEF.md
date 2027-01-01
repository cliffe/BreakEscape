# Deduction board build brief (Phase 10)

Every packet brief for the deduction build points here. It is short on purpose: the plan holds the
design, AGENTS.md holds the process.

## The kind of game

Break Escape is a browser game (Rails engine plus Phaser client) that teaches cyber security. The deduction
board is an **opt-in engine feature** for a suspect-deduction layer: a small cast of suspects, public
profiles that say who is guilty, clues earned from systems the game already has, and verdicts with stakes
the mission sets. Users: **SAFETYNET: Eldritch Hacker** (find the cultists, pulp cosmic horror) and a **new
SAFETYNET game** (find the ENTROPY agents). Standing rule: **fun and educational, not hard.** No runtime
LLMs. UK English, plain writing. The **server holds the solution** (best effort) and gates every
consequence. A scenario without `social.deduction` or a top-level `triggers` array must be completely
unaffected (the plan's §4.10, invariants 1 to 10, tests T0 to T10).

## What to read

- The plan, the authority: `planning_notes/phishing_and_social_engineering/deduction/DEDUCTION_IMPLEMENTATION_PLAN.md`.
  Never read it whole (about 700 KB): map it with `grep -nE '^#{2,3} '` and read your packet's row in §10
  and the sections it names. Your packet's row lists your scope, owned files, inputs, model and proof.
- The process rule book: `AGENTS.md`.
- The SE build brief (`docs/agents/SE_BUILD_BRIEF.md`) for its "What is being built" and "Where things are"
  sections only: its process rules predate the train and the review rules, and AGENTS.md and this brief win.

## Where you work

- **Worktree:** `/data/be-deduction`, branch `build/deduction`. Work only there. Never commit on main, never
  edit `/home/deploy/BreakEscape` (the user's main checkout). (The plan's §2 names
  `.claude/worktrees/p-deduction`; on this machine the root disk is nearly full, so worktrees live on `/data`.)
- **Scratch:** `/data/tmp/scratch/ded-<packet>/` (`/` is nearly full; older briefs named a scratchpad under `/tmp`, which
  lives on `/`). Export `TMPDIR=/data/tmp` for test runs and browsers. Delete scratch only with `tools/safe-rm.sh`. Disk is tight on `/` and `/data`: keep scratch small, no video, no
  copies of the repo; check `df -h / /data` before anything large.
- **Node:** the default `node` here is v10 and fails on the tests. Prefix every JS command with
  `PATH=/home/deploy/.local/node-v22.11.0-linux-x64/bin:$PATH` (`bin/test-js`, the sim, ink tools).
- **Ruby:** this host has no rbenv; `/usr/bin/ruby` 2.7.0 runs everything (`RBENV_VERSION` does nothing here). Keep code Ruby 2.7-safe.
- **Rails tests share one test database** with every session. Always run them under the shared lock:
  `TESTS_LOCK=none bin/rails test <files>` (no flock: each run gets its own database). Never the whole Rails suite.
- **Disk:** `/data` is about 95 % full. No large outputs in the worktree; keep logs in your scratch folder.
- **Keyless server port: 3043** for this worktree. Never 3000, 3001, 3002, 3085 or 3086.
  `PLAYTEST_PORT=3043` goes on `tools/playtest/start-keyless-server.sh`, `new-game.rb` and `run-suite.sh`.

## Rules every packet follows

- **Commits.** Commit your own files on the branch **before** you run tests, bridges or live checks:
  `git diff --cached --stat`, then `git commit -m "<packet>: …" -- <explicit paths>`. Never a plain
  `git commit`, never `git add .` or `git add -N`. No `git stash`, `checkout --` or `reset`. No attribution
  lines. Do not push; the orchestrator does. Fixes go in follow-up commits.
- **Shared files.** Only the packet named as owner in the plan's §10.3 edits a shared file: re-read it just
  before the edit, change your own block only, never reformat. A change you need elsewhere goes in your
  report as exact text for the owner.
- **Dev database (shared).** Every checkout shares one Postgres dev database: never run `db:create`,
  `db:schema:load`, `db:migrate`, `db:reset`, `db:drop` or `db:setup`, and no global `db:seed`. Mission rows
  only as the plan's §2 "Playtests" bullet says (games before landing come from
  `tools/playtest/swap-scenario-game.rb`).
- **Validator: always pass `--no-graph`** (and `--skip-ink` when you only need data checks). Without it the validator rewrites every scenario's tracked `dungeon_graph.*` files, which dirties the shared tree and blocks the train check.
- **Index-only patch** (a shared file with others' unstaged edits): write the blob with `git hash-object -w`, stage it
  with `git update-index --cacheinfo`, check `git diff --cached --name-only` shows only that file, then a plain
  `git commit -m …` with **no pathspec**: `git commit -- <path>` commits the working-tree file and drops the patch.
- **After any temporary-index commit** (`GIT_INDEX_FILE=… commit-tree` or `commit`), refresh the shared index for
  those paths with `git reset -q HEAD -- <paths>` (index only; the working tree is untouched). A stale shared index
  made the next agent's commit silently revert six paths (c45d3babd, 3 Dec). Before any commit, `git diff --cached
  --name-only` must list only your paths; if it lists others, stop and report, never commit over them.
- **Never swap a file in the shared tree** to compare versions (e.g. putting HEAD's `deduction.rb` in place for a
  baseline run): other agents test against the tree at the same time. Compare in a `git worktree` or a `git archive`
  export under `/data/tmp/scratch/`.
- **No full-repo exports or worktrees** (a checkout is 2.3 GB and `/data` has filled three times on 3 Dec). To
  compare versions, export only the paths you need: `git archive <rev> -- scripts test/js/<file> | tar -x -C <scratch>`,
  or `git show <rev>:<path>`. Check `df -h /data` first; stop and report below 2 GB free.
- **Deleting.** Never `rm` anything, not even your own scratch files (`rm -f` and `rm -r` included). Use `tools/safe-rm.sh`; if it refuses, leave the file and list it in your report.
- **Static checks before hand-back** (plan §2): `bin/test-js test/js/<file>.test.mjs` on every test you
  touched and every existing test your row names; `bin/rails test <files>` if you touched `app/` or `lib/`;
  `bin/rubocop` on touched Ruby with no offences; for a fixture, the validator on the `.erb` path, the ink
  compile, dialoguelint, inkcheck and loopcheck, and door alignment. Never the whole suite (that is the train
  check's job).
- **Context budget.** At about 150k tokens or about 80 tool calls, finish the current step, commit your own
  files, write a handover note to
  `planning_notes/phishing_and_social_engineering/deduction/handovers/<packet>.md`, report and stop.
- **Report** to the orchestrator in **at most 15 lines**: commits, what is done and left, proof results
  (pasted numbers, not adjectives), anything for a shared-file owner, anything for the user. No scenario,
  phishing or attack text in the report: point to file:line.
- **Classifier stops.** If a safety check stops you, say so in the report with the exact message and the
  step you were on; do not reword the task to get past it.
- **Verify claims.** Cite file:line for every claim about code; re-read code before editing (other sessions
  edit the same tree, and line numbers in the plan drift).

## Landing and the integrator

**Gates run in their own checkout.** Many agents share `/data/be-deduction`, and uncommitted work in it changes what
tests see. A landing gate (full suites, train check, bridges) runs in a detached `git worktree` at the pinned hash
(e.g. `/data/tmp/scratch/ded-gate-wt`), never in the shared tree; holding commits is not enough.


The integrator session (**BE0**; the plan calls it AC0) runs trains. At each milestone (end of wave 1, the
first engine milestone after wave 3, each fixture's T0, wave 5) the orchestrator sends the branch head hash
to BE0 after `tools/playtest/train-check.sh` is GREEN on it. Main is merged into the branch after every
landing. Questions for the user go through BE0's decision form. Packets never talk to BE0 themselves.
