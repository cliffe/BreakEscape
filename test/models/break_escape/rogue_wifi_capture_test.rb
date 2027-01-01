require 'test_helper'
require_relative '../../support/hiding_scenario'

module BreakEscape
  # Rogue WiFi: a retrievable hidden device, planted proofs with inRoom and whileGlobals, the
  # latch that keeps a captured login served after a take-back, and Game#retrieve_device!.
  # Mira (reception) has no account (the keylogger shape, an authored secret); Osei (comms) is
  # an account holder whose password the account pass serves. All values are made up.
  class RogueWifiCaptureTest < ActiveSupport::TestCase
    include HidingScenario

    MIRA_PW = 'Test-Mira-Lark-3'.freeze
    OSEI_PW = 'Test-Osei-Kite-7'.freeze

    def kit(retrievable: true)
      k = KIT.deep_dup
      k['hideable']['rooms'] = %w[reception comms]
      k['hideable'].delete('exclude')
      k['hideable']['retrievable'] = true if retrievable
      k['hideable']['roomGlobal'] = 'ap_room'
      k
    end

    def mapping(target, room, address, secret: nil)
      cap = { 'targetId' => target, 'roleLabel' => 'Guest WiFi', 'kind' => 'credential', 'address' => address,
              'proof' => { 'planted' => 'kit_rogue_ap', 'inRoom' => room, 'whileGlobals' => { 'ap_clone_guest' => true } } }
      cap['secret'] = secret if secret
      { 'eventPattern' => "npc_used:#{room}_laptop", 'onceOnly' => true, 'addCapture' => cap }
    end

    def scenario(retrievable: true)
      s = hiding_scenario(kit: kit(retrievable: retrievable))
      s['globalVariables'] = { 'ap_clone_guest' => false, 'ap_room' => '' }
      s['rooms']['reception']['npcs'] = [{ 'id' => 'mira', 'displayName' => 'Mira Test', 'npcType' => 'person',
                                           'eventMappings' => [mapping('mira_pc_password', 'reception', 'mira.t', secret: MIRA_PW)] }]
      s['rooms']['reception']['objects'] << { 'id' => 'mira_pc', 'type' => 'pc', 'name' => 'Mira PC', 'locked' => true,
                                              'lockType' => 'password', 'requires' => MIRA_PW }
      s['rooms']['comms']['npcs'] = [{ 'id' => 'osei', 'displayName' => 'Osei Test', 'npcType' => 'person',
                                       'creds' => { 'username' => 'osei.b', 'password' => OSEI_PW },
                                       'eventMappings' => [mapping('osei_pc_password', 'comms', 'osei.b')] }]
      s['rooms']['comms']['objects'] << { 'id' => 'osei_pc', 'type' => 'pc', 'name' => 'Osei PC', 'locked' => true,
                                          'lockType' => 'password', 'requires' => OSEI_PW }
      s
    end

    def build_game(retrievable: true, cloning: true, unlocked: %w[reception comms])
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario(retrievable: retrievable),
        player_state: { 'currentRoom' => 'reception', 'unlockedRooms' => unlocked, 'inventory' => [kit_entry],
                        'globalVariables' => { 'ap_clone_guest' => cloning } }
      )
    end

    def claim(target, address)
      @game.reload
      @game.record_capture!({ 'targetId' => target, 'kind' => 'credential', 'address' => address,
                              'roleLabel' => 'Guest WiFi' }, scenario: @game.scenario_data)
      @game.save!
    end

    def served
      @game.reload.capture_secrets_for_client
    end

    def held_ids
      Array(@game.reload.player_state['inventory']).map { |i| i['id'] }
    end

    test 'the device in the right room while cloning serves that room only' do
      build_game
      assert_equal true, @game.hide_device!('kit_rogue_ap', 'pot_a')[:ok]
      claim('mira_pc_password', 'mira.t')
      claim('osei_pc_password', 'osei.b')
      out = served
      assert_equal MIRA_PW, out['mira_pc_password']
      assert_nil out['osei_pc_password'], 'the device is not in the comms room'
    end

    test 'not cloning serves nothing' do
      build_game(cloning: false)
      @game.hide_device!('kit_rogue_ap', 'pot_a')
      claim('mira_pc_password', 'mira.t')
      assert_nil served['mira_pc_password']
    end

    test 'an unplanted device serves nothing' do
      build_game
      claim('mira_pc_password', 'mira.t')
      claim('osei_pc_password', 'osei.b')
      assert_empty served
    end

    test 'take back keeps the captured login, returns the item and a hide elsewhere catches the other' do
      build_game
      @game.hide_device!('kit_rogue_ap', 'pot_a')
      claim('mira_pc_password', 'mira.t')
      result = @game.reload.retrieve_device!('kit_rogue_ap')
      assert_equal true, result[:ok]
      assert_equal({ 'item' => 'kit_rogue_ap', 'room' => 'reception' }, result[:retrieved])
      assert_empty Array(@game.reload.player_state['plantedItems'])
      assert_equal ['kit_rogue_ap'], held_ids
      assert_equal MIRA_PW, served['mira_pc_password'], 'the latch keeps a past capture'

      assert_equal true, @game.reload.hide_device!('kit_rogue_ap', 'comms_pot')[:ok]
      claim('osei_pc_password', 'osei.b')
      out = served
      assert_equal OSEI_PW, out['osei_pc_password']
      assert_equal MIRA_PW, out['mira_pc_password']

      assert_equal true, @game.reload.retrieve_device!('kit_rogue_ap')[:ok]
      out = served
      assert_equal OSEI_PW, out['osei_pc_password'], 'the account latch keeps the password'
      assert_equal MIRA_PW, out['mira_pc_password']
    end

    test 'quest evidence from a planted capture is kept after a take-back' do
      build_game
      @game.hide_device!('kit_rogue_ap', 'comms_pot')
      ids = %w[comms_pot:kit_rogue_ap osei]
      ids.each { |id| assert @game.reload.send(:quest_capture?, id), id }
      @game.reload.retrieve_device!('kit_rogue_ap')
      ids.each { |id| assert @game.reload.send(:quest_capture?, id), "#{id} after take-back" }
      refute @game.send(:quest_capture?, 'mira'), 'never proved, so not kept'
      refute @game.send(:quest_capture?, 'pot_a:kit_rogue_ap')
    end

    test 'a claim made with the device elsewhere is not latched by a take-back' do
      build_game
      @game.hide_device!('kit_rogue_ap', 'pot_a')
      claim('osei_pc_password', 'osei.b')
      @game.reload.retrieve_device!('kit_rogue_ap')
      assert_nil served['osei_pc_password']
      assert_nil @game.reload.player_state.dig('seCaptures', 'osei_pc_password', 'proven').presence
    end

    test 'a second take-back is refused and gives no second item' do
      build_game
      @game.hide_device!('kit_rogue_ap', 'pot_a')
      assert_equal true, @game.reload.retrieve_device!('kit_rogue_ap')[:ok]
      again = @game.reload.retrieve_device!('kit_rogue_ap')
      assert_equal false, again[:ok]
      assert_equal 'not_hidden', again[:reason]
      assert_equal ['kit_rogue_ap'], held_ids
    end

    test 'take-back refusals leave state unchanged' do
      build_game
      before = @game.reload.player_state.deep_dup
      assert_equal 'not_hidden', @game.retrieve_device!('kit_rogue_ap')[:reason]
      assert_equal 'not_hidden', @game.retrieve_device!('mira_pc')[:reason]
      assert_equal before, @game.reload.player_state

      build_game(retrievable: false)
      @game.hide_device!('kit_rogue_ap', 'pot_a')
      assert_equal [{ 'item' => 'kit_rogue_ap', 'on' => 'pot_a' }], @game.reload.player_state['plantedItems'],
                   'no kept entry without retrievable'
      before = @game.reload.player_state.deep_dup
      assert_equal 'not_retrievable', @game.retrieve_device!('kit_rogue_ap')[:reason]
      assert_equal before, @game.reload.player_state

      build_game
      @game.hide_device!('kit_rogue_ap', 'comms_pot')
      state = @game.reload.player_state
      state['unlockedRooms'] = ['reception']
      @game.update!(player_state: state)
      assert_equal 'room_locked', @game.reload.retrieve_device!('kit_rogue_ap')[:reason]
    end

    test 'the bootstrap hideable carries retrievable and roomGlobal only when set' do
      build_game
      defn = @game.hideables_for_client['kit_rogue_ap']
      assert_equal true, defn['retrievable']
      assert_equal 'ap_room', defn['roomGlobal']
      build_game(retrievable: false)
      refute @game.hideables_for_client['kit_rogue_ap'].key?('retrievable')
    end
  end
end
