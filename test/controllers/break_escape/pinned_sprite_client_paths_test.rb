require 'test_helper'

# player.pinnedSprite is tooling-only: nothing a client sends may set it, change it or clear it.
# Client JSON reaches the server through (a) player_state sync and deltas (sync_state loads and saves
# player_state only, never scenario_data), (b) the per-game action endpoints (update_room, inventory,
# unlock, flags, objectives, ...), (c) the configuration screen (player preference rows), (d) game creation
# params (standalone_flags, vm_ips_json, flag_hints_xml, which feed the scenario template), and
# (e) new_session / reset. Each is covered below, and a sweep posts the hostile payload at every
# game-scoped write route the engine declares.
module BreakEscape
  class PinnedSpriteClientPathsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    PIN = 'male_nerd_v2'.freeze

    HOSTILE = {
      'pinnedSprite' => 'female_scientist_v2',
      'player' => { 'pinnedSprite' => 'female_scientist_v2', 'spriteSheet' => 'female_scientist_v2' },
      'scenario_data' => { 'player' => { 'pinnedSprite' => 'female_scientist_v2' } },
      'scenarioData' => { 'player' => { 'pinnedSprite' => 'female_scientist_v2' } },
      'game' => { 'scenario_data' => { 'player' => { 'pinnedSprite' => 'female_scientist_v2' } } },
      'player_state' => { 'pinnedSprite' => 'female_scientist_v2',
                          'scenario_data' => { 'player' => { 'pinnedSprite' => 'female_scientist_v2' } } },
      'globalVariables' => { 'pinnedSprite' => 'female_scientist_v2' }
    }.freeze

    setup do
      @mission = break_escape_missions(:ceo_exfil)
      @player = break_escape_demo_users(:test_user)
      @pref = PlayerPreference.find_or_create_by!(player: @player) do |p|
        p.selected_sprite = 'female_hacker_hood_v2'
        p.in_game_name = 'TestAgent'
      end
      @pref.update_columns(selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent')
      @plain = make_game
      @pinned = make_game(pin: PIN)
    end

    def make_game(pin: nil)
      sd = { 'startRoom' => 'reception',
             'rooms' => { 'reception' => { 'type' => 'room_reception', 'connections' => {}, 'locked' => false, 'objects' => [] } } }
      sd['player'] = { 'pinnedSprite' => pin } if pin
      Game.create!(mission: @mission, player: @player, scenario_data: sd,
                   player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'unlockedObjects' => [], 'inventory' => [], 'health' => 100 })
    end

    def marker(game)
      game.reload.scenario_data.dig('player', 'pinnedSprite')
    end

    def assert_markers_unchanged(label)
      assert_nil marker(@plain), "#{label}: a client set the marker"
      assert_equal PIN, marker(@pinned), "#{label}: a client changed or cleared the marker"
    end

    test 'sync_state: whole-state and delta payloads cannot reach scenario_data' do
      [@plain, @pinned].each do |g|
        put sync_state_game_url(g), params: HOSTILE.merge('clientTs' => 1), as: :json
        put sync_state_game_url(g), params: { 'clientTs' => 2, 'player_state' => HOSTILE, 'delta' => HOSTILE,
                                              'deltas' => [HOSTILE], 'globalVariables' => HOSTILE, 'inventory' => [HOSTILE],
                                              'unlockedRooms' => ['reception'], 'notes' => [HOSTILE] }.merge(HOSTILE), as: :json
        assert_includes [200, 400, 403, 409, 422], response.status
      end
      assert_markers_unchanged('sync_state')
    end

    test 'sync_state loads and saves only player_state columns, never scenario_data' do
      cols = GamesController::SYNC_STATE_COLUMNS
      assert_equal %i[id player_type player_id player_state updated_at], cols
      refute_includes cols, :scenario_data
    end

    test 'update_room, inventory and unlock cannot set the marker' do
      [@plain, @pinned].each do |g|
        %w[add_object remove_object update_object npc_state].each do |t|
          post update_room_game_url(g), params: { roomId: 'reception', actionType: t, data: HOSTILE.merge('type' => 'note', 'id' => 'x') }.merge(HOSTILE), as: :json
        end
        post inventory_game_url(g), params: { action_type: 'add', item: HOSTILE.merge('type' => 'note', 'id' => 'x') }.merge(HOSTILE), as: :json
        post unlock_game_url(g), params: { targetType: 'door', targetId: 'reception', attempt: 'x', method: 'pin' }.merge(HOSTILE), as: :json
      end
      assert_markers_unchanged('actions')
    end

    test 'every game-scoped write route, posted hostile JSON, leaves the marker alone' do
      base = game_url(@plain).sub(%r{/games/\d+\z}, '')
      swept = 0
      Engine.routes.routes.each do |route|
        path = route.path.spec.to_s
        verb = route.verb.to_s
        next unless path.include?('/games/:id') && verb.match?(/\A(POST|PUT|PATCH|DELETE)\z/)
        next if path.end_with?('/tts(.:format)') # calls the TTS provider

        [@plain, @pinned].each do |g|
          concrete = path.sub('(.:format)', '').sub(':id', g.id.to_s).gsub(/:\w+/, 'x')
          begin
            send(verb.downcase, base + concrete, params: HOSTILE.merge('clientTs' => 3), as: :json)
          rescue StandardError
            # an endpoint refusing a malformed body by raising is fine; the marker is what is checked
            ActiveRecord::Base.connection.rollback_transaction_to_savepoint rescue nil # rubocop:disable Style/RescueModifier
          end
        end
        swept += 1
      end
      assert_operator swept, :>=, 20, 'the sweep should cover the engine game routes'
      assert_markers_unchanged("sweep of #{swept} routes")
    end

    test 'configuration screen: extra preference and scenario params change nothing but the pick and name' do
      patch configuration_url, params: { game_id: @plain.id,
                                         player_preference: { selected_sprite: 'female_hacker_hood_v2', in_game_name: 'TestAgent',
                                                              pinnedSprite: 'female_scientist_v2', scenario_data: HOSTILE } }.merge(HOSTILE)
      patch configuration_url, params: { game_id: @pinned.id, player_preference: { selected_sprite: 'male_spy_v2', in_game_name: 'X', pinnedSprite: 'female_scientist_v2' } },
                               as: :json
      patch configuration_url, params: { game_id: @pinned.id, pinnedSprite: 'female_scientist_v2', player_preference: HOSTILE }, as: :json
      assert_markers_unchanged('configuration')
      refute PlayerPreference.column_names.include?('pinned_sprite')
    end

    test 'the configuration permit list is selected_sprite and in_game_name only' do
      src = File.read(Engine.root.join('app/controllers/break_escape/player_preferences_controller.rb'))
      assert_includes src, 'params.require(:player_preference).permit(:selected_sprite, :in_game_name)'
    end

    test 'game creation params (flags, vm ips, flag xml) cannot inject the marker through the scenario template' do
      payload = '","player":{"pinnedSprite":"female_scientist_v2"},"x":"'
      post games_url, params: { mission_id: @mission.id, standalone_flags: [payload], vm_ips_json: { 'vm' => payload }.to_json,
                                flag_hints_xml: "<x>#{payload}</x>" }.merge(HOSTILE)
      made = Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).order(:id).last
      assert made, 'a game should have been created'
      assert_nil marker(made)
      post games_url, params: { mission_id: @mission.id, vm_set_id: payload, standalone_flags: payload }
      Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).find_each { |g| assert_nil marker(g) }
    end

    test 'new_session and reset: a new game carries no marker, and reset keeps the old one as it was' do
      post new_session_game_url(@pinned), params: HOSTILE, as: :json
      Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).find_each { |g| assert_nil marker(g) }
      post reset_game_url(@plain), params: HOSTILE, as: :json
      post reset_game_url(@pinned), params: HOSTILE, as: :json
      assert_markers_unchanged('reset')
    end

    test 'the model is the only app code that names the marker' do
      hits = Dir[Engine.root.join('app/**/*.{rb,erb}')].select { |f| File.read(f).include?('pinnedSprite') }.map { |f| f.sub("#{Engine.root}/", '') }
      assert_equal ['app/models/break_escape/game.rb'], hits
      js = Dir[Engine.root.join('public/break_escape/js/**/*.js')].select { |f| File.read(f).include?('pinnedSprite') }
      assert_empty js, 'no client script reads or writes the marker'
    end
  end
end
