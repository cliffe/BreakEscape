# frozen_string_literal: true

require 'test_helper'
require_relative '../../support/pq_deal_scan'
require_relative '../../support/hearsay_stance_scenario'

# Personal quests slice 3 (plan 3.4, 4.6 and 10 row 3): the deal at game creation (BreakEscape::DeductionDeal).
# test_pq_deal is the only scenario with roleSets; every other scenario is a no-op.
module BreakEscape
  class DeductionDealTest < ActiveSupport::TestCase
    D = DeductionDealer
    PATH = Engine.root.join('scenarios/test_pq_deal/scenario.json.erb')
    MEMBERS = %w[ded_pq_vale ded_pq_ross ded_pq_nkem].freeze
    FIXTURES = %w[A B C].freeze

    def scenario(wide: false)
      PqDealScan.scenario(wide: wide)
    end

    # An unsaved game holding the authored scenario, dealt by the public method (what creation calls).
    def dealt(seed: 1, fixture: nil, range: nil, wide: false)
      game = Game.new(scenario_data: scenario(wide: wide))
      game.deal_deduction_case!(seed: seed, fixture: fixture, range: range)
      game
    end

    def deduction_of(game)
      game.scenario_data.dig('social', 'deduction')
    end

    def solution_of(game)
      deduction_of(game)['solution']
    end

    def fact_keys(game)
      game.scenario_data.dig('social', 'intelFacts').keys.sort
    end

    test 'a scenario without roleSets is left exactly as it was' do
      data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/test_simple_success/scenario.json.erb'))))
      before = data.deep_dup
      game = Game.new(scenario_data: data)
      assert_nil game.deal_deduction_case!(seed: 5)
      assert_equal before, game.scenario_data

      # eh_lodge deals by social.deduction.topicClues, so this dealer leaves it alone too. No assert_equal on its
      # data: a failure would print the mission.
      lodge = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(Engine.root.join('scenarios/eh_lodge/scenario.json.erb'))))
      lodge_before = lodge.deep_dup
      lodge_game = Game.new(scenario_data: lodge)
      assert lodge_game.deal_deduction_case!(seed: 5).nil?, 'eh_lodge is dealt nothing by roleSets'
      assert lodge_game.scenario_data == lodge_before, 'eh_lodge is left exactly as it was'
    end

    test 'the same seed gives the same deal and two seeds can differ in solution with the same skeleton' do
      a = dealt(seed: 1)
      assert_equal a.scenario_data, dealt(seed: 1).scenario_data

      other = (2..60).map { |s| dealt(seed: s) }.find { |g| solution_of(g) != solution_of(a) }
      assert other, 'some seed in 2..60 deals another solution'
      assert_equal a.deduction_skeleton, other.deduction_skeleton, 'the skeleton does not show the deal'
      assert_equal fact_keys(a), fact_keys(other), 'the intelFact key set does not show the deal'
      refute_equal a.scenario_data.dig('social', 'deduction', 'roleSets', 'dealt', 'seed'),
                   other.scenario_data.dig('social', 'deduction', 'roleSets', 'dealt', 'seed')
    end

    test 'fixtures A, B and C each deal their own guilty member and the same skeleton' do
      guilty = FIXTURES.to_h { |f| [f, dealt(fixture: f)] }
      assert_equal [%w[ded_pq_vale], %w[ded_pq_ross], %w[ded_pq_nkem]],
                   FIXTURES.map { |f| Array(deduction_of(guilty[f]).dig('roleSets', 'dealt', 'guilty')) }
      assert_equal 3, FIXTURES.map { |f| solution_of(guilty[f]).to_json }.uniq.size, 'three fixtures, three solutions'
      assert_equal 1, FIXTURES.map { |f| guilty[f].deduction_skeleton }.uniq.size
      assert_equal 1, FIXTURES.map { |f| fact_keys(guilty[f]) }.uniq.size
      FIXTURES.each { |f| assert_equal f, deduction_of(guilty[f]).dig('roleSets', 'dealt', 'fixture') }
    end

    test 'test_pq_deal passes every dealer rule over its enumerated deals' do
      scenario = JSON.parse(ERB.new(PATH.read).result)
      r = DeductionDealer.run(scenario, locks: {})
      assert_empty(r[:failures].map { |f| "#{f.rule}: #{f.message}" }, 'the dealer rules hold over every enumerated deal')
      assert_operator r[:deals], :>=, 360
    end

    test 'a range outside maxRangeProven is refused' do
      assert_raises(D::RangeRefused) { dealt(range: { 'min' => 1, 'max' => 2 }) }
    end

    test 'the public view carries the range and gate and nothing of the deal' do
      game = dealt(fixture: 'B')
      view = game.send(:deduction_public_view, deduction_of(game))
      assert_equal({ 'min' => 1, 'max' => 1 }, view['cultists'])
      assert view.key?('gate')
      %w[roleSets dealt solution].each { |k| refute view.key?(k), k }
      assert_equal [], %w[guiltyCount count] & view.keys
      refute_includes JSON.generate(view), 'dealt'
    end

    # The wide fixture (range 1..2) lets a drawn count differ from the public range (S3 review m10).
    test 'a drawn count of 1 and a drawn count of 2 leave the same public view' do
      one = (1..60).map { |s| dealt(seed: s, wide: true) }.find { |g| deduction_of(g).dig('roleSets', 'dealt', 'guilty').size == 1 }
      two = (1..60).map { |s| dealt(seed: s, wide: true) }.find { |g| deduction_of(g).dig('roleSets', 'dealt', 'guilty').size == 2 }
      assert one && two, 'seeds 1..60 draw both counts'
      views = [one, two].map { |g| g.send(:deduction_public_view, deduction_of(g)) }
      %w[solution guiltyCount].each { |k| views.each { |v| refute v.key?(k), k } }
      views.each { |v| assert_equal({ 'min' => 1, 'max' => 2 }, v['cultists']) }
      assert_equal views.first['gate'], views.last['gate'], 'the gate comes from the range maximum, never the draw'
    end

    # S3 review M1: a dealt hearsay card's fact carries the dealt side, so it ships only once earned.
    HEARSAY = 'pq_hs_vale_w'

    def bootstrap_facts(game)
      game.filtered_scenario_for_bootstrap.dig('social', 'intelFacts') || {}
    end

    test 'dealt hearsay is rewritten whole (text, label, clue) and withheld from the bootstrap until earned' do
      %w[A B C].each do |f|
        game = dealt(fixture: f)
        fact = game.scenario_data.dig('social', 'intelFacts', HEARSAY)
        says = D.render_hearsay(game.scenario_data, deduction_of(game).dig('roleSets', 'dealt'))[HEARSAY]
        assert_equal says['text'], fact['text']
        assert_equal says['clue'], fact['hearsay']['clue']
        clue_label = deduction_of(game).dig('clues', says['clue'], 'label')
        if says['says'] == 'clean'
          # a clean claim names no clean value: it is labelled with its slot
          slot = deduction_of(game).dig('clues', says['clue'], 'slot')
          clue_label = deduction_of(game)['slots'].find { |y| y['id'] == slot }['label']
        end
        assert_equal "Priya says: #{clue_label}", fact['label'], 'the label follows the dealt side, not the authored one'
        assert_equal says['says'], fact['hearsay']['says']
        refute_includes bootstrap_facts(game).keys, HEARSAY, "fixture #{f}: unearned hearsay ships"
        refute_includes JSON.generate(game.filtered_scenario_for_bootstrap), fact['text']

        game.player_state['earnedFacts'] = [HEARSAY]
        earned = bootstrap_facts(game)[HEARSAY]
        assert_equal fact['text'], earned['text'], 'an earned card ships with the dealt text'
      end
    end

    test 'a card with said writes the dealt one to the fact and its label; without said the fact carries none' do
      data = scenario
      card = data['social']['deduction']['roleSets']['hearsay'].find { |c| c['id'] == HEARSAY }
      card['said'] = { 'mark' => 'Said the mark thing', 'clean' => 'Said the clean thing' }
      data['social']['intelFacts'][HEARSAY]['hearsay']['said'] = 'authored'
      deal = D.deal(data, seed: 1)
      cards = D.render_hearsay(data, deal)
      says = cards[HEARSAY]['says']
      Game.new(scenario_data: data).send(:rewrite_dealt_hearsay!, data, cards)
      fact = data['social']['intelFacts'][HEARSAY]
      assert_equal card['said'][says], fact['hearsay']['said']
      assert_equal "Priya says: #{card['said'][says]}", fact['label']

      card.delete('said')
      Game.new(scenario_data: data).send(:rewrite_dealt_hearsay!, data, D.render_hearsay(data, deal))
      refute fact['hearsay'].key?('said')
      refute_includes fact['label'], 'Said the'
    end

    test 'a hearsay card gives text and a clue for either side' do
      cards = (1..80).map { |s| D.render_hearsay(scenario, D.deal(scenario, seed: s))[HEARSAY] }
      true_ones, false_ones = cards.partition { |c| c['truth'] }
      assert true_ones.any? && false_ones.any?
      assert(false_ones.all? { |c| c['clue'].is_a?(String) && c['text'].is_a?(String) })
    end

    test 'a hearsay card whose clue has no label fails the rewrite instead of keeping the authored label' do
      data = scenario
      cards = D.render_hearsay(data, D.deal(data, seed: 1))
      data['social']['deduction']['clues'][cards[HEARSAY]['clue']].delete('label')
      error = assert_raises(D::BadRoleSets) { Game.new(scenario_data: data).send(:rewrite_dealt_hearsay!, data, cards) }
      assert_match(/has no label/, error.message)
    end

    test 'a missing variant fails closed instead of shipping the authored text' do
      data = scenario
      data['social']['deduction']['roleSets']['templates'].each_value do |t|
        (t['mark'].is_a?(Hash) ? [t['mark']] : t['mark']).each { |v| v.delete('lines') }
      end
      assert_raises(D::BadRoleSets) { Game.new(scenario_data: data).deal_deduction_case!(seed: 1) }

      data = scenario
      data['social']['deduction']['roleSets']['hearsay'].find { |c| c['id'] == HEARSAY }['text'].delete('clean')
      data['social']['deduction']['roleSets']['hearsay'].find { |c| c['id'] == HEARSAY }['text'].delete('mark')
      assert_raises(D::BadRoleSets) { Game.new(scenario_data: data).deal_deduction_case!(seed: 1) }

      data = scenario
      data['social']['intelFacts'].delete('pq_vale_w')
      assert_raises(D::BadRoleSets) { Game.new(scenario_data: data).deal_deduction_case!(seed: 1) }
    end

    test 'a redeal rewrites the case and keeps the dealt row ids stable' do
      game = dealt(seed: 1)
      first_rows = deduction_of(game).dig('roleSets', 'dealt', 'rows')
      game.deal_deduction_case!(seed: 9)
      assert_equal first_rows.keys, deduction_of(game).dig('roleSets', 'dealt', 'rows').keys
      ids = game.scenario_data['logSources']['pq_door_log']['seedRows'].map { |r| r['id'] }
      assert_equal ids.uniq, ids, 'no row id twice after a redeal'
      assert_equal 's1', ids.first, 'the authored row stays first'
    end

    # R11 (2.3): a document row names only its own members, and carries no other member's values.
    def assert_document_rows_hold(data, label)
      docs = D.role_sets_hash(data)['documents']
      vars = D.role_sets_hash(data)['dealVars']
      docs.each do |doc_id, doc|
        listed = doc['member'] ? [doc['member']] : Array(doc['members'])
        # Only a document that is a log source carries seed rows; the others (forum, search) have none.
        Array(data.dig('logSources', doc_id, 'seedRows')).each do |row|
          next unless row['as'].is_a?(String) # an authored neutral row names no one

          assert_includes listed, row['as'], "#{label}: #{doc_id} row #{row['id']} names a member not on its list"
          (vars.keys - [row['as']]).each do |other|
            vars[other].each_value do |value|
              refute_includes JSON.generate(row), value.to_s, "#{label}: #{doc_id} row #{row['id']} carries #{other}'s #{value}"
            end
          end
        end
      end
    end

    test 'R11: every enumerated deal writes only listed members into the document rows' do
      game = Game.new(scenario_data: scenario)
      count = 0
      D.each_deal(game.scenario_data) do |deal|
        data = scenario
        game.send(:write_dealt_documents!, data, deal)
        assert_document_rows_hold(data, "deal #{count}")
        count += 1
      end
      assert_operator count, :>, 50
    end

    test 'R11: seeds 1..200 and each fixture, through the public method, write only listed members' do
      (1..200).each { |s| assert_document_rows_hold(dealt(seed: s).scenario_data, "seed #{s}") }
      FIXTURES.each { |f| assert_document_rows_hold(dealt(fixture: f).scenario_data, "fixture #{f}") }
    end

    test 'the dealt rows are readable as log rows and name only the document members' do
      game = dealt(fixture: 'A')
      game.scenario_data['logSources']['pq_door_log']['seedRows'].each { |r| assert_match(/\As\d+\z/, r['id']) }
      rows = game.log_rows_for_client('pq_door_log')[:rows]
      assert_equal 2, rows.size, 'one authored row and one dealt row'
      assert_equal ['-', 'Sam Ross'], rows.map { |r| r[:as] }
    end

    test 'the Game creation hook deals test_pq_deal and no other scenario' do
      mission = Mission.create!(name: 'test_pq_deal', display_name: 'PQ deal', published: true, difficulty_level: 1)
      game = Game.create!(mission: mission, player: break_escape_demo_users(:test_user))
      dealt_record = deduction_of(game).dig('roleSets', 'dealt')
      assert dealt_record.is_a?(Hash)
      assert dealt_record['seed'].is_a?(Integer)
      assert_equal 1, Array(dealt_record['guilty']).size
      assert deduction_of(game)['solution'].present?

      # S3 review m7: a scenario without roleSets is dealt nothing, shown through the same creation path.
      other = Mission.create!(name: 'test_simple_success', display_name: 'test_simple_success', published: true, difficulty_level: 1)
      other_game = Game.create!(mission: other, player: break_escape_demo_users(:test_user))
      assert_nil other_game.scenario_data.dig('social', 'deduction', 'roleSets', 'dealt'), 'test_simple_success is dealt nothing'

      # eh_lodge has no roleSets: it is dealt at creation by the topic-clue dealer instead. The deal is never printed.
      lodge = Mission.create!(name: 'eh_lodge', display_name: 'eh_lodge', published: true, difficulty_level: 1)
      lodge_game = Game.create!(mission: lodge, player: break_escape_demo_users(:test_user))
      assert deduction_of(lodge_game).dig('roleSets').nil?, 'eh_lodge is dealt nothing by roleSets'
      lodge_record = deduction_of(lodge_game).dig('topicClues', 'dealt')
      assert lodge_record.is_a?(Hash), 'eh_lodge is dealt at creation'
      assert lodge_record['seed'].is_a?(Integer)
      assert deduction_of(lodge_game)['solution'].present?, 'the deal writes a solution'
      # eh_lodge deals cultists min 1, max 2: the count is drawn per game, so assert the range, not one value
      assert((1..2).cover?(Array(lodge_record['guilty']).size), 'the drawn count is inside the range')
    end

    # Hearsay deal (eh1/hearsay-deal): the dealt stance reaches the intel fact; the card's saysGlobal names the
    # ink VAR its source NPC branches on, which is never a scenario global (GET /ink sets it once the NPC is met:
    # ink_hearsay_stances_test.rb). The clue, label and mark clue depend on the stance alone, so nothing shipped tells a
    # true card from a false one. The card texts themselves are not compared with the ink here (see HEARSAY_DEAL.md).
    def hearsay_games
      data = HearsayStanceScenario.scenario
      fixtures = D.fixtures(data).map { |f| f['id'] }
      fixtures.map { |f| Game.new(scenario_data: data.deep_dup).tap { |g| g.deal_deduction_case!(seed: 1, fixture: f) } } +
        (1..24).map { |s| Game.new(scenario_data: data.deep_dup).tap { |g| g.deal_deduction_case!(seed: s) } }
    end

    test 'every card writes its stance to its fact, never to a global; clue, label and markClue follow the stance only' do
      by_card = Hash.new { |h, k| h[k] = Hash.new { |hh, kk| hh[kk] = [] } }
      truths = Hash.new { |h, k| h[k] = [] }
      hearsay_games.each do |game|
        data = game.scenario_data
        cards = D.render_hearsay(data, deduction_of(game).dig('roleSets', 'dealt'))
        assert_equal 6, cards.size
        cards.each do |id, card|
          assert_includes %w[mark clean], card['says']
          name = card['saysGlobal']
          assert name.is_a?(String) && !name.empty?, "#{id}: saysGlobal names an ink VAR"
          refute data['globalVariables'].key?(name), "#{id}: saysGlobal is not a scenario global"
          hs = data.dig('social', 'intelFacts', id, 'hearsay')
          assert_equal card['says'], hs['says']
          assert_equal card['markClue'], hs['markClue']
          assert_equal card['clue'], hs['clue']
          said = deduction_of(game).dig('roleSets', 'hearsay').find { |c| c['id'] == id }['said'].fetch(card['says'])
          assert_equal said, hs['said'], "#{id}: the dealt stance's said"
          assert data.dig('social', 'intelFacts', id, 'label').end_with?(said), "#{id}: the label repeats what was said"
          by_card[id][card['says']] << [hs['clue'], hs['markClue'], data.dig('social', 'intelFacts', id, 'label')]
          truths[id] << card['truth']
        end
      end
      by_card.each do |id, sides|
        sides.each { |says, seen| assert_equal 1, seen.uniq.size, "#{id} #{says}: clue, mark clue and label are the same in every deal" }
      end
      assert(truths.values.flatten.include?(false) && truths.values.flatten.include?(true), 'true and false cards are dealt')
    end

    test 'an earned card ships its stance but never its truth or debrief line' do
      game = hearsay_games.find { |g| D.render_hearsay(g.scenario_data, deduction_of(g).dig('roleSets', 'dealt')).values.any? { |c| !c['truth'] } }
      assert game, 'a deal with a false card'
      ids = deduction_of(game).dig('roleSets', 'hearsay').map { |c| c['id'] }
      game.player_state['earnedFacts'] = ids
      shipped = bootstrap_facts(game)
      ids.each do |id|
        fact = shipped[id]
        assert fact, "#{id} ships once earned"
        refute fact.key?('debriefText'), "#{id}: no debrief line before the reveal"
        refute fact.key?('truth'), id
        assert_equal [], fact['hearsay'].keys - %w[suspect clue slot source says markClue said], "#{id}: no other hearsay field"
      end
    end
  end
end
