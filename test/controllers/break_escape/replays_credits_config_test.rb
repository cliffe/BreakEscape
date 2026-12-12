require 'test_helper'
require 'minitest/mock'

module BreakEscape
  # window.breakEscapeConfig.replaysCredits: true only for a concluded game whose conclusion aim ends on the
  # credits (bond_visualiser). The resume dialog, title screen, brief and tutorial prompt step aside for
  # that load only (public/break_escape/js/ui/load-gates.js willReplayCredits).
  class ReplaysCreditsConfigTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    def game_with(screen_type, concluded:)
      aim = { 'aimId' => 'finish', 'title' => 'Finish', 'status' => 'active', 'missionConclusion' => true, 'tasks' => [] }
      aim['conclusionScreen'] = { 'type' => screen_type } if screen_type
      Game.create!(
        mission: @mission, player: @player,
        mission_concluded_at: (concluded ? Time.current : nil),
        scenario_data: { 'startRoom' => 'reception', 'objectives' => [aim],
                         'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false, 'objects' => [] } } },
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'unlockedObjects' => [],
                        'inventory' => [], 'encounteredNPCs' => [], 'globalVariables' => {}, 'health' => 100 }
                      .merge(concluded ? concluded_state : {})
      )
    end

    # A real concluded row has its conclusion aim completed (legacy rule 2 of Game#run_concluded?).
    def concluded_state
      { 'objectivesState' => { 'aims' => { 'finish' => { 'status' => 'completed' } }, 'tasks' => {}, 'itemCounts' => {} } }
    end

    def replays_credits_for(game)
      get game_url(game)
      assert_response :success
      response.body[/replaysCredits: (true|false),/, 1]
    end

    test 'concluded game with a credits screen replays credits' do
      assert_equal 'true', replays_credits_for(game_with('bond_visualiser', concluded: true))
    end

    test 'concluded game with another screen type does not' do
      %w[success end_screen].each do |type|
        assert_equal 'false', replays_credits_for(game_with(type, concluded: true)), type
      end
    end

    test 'concluded game with no conclusion screen does not' do
      assert_equal 'false', replays_credits_for(game_with(nil, concluded: true))
    end

    test 'a game that is not concluded does not, even with a credits screen' do
      assert_equal 'false', replays_credits_for(game_with('bond_visualiser', concluded: false))
    end

    test 'hacktivity mode emits it too' do
      game = game_with('bond_visualiser', concluded: true)
      Mission.stub(:hacktivity_mode?, true) do
        assert_equal 'true', replays_credits_for(game)
        assert_includes response.body, 'id="credits-loading-cover"'
      end
    end

    test 'the loading cover renders only for a credits reload' do
      get game_url(game_with('bond_visualiser', concluded: true))
      assert_includes response.body, 'id="credits-loading-cover"'
      assert_includes response.body, 'Loading credits'
      [game_with('bond_visualiser', concluded: false), game_with('success', concluded: true), game_with(nil, concluded: true)].each do |g|
        get game_url(g)
        assert_not_includes response.body, 'id="credits-loading-cover"'
      end
    end

    # --- the page follows the run, not the host's column (Game#run_concluded?) ---

    KEY = Game::RUN_RESTARTED_KEY

    def in_play_old_row(screen_type = 'bond_visualiser')
      game = game_with(screen_type, concluded: true)
      game.update_columns(player_state: game.player_state.merge('objectivesState' => { 'aims' => {}, 'tasks' => {}, 'itemCounts' => {} }))
      game.reload
    end

    def stored(game)
      Game.where(id: game.id).pick(:player_state, :updated_at)
    end

    def config_of(body)
      {
        concluded_at: body[/missionConcludedAt: (null|"[^"]*"),/, 1],
        replays: body[/replaysCredits: (true|false),/, 1],
        score: body[/missionScore: ([^,\n]*),/, 1],
        progress: body[/hasProgress: (true|false),/, 1]
      }
    end

    test 'a reset concluded game loads as a fresh run, for a credits and a success-screen fixture' do
      %w[bond_visualiser success].each do |screen|
        game = game_with(screen, concluded: true)
        stamp = game.mission_concluded_at
        get game_url(game)
        assert_equal 'true', config_of(response.body)[:replays] if screen == 'bond_visualiser'
        assert_match(/missionConcludedAt: "/, response.body, "#{screen}: concluded before the reset")

        post reset_game_url(game), as: :json
        assert_response :success
        refute_includes response.body, KEY

        get game_url(game)
        assert_response :success
        cfg = config_of(response.body)
        assert_equal 'null', cfg[:concluded_at], screen
        assert_equal 'false', cfg[:replays], screen
        assert_equal 'null', cfg[:score], screen
        assert_equal 'false', cfg[:progress], screen
        assert_not_includes response.body, 'id="credits-loading-cover"'
        assert_not_includes response.body, KEY
        assert_equal stamp.to_i, game.reload.mission_concluded_at.to_i, 'the host record is kept'
      end
    end

    test 'an old-shape row in play loads as a fresh run too' do
      get game_url(in_play_old_row)
      cfg = config_of(response.body)
      assert_equal 'null', cfg[:concluded_at]
      assert_equal 'false', cfg[:replays]
      assert_not_includes response.body, 'id="credits-loading-cover"'
    end

    test 'a never-reset concluded row keeps replaying; a keyed false row does too' do
      game = game_with('bond_visualiser', concluded: true)
      get game_url(game)
      assert_match(/missionConcludedAt: "/, response.body)
      game.update_columns(player_state: game.player_state.merge(KEY => false))
      get game_url(game)
      assert_match(/missionConcludedAt: "/, response.body)
      assert_equal 'true', config_of(response.body)[:replays]
    end

    test 'GET show writes nothing: old, never-reset, unconcluded and keyed rows keep player_state and updated_at' do
      rows = {
        'old shape in play' => in_play_old_row,
        'never reset' => game_with('bond_visualiser', concluded: true),
        'unconcluded' => game_with('bond_visualiser', concluded: false),
        'keyed true' => game_with('bond_visualiser', concluded: true).tap { |g| g.update_columns(player_state: g.player_state.merge(KEY => true)) },
        'keyed false' => game_with('bond_visualiser', concluded: true).tap { |g| g.update_columns(player_state: g.player_state.merge(KEY => false)) }
      }
      rows.each do |name, game|
        before = stored(game)
        travel_to(2.hours.from_now) do
          get game_url(game)
          assert_response :success, name
        end
        assert_equal before, stored(game), "#{name}: a page load must not write"
      end
    end

    test 'the key never appears in the page or in a JSON answer, and a forged request cannot move it' do
      [true, false].each do |value|
        game = game_with('bond_visualiser', concluded: true)
        game.update_columns(player_state: game.player_state.merge(KEY => value))
        forged = { KEY => !value, 'globalVariables' => { KEY => !value }, 'objectivesState' => { KEY => !value } }

        get game_url(game), params: { KEY => !value }
        refute_includes response.body, KEY

        put sync_state_game_url(game), params: forged.merge(clientTs: 1), as: :json
        refute_includes response.body, KEY
        assert_equal value, stored(game).first[KEY], "sync_state forged over #{value}"
        # A client global of the same name lands in globalVariables (client data); it is not the top-level key.
        refute_includes stored(game).first.fetch('objectivesState', {}).keys, KEY

        post complete_task_game_url(game, task_id: 'no_such_task'), params: { KEY => !value }, as: :json
        refute_includes response.body, KEY
        assert_equal value, stored(game).first[KEY], "complete_task param over #{value}"

        get objectives_game_url(game)
        refute_includes response.body, KEY

        post reset_game_url(game), params: { KEY => false }, as: :json
        refute_includes response.body, KEY
        assert_equal true, stored(game).first[KEY], 'a reset of a concluded game writes true whatever the param says'
        post reset_game_url(game), params: { KEY => false }, as: :json
        assert_equal true, stored(game).first[KEY], 'two resets in a row'

        post new_session_game_url(game), as: :json
        refute_includes response.body, KEY
      end
    end

    test 'a forged key on an old-shape row neither sets nor reads it' do
      game = in_play_old_row
      put sync_state_game_url(game), params: { KEY => true, 'globalVariables' => { KEY => true }, clientTs: 1 }, as: :json
      refute_includes response.body, KEY
      refute stored(game).first.key?(KEY)
      get game_url(game), params: { KEY => true }
      assert_equal 'null', config_of(response.body)[:concluded_at]
      refute stored(game).first.key?(KEY)
    end
  end
end
