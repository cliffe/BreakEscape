require 'test_helper'

module BreakEscape
  # SK1: lockType "story", a door the story keeps shut. Over the wire the server refuses every
  # unlock a player can send at it (any method, any answer, a claimed key or lockpick, no body)
  # and writes nothing; the story's own routes (an NPC with permission, unlock_room! from a flag
  # reward or a deduction effect) still open it, and it stays open after a reload.
  class StoryLockUnlockTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    HINT = 'Mrs Penhallow keeps the vault shut until she has heard you out.'.freeze

    setup do
      scenario = {
        'startRoom' => 'hall',
        'rooms' => {
          'hall' => {
            'type' => 'room_office', 'locked' => false, 'connections' => { 'north' => 'vault' },
            'objects' => [{ 'id' => 'log_box', 'type' => 'safe', 'name' => 'Log box', 'locked' => true,
                            'lockType' => 'key', 'requires' => 'log_key', 'contents' => [] }],
            'npcs' => [
              { 'id' => 'warden', 'displayName' => 'Warden', 'npcType' => 'person', 'unlockable' => ['vault'] },
              { 'id' => 'clerk', 'displayName' => 'Clerk', 'npcType' => 'person',
                'eventMappings' => [{ 'eventPattern' => 'global_variable_changed:heard_out', 'unlockDoor' => 'vault' }] },
              { 'id' => 'stranger', 'displayName' => 'Stranger', 'npcType' => 'person' }
            ]
          },
          # A `requires` here is an authoring slip the validator would not ask for; it is set so
          # a claimed key that really matches it is shown to be refused as well.
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'story', 'requires' => 'vault_key',
                       'lockedHint' => HINT, 'npcUnlockRequires' => { 'objectUnlocked' => 'log_box' }, 'connections' => { 'south' => 'hall' }, 'objects' => [] }
        }
      }
      @game = Game.create!(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario_data: scenario,
        player_state: { 'currentRoom' => 'hall', 'unlockedRooms' => ['hall'], 'unlockedObjects' => [],
                        'inventory' => [{ 'type' => 'lockpick', 'name' => 'Lock Pick Kit' },
                                        { 'type' => 'pin-cracker', 'name' => 'PIN Cracker' },
                                        { 'type' => 'rfid_cloner', 'name' => 'RFID Flipper' },
                                        { 'type' => 'key', 'key_id' => 'vault_key', 'opens_lock' => 'vault_key',
                                          'name' => 'Vault key' },
                                        { 'type' => 'keycard', 'card_id' => 'vault_key', 'name' => 'Badge' }],
                        'encounteredNPCs' => %w[warden clerk], 'globalVariables' => {}, 'notes' => [], 'health' => 100,
                        'objectivesState' => { 'tasks' => {}, 'aims' => {} } }
      )
    end

    def unlock(params)
      post unlock_game_url(@game), params: params, as: :json
    end

    # The story moment the vault names: the log box opened, by the real unlock route.
    def story_moment!
      unlock(targetType: 'object', targetId: 'log_box', method: 'lockpick')
      assert_equal true, response.parsed_body['success'], response.body
      @game.reload
    end

    def snapshot
      @game.reload
      [@game.player_state.deep_dup, @game.scenario_data.deep_dup, @game.updated_at]
    end

    def assert_refused_and_unchanged(params)
      before = snapshot
      unlock(params)
      refute_equal true, (response.parsed_body['success'] rescue nil), "#{params.inspect} => #{response.body}"
      refute_includes @game.reload.player_state['unlockedRooms'], 'vault', params.inspect
      assert_equal before, snapshot, "#{params.inspect} changed nothing"
      refute_includes response.body, 'vault_key', 'the refusal names nothing that opens the door'
      refute_includes response.body, 'warden'
    end

    test 'every method a player can name is refused and writes nothing' do
      methods = %w[key lockpick pin password rfid biometric bluetooth ble combination cryptex flag flag_reward
                   unlocked story login npc made_up]
      methods.each do |m|
        ['vault_key', '0000', 'password', 'stranger', 'no_such_npc', '', nil].each do |attempt|
          assert_refused_and_unchanged(targetType: 'door', targetId: 'vault', method: m, attempt: attempt)
        end
      end
      assert_refused_and_unchanged(targetType: 'door', targetId: 'vault', method: 'rfid', card_ids: %w[vault_key])
      assert_refused_and_unchanged(targetType: 'door', targetId: 'vault', method: '', attempt: '')
    end

    test 'a request with no method, or no body at all, is refused and writes nothing' do
      assert_refused_and_unchanged(targetType: 'door', targetId: 'vault')
      assert_refused_and_unchanged({})
      before = snapshot
      post unlock_game_url(@game)
      refute_equal true, (response.parsed_body['success'] rescue nil)
      assert_equal before, snapshot
    end

    test 'an NPC the player has not met, or one with no permission, is refused' do
      story_moment!
      @game.player_state['encounteredNPCs'] = %w[stranger]
      @game.save!
      %w[warden clerk stranger nobody].each do |npc|
        assert_refused_and_unchanged(targetType: 'door', targetId: 'vault', method: 'npc', attempt: npc)
      end
    end

    test 'the server keeps the story door in its no-method list' do
      assert_equal [], Game::UNLOCK_METHODS_BY_LOCK_TYPE['story']
      %w[key lockpick pin password rfid unlocked npc story].each do |m|
        refute @game.unlock_method_matches_lock?('story', m), m
      end
    end

    test 'the browser is told the hint and that it is locked, and nothing that opens it' do
      get scenario_game_url(@game), as: :json
      assert_response :success
      vault = response.parsed_body.dig('rooms', 'vault')
      assert_equal true, vault['locked']
      assert_equal 'story', vault['lockType']
      assert_equal HINT, vault['lockedHint']
      refute vault.key?('requires')
    end

    test 'before the story moment an NPC with permission cannot open it, and nothing is written' do
      %w[warden clerk].each do |npc|
        assert_refused_and_unchanged(targetType: 'door', targetId: 'vault', method: 'npc', attempt: npc)
      end
    end

    test 'the browser cannot supply the story moment' do
      put sync_state_game_url(@game), params: { unlockedObjects: ['log_box'],
                                                 globalVariables: { 'log_signed' => true } }, as: :json
      assert_response :success, response.body
      assert_refused_and_unchanged(targetType: 'door', targetId: 'vault', method: 'npc', attempt: 'warden')
    end

    test 'an NPC with permission opens it (unlock_door tag), and it stays open after a reload' do
      story_moment!
      unlock(targetType: 'door', targetId: 'vault', method: 'npc', attempt: 'warden')
      assert_response :success, response.body
      assert_equal true, response.parsed_body['success']
      assert_includes @game.reload.player_state['unlockedRooms'], 'vault'

      get scenario_game_url(@game), as: :json
      assert_equal false, response.parsed_body.dig('rooms', 'vault', 'locked')
      unlock(targetType: 'door', targetId: 'vault', method: 'unlocked')
      assert_equal true, response.parsed_body['success'], response.body
    end

    test 'an unlockDoor event mapping opens it after the story moment' do
      story_moment!
      unlock(targetType: 'door', targetId: 'vault', method: 'npc', attempt: 'clerk')
      assert_equal true, response.parsed_body['success'], response.body
      assert_includes @game.reload.player_state['unlockedRooms'], 'vault'
    end

    test 'a flag reward or deduction effect (unlock_room!) opens it for good' do
      @game.unlock_room!('vault')
      get scenario_game_url(@game), as: :json
      assert_equal false, response.parsed_body.dig('rooms', 'vault', 'locked')
      unlock(targetType: 'door', targetId: 'vault', method: 'unlocked')
      assert_equal true, response.parsed_body['success'], response.body
    end
  end
end
