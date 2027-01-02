require 'test_helper'

module BreakEscape
  # R'lyeh camp fixes (CAMP_FIX majors 1-3), from the data alone. Failures print ids only.
  class Eh04CampFixTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh04_rlyeh/scenario.json.erb', __dir__)
    SUSPECTS = %w[solheim brooks bell ito karimi].freeze
    GRADES = %w[best middle full fed].freeze

    def data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    # Every hash in the tree that passes the block.
    def each_hash(node = data, &blk)
      case node
      when Hash
        yield node
        node.each_value { |v| each_hash(v, &blk) }
      when Array
        node.each { |v| each_hash(v, &blk) }
      end
    end

    def hashes_with_id(id)
      found = []
      each_hash { |h| found << h if h['id'] == id }
      found
    end

    # Major 1: Use on the box ashore shows its description, so the description says why it is no use there.
    test 'every pocket rogue AP says it is no use ashore, and hides only aboard' do
      boxes = hashes_with_id('kit_rogue_ap').select { |h| h['type'] == 'rogue_ap' }
      assert boxes.any?, 'no kit_rogue_ap found'
      boxes.each do |box|
        assert_includes box['observations'], 'no use ashore', box['name']
        assert_equal %w[mess engine_room].sort, box.dig('hideable', 'rooms').sort, box['name']
      end
    end

    # Major 2: a story mark is never a casebook cell; its Noted toast (the label) says where it went and what it opens.
    test 'each story mark label points to the notes and to its own person only' do
      marks = {}
      each_hash { |h| SUSPECTS.each { |s| marks[s] ||= h["r_#{s}_mark"] if h["r_#{s}_mark"].is_a?(Hash) } }
      assert_equal SUSPECTS.sort, marks.keys.sort
      marks.each do |s, fact|
        label = fact['label'].to_s
        assert label.start_with?(fact['text']), "r_#{s}_mark label keeps its text"
        assert_match(/It's in your notes: ask \w+ about it\.\z/, label, "r_#{s}_mark")
        assert_operator label.split.size, :<=, 30, "r_#{s}_mark label length"
      end
    end

    # Major 3: the closing card is the roll's first item and cannot be skipped before its reading time, so every
    # grade needs its own words there, among the card's first lines (MAX_CARD_LINES 5 in closing-sequence.js).
    test 'every grade has its own closing card line before the shared lines' do
      ev = data.dig('music', 'events').find { |e| e['closingCard'] }
      assert ev, 'no closingCard'
      lines = ev.dig('closingCard', 'lines')
      GRADES.each do |g|
        at = lines.index { |l| l['condition'].to_s.include?("rlyeh_grade === '#{g}'") }
        assert at, "no card line for #{g}"
        assert_operator at, :<, 7, "card line for #{g} comes too late"
      end
    end

    # Camp play, 2 Jan: the camp's survey plot carries a story mark, so its own line says while it is read that the casebook
    # takes no mark from it, and who to ask.
    test 'the camp survey plot says it is for the notes, not the casebook' do
      plot = hashes_with_id('station_survey_plot').first
      assert_equal %w[r_bell_mark], plot['revealsFacts']
      assert_includes plot['observations'], "isn't a clue for the casebook"
      assert_includes plot['observations'], 'ask Marcus'
    end

    # Item 4: the camp aim is optional, opened by the Handler's one line, and adds nothing to the possible score.
    test 'the Ashore aim is optional, opened by the Handler, and scores nothing' do
      aim = data['objectives'].find { |a| a['aimId'] == 'r_camp' }
      assert aim, 'no r_camp aim'
      assert_includes aim['title'], 'optional'
      assert_equal [true, false, 'r_camp_told'], [aim['optional'], aim['scored'], aim.dig('unlockCondition', 'globalVariable')]
      aim['tasks'].each { |t| assert_equal [true, false, false], t.values_at('optional', 'scored', 'endingCheck'), t['taskId'] }
      told = []
      each_hash { |h| told << h if h['eventPattern'].to_s.start_with?('room_entered:') && h.dig('setGlobal', 'r_camp_told') == true }
      assert_equal 1, told.size, 'one mapping sets r_camp_told'
      assert_operator told.first.dig('sendTimedMessage', 'message').split.size, :<=, 30

      without = data.deep_dup
      without['objectives'].reject! { |a| a['aimId'] == 'r_camp' }
      totals = [data, without].map do |d|
        game = Game.create!(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                            scenario_data: d.deep_dup)
        [game.total_aims, game.total_tasks]
      end
      assert_equal totals.last, totals.first
    end

    # Item 8: each keepsake names an interest, never a person, and never promises a taker.
    test 'every keepsake says which interest might want it' do
      tc = nil
      each_hash { |h| tc ||= h if h.key?('relicIndex') && h['relics'].is_a?(Hash) }
      relics = tc['relics'].values.flat_map { |r| r['items'] }
      assert_equal 8, relics.size
      relics.each do |id|
        found = hashes_with_id(id)
        assert found.any?, id
        found.each do |h|
          assert_match(/If anyone aboard is keen on .+, they may ask for it\.\z/, h['observations'], id)
          refute_includes h['observations'], 'Somebody aboard', id
        end
      end
    end
  end
end
