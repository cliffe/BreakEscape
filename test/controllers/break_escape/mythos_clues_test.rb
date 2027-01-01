# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/mission_render_stub'
require_relative '../../lib/break_escape/topic_clues_test'
require_relative '../../support/deduction_case_scenario'
require_relative '../../support/mythos_clue_scenario'

# Mythos clues as hearsay (tmp/handover/hack1/HEARSAY_CONTRACT.md): POST /games/:id/mythos/clue, through the real
# routes, on MythosClueScenario.
module BreakEscape
  class MythosCluesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers
    include MissionRenderStub
    render_stub :mythos_clues_topic_render

    S = MythosClueScenario
    FEED1 = 'c_b_feed1'
    FEED2 = 'c_b_feed2'
    # Headers that differ between any two requests, whatever they answer.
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

    def clue(game, cell, launcher: nil, person: S::PERSON)
      body = { person: person, post: S::POSTS.fetch(cell, cell) }
      body[:launcher] = launcher if launcher
      post mythos_clue_game_url(game), params: body, as: :json
      response
    end

    def snap
      headers = response.headers.to_h.except(*PER_REQUEST_HEADERS).sort.to_h
      { 'status' => response.status, 'headers' => headers, 'body' => response.body }
    end

    # The words the player reads and their stance: the only part of a Mythos entry allowed to differ.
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

    # One game, played through every surface the contract names, with the second pick drawn by `rng`.
    def play(rng)
      g = game
      out = {}
      MythosClues.rng = S::RIGHT
      clue(g, FEED1)
      out['first'] = snap
      MythosClues.rng = rng
      clue(g, FEED2)
      out['second'] = snap
      MythosClues.rng = S::FixedRng.new(0.5, 1) # a replay never draws again
      clue(g, FEED2)
      out['replay'] = snap
      get scenario_game_url(g)
      out['bootstrap'] = snap
      put sync_state_game_url(g), params: { globalVariables: { "se_intel_mythos_#{FEED2}" => true } }, as: :json
      out['sync'] = snap
      get scenario_game_url(g)
      out['bootstrap_after_sync'] = snap
      get osint_texts_game_url(g), params: { launcher: 'ws' }
      out['osint_texts'] = snap
      post deduction_reach_game_url(g), params: {}, as: :json
      out['reach'] = snap
      post deduction_fact_game_url(g), params: { fact: 'c_a_motive', via: 'object', id: 'desk' }, as: :json
      out['fact'] = snap
      get scenario_game_url(g)
      out['bootstrap_after_fact'] = snap
      [g, out]
    end

    # --------------------------------------------------------------- the difference test (leak rule)
    test 'a right and a wrong pick differ only in the entry label, text and named clue on every surface before the reveal' do
      right_game, right = play(S::RIGHT)
      wrong_game, wrong = play(S::WRONG)

      # The draws did what they were set to: the second pick is right in one game and wrong in the other.
      assert_equal true, right_game.reload.player_state.dig('mythosClues', 'picks', FEED2, 'right')
      assert_equal false, wrong_game.reload.player_state.dig('mythosClues', 'picks', FEED2, 'right')
      # ...and the unmasked answers do differ, so the mask is what makes them equal.
      assert_not_equal right['second']['body'], wrong['second']['body']
      assert_equal right['second']['body'].bytesize, wrong['second']['body'].bytesize

      # Every surface answered, and the reloads carry the entries.
      right.each { |k, s| assert_includes [200, 204], s['status'], k }
      %w[bootstrap bootstrap_after_sync bootstrap_after_fact].each do |k|
        assert_equal 2, JSON.parse(right[k]['body']).dig('social', 'intelFacts').keys.grep(/\Amythos_/).size, k
      end
      assert_equal true, JSON.parse(right['fact']['body'])['granted']

      a = masked(right, right_game)
      b = masked(wrong, wrong_game)
      assert_equal a.keys, b.keys
      a.each_key { |k| assert_equal a[k], b[k], "#{k} differs between a right and a wrong pick" }
    end

    test 'the clue route answers no-store JSON and the granted entry has the contract keys in order' do
      g = game
      clue(g, FEED1)
      assert_response :ok
      assert_equal 'no-store', response.headers['Cache-Control']
      body = JSON.parse(response.body)
      assert_equal %w[granted facts], body.keys
      entry = body['facts'].fetch("mythos_#{FEED1}")
      assert_equal %w[label text subject source post hearsay], entry.keys
      assert_equal 'Mythos read Bea Lane\'s feed: had motive 1', entry['label']
      assert_equal "#{entry['label']}.", entry['text']
      assert_equal({ 'suspect' => 'ded_b', 'clue' => 'clue_feed_a', 'slot' => 'motive', 'source' => 'mythos' }, entry['hearsay'])
      assert_equal S::POSTS.fetch(FEED1), entry['post']
      assert_not entry.key?('deduction')
      assert_not_includes response.body, 'Post one words'
    end

    # --------------------------------------------------------------- launchers
    test 'launchers: a reached workstation or an osint app on a held laptop that lists the site; nothing else' do
      { 'ws' => true, 'laptop_app_my_osint' => true, 'ws_other' => false, 'ws_far' => false, 'laptop_app_desk_osint' => false,
        'laptop_app_' => false, 'laptop_app_nope' => false, 'desk' => false, 'nowhere' => false }.each do |launcher, ok|
        g = game
        clue(g, FEED1, launcher: launcher)
        assert_response :ok
        assert_equal ok, JSON.parse(response.body)['granted'], launcher
      end
    end

    test 'launchers: the held laptop counts only while the player holds it' do
      g = with_inventory(game, [])
      clue(g, FEED1, launcher: 'laptop_app_my_osint')
      assert_equal false, JSON.parse(response.body)['granted']
      forged = S.held_laptop.merge(ItemIdentity::CLIENT_ADDED_MARKER => true)
      g = with_inventory(game, [forged])
      clue(g, FEED1, launcher: 'laptop_app_my_osint')
      assert_equal false, JSON.parse(response.body)['granted'], 'a client-added copy is not held'
      g = with_inventory(game, [])
      clue(g, FEED1)
      assert_equal true, JSON.parse(response.body)['granted'], 'no launcher: the reached workstation'
    end

    # The stored inventory, set after create (creation seeds the start items).
    def with_inventory(game, items)
      game.player_state['inventory'] = items
      game.save!
      game
    end

    # --------------------------------------------------------------- refusals and shapes
    test 'every refusal is the same bytes: no cell, unknown person or post, unreachable, closed, faded and already earned' do
      answers = {}
      answers['plain post'] = clue(game, S::PLAIN_POST).body
      answers['unknown post'] = clue(game, 'nope').body
      answers['unknown person'] = clue(game, FEED1, person: 'nobody').body
      answers['unreached launcher'] = clue(game, FEED1, launcher: 'ws_far').body
      answers['closed route'] = clue(game(state: { 'globalVariables' => { 'feed_gone' => true } }), FEED2).body
      answers['faded'] = clue(game(state: { 'globalVariables' => { "#{DeductionCase::FADE_PREFIX}#{FEED1}" => true } }), FEED1).body
      answers['earned'] = clue(game(state: { 'deduction' => { 'v' => 1, 'earned' => [FEED1] } }), FEED1).body
      answers['hidden profile'] = begin
        g = game
        g.scenario_data['social']['osint']['sites'][0]['profiles'][0]['showIf'] = 'bea_public'
        g.save!
        clue(g, FEED1).body
      end
      answers['profile taken down'] = hidden_clue { |profile| profile['hideIf'] = 'bea_gone' }
      answers['post taken down'] = hidden_clue { |profile| clue_post(profile)['hideIf'] = %w[bea_gone] }
      answers.each { |why, body| assert_equal '{"granted":false,"facts":{}}', body, why }
    end

    test 'a hideIf that does not hold leaves the post readable: unset, or a list with one name unset' do
      ['bea_later', %w[bea_gone bea_later], []].each do |names|
        body = hidden_clue { |profile| clue_post(profile)['hideIf'] = names }
        assert JSON.parse(body)['granted'], names.inspect
      end
    end

    # The answer for FEED1 with Bea's profile changed by the block and the global bea_gone set
    def hidden_clue
      g = game(state: { 'globalVariables' => { 'bea_gone' => true } })
      yield g.scenario_data['social']['osint']['sites'][0]['profiles'][0]
      g.save!
      clue(g, FEED1).body
    end

    def clue_post(profile)
      (Array(profile['posts']) + Array(profile['blocks'])).find { |b| b.is_a?(Hash) && b['id'] == S::POSTS.fetch(FEED1) }
    end

    test 'bad shapes are 400; a mission without people, or without a case, is 404 whatever the post' do
      g = game
      [{}, { person: S::PERSON }, { person: 7, post: 'x' }, { person: S::PERSON, post: 'x' * 201 },
       { person: S::PERSON, post: 'x', launcher: 5 }].each do |body|
        post mythos_clue_game_url(g), params: body, as: :json
        assert_response :bad_request
        assert_equal({ 'error' => 'bad request' }, response.parsed_body)
      end
      off = game(people: false)
      [FEED1, S::PLAIN_POST, 'nope'].each do |p|
        clue(off, p)
        assert_response :not_found
        assert_equal({ 'error' => 'not found' }, response.parsed_body)
      end
      no_case = game
      no_case.scenario_data['social'].delete('deduction')
      no_case.save!
      clue(no_case, FEED1)
      assert_response :not_found
    end

    # --------------------------------------------------------------- replay, bootstrap, sync, reveal
    test 'a repeat call replays the stored pick byte for byte, also after the real cell is earned' do
      g = game
      MythosClues.rng = S::RIGHT
      first = clue(g, FEED1).body
      MythosClues.rng = S::WRONG
      wrong = clue(g, FEED2).body
      assert_equal first, clue(g, FEED1).body
      post deduction_fact_game_url(g), params: { fact: FEED2, via: 'osint', id: '' }, as: :json
      assert_equal true, response.parsed_body['granted'], 'the ordinary read earns the real cell'
      MythosClues.rng = S::RIGHT
      assert_equal wrong, clue(g, FEED2).body
      assert_equal 2, g.reload.player_state.dig('mythosClues', 'count')
    end

    test 'the bootstrap carries the entries but never the pick record, and a sync cannot write it' do
      g = game
      MythosClues.rng = S::RIGHT
      clue(g, FEED1)
      stored = g.reload.player_state['mythosClues'].deep_dup
      get scenario_game_url(g)
      assert_not_includes response.body, 'mythosClues'
      assert_not_includes response.body, '"right"'
      get game_url(g)
      assert_not_includes response.body, 'mythosClues'

      put sync_state_game_url(g), params: { mythosClues: { 'count' => 0, 'picks' => {} },
                                            globalVariables: { "se_intel_mythos_#{FEED1}" => true } }, as: :json
      # The sync merges named sections only: the key is dropped, the rest of the sync lands.
      assert_response :ok
      assert_equal stored, g.reload.player_state['mythosClues']
      assert_equal true, g.reload.player_state.dig('globalVariables', "se_intel_mythos_#{FEED1}")
      get scenario_game_url(g)
      assert_includes response.body, "se_intel_mythos_#{FEED1}"
      assert_equal 'clue_feed_a', response.parsed_body.dig('social', 'intelFacts', "mythos_#{FEED1}", 'hearsay', 'clue')
    end

    # --------------------------------------------------------------- m3: another person's feed
    test 'a post on another person\'s feed names who the clue is about, right or wrong, and replays its bytes' do
      g = game
      g.scenario_data['social']['people'] << { 'id' => 'p_cal', 'name' => 'Cal Moss' }
      g.scenario_data['social']['osint']['sites'][0]['profiles'] <<
        { 'id' => 'prof_cal', 'person' => 'p_cal', 'name' => 'Cal Moss',
          'posts' => [{ 'id' => 'cal_post', 'text' => 'Cal words.', 'fact' => FEED2 }] }
      g.save!
      MythosClues.rng = S::RIGHT
      right = clue(g, FEED1).parsed_body.dig('facts', "mythos_#{FEED1}", 'label')
      assert_equal "Mythos read Bea Lane's feed: had motive 1", right, 'the owner is the suspect: the wording as before'
      MythosClues.rng = S::WRONG
      body = clue(g, 'cal_post', person: 'p_cal').body
      entry = JSON.parse(body).dig('facts', "mythos_#{FEED2}")
      assert_equal false, g.reload.player_state.dig('mythosClues', 'picks', FEED2, 'right')
      assert_match(/\AMythos read Cal Moss's feed, about Bea Lane: had means \d\z/, entry['label'])
      assert_equal 'ded_b', entry['subject']
      assert_equal body, clue(g, FEED2).body, 'the suspect\'s own post replays the stored bytes'

      MythosClues.rng = S::RIGHT
      other = game
      other.scenario_data = g.scenario_data
      other.save!
      clue(other, FEED1)
      right_entry = clue(other, 'cal_post', person: 'p_cal').parsed_body.dig('facts', "mythos_#{FEED2}")
      assert_equal true, other.reload.player_state.dig('mythosClues', 'picks', FEED2, 'right')
      assert_equal entry['label'].sub(/\d\z/, ''), right_entry['label'].sub(/\d\z/, ''), 'the frame never depends on right or wrong'

      g.player_state['deduction'] = (g.player_state['deduction'] || {}).merge('v' => 1, 'disclosed' => true)
      assert_equal "Mythos was wrong about Bea Lane: means.", g.deduction_reveal['hearsayLines']["mythos_#{FEED2}"]
    end

    test 'the reveal names each wrong pick once, and a right one adds nothing' do
      g = game
      MythosClues.rng = S::RIGHT
      clue(g, FEED1)
      MythosClues.rng = S::WRONG
      clue(g, FEED2)
      g.reload
      assert_nil g.deduction_reveal, 'nothing before the case is disclosed'
      g.player_state['deduction'] = (g.player_state['deduction'] || {}).merge('v' => 1, 'disclosed' => true)
      lines = g.deduction_reveal['hearsayLines']
      assert_equal({ "mythos_#{FEED2}" => "Mythos was wrong about Bea Lane: means." }, lines.select { |k, _| k.start_with?('mythos_') })
    end

    # --------------------------------------------------------------- a topic case with a people feed (M1)
    # Nothing here is stubbed but the draw and the deal seed. Seed 14 deals s1 guilty by line3 with the tattoo in the
    # feed cell, so that cell is the last piece of s1's proof; the pendant (hidden) lands with s5, who has no feed.
    TOPIC_SEED = 14
    GUILTY = 's1'
    OTHER = 's2'

    def topic_game(people: true)
      Thread.current[:mythos_clues_topic_render] = S.topic_scenario(TopicCluesTest.new('relic').relic_data, people: people)
      g = DeductionDeal.stub(:new_seed, TOPIC_SEED) { Game.create!(mission: break_escape_missions(:ceo_exfil), player: @player) }
      assert_equal 'tattoo', topic_tiles(g)[GUILTY]['belongings'][1], 'the seed no longer deals the fixture this test needs'
      g
    end

    def topic_tiles(game)
      TopicClues.dealt(game.scenario_data)['tiles']
    end

    def topic_clue(game, suspect)
      post mythos_clue_game_url(game), params: { person: suspect, post: S.topic_post(suspect) }, as: :json
      response
    end

    def belongings(game)
      game.scenario_data['social']['deduction']['clues'].select { |_, c| c['slot'] == 'belongings' }.keys
    end

    # A later read of the guilty suspect's post, drawn wrong at `index`: the clue named.
    def topic_wrong_read(game, index)
      game.reload
      game.player_state['mythosClues']['picks'].delete(S.topic_cell(GUILTY))
      game.save!
      MythosClues.rng = S::FixedRng.new(0.99, index)
      body = topic_clue(game, GUILTY).parsed_body
      [body, game.reload.player_state.dig('mythosClues', 'picks', S.topic_cell(GUILTY), 'right')]
    end

    test 'topic case: a wrong pick names only a clue the post has text for, never the hidden one; an empty pool is right' do
      g = topic_game
      own = topic_tiles(g)[GUILTY]['belongings']
      hidden = TopicClues.config(g.scenario_data)['clues'].select { |_, c| c['hidden'] == true }.keys
      assert_equal ['pendant'], hidden
      texts = g.scenario_data['social']['deduction']['topicClues']['postTexts'][S.topic_post(GUILTY)]['texts']
      assert_includes texts.keys, 'pendant', 'the post has a text for the hidden clue, so only the hidden rule keeps it out'
      dropped = (belongings(g) - own - hidden).min
      texts.delete(dropped)
      g.save!

      MythosClues.rng = S::RIGHT
      assert_equal true, topic_clue(g, OTHER).parsed_body['granted'], 'the first read, elsewhere'
      expected = (belongings(g) - own - hidden - [dropped]).sort
      named = (0..belongings(g).size).map do |i|
        body, right = topic_wrong_read(g, i)
        assert_equal false, right
        body.dig('facts', "mythos_#{S.topic_cell(GUILTY)}", 'hearsay', 'clue')
      end
      assert_equal expected, named.uniq.sort
      wrong_body = response.body

      # Only clues the suspect holds, and the hidden one, have a text: nothing to name wrong, so the pick is right.
      texts.select! { |c, _| own.include?(c) || hidden.include?(c) }
      g.reload.scenario_data['social']['deduction']['topicClues']['postTexts'][S.topic_post(GUILTY)]['texts'] = texts
      g.save!
      body, right = topic_wrong_read(g, 1)
      assert_equal true, right
      assert_equal 'tattoo', body.dig('facts', "mythos_#{S.topic_cell(GUILTY)}", 'hearsay', 'clue')
      assert_equal mask_entry_words(JSON.parse(wrong_body)), mask_entry_words(JSON.parse(response.body)),
                   'an empty pool answers in the same shape as a wrong pick'
    end

    def earn(game, cells)
      game.send(:earn_cells!, cells, fade_check: false, origin: { 'how' => 'object', 'from' => 'desk' })
      game.save!
    end

    def beat(game, suspect)
      down = []
      game.define_singleton_method(:npc_defeated?) { |id| down.include?(id) }
      assert_equal({ ok: true }, game.do_deduction_accuse!('suspect' => suspect)[:body])
      down << suspect
      game.do_deduction_settle!('suspect' => suspect)
    end

    test 'topic case: the early catch counts the feed cell only once its own osint route earns it' do
      catches = [false, true].map do |read_it|
        g = topic_game
        cell = S.topic_cell(GUILTY)
        rest = topic_tiles(g)[GUILTY].flat_map { |t, list| list.each_index.map { |i| TopicClues.cell_id(GUILTY, t, i) } } - [cell]
        earn(g, rest)
        MythosClues.rng = S::RIGHT
        topic_clue(g, OTHER)
        MythosClues.rng = S::WRONG
        assert_equal true, topic_clue(g, GUILTY).parsed_body['granted']
        assert_not_includes g.reload.deduction_earned_cells, cell
        if read_it
          post deduction_fact_game_url(g), params: { fact: cell, via: 'osint', id: '' }, as: :json
          assert_equal true, response.parsed_body['granted'], 'the ordinary read earns the real cell'
        end
        g = Game.find(g.id)
        settled = beat(g, GUILTY)[:body]
        assert_equal read_it, settled[:earlyCatch].is_a?(String), "read_it #{read_it}: #{settled.inspect}"
        Array(g.player_state.dig('deduction', 'earlyCatches')).size
      end
      assert_equal [0, 1], catches
    end

    def play_topic(rng)
      g = topic_game
      out = {}
      MythosClues.rng = S::RIGHT
      topic_clue(g, OTHER)
      out['first'] = snap
      MythosClues.rng = rng
      topic_clue(g, GUILTY)
      out['second'] = snap
      MythosClues.rng = S::FixedRng.new(0.5, 1)
      topic_clue(g, GUILTY)
      out['replay'] = snap
      get scenario_game_url(g)
      out['bootstrap'] = snap
      put sync_state_game_url(g), params: { globalVariables: { "se_intel_mythos_#{S.topic_cell(GUILTY)}" => true } }, as: :json
      out['sync'] = snap
      get scenario_game_url(g)
      out['bootstrap_after_sync'] = snap
      get osint_texts_game_url(g), params: { launcher: 'ws' }
      out['osint_texts'] = snap
      post deduction_reach_game_url(g), params: {}, as: :json
      out['reach'] = snap
      [g, out]
    end

    test 'topic case: a right and a wrong pick differ only in the entry words on every surface before the reveal' do
      right_game, right = play_topic(S::RIGHT)
      wrong_game, wrong = play_topic(S::WRONG)
      cell = S.topic_cell(GUILTY)
      assert_equal true, right_game.reload.player_state.dig('mythosClues', 'picks', cell, 'right')
      assert_equal false, wrong_game.reload.player_state.dig('mythosClues', 'picks', cell, 'right')
      assert_not_equal right['second']['body'], wrong['second']['body']
      right.each { |k, v| assert_includes [200, 204], v['status'], k }
      assert_equal 2, JSON.parse(right['bootstrap']['body']).dig('social', 'intelFacts').keys.grep(/\Amythos_/).size

      # The relic clue ids and labels differ in length (the plain fixture evens them out), so the length is masked too.
      a = masked(right, right_game).transform_values { |v| v.merge('headers' => v['headers'].except('Content-Length')) }
      b = masked(wrong, wrong_game).transform_values { |v| v.merge('headers' => v['headers'].except('Content-Length')) }
      assert_equal a.keys, b.keys
      a.each_key { |k| assert_equal a[k], b[k], "#{k} differs between a right and a wrong pick" }
    end
  end
end
