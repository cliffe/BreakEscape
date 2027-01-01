require 'test_helper'

module BreakEscape
  # Quayle's password reset is a vishing call: the player rings Siobhan's desk line, claims to be Professor
  # Quayle and answers the two recovery questions (the facts are in the lodge minutes). The reset lands in
  # accountResets and opens her mailbox; the third wrong answer stops the desk for that account (the second one carries the last-try warning).
  # Recovery answers are read from the scenario here and never written into this file.
  class LodgeQuayleVishTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO_PATH = File.expand_path('../../../scenarios/eh_lodge/scenario.json.erb', __dir__)
    QUAYLE = 'ded_l_quayle'.freeze
    LINE = 'ded_l_secretary_line'.freeze

    def scenario_data
      @scenario_data ||= JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def quayle_creds
      scenario_data['rooms'].values.flat_map { |room| Array(room['npcs']) }.find { |npc| npc['id'] == QUAYLE }['creds']
    end

    def right_answers
      quayle_creds['recovery'].slice(*scenario_data['helpdesks']['lodge_desk']['questions'])
    end

    def build_game(state = {})
      game = Game.new(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario_data: JSON.parse(scenario_data.to_json),
        player_state: { 'currentRoom' => 'lodge_foyer', 'unlockedRooms' => %w[lodge_foyer],
                        'inventory' => [], 'encounteredNPCs' => [LINE] }.merge(state)
      )
      assert game.deal_topic_clues!(seed: 1)
      game.prepare_scenario_data!
      game.save!
      game
    end

    def call_desk(game, answers)
      post "/break_escape/games/#{game.id}/helpdesk/request",
           params: { desk_id: 'lodge_desk', username: quayle_creds['username'], what: 'password', answers: answers },
           as: :json
    end

    test 'the lodge desk is served by the desk phone line, not the in-person Siobhan' do
      desk = scenario_data['helpdesks']['lodge_desk']
      assert_equal LINE, desk['npc']
      assert_equal 3, desk['maxTries']
      assert_nil desk['lastTryWarning'] # the last-try line is Siobhan's ink now, keyed on the tries-left global
      assert_equal 'lodge_reset_tries_left', desk['triesLeftGlobal']
      assert_equal 3, scenario_data['globalVariables']['lodge_reset_tries_left']
      assert_equal %w[staff_no manager], desk['questions']
    end

    # The `unlockedBy` global of her mailbox (the mailClient account the desk mails the reset to)
    def mailbox_global
      found = []
      walk = lambda do |node|
        case node
        when Hash
          found << node['unlockedBy'] if node['unlockedByReset'] == QUAYLE
          node.each_value { |v| walk.call(v) }
        when Array then node.each { |v| walk.call(v) }
        end
      end
      walk.call(scenario_data)
      assert_equal 1, found.size, 'one mailbox opens with her reset'
      assert_kind_of String, found.first
      found.first
    end

    test 'the phone pretext with both answers right records the reset and opens her mailbox' do
      game = build_game
      refute Game.find(game.id).quest_evidence_met?('helpdesk_reset', QUAYLE)
      name = mailbox_global
      refute game.player_state.dig('globalVariables', name), 'the mailbox is shut before the reset'
      call_desk(game, right_answers)
      assert_response :success, response.body
      fresh = Game.find(game.id)
      assert_equal true, fresh.player_state.dig('globalVariables', name), 'the reset opens her mailbox'
      assert fresh.quest_evidence_met?('helpdesk_reset', QUAYLE)
      assert_equal true, fresh.player_state['accountResets'][QUAYLE]['password']
    end

    test 'three wrong answers mean a short wait at the desk, never a closed route' do
      game = build_game
      wrong = right_answers.merge('manager' => 'Nobody At All')
      call_desk(game, wrong)
      assert_response :unprocessable_entity
      assert_equal 2, response.parsed_body['triesLeft']
      assert_nil response.parsed_body['warning']
      refute Game.find(game.id).player_state.dig('globalVariables', 'lodge_reset_burned')
      call_desk(game, wrong)
      assert_response :unprocessable_entity
      assert_equal 'refused', response.parsed_body['reason']
      assert_equal 1, response.parsed_body['triesLeft']
      assert_nil response.parsed_body['warning']
      refute Game.find(game.id).player_state.dig('globalVariables', 'lodge_reset_burned')
      call_desk(game, wrong)
      assert_response :unprocessable_entity
      assert_equal 'refused', response.parsed_body['reason']
      assert_equal 0, response.parsed_body['triesLeft']
      assert_nil response.parsed_body['warning']
      refute Game.find(game.id).player_state.dig('globalVariables', 'lodge_reset_burned'), 'no mistake closes the desk for good'
      call_desk(game, right_answers)
      assert_response :unprocessable_entity
      refute_equal 'unavailable', response.parsed_body['reason'] # a short wait, not a closed desk
      refute Game.find(game.id).quest_evidence_met?('helpdesk_reset', QUAYLE)
      travel 6.minutes do
        call_desk(game, right_answers)
        assert_response :success, response.body
        fresh = Game.find(game.id)
        assert fresh.quest_evidence_met?('helpdesk_reset', QUAYLE)
        assert_equal true, fresh.player_state.dig('globalVariables', mailbox_global), 'the desk serves again after the wait'
      end
    end

    test 'the desk answers unavailable until the room holding the desk phone line is earned' do
      game = build_game('encounteredNPCs' => [], 'currentRoom' => 'lodge_porch', 'unlockedRooms' => %w[lodge_porch])
      call_desk(game, right_answers)
      assert_response :unprocessable_entity
      assert_equal 'unavailable', response.parsed_body['reason']
      refute Game.find(game.id).quest_evidence_met?('helpdesk_reset', QUAYLE)
    end

    test 'the desk serves without a prior encounter once the phone line room is earned' do
      game = build_game('encounteredNPCs' => [])
      call_desk(game, right_answers)
      assert_response :success, response.body
      assert Game.find(game.id).quest_evidence_met?('helpdesk_reset', QUAYLE)
    end

    test 'the desk has no burn flag set on failure and the in-person desk no longer opens the form' do
      ink = File.read(File.expand_path('../../../scenarios/eh_lodge/ink/ded_l_secretary.ink', __dir__))
      refute_includes ink, '#helpdesk_request'
      line = File.read(File.expand_path('../../../scenarios/eh_lodge/ink/ded_l_secretary_line.ink', __dir__))
      assert_includes line, '#helpdesk_request:lodge_desk'
      refute_includes line, '#set_global:lodge_reset_burned'
      desk = scenario_data['helpdesks']['lodge_desk']
      assert_nil desk['onFailGlobal'], 'a wrong answer never closes the desk for good'
      assert_equal LINE, desk['phoneLine']
    end
  end
end
