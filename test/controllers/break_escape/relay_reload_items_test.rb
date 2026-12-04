require 'test_helper'

module BreakEscape
  # m06 deploy follow-up: the has_<item> VARs of HaX's ink mirror what HaX holds, and on a reload the
  # client derives them from the room payload's itemsHeld for HaX. So the server must answer that
  # payload from its own give records: the item is there before the give and gone after it, with every
  # other relayed item still held, and the give adds only the one npc_given_items record (no other
  # player_state growth to re-send). Real scenarios, real room endpoint.
  class RelayReloadItemsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    HAX = {
      'm03_ghost_in_the_machine' => ['agent_0x99', 'relayed_executive_keycard', { 'npcKo' => 'victoria_sterling' }],
      'm04_critical_failure' => ['agent_0x99', 'relayed_workshop_keycard', { 'npcKo' => 'operative_relay' }],
      'm05_insider_trading' => ['agent_0x99_handler', 'relayed_contractor_pass', { 'npcKo' => 'patricia_morgan' }],
      'm06_follow_the_money' => ['agent_0x99_handler', 'relayed_cto_badge', { 'npcMet' => 'irina_volkova' }]
    }.freeze

    def scenario(name)
      JSON.parse(BreakEscape::ScenarioBinding.render(
                   File.read(BreakEscape::Engine.root.join("scenarios/#{name}/scenario.json.erb")), {}
                 ))
    end

    def hax_room(data, npc_id)
      data['rooms'].find { |_id, r| Array(r['npcs']).any? { |n| n['id'] == npc_id } }&.first
    end

    def held_ids(room_id, npc_id)
      get room_game_url(@game, room_id: room_id)
      assert_response :success
      npc = response.parsed_body['room']['npcs'].find { |n| n['id'] == npc_id }
      assert_not_nil npc, "#{npc_id} is in the room payload"
      Array(npc['itemsHeld']).map { |i| i['id'] }
    end

    HAX.each do |name, (npc_id, item_id, gate)|
      test "#{name}: HaX's itemsHeld on a reload loses exactly the relayed item once given" do
        data = scenario(name)
        room_id = hax_room(data, npc_id)
        assert_not_nil room_id, 'HaX is listed in a room'
        @game = create_access_game(
          mission: break_escape_missions(:ceo_exfil),
          player: break_escape_demo_users(:test_user),
          scenario: data,
          player_state: { 'unlockedRooms' => [data['startRoom'], room_id].compact.uniq }
        )

        before = held_ids(room_id, npc_id)
        assert_includes before, item_id, 'HaX holds the relay item before the give'

        state = @game.reload.player_state.deep_dup
        state['encounteredNPCs'] = (Array(state['encounteredNPCs']) + [npc_id, gate['npcMet'], gate['npcKo']].compact).uniq
        @game.update!(player_state: state)
        if gate['npcKo']
          put sync_state_game_url(@game), params: { npcHostility: { gate['npcKo'] => { hostile: true, ko: true } } }, as: :json
          assert_response :success
        end
        keys_before = @game.reload.player_state.keys

        item = Array(data['rooms'][room_id]['npcs'].find { |n| n['id'] == npc_id }['itemsHeld']).find { |i| i['id'] == item_id }
        post inventory_game_url(@game), params: { action_type: 'add', item: item, source_npc_id: npc_id }, as: :json
        assert_response :success, response.body

        after = held_ids(room_id, npc_id)
        assert_equal before - [item_id], after
        assert_equal [], @game.reload.player_state.keys - keys_before - %w[npc_given_items],
                     'the give adds no player_state key beyond the one gift record'
        assert_equal 1, Array(@game.player_state.dig('npc_given_items', npc_id)).size
      end
    end
  end
end
