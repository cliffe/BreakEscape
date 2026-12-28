# frozen_string_literal: true

require 'test_helper'

# Clues by topic (ENGINE_PLAN_A.md sections 1 and 2): the dealer, answers, break-in picks and reader earns of
# BreakEscape::TopicClues. Plain Ruby, no database, on a config built in the test (no scenario file).
module BreakEscape
  class TopicCluesTest < ActiveSupport::TestCase
    TC = TopicClues
    SUSPECTS = %w[s1 s2 s3 s4 s5].freeze

    def self.config
      clues = {
        'key_place' => { 'slot' => 'location', 'label' => "The water's edge", 'count' => 2 },
        'key_book' => { 'slot' => 'interests', 'label' => 'The almanac', 'count' => 2 },
        'key_hymns' => { 'slot' => 'interests', 'label' => 'The old hymns', 'count' => 2 },
        'key_ring' => { 'slot' => 'belongings', 'label' => 'The ring', 'count' => 1 },
        'key_tattoo' => { 'slot' => 'belongings', 'label' => 'A tattoo', 'count' => 2 },
        'key_medal' => { 'slot' => 'belongings', 'label' => 'A medal', 'count' => 3 }
      }
      %w[a b c d e].each { |x| clues["loc_#{x}"] = { 'slot' => 'location', 'label' => "Place #{x}" } }
      %w[a b c d e f g h].each { |x| clues["int_#{x}"] = { 'slot' => 'interests', 'label' => "Interest #{x}" } }
      %w[a b c d e f].each { |x| clues["bel_#{x}"] = { 'slot' => 'belongings', 'label' => "Belonging #{x}" } }
      facts = {}
      SUSPECTS.each do |s|
        { 'location' => 1, 'interests' => 2, 'belongings' => 2 }.each do |t, n|
          n.times do |i|
            facts["tc_#{s}_#{t}_#{i}"] = { 'subject' => s, 'label' => "#{s.upcase}: clue",
                                           'deduction' => { 'suspect' => s, 'topic' => t,
                                                            'routes' => [{ 'via' => 'object', 'id' => "#{s}_box", 'place' => 'A box' }] } }
          end
        end
      end
      {
        'social' => {
          'intelFacts' => facts,
          'deduction' => {
            'suspects' => SUSPECTS.dup,
            'cultists' => { 'min' => 1, 'max' => 3 },
            'slots' => [{ 'id' => 'location', 'label' => 'Last night', 'perSuspect' => 'exactlyOne' },
                        { 'id' => 'interests', 'label' => 'Interests', 'perSuspect' => 'oneOrMore' },
                        { 'id' => 'belongings', 'label' => 'Belongings', 'perSuspect' => 'oneOrMore' }],
            'clues' => clues,
            'profiles' => [
              { 'id' => 'line1', 'rule' => { 'has' => 'key_ring' } },
              { 'id' => 'line2', 'rule' => { 'all' => [{ 'has' => 'key_place' }, { 'has' => 'key_book' },
                                                       { 'not' => { 'has' => 'key_medal' } }] } },
              { 'id' => 'line3', 'rule' => { 'all' => [{ 'has' => 'key_hymns' }, { 'has' => 'key_tattoo' }] } }
            ],
            'topicClues' => {
              'tiles' => { 'location' => 1, 'interests' => 2, 'belongings' => 2 },
              'clues' => clues.keys.to_h { |c| [c, { 'text' => "Clue #{c}.", 'said' => "Said #{c}.", 'saidSelf' => "Self #{c}." }] },
              'readers' => {
                'door_log' => { 'topic' => 'location', 'index' => 0, 'place' => 'The door log',
                                'row' => { 'time' => '{time}', 'who' => '{name}', 'note' => '{words}' },
                                'rowVars' => SUSPECTS.to_h { |s| [s, { 'time' => '23:40' }] },
                                'words' => { 'key_place' => nil, 'loc_a' => 'Chapel door', 'loc_b' => 'Roof door',
                                             'loc_c' => 'Side door', 'loc_d' => nil, 'loc_e' => 'Front door' },
                                'notSeen' => 'No card used' }
              },
              'opening' => { 'cell' => 'tc_s4_interests_0', 'place' => 'The case pack' },
              'openers' => SUSPECTS.to_h { |s| [s, ["tc_#{s}_interests_0"]] },
              'askCap' => { 'perSpeaker' => 3 }
            }
          }
        },
        'logSources' => { 'door_log' => { 'seedRows' => [{ 'id' => 's1', 'who' => 'Authored' }] } }
      }
    end

    CONFIG = config.freeze

    def data
      JSON.parse(JSON.generate(CONFIG))
    end

    def dealt_data(seed)
      d = data
      d['social']['deduction']['topicClues']['dealt'] = TC.deal(d, seed: seed)
      d
    end

    test 'on? only with a topicClues Hash' do
      assert TC.on?(data)
      d = data
      d['social']['deduction'].delete('topicClues')
      refute TC.on?(d)
      d['social']['deduction']['topicClues'] = []
      refute TC.on?(d)
      refute TC.on?(nil)
      refute TC.on?({})
    end

    test 'same seed, same deal' do
      assert_equal TC.deal(data, seed: 42), TC.deal(data, seed: 42)
      refute_equal TC.deal(data, seed: 42)['tiles'], TC.deal(data, seed: 43)['tiles']
    end

    test '1000 seeds: k even over the range, every deal well formed' do
      m = TC.model(data)
      ks = Hash.new(0)
      (1..1000).each do |seed|
        deal = TC.deal(data, seed: seed)
        ks[deal['k']] += 1
        assert_equal deal['k'], deal['guilty'].size
        cells = SUSPECTS.sum { |s| m.topics.sum { |t| deal['tiles'][s][t].size } }
        assert_equal 25, cells
        m.topics.each do |t|
          dealt = SUSPECTS.flat_map { |s| deal['tiles'][s][t] }
          m.key[t].each { |c, n| assert_equal n, dealt.count(c), "seed #{seed}: every copy of #{c}" }
          SUSPECTS.each { |s| assert_equal deal['tiles'][s][t].uniq, deal['tiles'][s][t], "seed #{seed}: #{s} #{t} twice" }
          assert_operator deal['undealt'][t].size, :>=, m.lie_margin
          assert_empty deal['undealt'][t] & m.key[t].map(&:first)
          assert_empty deal['undealt'][t] & dealt
        end
      end
      (1..3).each { |k| assert_in_delta 1000 / 3.0, ks[k], 30, "k=#{k} came up #{ks[k]} times" }
    end

    test 'cultists: topicClues.cultists wins, then deduction.cultists, then 1 to 3; a bad value is refused' do
      d = data
      d['social']['deduction']['topicClues']['cultists'] = { 'min' => 2, 'max' => 2 }
      assert_equal [2, 2], TC.model(d).range
      assert_equal [2], (1..20).map { |seed| TC.deal(d, seed: seed)['k'] }.uniq
      d['social']['deduction']['topicClues'].delete('cultists')
      assert_equal [1, 3], TC.model(d).range
      d['social']['deduction']['cultists'] = { 'min' => 1, 'max' => 2 }
      assert_equal [1, 2], TC.model(d).range
      d['social']['deduction'].delete('cultists')
      assert_equal [1, 3], TC.model(d).range
      d['social']['deduction']['topicClues']['cultists'] = { 'min' => 0, 'max' => 2 }
      assert_raises(TC::BadConfig) { TC.model(d) }
      d['social']['deduction']['topicClues']['cultists'] = { 'min' => 1, 'max' => 6 }
      assert_raises(TC::BadConfig) { TC.model(d) }
      d['social']['deduction']['topicClues']['cultists'] = 'three'
      assert_raises(TC::BadConfig) { TC.model(d) }
    end

    test 'topicClues.cultists alone: k even over 1 to 3' do
      d = data
      d['social']['deduction'].delete('cultists')
      d['social']['deduction']['topicClues']['cultists'] = { 'min' => 1, 'max' => 3 }
      ks = (1..300).map { |seed| TC.deal(d, seed: seed)['k'] }.tally
      (1..3).each { |k| assert_in_delta 100, ks[k].to_i, 25, "k=#{k} came up #{ks[k]} times" }
    end

    test 'the guilty match a profile and the solution names it' do
      d = dealt_data(7)
      deal = d['social']['deduction']['topicClues']['dealt']
      sol = TC.solution_for(d, deal)
      assert_equal deal['guilty'], sol.select { |_, v| v }.keys
      sol.each_value { |v| assert_includes [nil, 'line1', 'line2', 'line3'], v }
    end

    test 'DealFailed when k is unreachable' do
      d = data
      d['social']['deduction']['profiles'] = [{ 'id' => 'line1', 'rule' => { 'has' => 'key_ring' } }]
      d['social']['deduction']['cultists'] = { 'min' => 2, 'max' => 2 }
      d['social']['deduction']['topicClues']['rules'] = { 'maxShuffles' => 50 }
      assert_raises(TC::DealFailed) { TC.deal(d, seed: 1) }
    end

    test 'BadConfig when a topic has too few filler clues' do
      d = data
      %w[bel_a bel_b bel_c bel_d bel_e].each { |c| d['social']['deduction']['clues'].delete(c) }
      assert_raises(TC::BadConfig) { TC.deal(d, seed: 1) }
    end

    test 'answer: innocents tell the truth, a cultist about a cultist lies, same question same answer' do
      (1..60).each do |seed|
        d = dealt_data(seed)
        deal = d['social']['deduction']['topicClues']['dealt']
        guilty = deal['guilty']
        SUSPECTS.product(SUSPECTS, TC::TOPICS).each do |speaker, about, topic|
          a = TC.answer(d, speaker: speaker, about: about, topic: topic, held: [])
          assert_equal %w[clue lie], a.keys.sort
          assert_equal a, TC.answer(d, speaker: speaker, about: about, topic: topic, held: [])
          if guilty.include?(speaker) && guilty.include?(about)
            assert a['lie']
            assert_includes deal['undealt'][topic], a['clue']
          else
            refute a['lie']
            assert_includes deal['tiles'][about][topic], a['clue']
          end
        end
      end
    end

    test 'answer prefers a clue whose cell the player does not hold' do
      found_innocent_pair = false
      (1..40).each do |seed|
        d = dealt_data(seed)
        deal = d['social']['deduction']['topicClues']['dealt']
        guilty = deal['guilty']
        SUSPECTS.product(SUSPECTS).each do |speaker, about|
          next if guilty.include?(speaker) && guilty.include?(about)

          found_innocent_pair = true
          held = [TC.cell_id(about, 'interests', 0)]
          a = TC.answer(d, speaker: speaker, about: about, topic: 'interests', held: held)
          assert_equal deal['tiles'][about]['interests'][1], a['clue']
          held = [TC.cell_id(about, 'interests', 1)]
          a = TC.answer(d, speaker: speaker, about: about, topic: 'interests', held: Set.new(held))
          assert_equal deal['tiles'][about]['interests'][0], a['clue']
          all = [0, 1].map { |i| TC.cell_id(about, 'interests', i) }
          assert_nil TC.answer(d, speaker: speaker, about: about, topic: 'interests', held: all)
        end
      end
      assert found_innocent_pair
    end

    test 'nothing left to tell: a liar gives no answer either' do
      d = dealt_data(seed_with_two_cultists)
      a, b = d['social']['deduction']['topicClues']['dealt']['guilty']
      all = [0, 1].map { |i| TC.cell_id(b, 'interests', i) }
      assert_nil TC.answer(d, speaker: a, about: b, topic: 'interests', held: all)
      assert_nil TC.answer(d, speaker: b, about: b, topic: 'interests', held: all)
      assert TC.answer(d, speaker: a, about: b, topic: 'interests', held: all.first(1))['lie']
    end

    def seed_with_two_cultists
      (1..200).find { |s| dealt_data(s)['social']['deduction']['topicClues']['dealt']['guilty'].size >= 2 }
    end

    test 'said_line uses saidSelf only about oneself' do
      d = data
      assert_equal 'Self int_a.', TC.said_line(d, 'int_a', self_answer: true)
      assert_equal 'Said int_a.', TC.said_line(d, 'int_a', self_answer: false)
      d['social']['deduction']['topicClues']['clues']['int_a'].delete('saidSelf')
      assert_equal 'Said int_a.', TC.said_line(d, 'int_a', self_answer: true)
    end

    test 'tile_for_pick walks indices and answers nil when all are held' do
      d = data
      assert_equal 'tc_s2_belongings_0', TC.tile_for_pick(d, [], 's2', 'belongings')
      assert_equal 'tc_s2_belongings_1', TC.tile_for_pick(d, ['tc_s2_belongings_0'], 's2', 'belongings')
      assert_nil TC.tile_for_pick(d, %w[tc_s2_belongings_0 tc_s2_belongings_1], 's2', 'belongings')
      assert_nil TC.tile_for_pick(d, ['tc_s2_location_0'], 's2', 'location')
      assert_nil TC.tile_for_pick(d, [], 's2', 'nope')
    end

    test 'reader_earns: only cells the reader shows in words' do
      d = dealt_data(11)
      deal = d['social']['deduction']['topicClues']['dealt']
      words = CONFIG['social']['deduction']['topicClues']['readers']['door_log']['words']
      # door_log reads location, so it is a pick reader (RULES_V63_SPEC.md section 1): read it as a belongings reader here
      d['social']['deduction']['topicClues']['readers']['door_log']['topic'] = 'belongings'
      words = deal['tiles'].values.map { |t| t['belongings'][0] }.uniq.first(3).to_h { |c| [c, "Seen #{c}"] }
      d['social']['deduction']['topicClues']['readers']['door_log']['words'] = words
      expected = SUSPECTS.select { |s| words[deal['tiles'][s]['belongings'][0]].is_a?(String) }.map { |s| "tc_#{s}_belongings_0" }
      assert_equal expected, TC.reader_earns(d, 'door_log')
      assert_equal [], TC.reader_earns(d, 'no_such_reader')
      assert_equal [], TC.reader_earns(data, 'door_log'), 'nothing before the deal'
    end

    test 'reader_earns: a location reader is a pick reader and earns the picked cell only, words or not' do
      d = dealt_data(11)
      assert TC.pick_reader?(d, 'door_log')
      assert_equal [], TC.reader_earns(d, 'door_log'), 'nothing before a pick'
      SUSPECTS.each { |s| assert_equal ["tc_#{s}_location_0"], TC.reader_earns(d, 'door_log', picked: s) }
      assert_equal [], TC.reader_earns(d, 'door_log', picked: 'nobody')
      d['social']['deduction']['topicClues']['readers']['door_log']['topic'] = 'belongings'
      refute TC.pick_reader?(d, 'door_log')
    end

    test 'reader_rows: one row per suspect, notSeen where the words are null' do
      d = dealt_data(11)
      deal = d['social']['deduction']['topicClues']['dealt']
      rows = TC.reader_rows(d, 'door_log', deal, { 's1' => 'Ada' })
      assert_equal 5, rows.size
      assert_equal 'Ada', rows[0]['who']
      assert_equal 's2', rows[1]['who']
      rows.each_with_index do |r, i|
        clue = deal['tiles'][SUSPECTS[i]]['location'][0]
        shown = CONFIG['social']['deduction']['topicClues']['readers']['door_log']['words'][clue] || 'No card used'
        assert_equal({ 'time' => '23:40', 'who' => r['who'], 'note' => shown }, r)
      end
    end

    # CLUE_SET.md sections 1 and 2: pendant x1 (hidden), water x2, bells x2, medal x3, drowned towns x3, tattoo x1; the
    # ordinary pools 3 of 4, 5 of 6, 5 of 6 (lieMargin 1). The door log reads location 0, the camera stills belongings 0.
    def relic_data
      d = data
      ded = d['social']['deduction']
      clues = {
        'water' => { 'slot' => 'location', 'label' => "The water's edge", 'count' => 2 },
        'bells' => { 'slot' => 'interests', 'label' => 'Drowned bells', 'count' => 2 },
        'towns' => { 'slot' => 'interests', 'label' => 'Drowned towns', 'count' => 3 },
        'pendant' => { 'slot' => 'belongings', 'label' => 'Pale-gold pendant', 'count' => 1 },
        'medal' => { 'slot' => 'belongings', 'label' => 'Lifeboat medal', 'count' => 3 },
        'tattoo' => { 'slot' => 'belongings', 'label' => 'Wave tattoo', 'count' => 1 }
      }
      %w[below high hall quarters].each { |x| clues[x] = { 'slot' => 'location', 'label' => x } }
      %w[diving songs finds bottles lighthouses charts].each { |x| clues[x] = { 'slot' => 'interests', 'label' => x } }
      %w[coin badge compass spyglass souwester whistle].each { |x| clues[x] = { 'slot' => 'belongings', 'label' => x } }
      ded['clues'] = clues
      ded['profiles'] = [
        { 'id' => 'line1', 'rule' => { 'has' => 'pendant' } },
        { 'id' => 'line2', 'rule' => { 'all' => [{ 'has' => 'water' }, { 'has' => 'bells' }, { 'not' => { 'has' => 'medal' } }] } },
        { 'id' => 'line3', 'rule' => { 'atLeast' => { 'n' => 3, 'of' => %w[water bells towns tattoo] } } }
      ]
      tc = ded['topicClues']
      tc['clues'] = clues.keys.to_h { |c| [c, { 'text' => "Clue #{c}.", 'said' => "Said #{c}." }] }
      tc['clues']['pendant']['hidden'] = true
      tc['rules'] = { 'lieMargin' => 1 }
      tc['readers'] = {
        'door_log' => { 'topic' => 'location', 'index' => 0, 'place' => 'The door log', 'row' => { 'who' => '{name}', 'note' => '{words}' },
                        'words' => clues.select { |_, c| c['slot'] == 'location' }.keys.to_h { |c| [c, "Door #{c}"] }, 'notSeen' => 'No card used' },
        'stills' => { 'topic' => 'belongings', 'index' => 0, 'place' => 'The camera stills', 'row' => { 'who' => '{name}', 'note' => '{words}' },
                      'words' => clues.select { |_, c| c['slot'] == 'belongings' }.keys.to_h { |c| [c, "Seen #{c}"] }, 'notSeen' => 'Nothing seen' }
      }
      d['logSources']['stills'] = { 'seedRows' => [] }
      d
    end

    test 'hidden clue: never in a cell a reader lists or the opening cell, over 500 seeds of the relic set' do
      base = relic_data
      ks = Hash.new(0)
      repeats = 0
      (1..500).each do |seed|
        d = JSON.parse(JSON.generate(base))
        deal = TC.deal(d, seed: seed)
        d['social']['deduction']['topicClues']['dealt'] = deal
        ks[deal['k']] += 1
        owners = SUSPECTS.select { |s| deal['tiles'][s]['belongings'].include?('pendant') }
        assert_equal 1, owners.size, "seed #{seed}: the pendant is always dealt once"
        assert_equal 'pendant', deal['tiles'][owners[0]]['belongings'][1], "seed #{seed}: pendant off the stills"
        assert_includes deal['guilty'], owners[0]
        refute_includes deal['tiles']['s4']['interests'][0], 'pendant'
        SUSPECTS.each { |s| deal['tiles'][s].each_value { |l| assert_equal l.uniq, l } }
        %w[door_log stills].each do |r|
          earned = TC.reader_earns(d, r)
          refute_includes earned, TC.cell_id(owners[0], 'belongings', 1)
          rows = TC.reader_rows(d, r, deal, {})
          refute(rows.any? { |row| row.values.join(' ').include?('pendant') }, "seed #{seed}: #{r} shows the pendant")
        end
        deal['undealt'].each { |t, list| assert_operator list.size, :>=, 1, "seed #{seed}: #{t} keeps a lie" }
        ordinary = SUSPECTS.flat_map { |s| deal['tiles'][s]['interests'] } - %w[bells towns]
        repeats += 1 if ordinary.uniq.size < ordinary.size
      end
      assert_operator repeats, :>, 100, 'ordinary clues are drawn with repeats'
      (1..3).each { |k| assert_operator ks[k], :>, 100, "k=#{k} came up #{ks[k]} times in 500" }
    end

    test 'hidden clue with every cell of its topic in sight: bounded tries, then DealFailed' do
      d = relic_data
      tc = d['social']['deduction']['topicClues']
      tc['readers']['stills2'] = tc['readers']['stills'].merge('index' => 1)
      tc['rules']['maxShuffles'] = 30
      assert_raises(TC::DealFailed) { TC.deal(d, seed: 3) }
    end

    test 'a case without hidden clues deals as before (no extra draw)' do
      d = data
      d['social']['deduction']['topicClues']['clues']['key_ring']['hidden'] = false
      assert_equal TC.deal(data, seed: 5), TC.deal(d, seed: 5)
    end

    test 'ink_var_names lists the engine-set names' do
      names = TC.ink_var_names(data)
      assert_includes names, 'tc_open_s1'
      assert_includes names, 'tc_held_s5_belongings'
      assert_includes names, 'tc_held_location'
      assert_includes names, 'tc_asked'
      assert_equal names.uniq, names
      assert_equal [], TC.ink_var_names({})
    end
  end
end
