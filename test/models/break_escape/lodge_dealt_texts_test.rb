# frozen_string_literal: true

require 'test_helper'

# PQ 7c part 2: the lodge's online-presence texts (forum byline, directory lookup, portal profiles) are dealt from each
# member's O cell. The authored text is neutral; the dealt text states the member's value and nothing about anyone else.
module BreakEscape
  class LodgeDealtTextsTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    # Only these two portal profiles state a dealt value (and grant its cell); the other three stay neutral (R4: a
    # third portal read in the opening would settle a member before any step).
    PROFILES = { 'lodge_item_30' => 'ded_l_quayle', 'lodge_item_33' => 'ded_l_wrona' }.freeze
    NEUTRAL_PROFILES = %w[lodge_item_31 lodge_item_32 lodge_item_34].freeze

    def authored
      JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
    end

    def dealt(seed)
      game = Game.new(scenario_data: authored)
      game.deal_deduction_case!(seed: seed)
      game.scenario_data
    end

    def forum_name(data, id)
      DeductionDealer.find_by_id(data, id, skip: data.dig('social', 'deduction', 'roleSets', 'texts'))['text'][/Forum name: (.*)\./, 1]
    end

    test 'the authored profile and byline texts are neutral' do
      data = authored
      skip = data.dig('social', 'deduction', 'roleSets', 'texts')
      PROFILES.each_key { |id| assert_equal 'see the forum records', DeductionDealer.find_by_id(data, id, skip: skip)['text'][/Forum name: (.*)\./, 1] }
      NEUTRAL_PROFILES.each { |id| assert_equal 'not shown on the profile', DeductionDealer.find_by_id(data, id, skip: skip)['text'][/Forum name: (.*)\./, 1] }
      assert_includes DeductionDealer.find_by_id(data, 'lodge_item_60', skip: skip)['text'], 'Posted by: the Chair of the Tidemark chapter.'
      assert_includes DeductionDealer.find_by_id(data, 'lodge_item_61', skip: skip)['text'], 'see the record'
    end

    # The society is the Athenaeum now: no old name is left in anything the lodge can show, in either deal kind.
    # Lower-case "society" describing the Athenaeum is right. Failures list ids only, never the text.
    OLD_NAMES = Regexp.union(/\bSociety\b|\bSOCIETY\b/, /r'?lyeh[ -]?(society|forum)|forum\.rlyeh|harbour[ -]trust/i)

    def old_name_paths(node, path = [], out = [])
      case node
      when Hash then node.each { |k, v| old_name_paths(v, path + [k], out) unless k.to_s.start_with?('_') }
      when Array then node.each_with_index { |v, i| old_name_paths(v, path + [(v.is_a?(Hash) && v['id']) || i], out) }
      when String then out << path.join('/') if node.match?(OLD_NAMES)
      end
      out
    end

    test 'no old society name is left in the dealt lodge, with one cultist or two' do
      [1, 2].each do |count|
        (1..10).each do |seed|
          game = Game.new(scenario_data: authored)
          game.deal_deduction_case!(seed: seed, range: [count, count])
          data = game.scenario_data
          assert_equal({ 'min' => count, 'max' => count }, data.dig('social', 'deduction', 'cultists'))
          assert_equal [], old_name_paths(data), "#{count} cultist(s), seed #{seed}"
        end
      end
    end

    test 'no old society name is left in the lodge ink' do
      files = Dir[Engine.root.join('scenarios/eh_lodge/ink/*.json').to_s]
      assert_operator files.size, :>, 10
      files.each { |f| assert_equal [], old_name_paths(JSON.parse(File.read(f, encoding: 'bom|utf-8')), [File.basename(f)]) }
    end

    test 'a text whose target is missing fails closed' do
      data = authored
      data.dig('social', 'deduction', 'roleSets', 'texts') << { 'id' => 'no_such_object', 'field' => 'text', 'member' => 'ded_l_quayle', 'slot' => 'O', 'mark' => 'x', 'clean' => { 'own_name' => 'y' } }
      game = Game.new(scenario_data: data)
      assert_raises(StandardError) { game.deal_deduction_case!(seed: 1) }
    end

    test 'every deal writes each text from the member\'s own O value' do
      (1..120).each do |seed|
        data = dealt(seed)
        deal = data.dig('social', 'deduction', 'roleSets', 'dealt')
        PROFILES.each do |id, mem|
          marked = DeductionDealer.cell_state(deal, mem, 'O') == :mark
          name = forum_name(data, id)
          assert_not_equal 'see the forum records', name, "seed #{seed} #{id} kept the neutral text"
          assert_equal marked, !name.match?(/\A(none|Prof\. H\. Quayle|R\. Menon|D\. Oduya|Mei Lin Hargreaves)\z/), "seed #{seed} #{mem}: #{name}"
          assert_equal 'none', name if (deal['clean'][mem] || {})['O'] == 'not_on_forum' && !marked
        end
        skip = data.dig('social', 'deduction', 'roleSets', 'texts')
        record = DeductionDealer.find_by_id(data, 'lodge_item_61', skip: skip)['text']
        assert_equal DeductionDealer.cell_state(deal, 'ded_l_wrona', 'O') == :mark, record.include?('Below board'), "seed #{seed} directory: #{record}"
        harg = DeductionDealer.find_by_id(data, 'lodge_item_46', skip: skip)['text']
        assert_equal DeductionDealer.cell_state(deal, 'ded_l_hargreaves', 'O') == :mark, harg.include?('under a handle'), "seed #{seed} upload: #{harg}"
        photo = DeductionDealer.find_by_id(data, 'lodge_item_18', skip: skip)['text']
        assert_equal DeductionDealer.cell_state(deal, 'ded_l_hargreaves', 'W') == :mark, photo.include?('vestry reader'), "seed #{seed} photo: #{photo}"
        cal = DeductionDealer.find_by_id(data, 'lodge_item_50', skip: skip)['text']
        assert_equal DeductionDealer.cell_state(deal, 'ded_l_quayle', 'W') == :mark, cal.include?('vestry'), "seed #{seed} calendar: #{cal}"
        byline = DeductionDealer.find_by_id(data, 'lodge_item_60', skip: skip)['text']
        assert_equal DeductionDealer.cell_state(deal, 'ded_l_quayle', 'O') == :mark, byline.include?('as a handle'), "seed #{seed} byline: #{byline}"
      end
    end

    test 'every deal writes Gwen\'s hatch printout from Oduya\'s own O value' do
      (1..120).each do |seed|
        data = dealt(seed)
        deal = data.dig('social', 'deduction', 'roleSets', 'dealt')
        printout = DeductionDealer.find_by_id(data, 'lodge_hatch_printout', skip: nil)['text']
        state = DeductionDealer.cell_state(deal, 'ded_l_oduya', 'O')
        assert_equal state == :mark, printout.include?('under a handle'), "seed #{seed} printout: #{printout}"
        assert_equal state != :mark, printout.include?('her own name'), "seed #{seed} printout: #{printout}"
        assert_no_match(/Quayle|Menon|Ravi|Wrona|Hargreaves|Mei Lin/, printout)
      end
    end

    test 'every deal writes Kwame\'s card from Menon\'s own B value' do
      (1..120).each do |seed|
        data = dealt(seed)
        deal = data.dig('social', 'deduction', 'roleSets', 'dealt')
        card = DeductionDealer.find_by_id(data, 'lodge_kwame_menon_card', skip: nil)['text']
        state = DeductionDealer.cell_state(deal, 'ded_l_menon', 'B')
        assert_equal state == :mark, card.include?('Codex leaf'), "seed #{seed} card: #{card}"
        assert_equal state != :mark, card.include?('hip flask'), "seed #{seed} card: #{card}"
        assert_no_match(/Quayle|Oduya|Wrona|Hargreaves|Mei Lin/, card)
      end
    end
  end
end
