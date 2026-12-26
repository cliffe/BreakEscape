# frozen_string_literal: true

require 'test_helper'

module BreakEscape
  # EH1 heldItemGlobals through a real sync_state request, which loads the row without scenario_data.
  class HeldItemGlobalsSyncTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

    SCENARIO = {
      'startRoom' => 'a',
      'rooms' => { 'a' => { 'type' => 'room_reception' } },
      'startItemsInInventory' => [{ 'type' => 'lockpick', 'id' => 'picks', 'name' => 'Picks' }],
      'globalVariables' => { 'held_picks' => false, 'held_card' => false, 'met_gwen' => false }
    }.freeze
    RULES = { 'held_picks' => { 'type' => 'lockpick' }, 'held_card' => { 'id' => 'card_a' } }.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood'
        pref.in_game_name = 'Tester'
      end
    end

    def new_game(extra = {})
      Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player,
                   scenario_data: SCENARIO.deep_dup.merge(extra))
    end

    def sync(game, globals)
      put "/break_escape/games/#{game.id}/sync_state", params: { globalVariables: globals }, as: :json
      assert_response :success
      game.reload.player_state['globalVariables']
    end

    test 'a sync saves ordinary globals and refuses held flags' do
      stored = sync(new_game('heldItemGlobals' => RULES.deep_dup),
                    'met_gwen' => true, 'held_card' => true, 'held_picks' => false)
      assert_equal true, stored['met_gwen']
      assert_not stored['held_card']
      assert_equal true, stored['held_picks']
    end

    # A deduction case with one blank card to write and one open Wi-Fi network to join.
    ANSWER_SCENARIO = {
      'startRoom' => 'a',
      'social' => { 'deduction' => {} },
      'networks' => { 'open' => { 'name' => 'Open', 'wifi' => { 'ssid' => 'Open-Net' } } },
      'writableCards' => {
        'blankItem' => 'blank_x',
        'cards' => [{ 'member' => 'ann', 'name' => 'Ann', 'item' => { 'id' => 'card_ann', 'type' => 'qr_card', 'name' => 'Ann card' } }],
        'pageVersions' => [{ 'id' => 'good', 'label' => 'Good' }]
      },
      'rooms' => { 'a' => { 'type' => 'room_reception', 'objects' => [
        { 'id' => 'ap', 'type' => 'pc', 'name' => 'Access point', 'wifiAp' => true, 'network' => 'open' }
      ] } },
      'globalVariables' => { 'held_blank' => false, 'held_link' => false },
      'heldItemGlobals' => { 'held_blank' => { 'id' => 'blank_x' }, 'held_link' => { 'id' => 'netlink_wifi_open' } }
    }.freeze

    def answer_game
      create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: @player, scenario: ANSWER_SCENARIO,
        player_state: { 'currentRoom' => 'a', 'unlockedRooms' => %w[a], 'encounteredNPCs' => %w[ann],
                        'inventory' => [{ 'id' => 'blank_x', 'type' => 'blank_card', 'name' => 'Blank card' }],
                        'globalVariables' => { 'held_blank' => true, 'held_link' => false } }
      )
    end

    def answer(game, path, params)
      post "/break_escape/games/#{game.id}/#{path}", params: params, as: :json
      response.parsed_body
    end

    test 'writing a card from the last blank answers with the flag false' do
      body = answer(answer_game, 'writable_cards', { mode: 'write', member: 'ann' })
      assert_response :success, response.body
      assert_equal false, body.dig('serverGlobals', 'held_blank'), body.inspect
    end

    test 'a refused card carries no server writes' do
      body = answer(answer_game, 'writable_cards', { mode: 'write', member: 'nobody' })
      assert_response :unprocessable_entity
      assert_not body.key?('serverGlobals')
    end

    test 'joining a network answers with the changed flag' do
      body = answer(answer_game, 'network/join', { ap_id: 'ap' })
      assert_response :success, response.body
      assert_equal true, body.dig('serverGlobals', 'held_link'), body.inspect
    end

    test 'a sync still saves in a scenario without held flags' do
      assert_equal true, sync(new_game, 'met_gwen' => true)['met_gwen']
    end
  end
end
