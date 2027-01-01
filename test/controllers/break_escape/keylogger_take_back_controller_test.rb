require 'test_helper'

module BreakEscape
  # POST /inventory action_type 'retrieve' with used_on (keylogger take-back): the fitted item
  # comes back once, takeBack.clearGlobal comes back false in serverGlobals, and the bootstrap
  # lists what is fitted. All values are made up.
  class KeyloggerTakeBackControllerTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    def scenario(take_back, requires)
      lead = { 'id' => 'rowan_keyboard', 'type' => 'keyboard1', 'name' => 'Keyboard lead', 'takeable' => false,
               'interactable' => true, 'requiresItem' => requires, 'consumesItem' => true,
               'triggerOnInteract' => [{ 'type' => 'set_global', 'key' => 'logger_planted', 'value' => true }] }
      lead['takeBack'] = take_back if take_back
      { 'startRoom' => 'office', 'globalVariables' => { 'logger_planted' => false, 'note' => '' },
        'startItemsInInventory' => [{ 'type' => 'usb', 'id' => 'kit_logger', 'name' => 'Hardware keylogger', 'takeable' => true }],
        'rooms' => { 'office' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [lead] } } }
    end

    def setup_game(take_back: { 'clearGlobal' => 'logger_planted' }, requires: 'kit_logger', stored: false)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario(take_back, requires),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => ['office'],
                        'inventory' => [{ 'type' => 'usb', 'id' => 'kit_logger', 'name' => 'Hardware keylogger', 'takeable' => true }],
                        'globalVariables' => { 'logger_planted' => stored } }
      )
    end

    def act(type, extra = {})
      post "/break_escape/games/#{@game.id}/inventory",
           params: { action_type: type, item: { id: 'kit_logger' }, used_on: 'rowan_keyboard' }.merge(extra), as: :json
      response.parsed_body
    end

    def held_count
      Array(@game.reload.player_state['inventory']).count { |i| i['id'] == 'kit_logger' }
    end

    def fitted_on_bootstrap
      get "/break_escape/games/#{@game.id}/scenario", as: :json
      Array(response.parsed_body['takeBackFitted'])
    end

    test 'fit, reload, take back once, fit again' do
      setup_game
      body = act('remove')
      assert_response :success
      assert_equal({ 'logger_planted' => true }, body['serverGlobals'], 'the fit writes the global itself')
      assert_equal true, stored_global
      assert_equal 0, held_count
      assert_equal [{ 'item' => 'kit_logger', 'on' => 'rowan_keyboard', 'name' => 'Hardware keylogger', 'global' => 'logger_planted' }], fitted_on_bootstrap
      assert_equal true, response.parsed_body.dig('savedGlobalVariables', 'logger_planted')

      body = act('retrieve')
      assert_response :success
      assert_equal 'kit_logger', body.dig('item', 'id')
      assert_equal({ 'logger_planted' => false }, body['serverGlobals'])
      assert_equal 1, held_count
      assert_empty fitted_on_bootstrap

      body = act('retrieve')
      assert_response :unprocessable_entity
      assert_equal 'not_fitted', body['reason']
      assert_equal 'kit_logger', body.dig('item', 'id'), 'the retry of a lost answer gets the item'
      assert_equal 1, held_count, 'no second item'

      act('remove')
      assert_equal 0, held_count
      assert_equal 1, fitted_on_bootstrap.size
    end

    CAP = { 'targetId' => 'rowan_pc_password', 'roleLabel' => 'Desk PC', 'kind' => 'credential',
            'address' => 'rowan.ashby', 'secret' => 'Test-Rowan-Heron-4' }.freeze

    def add_capture_npc(proof)
      data = @game.scenario_data
      data['social'] = { 'captures' => { 'revealSecret' => true } }
      data['rooms']['office']['npcs'] = [{ 'id' => 'rowan', 'displayName' => 'Rowan Test', 'npcType' => 'person',
                                           'eventMappings' => [{ 'eventPattern' => 'x', 'addCapture' => CAP.merge('proof' => proof) }] }]
      @game.update!(scenario_data: data)
    end

    def sync_claim(extra = {})
      put "/break_escape/games/#{@game.id}/sync_state", as: :json, params: { captures: [CAP.except('secret')] }.merge(extra)
      assert_response :success
    end

    def stored_global
      @game.reload.player_state.dig('globalVariables', 'logger_planted')
    end

    def proven
      @game.reload.player_state.dig('seCaptures', 'rowan_pc_password', 'proven')
    end

    def served
      @game.reload.capture_secrets_for_client['rowan_pc_password']
    end

    test 'reload before the fit syncs: a whileGlobals capture is still proven' do
      setup_game
      add_capture_npc('planted' => 'kit_logger', 'on' => 'rowan_keyboard', 'whileGlobals' => { 'logger_planted' => true })
      act('remove')
      # The page reloads here, its set_global never sent; its next sync carries only other things
      assert_equal 1, fitted_on_bootstrap.size
      sync_claim(globalVariables: { 'note' => 'x' })
      assert_equal true, proven
      assert_equal CAP['secret'], served
    end

    test 'a claim through sync_state on a fitted keylogger is proven, and stays served after the take-back' do
      setup_game
      add_capture_npc('planted' => 'kit_logger', 'on' => 'rowan_keyboard', 'inRoom' => 'office',
                      'whileGlobals' => { 'logger_planted' => true })
      act('remove')
      put "/break_escape/games/#{@game.id}/sync_state", as: :json, params: { globalVariables: { 'se_captures' => {
        'rowan_pc_password' => CAP.except('secret').merge('at' => 1) } } }
      assert_response :success
      assert_equal true, proven
      act('retrieve')
      assert_response :success
      assert_equal CAP['secret'], served
    end

    test 'requiresItem naming the item type or name latches a proof with no on' do
      ['usb', 'Hardware keylogger'].each do |requires|
        setup_game(requires: requires)
        add_capture_npc('planted' => 'kit_logger')
        act('remove')
        sync_claim
        assert_equal CAP['secret'], served, requires
        act('retrieve')
        assert_response :success
        assert_equal CAP['secret'], served, "#{requires}: kept after the take-back"
      end
    end

    # Why take-back.js sends pending captures first: a claim that arrives afterwards cannot be proven
    test 'a claim that arrives after the take-back is not proven' do
      setup_game
      add_capture_npc('planted' => 'kit_logger', 'on' => 'rowan_keyboard')
      act('remove')
      act('retrieve')
      sync_claim
      assert_not proven
      assert_nil served
    end

    test 'a forged take-back of a held, never fitted item changes nothing' do
      setup_game(stored: false)
      body = act('retrieve')
      assert_response :unprocessable_entity
      assert_equal 'not_fitted', body['reason']
      assert_equal 1, held_count
      assert_equal false, stored_global
    end

    test 'an object without takeBack refuses and lists nothing' do
      setup_game(take_back: nil)
      act('remove')
      assert_equal false, stored_global, 'no server write without takeBack'
      assert_empty fitted_on_bootstrap
      body = act('retrieve')
      assert_response :unprocessable_entity
      assert_equal 'not_retrievable', body['reason']
      assert_equal 0, held_count
    end
  end
end
