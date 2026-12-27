require 'test_helper'
require_relative '../../support/network_ops_scenario'

module BreakEscape
  # EH1: in an "ask" game an unconfirmed finding's type (class and the cli words that name it) is not
  # sent until the player has earned it. Real routes, on the S3 fixture with test catalog links.
  class NetworkKindWithheldTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    OFFICE = NetworkOpsScenario::OFFICE
    NOS = NetworkOpsScenario
    CATALOG = File.expand_path('../../fixtures/ops_findings_catalog', __dir__)
    WEB = 'sam_pc.web.factory_login'.freeze # a weakness
    BANNER = 'sam_pc.web.old_banner'.freeze # a decoy
    CLI_WORDS = ['FX-TITLE-LOGIN', 'example/fx/login', 'fx-login-check', 'FX-ADV-0001', 'FX-OUT-LOGIN-1',
                 'FX-TITLE-BANNER', 'example/fx/banner', 'fx-banner-check', 'FX-ADV-0003', 'FX-OUT-BANNER-1'].freeze

    def data(mode)
      data = NOS.techniques_scenario
      sam = data['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services']
      web = sam.find { |s| s['name'] == 'web' }
      (web['weaknesses'] + web['decoys']).each do |entry|
        link = { 'factory_login' => 'fx_login', 'old_banner' => 'fx_banner' }[entry['id']]
        entry['realism'] = link if link
      end
      mode ? data.merge('techniqueHints' => mode) : data
    end

    setup { RealismCatalog.reset_warned! }

    def with_catalog(mode = 'ask')
      RealismCatalog.with_folder(CATALOG) do
        hold_office_foothold({ 'inventory' => [card_entry('card_factory')],
                               'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }, data(mode))
        sweep_and_scan('sam_pc')
        yield
      end
    end

    def check
      body = ops_check(OFFICE, host_id: 'sam_pc', service: 'web')
      assert_response :success, response.body
      body
    end

    def all_rows(body)
      hosts = body['footholds'] ? body['footholds'].first['hosts'] : [body['host']].compact
      list = body['findings'] || [body['finding']].compact
      (list + hosts.flat_map { |h| h['findings'].to_a }).to_h { |row| [row['id'], row] }
    end

    def view(params = {})
      get game_path('network'), params: { foothold: OFFICE }.merge(params), as: :json
      assert_response :success, response.body
      all_rows(response.parsed_body)
    end

    def assert_withheld(rows, *ids)
      ids.each do |id|
        row = rows.fetch(id)
        assert_equal [], row.keys & %w[class cli severity], row.inspect
        assert_equal true, row['kindHidden'], row.inspect
      end
    end

    def assert_sent(rows, *ids)
      ids.each do |id|
        row = rows.fetch(id)
        assert row['class'], row.inspect
        assert row.dig('cli', 'title'), row.inspect if [WEB, BANNER].include?(id)
        refute row.key?('kindHidden'), row.inspect
      end
    end

    def assert_no_cli_words(*ids_words)
      words = ids_words.empty? ? CLI_WORDS : ids_words
      words.each { |word| refute_includes response.body, word }
    end

    def switch(on)
      post game_path('technique_hints'), params: { on: on }, as: :json
      assert_response :success, response.body
    end

    def stored
      Game.find(@game.id).player_state
    end

    test 'ask: check, scan and GET /network send no type for an unconfirmed weakness or decoy, with the same keys' do
      with_catalog do
        rows = all_rows(check)
        assert_withheld(rows, WEB, BANNER)
        assert_no_cli_words
        assert_equal rows[WEB].keys, rows[BANNER].keys

        assert_withheld(all_rows(check), WEB, BANNER) # a repeat check
        assert_withheld(view, WEB, BANNER)
        assert_no_cli_words
        scanned = ops_scan(OFFICE, host_id: 'sam_pc')
        assert_withheld(all_rows(scanned), WEB, BANNER)
        assert_no_cli_words

        ops_technique(OFFICE, WEB, 'card_factory')
        assert_equal 'not_confirmed', response.parsed_body['reason']
        refute response.parsed_body.key?('finding')
        assert_no_cli_words
      end
    end

    def assert_confirmed_without_type(rows)
      row = rows.fetch(WEB)
      assert_equal 'confirmed', row['status']
      assert row['severity'], row.inspect
      assert_equal [], row.keys & %w[class cli family], row.inspect
      assert_equal true, row['kindHidden'], row.inspect
      assert_no_cli_words
    end

    test 'ask: a confirm keeps the type back, on repeats and fresh loads too' do
      with_catalog do
        check
        assert_confirmed_without_type(all_rows(ops_confirm(OFFICE, WEB)))
        assert_confirmed_without_type(all_rows(ops_confirm(OFFICE, WEB))) # already confirmed
        rows = view
        assert_confirmed_without_type(rows)
        assert_withheld(rows, BANNER)
      end
    end

    test 'ask: a confirmed finding with no authored summary gets a line that names no type' do
      plain = data('ask')
      sam = plain['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services']
      sam.find { |s| s['name'] == 'web' }['weaknesses'].each { |w| w.delete('summary') }
      RealismCatalog.with_folder(CATALOG) do
        hold_office_foothold({ 'inventory' => [card_entry('card_factory')],
                               'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }, plain)
        sweep_and_scan('sam_pc')
        check
        ops_confirm(OFFICE, WEB)
        rows = view
        assert_equal 'confirmed', rows.fetch(WEB)['status']
        assert_equal NetworkOps::HIDDEN_CONFIRMED_SUMMARY, rows.fetch(WEB)['summary']
      end
    end

    test 'ask: a decoy confirmed false sends its type' do
      with_catalog do
        check
        assert_sent(all_rows(ops_confirm(OFFICE, BANNER)), BANNER)
      end
    end

    test 'ask: a hint, or a technique that worked, sends a confirmed finding\'s type' do
      with_catalog do
        check
        ops_confirm(OFFICE, WEB)
        assert_sent(view(hint: WEB), WEB)
      end
      with_catalog do
        check
        ops_confirm(OFFICE, WEB)
        ops_technique(OFFICE, WEB, 'card_factory')
        assert_response :success, response.body
        rows = view
        assert_sent(rows, WEB)
        refute rows[WEB].key?('kindShown')
      end
    end

    test 'ask: a hint sends the type, is stored once and holds over a fresh load' do
      with_catalog do
        check
        rows = view(hint: WEB)
        assert_sent(rows, WEB)
        assert_equal true, rows[WEB]['kindShown']
        assert_withheld(rows, BANNER)
        view(hint: WEB)
        view(hint: 'sam_pc.web.no_such')
        assert_equal [WEB], stored['opsHinted']
        @game = Game.find(@game.id)
        assert_sent(view, WEB)
        assert_sent(all_rows(check), WEB)
      end
    end

    test 'ask: an odd hint value opens and stores nothing' do
      with_catalog do
        check
        [[WEB], [WEB, BANNER], { id: WEB }, 'x' * 5000, ' '].each do |odd|
          assert_withheld(view(hint: odd), WEB, BANNER)
        end
        assert_nil stored['opsHinted']
      end
    end

    test 'ask: two hint requests at once store the finding once' do
      with_catalog do
        check
        first = Game.find(@game.id)
        second = Game.find(@game.id)
        [first, second].each { |game| game.send(:ops_record_hint!, WEB) }
        assert_equal [WEB], stored['opsHinted']
      end
    end

    test 'ask: a state sync cannot open a kind' do
      with_catalog do
        check
        forged = { opsHinted: [WEB, BANNER], opsWrong: { WEB => %w[a b], BANNER => %w[a b] } }
        put game_path('sync_state'), params: forged.merge(playerState: forged, globalVariables: forged), as: :json
        assert_response :success, response.body
        assert_nil stored['opsHinted']
        assert_nil stored['opsWrong']
        assert_withheld(view, WEB, BANNER)
      end
    end

    test 'switching to show sends the type, and back hides what was never earned' do
      with_catalog do
        check
        view(hint: BANNER)
        switch(true)
        rows = view
        assert_sent(rows, WEB, BANNER)
        switch(false)
        rows = view
        assert_withheld(rows, WEB)
        assert_sent(rows, BANNER)
      end
    end

    test 'show and no setting send the type as before, and store no hint' do
      ['show', nil].each do |mode|
        with_catalog(mode) do
          rows = all_rows(check)
          assert_sent(rows, WEB, BANNER)
          assert_sent(view(hint: WEB), WEB, BANNER)
          assert_nil stored['opsHinted']
        end
      end
    end
  end
end
