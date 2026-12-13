# frozen_string_literal: true

# Personal quests slice 3 (plan 4.6 payload scan): what a dealt test_pq_deal game must never put in an answer to the
# browser before a member's role is public. Shared by the fresh-state and opened-state payload scans.
module PqDealScan
  PATH = BreakEscape::Engine.root.join('scenarios/test_pq_deal/scenario.json.erb')
  FIXTURES = %w[A B C].freeze
  # Keys of the deal that never ship. `clues` (the authored library) is public by design, so a clue id alone is not a leak;
  # a clue tied to a cell is (it sits under an intelFact's `deduction`).
  SERVER_KEYS = %w[roleSets dealt solution guiltyCount herrings hearsay wording].freeze

  def self.scenario(wide: false)
    data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
    return data unless wide

    # The authored range is 1..1, so a drawn count equals the public range. The wide fixture is 1..2 (three members, so
    # gate 0 at two cultists), where a drawn count of 1 or 2 differs from the range and a leak of it can be caught.
    ded = data['social']['deduction']
    ded['cultists'] = { 'min' => 1, 'max' => 2 }
    ded['gates'] = { '2' => 0 }
    ded['roleSets']['rules']['maxRangeProven'] = [1, 2]
    data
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

  # The dealt hearsay facts of a game: { id => entry } for every hearsay card that is also an intel fact.
  def self.hearsay_facts(game)
    ids = Array(game.scenario_data.dig('social', 'deduction', 'roleSets', 'hearsay')).map { |c| c['id'] }
    game.scenario_data.dig('social', 'intelFacts').slice(*ids)
  end

  # Keys that would carry a drawn cultist count. `cultists` is the public range (a hash), never a number.
  COUNT_KEY = /cultist|guilty|drawn/i

  # The text of the dealt notes and rows that name a member only appear for members in `visible`.
  def assert_no_deal(body_text, game, label, visible: [], check_marks: true)
    parsed = JSON.parse(body_text)
    bad = PqDealScan.keys_in(parsed) & PqDealScan::SERVER_KEYS
    assert_equal [], bad, "#{label}: a server-only key ships"
    assert_equal [], PqDealScan.keys_in(parsed).grep('count'), "#{label}: a clue count ships"
    assert_no_drawn_count(parsed, label)

    # Dealt hearsay text (and its fact id) never ships until the hearsay fact is earned (S3 review M1).
    earned = game.respond_to?(:earned_fact_ids, true) ? game.send(:earned_fact_ids) : []
    PqDealScan.hearsay_facts(game).each do |id, fact|
      next if earned.include?(id)

      refute_includes body_text, fact['text'], "#{label}: unearned hearsay #{id} text ships"
      refute_includes body_text, "\"#{id}\"", "#{label}: unearned hearsay #{id} ships"
    end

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

  # No number under a cultist/guilty/drawn key, and the public `cultists` stays the range: a drawn count leaks as an
  # integer there or under a new key (the test range 1..2 means the drawn count differs from the range in some deals).
  def assert_no_drawn_count(parsed, label)
    walk = lambda do |node, path|
      case node
      when Hash
        node.each do |k, v|
          p = "#{path}/#{k}"
          flag = k.to_s.match?(PqDealScan::COUNT_KEY) && !(k == 'cultists' && v.is_a?(Hash) && v.keys.sort == %w[max min])
          refute(flag && (v.is_a?(Numeric) || v.is_a?(Array) || v.is_a?(Hash)), "#{label}: #{p} carries a drawn count or the guilty set") if flag
          walk.call(v, p)
        end
      when Array then node.each_with_index { |v, i| walk.call(v, "#{path}[#{i}]") }
      end
    end
    walk.call(parsed, '')
  end
end
