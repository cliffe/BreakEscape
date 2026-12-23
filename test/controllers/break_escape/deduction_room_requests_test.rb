require 'test_helper'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/deduction_t5'
require_relative '../../support/access_model_scenario'
require_relative '../../support/access_social_scenario'
require_relative '../../support/network_model_scenario'

# P10-S1, plan §11.9 "Room data": the request-level answers that carry room and container data
# (the door answer, POST /npc_workaround, the scoped container branches, the POST /unlock object
# answer, the sign-in desktop, the network join and unplug answers, the flag-reward give_item
# answer) hold no unearned cell id in a case, and are unchanged in a scenario without one.
module BreakEscape
  class DeductionRoomRequestsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include ActiveSupport::Testing::TimeHelpers
    include NetworkRequests

    DCS = DeductionCaseScenario

    def assert_w2_golden(name, body)
      expected, live = DeductionT5.w2_golden(name, body, @game)
      assert_equal expected, live
    end
    HOOK = /se_intel_c_/.freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name    = 'TestAgent'
      end
    end

    # The cell facts and (when `with_case`) the deduction block, merged into a fixture scenario.
    def with_case(data, with_case: true)
      social = (data['social'] ||= {})
      social['intelFacts'] = (social['intelFacts'] || {}).merge(DCS.intel_facts)
      with_case ? social['deduction'] = DCS.deduction : social.delete('deduction')
      data
    end

    def build(data, state = {})
      @game = create_access_game(mission: break_escape_missions(:ceo_exfil), player: @player, scenario: data,
                                 player_state: DCS.player_state.merge(state))
    end

    def assert_no_cell_ties(body, context = nil)
      assert_empty DCS.cell_ties(body), "#{context}: a cell tie shipped"
      assert_no_match HOOK, JSON.generate(body), "#{context}: a hook on a cell shipped"
    end

    # ---------------------------------------------------------------- door answer
    # A locked office behind a pin, holding an evidence item, a desk with a text-form board line on a
    # cell, and a clerk whose mapping reads a cell hook and who holds an item naming a cell.
    def door_scenario(with_case: true)
      data = DCS.scenario
      office = data['rooms']['office']
      office.merge!('lockType' => 'pin', 'requires' => '4321')
      office['objects'] << { 'id' => 'office_note', 'type' => 'notes', 'name' => 'Note', 'takeable' => true,
                             'revealsFacts' => %w[c_a_item plain_fact] }
      office['objects'] << DCS.desk.merge('id' => 'office_desk')
      office['npcs'] = [{ 'id' => 'clerk', 'displayName' => 'Clerk', 'npcType' => 'person',
                          'eventMappings' => [{ 'eventPattern' => 'global_variable_changed:se_intel_c_a_motive', 'targetKnot' => 'x' },
                                              { 'eventPattern' => 'item_picked_up:memo', 'targetKnot' => 'y',
                                                'onTrigger' => [{ 'type' => 'grant_fact', 'fact' => 'c_a_said' }] }],
                          'itemsHeld' => [{ 'id' => 'badge', 'type' => 'keycard', 'name' => 'Badge', 'revealsFacts' => ['c_a_said'] }] }]
      with_case(data, with_case: with_case)
    end

    def open_office
      post unlock_game_url(@game), params: { targetType: 'door', targetId: 'office', method: 'pin', attempt: '4321' }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    test 'the door answer holds no cell tie and no hook on a cell; a non-cell id stays' do
      build(door_scenario)
      body = open_office
      assert_equal true, body['success']
      room = body['roomData']
      assert_no_cell_ties(room, 'door answer')
      note = (room['objects'] || room.dig('room', 'objects')).find { |o| o['id'] == 'office_note' }
      assert_equal ['plain_fact'], note['revealsFacts']
      clerk = (room['npcs'] || room.dig('room', 'npcs')).first
      assert_equal ['item_picked_up:memo'], clerk['eventMappings'].map { |m| m['eventPattern'] }
      assert_not clerk['itemsHeld'][0].key?('revealsFacts')
      assert_equal %w[c_a_item plain_fact], @game.reload.scenario_data.dig('rooms', 'office', 'objects').find { |o| o['id'] == 'office_note' }['revealsFacts']
    end

    test 'the door answer keeps an earned cell id' do
      build(door_scenario, 'deduction' => { 'v' => 1, 'earned' => %w[c_a_item c_a_said] })
      room = open_office['roomData']
      note = (room['objects'] || room.dig('room', 'objects')).find { |o| o['id'] == 'office_note' }
      assert_equal %w[c_a_item plain_fact], note['revealsFacts']
      clerk = (room['npcs'] || room.dig('room', 'npcs')).first
      assert_equal ['c_a_said'], clerk['itemsHeld'][0]['revealsFacts']
    end

    test 'without a case the door answer is unchanged' do
      data = door_scenario(with_case: false)
      build(data)
      room = open_office['roomData']
      stored = @game.reload.scenario_data['rooms']['office']
      assert_equal DCS.cell_ties(stored).sort, DCS.cell_ties(room).sort
      assert_not_empty DCS.cell_ties(room)
      assert_match(/se_intel_c_a_motive/, JSON.generate(room))
      assert_w2_golden('door_room_data', room)
    end

    # ---------------------------------------------------------------- POST /unlock object answer
    def drawer_scenario(with_case: true)
      data = DCS.scenario
      drawer = data['rooms']['lobby']['objects'].find { |o| o['id'] == 'drawer' }
      drawer.merge!('lockType' => 'pin', 'requires' => '1234')
      with_case(data, with_case: with_case)
    end

    def open_drawer
      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'drawer', method: 'pin', attempt: '1234' }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    test 'the POST /unlock object answer of a lockpicked drawer holds no unearned cell id' do
      build(drawer_scenario, 'unlockedObjects' => [])
      body = open_drawer
      assert_equal true, body['hasContents']
      memo = body['contents'][0]
      assert_not memo.key?('revealsFacts')
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, memo['triggerOnInteract'][0])
      assert_no_cell_ties(body, 'unlock answer')
      assert_equal ['c_a_item'], @game.reload.scenario_data.dig('rooms', 'lobby', 'objects', 2, 'contents', 0, 'revealsFacts')
    end

    test 'the POST /unlock object answer keeps an earned cell id' do
      build(drawer_scenario, 'unlockedObjects' => [], 'deduction' => { 'v' => 1, 'earned' => ['c_a_item'] })
      assert_equal ['c_a_item'], open_drawer['contents'][0]['revealsFacts']
    end

    test 'without a case the POST /unlock object answer is unchanged' do
      build(drawer_scenario(with_case: false), 'unlockedObjects' => [])
      body = open_drawer
      memo = body['contents'][0]
      assert_equal ['c_a_item'], memo['revealsFacts']
      assert_equal 'c_b_trig', memo['triggerOnInteract'][0]['fact']
      assert_w2_golden('unlock_object', body)
    end

    # ---------------------------------------------------------------- POST /npc_workaround
    # Tom's prop_door workaround serves the store room, which holds an evidence item and an NPC.
    def workaround_scenario(with_case: true)
      data = AccessWorkScenarioHelper.scenario
      with_case(data, with_case: with_case)
    end

    module AccessWorkScenarioHelper
      def self.scenario
        require_relative '../../support/access_work_scenario'
        data = AccessWorkScenario.scenario
        data['globalVariables'].merge!('rota_down' => false, 'store_door_propped' => false)
        data['resources']['rota'] = { 'kind' => 'rota', 'name' => 'Shift rota system', 'offWhen' => 'rota_down' }
        office = data['rooms']['office']
        office['connections']['north'] = 'store_room'
        office['objects'] += [AccessWorkScenario.pc('tom_pc'),
                              { 'type' => 'fire_extinguisher1', 'id' => 'store_wedge', 'name' => 'Extinguisher',
                                'revealOnGlobal' => 'store_door_propped' }]
        office['npcs'] += [
          AccessWorkScenario.staff('tom', 'tfletcher', 'Tom-Teal-40', 'workNeeds' => ['+rota'], 'role' => %w[facilities staff],
                                                                       'workarounds' => [{ 'at' => 40, 'do' => 'prop_door', 'door' => 'store_room',
                                                                                           'prop' => 'store_wedge', 'setGlobal' => 'store_door_propped' }])
        ]
        data['rooms']['store_room'] = {
          'type' => 'room_office', 'connections' => { 'south' => 'office' }, 'locked' => true, 'lockType' => 'rfid',
          'access' => { 'roles' => ['facilities'] },
          'objects' => [AccessWorkScenario.pc('una_pc'),
                        { 'id' => 'store_note', 'type' => 'notes', 'name' => 'Store note', 'takeable' => true,
                          'revealsFacts' => %w[c_a_item plain_fact],
                          'triggerOnInteract' => [{ 'type' => 'grant_fact', 'fact' => 'c_a_motive' }] }],
          'npcs' => [AccessWorkScenario.staff('una', 'uwalsh', 'Una-Umber-19', 'workNeeds' => ['+rota'],
                                                                                  'itemsHeld' => [{ 'id' => 'una_card', 'type' => 'keycard', 'name' => 'Card',
                                                                                                    'revealsFacts' => ['c_a_said'] }])]
        }
        AccessWorkScenario.assign_owners!(data)
      end
    end

    def work_build(data)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: @player, scenario: data,
        player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => %w[lobby office],
                        'encounteredNPCs' => %w[dana kai ian amy omar temp_user tom],
                        'globalVariables' => { 'rota_down' => true, 'store_door_propped' => false } }.merge(DCS.player_state.slice('inventory'))
      )
    end

    def rota_fail
      { npc_id: 'tom', event: 'fail', need: 'work', object_id: 'tom_pc', missing: [{ id: 'rota', why: 'down' }] }
    end

    # The prop_door hand-over of Tom's: two spaced fails, then the request that spends it.
    def propped_store_answer
      t = Time.current
      run = nil
      2.times do |i|
        travel_to(t + (i * 25)) do
          post npc_frustration_game_url(@game), params: { reports: [rota_fail] }, as: :json
          run = response.parsed_body['answers'].first['run']
        end
      end
      travel_to(t + 25 + 4) do
        post npc_workaround_game_url(@game), params: { npc_id: 'tom', index: run['index'], hand: run['hand'], dropped: false }, as: :json
      end
      assert_response :success, response.body
      response.parsed_body
    end

    test 'the npc_workaround room answer holds no unearned cell id' do
      work_build(workaround_scenario)
      body = propped_store_answer
      room = body['roomData']
      assert room.is_a?(Hash)
      assert_no_cell_ties(room, 'npc_workaround')
      objects = room['objects'] || room.dig('room', 'objects')
      assert_equal ['plain_fact'], objects.find { |o| o['id'] == 'store_note' }['revealsFacts']
      una = (room['npcs'] || room.dig('room', 'npcs')).find { |n| n['id'] == 'una' }
      assert_not una['itemsHeld'][0].key?('revealsFacts')
    end

    test 'the npc_workaround room answer keeps an earned cell id' do
      work_build(workaround_scenario)
      @game.update_columns(player_state: @game.player_state.merge('deduction' => { 'v' => 1, 'earned' => %w[c_a_item c_a_said] }))
      room = propped_store_answer['roomData']
      objects = room['objects'] || room.dig('room', 'objects')
      assert_equal %w[c_a_item plain_fact], objects.find { |o| o['id'] == 'store_note' }['revealsFacts']
      una = (room['npcs'] || room.dig('room', 'npcs')).find { |n| n['id'] == 'una' }
      assert_equal ['c_a_said'], una['itemsHeld'][0]['revealsFacts']
    end

    test 'without a case the npc_workaround room answer is unchanged' do
      work_build(workaround_scenario(with_case: false))
      room = propped_store_answer['roomData']
      stored = @game.reload.scenario_data['rooms']['store_room']
      assert_equal DCS.cell_ties(stored).sort, DCS.cell_ties(room).sort
      assert_not_empty DCS.cell_ties(room)
      assert_w2_golden('npc_workaround_room_data', room)
    end

    # ---------------------------------------------------------------- scoped containers and the sign-in desktop
    # AccessModelScenario.routes_scenario: jake_pc is a sign-in PC, jake_archive a locked folder in
    # Jake's profile. Cells ride on the PC's local file, a profile file and the archive's file.
    def desktop_scenario(with_case: true)
      data = AccessModelScenario.routes_scenario
      jake_pc = data['rooms']['finance']['objects'].find { |o| o['id'] == 'jake_pc' }
      jake_pc['contents'].find { |c| c['id'] == 'jake_notes' }.merge!(
        'revealsFacts' => %w[c_a_item plain_fact],
        'triggerOnInteract' => [{ 'type' => 'grant_fact', 'fact' => 'c_a_motive' }]
      )
      profile = data['accountProfiles']['jake_files']['contents']
      profile.find { |c| c['id'] == 'jake_budget' }['revealsFacts'] = ['c_a_means']
      profile.find { |c| c['id'] == 'jake_archive' }['contents'][0]['revealsFacts'] = %w[c_a_said plain_fact]
      with_case(data, with_case: with_case)
    end

    def desktop_build(with_case: true, state: {})
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: @player, scenario: desktop_scenario(with_case: with_case),
        player_state: { 'currentRoom' => 'finance', 'unlockedRooms' => %w[lobby finance],
                        'encounteredNPCs' => %w[jake dana] }.merge(state)
      )
      post login_game_url(@game), params: { pc_id: 'jake_pc', username: 'jbrooks', password: AccessModelScenario::JAKE_PASSWORD }, as: :json
      assert_response :success, response.body
    end

    def desktop_item(id)
      get "/break_escape/games/#{@game.id}/container/jake_pc", as: :json
      assert_response :success, response.body
      response.parsed_body['contents'].find { |c| c['id'] == id }
    end

    def archive_open
      post unlock_game_url(@game), params: { targetType: 'object', targetId: 'jake_archive', method: 'password', attempt: 'zip-pass' }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    test 'the sign-in desktop answer holds no unearned cell id and no grant naming a cell' do
      desktop_build
      get "/break_escape/games/#{@game.id}/container/jake_pc", as: :json
      assert_response :success
      assert_no_cell_ties(response.parsed_body, 'sign-in desktop')
      notes = desktop_item('jake_notes')
      assert_equal ['plain_fact'], notes['revealsFacts']
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, notes['triggerOnInteract'][0])
      assert_not desktop_item('jake_budget').key?('revealsFacts'), 'a profile file on the desktop'
    end

    test 'the sign-in desktop answer keeps an earned cell id' do
      desktop_build(state: { 'deduction' => { 'v' => 1, 'earned' => %w[c_a_item c_a_means] } })
      assert_equal %w[c_a_item plain_fact], desktop_item('jake_notes')['revealsFacts']
      assert_equal ['c_a_means'], desktop_item('jake_budget')['revealsFacts']
    end

    test 'without a case the sign-in desktop answer is unchanged' do
      desktop_build(with_case: false)
      assert_equal %w[c_a_item plain_fact], desktop_item('jake_notes')['revealsFacts']
      assert_equal 'c_a_motive', desktop_item('jake_notes')['triggerOnInteract'][0]['fact']
      assert_equal ['c_a_means'], desktop_item('jake_budget')['revealsFacts']
    end

    test 'the POST /unlock answer and GET /container of a profile folder hold no unearned cell id' do
      desktop_build
      body = archive_open
      assert_equal %w[jake_inner], body['contents'].map { |c| c['id'] }
      assert_equal ['plain_fact'], body['contents'][0]['revealsFacts']
      assert_no_cell_ties(body, 'profile unlock answer')
      get "/break_escape/games/#{@game.id}/container/jake_archive", as: :json
      assert_response :success
      assert_equal ['plain_fact'], response.parsed_body['contents'][0]['revealsFacts']
      assert_no_cell_ties(response.parsed_body, 'profile container')
    end

    test 'a profile folder keeps an earned cell id; without a case it is unchanged' do
      desktop_build(state: { 'deduction' => { 'v' => 1, 'earned' => ['c_a_said'] } })
      assert_equal %w[c_a_said plain_fact], archive_open['contents'][0]['revealsFacts']
      desktop_build(with_case: false)
      assert_equal %w[c_a_said plain_fact], archive_open['contents'][0]['revealsFacts']
      get "/break_escape/games/#{@game.id}/container/jake_archive", as: :json
      assert_equal %w[c_a_said plain_fact], response.parsed_body['contents'][0]['revealsFacts']
    end

    # A share opened from the network view: the resource-scoped branch of GET /container.
    OFFICE_JACK = 'jack_comms_port'.freeze

    def share_scenario(with_case: true)
      data = NetworkModelScenario.scenario
      item = data['resources']['scanned_inbox']['contents'][0]
      item.merge!('revealsFacts' => %w[c_a_item plain_fact], 'triggerOnInteract' => [{ 'type' => 'grant_fact', 'fact' => 'c_a_motive' }])
      with_case(data, with_case: with_case)
    end

    def share_item
      container('scanned_inbox', foothold: OFFICE_JACK)
      assert_response :success, response.body
      response.parsed_body['contents'][0]
    end

    test 'a share opened in the network view holds no unearned cell id' do
      build_network_game({}, share_scenario)
      take_drop_box
      plant('comms_port')
      item = share_item
      assert_equal ['plain_fact'], item['revealsFacts']
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, item['triggerOnInteract'][0])
      assert_no_cell_ties(response.parsed_body, 'share')
    end

    test 'a share keeps an earned cell id; without a case it is unchanged' do
      build_network_game({ 'deduction' => { 'v' => 1, 'earned' => ['c_a_item'] } }, share_scenario)
      take_drop_box
      plant('comms_port')
      assert_equal %w[c_a_item plain_fact], share_item['revealsFacts']
      build_network_game({}, share_scenario(with_case: false))
      take_drop_box
      plant('comms_port')
      assert_equal %w[c_a_item plain_fact], share_item['revealsFacts']
    end

    # ---------------------------------------------------------------- network join and unplug answers
    def held_card
      { 'id' => 'held_card', 'type' => 'keycard', 'name' => 'Held card', 'takeable' => true, 'revealsFacts' => %w[c_a_said plain_fact] }
    end

    def wifi_scenario(with_case: true)
      data = NetworkModelScenario.scenario
      data['networks']['guest_wifi'] = { 'name' => 'Guest Wi-Fi', 'wifi' => { 'ssid' => 'Harbour-Guest', 'psk' => 'seabreeze-2025' } }
      data['rooms']['lobby']['objects'] << { 'id' => 'guest_ap', 'type' => 'pc', 'sprite' => 'wifi_ap1', 'name' => 'Guest access point',
                                             'wifiAp' => true, 'network' => 'guest_wifi' }
      data['rooms']['lobby']['objects'].find { |o| o['id'] == 'kit_dropbox' }['revealsFacts'] = %w[c_a_item plain_fact]
      with_case(data, with_case: with_case)
    end

    test 'a join answer echoes the inventory without an unearned cell id; the stored inventory keeps it' do
      build_network_game({ 'inventory' => [held_card] }, wifi_scenario)
      post game_path('network/join'), params: { ap_id: 'guest_ap', key: 'seabreeze-2025' }, as: :json
      assert_response :success, response.body
      card = response.parsed_body['inventory'].find { |i| i['id'] == 'held_card' }
      assert_equal ['plain_fact'], card['revealsFacts']
      assert_equal %w[c_a_said plain_fact], @game.reload.player_state['inventory'].find { |i| i['id'] == 'held_card' }['revealsFacts']
    end

    test 'a join answer keeps an earned cell id; without a case it is unchanged' do
      build_network_game({ 'inventory' => [held_card], 'deduction' => { 'v' => 1, 'earned' => ['c_a_said'] } }, wifi_scenario)
      post game_path('network/join'), params: { ap_id: 'guest_ap', key: 'seabreeze-2025' }, as: :json
      assert_equal %w[c_a_said plain_fact], response.parsed_body['inventory'].find { |i| i['id'] == 'held_card' }['revealsFacts']
      build_network_game({ 'inventory' => [held_card] }, wifi_scenario(with_case: false))
      post game_path('network/join'), params: { ap_id: 'guest_ap', key: 'seabreeze-2025' }, as: :json
      assert_equal %w[c_a_said plain_fact], response.parsed_body['inventory'].find { |i| i['id'] == 'held_card' }['revealsFacts']
    end

    def unplug_added(scenario)
      build_network_game({}, scenario)
      @game.reload
      @game.player_state['inventory'] = [@game.scenario_data['rooms']['lobby']['objects'].find { |o| o['id'] == 'kit_dropbox' }.deep_dup]
      @game.save!
      post game_path('network/plant'), params: { jack_id: 'comms_port', delta: true }, as: :json
      assert_response :success, response.body
      post game_path('network/unplug'), params: { jack_id: 'comms_port', delta: true }, as: :json
      assert_response :success, response.body
      response.parsed_body['added'].find { |i| i['id'] == 'kit_dropbox' }
    end

    test 'an unplug answer puts the device back without an unearned cell id; without a case it is unchanged' do
      assert_equal ['plain_fact'], unplug_added(wifi_scenario)['revealsFacts']
      assert_equal %w[c_a_item plain_fact], @game.reload.player_state['inventory'].find { |i| i['id'] == 'kit_dropbox' }['revealsFacts']
      assert_equal %w[c_a_item plain_fact], unplug_added(wifi_scenario(with_case: false))['revealsFacts']
    end

    # ---------------------------------------------------------------- flag-reward give_item answer
    FLAG = 'flag{ded_reward}'.freeze

    def flag_scenario(with_case: true)
      data = DCS.scenario
      data['flags'] = { 'target_vm' => { 'flag_1' => FLAG } }
      data['rooms']['lobby']['objects'] << {
        'id' => 'reward_station', 'type' => 'flag-station', 'name' => 'Reward station', 'acceptsVms' => ['target_vm'],
        'flags' => ['target_vm:flag_1'], 'flagRewards' => [{ 'type' => 'give_item', 'item_type' => 'keycard' }],
        'itemsHeld' => [{ 'id' => 'reward_bag', 'type' => 'keycard', 'name' => 'Reward bag', 'takeable' => true,
                          'contents' => [{ 'id' => 'bag_note', 'type' => 'notes', 'name' => 'Bag note',
                                           'revealsFacts' => %w[c_a_said plain_fact],
                                           'triggerOnInteract' => [{ 'type' => 'grant_fact', 'fact' => 'c_a_motive' }] }] }]
      }
      with_case(data, with_case: with_case)
    end

    def submit_reward_flag
      post flags_game_url(@game), params: { flag: FLAG, stationId: 'reward_station' }, as: :json
      assert_response :success, response.body
      response.parsed_body['rewards'].find { |r| r['type'] == 'give_item' }
    end

    test 'the flag-reward give_item answer holds no unearned cell id in its nested contents; the stored item keeps it' do
      build(flag_scenario)
      reward = submit_reward_flag
      note = reward['item']['contents'][0]
      assert_equal ['plain_fact'], note['revealsFacts']
      assert_equal({ 'type' => 'grant_fact', 'route' => 0 }, note['triggerOnInteract'][0])
      assert_no_cell_ties(reward, 'give_item reward')
      stored = @game.reload.player_state['inventory'].find { |i| i['id'] == 'reward_bag' }
      assert_equal %w[c_a_said plain_fact], stored['contents'][0]['revealsFacts']
    end

    test 'the flag-reward give_item answer keeps an earned cell id; without a case it is unchanged' do
      build(flag_scenario, 'deduction' => { 'v' => 1, 'earned' => ['c_a_said'] })
      assert_equal %w[c_a_said plain_fact], submit_reward_flag['item']['contents'][0]['revealsFacts']
      build(flag_scenario(with_case: false))
      note = submit_reward_flag['item']['contents'][0]
      assert_equal %w[c_a_said plain_fact], note['revealsFacts']
      assert_equal 'c_a_motive', note['triggerOnInteract'][0]['fact']
    end

    # ---------------------------------------------------------------- feed earn through the requests
    # Jake's first post carries a cell as its fact; POST /feed_post ships its entry, the read earns it, a
    # faded cell is neither shipped nor earned, and the phone answer agrees.
    JAKE_PHONE = { 'type' => 'phone_friendface', 'id' => 'jake_phone', 'name' => "Jake's phone", 'takeable' => true, 'owner' => 'jake' }.freeze

    def feed_scenario(with_case: true)
      data = AccessSocialScenario.scenario
      jake = data['rooms']['office']['npcs'].find { |n| n['id'] == 'jake' }
      jake['feed']['posts'][0]['fact'] = 'c_a_said'
      jake['itemsHeld'] = [JAKE_PHONE.dup]
      with_case(data, with_case: with_case)
    end

    def feed_build(with_case: true, state: {})
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: @player, scenario: feed_scenario(with_case: with_case),
        player_state: { 'currentRoom' => 'office', 'unlockedRooms' => %w[lobby office],
                        'encounteredNPCs' => %w[jake lena omar nia] }.merge(state)
      )
    end

    def ask_feed
      post feed_post_game_url(@game), params: { npc_id: 'jake' }, as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def earned_cells
      Array(@game.reload.player_state.dig('deduction', 'earned'))
    end

    # An NPC whose phone the player holds stops posting, so the phone is taken after the post.
    def take_jake_phone
      @game.reload
      @game.player_state['inventory'] = [JAKE_PHONE.dup]
      @game.save!
    end

    def read_sync(key = 'se_feed_read_c_a_said')
      put sync_state_game_url(@game), params: { globalVariables: { key => true } }, as: :json
      assert_response :success, response.body
    end

    test 'POST /feed_post answers a cell post fact without earning it; the read sync earns it' do
      feed_build
      body = ask_feed
      assert_equal 'c_a_said', body.dig('fact', 'id')
      assert_equal 'ded_a', body.dig('fact', 'entry', 'deduction', 'suspect')
      assert_empty earned_cells, 'the serve alone earns nothing'
      assert_not_includes @game.earned_fact_ids, 'c_a_said'
      read_sync
      assert_equal ['c_a_said'], earned_cells
      assert_not_includes Array(@game.player_state['earnedFacts']), 'c_a_said'
      assert_includes @game.earned_fact_ids, 'c_a_said'
    end

    test 'a tap (se_intel_) sync earns the served cell' do
      feed_build
      ask_feed
      read_sync('se_intel_c_a_said')
      assert_equal ['c_a_said'], earned_cells
    end

    test 'a read global for a post never served earns nothing' do
      feed_build
      read_sync
      assert_empty earned_cells
    end

    # The SQL of one sync that reads scenario_data (a whole-row read, or the lazy column load)
    def sync_scenario_reads(globals)
      reads = []
      sub = ActiveSupport::Notifications.subscribe('sql.active_record') do |*, payload|
        sql = payload[:sql]
        reads << sql if sql.start_with?('SELECT') && sql.match?(/"break_escape_games"\.(\*|"scenario_data")/)
      end
      put sync_state_game_url(@game), params: { globalVariables: globals }, as: :json
      assert_response :success, response.body
      reads
    ensure
      ActiveSupport::Notifications.unsubscribe(sub) if sub
    end

    test 'a sync with no case or no feed read global earns nothing and leaves scenario_data unloaded' do
      feed_build(with_case: false)
      ask_feed
      assert_empty sync_scenario_reads('seen_intro' => true), 'no case, unrelated global'
      assert_nil @game.reload.player_state['deduction']

      feed_build(with_case: false)
      assert_empty sync_scenario_reads('se_feed_read_c_a_said' => true), 'no case, nothing served'
      assert_nil @game.reload.player_state['deduction']

      feed_build
      ask_feed
      assert_empty sync_scenario_reads('seen_intro' => true), 'case, no feed read global'
      assert_empty earned_cells
      # The same watch sees the load when the read does arrive
      assert_not_empty sync_scenario_reads('se_feed_read_c_a_said' => true)
      assert_equal ['c_a_said'], earned_cells
    end

    test 'a feed earn and another state write in one sync both survive a reload from the database' do
      feed_build
      ask_feed
      put sync_state_game_url(@game), params: { currentRoom: 'lobby',
                                                globalVariables: { 'se_feed_read_c_a_said' => true, 'seen_intro' => true } },
                                      as: :json
      assert_response :success, response.body
      state = BreakEscape::Game.find(@game.id).player_state
      assert_includes state.dig('deduction', 'earned'), 'c_a_said'
      assert_equal true, state.dig('globalVariables', 'seen_intro')
      assert_equal true, state.dig('globalVariables', 'se_feed_read_c_a_said')
      assert_equal 'lobby', state['currentRoom']
    end

    test 'a read recorded before the serve counts once the post is served' do
      feed_build(state: { 'globalVariables' => { 'se_feed_read_c_a_said' => true } })
      ask_feed
      assert_equal ['c_a_said'], earned_cells
    end

    test 'a cell that fades between the serve and the read is not earned' do
      feed_build
      ask_feed
      @game.reload
      @game.player_state['globalVariables'] = (@game.player_state['globalVariables'] || {}).merge('deduction_faded_c_a_said' => true)
      @game.save!
      read_sync
      assert_empty earned_cells
    end

    test 'POST /feed_post for a faded cell ships no fact entry and earns nothing; the post still arrives' do
      feed_build(state: { 'globalVariables' => { 'deduction_faded_c_a_said' => true } })
      body = ask_feed
      assert_equal 'jake_post_1', body.dig('post', 'id')
      assert_nil body['fact']
      assert_empty earned_cells
      assert_not_includes @game.earned_fact_ids, 'c_a_said'
    end

    test 'the phone answer agrees with the feed: a faded cell has no fact entry, an earned one does' do
      feed_build(state: { 'globalVariables' => { 'deduction_faded_c_a_said' => true } })
      ask_feed
      take_jake_phone
      post friendface_phone_game_url(@game), params: { npc_id: 'jake', posts: 1 }, as: :json
      assert_response :success, response.body
      item = response.parsed_body.dig('feedPosts', 'jake', 'posts', 0)
      assert_equal 'jake_post_1', item.dig('post', 'id')
      assert_nil item['fact'], 'no fact entry for a faded cell'
      assert_empty earned_cells

      feed_build
      ask_feed
      read_sync
      take_jake_phone
      post friendface_phone_game_url(@game), params: { npc_id: 'jake', posts: 1 }, as: :json
      assert_response :success, response.body
      assert_equal ['c_a_said'], earned_cells
      assert_equal 'c_a_said', response.parsed_body.dig('feedPosts', 'jake', 'posts', 0, 'fact', 'id')
    end

    test 'without a case POST /feed_post earns no cell and answers the fact as before' do
      feed_build(with_case: false)
      body = ask_feed
      assert_equal 'c_a_said', body.dig('fact', 'id')
      assert_nil @game.reload.player_state['deduction']
      assert_not_includes @game.earned_fact_ids, 'c_a_said', 'served, not yet read'
      put sync_state_game_url(@game), params: { globalVariables: { 'se_feed_read_c_a_said' => true } }, as: :json
      assert_response :success, response.body
      assert_includes @game.reload.earned_fact_ids, 'c_a_said'
    end
  end
end
