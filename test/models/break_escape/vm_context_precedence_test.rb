# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/fake_hacktivity_vm'

module BreakEscape
  # Game#generate_scenario_data with a live VmSet (Hacktivity mode through FakeHacktivityVm, as
  # vm_set_gate_test does, not a hacktivity_mode? stub): the set's addresses and flags reach the
  # rendered m04 scenario, and flags_by_vm / vm_ips also held in player_state never replace them.
  class VmContextPrecedenceTest < ActiveSupport::TestCase
    SET_ID = 11
    JUMP_IP = '172.31.4.10'
    KALI_IP = '172.31.4.11'
    REAL_FLAGS = %w[flag{real_scan} flag{real_ftp} flag{real_privesc} flag{real_erlang}].freeze

    VmFlag = Struct.new(:flag_key, :position, :id)
    Vm = Struct.new(:id, :title, :ip_address, :enable_console, :flags)
    Batch = Struct.new(:id, :event_id)

    setup do
      @player = break_escape_demo_users(:test_user)
      @mission = Mission.find_or_create_by!(name: 'm04_critical_failure') do |m|
        m.display_name = 'Critical Failure'
        m.published = true
        m.difficulty_level = 3
        m.secgen_scenario = 'break_escape/safetynet/m04_critical_failure.xml'
      end
      Game.where(mission: @mission, player: @player).delete_all

      set = FakeHacktivityVm::FakeSet.new(id: SET_ID, user_id: @player.id)
      set.sec_gen_batch = Batch.new(5, 7)
      jump_flags = REAL_FLAGS.each_with_index.map { |k, i| VmFlag.new(k, i, 100 + i) }
      set.vms = [Vm.new(1, 'kali', KALI_IP, true, []), Vm.new(2, 'bms_jump_server', JUMP_IP, false, jump_flags)]
      FakeHacktivityVm.install!(sets: [set])
    end

    teardown do
      FakeHacktivityVm.uninstall!
    end

    def kali_terminal(game)
      game.scenario_data['rooms'].each_value do |room|
        Array(room['objects']).each do |obj|
          return obj if obj.is_a?(Hash) && obj['vm'].is_a?(Hash) && obj['observations'].to_s.include?('BMS jump server')
        end
      end
      nil
    end

    def create_game(extra_state)
      game = Game.new(mission: @mission, player: @player)
      game.player_state = { 'vm_set_id' => SET_ID }.merge(extra_state)
      game.save!
      game
    end

    test 'the VmSet supplies the rendered addresses and flags' do
      assert Mission.hacktivity_mode?, 'FakeHacktivityVm should put the engine in Hacktivity mode'
      game = create_game({})

      expected = REAL_FLAGS.each_with_index.to_h { |f, i| ["flag_#{i + 1}", f] }
      assert_equal expected, game.scenario_data['flags']['bms_jump_server']
      terminal = kali_terminal(game)
      assert_equal KALI_IP, terminal['vm']['ip']
      assert_includes terminal['observations'], JUMP_IP
    end

    test 'player_state flags_by_vm and vm_ips do not replace the VmSet values' do
      game = create_game(
        'vm_ips' => { 'bms_jump_server' => '10.99.99.99', 'kali' => '10.99.99.98' },
        'flags_by_vm' => { 'bms_jump_server' => ['flag{player_chosen}'], 'kali' => ['flag{player_kali}'] }
      )

      expected = REAL_FLAGS.each_with_index.to_h { |f, i| ["flag_#{i + 1}", f] }
      assert_equal expected, game.scenario_data['flags']['bms_jump_server']
      terminal = kali_terminal(game)
      assert_equal KALI_IP, terminal['vm']['ip']
      assert_includes terminal['observations'], JUMP_IP

      rendered = JSON.generate(game.scenario_data)
      %w[10.99.99.99 10.99.99.98 flag{player_chosen} flag{player_kali}].each do |value|
        assert_not_includes rendered, value
      end
    end
  end
end
