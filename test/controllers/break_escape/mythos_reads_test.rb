# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/mythos_reads_scenario'

# Mythos reads mail it broke into (tmp/handover/hack1/ACCOUNTS_CONTRACT.md): POST /games/:id/mythos/read, through the
# real routes, on MythosReadsScenario.
module BreakEscape
  class MythosReadsTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include MissionRenderStub
    render_stub :mythos_clues_topic_render

    S = MythosReadsScenario
    C = MythosClueScenario
    HOST = S::HOST
    MAIL1 = S::MAIL1
    MAIL2 = S::MAIL2
    FEED1 = 'c_b_feed1'
    REFUSAL = '{"read":false,"facts":{}}'
    PER_REQUEST_HEADERS = %w[ETag X-Request-Id X-Runtime Set-Cookie].freeze

    setup do
      @player = break_escape_demo_users(:test_user)
      PlayerPreference.find_or_create_by!(player: @player) do |pref|
        pref.selected_sprite = 'female_hacker_hood_v2'
        pref.in_game_name = 'TestAgent'
      end
    end

    teardown { MythosClues.rng = nil }

    def game(**opts)
      S.create(break_escape_missions(:ceo_exfil), @player, **opts)
    end

    def read(game, message = nil, **source)
      source = { host: HOST } if source.empty?
      body = source.dup
      body[:message] = message if message
      post mythos_read_game_url(game), params: body, as: :json
      response
    end

    def answer(game, message = nil, **source)
      read(game, message, **source)
      assert_response :ok
      response.parsed_body
    end

    def feed(game)
      post mythos_clue_game_url(game), params: { person: C::PERSON, post: C::POSTS[FEED1] }, as: :json
      response
    end

    # The mail client's own sync of a seeded message's stub, as the page sends it.
    def mark(game, id, read:, box: 'bea')
      put sync_state_game_url(game),
          params: { mailState: { "mailboxes.#{box}.#{id}" => { id: id, seeded: true, read: read, gameTime: 0 } } }, as: :json
      assert_response :ok
    end

    def stored(game)
      game.reload.player_state.values_at('mythosReads', 'mythosClues')
    end

    def label(body, cell)
      body.dig('facts', "mythos_#{cell}", 'label')
    end

    def snap
      headers = response.headers.to_h.except(*PER_REQUEST_HEADERS).sort.to_h
      { 'status' => response.status, 'headers' => headers, 'body' => response.body }
    end

    def mask_entry_words(node)
      case node
      when Hash
        node.each_with_object({}) do |(k, v), out|
          if k.start_with?(MythosClues::ID_PREFIX) && v.is_a?(Hash) && v['hearsay'].is_a?(Hash)
            v = v.merge('label' => '*', 'text' => '*', 'hearsay' => v['hearsay'].merge('clue' => '*'))
          end
          out[k] = mask_entry_words(v)
        end
      when Array then node.map { |v| mask_entry_words(v) }
      else node
      end
    end

    def masked(snaps, game)
      snaps.transform_values do |s|
        body = s['body'].to_s.gsub(game.id.to_s, 'GAME')
        parsed = begin
          JSON.parse(body)
        rescue JSON::ParserError
          body
        end
        s.merge('body' => JSON.generate(mask_entry_words(parsed)))
      end
    end

    # --------------------------------------------------------------- the difference test (leak rule)
    # A feed read first (always right), then a mail read of two cells drawn by `rng`, through every surface.
    def play(rng)
      g = game
      out = {}
      MythosClues.rng = C::RIGHT
      feed(g)
      out['feed'] = snap
      read(g)
      out['quote'] = snap
      MythosClues.rng = rng
      read(g, 'm_bea_two')
      out['read'] = snap
      MythosClues.rng = C::FixedRng.new(0.5, 1)
      read(g, 'm_bea_two')
      out['replay'] = snap
      get scenario_game_url(g)
      out['bootstrap'] = snap
      put sync_state_game_url(g), params: { globalVariables: { "se_intel_mythos_#{MAIL1}" => true } }, as: :json
      out['sync'] = snap
      get scenario_game_url(g)
      out['bootstrap_after_sync'] = snap
      get found_mail_game_url(g)
      out['found_mail'] = snap
      post deduction_reach_game_url(g), params: {}, as: :json
      out['reach'] = snap
      post deduction_fact_game_url(g), params: { fact: 'c_a_motive', via: 'object', id: 'desk' }, as: :json
      out['fact'] = snap
      post deduction_fact_game_url(g), params: { fact: MAIL1, via: 'mail', id: '' }, as: :json
      out['hand_read'] = snap
      read(g, 'm_bea_two')
      out['replay_after_hand_read'] = snap
      read(g)
      out['quote_after'] = snap
      get scenario_game_url(g)
      out['bootstrap_after_fact'] = snap
      [g, out]
    end

    test 'a right and a wrong mail pick differ only in the entry label, text and named clue on every surface' do
      right_game, right = play(C::RIGHT)
      wrong_game, wrong = play(C::WRONG)

      [MAIL1, MAIL2].each do |cell|
        assert_equal true, right_game.reload.player_state.dig('mythosClues', 'picks', cell, 'right'), cell
        assert_equal false, wrong_game.reload.player_state.dig('mythosClues', 'picks', cell, 'right'), cell
      end
      assert_not_equal right['read']['body'], wrong['read']['body']
      assert_equal right['read']['body'].bytesize, wrong['read']['body'].bytesize
      right.each { |k, s| assert_includes [200, 204], s['status'], k }
      assert_equal true, JSON.parse(right['hand_read']['body'])['granted']
      assert_equal 3, JSON.parse(right['bootstrap']['body']).dig('social', 'intelFacts').keys.grep(/\Amythos_/).size

      a = masked(right, right_game)
      b = masked(wrong, wrong_game)
      assert_equal a.keys, b.keys
      a.each_key { |k| assert_equal a[k], b[k], "#{k} differs between a right and a wrong pick" }
    end

    # --------------------------------------------------------------- quote, read, replay
    test 'a quote lists the counted messages in order, charges and stores nothing' do
      g = game
      before = g.reload.player_state
      body = answer(g)
      assert_equal 'no-store', response.headers['Cache-Control']
      ids = %w[m_bea_clue m_bea_plain m_bea_two m_bea_feed]
      assert_equal({ 'count' => 4, 'cost' => 400, 'messages' => ids }, body)
      assert_equal before, g.reload.player_state
    end

    test 'nothing unread is a zero quote that stores nothing' do
      g = game
      %w[m_cal_clue m_cal_plain].each { |id| mark(g, id, read: true, box: 'cal') }
      before = g.reload.player_state
      assert_equal({ 'count' => 0, 'cost' => 0, 'messages' => [] }, answer(g, account: 'cal_found'))
      assert_equal before, g.reload.player_state
    end

    test 'a message with a clue and a plain one answer the same shape, apart from facts' do
      g = game
      clue = answer(g, 'm_bea_clue')
      plain = answer(g, 'm_bea_plain')
      assert_equal %w[read message charged facts], clue.keys
      assert_equal clue.keys, plain.keys
      assert_equal [true, 'm_bea_clue', true], clue.values_at('read', 'message', 'charged')
      assert_equal [true, 'm_bea_plain', true], plain.values_at('read', 'message', 'charged')
      assert_equal({}, plain['facts'])
      entry = clue['facts'].fetch("mythos_#{MAIL1}")
      assert_equal %w[label text subject source post hearsay], entry.keys
      assert_nil entry['post'] # a mail clue came from no feed post
      assert_equal "Mythos read Bea Lane's mail: had motive 9", entry['label']
      assert_equal({ 'suspect' => 'ded_b', 'clue' => 'clue_mailed_a', 'slot' => 'motive', 'source' => 'mythos' },
                   entry['hearsay'])
      assert_not_includes response.body, 'Private words'
    end

    test 'a message is charged once; a repeat replays the same bytes with charged false, also after the hand read' do
      g = game
      first = read(g, 'm_bea_clue').body
      second = read(g, 'm_bea_clue').body
      assert_equal first.sub('"charged":true', '"charged":false'), second
      assert_not_equal first, second
      assert_not_includes g.reload.deduction_earned_cells, MAIL1, 'a Mythos read earns nothing'
      assert_nil g.player_state['mailState'], 'and marks nothing read'
      post deduction_fact_game_url(g), params: { fact: MAIL1, via: 'mail', id: '' }, as: :json
      assert_equal true, response.parsed_body['granted'], 'the ordinary read earns the real cell'
      mark(g, 'm_bea_clue', read: true)
      assert_equal second, read(g, 'm_bea_clue').body
      assert_equal 1, g.reload.player_state.dig('mythosClues', 'count')
    end

    test 'one message granting two cells gives both, and stopping halfway leaves the rest unread and uncharged' do
      g = game
      assert_equal 4, answer(g)['count']
      body = answer(g, 'm_bea_two')
      assert_equal ["mythos_#{MAIL1}", "mythos_#{MAIL2}"], body['facts'].keys
      assert_equal 2, g.reload.player_state.dig('mythosClues', 'count')
      assert_equal({ 'm_bea_two' => [MAIL1, MAIL2] }, g.player_state.dig('mythosReads', 'read'))
      assert_nil g.player_state['mailState']
      again = answer(g)
      assert_equal %w[m_bea_clue m_bea_plain m_bea_feed], again['messages']
      assert_equal 300, again['cost']
      assert_equal true, answer(g, 'm_bea_clue')['charged']
    end

    test 'more than eight unread: a quote offers eight and a later one the rest' do
      data = S.scenario
      extra = (1..6).map { |i| S.message("m_bea_x#{i}", 'bea') }
      data['social']['mailClient']['seededMessages'].concat(extra)
      g = game(scenario: data)
      first = answer(g)
      assert_equal 8, first['count']
      assert_equal 800, first['cost']
      first['messages'].each { |id| assert_equal true, answer(g, id)['charged'], id }
      rest = answer(g)
      assert_equal %w[m_bea_x5 m_bea_x6], rest['messages']
      assert_equal 200, rest['cost']
    end

    test 'sent mail is never quoted or read, and deliverAt mail only once the saved mail state holds it' do
      g = game
      assert_not_includes answer(g)['messages'], 'm_bea_sent'
      assert_equal REFUSAL, read(g, 'm_bea_sent').body
      assert_not_includes answer(g)['messages'], 'm_bea_later'
      assert_equal REFUSAL, read(g, 'm_bea_later').body
      mark(g, 'm_bea_later', read: false)
      assert_includes answer(g)['messages'], 'm_bea_later'
      assert_equal ["mythos_#{MAIL2}"], answer(g, 'm_bea_later')['facts'].keys
    end

    test 'the synced read flag wins over the authored one' do
      g = game
      mark(g, 'm_bea_seen', read: false)
      mark(g, 'm_bea_plain', read: true)
      messages = answer(g)['messages']
      assert_includes messages, 'm_bea_seen'
      assert_not_includes messages, 'm_bea_plain'
    end

    # --------------------------------------------------------------- the shared pick
    test 'the first clue of a game is right whether a mail or a feed gives it, and the next may be wrong' do
      mail_first = game
      MythosClues.rng = C::WRONG
      answer(mail_first, 'm_bea_clue')
      assert_equal true, mail_first.reload.player_state.dig('mythosClues', 'picks', MAIL1, 'right')
      feed(mail_first)
      assert_equal false, mail_first.reload.player_state.dig('mythosClues', 'picks', FEED1, 'right')

      feed_first = game
      feed(feed_first)
      assert_equal true, feed_first.reload.player_state.dig('mythosClues', 'picks', FEED1, 'right')
      answer(feed_first, 'm_bea_clue')
      assert_equal false, feed_first.reload.player_state.dig('mythosClues', 'picks', MAIL1, 'right')
      [mail_first, feed_first].each { |g| assert_equal 2, g.reload.player_state.dig('mythosClues', 'count') }
    end

    test 'a cell picked from a feed or a mail is not picked again: the other replays the stored wording' do
      MythosClues.rng = C::RIGHT
      feed_first = game
      fed = feed(feed_first).parsed_body
      MythosClues.rng = C::WRONG
      mailed = answer(feed_first, 'm_bea_feed')
      assert_equal fed['facts'], mailed['facts']
      assert_equal true, mailed['charged']

      MythosClues.rng = C::RIGHT
      mail_first = game
      mailed = answer(mail_first, 'm_bea_feed')
      assert_equal "Mythos read Bea Lane's mail: had motive 1", label(mailed, FEED1)
      MythosClues.rng = C::WRONG
      assert_equal mailed['facts'], feed(mail_first).parsed_body['facts']
      [feed_first, mail_first].each { |g| assert_equal 1, g.reload.player_state.dig('mythosClues', 'count') }
    end

    test 'an earned or faded cell, or one with no open mail route, is not picked; the message is still charged' do
      faded = { 'globalVariables' => { "#{DeductionCase::FADE_PREFIX}#{MAIL1}" => true } }
      earned = { 'deduction' => { 'v' => 1, 'earned' => [MAIL1] } }
      closed = S.scenario
      closed['social']['intelFacts'][MAIL1]['deduction']['routes'] = [{ 'via' => 'object', 'id' => 'desk' }]
      [game(state: faded), game(state: earned), game(scenario: closed)].each do |g|
        body = answer(g, 'm_bea_clue')
        assert_equal [true, true, {}], body.values_at('read', 'charged', 'facts')
        assert_nil g.reload.player_state['mythosClues']
      end
    end

    # --------------------------------------------------------------- who may read what
    test 'people side: an opened found account, naming whose mail it was' do
      g = game
      assert_equal({ 'count' => 2, 'cost' => 200, 'messages' => %w[m_cal_clue m_cal_plain] },
                   answer(g, account: 'cal_found'))
      MythosClues.rng = C::RIGHT
      assert_equal "Mythos read Cal Moss's mail, about Bea Lane: had motive 9",
                   label(answer(g, 'm_cal_clue', account: 'cal_found'), MAIL1)
      assert_equal %w[m_fay], answer(g, account: 'fay_found')['messages']
      assert_equal "Mythos read Fay at Work's mail, about Bea Lane: had means 9",
                   label(answer(g, 'm_fay', account: 'fay_found'), MAIL2)
    end

    test 'a clue line names its column when the mission gives that column a heading' do
      data = S.scenario
      data['social']['deduction']['slots'] = [{ 'id' => 'motive', 'label' => 'Why they did it' }]
      g = game(scenario: data)
      MythosClues.rng = C::RIGHT
      assert_equal "Mythos read Cal Moss's mail, about Bea Lane. Why they did it: had motive 9",
                   label(answer(g, 'm_cal_clue', account: 'cal_found'), MAIL1)
      g = game(scenario: data)
      MythosClues.rng = C::WRONG
      wrong = label(answer(g, 'm_cal_clue', account: 'cal_found'), MAIL1)
      assert_match(/\AMythos read Cal Moss's mail, about Bea Lane\. Why they did it: had motive \d\z/, wrong, 'a wrong clue reads the same way')
    end

    test 'people side: the opened account is enough, with its mail program out of reach or nowhere at all' do
      g = game
      assert_equal %w[m_dee], answer(g, account: 'dee_found')['messages'], 'terminal in a room not reached'
      assert_equal %w[m_eve], answer(g, account: 'eve_found')['messages'], 'terminal in a shut safe'
      g.player_state['inventory'] = [] # creation seeds the start items, so the laptop is taken away afterwards
      g.save!
      assert_equal %w[m_fay], answer(g, account: 'fay_found')['messages'], 'laptop not held'
      data = S.scenario
      data['rooms']['office']['objects'].reject! { |o| o['id'] == 'far_mail' }
      bare = game(scenario: data)
      assert_equal %w[m_dee], answer(bare, account: 'dee_found')['messages'], 'listed on no device'
      assert_equal true, answer(bare, 'm_dee', account: 'dee_found')['charged']
      shut = game(state: { 'globalVariables' => { 'acct_dee' => false, 'acct_eve' => false } })
      %w[dee_found eve_found].each { |id| assert_equal REFUSAL, read(shut, account: id).body, "#{id} not opened" }
    end

    test 'people side: a found account with no unlockedBy global was never broken into, so it is refused' do
      data = S.scenario
      acct = data['social']['mailClient']['accounts'].find { |a| a['id'] == 'cal_found' }
      [nil, '', true].each do |gate|
        acct['unlockedBy'] = gate
        g = game(scenario: data)
        assert_equal REFUSAL, read(g, account: 'cal_found').body, gate.inspect
        assert_equal REFUSAL, read(g, 'm_cal_clue', account: 'cal_found').body, gate.inspect
      end
    end

    test 'a clue in an opened account is noted though no room with its mail program was ever entered' do
      data = S.scenario
      data['social']['mailClient']['seededMessages'] << S.message('m_dee_clue', 'dee', [MAIL1])
      g = game(scenario: data)
      MythosClues.rng = C::RIGHT
      assert_includes label(answer(g, 'm_dee_clue', account: 'dee_found'), MAIL1), 'had motive 9'
    end

    test 'machines side: a sign-in PC with mythosReads reads that mailbox, only while its account is usable' do
      assert_equal 4, answer(game, host: S::BOX_PC)['count']
      data = S.scenario
      plain = data['rooms']['lobby']['objects'].find { |o| o['id'] == S::BOX_PC }
      plain['mythosReads'] = 'cal'
      assert_equal %w[m_cal_clue m_cal_plain], answer(game(scenario: data), host: S::BOX_PC)['messages']
      locked = game(scenario: data, state: { 'globalVariables' => { 'acct_cal' => false } })
      assert_equal REFUSAL, read(locked, host: S::BOX_PC).body
    end

    test 'every refusal is the same bytes, quote or read' do
      answers = {}
      add = lambda do |why, g, message: nil, **source|
        answers[why] = read(g, message, **source).body
        assert_response :ok, why
        assert_equal 'no-store', response.headers['Cache-Control'], why
      end
      add.call('no session', game(state: { 'sessions' => {} }))
      add.call('no session, read', game(state: { 'sessions' => {} }), message: 'm_bea_clue')
      add.call('locked session', game(state: { 'sessions' => { HOST => S::SESSION[HOST].merge('locked' => true) } }))
      add.call('unknown host', game, host: 'nowhere')
      add.call('host that is no sign-in PC', game(state: { 'sessions' => { 'desk' => S::SESSION[HOST] } }), host: 'desk')
      add.call('unknown account', game, account: 'nobody')
      add.call('given account', game, account: 'bea_work')
      add.call('account not yet found', game(state: { 'globalVariables' => { 'acct_cal' => false } }), account: 'cal_found')
      add.call('unknown message', game, message: 'm_none')
      add.call('message of another mailbox', game, message: 'm_cal_clue')
      since = game
      assert_includes answer(since)['messages'], 'm_bea_clue'
      mark(since, 'm_bea_clue', read: true)
      add.call('read by the player since the quote', since, message: 'm_bea_clue')
      elsewhere = game
      answer(elsewhere, 'm_bea_clue')
      add.call('read by Mythos, asked of another source', elsewhere, message: 'm_bea_clue', account: 'cal_found')
      answers.each { |why, body| assert_equal REFUSAL, body, why }
    end

    test 'roles: a machines-only role reads hosts only and a people-only role accounts only' do
      data = S.scenario
      data['playerRoles'] = [{ 'id' => 'hacker', 'assistantUses' => ['machines'] },
                             { 'id' => 'talker', 'assistantUses' => ['people'] }, { 'id' => 'anyone' }]
      { 'hacker' => [true, false], 'talker' => [false, true], 'anyone' => [true, true] }.each do |role, (host, account)|
        g = game(scenario: data, state: { 'playerRole' => role })
        assert_equal host, read(g, host: HOST).body != REFUSAL, "#{role} host"
        assert_equal account, read(g, account: 'cal_found').body != REFUSAL, "#{role} account"
        assert_equal host, read(g, 'm_bea_clue', host: HOST).body != REFUSAL, "#{role} host read"
        assert_equal account, read(g, 'm_cal_clue', account: 'cal_found').body != REFUSAL, "#{role} account read"
      end
    end

    # --------------------------------------------------------------- 400, 404, another run
    test 'bad shapes are 400' do
      g = game
      [{}, { host: HOST, account: 'cal_found' }, { host: 7 }, { host: '' }, { account: 'x' * 201 },
       { host: HOST, message: 5 }, { host: HOST, message: 'x' * 201 }].each do |body|
        post mythos_read_game_url(g), params: body, as: :json
        assert_response :bad_request, body.inspect
        assert_equal({ 'error' => 'bad request' }, response.parsed_body)
      end
    end

    test 'a mission without people, or without a case, is 404 whatever is asked' do
      no_case = S.scenario
      no_case['social'].delete('deduction')
      [game(scenario: S.scenario(people: false)), game(scenario: no_case)].each do |g|
        [{ host: HOST }, { host: HOST, message: 'm_bea_clue' }, { account: 'nobody' }, {}].each do |body|
          post mythos_read_game_url(g), params: body, as: :json
          assert_response :not_found, body.inspect
          assert_equal({ 'error' => 'not found' }, response.parsed_body)
        end
        assert_nil g.reload.player_state['mythosReads']
      end
    end

    # The same answer as mythos/clue and mythos/hint give a page from another run: 410.
    test 'a request from another run is refused and stores nothing' do
      g = game
      post mythos_read_game_url(g), params: { host: HOST, message: 'm_bea_clue', runId: 'not-this-run' }, as: :json
      assert_response :gone
      assert_equal [nil, nil], stored(g)
    end

    # --------------------------------------------------------------- the stored record
    test 'the read record is never in the bootstrap and a sync cannot write it' do
      g = game
      answer(g, 'm_bea_clue')
      before = stored(g)
      get scenario_game_url(g)
      assert_not_includes response.body, '"right"'
      assert_not_includes response.body, 'mythosReads'
      assert_not_includes response.body, 'mythosClues'
      get game_url(g)
      assert_not_includes response.body, 'mythosClues'
      put sync_state_game_url(g), params: { mythosReads: { 'read' => {} }, mythosClues: { 'picks' => {} },
                                            globalVariables: { 'later_mail' => true } }, as: :json
      assert_response :ok
      assert_equal before, stored(g)
    end

    test 'a mission without people gives the same page data with or without planted Mythos records' do
      g = game(scenario: S.scenario(people: false))
      bodies = lambda do
        get scenario_game_url(g)
        assert_response :ok
        a = response.body
        get found_mail_game_url(g)
        assert_response :ok
        [a, response.body]
      end
      clean = bodies.call
      g.reload.player_state['mythosReads'] = { 'read' => { 'm_bea_clue' => [MAIL1] } }
      g.player_state['mythosClues'] = { 'count' => 1, 'picks' => { MAIL1 => { 'right' => false, 'clue' => 'clue_motive_x',
                                                                           'person' => 'ded_b', 'via' => 'mail' } } }
      g.save!
      assert_equal clean, bodies.call
    end

    # --------------------------------------------------------------- review 1 (ACCOUNTS_REVIEW1.md)
    def lobby_pc(data, id = HOST)
      data['rooms']['lobby']['objects'].find { |o| o['id'] == id }
    end

    test 'mythosReads never reaches the page: room data and the bootstrap leave it out' do
      g = game
      get room_game_url(g, room_id: 'lobby')
      assert_response :ok
      assert_includes response.body, S::BOX_PC
      assert_not_includes response.body, 'mythosReads'
      get scenario_game_url(g)
      assert_not_includes response.body, 'mythosReads'
      assert_equal 4, answer(g, host: S::BOX_PC)['count'], 'the server still reads it'
    end

    test 'the page gets a sign-in PC without its mailbox, and the quote tells it only with a live session' do
      pc_on_page = lambda do |g|
        get room_game_url(g, room_id: 'lobby')
        assert_response :ok
        found = nil
        walk = lambda do |node|
          case node
          when Hash
            found = node if node['id'] == HOST && node['type'] == 'pc'
            node.each_value { |v| walk.call(v) }
          when Array then node.each { |v| walk.call(v) }
          end
        end
        walk.call(response.parsed_body)
        found
      end
      [game, game(state: { 'sessions' => {} })].each do |g|
        sent = pc_on_page.call(g)
        assert_not_nil sent
        assert_not sent.key?('contents'), 'the contents stay on the server, session or not'
        assert_not sent.key?('mythosReads')
        assert_equal true, sent['hasContents']
      end
      assert_equal %w[cost count messages], answer(game).keys.sort
      assert_equal REFUSAL, read(game(state: { 'sessions' => {} })).body
    end

    test 'two accounts on one PC: each message names the owner of the mailbox it sits in' do
      data = S.scenario
      lobby_pc(data)['contents'] = [S.terminal('bea_mail', %w[bea_work cal_found])]
      g = game(scenario: data)
      assert_equal %w[m_bea_clue m_bea_plain m_bea_two m_bea_feed m_cal_clue m_cal_plain], answer(g)['messages']
      MythosClues.rng = C::RIGHT
      assert_equal "Mythos read Cal Moss's mail, about Bea Lane: had motive 9", label(answer(g, 'm_cal_clue'), MAIL1)
      assert_equal 'cal_found', g.reload.player_state.dig('mythosClues', 'picks', MAIL1, 'account')
      assert_equal "Mythos read Bea Lane's mail: had means 9", label(answer(g, 'm_bea_two'), MAIL2)
      assert_equal 'bea_work', g.reload.player_state.dig('mythosClues', 'picks', MAIL2, 'account')
    end

    test 'a created account counts only once made with a chosen createMenu entry, and names its own mailbox' do
      data = S.scenario
      data['social']['mailClient']['accounts'] << {
        'id' => 'newa', 'kind' => 'created', 'mailbox' => 'newbox', 'person' => 'p_cal',
        'createMenu' => [{ 'id' => 'c1', 'address' => 'n@x.example', 'displayName' => 'N' }]
      }
      data['social']['mailClient']['seededMessages'] << S.message('m_new', 'newbox', [MAIL2])
      lobby_pc(data)['contents'] = [S.terminal('bea_mail', %w[bea_work newa])]
      quote = lambda do |globals|
        answer(game(scenario: data, state: { 'globalVariables' => data['globalVariables'].merge(globals) }))['messages']
      end
      assert_not_includes quote.call({}), 'm_new'
      assert_not_includes quote.call('acct_newa' => true), 'm_new', 'made, but no entry chosen'
      assert_not_includes quote.call('acct_newa' => true, 'acct_newa_choice' => 'nope'), 'm_new'
      assert_includes quote.call('acct_newa' => true, 'acct_newa_choice' => 'c1'), 'm_new'
      g = game(scenario: data, state: { 'globalVariables' => data['globalVariables'].merge('acct_newa' => true,
                                                                                            'acct_newa_choice' => 'c1') })
      MythosClues.rng = C::RIGHT
      assert_equal "Mythos read Cal Moss's mail, about Bea Lane: had means 9", label(answer(g, 'm_new'), MAIL2)
      assert_equal 'newa', g.reload.player_state.dig('mythosClues', 'picks', MAIL2, 'account')
    end

    test 'host side: a mail app inside a sign-in PC gives its accounts, each message named by its own owner' do
      data = S.scenario
      lobby_pc(data)['contents'] = [{ 'id' => 'pc_mail', 'type' => 'notes', 'name' => 'Mail', 'laptopApp' => { 'kind' => 'mail' },
                                      'minigameData' => { 'accountIds' => %w[bea_work cal_found] } }]
      g = game(scenario: data)
      assert_equal %w[m_bea_clue m_bea_plain m_bea_two m_bea_feed m_cal_clue m_cal_plain], answer(g)['messages']
      MythosClues.rng = C::RIGHT
      assert_equal "Mythos read Cal Moss's mail, about Bea Lane: had motive 9", label(answer(g, 'm_cal_clue'), MAIL1)
    end

    test 'a quote at the read cap offers nothing, and an odd stored mailState is passed over' do
      g = game(state: { 'mythosReads' => { 'read' => (1..MythosReads::MAX_READS).to_h { |i| ["fake_#{i}", []] } } })
      assert_equal({ 'count' => 0, 'cost' => 0, 'messages' => [] }, answer(g))
      ['x', [1], nil].each do |odd|
        assert_equal 4, answer(game(state: { 'mailState' => odd }))['count']
      end
    end

    # A made account with no person, named from the entry chosen: the name as stored, or the id without one.
    def created_label(entry)
      data = S.scenario
      data['social']['mailClient']['accounts'] << { 'id' => 'newa', 'kind' => 'created', 'mailbox' => 'newbox',
                                                    'createMenu' => [{ 'id' => 'c1', 'address' => 'n@x.example' }.merge(entry)] }
      data['social']['mailClient']['seededMessages'] << S.message('m_new', 'newbox', [MAIL2])
      lobby_pc(data)['contents'] = [S.terminal('bea_mail', %w[newa])]
      globals = data['globalVariables'].merge('acct_newa' => true, 'acct_newa_choice' => 'c1')
      MythosClues.rng = C::RIGHT
      label(answer(game(scenario: data, state: { 'globalVariables' => globals }), 'm_new'), MAIL2)
    end

    test 'a created account with no person is named by the chosen displayName, else its id, as plain data' do
      assert_equal "Mythos read Nat New's mail, about Bea Lane: had means 9", created_label('displayName' => 'Nat New')
      assert_equal "Mythos read newa's mail, about Bea Lane: had means 9", created_label({})
      assert_equal "Mythos read <b>Nat</b> & co's mail, about Bea Lane: had means 9",
                   created_label('displayName' => '<b>Nat</b> & co')
    end

    # --------------------------------------------------------------- a topic case (M1's relic fixture, seed 14)
    TOPIC_SEED = 14
    TOPIC_SUSPECT = 's2'

    # A topic-case game where a found account of `suspect`'s holds one message granting `cell` by mail (by default s2's
    # feed cell, which is in sight).
    def topic_mail_game(suspect: TOPIC_SUSPECT, cell: C.topic_cell(suspect), seed: TOPIC_SEED, no_post: nil)
      Thread.current[:mythos_clues_topic_render] = C.topic_scenario(TopicCluesTest.new('relic').relic_data, people: true)
      g = DeductionDeal.stub(:new_seed, seed) { Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player) }
      data = g.scenario_data
      data['social']['intelFacts'][cell]['deduction']['routes'] << { 'via' => 'mail' }
      data['social']['deduction']['topicClues']['postTexts'].delete(no_post) if no_post
      data['social']['mailClient'] = {
        'accounts' => [{ 'id' => 'xf', 'kind' => 'found', 'unlockedBy' => 'acct_xf', 'mailbox' => 'xb',
                         'address' => 'x@x.example', 'person' => suspect }],
        'seededMessages' => [S.message('m_x', 'xb', [cell])]
      }
      data['rooms']['lobby']['objects'] << S.terminal('xt', ['xf'])
      g.scenario_data = data
      g.player_state['globalVariables'] = (g.player_state['globalVariables'] || {}).merge('acct_xf' => true)
      g.player_state['inventory'] = [C.held_laptop]
      g.save!
      g
    end

    # The first clue from s1's feed (right), then the mail read of the cell drawn by `rng`: [body, stored pick, game].
    def topic_mail_read(rng, suspect: TOPIC_SUSPECT, cell: C.topic_cell(suspect), seed: TOPIC_SEED, no_post: nil)
      g = topic_mail_game(suspect: suspect, cell: cell, seed: seed, no_post: no_post)
      MythosClues.rng = C::RIGHT
      post mythos_clue_game_url(g), params: { person: 's1', post: C.topic_post('s1') }, as: :json
      assert_response :ok
      MythosClues.rng = rng
      read(g, 'm_x', account: 'xf')
      assert_response :ok
      [response.body, g.reload.player_state.dig('mythosClues', 'picks', cell), g]
    ensure
      Thread.current[:mythos_clues_topic_render] = nil
    end

    test 'topic case: a mail note may be wrong, drawn from the slot less hidden clues, in the same shape as a right one' do
      right_body, right_pick, g = topic_mail_read(C::RIGHT)
      assert_equal true, right_pick['right']
      own = TopicClues.dealt(g.scenario_data)['tiles'][TOPIC_SUSPECT]['belongings']
      hidden = TopicClues.config(g.scenario_data)['clues'].select { |_, c| c.is_a?(Hash) && c['hidden'] == true }.keys
      assert_equal ['pendant'], hidden
      slot = g.scenario_data['social']['deduction']['clues'].select { |_, c| c['slot'] == 'belongings' }.keys
      expected = (slot - own - hidden).sort
      assert expected.length > 1, 'the fixture no longer leaves a pool to draw from'

      named = (0..slot.length).map do |i|
        body, pick, = topic_mail_read(C::FixedRng.new(0.99, i))
        assert_equal false, pick['right']
        assert_equal 'mail', pick['via']
        assert_equal mask_entry_words(JSON.parse(right_body)), mask_entry_words(JSON.parse(body))
        assert_equal JSON.parse(right_body)['facts'].values.first.keys, JSON.parse(body)['facts'].values.first.keys
        pick['clue']
      end
      assert_equal expected, named.uniq.sort
    end

    # The clues wrong mail notes name over every draw, and the game.
    def topic_wrong_names(suspect:, cell:, seed:, no_post: nil)
      game = nil
      names = (0..14).map do |i|
        _, pick, game = topic_mail_read(C::FixedRng.new(0.99, i), suspect: suspect, cell: cell, seed: seed, no_post: no_post)
        assert_equal false, pick['right']
        pick['clue']
      end
      [names.uniq, game]
    end

    # Seed 1 deals the pendant to s5's belongings_1, out of sight. It is the right clue there, so s5's wrong notes never
    # name it; a wrong note on another suspect's out-of-sight cell may, so a note naming it is not always true. Every other
    # belongings cell here is a reader's or a post's, so s4's post block is taken away to put its cell out of sight.
    test 'topic case: a wrong mail note for a cell out of sight may name the hidden clue' do
      _, right, = topic_mail_read(C::RIGHT, suspect: 's5', cell: 'tc_s5_belongings_1', seed: 1)
      assert_equal 'pendant', right['clue'], 'seed 1 no longer deals the hidden clue to this cell'
      own, = topic_wrong_names(suspect: 's5', cell: 'tc_s5_belongings_1', seed: 1)
      assert_not_includes own, 'pendant'
      names, g = topic_wrong_names(suspect: 's4', cell: 'tc_s4_belongings_1', seed: 1, no_post: C.topic_post('s4'))
      assert_not TopicClues.in_sight?(TopicClues.model(g.scenario_data), 's4', 'belongings', 1)
      assert_includes names, 'pendant'
    end

    test 'topic case: a wrong mail note for a cell a reader lists never names the hidden clue' do
      names, g = topic_wrong_names(suspect: 's4', cell: 'tc_s4_belongings_0', seed: 1)
      assert TopicClues.in_sight?(TopicClues.model(g.scenario_data), 's4', 'belongings', 0)
      assert_not_includes TopicClues.dealt(g.scenario_data)['tiles']['s4']['belongings'], 'pendant'
      assert_not_empty names
      assert_not_includes names, 'pendant'
    end
  end
end
