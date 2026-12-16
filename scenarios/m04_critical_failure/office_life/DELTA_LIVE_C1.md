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
