require 'test_helper'
require_relative '../../support/access_model_scenario'

module BreakEscape
  # S4b R2 N2: the three answers that told a real id from an invented one now match the
  # invented-id answer byte for byte (status and body), with no side effects, while the honest
  # routes keep their own answers: a reached sign-in PC, a remote sign-in over a named route,
  # and an NPC give the player has earned.
  class InventedIdParityR2Test < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def build(unlocked: %w[lobby], encountered: [], open_finance: false)
      data = AccessModelScenario.routes_scenario
      data['rooms']['finance'].delete('locked') if open_finance
      pc = data['rooms']['finance']['objects'].find { |o| o['id'] == 'jake_pc' }
      pc['contents'] << { 'id' => 'jake_folder', 'type' => 'safe', 'name' => 'Folder',
                          'contents' => [{ 'type' => 'notes', 'name' => 'Inside', 'text' => 'inside' }] }
      # a declared foothold (a jack on a network), never planted: S4b R4 m1 tells it from an undeclared id
      data['networks'] = { 'office_lan' => { 'name' => 'Office LAN' } }
      data['rooms']['lobby']['objects'] << { 'id' => 'comms_port', 'type' => 'pc', 'name' => 'Spare wall port',
                                             'networkJack' => true, 'network' => 'office_lan' }
      data['rooms']['lobby']['npcs'].first['itemsHeld'] = []
      data['rooms']['finance']['npcs'].find { |n| n['id'] == 'dana' }['itemsHeld'] =
        [{ 'id' => 'dana_memo', 'type' => 'notes', 'name' => 'Memo', 'takeable' => true, 'text' => 'memo' }]
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => unlocked, 'unlockedObjects' => [],
                        'inventory' => [], 'encounteredNPCs' => encountered, 'globalVariables' => {} }
      )
    end

    def get_container(id, query = '')
      get "/break_escape/games/#{@game.id}/container/#{id}#{query}", as: :json
      [response.status, response.body]
    end

    def post_login(pc_id, extra = {})
      post login_game_url(@game), params: { pc_id: pc_id, username: 'jbrooks', password: 'wrong' }.merge(extra), as: :json
      [response.status, response.body]
    end

    def post_cred(pc_id, credential, extra = {})
      post login_game_url(@game), params: { pc_id: pc_id, credential: credential }.merge(extra), as: :json
      [response.status, response.body]
    end

    def inventory_add(item)
      post "/break_escape/games/#{@game.id}/inventory", params: { action_type: 'add', item: item }, as: :json
      [response.status, response.body]
    end

    test 'a folder under a sign-in PC with no session answers as an invented id' do
      build(unlocked: %w[lobby finance])
      invented = get_container('no_such_folder')
      assert_equal 404, invented.first
      assert_equal invented[0], get_container('jake_folder')[0]
      assert_equal invented[1].sub('no_such_folder', 'X'), get_container('jake_folder')[1].sub('jake_folder', 'X')
    end

    test 'a sign-in PC in an unreached room answers /container and /login as an invented id, with no side effects' do
      build
      before = @game.reload.player_state.deep_dup
      invented = get_container('no_such_pc')
      assert_equal 404, invented.first
      assert_equal invented[1].sub('no_such_pc', 'X'), get_container('jake_pc')[1].sub('jake_pc', 'X')
      invented_login = post_login('no_such_pc')
      assert_equal 404, invented_login.first
      assert_equal invented_login, post_login('jake_pc')
      assert_equal before, @game.reload.player_state, 'nothing written'
    end

    test 'honest routes to a sign-in PC keep their own answers' do
      build(unlocked: %w[lobby finance])
      status, body = get_container('jake_pc')
      assert_equal 403, status
      assert_equal 'no_session', JSON.parse(body)['reason'], 'a reached PC with no session still asks to sign in'
      assert_equal 'Incorrect username or password', JSON.parse(post_login('jake_pc').last)['message']

      build # unreached room: a route that could be honest is judged as before, not as an invented
      # id. A declared foothold an unplug dropped reads the same as a held one (S4b R4 m1); an
      # undeclared one is covered by its own test
      assert_equal 403, get_container('jake_pc', '?foothold=jack_comms_port').first
      assert_equal 403, post_login('jake_pc', foothold: 'jack_comms_port').first
      assert_equal 403, get_container('jake_pc', '?relay=1').first
    end

    test 'GET /login_accounts answers an unreachable sign-in PC as an invented id, and a reached one as before' do
      build
      get "/break_escape/games/#{@game.id}/login_accounts", params: { pc_id: 'no_such_pc' }, as: :json
      invented = [response.status, response.body]
      assert_equal 404, invented.first
      get "/break_escape/games/#{@game.id}/login_accounts", params: { pc_id: 'jake_pc' }, as: :json
      assert_equal invented.first, response.status
      assert_equal invented.last.sub('no_such_pc', 'X'), response.body.sub('jake_pc', 'X')
      build(unlocked: %w[lobby finance])
      get "/break_escape/games/#{@game.id}/login_accounts", params: { pc_id: 'jake_pc' }, as: :json
      assert_response :success
    end

    test 'a folder under a sign-in PC with no session keeps its 403 no_session when an honest route is named' do
      build(unlocked: %w[lobby finance])
      before = @game.reload.player_state.deep_dup
      # a route the client relies on keeps its 403: a dropped session or foothold is read from it.
      # jack_comms_port is declared but not held (a held-then-unplugged foothold looks the same);
      # from=profile_pc names a sign-in PC
      %w[?relay=1 ?foothold=jack_comms_port ?from=profile_pc].each do |query|
        status, body = get_container('jake_folder', query)
        assert_equal 403, status, "#{query}: #{body}"
        # the folder's own 403 (it carries no reason field; the sign-in PC's desktop carries no_session)
        assert_equal 'Container not unlocked: jake_folder', JSON.parse(body)['error'], query
      end
      assert_equal before, @game.reload.player_state, 'nothing written'
    end

    test 'a folder under a sign-in PC answers a route that cannot be honest as an invented id' do
      build(unlocked: %w[lobby finance])
      before = @game.reload.player_state.deep_dup
      invented = get_container('no_such_folder')
      assert_equal 404, invented.first
      %w[?foothold=no_such_foothold ?foothold=jack_no_such_jack ?foothold=wifi_nowhere ?from=no_such_pc
         ?from=jake_folder].each do |query|
        got = get_container('jake_folder', query)
        assert_equal 404, got.first, query
        assert_equal invented[1].sub('no_such_folder', 'X'), got[1].sub('jake_folder', 'X'), query
      end
      assert_equal before, @game.reload.player_state, 'nothing written'
    end

    test 'a sign-in PC in an unreached room answers an undeclared foothold or non-PC from as an invented id' do
      build
      before = @game.reload.player_state.deep_dup
      invented = get_container('no_such_pc')
      assert_equal 404, invented.first
      %w[?foothold=no_such_foothold ?foothold=implant_no_such_pc ?from=no_such_pc ?from=lobby_safe].each do |query|
        got = get_container('jake_pc', query)
        assert_equal 404, got.first, query
        assert_equal invented[1].sub('no_such_pc', 'X'), got[1].sub('jake_pc', 'X'), query
      end
      invented_login = post_login('no_such_pc', foothold: 'no_such_foothold')
      assert_equal 404, invented_login.first
      assert_equal invented_login, post_login('jake_pc', foothold: 'no_such_foothold')
      invented_from = post_login('no_such_pc', from: 'no_such_pc')
      assert_equal invented_from, post_login('jake_pc', from: 'no_such_pc')
      assert_equal 404, invented_from.first
      # S4b R5 m2: a credential body gets the same answers as a typed one
      invented_cred_foothold = post_cred('no_such_pc', 'no_such_cred', foothold: 'no_such_foothold')
      assert_equal 404, invented_cred_foothold.first
      assert_equal invented_cred_foothold, post_cred('jake_pc', 'no_such_cred', foothold: 'no_such_foothold')
      invented_cred_from = post_cred('no_such_pc', 'no_such_cred', from: 'no_such_pc')
      assert_equal 404, invented_cred_from.first
      assert_equal invented_cred_from, post_cred('jake_pc', 'no_such_cred', from: 'no_such_pc')
      assert_equal before, @game.reload.player_state, 'nothing written'
    end

    test 'a declared foothold or a relay at a sign-in PC in an unreached room keeps its 403' do
      build
      %w[?foothold=jack_comms_port ?relay=1 ?from=profile_pc].each do |query|
        status, body = get_container('jake_pc', query)
        assert_equal 403, status, query
        assert_equal 'no_session', JSON.parse(body)['reason'], query
      end
      assert_equal 403, post_login('jake_pc', foothold: 'jack_comms_port').first
    end

    test 'GET /login_accounts with a bogus route answers an unreached PC as an invented id, a declared one as before' do
      build
      get "/break_escape/games/#{@game.id}/login_accounts", params: { pc_id: 'no_such_pc' }, as: :json
      invented = [response.status, response.body]
      assert_equal 404, invented.first
      [{ foothold: 'no_such_foothold' }].each do |route|
        get "/break_escape/games/#{@game.id}/login_accounts", params: { pc_id: 'jake_pc' }.merge(route), as: :json
        assert_equal invented.first, response.status, route.to_s
        assert_equal invented.last.sub('no_such_pc', 'X'), response.body.sub('jake_pc', 'X'), route.to_s
      end
      # a declared foothold keeps its 403 in an unreached room (the route branch)
      get "/break_escape/games/#{@game.id}/login_accounts", params: { pc_id: 'jake_pc', foothold: 'jack_comms_port' }, as: :json
      assert_equal 403, response.status
    end

    test 'an unmet NPC holding an item in an unreached room answers as an invented item' do
      build
      before = @game.reload.player_state.deep_dup
      invented = inventory_add(id: 'no_such_note', type: 'notes', name: 'Nope')
      assert_equal 422, invented.first
      assert_equal invented, inventory_add({ id: 'dana_memo', type: 'notes', name: 'Memo' }.merge(npc_id: 'dana')),
                   'named NPC, unmet'
      assert_equal invented, inventory_add(id: 'dana_memo', type: 'notes', name: 'Memo')
      assert_equal before, @game.reload.player_state, 'nothing written'
    end

    test 'an unmet NPC holding an item in an unlocked room the player has not entered answers as an invented item' do
      build(open_finance: true)
      before = @game.reload.player_state.deep_dup
      invented = inventory_add(id: 'no_such_note', type: 'notes', name: 'Nope')
      assert_equal invented, inventory_add(id: 'dana_memo', type: 'notes', name: 'Memo')
      assert_equal invented, inventory_add({ id: 'dana_memo', type: 'notes', name: 'Memo' }.merge(npc_id: 'dana'))
      assert_equal before, @game.reload.player_state, 'nothing written'
    end

    test 'a met NPC in an unlocked room the player has not entered keeps its give' do
      build(open_finance: true, encountered: %w[dana])
      status, = inventory_add({ id: 'dana_memo', type: 'notes', name: 'Memo' }.merge(npc_id: 'dana'))
      refute_equal 422, status
      assert_includes @game.reload.player_state['inventory'].map { |i| i['id'] }, 'dana_memo'
    end

    test 'an NPC the player has met keeps its give' do
      build(encountered: %w[dana])
      status, = inventory_add(id: 'dana_memo', type: 'notes', name: 'Memo')
      refute_equal 422, status
    end
  end
end
