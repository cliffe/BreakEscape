require 'test_helper'

module BreakEscape
  # Keylogger take-back: an object with takeBack keeps the fitted item's held entry, so
  # Game#retrieve_device!(item, on:) can give the same item back. takeBack.clearGlobal goes false,
  # a capture already stored proven stays served (the latch shared with rogue WiFi) and one not
  # yet caught is never served. All values are made up.
  class KeyloggerTakeBackTest < ActiveSupport::TestCase
    PW = 'Test-Rowan-Heron-4'.freeze
    LOGGER = { 'type' => 'usb', 'id' => 'kit_logger', 'name' => 'Hardware keylogger', 'takeable' => true }.freeze

    def keyboard(id, take_back)
      obj = { 'id' => id, 'type' => 'keyboard1', 'name' => "#{id} lead", 'takeable' => false, 'interactable' => true,
              'requiresItem' => 'kit_logger', 'consumesItem' => true,
              'triggerOnInteract' => [{ 'type' => 'set_global', 'key' => 'logger_planted', 'value' => true }] }
      obj['takeBack'] = take_back unless take_back.nil?
      obj
    end

    def scenario(take_back: { 'clearGlobal' => 'logger_planted' })
      cap = { 'targetId' => 'rowan_pc_password', 'roleLabel' => 'Desk PC', 'kind' => 'credential',
              'address' => 'rowan.ashby', 'secret' => PW, 'proof' => { 'planted' => 'kit_logger', 'on' => 'rowan_keyboard' } }
      {
        'startRoom' => 'office',
        'social' => { 'captures' => { 'revealSecret' => true } },
        'globalVariables' => { 'logger_planted' => false },
        'rooms' => {
          'office' => {
            'type' => 'room_office', 'connections' => { 'west' => 'lab' },
            'npcs' => [{ 'id' => 'rowan', 'displayName' => 'Rowan Test', 'npcType' => 'person',
                         'eventMappings' => [{ 'eventPattern' => 'workstation_owner_returned:rowan_pc',
                                               'condition' => 'globalVars.logger_planted', 'addCapture' => cap }] }],
            'objects' => [
              { 'id' => 'rowan_pc', 'type' => 'pc', 'name' => 'Rowan PC', 'locked' => true, 'lockType' => 'password', 'requires' => PW },
              keyboard('rowan_keyboard', take_back)
            ]
          },
          'lab' => { 'type' => 'room_office', 'connections' => { 'east' => 'office' }, 'locked' => true,
                     'lockType' => 'key', 'requires' => 'lab_key', 'objects' => [keyboard('lab_keyboard', true)] }
        }
      }
    end

    def build_game(take_back: { 'clearGlobal' => 'logger_planted' }, unlocked: %w[office lab])
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
        scenario: scenario(take_back: take_back),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => unlocked, 'inventory' => [LOGGER.dup],
                        'globalVariables' => { 'logger_planted' => false } }
      )
    end

    # What POST /inventory 'remove' with used_on does
    def fit(on)
      @game.reload
      @game.record_planted_item!('kit_logger', on)
      @game.remove_inventory_item!('kit_logger')
      @game.player_state['globalVariables']['logger_planted'] = true
      @game.save!
    end

    def claim
      @game.reload
      @game.record_capture!({ 'targetId' => 'rowan_pc_password', 'kind' => 'credential', 'address' => 'rowan.ashby',
                              'roleLabel' => 'Desk PC' }, scenario: @game.scenario_data)
      @game.save!
    end

    def served
      @game.reload.capture_secrets_for_client
    end

    def held
      Array(@game.reload.player_state['inventory']).count { |i| i['id'] == 'kit_logger' }
    end

    test 'take back returns the same item, clears the global and the object can be fitted again' do
      build_game
      fit('rowan_keyboard')
      assert_equal 0, held
      assert_equal [{ 'item' => 'kit_logger', 'on' => 'rowan_keyboard', 'name' => 'Hardware keylogger', 'global' => 'logger_planted' }],
                   @game.take_back_fitted_for_client

      result = @game.retrieve_device!('kit_logger', on: 'rowan_keyboard')
      assert_equal true, result[:ok]
      assert_equal 'Hardware keylogger', result[:item]['name']
      assert_equal 'logger_planted', result[:cleared_global]
      assert_equal 1, held
      assert_equal false, @game.player_state.dig('globalVariables', 'logger_planted')
      assert_empty @game.take_back_fitted_for_client

      again = @game.reload.retrieve_device!('kit_logger', on: 'rowan_keyboard')
      assert_equal 'not_fitted', again[:reason]
      assert_equal 'kit_logger', again.dig(:item, 'id'), 'a retry is told the item is already back'
      assert_equal 1, held, 'a second take-back gives no second item'

      fit('rowan_keyboard')
      assert_equal 0, held
      assert_equal 1, @game.player_state['plantedItems'].size
    end

    test 'a login caught while fitted stays served after the take-back' do
      build_game
      fit('rowan_keyboard')
      claim
      assert_equal PW, served['rowan_pc_password']
      assert_equal true, @game.reload.retrieve_device!('kit_logger', on: 'rowan_keyboard')[:ok]
      assert_equal PW, served['rowan_pc_password'], 'the latch keeps a past capture'
      assert_equal true, @game.reload.player_state.dig('seCaptures', 'rowan_pc_password', 'proven')
    end

    test 'a login not caught before the take-back is never served' do
      build_game
      fit('rowan_keyboard')
      @game.reload.retrieve_device!('kit_logger', on: 'rowan_keyboard')
      claim
      assert_nil served['rowan_pc_password']
    end

    test 'refusals: not fitted by this player, not opted in, a locked room' do
      build_game
      refused = @game.retrieve_device!('kit_logger', on: 'no_such_object')
      assert_equal 'not_fitted', refused[:reason]
      assert_nil refused[:item], 'no item in the answer for an object that takes nothing'
      assert_equal 'not_hidden', @game.retrieve_device!('kit_logger')[:reason]

      build_game(take_back: nil)
      fit('rowan_keyboard')
      assert_nil @game.player_state['plantedItems'].first['kept'], 'nothing is kept without the setting'
      assert_equal 'not_retrievable', @game.reload.retrieve_device!('kit_logger', on: 'rowan_keyboard')[:reason]
      assert_equal 0, held

      build_game
      fit('lab_keyboard')
      @game.player_state['unlockedRooms'] = ['office']
      @game.save!
      assert_equal 'room_locked', @game.reload.retrieve_device!('kit_logger', on: 'lab_keyboard')[:reason]
      assert_equal 0, held
      assert_equal 'not_fitted', @game.reload.retrieve_device!('kit_logger', on: 'rowan_keyboard')[:reason]
    end

    test 'takeBack true takes back without a global' do
      build_game(take_back: true)
      fit('rowan_keyboard')
      result = @game.reload.retrieve_device!('kit_logger', on: 'rowan_keyboard')
      assert_equal true, result[:ok]
      assert_nil result[:cleared_global]
      assert_equal true, @game.player_state.dig('globalVariables', 'logger_planted')
    end
  end
end
