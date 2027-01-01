require 'test_helper'
require_relative '../../support/network_ops_scenario'

module BreakEscape
  # EH1: the player's switch "Show techniques that fit" (GET and POST /games/:id/technique_hints) and
  # what GET /network and the finding answers carry under each setting. Real routes, on the S3 fixture.
  class NetworkTechniqueHintsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    OFFICE = NetworkOpsScenario::OFFICE
    NOS = NetworkOpsScenario
    WEB = 'sam_pc.web.factory_login'.freeze
    GATED = 'sam_pc.files.gated'.freeze # family 'leftover': the held card does not list it, an unheld one does
    NEEDY = 'sam_pc.files.needy'.freeze # family 'house_rule': the held card fits
    BANNER = 'sam_pc.web.old_banner'.freeze # a decoy of the held card's class

    def data(mode)
      data = NOS.techniques_scenario.merge('knackMachines' => 2)
      data['techniqueFamilies'] = { 'house_rule' => 'House rule' }
      data['techniques']['factory_accounts']['worksOn']['families'] = %w[shared house_rule]
      data['techniques']['leftover_secret'] = { 'name' => 'Leftover secret name',
                                                'worksOn' => { 'class' => 'default_creds', 'families' => %w[leftover] } }
      sam = data['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services']
      entry = lambda do |svc, list, id|
        sam.find { |s| s['name'] == svc }[list].find { |w| w['id'] == id }
      end
      entry.call('files', 'weaknesses', 'gated')['family'] = 'leftover'
      entry.call('files', 'weaknesses', 'needy')['family'] = 'house_rule'
      entry.call('web', 'weaknesses', 'factory_login')['family'] = 'shared'
      entry.call('web', 'decoys', 'old_banner')['family'] = 'leftover'
      entry.call('web', 'weaknesses', 'patched_one')['family'] = 'pairing' # no card anywhere fits
      data['hosts']['print_srv']['services'].first['weaknesses'].first['family'] = 'shared'
      mode ? data.merge('techniqueHints' => mode) : data
    end

    def build(mode = 'ask')
      state = { 'inventory' => [card_entry('card_factory')], 'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }
      scenario = data(mode)
      hold_office_foothold(state, scenario)
      sweep_and_scan('sam_pc', 'print_srv', 'lab_box')
    end

    def check(host, service)
      body = ops_check(OFFICE, host_id: host, service: service)
      assert_response :success, response.body
      body
    end

    def switch(on, expect: :success)
      post game_path('technique_hints'), params: { on: on }, as: :json
      assert_response expect, response.body
      response.parsed_body
    end

    def hints
      get game_path('technique_hints'), as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def stored
      Game.find(@game.id).player_state
    end

    def rows_of(view)
      view['footholds'].first['hosts'].flat_map { |host| host['findings'].to_a }.to_h { |row| [row['id'], row] }
    end

    def view_rows
      rows_of(network_view(OFFICE))
    end

    # Every key anywhere in a JSON body.
    def keys_in(node, out = [])
      case node
      when Hash then node.each { |key, value| keys_in(value, out << key) }
      when Array then node.each { |value| keys_in(value, out) }
      end
      out
    end

    def assert_nothing_marked(body)
      assert_equal [], keys_in(body) & %w[fits missing]
    end

    test 'the answer says how the switch stands and the mission default, never the history' do
      build('ask')
      assert_equal({ 'on' => false, 'default_on' => false }, hints)
      assert_equal({ 'on' => true, 'default_on' => false }, switch(true))
      assert_equal({ 'on' => true, 'default_on' => false }, hints)
      assert_equal 'show', network_view(OFFICE)['techniqueHints']
      assert_not_includes response.body, 'techniqueHintsHistory'

      build('show')
      assert_equal({ 'on' => true, 'default_on' => true }, hints)
      assert_equal({ 'on' => false, 'default_on' => true }, switch(false))
      assert_equal 'ask', network_view(OFFICE)['techniqueHints']
    end

    test 'on: held cards that fit, and only a yes where the fitting one is not held' do
      build('ask')
      switch(true)
      found = check('sam_pc', 'files')
      rows = found['findings'].to_h { |row| [row['id'], row] }
      assert_equal [], rows[NEEDY]['fits'], 'untested, and no card names the product'
      refute rows[NEEDY].key?('missing')
      assert_equal [], rows[GATED]['fits']
      assert_equal true, rows[GATED]['missing']
      refute_match(/leftover_secret|Leftover secret name/, response.body)
      refute_match(/leftover_secret|Leftover secret name/, network_view(OFFICE).to_json)

      check('sam_pc', 'web')
      rows = view_rows
      assert_equal true, rows[BANNER]['missing'], 'a decoy is treated like a weakness'
      assert_equal [], rows[WEB]['fits']
      refute rows[WEB].key?('missing'), 'a held card fits, though it is not marked yet'
      assert_equal [], rows['sam_pc.web.patched_one']['fits']
      refute rows['sam_pc.web.patched_one'].key?('missing'), 'no held or unheld card fits it'

      ops_confirm(OFFICE, BANNER)
      assert_equal [], view_rows[BANNER].keys & %w[fits missing], 'shown false: nothing'
    end

    test 'show, untested: a card is marked only by product and version, and only if it alone fits best' do
      scenario = data('show')
      scenario['techniques']['listing_flaw']['worksOn'] = scenario['techniques']['build_flaw']['worksOn'].merge('class' => 'misconfig')
      hold = lambda do |*cards|
        state = { 'inventory' => cards.map { |id| card_entry(id) }, 'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }
        hold_office_foothold(state, scenario)
        sweep_and_scan('sam_pc')
        check('sam_pc', 'web')['findings'].to_h { |row| [row['id'], row] }
      end

      # The generic card is the one that truly fits; nothing the player can see says so
      assert_equal [], hold.call('card_factory')[WEB]['fits']
      ops_confirm(OFFICE, WEB)
      assert_equal %w[factory_accounts], view_rows[WEB]['fits'], 'tested: marked by the kind'

      assert_equal %w[build_flaw], hold.call('card_factory', 'card_build', 'card_wrongver')[WEB]['fits']
      assert_equal [], hold.call('card_factory', 'card_build', 'card_listing')[WEB]['fits'], 'two match equally'
    end

    test 'off: no fits or missing anywhere, also straight after on' do
      build('ask')
      found = check('sam_pc', 'files')
      web = check('sam_pc', 'web')
      [found, web, network_view(OFFICE), ops_confirm(OFFICE, GATED)].each { |body| assert_nothing_marked(body) }

      switch(true)
      assert_includes keys_in(network_view(OFFICE)), 'fits'
      switch(false)
      assert_nothing_marked(network_view(OFFICE))
      assert_nothing_marked(check('sam_pc', 'files'))
      assert_nothing_marked(ops_confirm(OFFICE, NEEDY))
      assert_nothing_marked(ops_technique(OFFICE, GATED, 'card_factory'))

      get game_path('network'), params: { foothold: OFFICE, hint: GATED }, as: :json
      asked = rows_of(response.parsed_body)
      assert_equal [GATED], asked.values.select { |row| row.key?('fits') }.map { |row| row['id'] }
      assert_equal [GATED], asked.values.select { |row| row.key?('missing') }.map { |row| row['id'] }, 'confirmed and asked about'
      assert_same true, asked[GATED]['missing']
    end

    def asked_rows(finding_id)
      get game_path('network'), params: { foothold: OFFICE, hint: finding_id }, as: :json
      assert_response :success, response.body
      rows_of(response.parsed_body)
    end

    test 'ask: only a confirmed finding whose hint is asked says a card not held fits' do
      build('ask')
      check('sam_pc', 'files')
      check('sam_pc', 'web')

      # Unconfirmed, a weakness and a decoy have the same keys before the hint and after it
      before = view_rows
      assert_equal before[GATED].keys, before[BANNER].keys
      assert_nil before[GATED]['fits'], 'no fits before the hint'
      assert_nil before[BANNER]['fits'], 'no fits before the hint'
      after_gated = asked_rows(GATED)[GATED]
      after_banner = asked_rows(BANNER)[BANNER]
      assert_equal after_gated.keys, after_banner.keys
      assert_equal [], after_gated['fits']
      assert_equal after_gated['fits'], after_banner['fits']
      refute after_gated.key?('missing')
      refute after_banner.key?('missing')

      ops_confirm(OFFICE, GATED)
      refute view_rows[GATED].key?('missing'), 'confirmed, no hint asked'
      row = asked_rows(GATED)[GATED]
      assert_equal [], row['fits']
      assert_same true, row['missing']
      refute_match(/leftover_secret|Leftover secret name/, response.body)

      ops_confirm(OFFICE, NEEDY)
      row = asked_rows(NEEDY)[NEEDY]
      assert_equal %w[factory_accounts], row['fits']
      refute row.key?('missing'), 'a held card fits'

      ops_confirm(OFFICE, 'sam_pc.web.patched_one')
      refute asked_rows('sam_pc.web.patched_one')['sam_pc.web.patched_one'].key?('missing'), 'no card anywhere fits'
    end

    test 'a mission that starts on can be switched off and sends nothing' do
      build('show')
      check('sam_pc', 'files')
      ops_confirm(OFFICE, NEEDY)
      assert_equal %w[factory_accounts], view_rows[NEEDY]['fits']
      switch(false)
      assert_nothing_marked(network_view(OFFICE))
    end

    test 'the choice survives a reload and Start over, and the history says when' do
      build('ask')
      switch(true)
      switch(true)
      assert_equal %w[show], stored['techniqueHintsHistory'].map { |h| h['to'] }, 'unchanged writes nothing'
      assert_equal 'show', Game.find(@game.id).technique_hints_mode
      assert Time.iso8601(stored['techniqueHintsHistory'].first['at'])

      post game_path('reset'), as: :json
      assert_response :success, response.body
      assert_equal 'show', stored['techniqueHintsChoice']
      assert_equal %w[show], stored['techniqueHintsHistory'].map { |h| h['to'] }
      assert_equal true, hints['on']
    end

    test 'an unchanged value writes nothing, and the history keeps the newest 50' do
      build('ask')
      before = Game.find(@game.id).updated_at
      switch(false)
      assert_equal before, Game.find(@game.id).updated_at
      refute stored.key?('techniqueHintsChoice')

      52.times { |i| switch(i.even?) }
      history = stored['techniqueHintsHistory']
      assert_equal 50, history.length
      assert_equal 'ask', history.last['to']
    end

    test 'the state sync cannot set the choice or the history' do
      build('ask')
      put game_path('sync_state'), params: { techniqueHintsChoice: 'show', techniqueHintsHistory: [{ to: 'show' }],
                                             player_state: { techniqueHintsChoice: 'show' },
                                             globalVariables: { techniqueHintsChoice: 'show' } }, as: :json
      assert_response :success, response.body
      refute stored.key?('techniqueHintsChoice')
      refute stored.key?('techniqueHintsHistory')
      assert_equal false, hints['on']
    end

    test 'anything but a boolean is refused' do
      build('ask')
      ['true', 'show', 1, 0, nil, [true], { 'on' => true }].each do |bad|
        assert_equal 'bad_value', switch(bad, expect: :unprocessable_entity)['reason'], bad.inspect
      end
      post game_path('technique_hints'), params: {}, as: :json
      assert_response :unprocessable_entity
      refute stored.key?('techniqueHintsChoice')
    end

    test 'a mission without the setting has no switch' do
      build(nil)
      get game_path('technique_hints'), as: :json
      assert_response :not_found
      switch(true, expect: :not_found)
      refute network_view(OFFICE).key?('techniqueHints')
      assert_nothing_marked(check('sam_pc', 'files'))
      refute stored.key?('techniqueHintsChoice')
    end

    test "another player's game is refused" do
      build('ask')
      @game.update!(player: break_escape_demo_users(:other_user))
      before = stored
      get game_path('technique_hints'), as: :json
      assert_includes [403, 404], response.status
      post game_path('technique_hints'), params: { on: true }, as: :json
      assert_includes [403, 404], response.status
      assert_equal before, stored
    end

    # The same moves under each setting leave the same record.
    def play(mode)
      build('ask')
      switch(true) if mode == 'show'
      check('sam_pc', 'files')
      check('sam_pc', 'web')
      check('print_srv', 'queue')
      ops_confirm(OFFICE, WEB)
      ops_confirm(OFFICE, GATED)
      ops_technique(OFFICE, GATED, 'card_factory') # a wrong try
      ops_technique(OFFICE, WEB, 'card_factory')
      ops_confirm(OFFICE, NOS::SPOOL)
      ops_technique(OFFICE, NOS::SPOOL, 'card_factory')
      check('lab_box', 'web') # the knack
      game = Game.find(@game.id)
      rows = game.log_rows_for('ops').map { |row| row.except('serverMs', 'elapsedMs') }
      { knack: game.player_state['opsKnack'], findings: game.player_state['opsFindings'], rows: rows,
        score: game.score, noise: game.player_state.slice('doom', 'npcFrustration', 'opsSessions').keys.sort }
    end

    test 'mastery, noise, log rows and score are the same either way' do
      off = play('ask')
      on = play('show')
      assert off[:rows].any?
      assert off[:knack].present?
      assert_equal off, on
    end
  end
end
