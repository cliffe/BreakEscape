require 'test_helper'
require_relative '../../support/deduction_case_scenario'

# Clue rules engine plan, ENGINE_PLAN.md section 4: the origin record (how and where each clue was first earned),
# written by the earn points and carried on every held fact entry.
module BreakEscape
  class DeductionOriginsTest < ActiveSupport::TestCase
    def scenario
      s = DeductionCaseScenario.scenario.deep_dup
      s['rooms']['lobby']['door_sign'] = 'The front lobby'
      s
    end

    def create(scen = scenario, state: {})
      DeductionCaseScenario.create(break_escape_missions(:ceo_exfil), break_escape_demo_users(:test_user),
                                   scenario: scen, state: state)
    end

    def origins(game)
      game.player_state.dig('deduction', 'origins') || {}
    end

    test 'an object claim records a find with the route place, and the answer entry carries it' do
      game = create
      body = game.claim_deduction_fact!('via' => 'object', 'id' => 'desk', 'fact' => 'c_a_motive')[:body]
      assert body[:granted]
      assert_equal({ 'how' => 'found', 'place' => 'the desk' }, origins(game)['c_a_motive'])
      assert_equal({ 'how' => 'found', 'place' => 'the desk' }, body[:facts]['c_a_motive']['origin'])
      assert_equal({ 'how' => 'found', 'place' => 'the desk' }, Game.find(game.id).deduction_origin('c_a_motive'))
    end

    test 'an npc claim records talk, the NPC, in person, and the words of the room the player stands in' do
      game = create(state: { 'encounteredNPCs' => ['witness'] })
      assert game.claim_deduction_fact!('via' => 'npc', 'id' => 'witness', 'fact' => 'c_a_said')[:body][:granted]
      assert_equal({ 'how' => 'talk', 'from' => 'witness', 'channel' => 'person', 'place' => 'The front lobby' },
                   origins(game)['c_a_said'])
    end

    test 'a phone NPC talks by phone and the record carries no place' do
      s = scenario
      s['rooms']['lobby']['npcs'][0]['npcType'] = 'phone'
      game = create(s)
      assert_equal({ 'how' => 'talk', 'from' => 'witness', 'channel' => 'phone' }, game.talk_origin('witness'))
    end

    test 'room words: topicClues.places first, then door_sign, else none' do
      s = scenario
      s['social']['deduction']['topicClues'] = { 'places' => { 'lobby' => 'the harbour office' } }
      assert_equal 'the harbour office', create(s).origin_room_words('lobby')
      game = create
      assert_equal 'The front lobby', game.origin_room_words('lobby')
      assert_nil game.origin_room_words('office')
      assert_nil game.origin_room_words(nil)
    end

    test 'a find falls back to the words of its room when the route has no place' do
      s = scenario
      s['social']['intelFacts']['c_a_motive']['deduction']['routes'][0].delete('place')
      game = create(s)
      assert_equal({ 'how' => 'found', 'place' => 'The front lobby' }, game.claim_origin('c_a_motive', 'object', 'desk'))
    end

    test 'the first finding is kept: a later earn or record never changes it' do
      game = create
      game.claim_deduction_fact!('via' => 'object', 'id' => 'desk', 'fact' => 'c_a_motive')
      game.send(:run_deduction_actions!, [{ 'type' => 'grant_fact', 'fact' => 'c_a_motive' }], 't')
      game.record_deduction_origin!('c_a_motive', { 'how' => 'story' })
      assert_equal 'found', origins(game).dig('c_a_motive', 'how')
    end

    def topic_scenario
      s = scenario
      s['social']['deduction']['topicClues'] = {}
      s
    end

    test 'outside a topicClues case a later find leaves the told record alone' do
      game = create(state: { 'encounteredNPCs' => ['witness'] })
      game.claim_deduction_fact!('via' => 'npc', 'id' => 'witness', 'fact' => 'c_a_said')
      assert_not game.record_deduction_origin!('c_a_said', { 'how' => 'found', 'place' => 'the desk' })
      assert_equal 'talk', origins(game).dig('c_a_said', 'how')
    end

    test 'in a topicClues case a later find replaces a talk, heard or mail record, never the other way round' do
      game = create(topic_scenario)
      game.record_deduction_origin!('c_a_said', { 'how' => 'talk', 'from' => 'witness', 'channel' => 'person' })
      assert game.record_deduction_origin!('c_a_said', { 'how' => 'found', 'place' => 'the desk' })
      assert_equal({ 'how' => 'found', 'place' => 'the desk' }, origins(game)['c_a_said'])
      assert_not game.record_deduction_origin!('c_a_said', { 'how' => 'talk', 'from' => 'witness', 'channel' => 'person' })
      assert_equal 'found', origins(game).dig('c_a_said', 'how')

      game.record_deduction_origin!('c_b_office', { 'how' => 'heard', 'from' => 'witness', 'channel' => 'phone' })
      game.record_deduction_origin!('c_b_office', { 'how' => 'breakin', 'place' => 'her locker' })
      assert_equal({ 'how' => 'breakin', 'place' => 'her locker' }, origins(game)['c_b_office'])

      game.record_deduction_origin!('c_a_means', { 'how' => 'mail' })
      game.record_deduction_origin!('c_a_means', { 'how' => 'search', 'from' => 'ded_a' })
      assert_equal({ 'how' => 'search', 'from' => 'ded_a' }, origins(game)['c_a_means'])

      game.record_deduction_origin!('c_b_flag', { 'how' => 'story' })
      assert_not game.record_deduction_origin!('c_b_flag', { 'how' => 'found' }), 'a story record is not a told one'
      assert_equal 'story', origins(game).dig('c_b_flag', 'how')
    end

    test 'server grants record story, a favour records favour from the suspect, a flag records flag' do
      game = create
      game.send(:run_deduction_actions!, [{ 'type' => 'grant_facts', 'facts' => %w[c_a_means] }], 't')
      assert_equal({ 'how' => 'story' }, origins(game)['c_a_means'])
      game.earn_cells!(['c_b_office'], fade_check: false, origin: { 'how' => 'favour', 'from' => 'ded_b' })
      assert_equal({ 'how' => 'favour', 'from' => 'ded_b' }, origins(game)['c_b_office'])
      game.stamp_earned_facts!(%w[c_b_flag plain_fact], origin: { 'how' => 'flag' })
      assert_equal({ 'how' => 'flag' }, origins(game)['c_b_flag'])
      assert_equal({ 'how' => 'flag' }, origins(game)['plain_fact'], 'a non-cell fact newly earned gets one too')
      assert_equal({ 'how' => 'flag' }, game.public_intel_entry('plain_fact')['origin'])
    end

    test 'an earn without an origin writes no record (the casebook falls back to the routes)' do
      game = create
      game.earn_cells!(['c_a_item'], fade_check: false)
      assert_includes game.player_state.dig('deduction', 'earned'), 'c_a_item'
      assert_not origins(game).key?('c_a_item')
      assert_not game.deduction_cell_entries(['c_a_item'])['c_a_item'].key?('origin')
    end

    test 'the bootstrap puts the origin on each held fact entry and on no other' do
      game = create
      game.claim_deduction_fact!('via' => 'object', 'id' => 'desk', 'fact' => 'c_a_motive')
      game.earn_cells!(['c_a_item'], fade_check: false)
      facts = game.filtered_scenario_for_bootstrap.dig('social', 'intelFacts')
      assert_equal({ 'how' => 'found', 'place' => 'the desk' }, facts['c_a_motive']['origin'])
      assert_not facts['c_a_item'].key?('origin')
      assert_not facts.key?('c_a_means')
      assert_not facts['plain_fact'].to_h.key?('origin')
    end

    test 'clean_origin keeps only known keys, caps place words and drops from and channel where they do not belong' do
      long = 'x' * 80
      clean = DeductionOrigins.clean_origin('how' => 'found', 'place' => long, 'from' => 'lin', 'channel' => 'phone',
                                            'lie' => true)
      assert_equal({ 'how' => 'found', 'place' => 'x' * 60 }, clean)
      assert_equal({ 'how' => 'heard', 'from' => 'lin', 'channel' => 'email' },
                   DeductionOrigins.clean_origin(how: 'heard', from: 'lin', channel: 'email', place: '  '))
      assert_nil DeductionOrigins.clean_origin('how' => 'guess')
      assert_nil DeductionOrigins.clean_origin('found')
      assert_equal({ 'how' => 'talk', 'from' => 'lin' },
                   DeductionOrigins.clean_origin('how' => 'talk', 'from' => 'lin', 'channel' => 'admin'))
    end

    test 'a game without a case records nothing and creates no case record' do
      s = scenario
      s['social'].delete('deduction')
      game = create(s)
      game.stamp_earned_facts!(['plain_fact'], origin: { 'how' => 'flag' })
      assert_not game.player_state.key?('deduction')
      assert_nil game.public_intel_entry('plain_fact')['origin']
    end
  end
end
