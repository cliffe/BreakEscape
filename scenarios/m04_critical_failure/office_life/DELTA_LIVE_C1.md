# Run C1 live record: hit Ibrahim (m04 office life delta)

Agent: Haiku, 16 Dec. Server: keyless, worktree `feat/m04-office-delta`, port 3874, puma (ruby) PID 837537. Log: `tmp/server-3874.log` in the worktree.
Output: shots and session logs in `tmp/handover/missions/m04_office_delta/runC1/`.

## Games (all ids from new-game.rb output, in `runC1/games.txt`)

- 24516: first attempt, `--start-room operations_office --unlock operations_office`. Setup and reads only, no hit. The pair were not loaded in the ops office (only Vance). Session closed.
- 24520: fresh default start. Guard admitted (`guard_admitted` true, set by the bootstrap's cutscene choices). Driven through C1.1, then the player died. Session closed.
- One session start failed with an empty id (my error, no game involved).

## Checks

- **C1.1: PASS.** Before: `office_staff_attacked` false, `aes_staff_off` false, `ibrahim_ko` false, Ibrahim HP 100.
  - Approach: `moveToNear('ibrahim_diallo')` ended at player (189,227), Ibrahim (215,228), offset dx +26, dy +1, facing `right`. The punch hit Ibrahim: HP 100 to 90, `ko` false. Joanne stayed at HP 100.
  - After: `office_staff_attacked` true, `aes_staff_off` true, `ibrahim_ko` false.
  - Events in `session_24520.jsonl`: `npc_attacked:ibrahim_diallo` (1), `global_variable_changed:office_staff_attacked` (1).
  - HaX thread: "Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be." appears once (count 1). Shot `shots/hax_text.png`.
- **C1.2: NOT RUN (blocked).** The player died before this step (see finding F1).
- **C1.3: NOT RUN.** Same reason.
- **C1.4: NOT RUN.** Same reason.

## Findings (numbers, no fixes)

- **F1. Ibrahim's counterattack killed the player.** After one non-KO punch, Ibrahim stays `hostile: true` and keeps attacking. The drain shows 22 `player_hp_changed` events of delta -4, from 96 to 12. Player HP was 100 before the hit, 56 in the HaX screenshot (phone open), 36, then 12. The `minigame_failed` event (PhoneChatMinigame) fired while the phone was open. The game-over screen then showed "Respawn / Main Menu" (`shots/c11_game_over.png`). I did not press Respawn, to avoid changing the game row. I did not punch back, so the run could not show whether a fight-back works.
- **F2. Escape does not close the phone while Ibrahim hits.** The HaX text opened the phone. Escape was refused with `minigame-active`. The phone was closed with `{"cmd":"mg","action":"close"}`. The in-game banner said "You're being hit! HP 56/100. Close the phone (Esc) to fight back." Escape is the stated key, so the banner and the refusal disagree.
- **F3. The pair are not in the ops office at the start.** After guard admission they sit at their post in main_entrance (Ibrahim 215,250; Joanne 239,250). They walk to `ops_kettle`, use it for caffeine, and return to post (log: `used` then `returned_post`, t 258 to 266). Ibrahim and Joanne were hit at the entrance, not the ops office, so the recipe's room setup was not met.
- **F4. Joanne's hit was not tested.** The death stopped the run first.

## Hand back

- Sessions: 24516 closed (driver PID 888613 wrapper, 888622 node child, both gone). 24520 closed via `session-stop.sh` (driver PID 939349). `ps` shows no `playtest-session` process.
- Server: puma PID 837537, still listening on 3874 at the time of writing. It is stopped at the end of this run.
- Not committed (per the brief).

## C1 rerun

Agent: Haiku, 16 Dec (second agent, after the first C1 record above). Server: keyless, worktree head 7785b32efb, port 3874, puma PID 1031511 (stopped). Game: 24528 only (`runC1b/games.txt`). Session log: `runC1b/session_24528.jsonl`. Shots and scripts: `tmp/handover/missions/m04_office_delta/runC1b/`.

Times are wall clock (UTC) from the session log. The first real hit was at 20:08:37.6. The 3-minute window ran to 20:11:37.6. The records were read at 20:12:38.

### Checks

- **C1.1 (re-observed, not required): PASS.** The first punch at 20:08:21 missed: the player was diagonal to Ibrahim after `moveTo`, and nothing changed. After `moveToNear('ibrahim_diallo')` the player stood at (192,228) facing right, Ibrahim at entity (215,228). The punch at 20:08:37.6 took Ibrahim 100 to 90, `hostile` true, `ko` false. Flags: `office_staff_attacked` false to true, `aes_staff_off` true, `ibrahim_ko` false. Events: `npc_attacked:ibrahim_diallo` once.
- **C1.2: PASS.** Punch on `joanne_pell` at 20:09:34 (after `moveToNear` from (224,226), facing Joanne). `npc_attacked:joanne_pell` logged once. HaX thread count of "Those two aren't on tonight's rota and they aren't ENTROPY. Leave them be.": 1. `office_staff_attacked` still true. Joanne's HP read 100 immediately after the punch and 90 with `hostile` true about a minute later (see F3). Shot `hax_text.png` was taken with the phone open, but the `mg clickText` for "HaX" found no control, so the shot probably shows the phone list, not the thread (not checked by eye). The thread count comes from `npcManager.getConversationHistory('agent_0x99')`.
- **C1.3: PASS, with a substituted room.** Reception is not reachable from `main_entrance` or `operations_office` (no doorway; the ops office adjoins `main_entrance`, `security_office` and `scada_control_room`). The out-and-back walk was ops office, `security_office`, ops office. Positions (world px, from `npcPos`) at three samples over about 30 s while in `security_office`: Ibrahim (210.5, 247.7), Joanne (235.4, 255.5), both in `main_entrance`, both unchanged. Same positions after returning. Neither followed the player out of the entrance.
- **C1.4: PASS for the window (20:08:37.6 to 20:11:37.6, read at 20:12:38).** `barkLog()` has 5 entries in total: two reaction lines for Ibrahim and Joanne at game time 88819 (`eventPattern` `global_variable_changed:aes_staff_off`), the HaX line at 91985, and a later HaX line. None is a pool line. `npcWorldBubbles.log` has 6 entries, all the two reaction barks plus their audio and done events. The needs log has no `npc_use_started` entry at all. Ibrahim's caffeine went 20 to 19.99 (urgent), then `parked` with reason `no_source` at t150, `blocked` at t216, `unparked` (woken) at t329. Joanne `blocked` at t442. Ibrahim is at post (`atPost` true, mode `idle`, caffeine 24.6, `pressing` 0.82) at the end. I did not check why the source was missing; `ops_kettle_off` was set by the first hit, which is the likely reason but is not verified here.

### Findings (numbers, no fixes)

- **F1. Hostile staff chase the player out of the room.** After the Ibrahim hit, the player walked north to (160,116), then (147,86), then (137,86), then into the ops office. Player HP went 100 to 92 (first walk), 88, 68, 60, 52 (on entering the ops office), with Ibrahim hitting at 4 HP. Ibrahim's entity position moved from (215,228) to (158,110) in the entrance, about 130 px (roughly four tiles) from his post. The brief says he is leashed and does not follow far; this run does not match that. The HP drop was not caused by standing still.
- **F2. `moveToNear('joanne_pell')` returned `unknown-entity` from far away.** It worked from (217,226), about 22 px from Joanne, and not from the top of the room. Use a move to the cell beside her first.
- **F3. A punch's HP can read stale.** After the Joanne punch, `combat.hp('joanne_pell')` returned 100, not hostile. The `npc_attacked:joanne_pell` event was logged, and the HP was 90, hostile, on later reads. Read `combat.hp` after a short wait, not straight after the punch.
- **F4. Recovery is slow.** Player HP went 36, 38, 42, 47, 50 over about 40 s (about 0.35 HP per second). Death was avoided by walking out of reach and waiting.

### Hand back

- Session 24528 closed via `session-stop.sh` (driver wrapper PID 1032740, node child 1032749; both gone, `ps` shows no playtest-session process for 24528).
- Server puma PID 1031511 stopped; port 3874 free.
- Other sessions on port 3870 (PIDs 1101836, 1101846, runA2B) were not touched.
- Not committed.
