# frozen_string_literal: true

require 'test_helper'
require 'minitest/mock'
require_relative '../../support/break_escape/proof_routes'
require_relative '../../support/mission_render_stub'

module BreakEscape
  # Grace's Harbour Life post hl_g5 carries the cell her case-pack page shows, so Mythos can file it as hearsay. The
  # post changes nothing about the deal, is never held at the start, and shows the same clue as the page in every deal.
  # On a real game, Mythos reading it files hearsay, never the cell; the player reading it themselves earns the cell.
  #
  # Rule for this file: no dealt value, guilty member or code is printed or put in a failure message.
  class Eh02HearsayPostTest < ActiveSupport::TestCase
    MISSION = 'eh02_low_season'
    PERSON = 'v_grace'
    POST = 'hl_g5'
    CELL = 'tc_v_grace_interests_0'
    FACT = "#{MythosClues::ID_PREFIX}#{CELL}".freeze
    SEEDS = (1..60).freeze

    include ::MissionRenderStub
    render_stub :eh02_hearsay_post_render

    teardown { MythosClues.rng = nil }

    def data
      @data ||= ProofRoutes.render(MISSION)
    end

    def without_post(src)
      d = src.deep_dup
      d['social']['deduction']['topicClues']['postTexts'].delete(POST)
      d['social']['osint']['sites'].each do |site|
        Array(site['profiles']).each { |pr| pr['posts'] = Array(pr['posts']).reject { |p| p['id'] == POST } }
      end
      d
    end

    test 'the post carries the cell, is not the opening cell, and the cell has an osint route' do
      spot = TopicPostTexts.spots(data)[POST]
      assert_equal 1, spot.size
      assert_equal CELL, spot.first.block['fact']
      assert_not_equal CELL, TopicClues.config(data).dig('opening', 'cell')
      routes = data.dig('social', 'intelFacts', CELL, 'deduction', 'routes')
      assert(routes.any? { |r| r['via'] == 'osint' })
    end

    test 'the deal is the same with and without the post' do
      bare = without_post(data)
      SEEDS.each do |seed|
        assert_equal TopicClues.deal(bare, seed: seed), TopicClues.deal(data, seed: seed), "seed #{seed}"
      end
    end

    test 'in every deal the post and the case-pack page show the same dealt clue' do
      SEEDS.each do |seed|
        deal = TopicClues.deal(data, seed: seed)
        clue = deal.dig('tiles', 'v_grace', 'interests', 0)
        assert_includes TopicPostTexts.clue_ids(data, POST), clue, "seed #{seed}"
        assert_includes TopicPostTexts.clue_ids(data, 'v_cp_grace'), clue, "seed #{seed}"
        assert_equal CELL, TopicPostTexts.render(data, deal)[POST]['cell']
      end
    end

    # A real game on the rendered mission; only the seed is fixed.
    def create_game(seed)
      Thread.current[:eh02_hearsay_post_render] = data
      mission = Mission.find_or_create_by!(name: 'test_simple_success') do |m|
        m.display_name = 'Simple'
        m.published = true
        m.difficulty_level = 1
      end
      DeductionDeal.stub(:new_seed, seed) do
        Game.create!(mission: mission, player: break_escape_demo_users(:test_user))
      end
    end

    test 'Mythos reading the post files hearsay, and the player reading it themselves earns the cell' do
      [3, 17, 41].each do |seed|
        game = create_game(seed)
        assert game.mythos_people_enabled?, "seed #{seed}: Mythos people run off"
        assert_not_includes game.deduction_earned_cells, CELL, "seed #{seed}: held at the start"

        res = game.with_lock { game.mythos_clue!('person' => PERSON, 'post' => POST) }
        assert_equal :ok, res[:status], "seed #{seed}"
        assert_equal true, res[:body][:granted], "seed #{seed}: Mythos refused the post"
        assert_equal [FACT], res[:body][:facts].keys, "seed #{seed}"
        entry = res[:body][:facts][FACT]
        assert_equal PERSON, entry.dig('hearsay', 'suspect'), "seed #{seed}"
        assert_equal 'interests', entry.dig('hearsay', 'slot'), "seed #{seed}"
        assert_equal POST, entry['post'], "seed #{seed}"
        assert_not entry.key?('deduction'), "seed #{seed}: hearsay must not be a cell"

        game.reload
        assert_not_includes game.deduction_earned_cells, CELL, "seed #{seed}: Mythos earned the cell"

        claim = game.with_lock { game.claim_deduction_fact!('via' => 'osint', 'id' => '', 'fact' => CELL) }
        assert_equal true, claim[:body][:granted], "seed #{seed}: reading the post earned nothing"
        assert_includes claim[:body][:facts].keys, CELL, "seed #{seed}"
        assert_includes game.reload.deduction_earned_cells, CELL, "seed #{seed}"

        # Asked again, Mythos replays its note; the board now has the real cell beside it.
        again = game.with_lock { game.mythos_clue!('person' => PERSON, 'post' => POST) }
        assert_equal [FACT], again[:body][:facts].keys, "seed #{seed}"
      end
    end
  end
end
