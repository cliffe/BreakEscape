# Deduction board build log (Phase 10)

Plan: `DEDUCTION_IMPLEMENTATION_PLAN.md`. Brief: `docs/agents/DEDUCTION_BUILD_BRIEF.md`. Resume note: `RESUME.md`.

## Setup (2026-12-02, orchestrator on the deploy machine)

- **Plan state at start:** main `7c3512d20`. The plan went through confirmation rounds C1 to C5 on 2026-12-02
  (`reviews_2026-12/`; C5: 0 blockers, 0 majors, 6 minors, all fixed in `cc9f4c29d`). The user's sign-off
  answers are in `SIGNOFF_ANSWERS_2026-12-02.md`; the six §13.8 points were confirmed by the user on 2026-12-02.
- **Branch and worktree:** `build/deduction` at `/data/be-deduction`, cut from main `7c3512d20`, kept from
  cleanup with `tmp/in-use`. On `/data`, not `.claude/worktrees/`, because the root disk is 94 % full. The
  planning docs are already on main, so they are on the branch from the start.
  `node_modules` is a symlink to the main checkout's (ignored via the common `info/exclude`).
- **Port:** 3043 (keyless server for this worktree).
- **Node:** default `node` is v10; packets use Node 22 at `/home/deploy/.local/node-v22.11.0-linux-x64/bin`.
- **Disk:** `/` 5.2 GB free, `/data` 2.1 GB free after the worktree. `tools/wt-clean.sh` dry run would free
  2.2 GB by removing `/data/be-ops-tourfix` (another session's ops worktree); not removed without the user.
- **Models:** per AGENTS.md (the user, 2026-12-02: back to opus55 for design builds and first reviews; Sonnet
  for specified builds; Haiku for scripted runs).
- **Integrator:** BE0 on the user's other machine (the plan's AC0), reachable once Remote Control connects
  both machines (the user, 2026-12-02). Not yet reachable at setup; the question on open work in the §10.3
  shared files is pending with BE0.

## Wave 0

Ports for wave 0: B0 keyless 3043 and train check 3045; spikes F1/F2 3044, F3 3046, F4 3047.

### P10-F1 hidden foe reveal (Sonnet, 2026-12-02): PASS

Spike scenario `scenarios/test_social_deduction_spike/` (untracked; validator 0 errors, 6 warnings: the
intended keyless vault and stock sprites without talk frames). Games 336-339, 352, 353, 356-358 (swap tool,
host `test_ko_countdown`). Findings with file:line: scratch `ded-F1/F1_findings.md`.

- Reveal with the room loaded, reveal before load then walk in, reload before and after load, chase, KO:
  all pass. The engine's reveal needs **no deferral** (npc-manager.js:379-381, :2649; npc-behavior.js:520-523,
  :694-700), as §5.7 assumes.
- KO drops land in the room where the body lies and persist over a reload. `debugKO` was used, not punches.
- **For P10-E:** `setNPCVisible` does not call `requestSoon`; an unloaded-room reveal is saved only by the
  30 s sync or `pagehide` (state-sync.js:511, :515, :566). The `reveal_hostiles` case should request a
  save.
- Foes chase only within 160 px (default aggroDistance).
- Slip: F1 drove `moveTo`/`walk` in game 340 (player position only). Game 340 was P10-B0's own train-check
  m01 game, so B0's smoke result is re-checked rather than trusted. Later briefs restrict agents to their
  own game ids.

### P10-F4 door unlock from a phone NPC (Sonnet, 2026-12-02): PASS

Games 371 (mapping path) and 372 (ink path); 359 and 360 spent on probes. Findings: scratch `ded-F4/F4_findings.md`.

- Mapping path: `writeGlobal` of the mapped global fires the `unlockDoor` mapping (npc-manager.js:1900-1906),
  POST `/unlock` (method npc) 200; the room stays open over a reload with **no `game_loaded` twin**, because the
  server records it in `unlockedRooms`.
- Ink path: `#unlock_door:vault` (chat-helpers.js:99-105) sends the same POST, 200; stays open over a reload.
- Server: `game.rb:5255` accepts `npc_mapping_unlocks_door?` (game.rb:5692-5700: only that some mapping names
  the room; no encounter or `unlockable` check) or `validate_npc_unlock` (encounter :5714, `unlockable`
  :5720-5721).
- **For the plan:** a raw `gameState.globalVariables` assignment fires no event; "set a global from the console"
  means `writeGlobal`. Phone chats in playtests open through `MinigameFramework.startMinigame`
  (interactions.js:2024) unless a phone item lists the NPC.
