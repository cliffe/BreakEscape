require 'test_helper'
require_relative '../../support/network_ops_scenario'

module BreakEscape
  # EH1: `grants.record`, a technique used on a machine with no accounts, and `unconfirmed`, what a
  # finding says before the player checks it. Driven through the real routes on the S3 fixture, with
  # print_srv's queue changed to carry both.
  class NetworkTechniqueRecordTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    OFFICE = NetworkOpsScenario::OFFICE
    NOS = NetworkOpsScenario
    LOG_KEYS = %w[opsLog opsLogSeq opsLogSaves].freeze
    EARLY = 'The print queue may be open to view.'.freeze
    FULL = 'Anyone on the network can read the waiting jobs.'.freeze

    def record_data
      data = NOS.techniques_scenario.merge('knackMachines' => 2)
      data['hosts']['print_srv']['services'].first['weaknesses'] =
        [weak_record('unconfirmed' => EARLY, 'summary' => FULL, 'grants' => { 'record' => true })]
      data
    end

    def weak_record(extra)
      { 'id' => 'spool_default', 'class' => 'default_creds', 'severity' => 'low' }.merge(extra)
    end

    def record_game(cards: %w[card_factory])
      state = { 'inventory' => cards.map { |id| card_entry(id) },
                'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }
      hold_office_foothold(state, record_data)
      sweep_and_scan('print_srv')
    end

    def checked
      body = ops_check(OFFICE, host_id: 'print_srv', service: 'queue')
      assert_response :success, response.body
      body
    end

    def used(item = 'card_factory')
      ops_technique(OFFICE, NOS::SPOOL, item)
    end

    def state_without_log
      ops_state.except(*LOG_KEYS)
    end

    test 'the full summary is not sent until the finding is confirmed' do
      record_game
      assert_equal EARLY, checked['findings'].first['summary']
      assert_not_includes response.body, FULL
      network_view(OFFICE)
      assert_includes response.body, EARLY
      assert_not_includes response.body, FULL

      ops_confirm(OFFICE, NOS::SPOOL)
      assert_response :success, response.body
      assert_equal FULL, response.parsed_body.dig('finding', 'summary')
      network_view(OFFICE)
      assert_includes response.body, FULL
      assert_not_includes response.body, EARLY
    end

    test 'ask mode hides a summary with no unconfirmed text until the confirm; show and unset send it' do
      { 'ask' => NetworkOps::HIDDEN_SUMMARY, 'show' => FULL, nil => FULL }.each do |mode, first|
        data = record_data
        data['techniqueHints'] = mode if mode
        data['hosts']['print_srv']['services'].first['weaknesses'] = [weak_record('summary' => FULL)]
        hold_office_foothold({ 'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }, data)
        sweep_and_scan('print_srv')
        assert_equal first, checked['findings'].first['summary'], mode.inspect
        assert_not_includes response.body, FULL if mode == 'ask'
        ops_confirm(OFFICE, NOS::SPOOL)
        assert_equal FULL, response.parsed_body.dig('finding', 'summary'), mode.inspect
      end
    end

    test 'ask mode sends no severity until the confirm or the hint; a mission without the setting sends it' do
      severity = ->(view) { rows_of(view).find { |r| r['id'] == NOS::SPOOL }['severity'] }
      { 'ask' => nil, nil => 'low' }.each do |mode, before|
        data = record_data
        data['techniqueHints'] = mode if mode
        hold_office_foothold({ 'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }, data)
        sweep_and_scan('print_srv')
        first = checked['findings'].first
        before ? assert_equal(before, first['severity']) : assert_not(first.key?('severity'))
        get game_path('network'), params: { foothold: OFFICE, hint: NOS::SPOOL }, as: :json
        assert_equal 'low', severity.call(response.parsed_body), mode.inspect
        ops_confirm(OFFICE, NOS::SPOOL)
        assert_equal 'low', response.parsed_body.dig('finding', 'severity'), mode.inspect
        assert_equal 'low', severity.call(network_view(OFFICE)), mode.inspect
      end
    end

    def rows_of(node)
      case node
      when Hash then node['alias'] && node['status'] ? [node] : node.values.flat_map { |v| rows_of(v) }
      when Array then node.flat_map { |v| rows_of(v) }
      else []
      end
    end

    test 'a record grant writes the use and the knack, and opens nothing' do
      record_game
      checked
      ops_confirm(OFFICE, NOS::SPOOL)
      before = state_without_log
      body = used
      assert_response :success, response.body
      assert_equal({ 'success' => true, 'grant' => 'record' }, body)
      assert_equal [NOS::SPOOL], ops_state['opsUsed']
      assert_equal({ 'factory_accounts' => %w[print_srv] }, ops_state['opsKnack'])
      assert_equal({ NOS::SPOOL => 'factory_accounts' }, ops_state['opsUsedWith'])
      assert_equal before.except('opsUsed', 'opsKnack', 'opsUsedWith'), state_without_log.except('opsUsed', 'opsKnack', 'opsUsedWith')
      assert_empty ops_state['sessions'].to_h
      rows = ops_rows.select { |row| row['event'] == 'technique_used' }
      assert_equal ['record'], rows.map { |row| row['detail']['grant'] }

      after = state_without_log
      again = used
      assert_response :success, response.body
      assert_equal({ 'success' => true, 'already' => true, 'grant' => 'record' }, again)
      assert_equal after, state_without_log
    end

    test 'the wrong technique is refused and writes nothing' do
      record_game(cards: %w[card_listing])
      checked
      ops_confirm(OFFICE, NOS::SPOOL)
      before = state_without_log
      body = used('card_listing')
      assert_response :unprocessable_entity, response.body
      assert_equal 'wrong_class', body['reason']
      assert_equal before, state_without_log
    end

    # "ask" mode, with a family on the queue's weakness that no held card lists.
    def ask_record_game(families: true)
      data = record_data.merge('techniqueHints' => 'ask')
      data['hosts']['print_srv']['services'].first['weaknesses'].first['family'] = 'leftover' if families
      state = { 'inventory' => %w[card_factory card_listing card_build].map { |id| card_entry(id) },
                'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }
      hold_office_foothold(state, data)
      sweep_and_scan('print_srv')
      checked
      ops_confirm(OFFICE, NOS::SPOOL)
      assert_response :success, response.body
    end

    def spool_row
      rows_of(network_view(OFFICE)).find { |r| r['id'] == NOS::SPOOL }
    end

    def assert_kind_withheld(body)
      assert_equal %w[reason success], body.keys.sort
      row = spool_row
      assert_not row.key?('family'), row.inspect
      assert_not row.key?('kindShown'), row.inspect
      assert_not row.key?('fits'), row.inspect
    end

    test 'ask mode: the kind is named after a second different wrong technique, not the first or a repeat' do
      ask_record_game
      first = used('card_listing')
      assert_equal 'wrong_class', first['reason']
      assert_kind_withheld(first)
      assert_kind_withheld(used('card_listing'))

      second = used('card_build')
      assert_equal true, second['kindShown'], second.inspect
      assert_equal 'leftover', second.dig('family', 'id')
      assert_equal 'low', second['severity']
      assert_equal 'default_creds', second.dig('finding', 'class')
      assert_equal true, second.dig('finding', 'kindShown')
      row = spool_row
      assert_equal row, second['finding']
      assert_equal true, row['kindShown']
      assert_equal 'leftover', row.dig('family', 'id')
    end

    test 'ask mode: the wrong picks and what they opened hold over a fresh load' do
      ask_record_game
      used('card_listing')
      @game = Game.find(@game.id)
      assert_kind_withheld(used('card_listing'))
      used('card_build')
      assert_equal({ NOS::SPOOL => %w[build_flaw listing_flaw] },
                   ops_state['opsWrong'].transform_values(&:sort))
      assert_equal true, spool_row['kindShown']
    end

    test 'ask mode: a hint names the kind at once' do
      ask_record_game
      get game_path('network'), params: { foothold: OFFICE, hint: NOS::SPOOL }, as: :json
      row = rows_of(response.parsed_body).find { |r| r['id'] == NOS::SPOOL }
      assert_equal 'leftover', row.dig('family', 'id')
    end

    test 'show mode records no wrong picks' do
      data = record_data.merge('techniqueHints' => 'show')
      hold_office_foothold({ 'inventory' => [card_entry('card_listing')],
                             'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }, data)
      sweep_and_scan('print_srv')
      checked
      ops_confirm(OFFICE, NOS::SPOOL)
      used('card_listing')
      assert_nil ops_state['opsWrong']
    end

    test 'a finding says what worked on it only after the use, and still says so on a fresh load' do
      record_game(cards: %w[card_factory card_listing])
      checked
      assert_not spool_row.key?('workedWith'), 'before it is opened'
      assert_not spool_row.key?('workedGrant'), 'before it is opened'
      ops_confirm(OFFICE, NOS::SPOOL)
      used('card_listing')
      assert_not spool_row.key?('workedWith'), 'after a wrong try'
      assert_not spool_row.key?('workedGrant'), 'after a wrong try'
      used
      assert_response :success, response.body
      assert_equal 'factory_accounts', spool_row['workedWith']
      kind = spool_row['workedGrant']
      assert_includes %w[session credential record], kind
      @game = Game.find(@game.id)
      assert_equal 'factory_accounts', spool_row['workedWith']
      assert_equal kind, spool_row['workedGrant']
    end

    test 'an older save with no record of the card keeps the kind and leaves workedWith out' do
      record_game
      checked
      ops_confirm(OFFICE, NOS::SPOOL)
      used
      @game.reload
      @game.player_state.delete('opsKnack')
      @game.player_state.delete('opsUsedWith')
      @game.save!
      assert_not spool_row.key?('workedWith')
      assert spool_row.key?('workedGrant')
    end

    test 'an unconfirmed finding is refused' do
      record_game
      checked
      body = used
      assert_response :unprocessable_entity, response.body
      assert_equal 'not_confirmed', body['reason']
      assert_empty Array(ops_state['opsUsed'])
    end
  end
end
