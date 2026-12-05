# pinnedSprite review R1

Branch `ca0/sprite-restore-at-create`, diff `main...cf411ccec` (19eae087d, cf411ccec). Read-only review; no tests run (all findings from the code).

Condition checklist:

1. Honoured only for a real catalogue key: **met.** `Game.pinned_sprite_in` (app/models/break_escape/game.rb:2367-2372) needs a String matching `/\A[a-z0-9_]+\z/` and `AvatarUnlocks.catalogue.key?`. Anything else returns nil, so the show guard (games_controller.rb:228-236) falls through to today's two redirects. The missing-key case returns before the catalogue is built, so real players pay nothing.
2. A test proves no client-writable path sets it: **mostly met, one gap (M1).** sync_state, deltas, every game-scoped write route, configuration, new_session and reset are exercised through real integration requests. One route is untested: game-creation params rendered raw into an ERB template. The test that claims to cover it uses a fixture that never renders those params.
3. Hand-added marker harmless and documented: **documented** (README_scenario_design.md:288, :302). "Harmless" is generous: it overrides every real player's own pick and skips their redirect. See m2; the M1 fix makes this moot.
4. Old restore paths stay as quiet no-ops: **met.** `restore!` returns nil with no file (avatar_swap.rb:152-168). session-stop.sh:36, run-take.sh:79/84, train-check.sh:132, snapshot-games.sh:26 and lth_game/run.sh:27 all check `-f` first.

## Blocker

None.

## Major

### M1. Game-creation `vm_ips_json` is rendered raw into some templates, a client route to `player.pinnedSprite` that the test does not exercise

Evidence:
- games_controller.rb:156-160 accepts `vm_ips_json` from any POST /games, Hacktivity mode included, with no IP validation, and stores it as `player_state['vm_ips']`.
- game.rb:8048-8050 copies it into the ERB `vm_context`.
- scenarios/m04_critical_failure/scenario.json.erb:91-98 (`vm_ip_for`) returns `vm_context['vm_ips'][title]` unescaped. It is used inside JSON strings at :1961, :2050 and :2078; m09 (:81-85) and m10 (:89-93) have the same helper. Standalone mode always takes this path. Hacktivity mode takes it when the set lacks that VM title or its ip.
- m04's own top-level `"player"` is at :606, before the injection points. Ruby's `JSON.parse` keeps the last duplicate key, so a payload that closes the string and its nesting, writes `"player":{"pinnedSprite":"..."}` and reopens a dummy key could in principle land a top-level `player` with the marker. `pinned_sprite_in` would then honour it. I have not built a working payload: the three uses sit at different depths, which makes it awkward, so treat this as plausible, not demonstrated.
- pinned_sprite_client_paths_test.rb:124-133 posts the payload against `ceo_exfil`, which has no `vm_ips`/flag interpolation, so the test passes without the payload ever reaching a template. README_scenario_design.md:302 and avatar_swap.rb:10-11 state "No client request can write it" as proven.

Impact on this feature: cosmetic. A player wears any catalogue sprite, locked ones included, and skips the configuration screen in their own game. The underlying raw interpolation is wider than the sprite: it could rewrite any scenario field in the player's own game. It predates this branch and needs its own ticket via AC0.

Fix (for this branch, small):
- In `Game#generate_scenario_data`, directly after `self.scenario_data = mission.generate_scenario_data(vm_context)` (game.rb:8054), strip the marker from template output: `self.scenario_data['player'].delete('pinnedSprite') if self.scenario_data['player'].is_a?(Hash)`. Do the same in tools/playtest/swap-scenario-game.rb after `JSON.parse` (:47). After that the only writer is `AvatarSwap.apply!`'s post-create `update_column`. No template content can produce the marker, whether from injection or a hand edit (this also resolves m2).
- Point the creation-params test at a mission whose template renders `vm_ips` (m04, or a small test scenario that interpolates `vm_ips` raw). Post a payload aimed at the top level and assert the marker is nil.
- Reword README:302 to "template output is stripped of it; only tooling writes it after create".

Follow-up, separate from this branch and for AC0: validate `vm_ips` values as IP addresses (IPAddr) in games#create, accept them only when `!Mission.hacktivity_mode?`, and change the three `vm_ip_for` helpers to emit through `json`/`to_json`.

## minor

### m1. The avatar lock now serialises other sessions' new-game.rb behind every take, for nothing

- avatar_swap.rb:123: `apply!` still takes `with_lock`, but it writes only this game's row.
- run-take.sh:73: `avatar_lock_hold` runs a blocking `flock 9` (avatar-lock.sh:17) for the whole take.

A playtest's new-game.rb in another worktree therefore blocks for the length of any running take. That was needed when the preference was swapped and is not needed now.

Fix: drop `with_lock` from `apply!` and the `avatar_lock_hold` line from run-take.sh. Keep `with_lock` in `restore!`, which still writes the preference for legacy files; restore-sprite.rb takes it itself. Update the run-take.sh header (:9-12) and video-takes SKILL.md, which say the lock is "still held for the run".

### m2. A hand-added marker in a scenario file is handled inconsistently

Only applies if M1's strip is not taken.
- games#create (games_controller.rb:190-202) still redirects on the preference and ignores `@game.pinned_sprite`, while show skips the redirect.
- `inject_player_preferences` returns early when the preference has no `selected_sprite` (game.rb:8314). A pinned game for a player who never chose a sprite therefore gets no `player.displayName` stamped.

Fix: take M1's strip, which removes the case. Otherwise mirror the `pinned_sprite` check in create, and move the early `return` so the pin and the name are injected even when `selected_sprite` is nil.

### m3. `new_session` drops the pin, so a restart in a take or playtest game shows the owner's sprite

- games_controller.rb:282/301 builds a new Game from the template plus the owner's preference. The pin is not carried.
- The old swap held for the whole run, restarts included, so this is a small regression for the very case the change guards against: the owner's avatar on screen.
- No tool calls new_session today (only the client's session-restart-confirm.js), so a blind or persona playtester pressing Restart is the exposure.

Fix: in `new_session`, after `new_game.save!`, carry `@game.pinned_sprite` across server-side: `if (pin = @game.pinned_sprite) then sd = new_game.scenario_data.deep_dup; (sd['player'] ||= {}).merge!('pinnedSprite' => pin, 'spriteSheet' => pin); new_game.update_column(:scenario_data, sd) end`. Add an assertion to the new_session test: a pinned game's new session carries the same pin. The existing test only asserts that the hostile payload does not set one.

### m4. `AvatarSwap.show_redirects?` re-implements the controller guard, and the two can drift

avatar_swap.rb:89-95 copies games_controller.rb:228-236 by hand. If the show guard gains a condition, the tooling still reports "no redirect".

Fix: move the guard into the model as `Game#sprite_choice_needed?(pref)` (pinned → false, else `!pref.sprite_selected? || !pref.sprite_valid_for_scenario?(scenario_data)`). Call it from both the controller, choosing the flash text by which check failed, and the tool.

### m5. swap-scenario-game.rb games still wear the owner's sprite

tools/playtest/swap-scenario-game.rb:75 injects the demo user's preference and never pins, so swap-tool playtests show the owner's avatar. This predates the branch: the old swap never covered this tool either. It is now a two-line fix.

Fix: after the final `g.save!` (:83), `require_relative 'lib/avatar_swap'` and call `AvatarSwap.apply!(g, pref, ENV['BE_SPRITE'])`, aborting with `AVATAR FAIL` as new-game.rb does.

## nit

- n1. avatar_swap.rb:145-149: `unpin!` deletes only `pinnedSprite` and leaves the `spriteSheet => pick` written at :128. Snapshot `game.scenario_data` before the write and put the snapshot back on failure.
- n2. test/tools/avatar_swap_test.rb:106-117: the test name says "the saved sprite moved", but it stubs `show_redirects?`. `shifted` is unused and `assert shifted` checks nothing. Rename it, and add a test that actually moves the preference mid-verify so the `saved sprite changed` branch (avatar_swap.rb:133-134) runs.
- n3. The marker reaches the browser. `filtered_scenario_for_bootstrap` (game.rb:2553) deep-dups `scenario_data`, so `scenario.player.pinnedSprite` is in the bootstrap JSON. It is harmless (the same key is already `playerSprite`), but `filtered['player']&.delete('pinnedSprite')` keeps tooling state off the client.
- n4. Keys with a hyphen (`hacker-red`, an NPC sheet) pass `choose` if offered but fail the regex, which gives a loud `AVATAR FAIL ... not honoured`. That is correct behaviour; one line in new-game.rb's help would save a confused run.
- n5. On a pinned game, the in-game character modal (`_modal.html.erb:178`, `_sprite_card.html.erb:5`) shows the owner's pick as selected. Choosing there writes the owner's preference and changes the sprite only until reload. This is tooling-only and acceptable; worth a sentence in the playtest SKILL.md.
- n6. docs/video/takes_v2.md:5 and takes_m02.md:5 name `SPRITE_SWITCHED`. They are historical notes, so leave them, but no live consumer of either log line exists, so the rename breaks nothing.

## Other checks (no finding)

- **View escaping:** show.html.erb:230 puts the pin into a single-quoted JS string. Only `[a-z0-9_]+` passes `pinned_sprite_in`, and the preference fallback is unchanged and model-validated. The hostile `"x');alert(1);//"` case is in pinned_sprite_show_test.rb:215.
- **Delta rule:** nothing new is synced. The marker lives in `scenario_data`; `SYNC_STATE_COLUMNS` excludes it (asserted). Client `syncScenarioPlayer` mutates only the local `window.gameScenario`.
- **Client sprite use:** preload (game.js:1508), player creation (player.js:221-228) and the HUD and portrait (player-avatar.js:27, game.js:1999-2002) all read `breakEscapeConfig.playerSprite` first. The pin reaches each of them; `characterSprites` also picks up the `spriteSheet` the tool writes.
- **Filename mapping:** `PlayerPreference.sprite_filename` is the identity (player_preference.rb:61), so a catalogue key is the texture key.
- **No player key:** `pinned_sprite_in` guards non-Hash values, `apply!` builds `player`, and `inject_player_preferences` does `||= {}`.
- **In-game name:** still from the preference (game.rb:8322). Fine.
- **Access:** skipping the redirect needs the marker, and with M1 fixed only server tooling can write it. The effect is cosmetic: avatar choice gates nothing else that I found.
- **Hacktivity:** game creation (game_slot_start_service.rb:51/59) passes no client data into `scenario_data`. user_anonymiser.rb:132 merges into `player` and keeps other keys.
- **Other writers:** carry_over.rb writes `globalVariables`/`importedGlobals` only, and room state is applied from `player_state` at read time (game.rb:3053). No import or upload routes exist (config/routes.rb).
- **Tests:** both controller tests drive real requests through games#show and the real write routes, with no stubs. avatar_swap_test runs the real new-game.rb against the test DB. Its two failure tests stub the verify helpers, which is fine for those branches. The one hollow test is the creation-params test (M1).

## Verdict

Fit to land once M1's strip lands (two lines in `generate_scenario_data` and swap-scenario-game.rb, plus a creation test against a template that renders `vm_ips`). m1 and m3 should go in the same train because both are small and change behaviour. m2 is moot with M1; m4, m5 and the nits can follow. The wider raw-`vm_ips` interpolation is pre-existing and goes to AC0 as its own security item.

Counts: B 0 / M 1 / m 5 / n 6.
