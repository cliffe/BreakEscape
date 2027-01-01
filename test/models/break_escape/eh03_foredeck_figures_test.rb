require 'test_helper'

module BreakEscape
  # SA4: the foredeck shows every cultist still free, nobody who was dealt with, and each figure where the player's view
  # from the door reaches. Reads no dealt role: it walks chosen outcome mixes of the five (the globals the finale stamp and
  # the hand-ins write) through the rendered show rows, with the engine's condition grammar (npc-manager.js
  # safeEvaluateCondition: && terms, !, .includes, ===, !==). Failures print ids and outcomes only.
  class Eh03ForedeckFiguresTest < ActiveSupport::TestCase
    SCENARIO_PATH = File.expand_path('../../../scenarios/eh03_dead_reckoning/scenario.json.erb', __dir__)
    FIVE = %w[dev joan conor luis beatrix].freeze
    OUTCOMES = %w[beaten wronged standing altar helped_innocent untouched].freeze
    # The view from the foredeck door at 1280x720 (zoom 2): left of the course bar, above Block/Punch, below the bollards.
    VIEW_X = (3.2..9.7)
    VIEW_Y = (4.0..7.8)

    def self.data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(SCENARIO_PATH)))
    end

    def self.figures
      @figures ||= data.dig('rooms', 'foredeck', 'npcs').reject { |n| n['id'].start_with?('s_deep_') }
    end

    def figures
      self.class.figures
    end

    # Each person's row reads only their own globals plus the shared lost list (the captain/Beatrix twist), so the
    # full 7776-mix walk is not needed: every person in every outcome against two backgrounds (everyone else untouched,
    # everyone else standing), everyone in one outcome, one free, nobody free, and a few fixed-seed random mixes.
    def self.mixes
      @mixes ||= begin
        list = OUTCOMES.map { |o| [o] * 5 }
        %w[untouched standing beaten].each do |bg|
          FIVE.each_index do |i|
            OUTCOMES.each do |o|
              mix = [bg] * 5
              mix[i] = o
              list << mix
            end
          end
        end
        rng = Random.new(3112)
        12.times { list << Array.new(5) { OUTCOMES[rng.rand(OUTCOMES.size)] } }
        list.uniq
      end
    end

    def shows?(npc, globals)
      npc['eventMappings'].any? do |m|
        m['eventPattern'] == 'room_entered:foredeck' && m['setVisible'] == true && holds?(m['condition'], globals)
      end
    end

    def holds?(cond, g)
      cond.split('&&').all? { |t| term(t.strip, g) }
    end

    def term(t, g)
      return !term(t[1..].strip, g) if t.start_with?('!')
      if (m = t.match(/\AglobalVars\.(\w+)\.includes\('([^']*)'\)\z/))
        return g[m[1]].to_s.include?(m[2])
      end
      if (m = t.match(/\AglobalVars\.(\w+)\s*(===|!==)\s*(.+)\z/))
        rhs = { 'true' => true, 'false' => false }.fetch(m[3]) { m[3].delete("'") }
        return m[2] == '===' ? g[m[1]] == rhs : g[m[1]] != rhs
      end
      return !!g[Regexp.last_match(1)] if t =~ /\AglobalVars\.(\w+)\z/

      flunk("unsupported term in a foredeck show row: #{t}")
    end

    def globals_for(mix)
      g = {}
      lost = []
      FIVE.zip(mix).each do |s, o|
        g["pq_#{s}_beaten"] = o == 'beaten'
        g["pq_#{s}_wronged"] = o == 'wronged'
        g["pq_#{s}_helped"] = o == 'altar'
        g["pq_#{s}_revealed"] = o == 'altar'
        g["pq_#{s}_handed"] = %w[altar helped_innocent].include?(o)
        lost << s if %w[wronged standing altar].include?(o)
      end
      g['ship_lost_ids'] = lost.sort.join(',')
      g['ship_grade'] = lost.empty? ? 'best' : 'middle'
      g
    end

    test 'every chosen outcome mix shows each free cultist once, nobody dealt with, and no two figures on one spot' do
      self.class.mixes.each do |mix|
        g = globals_for(mix)
        shown = figures.select { |n| shows?(n, g) }
        FIVE.zip(mix).each do |s, o|
          mine = shown.map { |n| n['id'] }.select { |id| id == "#{s}_bow" || id.start_with?("#{s}_bow_") }
          want = case o
          when 'standing', 'altar' then mine.size == 1 && !mine[0].end_with?('_helped')
          when 'helped_innocent' then mine == ["#{s}_bow_helped"]
          else mine.empty?
          end
          assert want, "#{s} #{o}: shown #{mine.inspect} (mix #{mix.join(',')})"
        end
        shown.combination(2).each do |a, b|
          d = Math.hypot(a['position']['x'] - b['position']['x'], a['position']['y'] - b['position']['y'])
          assert d >= 1.0, "#{a['id']} and #{b['id']} overlap (mix #{mix.join(',')})"
        end
      end
    end

    test 'every person and captain figure stands inside the view from the door' do
      figures.each do |n|
        assert VIEW_X.cover?(n['position']['x']) && VIEW_Y.cover?(n['position']['y']), "#{n['id']} outside the arrival view"
      end
    end

    test 'the show row is first, never once-only, so a reload on the foredeck shows the figures again' do
      figures.each do |n|
        first = n['eventMappings'][0]
        assert_equal ['room_entered:foredeck', true], [first['eventPattern'], first['setVisible']], "#{n['id']} show row"
        n['eventMappings'].select { |m| m['setVisible'] == true }.each do |m|
          assert_not m['onceOnly'], "#{n['id']} show row is once-only"
        end
        assert_equal true, n.dig('behavior', 'initiallyHidden'), "#{n['id']} starts hidden"
      end
    end
  end
end
