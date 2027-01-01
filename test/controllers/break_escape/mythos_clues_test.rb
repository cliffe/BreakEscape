# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/mythos_clue_scenario'

# Mythos clues as hearsay (tmp/handover/hack1/HEARSAY_CONTRACT.md): POST /games/:id/mythos/clue, through the real
# routes, on MythosClueScenario.
module BreakEscape
  class MythosCluesTest < ActionDispatch::IntegrationTest
    include Engine.routes.url_helpers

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
      assert_equal %w[label text subject source hearsay], entry.keys
      assert_equal 'Mythos read Bea Lane\'s feed: had motive 1', entry['label']
      assert_equal "#{entry['label']}.", entry['text']
      assert_equal({ 'suspect' => 'ded_b', 'clue' => 'clue_feed_a', 'slot' => 'motive', 'source' => 'mythos' }, entry['hearsay'])
      assert_not entry.key?('deduction')
      assert_not_includes response.body, 'Post one words'
    end
  end
end
