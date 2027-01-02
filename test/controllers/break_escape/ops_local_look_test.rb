require 'test_helper'
require_relative 'ops_privilege_scenario_test'

module BreakEscape
  # H7b L1 (CONTRACT_LOOK.md): looking round a machine from inside, through the real routes, on the
  # test_ops_privilege floor with local services added here. desk_a holds the three card mistakes,
  # lab_pc the settings-file mistake, desk_b is clean, store_pc has one for the relay case.
  class OpsLocalLookTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests
    include OpsPrivilegeBeats

    SUDO = 'desk_a.this_machine.dbctl_rule'.freeze
    CRON = 'desk_a.this_machine.night_job'.freeze
    PERMS = 'desk_a.this_machine.print_service'.freeze
    CONF = 'lab_pc.this_machine.conf_password'.freeze
    CARD = 'card_local_misconfig'.freeze
    VIAS = %w[sudo cron perms config].freeze
    SECRET_WORDS = ['this_machine', 'dbctl', 'night-tidy', 'SpoolHelper', 'deskbook'].freeze

    def beats_scenario
      data = super
      return data if @plain

      data['techniques']['local_misconfig'] = {
        'name' => 'Local misconfiguration',
        'worksOn' => { 'class' => 'misconfig', 'families' => %w[sudo_rule root_job service_perms] }
      }
      # A card for the whole class, with no kinds of its own
      data['techniques']['any_misconfig'] = { 'name' => 'Any misconfiguration', 'worksOn' => { 'class' => 'misconfig' } } if @class_card
      data['credentials']['lab_local'] = {
        'kind' => 'password', 'account' => 'labadmin', 'label' => 'Lab administrator password',
        'proof' => { 'technique_card' => CONF }
      }
      rooms = data['rooms']
      if @tracked_owner
        olu = rooms.values.flat_map { |r| r['npcs'] || [] }.find { |n| n['id'] == 'olu' }
        olu['needs'] = { 'work' => { 'decayPerMin' => 1, 'urgentAt' => 20 } }
        object(rooms, 'bay_pc')['locksScreenOnLeave'] = false
      end
      cabinet = object(rooms, 'lobby_cabinet')
      cabinet['contents'] << { 'type' => 'technique_card', 'id' => CARD, 'name' => 'Field note: local setup',
                               'technique_card' => 'local_misconfig', 'takeable' => true }
      %w[desk_a lab_pc desk_b].each do |id|
        pc = object(rooms, id)
        pc['access'] = { 'roles' => %w[it staff] }
        pc['network'] = 'office_lan'
      end
      data['techniqueHints'] = 'ask' if @ask
      data['techniqueFamilies'] = { 'sudo_rule' => 'Made-up kind' } if @ask
      if @contained
        drawer_pc = object(rooms, 'desk_a').merge('id' => 'drawer_pc', 'name' => 'Drawer laptop',
                                                  'services' => [local_service([card_weaknesses.first])])
        cabinet['contents'] << drawer_pc
      end
      unless @no_local
        object(rooms, 'desk_a')['services'] = [local_service(card_weaknesses)]
        object(rooms, 'lab_pc')['services'] = [local_service([config_weakness])]
        object(rooms, 'store_pc')['services'] << local_service([card_weaknesses.first.merge('id' => 'store_rule')])
        object(rooms, 'bay_pc')['services'] = [local_service([card_weaknesses.first.merge('id' => 'bay_rule')])]
        object(rooms, 'hot_desk')['services'] = [local_service([card_weaknesses.first.merge('id' => 'hot_rule')])]
      end
      if @summary
        rule = object(rooms, 'desk_a')['services'].first['weaknesses'].first
        @summary == :none ? rule.delete('summary') : rule['summary'] = @summary
      end
      object(rooms, 'desk_a')['offWhen'] = { 'desk_a_off' => true } if @can_go_off
      data['globalVariables'] = (data['globalVariables'] || {}).merge('desk_a_off' => false) if @can_go_off
      if @fixed
        card = object(rooms, 'desk_a')['services'].first['weaknesses'].first
        card['fixedIf'] = { 'desk_rule_fixed' => true }
        data['globalVariables'] = (data['globalVariables'] || {}).merge('desk_rule_fixed' => true)
      end
      if @spoil
        @spoil.call(rooms.values.flat_map { |r| r['npcs'] || [] }.find { |n| n['id'] == 'deskadmin' })
      end
      data
    end

    def object(rooms, id)
      rooms.values.flat_map { |r| r['objects'] || [] }.find { |o| o['id'] == id } || raise("no object #{id}")
    end

    def local_service(weaknesses)
      { 'name' => 'this_machine', 'local' => true, 'weaknesses' => weaknesses }
    end

    def card_weakness(id, family, found_by, look)
      { 'id' => id, 'class' => 'misconfig', 'family' => family, 'severity' => 'high', 'foundBy' => found_by, 'look' => look,
        'summary' => "Made-up mistake #{id}.", 'needs' => { 'session' => 'user' },
        'grants' => { 'session' => { 'account' => 'deskadmin', 'access' => 'admin' } } }
    end

    def card_weaknesses
      [card_weakness('dbctl_rule', 'sudo_rule', 'sudo',
                     { 'rule' => '(root) NOPASSWD: /opt/deskbook/bin/dbctl *', 'help' => ['Usage: dbctl <command>'], '_note' => 'no' }),
       card_weakness('night_job', 'root_job', 'cron',
                     { 'file' => '/etc/cron.d/night-tidy', 'job' => '0 2 * * * root /opt/tidy.sh', 'script' => '/opt/tidy.sh',
                       'mode' => '-rwxrwxr-x root frontdesk' }),
       card_weakness('print_service', 'service_perms', 'perms',
                     { 'service' => 'SpoolHelper', 'path' => 'C:\\Spool\\helper.exe', 'acl' => 'BUILTIN\\Users:(M)' })]
    end

    def config_weakness
      { 'id' => 'conf_password', 'class' => 'misconfig', 'severity' => 'high', 'foundBy' => 'config',
        'look' => { 'file' => '/etc/deskbook/deskbook.conf', 'lines' => ["admin_password = #{LABADMIN_PASSWORD}"] },
        'summary' => 'A password is written in the settings file.', 'grants' => { 'credential' => 'lab_local' } }
    end

    # --- helpers ------------------------------------------------------------------------------

    def build
      beats_build
    end

    def olu_in(pc)
      body = b_login(pc, OLU_LOGIN)
      assert body['success'], "#{pc}: #{body}"
      body
    end

    def look(pc, via = VIAS, hint: nil)
      post b_path('network/look'), params: { pc: pc, via: via, hint: hint }.compact.merge(via.nil? ? { via: nil } : {}), as: :json
      response.parsed_body
    end

    def confirm(finding, **params)
      post b_path('network/confirm'), params: { finding_id: finding }.merge(params), as: :json
      response.parsed_body
    end

    def use(finding, item = CARD, **params)
      post b_path('network/technique'), params: { finding_id: finding, item_id: item }.merge(params), as: :json
      response.parsed_body
    end

    def take_card
      b_take('technique_card', CARD, 'Field note: local setup')
    end

    def ids(body, key = 'findings')
      Array(body[key]).map { |f| f['id'] }.sort
    end

    # What a refused request must leave untouched.
    def ops_part
      b_state.slice('opsFindings', 'opsDiscovered', 'opsUsed', 'opsHinted', 'sessions')
    end

    def assert_not_found_like_unknown(pc, label = pc)
      before = ops_part
      look('no_such_pc')
      unknown = [response.status, response.body]
      look(pc)
      assert_equal [404, unknown[1]], [response.status, response.body], label
      assert_equal 404, unknown[0]
      assert_equal before, ops_part, label
    end

    def bootstrap
      get b_path('scenario'), as: :json
      assert_response :success, response.body
      response.parsed_body
    end

    def network_and_scan
      post b_path('inventory'), params: { action_type: 'add', item: { type: 'pc', id: 'kit_dropbox', name: 'Network drop box' } }, as: :json
      post b_path('network/plant'), params: { jack_id: 'office_port' }, as: :json
      assert_response :success, response.body
      post b_path('network/scan'), params: { foothold: 'jack_office_port', network_id: 'office_lan' }, as: :json
      assert_response :success, response.body
      scan = response.parsed_body
      %w[desk_a desk_b lab_pc].each do |id|
        post b_path('network/scan'), params: { foothold: 'jack_office_port', host_id: id }, as: :json
      end
      get b_path('network'), params: { foothold: 'jack_office_port' }, as: :json
      assert_response :success, response.body
      [scan, response.parsed_body]
    end

    def rows_of(body, found = [])
      case body
      when Hash
        found << body if body['kind'] == 'pc' && body.key?('id')
        body.each_value { |v| rows_of(v, found) }
      when Array then body.each { |v| rows_of(v, found) }
      end
      found
    end

    def without_look_paths(body)
      case body
      when Hash then body.except('lookPaths').transform_values { |v| without_look_paths(v) }
      when Array then body.map { |v| without_look_paths(v) }
      else body
      end
    end

    # --- before a look ------------------------------------------------------------------------

    test 'before a look nothing mentions the local service, and localLook only says the mission has one' do
      @no_local = true
      build
      base_scan, base_net = network_and_scan
      @no_local = false
      Game.where(id: BEATS_GAME_ID).delete_all
      build
      scan, net = network_and_scan

      assert_equal true, net['localLook']
      refute base_net.key?('localLook')
      # `lookPaths` is the one thing added to a row: the mission's planted paths and service names, the same on
      # every sign-in PC (so that the console lists the same on each), with no PC, finding, rule or password
      paths = rows_of([scan, net]).map { |r| r['lookPaths'] }.uniq
      assert_equal 1, paths.size
      sent = JSON.generate(paths)
      [ 'this_machine', 'desk_a', 'lab_pc', 'NOPASSWD', 'password', 'Users:' ].each { |word| refute_includes sent, word }
      rest = without_look_paths(net)
      assert_equal base_net, rest.except('localLook')
      assert_equal base_scan, without_look_paths(scan)
      text = JSON.generate([without_look_paths(scan), rest])
      SECRET_WORDS.each { |word| refute_includes text, word }

      rows = rows_of(net).index_by { |r| r['id'] }
      assert rows['desk_a'] && rows['desk_b'], 'both desks are listed'
      shape = ->(row) { row.except('id', 'name', 'label', 'host', 'address', 'ip', 'hostname').keys.sort }
      assert_equal shape.call(rows['desk_b']), shape.call(rows['desk_a'])
    end

    test 'the plain test_ops_privilege mission has no localLook' do
      @plain = true
      build
      _scan, net = network_and_scan_plain
      refute net.key?('localLook')
    end

    def network_and_scan_plain
      post b_path('inventory'), params: { action_type: 'add', item: { type: 'pc', id: 'kit_dropbox', name: 'Network drop box' } }, as: :json
      post b_path('network/plant'), params: { jack_id: 'office_port' }, as: :json
      get b_path('network'), params: { foothold: 'jack_office_port' }, as: :json
      assert_response :success, response.body
      [nil, response.parsed_body]
    end

    test 'the local service and the settings password are in no bootstrap, room or keyring answer' do
      build
      texts = [JSON.generate(bootstrap)]
      get b_path('room/it_room'), as: :json
      assert_response :success, response.body
      texts << response.body
      olu_in('lab_pc')
      texts << response.body
      texts << b_container('lab_pc').to_json
      %w[sudo cron perms].each do |via|
        look('lab_pc', via)
        assert_response :success
        texts << response.body
      end
      get b_path('keyring'), as: :json
      texts << response.body
      texts << JSON.generate(bootstrap)
      texts.each do |text|
        refute_includes text, LABADMIN_PASSWORD
        refute_includes text, 'dbctl'
        refute_includes text, 'SpoolHelper'
        refute_includes text, 'conf_password'
      end
    end

    # --- looks --------------------------------------------------------------------------------

    { 'sudo' => ['desk_a', [SUDO]], 'cron' => ['desk_a', [CRON]], 'perms' => ['desk_a', [CRON, PERMS]],
      'config' => ['lab_pc', [CONF]] }.each do |via, (pc, expected)|
      test "the #{via} look alone finds what it shows (a job by its list or its script's rights); a wrong look and a clean PC answer alike" do
        build
        olu_in('desk_b')
        olu_in(pc)
        (VIAS - (pc == 'desk_a' ? %w[sudo cron perms] : %w[config])).each do |wrong|
          dirty = look(pc, wrong)
          assert_response :success
          clean = look('desk_b', wrong)
          assert_equal clean, dirty, wrong
          assert_equal [], dirty['findings']
        end
        assert_nil b_state['opsFindings'].presence
        body = look(pc, via)
        assert_response :success
        assert_equal expected, ids(body)
        assert_includes body['looked'], via
        assert_equal true, body['findings'].first['local']
        assert_equal(via == 'config', body.key?('keyringChanged'))
      end
    end

    test 'all four at once, pressed twice, and after a reload' do
      build
      olu_in('desk_a')
      first = look('desk_a')
      assert_equal VIAS, first['looked']
      assert_equal [SUDO, PERMS, CRON].sort, ids(first)
      assert(first['findings'].all? { |f| f['status'] == 'unconfirmed' && f['local'] })
      saved = ops_part
      again = look('desk_a')
      assert_equal first, again
      assert_equal saved, ops_part
      assert_equal 4, b_state.dig('opsDiscovered', 'looks').size
      held = bootstrap.dig('sessions', 'desk_a')
      assert_equal VIAS, held['looked']
      assert_equal ids(first), ids(held, 'localFindings')
      assert_equal %w[cron perms sudo], held['look'].map { |l| l['via'] }.sort
      refute_includes held.to_json, '_note'
    end

    test 'no live session, another PC, an unknown PC and a PC with no login all answer as unknown' do
      build
      assert_not_found_like_unknown('desk_a', 'never signed in')
      olu_in('desk_b')
      assert_not_found_like_unknown('desk_a', "another PC's session")
      %w[bay_dock lobby_cabinet office_port].each { |id| assert_not_found_like_unknown(id, "#{id}: no login") }
      olu_in('desk_a')
      b_lock('desk_a')
      assert_not_found_like_unknown('desk_a', 'locked')
      b_logout('desk_a')
      assert_not_found_like_unknown('desk_a', 'signed out')
    end

    test 'a PC that is off answers as unknown to a look, a confirm and a use, and works again when it is on' do
      @can_go_off = true
      build
      olu_in('desk_a')
      take_card
      assert_equal [SUDO, PERMS, CRON].sort, ids(look('desk_a'))
      power = lambda do |off|
        state = @game.reload.player_state.deep_dup
        state['globalVariables'] = (state['globalVariables'] || {}).merge('desk_a_off' => off)
        @game.update!(player_state: state)
      end
      power.call(true)
      assert_not_found_like_unknown('desk_a', 'off')
      before = ops_part
      confirm(SUDO, pc: 'desk_a')
      refute response.successful?, response.body
      use(SUDO, pc: 'desk_a')
      refute response.successful?, response.body
      assert_equal before, ops_part
      power.call(false)
      assert_equal [SUDO, PERMS, CRON].sort, ids(look('desk_a'))
    end

    test 'a relay session is not enough to look' do
      build
      b_take('text_file', 'assist_code', 'Uma assist code.txt')
      post b_path('login'), params: { pc_id: 'store_pc', credential: 'uma_assist', relay: true }, as: :json
      assert response.parsed_body['success'], response.body
      assert_not_found_like_unknown('store_pc', 'relay')
    end

    test 'an admin session looks and gets the same findings' do
      build
      body = b_login('desk_a', DESKADMIN_LOGIN)
      assert_equal 'admin', body['access']
      assert_equal [SUDO, PERMS, CRON].sort, ids(look('desk_a'))
      assert_response :success
    end

    # --- hostile input ------------------------------------------------------------------------

    test 'hostile via, pc and route values are refused and save nothing' do
      build
      olu_in('desk_a')
      saved = ops_part
      bad_vias = [nil, '', {}, { 'a' => 'sudo' }, 7, true, [], [1], [['sudo']], [{ 'x' => 1 }], ['sudo'] * 1000,
                  (1..1000).map(&:to_s), 'root', 'SUDO', %w[sudo Cron], %w[sudo sudo], %w[sudo cron perms config sudo]]
      bad_vias.each do |via|
        post b_path('network/look'), params: { pc: 'desk_a', via: via }, as: :json
        assert_equal 400, response.status, "via #{via.inspect[0, 60]}: #{response.body}"
      end
      [nil, '', [], ['desk_a'], { 'id' => 'desk_a' }, 7, true, 'x' * 5000].each do |pc|
        look(pc)
        assert_equal 400, response.status, "pc #{pc.inspect[0, 60]}: #{response.body}"
      end
      ['Desk PC A', 'DESK_A', 'DESKA', "desk_a\u0000", 'desk_a.sudo'].each do |pc|
        look(pc)
        assert_equal 404, response.status, "pc #{pc.inspect}"
      end
      post b_path('network/look'), params: {}, as: :json
      assert_response :bad_request
      assert_equal saved, ops_part
      [['x'], { 'a' => 1 }, 7, 'y' * 5000, 'no.such.finding'].each do |hint|
        look('desk_b', 'sudo', hint: hint)
        assert_equal 404, response.status, "desk_b is not signed in: #{hint.inspect[0, 40]}"
        look('desk_a', 'sudo', hint: hint)
        assert_operator response.status, :<, 500, hint.inspect[0, 40]
      end
    end

    test 'confirm and technique take exactly one of pc and foothold' do
      build
      take_card
      olu_in('desk_a')
      look('desk_a')
      saved = ops_part
      [[{}, 400], [{ pc: 'desk_a', foothold: 'jack_office_port' }, 400], [{ pc: ['desk_a'] }, 400], [{ pc: { 'a' => 1 } }, 400],
       [{ pc: 7 }, 400], [{ pc: '' }, 400], [{ pc: 'x' * 5000 }, 400], [{ pc: nil }, 400], [{ pc: 'desk_b' }, 404],
       [{ pc: 'no_such_pc' }, 404], [{ foothold: 'jack_office_port' }, 404]].each do |route, status|
        confirm(SUDO, **route)
        assert_equal status, response.status, "confirm #{route.inspect[0, 60]}: #{response.body}"
        use(SUDO, **route)
        assert_equal status, response.status, "technique #{route.inspect[0, 60]}: #{response.body}"
      end
      assert_equal saved, ops_part
    end

    test 'a network finding sent with pc is not found, and a local one with a foothold not held' do
      build
      take_card
      b_take('technique_card', 'card_stale', 'Field note: records updates')
      network_and_scan
      post b_path('network/scan'), params: { foothold: 'jack_office_port', host_id: 'store_pc' }, as: :json
      post b_path('network/check'), params: { foothold: 'jack_office_port', host_id: 'store_pc', service: 'records' }, as: :json
      finding = response.parsed_body.to_json[/store_pc\.records\.[a-z_]+/]
      assert finding, "no network finding: #{response.body}"
      olu_in('desk_a')
      olu_in('store_pc') if b_login('store_pc', UMA_LOGIN)['success']
      confirm(finding, pc: 'store_pc')
      assert_response :not_found
      use(finding, 'card_stale', pc: 'store_pc')
      assert_response :not_found
      look('desk_a')
      confirm(SUDO, foothold: 'jack_no_such')
      assert_response :not_found
      confirm(SUDO, foothold: 'jack_office_port')
      assert_response :success, response.body
    end

    test 'a held local finding is out of reach once the session ends' do
      build
      take_card
      olu_in('desk_a')
      look('desk_a')
      b_logout('desk_a')
      saved = ops_part
      confirm(SUDO, pc: 'desk_a')
      assert_response :not_found
      use(SUDO, pc: 'desk_a')
      assert_response :not_found
      assert_equal saved, ops_part
    end

    # --- the whole way ------------------------------------------------------------------------

    test 'look, confirm, use the card and become the account-only administrator' do
      build
      take_card
      b_take('technique_card', 'card_stale', 'Field note: records updates')
      body = olu_in('desk_a')
      assert_equal 3, body['look'].size
      refute body.key?('looked')
      refute body.key?('localFindings')
      look('desk_a', 'sudo')

      early = use(SUDO, pc: 'desk_a')
      assert_equal 'not_confirmed', early['reason'], early.to_s
      confirmed = confirm(SUDO, pc: 'desk_a')
      assert_response :success, confirmed.to_s

      wrong = use(SUDO, 'card_stale', pc: 'desk_a')
      assert_equal false, wrong['success'], wrong.to_s
      assert_equal 'wrong_class', wrong['reason']

      done = use(SUDO, pc: 'desk_a')
      assert_equal true, done['success'], done.to_s
      assert_equal 'session', done['grant']
      session = done['session']
      assert_equal %w[deskadmin admin technique], session.values_at('npcId', 'access', 'via')
      assert_equal 3, session['look'].size
      assert_equal %w[sudo], session['looked']
      assert_equal [SUDO], ids(session, 'localFindings')
      assert_equal 'session', session['localFindings'].first['workedGrant']
      refute session.key?('footholdId')
      refute session.key?('remote')
      assert_equal 'deskadmin', b_state.dig('sessions', 'desk_a', 'id')

      again = use(SUDO, pc: 'desk_a')
      assert_equal true, again['already'], again.to_s
      assert_equal 'admin', again.dig('session', 'access')
      assert_equal [SUDO], b_state['opsUsed']

      misfit = use(SUDO, 'card_stale', pc: 'desk_a')
      assert_equal [false, 'wrong_class'], misfit.values_at('success', 'reason'), 'the live session repeats only for the card that fits'
      assert_equal 'deskadmin', b_state.dig('sessions', 'desk_a', 'id')
    end

    # --- "ask" mode: the kind once Test has confirmed it ----------------------------------------

    def asked_row(summary = nil)
      @ask = true
      @summary = summary
      build
      take_card
      olu_in('desk_a')
      found = look('desk_a', 'sudo')['findings'].first
      assert_equal true, found['kindHidden'], found.to_s
      %w[class family kindShown fits severity].each { |key| refute found.key?(key), "before the test: #{key}" }
      body = confirm(SUDO, pc: 'desk_a')
      assert_response :success, body.to_s
      body['finding']
    end

    test 'ask mode: a tested mistake with a written explanation counts as its kind shown, with no card marked' do
      row = asked_row
      assert_equal ['confirmed', 'misconfig', true, 'Made-up mistake dbctl_rule.'], row.values_at('status', 'class', 'kindShown', 'summary')
      assert_equal 'sudo_rule', row.dig('family', 'id'), row.to_s
      %w[kindHidden fits missing workedWith].each { |key| refute row.key?(key), key }
      held = look('desk_a', 'sudo')['findings'].first
      assert_equal row, held, 'the same after another look'
      assert_empty Array(b_state['opsHinted']), 'no hint was recorded'
    end

    { 'no' => :none, 'a blank' => '  ', 'a non-text' => 7 }.each do |label, summary|
      test "ask mode: a tested mistake with #{label} written explanation keeps its kind back" do
        row = asked_row(summary)
        assert_equal ['confirmed', true], row.values_at('status', 'kindHidden')
        %w[class family kindShown fits].each { |key| refute row.key?(key), key }
      end
    end

    test 'ask mode: a settings file that was read has its lines, its kind and no card' do
      @ask = true
      build
      take_card
      olu_in('lab_pc')
      row = look('lab_pc', 'config')['findings'].first
      assert row['lines'].present?, row.to_s
      assert_equal [true, 'misconfig'], row.values_at('kindShown', 'class')
      refute row.key?('fits')
    end

    test 'a card for the whole class neither fits a settings file that was read nor is credited with it' do
      @class_card = true
      build
      olu_in('lab_pc')
      look('lab_pc', 'config')
      game = Game.find(@game.id)
      # It has worked on this PC before, through something else
      game.player_state['opsKnack'] = { 'any_misconfig' => ['lab_pc'] }
      game.define_singleton_method(:ops_held_techniques) { { 'any_misconfig' => 'some_card' } }
      found = game.send(:ops_held_finding, CONF) || flunk('the settings file finding is held')
      assert NetworkModel.technique_matches?(NetworkModel.techniques(game.scenario_data)['any_misconfig'], found[:service], found[:entry]),
             'by class alone it would fit'
      assert_empty game.send(:ops_fitting_cards, found)
      assert_nil game.send(:ops_worked_with, found)
    end

    test 'the settings file mistake settles at once and the password then signs in' do
      build
      body = olu_in('lab_pc')
      assert_equal [{ 'via' => 'config', 'shape' => 'settings', 'file' => '/etc/deskbook/deskbook.conf' }], body['look']
      refute_includes body.to_json, LABADMIN_PASSWORD
      found = look('lab_pc', 'config')
      assert_equal true, found['keyringChanged']
      row = found['findings'].first
      assert_equal 'confirmed', row['status']
      assert_equal ["admin_password = #{LABADMIN_PASSWORD}"], row['lines']
      again = look('lab_pc', 'config')
      refute again.key?('keyringChanged')
      assert_equal found['findings'], again['findings']

      # Reading the file settled it with no card: no card may claim to have worked on it
      take_card
      b_take('technique_card', 'card_stale', 'Field note: records updates')
      [CARD, 'card_stale'].each do |card|
        tried = use(CONF, card, pc: 'lab_pc')
        assert_equal false, tried['success'], "#{card}: #{tried}"
        assert_equal 'wrong_class', tried['reason'], "#{card}: the same answer whatever the card's kind"
      end

      get b_path('keyring'), as: :json
      entry = response.parsed_body['entries'].find { |e| e['id'] == 'lab_local' }
      assert_equal %w[password labadmin], [entry['kind'], entry.dig('account', 'username')], response.body
      assert_equal 'Lab administrator password', entry['label']
      assert_equal true, entry['read'], 'the file was read, so the sign-in screen need not wait for an item'
      b_logout('lab_pc')
      body = b_login('lab_pc', ['labadmin', LABADMIN_PASSWORD])
      assert_equal 'admin', body['access'], body.to_s
      assert_equal ['config'], body['looked']
    end

    # --- session answers ----------------------------------------------------------------------

    test 'a clean PC carries looked alone, and only after a look' do
      build
      body = olu_in('desk_b')
      %w[look looked localFindings].each { |key| refute body.key?(key), key }
      look('desk_b', 'sudo')
      body = olu_in('desk_b')
      assert_equal ['sudo'], body['looked']
      refute body.key?('look')
      refute body.key?('localFindings')
      held = bootstrap.dig('sessions', 'desk_b')
      assert_equal ['sudo'], held['looked']
    end

    test 'a PC inside a container is clean: looking finds nothing and stores no finding' do
      @contained = true
      build
      body = olu_in('drawer_pc')
      refute body.key?('look'), body.to_s
      found = look('drawer_pc')
      assert_response :success
      assert_equal [], found['findings']
      assert_nil b_state['opsFindings'].presence
    end

    test 'a mission with no local service: look is 404, nothing is saved, the session answer is unchanged' do
      @no_local = true
      build
      before = olu_in('desk_a')
      saved = b_state
      look('no_such_pc')
      unknown = response.body
      look('desk_a')
      assert_response :not_found
      assert_equal unknown, response.body
      assert_equal saved, b_state
      game = Game.find(BEATS_GAME_ID)
      game.player_state['opsDiscovered'] = { 'looks' => ['desk_a.sudo'] }
      game.save!
      assert_equal before, olu_in('desk_a'), 'a stale looks list never shows'
    end

    test 'a fixed mistake leaves look' do
      @fixed = true
      build
      assert_equal %w[cron perms], olu_in('desk_a')['look'].map { |l| l['via'] }.sort
    end

    test 'a relay session answer carries no look fields' do
      build
      olu_in('desk_b')
      look('desk_b', 'sudo')
      b_take('text_file', 'assist_code', 'Uma assist code.txt')
      post b_path('login'), params: { pc_id: 'store_pc', credential: 'uma_assist', relay: true }, as: :json
      body = response.parsed_body
      assert body['success'], response.body
      %w[look looked localFindings].each { |key| refute body.key?(key), key }
    end

    { 'a suspect account' => ->(npc) { npc.delete('accountOnly') },
      'not an administrator' => ->(npc) { npc['creds'].delete('admin') },
      'not local to this PC' => ->(npc) { npc['creds'].delete('accountKind'); npc['creds']['localTo'] = ['lab_pc'] } }.each do |name, spoil|
      test "a local grant naming #{name} gives nothing" do
        @spoil = spoil
        build
        take_card
        olu_in('desk_a')
        look('desk_a', 'sudo')
        confirm(SUDO, pc: 'desk_a')
        done = use(SUDO, pc: 'desk_a')
        assert_equal false, done['success'], done.to_s
        assert_equal 'no_grant', done['reason'], done.to_s
        assert_equal 'olu', b_state.dig('sessions', 'desk_a', 'id')
        assert_nil b_state['opsUsed'].presence
      end
    end

    test 'the owner claim answer carries the look fields' do
      @tracked_owner = true
      build
      travel_to(BEATS_START)
      post b_path('login'), params: { pc_id: 'bay_pc', claim: 'owner' }, as: :json
      claim = response.parsed_body
      assert claim['success'], response.body
      assert_equal ['sudo'], claim['look'].map { |l| l['via'] }
    end

    test 'a container answer session carries them, and a found mistake is on the host row but in no service list' do
      build
      network_and_scan
      olu_in('desk_a')
      look('desk_a', 'sudo')
      session = b_container('desk_a')['session']
      assert_equal [SUDO], ids(session, 'localFindings'), response.body
      get b_path('network'), params: { foothold: 'jack_office_port' }, as: :json
      net = response.parsed_body
      row = rows_of(net).find { |r| r['id'] == 'desk_a' }
      assert_equal [SUDO], ids(row, 'localFindings')
      refute_includes row.except('localFindings').to_json, 'this_machine'
    end

    test 'a session through a foothold keeps that route when it becomes admin' do
      build
      take_card
      network_and_scan
      body = b_login('desk_a', OLU_LOGIN, foothold: 'jack_office_port')
      assert body['success'], body.to_s
      look('desk_a', 'sudo')
      confirm(SUDO, pc: 'desk_a')
      done = use(SUDO, foothold: 'jack_office_port')
      assert_equal 'admin', done.dig('session', 'access'), done.to_s
      assert_equal 'jack_office_port', done.dig('session', 'footholdId')
      assert_equal 'jack_office_port', b_state.dig('sessions', 'desk_a', 'foothold')
    end

    test 'the guest claim answer carries the look fields' do
      build
      beat_hot_desk_borrow
      claim = @answers['claim_hot_desk_guest']['body']
      assert_equal ['sudo'], claim['look'].map { |l| l['via'] }, claim.to_s
      refute claim.key?('looked')
      refute claim.key?('localFindings')
    end
  end

  # The same routes on the mission-shaped fixture, scenarios/test_ops_local_step, unchanged.
  class OpsLocalStepFixtureTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkOpsRequests

    FIXTURE = File.expand_path('../../../scenarios/test_ops_local_step/scenario.json.erb', __dir__)
    FINDING = 'fd_desk_01.this_machine.dbctl_rule'.freeze
    CARD = 'card_local_misconfig'.freeze
    RAVINA = %w[rpatel Bluebell-Desk-14].freeze

    def look(pc, via)
      post game_path('network/look'), params: { pc: pc, via: via }, as: :json
      response.parsed_body
    end

    test 'the fixture: nothing before the look, then the card or the settings password gives admin' do
      data = JSON.parse(ScenarioBinding.render(File.read(FIXTURE)))
      build_network_game({ 'currentRoom' => 'front_office', 'unlockedRooms' => ['front_office'],
                           'encounteredNPCs' => ['receptionist'] }, data)
      assert sign_in('fd_desk_01', *RAVINA)['success'], response.body
      before = response.body
      get game_path('network'), as: :json
      view = response.parsed_body
      assert_equal true, view['localLook']
      [before, view.to_json].each do |text|
        %w[this_machine Harbour-Admin-62 conf_password].each { |word| refute_includes text, word }
      end
      assert_equal %w[sudo config], JSON.parse(before)['look'].map { |l| l['via'] }

      clean = sign_in('fd_desk_02', *RAVINA)
      refute clean.key?('look'), clean.to_s
      assert_equal [], look('fd_desk_02', %w[sudo cron perms config])['findings']

      body = look('fd_desk_01', %w[sudo cron perms config])
      assert_equal [FINDING, 'fd_desk_01.this_machine.conf_password'].sort, body['findings'].map { |f| f['id'] }.sort
      assert_equal true, body['keyringChanged']

      # Before the test the rule is only shown: no verdict, no fix, no severity
      rule = body['findings'].find { |f| f['id'] == FINDING }
      assert_equal 'An admin rule for this account: (root) NOPASSWD: /opt/deskbook/bin/dbctl *', rule['summary']
      refute rule.key?('severity')
      refute_includes rule.to_json, 'Fix:'

      post game_path('inventory'), params: { action_type: 'add', item: { type: 'technique_card', id: CARD, name: 'Field note' } }, as: :json
      assert_response :success, response.body
      post game_path('network/confirm'), params: { pc: 'fd_desk_01', finding_id: FINDING }, as: :json
      assert_response :success, response.body
      assert_includes response.parsed_body.to_json, 'Fix: allow only the commands the desk needs.'
      post game_path('network/technique'), params: { pc: 'fd_desk_01', finding_id: FINDING, item_id: CARD }, as: :json
      assert_equal 'admin', response.parsed_body.dig('session', 'access'), response.body

      post game_path('logout'), params: { pc_id: 'fd_desk_01' }, as: :json
      assert_equal 'admin', sign_in('fd_desk_01', 'deskadmin', 'Harbour-Admin-62')['access'], response.body
    end

    test 'the fixture: the password read in the settings file is on that PC\'s sign-in screen and in creds' do
      data = JSON.parse(ScenarioBinding.render(File.read(FIXTURE)))
      build_network_game({ 'currentRoom' => 'front_office', 'unlockedRooms' => ['front_office'],
                           'encounteredNPCs' => ['receptionist'] }, data)
      rows = lambda do |pc|
        get "#{game_path('captured_passwords')}?screen=signin&target=#{pc}&hints=1"
        assert_response :success, response.body
        response.parsed_body
      end
      entry = lambda do |pc|
        get "#{game_path('keyring')}?pc_id=#{pc}"
        response.parsed_body['entries'].find { |e| e['id'] == 'desk_admin_password' }
      end
      assert_equal true, @game.captured_passwords_flags['text'], 'the sign-in screen has the button'
      assert sign_in('fd_desk_01', *RAVINA)['success'], response.body
      refute_includes rows.call('fd_desk_01').to_json, 'Harbour-Admin-62'
      assert_nil entry.call('fd_desk_01')

      look('fd_desk_01', 'config')
      answer = rows.call('fd_desk_01')
      row = answer['rows'].find { |r| r['value'] == 'Harbour-Admin-62' }
      assert_equal ['found', 'Front desk settings file'], row&.values_at('source', 'where'), answer.to_s
      assert_equal true, answer['available']
      assert_equal true, entry.call('fd_desk_01')['foundHere']
      refute entry.call('fd_desk_02').key?('foundHere'), 'only on the PC the file was on'
    end

    test 'the fixture: the scheduled job on the back office PC is found by cron, and the card gives admin' do
      data = JSON.parse(ScenarioBinding.render(File.read(FIXTURE)))
      build_network_game({ 'currentRoom' => 'front_office', 'unlockedRooms' => ['front_office'],
                           'encounteredNPCs' => ['receptionist'] }, data)
      job = 'bo_desk_03.this_machine.report_job'
      assert sign_in('bo_desk_03', *RAVINA)['success'], response.body
      assert_equal ['cron'], response.parsed_body['look'].map { |l| l['via'] }, response.body

      assert_equal [job], look('bo_desk_03', %w[sudo cron perms config])['findings'].map { |f| f['id'] }

      post game_path('inventory'), params: { action_type: 'add', item: { type: 'technique_card', id: CARD, name: 'Field note' } }, as: :json
      assert_response :success, response.body
      post game_path('network/confirm'), params: { pc: 'bo_desk_03', finding_id: job }, as: :json
      assert_response :success, response.body
      post game_path('network/technique'), params: { pc: 'bo_desk_03', finding_id: job, item_id: CARD }, as: :json
      assert_equal 'admin', response.parsed_body.dig('session', 'access'), response.body
    end
  end
end
