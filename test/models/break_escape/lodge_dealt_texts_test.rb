# frozen_string_literal: true

require 'test_helper'

# PQ 7c part 2: the lodge's online-presence texts (forum byline, directory lookup, portal profiles) are dealt from each
# member's O cell. The authored text is neutral; the dealt text states the member's value and nothing about anyone else.
module BreakEscape
  class LodgeDealtTextsTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')
    PROFILES = { 'lodge_item_30' => 'ded_l_quayle', 'lodge_item_31' => 'ded_l_menon', 'lodge_item_32' => 'ded_l_oduya',
                 'lodge_item_33' => 'ded_l_wrona', 'lodge_item_34' => 'ded_l_hargreaves' }.freeze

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
      PROFILES.each_key { |id| assert_equal 'on the forum', DeductionDealer.find_by_id(data, id, skip: skip)['text'][/Forum name: (.*)\./, 1] }
      assert_equal 'the Chair of the Tidemark chapter', DeductionDealer.find_by_id(data, 'lodge_post_quayle', skip: skip)['value']
      assert_equal 'see the record', DeductionDealer.find_by_id(data, 'lodge_dir_record', skip: skip)['value']
    end

    test 'every deal writes each text from the member\'s own O value' do
      (1..120).each do |seed|
        data = dealt(seed)
        deal = data.dig('social', 'deduction', 'roleSets', 'dealt')
        PROFILES.each do |id, mem|
          marked = DeductionDealer.cell_state(deal, mem, 'O') == :mark
          name = forum_name(data, id)
          assert_not_equal 'on the forum', name, "seed #{seed} #{id} kept the neutral text"
          assert_equal marked, !name.match?(/\A(none|Prof\. H\. Quayle|R\. Menon|D\. Oduya|Mei Lin Hargreaves)\z/), "seed #{seed} #{mem}: #{name}"
          assert_equal 'none', name if (deal['clean'][mem] || {})['O'] == 'not_on_forum' && !marked
        end
        record = DeductionDealer.find_by_id(data, 'lodge_dir_record', skip: data.dig('social', 'deduction', 'roleSets', 'texts'))['value']
        assert_equal DeductionDealer.cell_state(deal, 'ded_l_wrona', 'O') == :mark, record.include?('Below board'), "seed #{seed} directory: #{record}"
      end
    end
  end
end
