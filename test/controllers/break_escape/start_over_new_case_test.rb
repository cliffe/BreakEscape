# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/pq_deal_scan'

module BreakEscape
  # Start over on a deduction case: "Same mystery" (today's reset) or "New mystery" (owner, 26 Dec 2026). A new case
  # renders the mission afresh with a new deal inside the same game row (START_OVER_PLAN.md route B). The default
  # argument (Hacktivity's Reset) keeps the case. test_pq_deal is the deduction mission here.
  #
  # Rule for this file: no code, password, dealt value or guilty member is printed or put in a failure message. Values
  # are compared with assert(a == b, 'words'), never assert_equal or refute_equal on dealt data.
  class StartOverNewCaseTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PRESERVED = {
      'vm_ips' => { 'desktop' => '10.0.0.5' },
      'standalone_flags' => ['flag{kept}'],
      AvatarUnlocks::STATE_KEY => ['kept_avatar'],
      TechniqueHints::CHOICE_KEY => 'kept_choice'
    }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
      @pq = Mission.find_or_create_by!(name: 'test_pq_deal') do |m|
        m.display_name = 'PQ deal'
        m.published = true
        m.difficulty_level = 1
      end
      @plain = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      @seed_a, @seed_b = two_seeds_with_different_solutions
    end

    # Two seeds whose deals differ in their solution (checked on unsaved games, nothing printed).
    def two_seeds_with_different_solutions
      solution = lambda do |seed|
        g = Game.new(scenario_data: PqDealScan.scenario)
        g.deal_deduction_case!(seed: seed)
        g.scenario_data.dig('social', 'deduction', 'solution')
      end
      first = solution.call(1)
      other = (2..60).find { |s| solution.call(s) != first }
      assert other, 'some seed in 2..60 deals another solution'
      [1, other]
    end

    # A game made by the real creation path, its deal drawn with `seed`.
    def create_game(mission: @pq, seed: @seed_a)
      DeductionDeal.stub(:new_seed, seed) { Game.create!(mission: mission, player: @player) }
    end

    # What a new game dealt with `seed` holds, made by the creation path and then set aside (one game in progress
    # per player and mission).
    def fresh_copy(seed)
      game = create_game(seed: seed)
      game.update_column(:status, 'abandoned')
      game
    end

    def dealt(game)
      game.scenario_data.dig('social', 'deduction', 'roleSets', 'dealt')
    end

    def solution(game)
      game.scenario_data.dig('social', 'deduction', 'solution')
    end

    def play_a_little(game)
      game.player_state['globalVariables']['old_run_flag'] = true
      game.player_state['inventory'] << { 'type' => 'notes', 'name' => 'Old note' }
      game.player_state['unlockedRooms'] << 'somewhere'
      game.player_state.merge!(PRESERVED.deep_dup)
      game.tasks_completed = 1
      game.save!
    end

    def snapshot(game)
      game.reload
      [game.scenario_data.deep_dup, game.player_state.deep_dup, game.score, game.total_tasks, game.total_aims,
       game.tasks_completed, game.status]
    end

    def new_case_post(game, run_ids: true)
      params = { newCase: true }
      params[:runIds] = true if run_ids
      post reset_game_url(game), params: params, as: :json
    end

    # ----------------------------------------------------------------------------------------- the model

    test 'New mystery re-deals: a new seed and solution, and the whole copy is what a new game with that deal gets' do
      fresh = fresh_copy(@seed_b)
      game = create_game(seed: @seed_a)
      before = solution(game)
      assert game.new_case_offered?

      DeductionDeal.stub(:new_seed, @seed_b) { game.reset_player_state!(new_case: true) }
      game = Game.find(game.id)

      assert dealt(game)['seed'] == @seed_b, 'the new deal was drawn'
      assert solution(game) != before, 'the solution changed'
      # Cells, hearsay, texts, documents and solution all come from one deal: the copy matches a game created with it.
      assert game.scenario_data == fresh.scenario_data, 'the new copy is exactly a fresh game with the new deal'
      assert game.total_tasks == fresh.total_tasks && game.total_aims == fresh.total_aims, 'totals from the new copy'
      assert_equal 2, Game.where(player: @player, mission: @pq).count, 'no extra game row'
    end

    test 'New mystery from the original copy never deals twice over the dealt copy' do
      fresh = fresh_copy(@seed_a)
      game = create_game(seed: @seed_a)
      game.scenario_data['social']['deduction']['roleSets']['dealt']['seed'] = 'tampered'
      game.save!
      DeductionDeal.stub(:new_seed, @seed_a) { game.reset_player_state!(new_case: true) }
      assert Game.find(game.id).scenario_data == fresh.scenario_data, 'rendered from the mission file, not the stored copy'
    end

    test 'Same mystery and the default argument keep the case byte for byte' do
      [{ run_ids: true }, {}].each do |args|
        game = create_game
        play_a_little(game)
        before = game.reload.scenario_data.deep_dup
        DeductionDeal.stub(:new_seed, @seed_b) { game.reset_player_state!(**args) }
        game.reload
        assert game.scenario_data == before, "the case is kept (#{args.keys.join(',').presence || 'default'})"
        assert_nil game.player_state['globalVariables']['old_run_flag']
        game.update_column(:status, 'abandoned')
      end
    end

    test 'a non-deduction mission: the reset is unchanged and a new case is refused with nothing changed' do
      game = create_game(mission: @plain)
      play_a_little(game)
      refute game.new_case_offered?
      before = snapshot(game)
      assert_raises(Game::NewCaseRefused) { game.reset_player_state!(new_case: true) }
      assert snapshot(game) == before, 'nothing changed'

      game.reset_player_state!
      assert game.reload.scenario_data == before[0], 'the plain reset keeps the scenario byte for byte'
    end

    test 'preserved keys are kept, progress goes, and a new run id is written' do
      game = create_game
      play_a_little(game)
      DeductionDeal.stub(:new_seed, @seed_b) { game.reset_player_state!(new_case: true) }
      state = Game.find(game.id).player_state
      PRESERVED.each { |k, v| assert state[k] == v, "#{k} kept" }
      assert_nil state['globalVariables']['old_run_flag']
      refute(state['inventory'].any? { |i| i['name'] == 'Old note' })
      refute_includes state['unlockedRooms'], 'somewhere'
      assert_match Game::RUN_ID_FORMAT, state[Game::RUN_ID_KEY]
      assert_equal 0, Game.find(game.id).tasks_completed
    end

    # The role's kit is written into the case's own copy when it is picked, so a fresh copy has none.
    test 'a new case asks for the role again and gives the picked kit once; the same case keeps both' do
      lodge = Mission.find_or_create_by!(name: 'eh_lodge') do |m|
        m.display_name = 'Lodge'
        m.published = true
        m.difficulty_level = 1
      end
      game = create_game(mission: lodge)
      kit = ->(g) { g.player_state['inventory'].map { |i| i['id'] || i['name'] }.sort }
      first, second = game.player_roles.first(2).map { |r| r['id'] }
      bare = kit.call(game)
      assert_equal :ok, game.choose_player_role!(first)[:status]
      first_kit = kit.call(game)
      assert first_kit.size > bare.size, 'the role brings something'

      game.reset_player_state!(run_ids: true)
      game = Game.find(game.id)
      assert_equal first, game.player_role_id
      assert kit.call(game) == first_kit, 'the same case keeps the role and its kit'

      game.reset_player_state!(new_case: true)
      game = Game.find(game.id)
      assert_nil game.player_role_id
      assert game.role_choice_needed?, 'the role page comes up again'
      assert kit.call(game) == bare, 'no kit before the pick'
      assert_equal :ok, game.choose_player_role!(second)[:status]
      game = Game.find(game.id)
      assert_equal second, game.player_role_id
      assert_equal bare.size + game.player_role['items'].size, kit.call(game).size, 'one kit, not two'
    end

    test 'a pinned test sprite and ttsScenario are carried into the new copy' do
      game = create_game
      sprite = AvatarUnlocks.catalogue.keys.first
      game.scenario_data['player'] ||= {}
      game.scenario_data['player']['pinnedSprite'] = sprite
      game.scenario_data['ttsScenario'] = 'test_pq_deal_voice'
      game.save!
      DeductionDeal.stub(:new_seed, @seed_b) { game.reset_player_state!(new_case: true) }
      game = Game.find(game.id)
      assert_equal sprite, game.pinned_sprite
      assert_equal 'test_pq_deal_voice', game.scenario_data['ttsScenario']
      assert dealt(game)['seed'] == @seed_b, 'and it was re-dealt'
    end

    test 'imported choices keep their old values and records' do
      game = Game.new
      old = { 'globalVariables' => { 'chose_x' => 'old', 'other' => 1 },
              'importedGlobals' => { 'chose_x' => { 'from' => 'm1', 'found' => true, 'sourceGameId' => 4 } } }
      game.scenario_data = { 'globalVariables' => { 'chose_x' => 'new_lookup', 'added' => true },
                             'importedGlobals' => { 'chose_x' => { 'from' => 'm1', 'found' => true, 'sourceGameId' => 9 },
                                                    'added' => { 'from' => 'm2', 'found' => false } } }
      game.send(:keep_imported_globals!, old)
      assert_equal 'old', game.scenario_data['globalVariables']['chose_x']
      assert_equal 4, game.scenario_data['importedGlobals']['chose_x']['sourceGameId']
      assert_equal true, game.scenario_data['globalVariables']['added'], 'an import only the new copy has keeps its lookup'
      assert_nil game.scenario_data['globalVariables']['other'], 'nothing else is copied'
    end

    test 'a failed render changes nothing and says so' do
      game = create_game
      play_a_little(game)
      before = snapshot(game)
      err = ScenarioBinding.stub(:render, ->(*) { raise 'template broke' }) do
        assert_raises(Game::NewCaseRenderFailed) { game.reset_player_state!(new_case: true) }
      end
      assert_match(/has not changed/, err.message)
      assert snapshot(game) == before, 'the stored game is untouched'
      assert game.scenario_data == before[0], 'and the object in memory holds the old copy'
    end

    test 'a failure after the new deal is in place still puts the old copy and totals back' do
      game = create_game
      play_a_little(game)
      before = snapshot(game)
      dealt_first = false
      late = lambda do |*|
        dealt_first = game.scenario_data.is_a?(Hash) && game.scenario_data != before[0]
        game.total_tasks = 999
        raise 'totals broke'
      end
      DeductionDeal.stub(:new_seed, @seed_b) do
        game.stub(:set_scoring_totals, late) do
          assert_raises(Game::NewCaseRenderFailed) { game.reset_player_state!(new_case: true) }
        end
      end
      assert dealt_first, 'it failed with the new case already in memory'
      assert game.scenario_data == before[0], 'the object holds the old copy again'
      assert_equal before[3], game.total_tasks
      assert snapshot(game) == before, 'the stored game is untouched'
      assert solution(game) == before[0].dig('social', 'deduction', 'solution')
    end

    test 'refused on a finished game whose score a host owns' do
      game = create_game
      game.update!(status: 'completed', mission_concluded_at: Time.current)
      before = snapshot(game)
      game.stub(:host_owns_score?, true) do
        refute game.new_case_offered?
        assert_raises(Game::NewCaseRefused) { game.reset_player_state!(new_case: true) }
      end
      assert snapshot(game) == before, 'nothing changed'
    end

    # ------------------------------------------------------------------------------------------- /reset

    test 'POST /reset newCase deals a new case and answers with nothing about it' do
      game = create_game(seed: @seed_a)
      before = solution(game)
      DeductionDeal.stub(:new_seed, @seed_b) { new_case_post(game) }
      assert_response :success
      assert_equal({ 'success' => true }, JSON.parse(response.body))
      assert solution(Game.find(game.id)) != before, 're-dealt'
    end

    test 'POST /reset without newCase keeps the case' do
      game = create_game
      before = game.scenario_data.deep_dup
      DeductionDeal.stub(:new_seed, @seed_b) { post reset_game_url(game), params: { runIds: true }, as: :json }
      assert_response :success
      assert Game.find(game.id).scenario_data == before, 'kept'
    end

    test 'POST /reset newCase on another mission is refused and changes nothing' do
      game = create_game(mission: @plain)
      play_a_little(game)
      before = snapshot(game)
      new_case_post(game)
      assert_response :unprocessable_entity
      assert_equal 'one_case', JSON.parse(response.body)['reason']
      assert snapshot(game) == before, 'nothing changed'
    end

    test 'POST /reset newCase inside a host is refused and changes nothing' do
      game = create_game
      play_a_little(game)
      before = snapshot(game)
      Mission.stub(:hacktivity_mode?, true) { new_case_post(game) }
      assert_response :unprocessable_entity
      assert_equal 'one_case', JSON.parse(response.body)['reason']
      assert snapshot(game) == before, 'nothing changed'
    end

    test 'POST /reset newCase whose render fails answers the error and changes nothing' do
      game = create_game
      play_a_little(game)
      before = snapshot(game)
      ScenarioBinding.stub(:render, ->(*) { raise 'template broke' }) { new_case_post(game) }
      assert_response :internal_server_error
      body = JSON.parse(response.body)
      assert_equal 'new_case_failed', body['reason']
      assert_match(/has not changed/, body['error'])
      refute_includes response.body, 'template broke'
      assert snapshot(game) == before, 'nothing changed'
    end

    test 'a save from the page of the old case is refused by the run id' do
      game = create_game
      DeductionDeal.stub(:new_seed, @seed_b) { new_case_post(game) }
      assert_response :success
      # The old page never had a run id, so it sends null; a page from an earlier restart sends its old id.
      [nil, 'abcdef0123456789'].each do |old_id|
        put sync_state_game_url(game), params: { runId: old_id, clientTs: 5000, globalVariables: { 'old_run_flag' => true } },
                                       as: :json
        assert_response :gone
      end
      assert_nil Game.find(game.id).player_state['globalVariables']['old_run_flag']
    end
  end
end
