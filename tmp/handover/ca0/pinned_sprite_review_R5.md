# pinnedSprite R5 merge review

Tip 0f12f4805 (clean auto-merge of main be768bf50 into e045856bf). Diff read: `git diff e045856bf 0f12f4805` over game.rb, games_controller.rb, scenario_binding.rb, app/views (no view changes).

## Tests run

- pinned_sprite_show_test, pinned_sprite_client_paths_test, avatar_swap_test, swap_scenario_game_test, plus T446's vm_ips_json_test, test/lib/vm_ips_test, vm_context_precedence_test (the last is under test/models/break_escape/, not test/unit): 59 runs, 273 assertions, 1 failure, 0 errors, 1 skip (the skip is the hyphenated-key guard at pinned_sprite_show_test.rb:91, unchanged). vm_context_precedence_test alone: 2 runs, 0 failures.
- The one failure is the m09 test (finding B1).

## Answers to the four questions

1. Strip order. Still correct. game.rb:8089 renders `mission.generate_scenario_data(vm_context)`, then 8093 `strip_pinned_sprite!(scenario_data)`, then inject_player_preferences. T446's change (8075-8086) only edits vm_context before the render, and the new `json_text` helper (scenario_binding.rb:115) only escapes values inside the template. Nothing T446 added writes to scenario_data['player'] after the strip. The before_create backstop is untouched.
2. Controller. `show` (games_controller.rb:233) still uses the single `sprite_choice_problem` guard with both redirects, no duplicate. `new_session` still calls `carry_pinned_sprite_from` (line 311). `create` has only T446's standalone_config gating; the merge lost nothing of ours. `sprite_choice_needed?` is now defined and public (game.rb:2400, 2410) but has no caller in app/; it is a thin wrapper kept for tests/tools (see n1).
3. m09 test. It does not pass vacuously, it fails. Both m09 sites (scenario.json.erb:1776, 2640) now print `json_text(...)`, and m04 and m10 do the same, so no shipped template interpolates vm_ips raw. The planting payload comes back escaped and `JSON.parse(render_m09(payload)).dig('player','pinnedSprite')` is nil, so the precondition at pinned_sprite_client_paths_test.rb:166-167 fails. The payload would also now be dropped by VmIps.sanitise (not a valid address), so the second half (line 175, `made.player_state['vm_ips'].values` includes payload) can no longer hold either: POST /games stores only clean addresses.
4. Other conflicts by meaning. None in the merged files. One side effect: standalone_flags and flag_hints_xml params are now ignored in Hacktivity mode (games_controller.rb:155-163); the test 'game creation params that carry no template payload' posts them without a vm_set and still passes, and its second POST (`vm_set_id: 'x'`) is just a no-op there. vm_ips/flags are no longer a route to the template in Hacktivity mode, so the "client data reaches the template" threat that the strip guarded is narrower than R1-R4 assumed. The strip is still the right defence in depth (before_create covers non-template paths, and templates may regress to raw interpolation).

## Findings

### B1 (blocker for the train hash): m09 hostile-vm_ips test fails after the merge
pinned_sprite_client_paths_test.rb:125-179 (`planting_vm_ip`, `render_m09`, test at 164). T446 escapes vm_ips in every template and sanitises it at create, so no template path can plant the marker. Test is red on the merged tip.
Fix: replace the template route with one that still exercises Game#generate_scenario_data end to end. Keep the test name and the final assertions (nil marker, nil pinned_sprite, real scenario), and drop `planting_vm_ip`, `render_m09`, M09 and SENTINEL:

```ruby
test 'a template that emits player.pinnedSprite leaves no marker on the created game' do
  planted = Mission.find(@mission.id).method(:generate_scenario_data) # keep original for shape
  hostile = ->(_ctx = {}) { { 'player' => { 'pinnedSprite' => 'female_scientist_v2', 'id' => 'player' }, 'rooms' => { 'r' => {} }, 'startRoom' => 'r' } }
  Mission.stub_any_instance(:generate_scenario_data, hostile) do   # or Minitest stub on the mission instance the game loads
    post games_url, params: { mission_id: @mission.id }
  end
  made = Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).order(:id).last
  assert made
  assert_nil marker(made)
  assert_nil made.pinned_sprite
end
```

If the suite has no any_instance stub helper, build the Game directly: `g = Game.new(player: @player, mission: @mission); g.mission.define_singleton_method(:generate_scenario_data) { |_c| hostile_hash }; g.save!; assert_nil g.scenario_data.dig('player','pinnedSprite')`. Add a second case for the before_create backstop (set scenario_data to the hostile hash up front, `generate_scenario_data` returns early when present, save, assert stripped), which covers the path the strip call at game.rb:8093 skips. The existing hand-built unit test of `strip_pinned_sprite!` (line 191) stays.

### m1: stale comments that describe the pre-T446 threat
- pinned_sprite_client_paths_test.rb:8-9 and 125-127 say the params "feed the scenario template" and that "m09 renders vm_ips raw". Both are false on this tip. Reword to "templates escape vm_ips (json_text) and VmIps drops non-addresses; the strip is the second layer".
- game.rb:8091-8092 comment "whatever was interpolated into the template" is still accurate and can stay.

### n1: `sprite_choice_needed?` has no app caller
game.rb:2400. Fine as a test/tool helper; delete only if grep of tools/ and test/ also finds none.

### n2: the 'no template payload' test's name
pinned_sprite_client_paths_test.rb:~182. Its Hacktivity-mode branch is now covered by T446's own vm_ips_json_test; the test still proves the marker stays nil, so no change needed.

R5: 1B/0M/1m
