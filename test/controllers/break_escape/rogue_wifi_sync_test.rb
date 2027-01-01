require 'test_helper'
require_relative '../../support/hiding_scenario'

module BreakEscape
  # Rogue WiFi: captures with inRoom / whileGlobals proofs over the real PUT /sync_state, which
  # loads the game row without scenario_data. All values are made up.
  class RogueWifiSyncTest < ActionDispatch::IntegrationTest
    include HidingScenario

    def capture(target, narrowing)
      { 'eventPattern' => "npc_used:#{target}", 'onceOnly' => true,
        'addCapture' => { 'targetId' => target, 'roleLabel' => 'Guest WiFi', 'kind' => 'credential',
                          'address' => 'mira.t', 'secret' => 'Test-Mira-Lark-3',
                          'proof' => { 'planted' => 'kit_rogue_ap' }.merge(narrowing) } }
    end

    def build_game
      kit = KIT.deep_dup
      kit['hideable']['retrievable'] = true
      s = hiding_scenario(kit: kit)
      s['globalVariables'] = { 'ap_clone_guest' => false, 'note' => '' }
      s['rooms']['reception']['npcs'] = [{ 'id' => 'mira', 'displayName' => 'Mira Test', 'npcType' => 'person',
                                           'eventMappings' => [
                                             capture('by_room', 'inRoom' => 'reception'),
                                             capture('by_global', 'whileGlobals' => { 'ap_clone_guest' => true })
                                           ] }]
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: s,
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => ['reception'], 'inventory' => [kit_entry],
                        'globalVariables' => { 'ap_clone_guest' => true } }
      )
      assert_equal true, @game.hide_device!('kit_rogue_ap', 'pot_a')[:ok]
    end

    def sync(params)
      put "/break_escape/games/#{@game.id}/sync_state", params: params, as: :json
    end

    def claim(target)
      { 'targetId' => target, 'kind' => 'credential', 'address' => 'mira.t', 'roleLabel' => 'Guest WiFi' }
    end

    def state
      @game.reload.player_state
    end

    %w[by_room by_global].each do |target|
      test "a #{target} capture is recorded and proven by a sync" do
        build_game
        sync(captures: [claim(target)], globalVariables: { 'note' => 'kept' })
        assert_response :success
        assert_equal true, state.dig('seCaptures', target, 'proven')
        assert_equal 'kept', state.dig('globalVariables', 'note')
      end

      test "a stored unproven #{target} capture is stamped by a sync that carries another" do
        build_game
        s = state
        s['seCaptures'] = { target => claim(target).merge('proven' => false, 'at' => 1) }
        @game.update!(player_state: s)
        sync(captures: [{ 'targetId' => 'nobody' }])
        assert_response :success
        assert_equal true, state.dig('seCaptures', target, 'proven')
      end
    end

    test 'a capture whose proof check raises does not fail the rest of the sync, then or later' do
      build_game
      BreakEscape::Game.send(:define_method, :planted_entry_room) { |_entry| raise 'bad proof' }
      BreakEscape::Game.send(:private, :planted_entry_room)
      begin
        sync(captures: [claim('by_room'), claim('by_global')], globalVariables: { 'note' => 'first' })
        assert_response :success
        assert_equal false, state.dig('seCaptures', 'by_room', 'proven')
        assert_equal true, state.dig('seCaptures', 'by_global', 'proven')
        assert_equal 'first', state.dig('globalVariables', 'note')

        sync(captures: [claim('by_room')], globalVariables: { 'note' => 'second' })
        assert_response :success
        assert_equal 'second', state.dig('globalVariables', 'note')
      ensure
        BreakEscape::Game.send(:remove_method, :planted_entry_room)
      end
    end
  end
end
