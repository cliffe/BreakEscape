# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # POST /games with vm_ips_json, through the real create path (controller, Game callbacks and
  # the m04 ERB render). The map is standalone-only, safe VM names and plain addresses only, and
  # a quote-breaking value never changes a scenario field.
  class VmIpsJsonTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    HOSTILE = '1.2.3.4", "INJECTED_KEY": "pwned", "objectives": [], "x": "'

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'm04_critical_failure') do |m|
        m.display_name = 'Critical Failure'
        m.published = true
        m.difficulty_level = 3
        m.secgen_scenario = 'break_escape/safetynet/m04_critical_failure.xml'
      end
      Game.where(mission: @mission, player: @player).delete_all
      @original_gate = BreakEscape.configuration.can_create_game
      BreakEscape.configuration.can_create_game = nil
    end

    teardown do
      BreakEscape.configuration.can_create_game = @original_gate
    end

    def create_game(params)
      assert_difference 'Game.count', 1 do
        post games_url, params: { mission_id: @mission.id }.merge(params)
      end
      Game.where(mission: @mission, player: @player).order(:id).last
    end

    def kali_terminal(game)
      game.scenario_data['rooms'].each_value do |room|
        Array(room['objects']).each do |obj|
          return obj if obj.is_a?(Hash) && obj['vm'].is_a?(Hash) && obj['observations'].to_s.include?('BMS jump server')
        end
      end
      nil
    end

    def in_hacktivity_mode
      Mission.singleton_class.class_eval do
        alias_method :__orig_hacktivity_mode?, :hacktivity_mode?
        define_method(:hacktivity_mode?) { true }
      end
      yield
    ensure
      Mission.singleton_class.class_eval do
        alias_method :hacktivity_mode?, :__orig_hacktivity_mode?
        remove_method :__orig_hacktivity_mode?
      end
    end

    test 'standalone: a valid address reaches the scenario text and the vm block' do
      game = create_game(vm_ips_json: { bms_jump_server: '10.20.30.40', kali: '10.20.30.41' }.to_json)

      assert_equal({ 'bms_jump_server' => '10.20.30.40', 'kali' => '10.20.30.41' }, game.player_state['vm_ips'])
      terminal = kali_terminal(game)
      assert terminal, 'kali terminal not found in m04'
      assert_includes terminal['observations'], '10.20.30.40'
      assert_equal '10.20.30.41', terminal['vm']['ip']
    end

    test 'standalone: a quote-breaking address is dropped and changes no scenario field' do
      baseline = create_game({})
      baseline_objectives = baseline.scenario_data['objectives']
      baseline_player = baseline.scenario_data['player']
      baseline_terminal = kali_terminal(baseline)
      Game.where(mission: @mission, player: @player).delete_all

      game = create_game(vm_ips_json: { bms_jump_server: HOSTILE, kali: HOSTILE, 'bad name"': '1.1.1.1',
                                        ok_vm: '10.0.0.9' }.to_json)

      assert_equal({ 'ok_vm' => '10.0.0.9' }, game.player_state['vm_ips'])
      assert_not_includes JSON.generate(game.scenario_data), 'INJECTED_KEY'
      assert_equal baseline_objectives, game.scenario_data['objectives']
      assert_equal baseline_player, game.scenario_data['player']
      terminal = kali_terminal(game)
      assert_equal baseline_terminal['observations'], terminal['observations']
      assert_equal baseline_terminal['vm'], terminal['vm']
    end

    test 'standalone: vm_ips_json that is not an object stores nothing' do
      game = create_game(vm_ips_json: '["10.0.0.1"]')
      assert_nil game.player_state['vm_ips']
    end

    test 'a stored hostile vm_ips (an older game carried forward) is re-checked at render' do
      game = Game.new(mission: @mission, player: @player)
      game.player_state = { 'vm_ips' => { 'bms_jump_server' => HOSTILE, 'kali' => '10.1.1.1' } }
      game.save!

      assert_not_includes JSON.generate(game.scenario_data), 'INJECTED_KEY'
      assert_not_includes JSON.generate(game.scenario_data), 'pwned'
      assert_equal '10.1.1.1', kali_terminal(game)['vm']['ip']
    end

    test 'hacktivity mode: client vm_ips_json and flag hints are ignored' do
      in_hacktivity_mode do
        game = create_game(vm_ips_json: { bms_jump_server: '10.20.30.40' }.to_json,
                           standalone_flags: 'flag{client_chosen}')

        assert_nil game.player_state['vm_ips']
        assert_nil game.player_state['standalone_flags']
        assert_nil game.player_state['flags_by_vm']
        assert_not_includes kali_terminal(game)['observations'], '10.20.30.40'
      end
    end
  end
end
