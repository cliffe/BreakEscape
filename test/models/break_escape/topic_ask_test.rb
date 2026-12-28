require 'test_helper'

# Clues by topic, the ask's pure parts (BE0's "Voices" ruling and the opener check): TopicAsk.compose_line on a config
# built in the test, and topic_opener_held? on ids where one is a prefix of another. No database.
module BreakEscape
  class TopicAskTest < ActiveSupport::TestCase
    def data(frames, clues = {})
      { 'social' => { 'deduction' => { 'topicClues' => { 'clues' => clues, 'chat' => { 'frames' => frames } } } } }
    end

    SHE = { 'name' => 'Ann', 'pronouns' => %w[she her her] }.freeze
    HE = { 'name' => 'Bob', 'pronouns' => %w[he him his] }.freeze
    DEAL = { 'seed' => 42 }.freeze

    def line(d, clue, subject: SHE, speaker: 's1', about: 's2', topic: 'belongings', deal: DEAL)
      TopicAsk.compose_line(d, deal, speaker: speaker, about: about, topic: topic, clue: clue, subject: subject)
    end

    test 'the frame pick depends on the seed and the question, never on the clue (so truth and lie read alike)' do
      frames = { 's1' => { 'belongings' => { 'other' => ['A {x}.', 'B {x}.', 'C {x}.', 'D {x}.', 'E {x}.'] } } }
      clues = { 'ring' => { 'x' => 'ring' }, 'medal' => { 'x' => 'medal' } }
      d = data(frames, clues)
      assert_equal line(d, 'ring')[0], line(d, 'medal')[0]
      picks = (1..30).map { |seed| line(d, 'ring', deal: { 'seed' => seed })[0] }.uniq
      assert_operator picks.size, :>, 1, 'the seed moves the pick'
    end

    test 'pronouns: the frame {her} is the object form, a {her} inside x is possessive; self answers use I/me/my' do
      frames = { 's1' => { 'belongings' => { 'other' => ['I saw {her} with {x}.'], 'self' => ['{x}, {she} said.'] } } }
      d = data(frames, { 'ring' => { 'x' => '{her} ring' } })
      assert_equal 'I saw her with her ring.', line(d, 'ring')
      assert_equal 'I saw him with his ring.', line(d, 'ring', subject: HE)
      assert_equal 'My ring, I said.', line(d, 'ring', about: 's1')
    end

    test 'an answer always starts with a capital, whether the frame starts with {she} or {x}' do
      d = data({ 's1' => { 'belongings' => { 'other' => ['{she} wore {x}.'] }, 'location' => { 'other' => ['{x} is where {name} was.'] } } },
               { 'ring' => { 'x' => 'a ring' }, 'quay' => { 'x' => 'the quay' } })
      assert_equal 'She wore a ring.', line(d, 'ring')
      assert_equal 'He wore a ring.', line(d, 'ring', subject: HE)
      assert_equal 'The quay is where Ann was.', line(d, 'quay', topic: 'location')
    end

    test "no frames, or a clue without x: the clue's said (saidSelf about oneself)" do
      clues = { 'ring' => { 'said' => 'She had a ring.', 'saidSelf' => 'I have a ring.' } }
      d = data({}, clues)
      assert_equal 'She had a ring.', line(d, 'ring')
      assert_equal 'I have a ring.', line(d, 'ring', about: 's1')
      d = data({ 's1' => { 'belongings' => { 'other' => ['{x}.'] } } }, clues)
      assert_equal 'She had a ring.', line(d, 'ring'), 'no x falls back to said'
    end

    test 'the opener check reads the cell owner from deduction.suspect, never an id prefix (s1/s10, ann/ann_b)' do
      [%w[s1 s10], %w[ann ann_b]].each do |short, long|
        facts = { "tc_#{long}_interests_0" => { 'deduction' => { 'suspect' => long, 'topic' => 'interests' } },
                  "tc_#{short}_interests_0" => { 'deduction' => { 'suspect' => short, 'topic' => 'interests' } } }
        d = { 'social' => { 'intelFacts' => facts,
                            'deduction' => { 'suspects' => [short, long],
                                             'topicClues' => { 'opening' => { 'cell' => "tc_#{long}_interests_0" },
                                                               'openers' => { short => [], long => [] } } } } }
        g = Game.new(scenario_data: d, player_state: {})
        held = Set["tc_#{long}_interests_0"]
        assert g.topic_opener_held?(long, held)
        refute g.topic_opener_held?(short, held), "#{short} opened by #{long}'s cell"
        d['social']['deduction']['topicClues']['opening'] = { 'cell' => "tc_#{short}_interests_0" }
        g = Game.new(scenario_data: d, player_state: {})
        held = Set["tc_#{short}_interests_0"]
        assert g.topic_opener_held?(short, held)
        refute g.topic_opener_held?(long, held), "#{long} opened by #{short}'s cell"
      end
    end
  end
end
