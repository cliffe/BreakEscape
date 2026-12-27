require 'test_helper'
require_relative '../../support/network_ops_scenario'

# EH1 9A carriedRecord: a finished run's story snapshot holds the techniques held, the machines
# each worked on, an upgrade and the role, written only by the server, for a later mission to import.
module BreakEscape
  class CarriedRecordTest < ActiveSupport::TestCase
    PREFIX = 'eh_x'.freeze
    TECHS = %w[factory_accounts build_flaw listing_flaw].freeze
    NAMES = (TECHS.flat_map { |t| ["#{PREFIX}_t_#{t}", "#{PREFIX}_k_#{t}"] } + ["#{PREFIX}_u_tension_wrench", "#{PREFIX}_role"]).freeze
    DEFAULTS = NAMES.to_h { |n| [n, n.include?('_k_') ? 0 : (n.end_with?('_role') ? '' : false)] }.freeze
    AIM = {
      'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active', 'missionConclusion' => true,
      'concludeRequires' => { 'tasksCompleted' => %w[done], 'globals' => %w[debrief_played] },
      'tasks' => [{ 'taskId' => 'done', 'title' => 'Done', 'type' => 'manual', 'status' => 'active' }]
    }.freeze
    WRENCH = { 'id' => 'wrench_good', 'type' => 'tension_wrench', 'name' => 'Better wrench', 'takeable' => true }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      @source = Mission.create!(name: 'm93_carried_source', display_name: 'Source', difficulty_level: 1)
      @reader = Mission.create!(name: 'm94_carried_reader', display_name: 'Reader', difficulty_level: 1)
    end

    def source_scenario(block: true)
      data = NetworkOpsScenario.techniques_scenario
      data['globalVariables'] = data['globalVariables'].merge('debrief_played' => false).merge(DEFAULTS)
      data['exportGlobals'] = NAMES.dup
      data['objectives'] = [AIM.deep_dup]
      data['rooms']['lobby']['objects'] << WRENCH.dup
      if block
        data['carriedRecord'] = { 'prefix' => PREFIX, 'techniques' => TECHS.dup,
                                  'upgrades' => { 'tension_wrench' => { 'id' => 'wrench_good' } }, 'role' => true }
      end
      data
    end

    def source_game(block: true)
      game = Game.create!(mission: @source, player: @player, scenario_data: source_scenario(block: block))
      game.player_state['objectivesState'] = { 'tasks' => { 'done' => { 'status' => 'completed' } }, 'aims' => {} }
      game.save!
      game
    end

    def card(id)
      { 'id' => id, 'type' => 'technique_card', 'name' => "Field note #{id}", 'takeable' => true }
    end

    # Two techniques held (factory on two machines, build on one), the wrench held, a role picked.
    def play!(game)
      game.player_state['inventory'] = [card('card_factory'), card('card_build'), WRENCH.dup]
      game.player_state['opsKnack'] = { 'factory_accounts' => %w[sam_pc print_srv], 'build_flaw' => %w[sam_pc] }
      game.player_state['opsFindings'] = { 'sam_pc.web.factory_login' => 'c1', 'print_srv.queue.spool' => 'c2' }
      game.player_state[PlayerRoles::ROLE_STATE_KEY] = 'examiner'
      game.save!
      game
    end

    def finish(game)
      game.player_state['globalVariables']['debrief_played'] = true
      game.save!
      game.conclude_mission!
      game.reload
    end

    def snapshot(game)
      game.player_state.dig(CarryOver::SNAPSHOT_KEY, 'globals')
    end

    EXPECTED = DEFAULTS.merge("#{PREFIX}_t_factory_accounts" => true, "#{PREFIX}_k_factory_accounts" => 2,
                              "#{PREFIX}_t_build_flaw" => true, "#{PREFIX}_k_build_flaw" => 1,
                              "#{PREFIX}_u_tension_wrench" => true, "#{PREFIX}_role" => 'examiner').freeze

    test 'a finished game: every name in the snapshot, with the right values' do
      snap = snapshot(finish(play!(source_game)))
      assert_equal EXPECTED, snap.slice(*NAMES)
    end

    test 'a game never finished has no snapshot, and a later mission imports only the defaults' do
      game = play!(source_game)
      game.player_state['globalVariables']['debrief_played'] = true
      game.save!
      assert_nil game.reload.player_state[CarryOver::SNAPSHOT_KEY]
      reader = Game.create!(mission: @reader, player: @player, scenario_data: reader_scenario)
      assert_equal false, reader.scenario_data['globalVariables']['held_factory']
      assert_equal 0, reader.scenario_data['globalVariables']['factory_machines']
      assert_equal false, reader.scenario_data['importedGlobals']['held_factory']['found']

      finish(game)
      later = Game.create!(mission: @reader, player: @player, scenario_data: reader_scenario)
      assert_equal true, later.scenario_data['globalVariables']['held_factory']
    end

    test 'a browser write of a carried name is refused and never reaches the snapshot' do
      game = source_game
      assert_includes game.client_unwritable_global_names, "#{PREFIX}_role"
      game.merge_global_variables!({ "#{PREFIX}_t_build_flaw" => true, "#{PREFIX}_k_factory_accounts" => 99,
                                     "#{PREFIX}_role" => 'made_up_role' })
      game.save!
      globals = game.reload.player_state['globalVariables']
      assert_not_equal true, globals["#{PREFIX}_t_build_flaw"]
      assert_not_equal 99, globals["#{PREFIX}_k_factory_accounts"]
      assert_not_equal 'made_up_role', globals["#{PREFIX}_role"]
      assert_equal DEFAULTS, snapshot(finish(game)).slice(*NAMES)
    end

    test 'sync_state\'s narrow row knows the names without scenario_data' do
      game = source_game
      narrow = Game.select(*GamesController::SYNC_STATE_COLUMNS).find(game.id)
      assert_not narrow.has_attribute?(:scenario_data)
      assert_empty NAMES - narrow.client_unwritable_global_names
    end

    def reader_scenario
      {
        'startRoom' => 'lobby',
        'rooms' => { 'lobby' => { 'connections' => {}, 'objects' => [] } },
        'globalVariables' => {},
        'importGlobals' => [
          { 'from' => 'm93_carried_source', 'var' => "#{PREFIX}_t_factory_accounts", 'as' => 'held_factory', 'default' => false },
          { 'from' => 'm93_carried_source', 'var' => "#{PREFIX}_k_factory_accounts", 'as' => 'factory_machines', 'default' => 0 }
        ]
      }
    end

    test 'a later mission imports two of them with as' do
      finish(play!(source_game))
      reader = Game.create!(mission: @reader, player: @player, scenario_data: reader_scenario)
      assert_equal true, reader.scenario_data['globalVariables']['held_factory']
      assert_equal 2, reader.scenario_data['globalVariables']['factory_machines']
      assert_equal 2, reader.player_state['globalVariables']['factory_machines']
    end

    test 'a scenario without the block: the snapshot is the globals exactly as they were' do
      game = play!(source_game(block: false))
      game.player_state['globalVariables']['debrief_played'] = true
      game.save!
      before = game.player_state['globalVariables'].to_json
      game.conclude_mission!
      game.reload
      assert_equal before, snapshot(game).to_json
      assert_empty game.client_unwritable_global_names & NAMES

      # The same play with the block does change the snapshot.
      assert_equal EXPECTED, snapshot(finish(play!(source_game))).slice(*NAMES)
    end

    def snapshot_holding(inventory, upgrade: { 'id' => 'wrench_good' })
      game = play!(source_game)
      game.scenario_data['carriedRecord']['upgrades']['tension_wrench'] = upgrade
      game.player_state['inventory'] = inventory
      game.save!
      snapshot(finish(game))
    end

    test 'a forged or wrongly typed technique card or upgrade is not held' do
      forged = BreakEscape::ItemIdentity::CLIENT_ADDED_MARKER
      [[card('card_factory').merge(forged => true), WRENCH.merge(forged => true)],
       [card('card_factory').merge('type' => 'notes'), WRENCH.merge('type' => 'notes')]].each do |inventory|
        snap = snapshot_holding(inventory)
        assert_equal false, snap["#{PREFIX}_t_factory_accounts"]
        assert_equal false, snap["#{PREFIX}_u_tension_wrench"]
      end
    end

    test 'an upgrade by type needs an authored item of that type' do
      by_type = { 'type' => 'tension_wrench' }
      assert_equal true, snapshot_holding([WRENCH.dup], upgrade: by_type)["#{PREFIX}_u_tension_wrench"]
      pretend = card('card_factory').merge('type' => 'tension_wrench')
      assert_equal false, snapshot_holding([pretend], upgrade: by_type)["#{PREFIX}_u_tension_wrench"]
    end

    test 'a knack machine with no confirmed weakness is not counted' do
      game = play!(source_game)
      game.player_state['opsFindings'] = { 'sam_pc.web.factory_login' => 'c1', 'print_srv.queue.spool' => 'u2' }
      game.save!
      assert_equal 1, snapshot(finish(game))["#{PREFIX}_k_factory_accounts"]
    end

    test 'the task-completion ending writes the names' do
      game = play!(source_game)
      game.player_state['objectivesState'] = { 'tasks' => {}, 'aims' => {} }
      game.player_state['globalVariables']['debrief_played'] = true
      game.save!
      assert game.complete_task!('done')[:success]
      assert_equal EXPECTED, snapshot(game.reload).slice(*NAMES)
    end

    test 'a card handed over before the credits reads false; its machine count stays' do
      game = finish(play!(source_game))
      assert_equal true, snapshot(game)["#{PREFIX}_t_factory_accounts"]
      game.player_state['inventory'].reject! { |item| item['id'] == 'card_factory' }
      game.save!
      game.conclude_mission!
      snap = snapshot(game.reload)
      assert_equal false, snap["#{PREFIX}_t_factory_accounts"]
      assert_equal 2, snap["#{PREFIX}_k_factory_accounts"]
    end

    test 'Restart then finish again: the newest values' do
      game = finish(play!(source_game))
      game.reset_player_state!
      game.save!
      game.reload
      game.player_state['objectivesState'] = { 'tasks' => { 'done' => { 'status' => 'completed' } }, 'aims' => {} }
      game.player_state['inventory'] = [card('card_listing')]
      game.player_state['opsKnack'] = { 'listing_flaw' => %w[sam_pc] }
      game.player_state['opsFindings'] = { 'sam_pc.web.quiet_leak' => 'c1' }
      game.save!
      snap = snapshot(finish(game))
      assert_equal DEFAULTS.merge("#{PREFIX}_t_listing_flaw" => true, "#{PREFIX}_k_listing_flaw" => 1,
                                  "#{PREFIX}_role" => 'examiner'), snap.slice(*NAMES)
    end
  end
end
