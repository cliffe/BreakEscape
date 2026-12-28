require 'test_helper'

module BreakEscape
  # Heard-of techniques: an item's `mentionsTechniques` has to get through the server's filtering
  # of room and container data, or opening it records nothing. Uses the test_inventory_bag
  # scenario as authored; only the container item's mention is added here.
  class HeardMentionsRoomDataTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    setup do
      scenario = Mission.new(name: 'test_inventory_bag').generate_scenario_data
      @container = scenario.dig('rooms', 'pq_hall', 'objects').find { |o| o['id'] == 'pq_case' }
      @container['contents'].first['mentionsTechniques'] = ['tailgate']
      @inside = @container['contents'].first['id']
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario,
        player_state: { 'currentRoom' => 'pq_hall', 'unlockedRooms' => %w[pq_hall bag_store],
                        'unlockedObjects' => ['pq_case'] }
      )
    end

    test 'a note in a room keeps its mentionsTechniques' do
      get room_game_url(@game, room_id: 'pq_hall'), as: :json
      assert_response :success
      note = response.parsed_body.dig('room', 'objects').find { |o| o['id'] == 'bag_note_router' }
      assert_equal ['default_password'], note['mentionsTechniques']
    end

    test 'an item in a container keeps its mentionsTechniques' do
      get "#{game_url(@game)}/container/pq_case", as: :json
      assert_response :success
      item = response.parsed_body['contents'].find { |o| o['id'] == @inside }
      assert_equal ['tailgate'], item['mentionsTechniques']
    end
  end
end
