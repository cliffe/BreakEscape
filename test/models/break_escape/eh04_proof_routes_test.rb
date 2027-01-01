# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/break_escape/proof_routes'

module BreakEscape
  # AX1 for R'lyeh: in every deal, every cultist can be proved from clues the player finds, with any one way in shut,
  # and with the door-log pick spent on someone else. The mission-independent part is
  # test/support/break_escape/proof_routes.rb, with the same careful, unlucky player as the ship (ProofRoutes::SHIP:
  # STRICT plus card doors and a keylogger). The made-up self-checks of the card and keylogger routes live in
  # eh03_proof_routes_test.rb. Failures print seeds, closure numbers, suspect slots and route counts only.
  class Eh04ProofRoutesTest < ActiveSupport::TestCase
    MISSION = 'eh04_rlyeh'
    SEEDS = (1..240).freeze

    def data
      @data ||= ProofRoutes.render(MISSION)
    end

    def deals(scenario)
      SEEDS.map { |seed| TopicClues.deal(scenario, seed: seed) }
    end

    def failing(scenario)
      worlds = ProofRoutes.worlds(scenario, ProofRoutes::SHIP)
      deals(scenario).to_h { |d| [d['seed'], ProofRoutes.deal_failures(scenario, d, worlds)] }.reject { |_, v| v.empty? }
    end

    test 'every suspect id is an NPC id, so their held items are known' do
      npcs = data['rooms'].values.flat_map { |r| Array(r['npcs']).map { |n| n['id'] } }
      suspects = Array(data.dig('social', 'deduction', 'suspects'))
      assert_not_empty suspects
      assert_empty suspects - npcs, 'a suspect id is not an NPC id'
    end

    test 'the seeds cover every cultist count and every rule' do
      ks = Set.new
      matched = Set.new
      deals(data).each do |d|
        ks << d['k']
        TopicClues.solution_for(data, d).each_value { |p| matched << p if p }
      end
      range = TopicClues.config(data)['cultists']
      assert_equal (range['min']..range['max']).to_a, ks.to_a.sort, 'some cultist count is never dealt'
      profiles = data.dig('social', 'deduction', 'profiles').map { |p| p['id'] }
      assert_empty profiles - matched.to_a, 'some rule never matches a cultist in these seeds'
    end

    test 'every cultist can be proved from found clues under every closure' do
      bad = failing(data)
      lines = bad.values.flatten
      assert lines.empty?, "#{bad.size} of #{SEEDS.size} deals fail (#{lines.size} lines); first lines:\n" \
                           "#{lines.first(12).join("\n")}"
    end

    test 'every innocent can be cleared from found clues under every closure' do
      worlds = ProofRoutes.worlds(data, ProofRoutes::SHIP)
      lines = deals(data).flat_map { |d| ProofRoutes.innocent_failures(data, d, worlds, ProofRoutes::SHIP) }
      assert lines.empty?, "#{lines.size} innocents short; first lines:\n#{lines.first(12).join("\n")}"
    end

    test 'no single new clue object settles anyone alone' do
      lines = deals(data).flat_map { |d| ProofRoutes.single_object_failures(data, d) }
      assert lines.empty?, lines.first(12).join("\n")
    end

    test 'self-check: each machine with a laptop trick opens by it, and it is shut in its own closure' do
      tricks = ProofRoutes.closures(data, ProofRoutes::SHIP).select { |c| c.kind == 'laptop trick used up' }
      assert_not_empty tricks
      no_notes = JSON.parse(JSON.generate(data))
      logins = ProofRoutes.things(no_notes).map { |t| t['obj'] }.select { |o| o['lockType'] == 'login' }
      logins.each { |o| o.delete('codeFoundIn') }
      tricks.each do |c|
        assert_includes ProofRoutes.reach(no_notes, ProofRoutes::NONE, ProofRoutes::SHIP)[:open], c.id
        refute_includes ProofRoutes.reach(no_notes, c, ProofRoutes::SHIP)[:open], c.id
      end
    end

    test 'self-check: without the clue objects the proof test fails' do
      stripped = JSON.parse(JSON.generate(data))
      TopicClues.config(stripped).delete('objectTexts')
      refute_empty failing(stripped), 'the proof test passes with no clue objects, so it proves nothing'
    end
  end
end
