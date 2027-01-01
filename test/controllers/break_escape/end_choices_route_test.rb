# frozen_string_literal: true

require 'test_helper'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'

module BreakEscape
  # GET /games/:id/end_choices (owner playtest 29 Dec, point 3): Play again / Next mission after a case's credits.
  # Nothing before the run has concluded; the next mission only when this player may open it (published, and the
  # host's can_create_game hook allows it); a hidden next mission leaves no trace in the game page or in any answer.
  class EndChoicesRouteTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    NEXT_NAME = 'secgen_vm_lab'
    HIDDEN_NAME = 'test_unpublished'
    HIDDEN_MARKS = [HIDDEN_NAME, 'Unpublished Test', 'nextMission'].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def scenario(end_choices)
      relic = TopicCluesTest.new('relic').relic_data
      sc = ::DeductionCaseScenario.scenario.merge('social' => relic['social'], 'logSources' => relic['logSources'])
      sc['objectives'] = [
        { 'aimId' => 'aim_end', 'title' => 'The end', 'scored' => false, 'missionConclusion' => true,
          'concludeRequires' => { 'globals' => ['pq_finale'] },
          'tasks' => [{ 'taskId' => 't_end', 'title' => 'Leave', 'type' => 'custom', 'scored' => false }] }
      ]
      sc['endChoices'] = end_choices unless end_choices.nil?
      sc
    end

    def make_game(end_choices = { 'nextMission' => NEXT_NAME }, player: @player)
      game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: player, scenario_data: scenario(end_choices))
      game.player_state['globalVariables'] ||= {}
      game.save!
      game
    end

    def choices(game)
      get end_choices_game_url(game), as: :json
      assert_response :success
      JSON.parse(response.body)
    end

    def conclude(game)
      game.reload.player_state['globalVariables']['pq_finale'] = true
      game.save!
      post conclude_game_url(game)
      assert JSON.parse(response.body)['success'], 'the conclude goes through'
    end

    def with_config(key, value)
      was = BreakEscape.configuration.public_send(key)
      BreakEscape.configuration.public_send("#{key}=", value)
      yield
    ensure
      BreakEscape.configuration.public_send("#{key}=", was)
    end

    test 'before the conclusion: not available, and the game page keeps showLines only' do
      game = make_game({ 'nextMission' => NEXT_NAME, 'showLines' => true })
      assert_equal({ 'available' => false }, choices(game))

      get game_url(game)
      assert_response :success
      refute_includes response.body, NEXT_NAME, 'the game page names no next mission'
      refute_includes response.body, 'nextMission'
      filtered = game.reload.filtered_scenario_for_bootstrap
      assert_equal({ 'showLines' => true }, filtered['endChoices'])
    end

    test 'after the conclusion: Play again by the new-case route and the next mission the player may open' do
      game = make_game
      conclude(game)
      body = choices(game)
      assert_equal true, body['available']
      assert_equal 'reset', body['playAgain'], 'standalone offers the page\'s own new case'
      mission = break_escape_missions(:secgen_vm_lab)
      assert_equal({ 'title' => mission.display_name, 'url' => mission_path(mission, next: 1) }, body['next'])
    end

    test 'playAgain false turns Play again off' do
      game = make_game({ 'nextMission' => NEXT_NAME, 'playAgain' => false })
      conclude(game)
      body = choices(game)
      assert_equal true, body['available']
      refute body.key?('playAgain')
      assert body.key?('next')
    end

    test 'a next mission the player may not open leaves no trace: unpublished' do
      game = make_game({ 'nextMission' => HIDDEN_NAME })
      get game_url(game)
      HIDDEN_MARKS.each { |m| refute_includes response.body, m, 'the game page' }
      conclude(game)
      get end_choices_game_url(game), as: :json
      assert_response :success
      HIDDEN_MARKS.each { |m| refute_includes response.body, m, 'the answer' }
      body = JSON.parse(response.body)
      assert_equal true, body['available']
      refute body.key?('next')
      assert_equal 'reset', body['playAgain']
    end

    test 'a next mission the host refuses (can_create_game) is not offered; allowed when the hook says yes' do
      game = make_game
      conclude(game)
      with_config(:can_create_game, ->(_player, _mission) { false }) do
        get end_choices_game_url(game), as: :json
        assert_response :success
        refute_includes response.body, NEXT_NAME
        refute JSON.parse(response.body).key?('next')
      end
      with_config(:can_create_game, ->(_player, mission) { mission.name == NEXT_NAME }) do
        assert choices(game).key?('next'), 'offered when the hook allows it'
      end
    end

    test 'a missing or own mission gives no next entry' do
      game = make_game({ 'nextMission' => 'no_such_mission' })
      conclude(game)
      refute choices(game).key?('next')

      own = make_game({ 'nextMission' => 'ceo_exfil' })
      conclude(own)
      refute choices(own).key?('next')
    end

    test 'without the setting: not available even after the conclusion, and no endChoices in the bootstrap' do
      game = make_game(nil)
      conclude(game)
      assert_equal({ 'available' => false }, choices(game))
      refute game.reload.filtered_scenario_for_bootstrap.key?('endChoices')
    end

    test 'a restarted run hides the choices' do
      game = make_game
      conclude(game)
      assert_equal true, choices(game)['available']
      game.reload.player_state[Game::RUN_RESTARTED_KEY] = true
      game.save!
      assert_equal({ 'available' => false }, choices(game))
    end

    test "another player's game is refused and names nothing" do
      other = break_escape_demo_users(:other_user)
      theirs = make_game(player: other)
      theirs.player_state['globalVariables']['pq_finale'] = true
      assert theirs.conclude_mission![:concluded]
      get end_choices_game_url(theirs), as: :json
      assert_response :forbidden
      refute_includes response.body, NEXT_NAME
      refute_includes response.body, 'playAgain'
    end

    # --- Play again deals a different mystery ---

    def signature(game)
      DeductionDeal.mystery_signature(game.reload.scenario_data)
    end

    # A dealt, concluded game, and the seed it was dealt with.
    def dealt_and_concluded
      game = make_game({})
      game.deal_topic_clues!(seed: 9)
      game.save!
      conclude(game)
      assert signature(game), 'the game is dealt'
      game.reload
    end

    # DeductionDeal.new_seed gives `seeds` in turn, then the last one for ever. Each deal takes two (case, topics).
    def with_seeds(*seeds)
      was = DeductionDeal.method(:new_seed)
      DeductionDeal.define_singleton_method(:new_seed) { seeds.size > 1 ? seeds.shift : seeds.first }
      yield
    ensure
      DeductionDeal.define_singleton_method(:new_seed, was)
    end

    def with_failing_deal
      was = TopicClues.method(:deal)
      TopicClues.define_singleton_method(:deal) { |*, **| raise TopicClues::DealFailed, 'no deal' }
      yield
    ensure
      TopicClues.define_singleton_method(:deal, was)
    end

    # The mission renders the fixture case afresh, as a real case mission renders its own.
    def with_case_render
      fresh = scenario({})
      was = Mission.instance_method(:generate_scenario_data)
      Mission.define_method(:generate_scenario_data) { |*| fresh.deep_dup }
      yield
    ensure
      Mission.define_method(:generate_scenario_data, was)
    end

    test 'Play again (reset) draws again until the mystery differs' do
      game = dealt_and_concluded
      before = signature(game)
      with_case_render do
        with_seeds(9, 9, 9, 9, 9, 10) { post reset_game_url(game), params: { newCase: true }, as: :json }
      end
      assert JSON.parse(response.body)['success'], response.body
      refute_equal before, signature(game)
      assert_equal 10, game.scenario_data.dig('social', 'deduction', 'topicClues', 'dealt', 'seed')
    end

    test 'Play again when every draw repeats: 20 draws, then carry on with the last' do
      game = dealt_and_concluded
      before = signature(game)
      draws = 0
      was = DeductionDeal.method(:new_seed)
      DeductionDeal.define_singleton_method(:new_seed) { draws += 1; 9 }
      begin
        with_case_render { post reset_game_url(game), params: { newCase: true }, as: :json }
      ensure
        DeductionDeal.define_singleton_method(:new_seed, was)
      end
      assert JSON.parse(response.body)['success'], response.body
      assert_equal before, signature(game)
      assert_equal (DeductionDeal::MYSTERY_DRAWS * 2) + 1, draws, 'two a draw, one for the tides'
    end

    test 'Play again (new_session) draws again, and a second press finds the same game' do
      game = dealt_and_concluded
      before = signature(game)
      assert_difference -> { Game.count }, 1 do
        with_case_render do
          with_seeds(9, 9, 10) { post new_session_game_url(game), as: :json }
        end
        first = JSON.parse(response.body)
        post new_session_game_url(game), as: :json
        assert_equal first['redirect_url'].sub('?skip_resume=1', ''), JSON.parse(response.body)['redirect_url'],
                     'the same game, with the Resume/Start over screen not skipped'
      end
      made = Game.order(:id).last
      assert signature(made), 'the new game is dealt'
      refute_equal before, signature(made)
      assert_equal 'completed', game.reload.status
    end

    def press_new_session(game)
      with_case_render { post new_session_game_url(game), as: :json }
      JSON.parse(response.body)['redirect_url']
    end

    test 'new_session never reopens a half-played game' do
      game = dealt_and_concluded
      press_new_session(game)
      made = Game.order(:id).last
      made.update_columns(updated_at: made.created_at + 30)
      assert_difference -> { Game.count }, 1 do
        assert_includes press_new_session(game), 'skip_resume=1'
      end
      made = Game.order(:id).last
      made.update_columns(player_state: made.player_state.merge('encounteredNPCs' => ['someone']))
      assert_difference(-> { Game.count }, 1) { press_new_session(game) }
    end

    test 'new_session never reopens an older unplayed game' do
      game = dealt_and_concluded
      press_new_session(game)
      made = Game.order(:id).last
      made.update_columns(created_at: 3.minutes.ago, updated_at: 3.minutes.ago)
      assert_difference(-> { Game.count }, 1) { press_new_session(game) }
    end

    test 'new_session without endChoices answers as main does: a new game each press, skip_resume=1' do
      game = make_game(false)
      game.update!(status: 'completed', scenario_data: game.scenario_data.except('endChoices'))
      assert_difference -> { Game.count }, 2 do
        2.times do
          url = press_new_session(game)
          body = JSON.parse(response.body)
          assert_equal %w[redirect_url success], body.keys.sort
          assert url.end_with?("/games/#{Game.order(:id).last.id}?skip_resume=1"), url
        end
      end
    end

    test 'new_session whose deal fails: a plain message, no game, the old one untouched' do
      finished = dealt_and_concluded
      unfinished = make_game({})
      [finished, unfinished].each do |game|
        kept = game.reload.attributes.slice('status', 'scenario_data', 'player_state')
        assert_no_difference -> { Game.count } do
          with_case_render { with_failing_deal { post new_session_game_url(game), as: :json } }
        end
        assert_equal 'The new case could not be set up. Your game has not changed.', JSON.parse(response.body)['error']
        assert_equal kept, game.reload.attributes.slice(*kept.keys)
      end
    end
  end
end
