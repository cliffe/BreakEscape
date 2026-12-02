require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/access_social_scenario'

# P10-S2, plan §11.9 "Verdicts, close, retry, favour", "The lock", "Server-written globals" and the four
# earn-path answers (inventory add, feed_post, submit_flag, a flag lock's /unlock).
module BreakEscape
  class DeductionRoutesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FLAG_ONE = 'flag{ded_one}'.freeze
    FLAG_TWO = 'flag{ded_two}'.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @saved_on_flag_submit = BreakEscape.configuration&.on_flag_submit
      BreakEscape.configuration.on_flag_submit = nil if BreakEscape.configuration
    end

    teardown do
      BreakEscape.configuration.on_flag_submit = @saved_on_flag_submit if BreakEscape.configuration
    end

    # The case scenario with a VM's flags on the station and a flag lock (flag one -> the station's
    # first reward, a cell grant_fact).
    def flag_scenario(with_case: true)
      s = DeductionCaseScenario.scenario.deep_dup
      s['flags'] = { 'target_vm' => { 'flag_1' => FLAG_ONE, 'flag_2' => FLAG_TWO } }
      lobby = s['rooms']['lobby']['objects']
      station = lobby.find { |o| o['id'] == 'station' }
      station['acceptsVms'] = ['target_vm']
      station['flags'] = ['target_vm:flag_1', 'target_vm:flag_2']
      lobby << { 'id' => 'flag_safe', 'type' => 'safe', 'name' => 'Flag safe', 'locked' => true,
                 'lockType' => 'flag', 'requires' => 'target_vm:flag_1' }
      s['social'].delete('deduction') unless with_case
      s
    end

    def game_for(scenario, state = {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: state, scenario: scenario)
    end

    def add_item(game, item)
      post inventory_game_url(game), params: { action_type: 'add', item: item }, as: :json
      response.parsed_body
    end

    def submit(game, flag)
      post flags_game_url(game), params: { flag: flag, stationId: 'station' }, as: :json
      response.parsed_body
    end

    def unlock_flag_safe(game, flag)
      post unlock_game_url(game), params: { targetType: 'object', targetId: 'flag_safe', attempt: flag, method: 'flag' },
                                  as: :json
      response.parsed_body
    end

    # ---------------------------------------------------------------- non-case answers (T5)
    # Recorded at the packet's starting commit (7346d7550), before its first app edit.
    test 'a non-case inventory add answer is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      body = add_item(game, { id: 'evidence', type: 'notes', name: 'Evidence' })
      assert_equal %w[facts success], body.keys.sort
      assert_equal %w[c_a_item plain_fact], body['facts'].keys.sort
    end

    test 'a non-case submit_flag answer is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      body = submit(game, FLAG_ONE)
      assert_equal %w[completedTasks flag flagId message rewards success testFlagAlias updatedTasks vmId], body.keys.sort
      assert_equal true, body['success']
      assert_equal [], body['completedTasks']
      assert_equal %w[grant_fact], body['rewards'].map { |r| r['type'] }
    end

    test 'a non-case flag lock /unlock answer is unchanged' do
      game = game_for(flag_scenario(with_case: false))
      body = unlock_flag_safe(game, FLAG_ONE)
      assert_equal %w[completedTasks rewards success type updatedTasks], body.keys.sort
      assert_equal %w[grant_fact], body['rewards'].map { |r| r['type'] }
    end

    test 'a non-case feed_post answer is unchanged' do
      game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: @player, scenario: AccessSocialScenario.scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby office], 'encounteredNPCs' => %w[jake] }
      )
      post feed_post_game_url(game), params: { npc_id: 'jake' }, as: :json
      body = response.parsed_body
      assert_equal %w[done fact index npcId person post seq site], body.keys.sort
    end
  end
end
