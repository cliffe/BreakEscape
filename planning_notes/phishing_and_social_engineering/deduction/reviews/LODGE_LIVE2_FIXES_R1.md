# Lodge live-run fixes, delta review R1

Commits: 7d8b5314d, 72de1ffdc, acac4461f, c2997f2f3 (worktree /data/be-deduction, build/deduction). Read-only review, no code edits, no live games.

## Verdict: PASS (no blockers; three minor notes)

## Tests (Node 22, bin/test-js, all exit 0)
npc-area-attack, npc-hostile-config, npc-hostile-stats-when, combat-input, combat-room-rule, social-deduction-runtime, social-deduction-runtime-events, social-deduction-runtime-hunks, deduction-fight-gate, deduction-fight-gate-combat, hostiles-hidden-music, playtest-bootstrap-steps, lodge-tide-sim, plus validator-area-attack. Logs in /data/tmp/scratch/ded-r1/.

## 1. Area attack (7d8b5314d): OK
- The only scenario using `areaAttack` is eh_lodge (four tiers). Only the dim Dreamer sets `maxWaves: 1`; waking, risen and stands have no `maxWaves` (lodge-tide-sim asserts it), so they keep the ring-plus-one-tile trigger. No other scenario, fixture or showcase uses it (grep of scenarios, test/js, scripts).
- A capped attack now starts only with the player inside the ring (margin 0). It can fail to fire only if the player never comes within 3 tiles, or `reaches` fails (wall, unchanged). The dim Dreamer chases (startHostile, chaseSpeed 110, not leashed) and its melee range is inside the ring, so a player who engages it will be inside the ring; a player who kites it outside never gets the wave, which is the intent (the one wave is not spent on a miss). Not a regression of "never fires" for a player who fights it.
- Minor: a reload re-arms the wave (in memory, documented in the file header). Unchanged.

## 2. setHostile pass-through and stand-down (72de1ffdc): OK
- The early return is skipped only when `this.hostile === false`, the request is calm, and `npcHostileSystem.isNPCHostile(id) === true`. Every other path is unchanged. So the only NPCs it can reach are ones the behaviour flag reads calm while the system says hostile, i.e. a punched NPC (player-combat landPunch sets the system only). Doormen, robed figures and the Dreamers have `startHostile`, so the behaviour flag is true and the path is untouched. m0x hostiles: callers of a calm set are the influence-recovery branch (requires `this.hostile` true, unaffected), `setBehaviorProperty('hostile', false)` from authored actions (author intent), and standDownHostiles. A punched m0x NPC that an authored action calms now really calms, which is the fix's point.
- standDownHostiles iterates only the deduction `suspects`, skips KO'd ones, and runs only when `kase.closed`. It then calms the system directly if still hostile and clears chase path and tint. Non-suspects are not touched.
- Minor: re-calming on every load of a closed case and the fight-verdict suspect walking out are documented and accepted (CONTRACT section 8).

## 3. Finish reopen (72de1ffdc): OK, no loop, no double open
- reopenDebriefSoon is called only on the two not-over failure exits (request error, `settled !== true`), once per failed Finish, with a 0 ms timeout. It runs after the `finally` has cleared `finishing`. Each reopen needs a player click to Finish again, so there is no automatic loop even if the server keeps failing.
- Guards: `installed`, `!finishing`, `closedNotFinished()` (false once the answer set `finished`). openDebrief itself is idempotent (an open board just calls `showView`; `launching` blocks a second launch; a concluded mission goes to onConcluded). The `over` paths still use scheduleFinishRetry and do not reopen. The game_loaded reopen is separate and does not stack in practice (same guards).
- Minor: no unit test for "two failures, two reopens, never two boards"; the new tests cover the single reopen. Low risk.

## 4. Bootstrap (c2997f2f3): OK, with a caveat
- Grep of tools/playtest, tools/phone_calls and .claude/skills: bootstrap callers are shell routes (m08r1_live, m09_*, m10_lib, a4/a6, se_dev, chat-background-shot, lighting-tour, note_preload_reload) and needs-baseline-capture.js. None relies on answering "Go below", "Fight", "Not yet" or an ending "Keep going" automatically (no match in those scripts). The tutorial and resume overlays are excluded from `isGameConfirm`, and `leaveConfirms:false` restores the old behaviour.
- Caveat (minor): the routes discard the result (`>/dev/null`), so if a confirm now stops bootstrap, the route proceeds with `settled:false` unnoticed. This only happens when a reload lands on such a confirm, which only the deduction/doom missions produce. Also, the match is on button labels alone, so any blocking dialog in another mission with a button starting "Not yet" or "Fight" would now stop bootstrap; none found in current m0x routes. The ending-check "Keep going" (End the mission / Keep going) is also left alone now in every mission, intended.
- Test and SKILL.md note are in place.

## 5. Lodge stats (acac4461f): in line
- Five suspects (menon, oduya, wrona, quayle, hargreaves): chaseSpeed 90, attackDamage 4, pauseToAttack true. m08 hostiles: chaseSpeed 70 to 100, attackDamage 3 to 4, pauseToAttack true; m08 has an identical 90/4 line (scenario line 1947). Previously engine defaults (the commit message says chase 145, punch 10; combat-config lists chase 120, punch 10), well above the norm. No `behavior` previously existed on these NPCs; `registerBehavior(id, sprite, npc?.behavior || {})` accepts it, no startHostile, so they stay calm until punched or ink-set.
- Ordering in the lodge fight design: suspects 4 < crowd (doormen, robed) 5 (fb_crowd_damage) < dim Dreamer melee 5 with a wave of 10 < later Manifest tiers 10, 12 and stands. Dim Dreamer melee 5 now sits below its wave of 10 as intended. Suspects hit 1 less than the crowd; fine for a verdict fight the player picks.
- Minor: suspects have no explicit maxHP (engine default 100, combat-config), unchanged from before; not part of this commit.

## Findings summary
- Blockers: none.
- Minor: (a) bootstrap routes discard the settled:false result; (b) no test for repeated failed-Finish reopens; (c) capped wave never fires on a player who stays outside 3 tiles (by design).
