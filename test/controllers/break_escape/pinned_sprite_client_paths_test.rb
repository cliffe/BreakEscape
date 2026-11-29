require 'test_helper'
require 'break_escape/scenario_binding'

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

    # m09 renders vm_ips raw into JSON strings (vm_ip_for, a separate item). This builds a vm_ips value
    # that closes every open string, object and array at the first place the template uses it, adds a
    # second top-level "player" carrying the marker (JSON.parse keeps the last duplicate key) and reopens
    # the same nesting so the rest of the template still parses. It is derived from the real render.
    M09 = 'm09_digital_archaeology'.freeze
    SENTINEL = 'ZZ_VM_IP_SENTINEL_ZZ'.freeze

    def m09_template
      @m09_template ||= Engine.root.join('scenarios', M09, 'scenario.json.erb').read
    end

    def render_m09(ip)
      BreakEscape::ScenarioBinding.render(m09_template, { 'vm_ips' => { 'catalogue_server' => ip } })
    end

    def planting_vm_ip
      text = render_m09(SENTINEL)
      stack = [] # open containers at the sentinel: [:obj, last_key] or [:arr]
      i = 0
      while i < text.index(SENTINEL)
        c = text[i]
        if c == '"'
          j = i + 1
          j += text[j] == '\\' ? 2 : 1 until text[j] == '"'
          str = text[(i + 1)...j]
          stack.last[1] = str if stack.last && stack.last[0] == :obj && text[(j + 1)..][/\A\s*:/]
          i = j
        elsif c == '{' then stack << [:obj, nil]
        elsif c == '[' then stack << [:arr]
        elsif c == '}' || c == ']' then stack.pop
        end
        i += 1
      end
      # The sentinel sits inside a string value; stack is the nesting around it.
      closers = stack.drop(1).reverse.map { |k, _| k == :obj ? '}' : ']' }.join
      reopen = stack.drop(1).map { |k, kk| k == :obj ? "{\"#{kk || 'k'}\":" : '[' }.join
      %(") + closers + %(,"player":{"pinnedSprite":"female_scientist_v2"},"zz":) + reopen + %(")
    end

    test 'game creation params: a vm_ips value that plants player.pinnedSprite through the template leaves no marker' do
      payload = planting_vm_ip
      planted = JSON.parse(render_m09(payload)).dig('player', 'pinnedSprite')
      assert_equal 'female_scientist_v2', planted, 'precondition: the raw template render takes this payload to the marker'

      mission = Mission.find_or_create_by!(name: M09) { |m| m.assign_attributes(display_name: 'M09 template', published: true, difficulty_level: 1) }
      before = Game.where(player: @player).pluck(:id)
      post games_url, params: { mission_id: mission.id, vm_ips_json: { 'catalogue_server' => payload }.to_json,
                                standalone_flags: [payload] }.merge(HOSTILE)
      made = Game.where(player: @player).where.not(id: before).order(:id).last
      assert made, 'a game should have been created'
      assert_includes made.player_state['vm_ips'].values, payload, 'the payload reached the template context'
      assert_nil marker(made)
      assert_nil made.pinned_sprite
      assert made.scenario_data['rooms'].present?, 'the game is a real m09 scenario'
    end

    test 'game creation params that carry no template payload leave no marker either' do
      post games_url, params: { mission_id: @mission.id, standalone_flags: ['","player":{"pinnedSprite":"female_scientist_v2"},"x":"'],
                                flag_hints_xml: '<x>"pinnedSprite"</x>' }.merge(HOSTILE)
      post games_url, params: { mission_id: @mission.id, vm_set_id: 'x', standalone_flags: 'y' }
      Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).find_each { |g| assert_nil marker(g) }
    end

    test 'Game.strip_pinned_sprite! removes only the marker and tolerates odd shapes' do
      sd = { 'player' => { 'pinnedSprite' => 'x', 'spriteSheet' => 'y' } }
      assert_equal({ 'player' => { 'spriteSheet' => 'y' } }, Game.strip_pinned_sprite!(sd))
      assert_nil Game.strip_pinned_sprite!(nil)
      assert_equal({ 'player' => 'str' }, Game.strip_pinned_sprite!({ 'player' => 'str' }))
    end

    test 'new_session carries the pin to the new game, and a plain game stays plain' do
      post new_session_game_url(@pinned), as: :json
      assert_response :success
      carried = Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).order(:id).last
      assert_equal PIN, carried.pinned_sprite
      assert_equal PIN, carried.scenario_data.dig('player', 'spriteSheet')
      post new_session_game_url(@plain), as: :json
      again = Game.where(player: @player).where.not(id: [@plain.id, @pinned.id, carried.id]).order(:id).last
      assert again
      assert_nil marker(again)
    end

    test 'the bootstrap JSON sent to the browser never carries the marker' do
      assert_equal PIN, @pinned.reload.pinned_sprite
      assert_nil @pinned.filtered_scenario_for_bootstrap.dig('player', 'pinnedSprite')
    end

    test 'new_session and reset: a new game carries no hostile marker, and reset keeps the old one as it was' do
      post new_session_game_url(@pinned), params: HOSTILE, as: :json
      Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).find_each { |g| assert_equal PIN, marker(g), 'only the server-side copy of the old pin, never the hostile one' }
      post new_session_game_url(@plain), params: HOSTILE, as: :json
      Game.where(player: @player).where.not(id: [@plain.id, @pinned.id]).find_each { |g| assert_includes [nil, PIN], marker(g) }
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
