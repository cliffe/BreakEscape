# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/deduction_case_scenario'

module BreakEscape
  # PR #231's two opt-in keys on scenarios/test_vish_keys: a helpdesk's triesLeftGlobal (the server reports the tries left
  # on each refusal) and a deduction quest's closedBy (the helpdesk's burn global closes the quest, and the server refuses
  # the hand-in itself). The browser half (casebook row, the call) is PROOF_STEPS.md's.
  class VishKeysTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PATH = Engine.root.join('scenarios/test_vish_keys/scenario.json.erb')
    QUEST = 'vish_clerk'
    BURN = 'vish_desk_burned'
    RIGHT = { 'staff_no' => '40517', 'manager' => 'Nell Brook' }.freeze
    WRONG = { 'staff_no' => '00000', 'manager' => 'Nobody' }.freeze
    CLOSED_TEXT = 'The staff desk has closed your request, so Nell cannot vouch for you.'

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
      @game = DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), @player, state: {
        'currentRoom' => 'front_office', 'unlockedRooms' => ['front_office'],
        'encounteredNPCs' => %w[vish_owner vish_clerk vish_guard vish_line], 'inventory' => []
      }, scenario: JSON.parse(ScenarioBinding.render(File.read(PATH))))
    end

    def state
      Game.find(@game.id).player_state
    end

    def globals
      state['globalVariables']
    end

    def ask(answers)
      post "/break_escape/games/#{@game.id}/helpdesk/request",
           params: { desk_id: 'vish_desk', username: 'k.penhale', what: 'password', answers: answers }, as: :json
      response.parsed_body
    end

    def hand_in
      post deduction_quest_game_url(@game), params: { suspect: QUEST }, as: :json
      response.parsed_body
    end

    def sync_globals(values)
      put sync_state_game_url(@game), params: { globalVariables: values }, as: :json
      response.parsed_body
    end

    # Both quest steps as the server sees them, so only the closure stands between the player and the hand-in
    def make_steps_true
      @game.reload
      @game.player_state['globalVariables']['pq_vish_talked'] = true
      @game.player_state['accountResets'] = { 'vish_owner' => { 'password' => true, 'mfa' => true } }
      @game.save!
    end

    def burn!
      2.times do
        body = ask(WRONG)
        assert_response :unprocessable_entity
        assert_not_equal true, globals[BURN], "refusal #{body.inspect} must not burn yet"
      end
      ask(WRONG)
      assert_response :unprocessable_entity
      assert_equal true, globals[BURN], 'the third wrong answer burns the desk'
    end

    test 'two refusals report the tries left, and the third burns the desk' do
      first = ask(WRONG)
      assert_response :unprocessable_entity
      assert_equal 2, first['triesLeft']
      assert_not_equal true, globals[BURN]

      second = ask(WRONG)
      assert_response :unprocessable_entity
      assert_equal 1, second['triesLeft'], 'the client writes this into vish_tries_left, which the last-chance line reads'
      assert_not_equal true, globals[BURN]

      third = ask(WRONG)
      assert_response :unprocessable_entity
      assert_equal true, globals[BURN]
      assert_equal 0, third['triesLeft']

      ask(RIGHT)
      assert_response :unprocessable_entity, 'a burned desk stays shut, even for the right answers'
      assert_equal 'unavailable', response.parsed_body['reason']
      assert_not state.dig('accountResets', 'vish_owner')
    end

    test 'the right answers are granted and the quest hands in' do
      ask(RIGHT)
      assert_response :ok
      assert_equal true, state.dig('accountResets', 'vish_owner', 'password')
      make_steps_true
      hand_in
      assert_response :ok
      assert_includes state.dig('deduction', 'quests'), QUEST
    end

    test 'after the burn the hand-in is refused, also on a fresh load, and nothing is written' do
      burn!
      make_steps_true
      body = hand_in
      assert_response :unprocessable_entity
      assert_equal 'quest closed', body['error']
      assert_nil state.dig('deduction', 'quests')
      assert_not_equal true, globals["pq_#{QUEST}_handed"]

      get "/break_escape/games/#{@game.id}/scenario", as: :json
      assert_response :success
      fresh = Game.find(@game.id)
      row = fresh.deduction_public_view(fresh.deduction_config)['quests'][QUEST]
      assert_equal BURN, row['closedBy']
      assert_equal CLOSED_TEXT, row['closedText']

      body = hand_in
      assert_response :unprocessable_entity
      assert_equal 'quest closed', body['error']
    end

    test 'a sync cannot clear the burn, so the hand-in stays refused' do
      burn!
      make_steps_true
      sync_globals(BURN => false)
      assert_response :success
      assert_equal true, globals[BURN], 'a sync cannot clear it'
      assert_equal 'quest closed', hand_in['error']
      assert_response :unprocessable_entity
    end

    test 'the closedBy memo is written once, never grows across syncs and never rides the sync response' do
      assert_equal [BURN], state['serverQuestClosedByGlobals']
      3.times { sync_globals('vish_vouched' => false) }
      assert_equal [BURN], state['serverQuestClosedByGlobals']
      assert_not_includes sync_globals('vish_vouched' => false).to_json, 'serverQuestClosedByGlobals'

      put sync_state_game_url(@game), params: { serverQuestClosedByGlobals: [], globalVariables: {} }, as: :json
      assert_response :success
      assert_equal [BURN], state['serverQuestClosedByGlobals'], 'a client-sent copy is ignored'
    end

    test 'the helpdesk burn memo is stored too, so a sync cannot set or clear it' do
      assert_includes state['serverHelpdeskBurnGlobals'], BURN
      sync_globals(BURN => true)
      assert_not_equal true, globals[BURN], 'a client cannot burn the desk for itself'
    end
  end
end
