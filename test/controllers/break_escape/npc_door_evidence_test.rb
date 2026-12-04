require 'test_helper'

module BreakEscape
  # SERVER_TRUST_FIX_PLAN.md S4, through the real POST /unlock: a hostile `method: npc` for an NPC
  # the player has not met is refused (422) and leaves the door shut and the call retryable; once
  # the NPC is met (and a room's npcUnlockRequires is satisfied) the same call opens it.
  class NpcDoorEvidenceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    CELLAR_KEY = { 'type' => 'key', 'id' => 'cellar_key', 'name' => 'Cellar key', 'opens_lock' => 'cellar_lock',
                   'keyPins' => [30, 40, 50, 60], 'takeable' => true }.freeze

    def scenario
      {
        'startRoom' => 'lobby',
        'rooms' => {
          'lobby' => {
            'type' => 'room_office',
            'objects' => [CELLAR_KEY],
            'connections' => { 'north' => 'vault', 'east' => 'annex', 'west' => 'cellar' },
            'npcs' => [{ 'id' => 'len', 'npcType' => 'person',
                         'eventMappings' => [{ 'eventPattern' => 'x', 'unlockDoor' => %w[vault annex] }] }]
          },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k',
                       'connections' => { 'south' => 'lobby' } },
          'cellar' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'cellar_lock',
                        'connections' => { 'south' => 'lobby' } },
          'annex' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k',
                       'npcUnlockRequires' => { 'roomUnlocked' => 'cellar' },
                       'connections' => { 'west' => 'lobby' } }
        }
      }
    end

    def build(player: :test_user, **state)
      create_access_game(
        mission: break_escape_missions(:ceo_exfil),
        player: break_escape_demo_users(player),
        scenario: scenario,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby] }.merge(state)
      )
    end

    def npc_unlock(game, room)
      post unlock_game_url(game), params: { targetType: 'door', targetId: room, attempt: 'len', method: 'npc' }, as: :json
    end

    def open_cellar_with_key(game)
      post inventory_game_url(game), params: { action_type: 'add', item: CELLAR_KEY }, as: :json
      assert_response :success, response.body
      post unlock_game_url(game), params: { targetType: 'door', targetId: 'cellar', method: 'key' }, as: :json
      assert_response :success, response.body
    end

    test 'a hostile npc unlock for an unmet NPC is refused and the door stays shut' do
      game = build
      npc_unlock(game, 'vault')
      assert_response :unprocessable_entity
      assert_equal 'Invalid attempt', JSON.parse(response.body)['message']
      assert_not_includes game.reload.player_state['unlockedRooms'], 'vault'
      assert_not_includes Array(game.player_state['encounteredNPCs']), 'len'
    end

    test 'the refusal is retryable: serving the start room meets the NPC and the same call opens the door' do
      game = build
      npc_unlock(game, 'vault')
      assert_response :unprocessable_entity
      assert_empty Array(game.reload.player_state['encounteredNPCs']), 'a refusal records nothing'

      get room_game_url(game, room_id: 'lobby'), as: :json
      assert_response :success, response.body
      assert_includes game.reload.player_state['encounteredNPCs'], 'len'

      npc_unlock(game, 'vault')
      assert_response :success
      assert_includes game.reload.player_state['unlockedRooms'], 'vault'
    end

    test 'a room spec is read as well: a met NPC opens a room whose spec is met' do
      game = build
      get room_game_url(game, room_id: 'lobby'), as: :json
      assert_response :success, response.body
      open_cellar_with_key(game)
      npc_unlock(game, 'annex')
      assert_response :success
      assert_includes game.reload.player_state['unlockedRooms'], 'annex'
    end

    test 'a room spec that is unmet refuses a met NPC' do
      game = build
      get room_game_url(game, room_id: 'lobby'), as: :json
      assert_response :success, response.body
      before = game.reload.player_state['encounteredNPCs'].dup
      npc_unlock(game, 'annex')
      assert_response :unprocessable_entity
      assert_equal 'Invalid attempt', JSON.parse(response.body)['message']
      assert_not_includes game.reload.player_state['unlockedRooms'], 'annex'
      assert_equal before, game.player_state['encounteredNPCs']
    end

    test "another player's game: the npc unlock is a 403 and records nothing" do
      other = build(player: :other_user, 'encounteredNPCs' => %w[len])
      npc_unlock(other, 'vault')
      assert_response :forbidden
      assert_not_includes other.reload.player_state['unlockedRooms'], 'vault'
    end
  end
end
