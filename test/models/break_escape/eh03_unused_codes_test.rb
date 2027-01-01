require 'test_helper'

module BreakEscape
  # The ship's four dealt codes are never also another number in the mission, so the page never
  # serves one by coincidence. Messages say which lock and how many deals, never a value.
  class Eh03UnusedCodesTest < ActiveSupport::TestCase
    MISSION = 'eh03_dead_reckoning'.freeze
    LOCKS = %w[dev_phone spares_locker beatrix_camera_bag luis_cash_tin].freeze
    DEALS = 40
    NUMBER = /(?<![0-9])[0-9]{4}(?![0-9])/

    def template
      @template ||= File.read(BreakEscape::Engine.root.join('scenarios', MISSION, 'scenario.json.erb'))
    end

    def deals
      @deals ||= Array.new(DEALS) { JSON.parse(ScenarioBinding.render(template, {}, MISSION)) }
    end

    def find(node, id)
      case node
      when Hash then node['id'] == id && node.key?('requires') ? node : node.each_value.lazy.filter_map { |v| find(v, id) }.first
      when Array then node.lazy.filter_map { |v| find(v, id) }.first
      end
    end

    def codes(deal)
      LOCKS.to_h { |id| [id, find(deal, id).fetch('requires').to_s] }
    end

    test 'no dealt code is another number in the mission text' do
      text_numbers = template.scan(NUMBER).to_set
      bad = deals.flat_map { |d| codes(d).select { |_, v| text_numbers.include?(v) }.keys }.tally
      assert bad.empty?, "deals where the code is also in the text: #{bad}"
    end

    test 'every code is four digits and the codes still vary' do
      LOCKS.each do |id|
        drawn = deals.map { |d| codes(d).fetch(id) }
        assert drawn.all? { |v| v.match?(/\A[0-9]{4}\z/) }, "#{id}: a code is not four digits"
        assert_operator drawn.uniq.size, :>, 5, "#{id}: the code hardly varies"
      end
    end

    # A number worked out while rendering is not in the text, so unused_in_mission can't see it.
    # The plain random codes never end in 0, which covers the round ones.
    test 'every number the same in all deals is in the text or ends in 0' do
      # JSON.generate, as Rails' to_json writes & as \u0026, which reads as a four-digit number.
      fixed = deals.map { |d| JSON.generate(d).scan(NUMBER).to_set }.reduce(:&)
      unseen = fixed.reject { |n| n.end_with?('0') } - template.scan(NUMBER)
      assert_equal 0, unseen.size, 'fixed numbers that unused_in_mission cannot see'
    end

    test 'the date on the crew list still gives the phone code' do
      wrong = deals.count do |d|
        code = codes(d).fetch('dev_phone')
        day = code[0, 2].to_i
        month = Date::MONTHNAMES[code[2, 2].to_i]
        d.to_json.exclude?("#{day} #{month}") && d.to_json.exclude?("#{code[0, 2]}/#{code[2, 2]}")
      end
      assert_equal 0, wrong, 'deals where the date and the code differ'
    end
  end
end
