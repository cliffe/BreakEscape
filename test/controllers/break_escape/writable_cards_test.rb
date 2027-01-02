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

    test 'a settings file read on the print host does not give the right to print, and an attack there does' do
      data = BlankCardsScenario.data
      pc = data['rooms'].values.flat_map { |r| r['objects'] || [] }.find { |o| o['id'] == 'ada_pc' }
      pc['lockType'] = 'login'
      weakness = { 'class' => 'misconfig', 'severity' => 'high', 'summary' => 'Made up.' }
      pc['services'] = [{ 'name' => 'this_machine', 'local' => true, 'weaknesses' => [
        weakness.merge('id' => 'conf', 'foundBy' => 'config', 'look' => { 'file' => '/etc/a.conf', 'lines' => ['a = b'] }),
        weakness.merge('id' => 'job', 'family' => 'root_job', 'foundBy' => 'cron', 'look' => { 'file' => '/etc/cron.d/a' })
      ] }]
      data['writableCards']['printHost'] = 'ada_pc'

      build({ 'opsUsed' => %w[ada_pc.this_machine.conf] }, data)
      refused('cannot_print', 'print')

      build({ 'opsUsed' => %w[ada_pc.this_machine.conf ada_pc.this_machine.job] }, data)
      assert_equal true, list['canPrint']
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

  # writableCards.extraBlanks: more blanks, each its own id, that an NPC hands over as a reward.
  # Ada holds two, gated on meeting Bea; the second also says koDrop. States are earned through
  # real requests except the met record, which is set as a room entry would set it.
  class WritableCardsExtraBlanksTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include BlankCardRequests

    EXTRA_A = 'test_extra_a'
    EXTRA_B = 'test_extra_b'
    EXTRA = { 'type' => 'blank_card', 'name' => 'Raffle card', 'sprite' => 'qr_card', 'takeable' => true,
              'droppable' => true, 'giveRequires' => { 'npcMet' => 'test_bea' } }.freeze

    def extras_scenario(extra_ids: [EXTRA_A, EXTRA_B])
      data = BlankCardsScenario.data
      data['disableAttacks'] = false
      data['rooms']['front_room']['npcs'][0]['itemsHeld'] = [
        EXTRA.merge('id' => EXTRA_A), EXTRA.merge('id' => EXTRA_B, 'koDrop' => true)
      ].map(&:deep_dup)
      data['writableCards']['extraBlanks'] = extra_ids if extra_ids
      data
    end

    def build_extras(player_state = {}, **opts)
      build(player_state, extras_scenario(**opts))
    end

    def meet_bea!
      game = Game.find(@game.id)
      game.player_state['encounteredNPCs'] = (Array(game.player_state['encounteredNPCs']) + ['test_bea']).uniq
      game.save!
    end

    def gift(id, source = 'test_ada', extra = {})
      params = { action_type: 'add', item: { id: id, type: 'blank_card', name: 'Raffle card' }.merge(extra) }
      params[:source_npc_id] = source if source
      post path('inventory'), params: params, as: :json
      response
    end

    def pick_up(id)
      gift(id, nil)
    end

    def remove(id)
      post path('inventory'), params: { action_type: 'remove', item: { id: id } }, as: :json
      assert_response :success, response.body
    end

    def ko_ada!
      post path('update_room'), params: {
        roomId: 'front_room', actionType: 'update_npc_state', data: { npcId: 'test_ada', stateChanges: { isKO: true, currentHP: 0 } }
      }, as: :json
      assert_response :success, response.body
    end

    def ko_drop(id)
      post path('update_room'), params: {
        roomId: 'front_room', actionType: 'add_object', sourceType: 'npc_defeated', sourceNpcId: 'test_ada',
        data: { id: id, type: 'blank_card', name: 'Raffle card', x: 64, y: 64 }
      }, as: :json
      response
    end

    def player_drop(id)
      post path('update_room'), params: { roomId: 'front_room', actionType: 'add_object', sourceType: 'player_drop',
                                          data: { id: id, type: 'blank_card', name: 'Raffle card', x: 10, y: 10 } },
                                as: :json
      assert_response :success, response.body
      remove(id)
    end

    def extras_record
      state['writableCardsExtraBlanks']
    end

    test 'extra blanks count as blanks, and the window and a write answer count them by id' do
      build_extras
      meet_bea!
      assert_equal 200, gift(EXTRA_A).status, response.body
      assert_equal 200, gift(EXTRA_B).status, response.body
      body = list
      assert_equal 4, body['blankHeld']
      assert_equal({ 'test_blank' => 2, EXTRA_A => 1, EXTRA_B => 1 }, body['blankCounts'])
      assert_equal 'Raffle card', state['inventory'].find { |i| i['id'] == EXTRA_A }['name']
      assert_not state['inventory'].find { |i| i['id'] == EXTRA_A }.key?('giveRequires'), 'the stored copy drops the gate'
    end

    test 'a start blank with the same name, or with none, never answers for an extra one' do
      ['Raffle card', nil].each do |name|
        data = extras_scenario
        start = { 'type' => 'blank_card', 'id' => 'test_blank', 'name' => name, 'takeable' => true }.compact
        data['startItemsInInventory'] = Array(data['startItemsInInventory']).reject { |i| i['id'] == 'test_blank' } << start
        build({}, data)
        assert_equal 422, gift(EXTRA_A).status, 'the condition still holds it back'
        meet_bea!
        assert_equal 200, gift(EXTRA_A).status, response.body
        assert_includes held, EXTRA_A
        assert_equal({ EXTRA_A => 'taken' }, extras_record)
      end
    end

    test 'a write uses up an extra blank, names the id removed, and the used mark survives a reload' do
      build_extras
      meet_bea!
      gift(EXTRA_A)
      remove('test_blank') # both main blanks share the id, so both go
      body = make
      assert_response :success, response.body
      assert_equal [EXTRA_A], body['removed']
      assert_equal 0, body['blanksLeft']
      assert_equal({}, body['blankCounts'])
      assert_equal({ EXTRA_A => 'used' }, Game.find(@game.id).player_state['writableCardsExtraBlanks'])
      assert_equal 422, gift(EXTRA_A).status, 'a blank written and used up is never given again'
      assert_equal 422, pick_up(EXTRA_A).status
      assert_not_includes held, EXTRA_A
    end

    test 'the main blank goes first while both are held, and a later write uses the extra' do
      build_extras
      meet_bea!
      gift(EXTRA_A)
      assert_equal ['test_blank'], make('write', 'test_ada')['removed']
      assert_equal ['test_blank'], make('write', 'test_bea')['removed']
      assert_equal({ EXTRA_A => 'taken' }, extras_record)
      assert_equal 1, list['blankHeld']
    end

    test 'a repeated or retried gift adds no second blank' do
      build_extras
      meet_bea!
      assert_equal 200, gift(EXTRA_A).status
      assert_equal 200, gift(EXTRA_A).status, response.body
      assert_equal true, response.parsed_body['already']
      assert_equal 200, pick_up(EXTRA_A).status, 'a reload re-send of a held item is a quiet success'
      assert_equal 1, held.count(EXTRA_A)
      assert_equal 3, list['blankHeld']
    end

    test 'a gift before its giveRequires is met is refused and writes nothing' do
      build_extras
      before = state
      assert_equal 422, gift(EXTRA_A).status
      assert_equal before, state
      assert_nil extras_record
    end

    test 'a gift from the wrong source, no source, a made-up id or forged contents is refused or ignored' do
      build_extras
      meet_bea!
      assert_equal 422, gift(EXTRA_A, 'test_bea').status, 'another NPC cannot hand it over'
      assert_equal 422, gift(EXTRA_A, nil).status, 'a claim with no giver is refused'
      assert_equal 422, gift('test_extra_z').status, 'a made-up id'
      assert_nil extras_record
      assert_equal 200, gift(EXTRA_A, 'test_ada', name: 'Golden ticket', sprite: 'x', writtenFor: 'Bea').status
      stored = state['inventory'].find { |i| i['id'] == EXTRA_A }
      assert_equal 'Raffle card', stored['name'], 'the stored copy comes from the scenario'
      assert_nil stored['writtenFor']
    end

    test 'an extra blank placed in a room by the scenario is never taken from the floor' do
      data = extras_scenario
      (data['rooms']['front_room']['objects'] ||= []) << EXTRA.except('giveRequires').merge('id' => EXTRA_A, 'x' => 5, 'y' => 5)
      build({}, data)
      meet_bea!
      assert_equal 422, pick_up(EXTRA_A).status
      assert_not_includes held, EXTRA_A
    end

    test 'a KO before the hand-in condition drops nothing that can be taken; after it, once each' do
      build_extras
      ko_ada!
      assert_equal 200, ko_drop(EXTRA_B).status, 'koDrop: the drop itself is stored, under its own id'
      assert_equal 422, ko_drop(EXTRA_A).status, 'no koDrop: nothing falls yet, though B has the same name'
      assert_equal 422, pick_up(EXTRA_B).status, 'refused from the floor before giveRequires is met'
      assert_equal 422, gift(EXTRA_B).status, 'and from the KO\'d holder'
      assert_nil extras_record

      meet_bea!
      assert_equal 200, pick_up(EXTRA_B).status, response.body
      assert_equal 200, ko_drop(EXTRA_A).status, response.body
      assert_equal 200, pick_up(EXTRA_A).status, response.body
      assert_equal({ EXTRA_B => 'taken', EXTRA_A => 'taken' }, extras_record)
      assert_equal 4, list['blankHeld']
    end

    test 'a blank the player dropped is taken back without counting twice; a used one is not' do
      build_extras
      meet_bea!
      gift(EXTRA_A)
      player_drop(EXTRA_A)
      assert_equal 2, list['blankHeld']
      assert_equal 200, pick_up(EXTRA_A).status, response.body
      assert_equal 1, held.count(EXTRA_A)
      assert_equal 3, list['blankHeld']
      remove('test_blank')
      make
      assert_equal 'used', extras_record[EXTRA_A]
      assert_equal 422, gift(EXTRA_A).status
    end

    test 'an extra blank cannot write a card for a member the player does not know' do
      build_extras
      meet_bea!
      gift(EXTRA_A)
      remove('test_blank')
      refused('unknown_member', 'write', 'nobody')
      assert_includes held, EXTRA_A
    end

    test 'Start over forgets which extra blanks were taken' do
      build_extras
      meet_bea!
      gift(EXTRA_A)
      game = Game.find(@game.id)
      game.reset_player_state!
      game.save!
      assert_nil state['writableCardsExtraBlanks']
      assert_not_includes held, EXTRA_A
    end

    test 'without extraBlanks: no per-id count, and an NPC-held blank with its own id is not a blank' do
      build_extras({}, extra_ids: nil)
      meet_bea!
      assert_not list.key?('blankCounts')
      assert_equal 200, gift(EXTRA_A).status, 'held items keep the old give rule'
      assert_equal 200, gift(EXTRA_A).status
      assert_equal 2, list['blankHeld'], 'only the main blank counts'
      body = make
      assert_equal ['test_blank'], body['removed']
      assert_not body.key?('blankCounts')
      assert_nil extras_record
    end
  end
end
