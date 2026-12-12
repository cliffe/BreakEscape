# frozen_string_literal: true

# Personal quests slice 3 (plan 4.6 payload scan): what a dealt test_pq_deal game must never put in an answer to the
# browser before a member's role is public. Shared by the fresh-state and opened-state payload scans.
module PqDealScan
  PATH = BreakEscape::Engine.root.join('scenarios/test_pq_deal/scenario.json.erb')
  FIXTURES = %w[A B C].freeze
  # Keys of the deal that never ship. `clues` (the authored library) is public by design, so a clue id alone is not a leak;
  # a clue tied to a cell is (it sits under an intelFact's `deduction`).
  SERVER_KEYS = %w[roleSets dealt solution guiltyCount herrings hearsay wording].freeze

  def self.scenario
    JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
  end

  # [{ id => text }] of every cell's note line text and its member NAME and card token, from the dealt data.
  def self.member_tokens(game)
    vars = game.scenario_data.dig('social', 'deduction', 'roleSets', 'dealVars')
    vars.transform_values { |v| v.values.map(&:to_s) }
  end

  # Every key anywhere in a parsed body.
  def self.keys_in(node, out = [])
    case node
    when Hash then node.each { |k, v| out << k; keys_in(v, out) }
    when Array then node.each { |v| keys_in(v, out) }
    end
    out
  end

  # Every intelFact entry anywhere in a parsed body: { id => entry }.
  def self.facts_in(body)
    found = {}
    walk = lambda do |node|
      case node
      when Hash
        found.merge!(node['intelFacts']) if node['intelFacts'].is_a?(Hash)
        node.each_value { |v| walk.call(v) }
      when Array then node.each { |v| walk.call(v) }
      end
    end
    walk.call(body)
    found
  end

  # The text of the dealt notes and rows that name a member only appear for members in `visible`.
  def assert_no_deal(body_text, game, label, visible: [], check_marks: true)
    parsed = JSON.parse(body_text)
    bad = PqDealScan.keys_in(parsed) & PqDealScan::SERVER_KEYS
    assert_equal [], bad, "#{label}: a server-only key ships"
    assert_equal [], PqDealScan.keys_in(parsed).grep('count'), "#{label}: a clue count ships"

    tokens = PqDealScan.member_tokens(game)
    (tokens.keys - visible).each do |member|
      tokens[member].each { |t| refute_includes body_text, t, "#{label}: #{member} token #{t.inspect} ships" }
    end
    return unless check_marks

    mark_lines = game.scenario_data.dig('social', 'deduction', 'roleSets', 'templates').values.flat_map do |slot|
      marks = slot['mark'].is_a?(Hash) ? [slot['mark']] : Array(slot['mark'])
      marks.flat_map { |v| Array(v['lines']) }
    end
    mark_lines.each do |line|
      static = line.gsub(/\{[^}]+\}/, '|').split('|').map(&:strip).max_by(&:length)
      next if static.to_s.length < 8

      refute_includes body_text, static, "#{label}: a mark template line ships (#{static.inspect})"
    end
  end
end
