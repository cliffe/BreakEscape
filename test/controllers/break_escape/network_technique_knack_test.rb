require 'test_helper'
require_relative '../../support/network_ops_scenario'

module BreakEscape
  # EH1 knack (LAPTOP_PLAN.md section 4, Mastery): the server's record of the machines a technique card
  # has worked on, the knack check effect, families, and the Notebook fields of GET /network. Driven
  # through the real routes on the S3 fixture (NetworkOpsScenario.techniques_scenario).
  class NetworkTechniqueKnackTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    OFFICE = NetworkOpsScenario::OFFICE
    SECOND = NetworkOpsScenario::SECOND_JACK
    NOS = NetworkOpsScenario
    WEB = 'sam_pc.web.factory_login'.freeze

    # The services checked before any grant: enough for one grant on two different machines. The files
    # and mail services and lab_box are left unchecked for the knack to act on.
    def opted_data
      NOS.techniques_scenario.merge('knackMachines' => 2)
    end

    def knack_game(data: opted_data, state: {}, cards: %w[card_factory], second: false)
      inventory = cards.map { |id| card_entry(id) }
      state = { 'inventory' => inventory, 'unlockedRooms' => NetworkRequests::OPEN_ROOMS + %w[server_room] }.merge(state)
      hold_office_foothold(state, data)
      if second
        add_item('pc', 'kit_dropbox_2', 'Spare drop box')
        plant('server_port')
        assert_response :success, response.body
      end
      sweep_and_scan('sam_pc', 'print_srv', 'lab_box')
      check('sam_pc', 'web')
      check('print_srv', 'queue')
      ops_confirm(OFFICE, WEB)
      ops_confirm(OFFICE, NOS::SPOOL)
    end

    def check(host, service)
      body = ops_check(OFFICE, host_id: host, service: service)
      assert_response :success, response.body
      body
    end

    def use(finding, foothold: OFFICE, item: 'card_factory')
      body = ops_technique(foothold, finding, item)
      assert_response :success, response.body
      body
    end

    def card_row(technique = 'factory_accounts')
      network_view(OFFICE)['techniques'][technique]
    end

    def status_of(finding)
      ops_state['opsFindings'][finding].to_s[0]
    end

    def confirmed_rows
      ops_rows.select { |row| row['event'] == 'finding_confirmed' }
    end

    # The fixture with a decoy of the card's class on the mail service, which is unchecked.
    def decoy_data
      data = opted_data
      sam = data['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }
      sam['services'].find { |svc| svc['name'] == 'mail' }['decoys'] =
        [{ 'id' => 'mail_banner', 'class' => 'default_creds', 'severity' => 'low', 'falseBecause' => 'Old banner.' }]
      data
    end

    # Families: the queue weakness and factory_login are 'shared', the files ones 'leftover', the mail
    # ones have none; the card lists 'shared' and a scenario family.
    def family_data(card_families: %w[shared house_rule])
      data = NOS.techniques_scenario
      data['techniqueFamilies'] = { 'house_rule' => 'House rule' }
      data['techniques']['factory_accounts']['worksOn']['families'] = card_families
      sam = data['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services']
      weakness = ->(svc, id) { sam.find { |s| s['name'] == svc }['weaknesses'].find { |w| w['id'] == id } }
      weakness.call('web', 'factory_login')['family'] = 'shared'
      weakness.call('files', 'gated')['family'] = 'leftover'
      weakness.call('files', 'needy')['family'] = 'house_rule'
      data['hosts']['print_srv']['services'].first['weaknesses'].first['family'] = 'shared'
      data
    end

    test 'techniqueHints lists the held cards that fit a finding, by family too' do
      knack_game(data: family_data.merge('techniqueHints' => 'show'))
      check('sam_pc', 'files')
      %w[sam_pc.files.gated sam_pc.files.needy].each { |id| ops_confirm(OFFICE, id) }
      found = network_view(OFFICE)['footholds'].first['hosts'].flat_map { |host| host['findings'].to_a }
      rows = found.to_h { |row| [row['id'], row['fits']] }
      assert_equal [], rows['sam_pc.files.gated'], 'a family the card does not list'
      assert_equal %w[factory_accounts], rows['sam_pc.files.needy']
    end

    def hint_rows(finding)
      get game_path('network'), params: { foothold: OFFICE, hint: finding }, as: :json
      response.parsed_body['footholds'].first['hosts'].flat_map { |host| host['findings'].to_a }
    end

    test 'ask mode sends fits only for the finding the hint asks about' do
      knack_game(data: family_data.merge('techniqueHints' => 'ask'))
      found = check('sam_pc', 'files')
      confirmed = ops_confirm(OFFICE, 'sam_pc.files.needy')
      assert_response :success, response.body
      [found, confirmed, network_view(OFFICE)].each { |body| assert_not_includes body.to_json, '"fits"' }
      asked = hint_rows('sam_pc.files.needy').select { |row| row.key?('fits') }
      assert_equal [['sam_pc.files.needy', %w[factory_accounts]]], asked.map { |row| row.values_at('id', 'fits') }
      assert_not_includes network_view(OFFICE).to_json, '"fits"'
    end

    test 'a hint in a scenario without techniqueHints sends nothing' do
      knack_game(data: family_data)
      check('sam_pc', 'files')
      assert(hint_rows('sam_pc.files.needy').none? { |row| row.key?('fits') })
    end

    test 'twice on one machine counts once, through a second foothold too' do
      knack_game(second: true)
      use(WEB)
      assert_equal true, use(WEB)['already']
      body = use(WEB, foothold: SECOND)
      assert_nil body['already'], 'a use through another foothold is a new grant'
      assert_equal({ 'factory_accounts' => %w[sam_pc] }, ops_state['opsKnack'])
      row = card_row
      assert_equal false, row['knack']
      assert_equal 2, row['knackAt']
      assert_equal %w[sam_pc], row['machines'].map { |m| m['hostId'] }
      assert_equal [], row['families']
    end

    test 'two machines earn the knack, and a later check arrives settled' do
      knack_game
      use(WEB)
      assert_nil check('sam_pc', 'files')['knackChecked'], 'one machine is not enough'
      assert_equal 'u', status_of('sam_pc.files.gated')
      use(NOS::SPOOL)
      row = card_row
      assert_equal true, row['knack']
      assert_equal %w[print_srv sam_pc], row['machines'].map { |m| m['hostId'] }
      assert_equal NOS::DEVICE_NAME, row['machines'].first['name']

      before = confirmed_rows.length
      body = check('lab_box', 'web')
      assert_equal %w[lab_box.web.lab_open], body['knackChecked']
      assert_equal({ 'lab_box.web.lab_open' => card_row['name'] }, body['knackBy'])
      assert body['findings'].none? { |finding| finding.key?('fits') }, 'no setting, no fits'
      assert_equal 'c', status_of('lab_box.web.lab_open')
      assert_operator confirmed_rows.length, :>, before
      again = check('lab_box', 'web')
      assert_equal true, again['already']
      assert_nil again['knackChecked']
    end

    test 'a decoy the knack fits arrives false, and findings already there are left as they were' do
      knack_game(data: decoy_data)
      use(WEB)
      use(NOS::SPOOL)
      body = check('sam_pc', 'mail')
      assert_includes body['knackChecked'], 'sam_pc.mail.mail_banner'
      assert_equal 'f', status_of('sam_pc.mail.mail_banner')
      assert_equal 'c', status_of('sam_pc.mail.raw_one')
      assert_equal 'u', status_of('sam_pc.web.old_build'), 'checked before the knack and of another class'
      assert_equal 'u', status_of('sam_pc.web.patched_one'), 'checked before the knack was earned'
    end

    test 'a scenario that does not opt in sends no knack fields, settles nothing and stores no record' do
      knack_game(data: NOS.techniques_scenario)
      use(WEB)
      use(NOS::SPOOL)
      assert_equal %w[itemId name summary worksOn], card_row.keys.sort
      assert_nil check('lab_box', 'web')['knackChecked']
      assert_equal 'u', status_of('lab_box.web.lab_open')
      refute ops_state.key?('opsKnack')
    end

    def whole_get(params = { foothold: OFFICE })
      get game_path('network'), params: params, as: :json
      assert_response :success, response.body
      response.body
    end

    test 'ask mode: no GET body or finding answer carries a family until the hint asks for it' do
      knack_game(data: family_data.merge('techniqueHints' => 'ask'))
      found = check('sam_pc', 'files')
      confirmed = ops_confirm(OFFICE, 'sam_pc.files.gated')
      [found, confirmed].each { |body| assert_not_includes body.to_json, '"family"' }
      assert_not_includes whole_get, '"family"'
      assert_not_includes whole_get(foothold: OFFICE, hint: 'no.such.finding'), '"family"'

      rows = JSON.parse(whole_get(foothold: OFFICE, hint: 'sam_pc.files.gated'))['footholds']
                 .first['hosts'].flat_map { |host| host['findings'].to_a }
      assert_equal [['sam_pc.files.gated', { 'id' => 'leftover', 'name' => 'Old account never closed' }]],
                   rows.select { |row| row.key?('family') }.map { |row| row.values_at('id', 'family') }
      later = JSON.parse(whole_get)['footholds'].first['hosts'].flat_map { |host| host['findings'].to_a }
      assert_equal %w[sam_pc.files.gated], later.select { |row| row.key?('family') }.map { |row| row['id'] },
                   'a hint stays open'
    end

    test 'ask mode: a second wrong pick is told the finding family, for wrong_family and wrong_class' do
      data = family_data.merge('techniqueHints' => 'ask')
      sam = data['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }['services']
      sam.find { |s| s['name'] == 'web' }['weaknesses'].find { |w| w['id'] == 'old_build' }['family'] = 'shared'
      knack_game(data: data, cards: %w[card_factory card_listing])
      check('sam_pc', 'files')
      ops_confirm(OFFICE, 'sam_pc.files.gated')
      body = ops_technique(OFFICE, 'sam_pc.files.gated', 'card_factory')
      assert_equal 'wrong_family', body['reason']
      assert_equal %w[reason success], body.keys.sort
      body = ops_technique(OFFICE, 'sam_pc.files.gated', 'card_listing')
      about = BreakEscape::NetworkModel::FAMILY_ABOUTS['leftover']
      assert_equal({ 'id' => 'leftover', 'name' => 'Old account never closed', 'about' => about }, body['family'])

      ops_confirm(OFFICE, 'sam_pc.web.old_build')
      assert_equal %w[reason success], ops_technique(OFFICE, 'sam_pc.web.old_build', 'card_factory').keys.sort
      body = ops_technique(OFFICE, 'sam_pc.web.old_build', 'card_listing')
      assert_equal 'shared', body['family']['id']
    end

    test 'outside ask mode a refusal carries no family' do
      knack_game(data: family_data)
      check('sam_pc', 'files')
      ops_confirm(OFFICE, 'sam_pc.files.gated')
      body = ops_technique(OFFICE, 'sam_pc.files.gated', 'card_factory')
      assert_equal 'wrong_family', body['reason']
      refute body.key?('family')
    end

    test 'knackMachines sets the threshold' do
      data = NOS.techniques_scenario.merge('knackMachines' => 1)
      knack_game(data: data)
      use(WEB)
      assert_equal true, card_row['knack']
      assert_equal 1, card_row['knackAt']
    end

    test 'a refused use counts nothing' do
      knack_game
      check('sam_pc', 'files')
      body = ops_technique(OFFICE, 'sam_pc.files.gated', 'card_factory')
      assert_equal 'not_confirmed', body['reason']
      ops_confirm(OFFICE, 'sam_pc.files.gated')
      body = ops_technique(OFFICE, 'sam_pc.files.gated', 'card_factory')
      assert_equal 'need_unmet', body['reason']
      assert_equal({}, ops_state['opsKnack'] || {})
    end

    test 'an unheld technique is not listed, whatever the record says' do
      knack_game
      use(WEB)
      assert_equal %w[factory_accounts], network_view(OFFICE)['techniques'].keys
    end

    test 'a family the card does not list has its own reason, and does not earn or settle' do
      knack_game(data: family_data)
      check('sam_pc', 'files')
      ops_confirm(OFFICE, 'sam_pc.files.gated')
      body = ops_technique(OFFICE, 'sam_pc.files.gated', 'card_factory')
      assert_equal 'wrong_family', body['reason']
      assert_equal({}, ops_state['opsKnack'] || {})
      assert_equal 'wrong_family', ops_rows.find { |r| r['event'] == 'technique_refused' }['detail']['reason']
      use(WEB)
      use(NOS::SPOOL)
      about = BreakEscape::NetworkModel::FAMILY_ABOUTS['shared']
      assert_equal [{ 'id' => 'shared', 'name' => 'One account shared by many', 'about' => about }, { 'id' => 'house_rule', 'name' => 'House rule' }],
                   card_row['families']
    end

    test 'the knack settles only the families the card lists and findings with none' do
      data = family_data
      knack_game(data: data)
      use(WEB)
      use(NOS::SPOOL)
      body = check('sam_pc', 'files')
      assert_includes body['knackChecked'], 'sam_pc.files.needy', 'a listed scenario family'
      assert_includes body['knackChecked'], 'sam_pc.files.step_up', 'no family: matched as before'
      refute_includes body['knackChecked'], 'sam_pc.files.gated'
      assert_equal 'u', status_of('sam_pc.files.gated')
    end

    test 'only settled rows carry their family, and unconfirmed rows keep the same keys' do
      knack_game(data: family_data)
      rows = check('sam_pc', 'files')['findings']
      assert_equal 1, rows.map { |row| row.keys - %w[cli] }.uniq.length
      rows.each { |row| refute row.key?('family') }
      assert_equal({ 'id' => 'leftover', 'name' => 'Old account never closed' },
                   ops_confirm(OFFICE, 'sam_pc.files.gated')['finding']['family'])
      assert_equal({ 'id' => 'house_rule', 'name' => 'House rule' },
                   ops_confirm(OFFICE, 'sam_pc.files.needy')['finding']['family'])
      refute ops_confirm(OFFICE, 'sam_pc.files.step_up')['finding'].key?('family'), 'no family authored'
    end

    test 'a confirmed decoy carries its family' do
      data = decoy_data
      sam = data['rooms']['desk_room']['objects'].find { |o| o['id'] == 'sam_pc' }
      sam['services'].find { |svc| svc['name'] == 'mail' }['decoys'].first['family'] = 'shared'
      knack_game(data: data)
      check('sam_pc', 'mail')
      assert_equal 'shared', ops_confirm(OFFICE, 'sam_pc.mail.mail_banner')['finding']['family']['id']
    end

    test 'a card no longer held keeps its record and settles nothing' do
      knack_game
      use(WEB)
      use(NOS::SPOOL)
      game = Game.find(@game.id)
      game.player_state['inventory'] = []
      game.save!
      assert_nil check('lab_box', 'web')['knackChecked']
      assert_equal 'u', status_of('lab_box.web.lab_open')
      assert_equal %w[print_srv sam_pc], ops_state['opsKnack']['factory_accounts'].sort
    end

    test 'the browser cannot write the record through a sync body or a global' do
      knack_game
      use(WEB)
      forged = { 'factory_accounts' => %w[sam_pc print_srv lab_box] }
      put game_path('sync_state'), params: { opsKnack: forged, playerState: { opsKnack: forged },
                                            globalVariables: { opsKnack: forged, side_door_propped: true } }, as: :json
      assert_response :success, response.body
      assert_equal({ 'factory_accounts' => %w[sam_pc] }, ops_state['opsKnack'])
      assert_equal false, card_row['knack']
      assert_nil check('lab_box', 'web')['knackChecked']
    end

    test 'the bootstrap ships neither the record nor the family keys' do
      knack_game(data: family_data.merge('knackMachines' => 3))
      use(WEB)
      get game_path('scenario'), as: :json
      assert_response :success
      %w[opsKnack techniqueFamilies knackMachines House].each { |text| refute_includes response.body, text }
    end

    test 'a record naming a machine with no confirmed finding, or junk, neither counts nor shows' do
      knack_game
      use(WEB)
      game = Game.find(@game.id)
      game.player_state['opsKnack'] = { 'factory_accounts' => ['sam_pc', 'lab_box', 'no_such_host', 7, 'sam_pc'], 'x' => 'junk' }
      game.save!
      row = card_row
      assert_equal %w[sam_pc], row['machines'].map { |m| m['hostId'] }
      assert_equal false, row['knack']
    end

    test 'a game saved before the record existed reads as an empty one' do
      knack_game
      game = Game.find(@game.id)
      game.player_state.delete('opsKnack')
      game.save!
      row = card_row
      assert_equal [], row['machines']
      assert_equal false, row['knack']
      assert_nil check('lab_box', 'web')['knackChecked']
      use(WEB)
      assert_equal({ 'factory_accounts' => %w[sam_pc] }, ops_state['opsKnack'])
    end

    test 'markup in a family name or a card family id is data, never a way in' do
      hostile = '<img src=x onerror=alert(1)>'
      data = family_data(card_families: ['shared', hostile, 'z' * 500])
      data['techniqueFamilies'] = { 'house_rule' => hostile }
      knack_game(data: data)
      row = card_row
      assert_equal [{ 'id' => 'shared', 'name' => 'One account shared by many', 'about' => BreakEscape::NetworkModel::FAMILY_ABOUTS['shared'] }], row['families'], 'an undeclared id is left out'
      data['techniques']['factory_accounts']['worksOn']['families'] = %w[house_rule]
      knack_game(data: data)
      assert_equal [{ 'id' => 'house_rule', 'name' => hostile }], card_row['families'], 'sent as a JSON string, drawn with textContent'
    end
  end
end
