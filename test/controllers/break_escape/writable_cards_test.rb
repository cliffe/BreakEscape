# frozen_string_literal: true

require 'test_helper'
require 'timeout'
require_relative '../../support/blank_cards_scenario'
require_relative '../../support/network_ops_scenario'

# EH1 blank cards: the server decides who is listed, when a card may be made and what a flawed
# page gives. Every state here is earned through real requests unless a test says otherwise.
module BreakEscape
  module BlankCardRequests
    ADA = 'blank_test_card_ada'
    BEA = 'blank_test_card_bea'

    def build(player_state = {}, scenario = BlankCardsScenario.data)
      @game = create_access_game(
        mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user), scenario: scenario,
        player_state: { 'currentRoom' => 'front_room', 'unlockedRooms' => %w[front_room back_room],
                        'encounteredNPCs' => %w[test_ada] }.merge(player_state)
      )
    end

    def path(suffix)
      "/break_escape/games/#{@game.id}/#{suffix}"
    end

    def state
      Game.find(@game.id).player_state
    end

    def held
      state['inventory'].map { |i| i['id'] }
    end

    def list
      get path('writable_cards'), as: :json
      response.parsed_body
    end

    def make(mode = 'write', member = 'test_ada', version = nil)
      params = { mode: mode, member: member }
      params[:version] = version unless version.nil?
      post path('writable_cards'), params: params, as: :json
      response.parsed_body
    end

    def row(member = 'test_ada')
      list['members'].find { |m| m['id'] == member }
    end

    def drop(id = ADA)
      post path('update_room'), params: { roomId: 'front_room', actionType: 'add_object', sourceType: 'player_drop',
                                          data: { id: id, type: 'qr_card', name: 'Raffle card: Ada', x: 10, y: 10 } },
                                as: :json
      assert_response :success, response.body
      # As the client does: the dropped card then leaves the inventory
      post path('inventory'), params: { action_type: 'remove', item: { id: id } }, as: :json
      assert_response :success, response.body
    end

    def scan
      put path('sync_state'), params: { captures: [{ targetId: 'ada_login', kind: 'credential', address: 'a.test' }] },
                              as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def served_secrets
      get path('capture_secrets'), as: :json
      response.body
    end

    def ada_password
      BlankCardsScenario.data.dig('rooms', 'front_room', 'npcs', 0, 'creds', 'password')
    end

    def refused(reason, *args, status: :unprocessable_entity)
      before = state
      body = make(*args)
      assert_response status, response.body
      assert_equal false, body['success']
      assert_equal reason, body['reason']
      assert_equal before, state, 'a refusal changes nothing'
      body
    end
  end

  class WritableCardsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include BlankCardRequests

    test 'only members met or found are listed, and no other name or card is served' do
      build
      body = list
      assert_response :success
      assert_equal [{ 'id' => 'test_ada', 'name' => 'Ada', 'state' => 'ready' }], body['members']
      assert_equal 2, body['blankHeld']
      assert_equal false, body['canPrint']
      assert_equal %w[plain rushed odd], body['versions'].map { |v| v['id'] }
      refute_match(/Bea|test_bea|blank_test_card/, response.body)
      refute_match(/asked for the password twice/, response.body, 'a flaw is not given away')

      get path('scenario'), as: :json
      assert_response :success
      assert_not response.parsed_body.key?('writableCards')
      refute_match(/writableCards|blank_test_card_(ada|bea)"\s*,\s*"name|asked for the password twice/, response.body)
      refute_includes response.parsed_body.to_s, 'Raffle card'
    end

    test 'a member whose name was found is listed before they are met' do
      build('earnedFacts' => %w[test_bea_named])
      assert_equal %w[test_ada test_bea], list['members'].map { |m| m['id'] }
      make('write', 'test_bea')
      assert_response :success, response.body
      assert_includes held, BEA
    end

    test 'writing uses one blank of the two that share an id and gives the authored card' do
      build
      body = make
      assert_response :success, response.body
      assert_equal ['test_blank'], body['removed']
      assert_equal [ADA], body['added'].map { |i| i['id'] }
      assert_equal 'Ada', body['added'].first['writtenFor']
      assert_equal ['test_blank', ADA], held
      assert_equal({ 'version' => 'plain', 'flaw' => nil }, state.dig('writableCardsMade', ADA))
      assert_equal 'held', row['state']
      refused('card_held')
      assert_not Game.find(@game.id).carriable_object_index.key?(ADA), 'no NPC can carry a card off'
    end

    test 'refusals: unknown, unmet and hostile members all read the same' do
      build
      unknown = refused('unknown_member', 'write', 'nobody')
      assert_equal unknown, refused('unknown_member', 'write', 'test_bea'), 'an unmet member reads as no one'
      ['', 'a' * 65, '<script>x</script>', ['test_ada'], { 'a' => 'b' }, nil, 7, "test_ada\u0000"].each do |member|
        assert_equal unknown, refused('unknown_member', 'write', member), member.inspect
      end
    end

    test 'refusals: mode, version, no blank and no right to print' do
      build
      refused('bad_mode', 'burn')
      refused('bad_mode', ['write'])
      refused('bad_version', 'write', 'test_ada', 'nope')
      refused('bad_version', 'write', 'test_ada', ['plain'])
      assert_equal 'Your laptop has no printer it can use.', refused('cannot_print', 'print')['error']

      build('inventory' => [{ 'id' => 'other', 'type' => 'notes', 'name' => 'Other' }])
      assert_equal 'You have no blank card.', refused('no_blank')['error']
    end

    test 'the no-blank refusal uses the name the scenario gives the blank' do
      scenario = BlankCardsScenario.data
      name_blanks = lambda do |node|
        case node
        when Hash
          node['name'] = 'QR code scam' if node['type'] == 'blank_card'
          node.each_value { |v| name_blanks.call(v) }
        when Array then node.each { |v| name_blanks.call(v) }
        end
      end
      name_blanks.call(scenario)
      build({ 'inventory' => [{ 'id' => 'other', 'type' => 'notes', 'name' => 'Other' }] }, scenario)
      assert_equal 'You have no QR code scams left.', refused('no_blank')['error']
    end

    test 'a card lying unscanned cannot be made again' do
      build
      make
      drop
      assert_equal 'waiting', row['state']
      refused('card_out')
    end

    test 'a card already scanned is refused as used, not as still out' do
      build
      make
      drop
      scan
      body = make
      assert_response :unprocessable_entity
      assert_equal 'card_used', body['reason']
      assert_equal 'That card has already been used.', body['error']
    end

    test 'a flawed card gives nothing and says why, and a good one counts once dropped' do
      build
      make('write', 'test_ada', 'rushed')
      assert_response :success, response.body
      drop
      body = scan
      assert_equal({ 'ada_login' => 'The page asked for the password twice.' }, body['capturesFlawed'])
      refute_includes body.to_s, ada_password
      refute_includes served_secrets, ada_password
      assert_equal({ 'id' => 'test_ada', 'name' => 'Ada', 'state' => 'flawed',
                     'flaw' => 'The page asked for the password twice.' }, row)

      make
      assert_response :success, response.body
      assert_not_includes Array(state['droppedItems']), ADA, 'the old drop does not count for the new card'
      assert_empty state.dig('room_states', 'front_room', 'objects_added').select { |o| o['id'] == ADA }
      refute_includes served_secrets, ada_password
      assert_equal 'held', row['state']

      drop
      assert_includes served_secrets, ada_password, 'no second scan needed'
    end

    test 'a good card scanned is served and reports no flaw' do
      build
      make
      drop
      body = scan
      assert_nil body['capturesFlawed']
      assert_includes served_secrets, ada_password
    end

    def reloaded_captures
      Game.find(@game.id).captures_for_client
    end

    test 'a flawed card leaves no row after a reload, and a good card after it gives one' do
      build
      make('write', 'test_ada', 'rushed')
      drop
      scan
      assert_empty reloaded_captures

      make # the flawed card is gone, the good one not yet used
      assert_empty reloaded_captures

      drop
      body = scan
      assert_nil body['capturesFlawed']
      assert_equal 'a.test', body.dig('captures', 'ada_login', 'address')
      assert_equal ['ada_login'], reloaded_captures.keys
      refute_includes reloaded_captures['ada_login'].keys, 'flawed'
    end

    test 'a good card alone gives its row after a reload' do
      build
      make
      drop
      scan
      assert_equal ['ada_login'], reloaded_captures.keys
    end

    test 'the browser cannot mint a card, a meeting or the right to print' do
      build
      post path('inventory'), params: { action_type: 'add', item: { type: 'qr_card', id: ADA, name: 'Raffle card: Ada' } },
                              as: :json
      assert_response :unprocessable_entity
      assert_not_includes held, ADA
      put path('sync_state'), params: { encounteredNPCs: %w[test_bea], opsUsed: %w[printer01.a.b],
                                        earnedFacts: %w[test_bea_named], writableCardsMade: {},
                                        player_state: { opsUsed: %w[printer01.a.b] } }, as: :json
      assert_equal %w[test_ada], list['members'].map { |m| m['id'] }
      refused('cannot_print', 'print')
    end

    # opsUsed is written directly here; BlankCardPrintTest earns it with a real technique.
    test 'printing needs a success on the named host and uses no blank' do
      build('opsUsed' => %w[other01.admin.x printer012.admin.x])
      refused('cannot_print', 'print')

      build('opsUsed' => %w[printer01.admin.x])
      assert_equal true, list['canPrint']
      body = make('print', 'test_ada', 'odd')
      assert_response :success, response.body
      assert_equal [], body['removed']
      assert_equal ['test_blank', 'test_blank', ADA], held
      assert_equal 'odd', state.dig('writableCardsMade', ADA, 'version')
    end

    test 'another player can neither read the list nor write' do
      build
      @game.update_columns(player_id: break_escape_demo_users(:other_user).id)
      list
      assert_response :forbidden
      refute_includes response.body, 'Ada'
      make
      assert_response :forbidden
      assert_equal %w[test_blank test_blank], held
    end

    test 'a mission without the block has nothing to write on' do
      scenario = BlankCardsScenario.data.tap { |d| d.delete('writableCards') }
      build({}, scenario)
      list
      assert_response :not_found
      refused('not_available', status: :not_found)
    end

    def add_blank(item = { id: 'test_blank', type: 'blank_card', name: 'Blank card' })
      post path('inventory'), params: { action_type: 'add', item: item }, as: :json
    end

    test 'a blank cannot be added by the browser, and Start over gives both back' do
      build
      make
      make('write', 'test_ada') # refused: held
      drop
      scan
      post path('inventory'), params: { action_type: 'remove', item: { id: 'test_blank' } }, as: :json
      post path('inventory'), params: { action_type: 'remove', item: { id: 'test_blank' } }, as: :json
      assert_not_includes held, 'test_blank'

      [{ id: 'test_blank', type: 'blank_card', name: 'Blank card' }, { type: 'blank_card', name: 'Blank card' },
       { id: 'test_blank', type: 'notes' }].each do |item|
        add_blank(item)
        assert_response :unprocessable_entity, item.inspect
        assert_not_includes held, 'test_blank'
      end

      game = Game.find(@game.id)
      game.reset_player_state!
      assert_equal %w[test_blank test_blank], held
    end

    test 'a forged add of each unplaced card is refused' do
      build
      BlankCardsScenario.data['writableCards']['cards'].each do |card|
        post path('inventory'), params: { action_type: 'add', item: card['item'] }, as: :json
        assert_response :unprocessable_entity, card['member']
        assert_not_includes held, card['item']['id']
      end
    end

    OFFERED = { 'globalVariables' => { 'test_cards_offered' => true } }.freeze

    test 'the giver gives nothing until met and past the condition' do
      build(OFFERED.merge('encounteredNPCs' => [], 'earnedFacts' => %w[test_bea_named]))
      assert_equal false, list['canGive']
      refused('giver_not_ready', 'give', 'test_bea')

      build
      refused('giver_not_ready', 'give')
    end

    test 'the giver gives one at a time and refuses while it is held' do
      build(OFFERED.merge('earnedFacts' => %w[test_bea_named]))
      assert_equal true, list['canGive']
      body = make('give', 'test_ada', 'odd')
      assert_response :success, response.body
      assert_equal [], body['removed']
      assert_equal 'plain', state.dig('writableCardsMade', ADA, 'version'), 'the giver gives the good page'
      assert_equal [ADA], state['writableCardsGiven']
      assert_equal false, list['canGive']
      body = refused('holds_given', 'give', 'test_bea')
      assert_match(/still have a card/, body['error'])
    end

    test 'the giver gives again after a drop, a removal or a plant, with no lockout' do
      build(OFFERED.merge('earnedFacts' => %w[test_bea_named]))
      make('give')
      drop
      make('give', 'test_bea')
      assert_response :success, response.body

      post path('inventory'), params: { action_type: 'remove', item: { id: BEA } }, as: :json
      make('give', 'test_bea')
      assert_response :success, 'a card that left the bag any way no longer counts'

      post path('inventory'), params: { action_type: 'remove', item: { id: BEA }, used_on: 'ada_pc' }, as: :json
      make('give', 'test_bea')
      assert_response :success, response.body

      game = Game.find(@game.id)
      game.reset_player_state!
      assert_nil state['writableCardsGiven']
    end

    test 'a second flawed card is not called flawed until it is looked at' do
      build
      make('write', 'test_ada', 'rushed')
      drop
      scan
      make('write', 'test_ada', 'odd')
      assert_response :success, response.body
      assert_nil state.dig('writableCardsMade', ADA, 'scanned')
      assert_equal 'held', row['state']
      drop
      assert_equal 'waiting', row['state']
      body = scan
      assert_equal true, state.dig('writableCardsMade', ADA, 'scanned')
      assert_equal 'flawed', row['state']
      assert_match(/address on the page/, body['capturesFlawed']['ada_login'])
    end

    test 'a flawed card picked back up does not block a new one' do
      build
      make('write', 'test_ada', 'rushed')
      drop
      scan
      post path('inventory'), params: { action_type: 'add', item: { type: 'qr_card', id: ADA, name: 'Raffle card: Ada' } },
                              as: :json
      assert_response :success, response.body
      assert_equal 'flawed', row['state']
      make
      assert_response :success, response.body
      assert_equal 1, held.count(ADA)
      assert_equal 'held', row['state']
    end

    test 'a good card looked at reads as spent' do
      build
      make
      drop
      scan
      assert_equal 'spent', row['state']
    end

    test 'the page data asks for repeat captures without naming the block' do
      build
      get path('scenario'), as: :json
      assert_equal true, response.parsed_body['captureRecheck']
    end

    test 'Start over forgets the cards and pages' do
      build
      make('write', 'test_ada', 'rushed')
      drop
      game = Game.find(@game.id)
      game.reset_player_state!
      game.save!
      assert_nil state['writableCardsMade']
      assert_equal %w[test_blank test_blank], held
    end
  end

  # Two writes at once: threads need real commits, so this class is not transactional.
  class WritableCardsRaceTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include BlankCardRequests
    self.use_transactional_tests = false

    # Holds the first write inside the game lock until released.
    module Pause
      private

      def give_written_card!(*args)
        gate = Thread.current[:card_pause]
        if gate
          Thread.current[:card_pause] = nil
          gate[:inside].push(true)
          gate[:release].pop
        end
        super
      end
    end

    setup do
      Game.prepend(Pause) unless Game <= Pause
      build
    end

    teardown { Game.where(id: @game.id).delete_all }

    def write_in_thread(gate = nil)
      Thread.new do
        Thread.current[:card_pause] = gate
        ActiveRecord::Base.connection_pool.with_connection do
          s = open_session
          s.post path('writable_cards'), params: { mode: 'write', member: 'test_ada' }, as: :json
          [s.response.status, s.response.parsed_body['reason']]
        end
      end
    end

    test 'two writes at once: one card, one blank used' do
      gate = { inside: Queue.new, release: Queue.new }
      first = write_in_thread(gate)
      assert Timeout.timeout(10) { gate[:inside].pop }
      second = write_in_thread
      sleep 0.7
      assert second.alive?, 'the second write ran while the first held the game lock'
      gate[:release].push(true)
      assert_equal [200, nil], first.value
      assert_equal [422, 'card_held'], second.value
      assert_equal ['test_blank', BlankCardRequests::ADA], held
    end
  end

  # The right to print, earned with a real technique on the test_ops_access printer.
  class BlankCardPrintTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    SCENARIO_PATH = File.expand_path('../../../scenarios/test_ops_access/scenario.json.erb', __dir__)
    OFFICE = 'jack_office_port'

    test 'a technique on the printer opens printing' do
      scenario = JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
      scenario['writableCards'] = BlankCardsScenario.data['writableCards']
      scenario['writableCards']['cards'] = [scenario['writableCards']['cards'].first.merge('member' => 'ian')]
      build_network_game({ 'unlockedRooms' => %w[lobby comms_room supply_room back_office], 'encounteredNPCs' => %w[ian],
                           'inventory' => [{ 'id' => 'card_factory', 'type' => 'technique_card', 'takeable' => true,
                                             'name' => 'Field note: factory accounts',
                                             'technique_card' => 'factory_accounts' },
                                           { 'id' => 'kit_dropbox', 'type' => 'pc', 'name' => 'Network drop box' },
                                           { 'id' => 'printer_manual', 'type' => 'notes1', 'name' => 'Printer manual' }] },
                         scenario)
      post game_path('writable_cards'), params: { mode: 'print', member: 'ian' }, as: :json
      assert_equal 'cannot_print', response.parsed_body['reason']

      assert plant('office_port')['success'], response.body
      ops_scan(OFFICE, network_id: 'office_lan')
      ops_scan(OFFICE, host_id: 'printer01')
      ops_check(OFFICE, host_id: 'printer01', service: 'admin_page')
      ops_confirm(OFFICE, 'printer01.admin_page.factory_login')
      assert ops_technique(OFFICE, 'printer01.admin_page.factory_login', 'card_factory')['success'], response.body

      post game_path('writable_cards'), params: { mode: 'print', member: 'ian' }, as: :json
      assert_response :success, response.body
    end
  end
end
