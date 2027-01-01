# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/network_model_scenario'
require_relative '../../support/keyring_login_scenario'
require_relative '../../../scripts/validate_social/mail'

module BreakEscape
  # Attachment foothold: a serverJudge phish target with foothold.networkHost / account. A landed send
  # with an attachment, judged by the server, takes that sign-in PC (LureSends#take_phish_host!).
  # Driven through the real routes on the network fixture.
  class AttachmentFootholdTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include NetworkRequests

    OFFICE = KeyringLoginScenario::OFFICE
    GLOBAL = 'servers_down_test'.freeze

    ASKS_ANY = { 'templateSets' => { 'pretext' => %w[pre_good pre_bad], 'ask' => %w[ask_any] } }.freeze

    def target(id, host: nil, account: 'sam', extra: {})
      t = { 'id' => id, 'address' => "#{id}@x.example", 'displayName' => id, 'serverJudge' => true,
            'subjects' => [{ 'id' => 'subj', 'text' => 's', 'topic' => 'work' }],
            'primedFor' => { 'trusts' => ['*'], 'distinctiveValues' => ['rota'], 'minDistinct' => 1 },
            'requiredFactors' => ['pretextRelevant'],
            'templateSets' => { 'pretext' => %w[pre_good pre_bad], 'ask' => %w[ask_open] },
            'outcome' => { 'setGlobal' => { "#{id}_landed" => true } } }
      t['foothold'] = { 'networkHost' => host, 'account' => account } if host
      t.merge(extra)
    end

    def scenario
      s = NetworkModelScenario.scenario
      s['globalVariables'] = { GLOBAL => true }
      s['logSources'] = { 'net' => { 'title' => 'Network', 'events' => %w[technique_used] } }
      s['rooms']['desk_room']['objects'] << {
        'id' => 'off_pc', 'type' => 'pc', 'name' => 'Dead PC', 'host' => 'HB-DESK-09', 'network' => 'office_lan',
        'locked' => true, 'lockType' => 'login', 'access' => { 'roles' => ['staff'] }, 'offWhen' => GLOBAL
      }
      s['social']['templates'] = {
        'pre_good' => { 'part' => 'pretext', 'text' => 'rota', 'slots' => [], 'implies' => [{ 'type' => 'project', 'value' => 'rota' }] },
        'pre_bad' => { 'part' => 'pretext', 'text' => 'hello', 'slots' => [] },
        'ask_open' => { 'part' => 'ask', 'text' => 'open it', 'slots' => [], 'needsAttachment' => 'document' },
        'ask_any' => { 'part' => 'ask', 'text' => 'reply', 'slots' => [] }
      }
      s['social']['mailClient'] = {
        'accounts' => [{ 'id' => 'guest', 'address' => 'g@x.example', 'kind' => 'given' }],
        'payloadKit' => [{ 'id' => 'kit_doc', 'kind' => 'document', 'label' => 'Rota' },
                         { 'id' => 'kit_xls', 'kind' => 'spreadsheet', 'label' => 'Sheet' },
                         { 'id' => 'kit_exe', 'kind' => 'executable', 'label' => 'Setup' },
                         { 'id' => 'kit_link', 'kind' => 'link', 'label' => 'Page', 'landingPageId' => 'portal' }]
      }
      s['social']['phishTargets'] = [
        target('lure_sam', host: 'sam_pc'),
        target('lure_kiosk', host: 'kiosk_pc'),
        target('lure_off', host: 'off_pc'),
        target('lure_plain'),
        target('lure_bare', host: 'sam_pc', extra: ASKS_ANY),
        target('lure_bare_plain', extra: ASKS_ANY),
        target('lure_noted', host: 'sam_pc', extra: { 'foothold' => { 'networkHost' => 'sam_pc', 'account' => 'sam', 'note' => 'n' } })
      ]
      s
    end

    def build(state = {})
      build_network_game(state, scenario)
    end

    def send_lure(id = 'lure_sam', attachment: 'kit_doc', pretext: 'pre_good', ask: nil, extra: {})
      ask ||= id.start_with?('lure_bare') ? 'ask_any' : 'ask_open'
      params = { targetId: id, fromAccount: 'guest', subject: 'subj', templates: { pretext: pretext, ask: ask }.reject { |_, v| v == :none }, slots: {} }
      params[:attachment] = attachment if attachment
      post game_path('se/lure_send'), params: params.merge(extra), as: :json
      response.parsed_body
    end

    def state
      @game.reload.player_state
    end

    def sessions
      state['sessions'] || {}
    end

    def assert_untaken
      assert_empty sessions
      assert_empty Array(state['signedInPcs'])
    end

    def sam_row
      host_row_of('sam_pc', OFFICE)
    end

    def host_row_of(pc_id, foothold)
      @game.reload.host_row(@game.find_login_pc(pc_id)[:object], foothold)
    end

    test 'a landed attachment takes the PC with user access as that account' do
      build
      body = send_lure
      assert_response :ok
      assert_equal true, body['landed']
      taken = body['compromised']
      assert_equal %w[capture host line pcId session], taken.keys.sort
      assert_equal ['sam_pc', 'HB-DESK-01'], taken.values_at('pcId', 'host')
      assert_equal 'Your attachment was opened. HB-DESK-01 is compromised. Join its network to open it from your network map.',
                   taken['line'], 'no foothold is held'
      assert_equal ['sam', 'sokafor', 'technique'], taken['session'].values_at('npcId', 'username', 'via')
      assert_equal ['lure_sam', 'foothold', 'HB-DESK-01'], taken['capture'].values_at('targetId', 'kind', 'host')
      assert_not taken['capture'].key?('proven')
      assert_equal 'foothold', state.dig('seCaptures', 'lure_sam', 'kind')
      row = @game.log_rows_for('net').select { |r| r['event'] == 'technique_used' }
      assert_equal 1, row.size
      assert_equal({ 'grant' => 'session', 'access' => 'user' }, row.first['detail'])
      assert_equal({ 'kind' => 'pc', 'id' => 'sam_pc' }, row.first['where'])
      assert_equal({ 'id' => 'sam', 'via' => 'technique', 'access' => 'user', 'phish' => 'lure_sam' }, sessions['sam_pc'])
      assert_equal ['sam_pc'], state['signedInPcs']
      held = sam_row['session']
      assert_equal ['sokafor', 'technique', true, true], held.values_at('username', 'via', 'remote', 'phish')
      assert_nil held['access']
    end

    test 'a miss takes nothing' do
      build
      body = send_lure(pretext: 'pre_bad')
      assert_equal false, body['landed']
      assert_nil body['compromised']
      assert_untaken
    end

    test 'the wrong kind of attachment for the ask is a miss' do
      build
      body = send_lure(attachment: 'kit_xls')
      assert_equal false, body['landed']
      assert_untaken
    end

    test 'forged bodies get nothing' do
      build
      forged = { landed: true, compromised: { pcId: 'sam_pc' }, networkHost: 'sam_pc', account: 'sam', attachmentKind: 'document' }
      # claimed verdict and host on a miss
      assert_equal false, send_lure(pretext: 'pre_bad', extra: forged)['landed']
      # executable and link kits, whatever kind the body claims
      %w[kit_exe kit_link].each { |kit| assert_equal false, send_lure(attachment: kit, extra: forged)['landed'], kit }
      # unknown kit, and a pretext the target does not offer
      send_lure(attachment: 'kit_nope', extra: forged)
      assert_equal 'bad_message', response.parsed_body['reason']
      send_lure(pretext: 'pre_invented', extra: forged)
      assert_equal 'bad_message', response.parsed_body['reason']
      assert_untaken
    end

    test 'a link alongside the attachment is outside the judged shape' do
      build
      send_lure(extra: { link: 'kit_link' })
      assert_equal 'bad_message', response.parsed_body['reason']
      assert_untaken
    end

    test 'a target without the setting answers a plain send as before' do
      build
      before = state
      body = send_lure('lure_bare_plain', attachment: nil)
      assert_equal({ 'success' => true, 'targetId' => 'lure_bare_plain', 'landed' => true, 'reason' => 'landed',
                     'serverGlobals' => { 'lure_bare_plain_landed' => true } }, body)
      assert_untaken
      changed = state.reject { |k, v| before[k] == v }.keys
      assert_equal %w[globalVariables seLureSends], (changed - %w[serverGlobalWrites serverWrites]).sort, changed.inspect
      assert_equal %w[at attempts landed reason], state.dig('seLureSends', 'lure_bare_plain').keys.sort
    end

    test 'a second landed send writes nothing more' do
      build
      send_lure
      first = state
      body = send_lure
      assert_equal true, body['replay']
      assert_equal 'sam_pc', body.dig('compromised', 'pcId')
      assert_equal first.slice('sessions', 'signedInPcs', 'seCaptures', 'opsLog'), state.slice('sessions', 'signedInPcs', 'seCaptures', 'opsLog')
      # a later attachment send is judged again, so it counts as an attempt and changes nothing else
      assert_equal first['seLureSends']['lure_sam'].merge('attempts' => 2), state['seLureSends']['lure_sam']
    end

    test 'after a reload the network view still shows the machine taken' do
      build('footholds' => KeyringLoginScenario.office_foothold)
      send_lure
      bootstrap_scenario
      view = network_view(OFFICE)
      row = deep_find(view) { |h| h['id'] == 'sam_pc' && h['session'] }
      assert row, view.inspect[0, 600]
      assert_equal true, row.dig('session', 'phish')
      assert_equal 'technique', row.dig('session', 'via')
    end

    test 'the bootstrap holds neither networkHost nor account, nor an empty foothold' do
      build
      data = bootstrap_scenario
      assert_response :success
      targets = data.dig('social', 'phishTargets')
      by_id = targets.to_h { |t| [t['id'], t] }
      %w[lure_sam lure_kiosk lure_off lure_noted].each { |id| assert_equal by_id['lure_plain'].keys.sort, by_id[id].keys.sort, id }
      assert_not_includes targets.to_json, 'networkHost'
      assert_not_includes targets.to_json, '"account"'
    end

    test 'a landed link send never takes a machine' do
      build('seLandingPages' => { 'portal' => { 'built' => true, 'meetsThreshold' => true } })
      post game_path('se/phish_send'), params: { targetId: 'lure_sam', kitId: 'kit_link', fromAccount: 'guest', link: 'kit_link' },
                                       as: :json
      assert_response :ok, response.body
      assert_equal true, response.parsed_body['landed'], 'the link send itself landed'
      assert_nil response.parsed_body['compromised']
      assert_untaken
    end

    test 'a machine that already has a session keeps it' do
      held = { 'id' => 'ian', 'via' => 'password' }
      build('sessions' => { 'sam_pc' => held })
      body = send_lure
      assert_equal true, body['landed']
      assert_equal true, body.dig('compromised', 'already')
      assert_equal 'Your attachment was opened on HB-DESK-01. You\'re already signed in on this computer.', body.dig('compromised', 'line')
      assert_equal %w[already host line pcId], body['compromised'].keys.sort
      assert_equal held, sessions['sam_pc']
    end

    test 'a machine switched off is still taken and says so' do
      build('footholds' => KeyringLoginScenario.office_foothold)
      body = send_lure('lure_off')
      assert_match(/\AYour attachment was opened on .+\. It's switched off\. It'll show as compromised once it's back on\.\z/,
                   body.dig('compromised', 'line'))
      assert_equal 'technique', sessions.dig('off_pc', 'via')
      row = host_row_of('off_pc', OFFICE)
      assert_equal false, row['responding']
      assert_equal 'Sam Okafor', row['heldAs']
    end

    test 'a blocked remote sign-in PC opens over a held foothold after a landed attachment, and not without one' do
      build('footholds' => KeyringLoginScenario.office_foothold)
      container('kiosk_pc', foothold: OFFICE)
      assert_response :forbidden
      send_lure('lure_kiosk')
      row = host_row_of('kiosk_pc', OFFICE)
      assert_equal true, row.dig('session', 'openHere')
      container('kiosk_pc', foothold: OFFICE)
      assert_response :success, response.body
      container('kiosk_pc', foothold: 'made_up')
      assert_response :forbidden
    end

    # ---- after a landing (M1, session ended) -----------------------------

    test 'a bare landing does not use the target up: a later attachment takes the computer, granting nothing again' do
      build('footholds' => KeyringLoginScenario.office_foothold)
      first = send_lure('lure_bare', attachment: nil)
      assert_equal true, first['landed']
      assert_nil first['compromised']
      assert_untaken
      at = state.dig('seLureSends', 'lure_bare', 'at')

      body = send_lure('lure_bare')
      assert_equal true, body['landed']
      assert_equal 'Your attachment was opened. HB-DESK-01 now shows as Compromised on the network map.', body.dig('compromised', 'line')
      assert_equal 'lure_bare', sessions.dig('sam_pc', 'phish')
      assert_equal({ 'lure_bare_landed' => true }, body['serverGlobals'])
      assert_equal [at, 2, true], state.dig('seLureSends', 'lure_bare').values_at('at', 'attempts', 'foothold')
    end

    test 'somebody knocked out after a bare landing opens no attachment' do
      build('footholds' => KeyringLoginScenario.office_foothold)
      assert_equal true, send_lure('lure_bare', attachment: nil)['landed']
      # The real rule (a clue cell's onEarn) is covered in se_lure_send_test; only its answer matters here
      Game.define_method(:lure_member_knocked_out?) { |_target| true }
      begin
        body = send_lure('lure_bare')
      ensure
        Game.remove_method(:lure_member_knocked_out?)
      end
      assert_response :unprocessable_entity
      assert_equal 'member_ko', body['reason']
      assert_untaken
      assert_equal 2, state.dig('seLureSends', 'lure_bare', 'attempts')
      send_lure('lure_bare')
      assert_equal 'lure_bare', sessions.dig('sam_pc', 'phish')
    end

    test 'a session that has ended is taken again by sending again' do
      build
      send_lure
      @game.reload
      @game.player_state['sessions'].delete('sam_pc')
      @game.save!

      body = send_lure
      assert_equal 'sam_pc', body.dig('compromised', 'pcId')
      assert_equal 'technique', body.dig('compromised', 'session', 'via')
      assert_equal 'lure_sam', sessions.dig('sam_pc', 'phish')
    end

    test 'a session there at first landing, since ended, is taken by sending again' do
      build('sessions' => { 'sam_pc' => { 'id' => 'ian', 'via' => 'password' } })
      assert_equal true, send_lure.dig('compromised', 'already')
      @game.reload
      @game.player_state['sessions'].delete('sam_pc')
      @game.save!
      send_lure
      assert_equal 'lure_sam', sessions.dig('sam_pc', 'phish')
    end

    # ---- every serverJudge target answers alike (M2) ------------------------

    SHAPE = %w[landed reason replay success].freeze

    def answer_shape(body)
      body.slice(*SHAPE).merge('status' => response.status, 'keys' => (body.keys - %w[compromised]).sort)
    end

    test 'attachment answers are the same for a target that is taken and one that is not' do
      build
      script = [
        { pretext: 'pre_bad' }, { attachment: 'kit_xls' }, { attachment: nil }, {}, {},
        { attachment: 'kit_xls' }, { attachment: 'kit_exe' }, { pretext: 'pre_bad' }, { extra: { link: 'kit_link' } }, { attachment: nil }
      ]
      script.each_with_index do |args, i|
        taken = answer_shape(send_lure('lure_sam', **args))
        plain = send_lure('lure_plain', **args)
        assert_nil plain['compromised'], "step #{i}"
        assert_equal taken.to_json.gsub('lure_sam', 'X'), answer_shape(plain).to_json.gsub('lure_plain', 'X'), "step #{i} #{args}"
      end
      assert_equal ['sam_pc'], sessions.keys
      assert_equal 'lure_sam', sessions.dig('sam_pc', 'phish')
      assert_nil state.dig('seCaptures', 'lure_plain')
    end

    test 'the attempt cap holds for later sends to a landed target' do
      build
      send_lure('lure_plain')
      (LureSends::ATTEMPT_CAP - 1).times { send_lure('lure_plain') }
      assert_response :success
      send_lure('lure_plain')
      assert_response :too_many_requests
    end

    test 'a scenario with no networkHost anywhere refuses an attachment and replays a landing as before' do
      plain = scenario
      plain['social']['phishTargets'] = [target('lure_plain'), target('lure_bare_plain', extra: ASKS_ANY)]
      build_network_game({}, plain)
      send_lure('lure_plain')
      assert_response :unprocessable_entity
      assert_equal({ 'success' => false, 'refused' => true, 'reason' => 'bad_message' }, response.parsed_body)
      send_lure('lure_bare_plain', attachment: nil)
      body = send_lure('lure_bare_plain')
      assert_equal true, body['replay']
      assert_equal 1, state.dig('seLureSends', 'lure_bare_plain', 'attempts')
      assert_untaken
    end

    # ---- the ask, the missing attachment, the capture ------------------------

    test 'an ask that needs an attachment, sent with none, is a miss' do
      build
      %w[lure_sam lure_plain].each do |id|
        body = send_lure(id, attachment: nil)
        assert_equal [false, 'missed'], body.values_at('landed', 'reason'), id
      end
      assert_untaken
    end

    test 'another target\'s ask, or none where one is needed, is refused' do
      build
      [{ ask: 'ask_any' }, { ask: :none, attachment: 'kit_xls' }, { ask: :none, attachment: nil }].each do |args|
        send_lure('lure_sam', **args)
        assert_equal 'bad_message', response.parsed_body['reason'], args.inspect
      end
      assert_untaken
    end

    test 'a client claim of the server capture is refused' do
      build
      put game_path('sync_state'), params: { captures: [{ targetId: 'lure_noted', kind: 'foothold' }] }, as: :json
      assert_response :success, response.body
      assert_equal 'invalid', response.parsed_body.dig('capturesRefused', 'lure_noted')
      assert_nil state.dig('seCaptures', 'lure_noted')
      send_lure('lure_noted')
      assert_equal 'n', state.dig('seCaptures', 'lure_noted', 'note')
    end

    # ---- validator ---------------------------------------------------------

    def foothold_issues(mutate = nil)
      data = scenario
      t = data['social']['phishTargets'].first
      mutate&.call(data, t)
      ctx = Struct.new(:json, :social).new(data, data['social'])
      ValidateSocial::Mail.attachment_foothold(ctx, t, 'phishTargets[0]')
    end

    test 'validator: a good setting is clean' do
      assert_equal [], foothold_issues
    end

    test 'validator: unknown host, non-serverJudge target, no sendable attachment' do
      unknown = foothold_issues(->(_d, t) { t['foothold']['networkHost'] = 'nope_pc' })
      assert_equal 1, unknown.size, unknown.inspect
      assert_match(/is not a sign-in PC/, unknown.first)

      client = foothold_issues(->(_d, t) { t.delete('serverJudge') })
      assert_equal 1, client.size, client.inspect
      assert_match(/needs serverJudge/, client.first)

      none = foothold_issues(->(d, _t) { d['social']['mailClient']['payloadKit'].reject! { |k| %w[document spreadsheet].include?(k['kind']) } })
      assert_equal 1, none.size, none.inspect
      assert_match(/no attachment the server judge can pass/, none.first)

      wrong = foothold_issues(->(d, _t) { d['social']['mailClient']['payloadKit'].reject! { |k| k['kind'] == 'document' } })
      assert_equal 1, wrong.size, wrong.inspect
      assert_match(/needs an attachment of kind document/, wrong.first)
    end

    private

    def deep_find(node, &block)
      case node
      when Hash then return node if block.call(node)

        node.values.each { |v| (f = deep_find(v, &block)) && (return f) }
      when Array then node.each { |v| (f = deep_find(v, &block)) && (return f) }
      end
      nil
    end
  end
end
