# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/break_escape/proof_routes'

module BreakEscape
  # Grace's Harbour Life post hl_g5 carries the cell her case-pack page shows, so Mythos can file it as hearsay. The
  # post changes nothing about the deal, is never held at the start, and shows the same clue as the page in every deal.
  class Eh02HearsayPostTest < ActiveSupport::TestCase
    MISSION = 'eh02_low_season'
    POST = 'hl_g5'
    CELL = 'tc_v_grace_interests_0'
    SEEDS = (1..60).freeze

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
  end
end
