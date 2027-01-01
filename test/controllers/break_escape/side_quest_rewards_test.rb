require 'test_helper'

# Side quests: an item's onPickup/onRead addGlobal is counted by the server, once per game, from the
# mission's own figures; and a person's reward reaches the player once, by a give or a knock-out.
module BreakEscape
  class SideQuestRewardsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    FIND = { 'type' => 'text_file', 'id' => 'tokens_file', 'name' => 'tokens.txt', 'takeable' => true }.freeze
    ODD = { 'type' => 'text_file', 'id' => 'odd_file', 'name' => 'odd.txt', 'takeable' => true }.freeze
    PICKS = { 'type' => 'lockpick', 'id' => 'mara_picks', 'name' => "Mara's picks", 'takeable' => true }.freeze
    PASS = { 'type' => 'keycard', 'id' => 'nia_pass', 'name' => "Nia's pass", 'takeable' => true }.freeze

    def scenario
      {
        'scenario_brief' => 'Side quest rewards', 'startRoom' => 'office',
        'globalVariables' => { 'tokens' => 600, 'owned' => 0 },
        'rooms' => {
          'office' => {
            'connections' => {},
            'npcs' => [
              { 'id' => 'mara', 'displayName' => 'Mara', 'npcType' => 'person', 'position' => { 'x' => 3, 'y' => 3 },
                'itemsHeld' => [PICKS.merge('giveRequires' => { 'unlocked' => 'safe' }, 'koDrop' => true)] },
              { 'id' => 'nia', 'displayName' => 'Nia', 'npcType' => 'person', 'position' => { 'x' => 5, 'y' => 3 },
                'itemsHeld' => [PASS] }
            ],
            'objects' => [
              { 'id' => 'office_pc', 'type' => 'pc', 'name' => 'PC', 'locked' => false, 'takeable' => false,
                'contents' => [
                  FIND.merge('onPickup' => { 'addGlobal' => { 'tokens' => 1400 } }),
                  ODD.merge('onRead' => { 'addGlobal' => { 'made_up' => 5, 'owned' => 1, 'tokens' => 10 } })
                ] },
              { 'id' => 'safe', 'type' => 'safe', 'name' => 'Safe', 'locked' => true, 'lockType' => 'pin', 'requires' => '9381',
                'takeable' => false, 'contents' => [] }
            ]
          }
        }
      }
    end

    setup do
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario,
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => %w[office], 'unlockedObjects' => %w[office_pc] }
      )
      @game.update_columns(player_state: @game.player_state.merge('serverCreditGlobals' => %w[owned]))
    end

    def take(item, extra = {})
      post inventory_game_url(@game), params: { action_type: 'add', item: item }.merge(extra), as: :json
      response
    end

    def drop_from_inventory(item)
      post inventory_game_url(@game), params: { action_type: 'remove', item: item }, as: :json
      assert_response :success, response.body
    end

    def global(name)
      @game.reload.player_state.dig('globalVariables', name)
    end

    def held(id)
      Array(@game.reload.player_state['inventory']).count { |i| (i['scenarioData'] || i)['id'] == id }
    end

    def added
      Array(@game.reload.player_state.dig('room_states', 'office', 'objects_added'))
    end

    def visit_office
      get room_game_url(@game, room_id: 'office'), as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def knock_out(npc_id)
      visit_office
      post update_room_game_url(@game), params: {
        roomId: 'office', actionType: 'update_npc_state',
        data: { npcId: npc_id, stateChanges: { isKO: true, currentHP: 0 } }
      }, as: :json
      assert_response :success, response.body
    end

    def ko_drop(npc_id, item)
      post update_room_game_url(@game), params: {
        roomId: 'office', actionType: 'add_object', data: item.merge('x' => 64, 'y' => 64),
        sourceNpcId: npc_id, sourceType: 'npc_defeated'
      }, as: :json
    end

    # The npc record of a reloaded room payload
    def served_npc(npc_id)
      find = lambda do |node|
        case node
        when Hash then node['id'] == npc_id && node.key?('displayName') ? node : node.values.filter_map { |v| find.call(v) }.first
        when Array then node.filter_map { |v| find.call(v) }.first
        end
      end
      find.call(visit_office)
    end

    test 'a token file counts once: taken again, dropped and taken again, and on a later request' do
      assert_equal 200, take(FIND).status, response.body
      assert_equal({ 'tokens' => 1400 }, response.parsed_body['addedGlobals'])
      assert_equal 2000, global('tokens')

      # The repeat carries the same credit, marked, for a page that never got the first answer
      assert_equal 200, take(FIND).status
      assert_equal true, response.parsed_body['already']
      assert_equal({ 'tokens' => 1400 }, response.parsed_body['addedGlobals'])
      assert_equal 'tokens_file', response.parsed_body['creditId']
      assert_equal 2000, global('tokens')

      drop_from_inventory(FIND)
      assert_equal 0, held('tokens_file')
      visit_office
      assert_equal 200, take(FIND).status, response.body
      assert_equal 'tokens_file', response.parsed_body['creditId']
      assert_equal 1, held('tokens_file')
      assert_equal 2000, global('tokens')
    end

    test 'the load names the credited ids, and only once something is counted' do
      get scenario_game_url(@game)
      assert_response :success, response.body
      assert_nil response.parsed_body['itemGlobalsCredited']

      take(FIND)
      get scenario_game_url(@game)
      assert_equal ['tokens_file'], response.parsed_body['itemGlobalsCredited']
      assert_equal 2000, response.parsed_body.dig('savedGlobalVariables', 'tokens')
    end

    test 'the amount and the names come from the mission, whatever the browser sends' do
      [-5000, 999_999].each do |amount|
        take(FIND.merge('onPickup' => { 'addGlobal' => { 'tokens' => amount, 'made_up' => 1 } }))
        assert_response :success, response.body
      end
      assert_equal 2000, global('tokens')
      assert_nil global('made_up')
    end

    test 'an undeclared or server-owned global is not added' do
      assert_equal 200, take(ODD).status, response.body
      assert_equal({ 'tokens' => 10 }, response.parsed_body['addedGlobals'])
      assert_nil global('made_up')
      assert_equal 0, global('owned').to_i
      assert_equal 610, global('tokens')
    end

    test 'an object a browser adds to a room with its own addGlobal counts nothing' do
      visit_office
      2.times do |i|
        post update_room_game_url(@game), params: {
          roomId: 'office', actionType: 'add_object',
          data: { 'type' => 'text_file', 'id' => "mine_#{i}", 'name' => "mine #{i}", 'takeable' => true,
                  'onPickup' => { 'addGlobal' => { 'tokens' => 5000 } } }
        }, as: :json
      end
      added.each { |o| take(o.slice('type', 'id', 'name')) }
      assert_includes [nil, 600], global('tokens'), 'nothing added'
      assert_empty Array(@game.reload.player_state['itemGlobalsCredited'])
    end

    test 'a hand-over then a knock-out drops nothing extra' do
      visit_office
      assert_equal 200, take(PASS, source_npc_id: 'nia').status, response.body
      knock_out('nia')
      ko_drop('nia', PASS)
      assert_empty added
      assert_equal 1, held('nia_pass')
      assert_empty Array(served_npc('nia')['itemsHeld'])
      assert_empty Array(served_npc('nia')['koDropPending'])
    end

    test 'knock-out then reload still leaves a gated koDrop reward to pick up, once' do
      visit_office
      assert_equal 422, take(PICKS, source_npc_id: 'mara').status, 'the gate is unmet, so no hand-over'
      knock_out('mara')
      assert_includes Array(served_npc('mara')['koDropPending']), 'mara_picks', 'a reload drops it again'

      ko_drop('mara', PICKS)
      assert_response :success, response.body
      ko_drop('mara', PICKS)
      assert_equal %w[mara_picks], added.map { |o| o['id'] }

      visit_office
      assert_equal 200, take(PICKS).status, response.body
      take(PICKS)
      assert_equal 1, held('mara_picks')
    end
  end
end
