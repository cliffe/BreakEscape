require 'test_helper'

module BreakEscape
  # FR_SIGNOFF: the night log's sign-off prompt. A knock-out is settled a few seconds later, so while anyone is down and
  # not yet settled the prompt carries the wait line in place of the advice; each wait ends at the settle or on a 20 s
  # timer (after the knock-out, or after a load). Runs the log's action list the way apply-actions.js does: every action
  # whose condition holds, in order, with each set_global seen by the next condition.
  class Eh03SignoffWaitTest < ActiveSupport::TestCase
    PATH = BreakEscape::Engine.root.join('scenarios/eh03_dead_reckoning/scenario.json.erb')
    CREW = %w[dev joan conor luis beatrix].freeze
    WAIT = "Someone you've knocked out hasn't been dealt with yet."

    setup do
      @data = JSON.parse(ScenarioBinding.render(File.read(PATH)))
      @log = @data['rooms']['bridge']['objects'].find { |o| o['id'] == 'night_log' }
      @handler = @data['rooms']['bridge']['npcs'].find { |n| n['id'] == 'handler' }
    end

    # && and || only, no brackets (utils/global-condition.js evaluateActionCondition).
    def holds?(cond, g)
      return true if cond.nil?

      cond.split('||').any? do |alt|
        alt.split('&&').all? do |term|
          m = term.strip.match(/\Aglobal[Vv]ars\.(\w+)\s*(===|!==|>=|<=)\s*(\S+)\z/)
          assert m, "term not understood: #{term}"
          left = g[m[1]]
          right = JSON.parse(m[3])
          case m[2]
          when '===' then left == right
          when '!==' then left != right
          when '>=' then left.is_a?(Numeric) && left >= right
          when '<=' then left.is_a?(Numeric) && left <= right
          end
        end
      end
    end

    def prompts(globals)
      g = @data['globalVariables'].merge(globals)
      shown = []
      @log['triggerOnInteract'].each do |a|
        next unless holds?(a['condition'], g)

        g[a['key']] = a['value'] if a['type'] == 'set_global'
        shown << a['text'] if a['type'] == 'confirm_action'
      end
      shown
    end

    def one(globals)
      shown = prompts(globals)
      assert_equal 1, shown.size, "#{globals}: #{shown.size} prompts"
      shown.first
    end

    test 'the wait row is declared and its globals start false' do
      assert_equal 0, @data['globalVariables']['s_adv_p']
      CREW.each { |s| assert_equal false, @data['globalVariables']["s_ko_waited_#{s}"] }
    end

    test "a signed log's look caption says it is signed" do
      variant = @log['observationVariants'].find { |v| v['condition'].include?('pq_last_bell') }
      assert_includes variant['observations'] || variant['text'] || variant['value'], 'signed'
    end

    test 'down and not settled shows only the wait line, and signing stays open' do
      CREW.each do |s|
        text = one("s_down_#{s}" => true)
        assert_includes text, WAIT
        assert_includes text, 'Sign off the night'
      end
    end

    test 'two down at once waits until both are settled or timed out' do
      assert_includes one('s_down_dev' => true, 's_down_joan' => true), WAIT
      assert_includes one('s_down_dev' => true, 's_down_joan' => true, 'pq_dev_beaten' => true), WAIT
      refute_includes one('s_down_dev' => true, 's_down_joan' => true, 'pq_dev_beaten' => true, 's_ko_waited_joan' => true), WAIT
    end

    test 'settled, timed out, or never down: advice, never the wait' do
      CREW.each do |s|
        [{ "pq_#{s}_beaten" => true }, { "pq_#{s}_wronged" => true }, { "s_ko_waited_#{s}" => true }].each do |extra|
          refute_includes one({ "s_down_#{s}" => true }.merge(extra)), WAIT
        end
        # refused or failed settle: the timer ends it with nothing settled
        refute_includes one("s_down_#{s}" => true, "s_ko_waited_#{s}" => true, "pq_#{s}_lost" => true), WAIT
        # already revealed: a knock-out settles nothing, so no wait
        assert @data['globalVariables'].key?("pq_#{s}_revealed"), "pq_#{s}_revealed is not declared"
        refute_includes one("s_down_#{s}" => true, "pq_#{s}_handed" => true, "pq_#{s}_revealed" => true), WAIT
      end
      refute_includes one({}), WAIT
    end

    test 'every state gives exactly one prompt' do
      CREW.each do |s|
        [true, false].product([true, false], [true, false], [true, false]).each do |down, waited, beaten, wronged|
          one("s_down_#{s}" => down, "s_ko_waited_#{s}" => waited, "pq_#{s}_beaten" => beaten && !wronged,
              "pq_#{s}_wronged" => wronged && !beaten)
        end
      end
    end

    test 'each wait ends 20 s after the knock-out and again after any load' do
      rows = @handler['eventMappings']
      CREW.each do |s|
        ko = rows.find { |m| m['eventPattern'] == "npc_ko:#{s}" && m.dig('setGlobal', "s_ko_waited_#{s}") == true }
        load = rows.find { |m| m['eventPattern'] == 'game_loaded' && m.dig('setGlobal', "s_ko_waited_#{s}") == true }
        [ko, load].each do |m|
          assert m, "no timer row for #{s}"
          assert_equal 20_000, m['delayMs']
          assert_equal true, m['fireDuringMinigame']
        end
        refute load['onceOnly'], 'the load row must run on every load'
        assert_equal "globalVars.s_down_#{s} === true && globalVars.s_ko_waited_#{s} !== true", load['condition']
      end
      # appended last: only the later PLAYB and PLAY1 rows (waking line, held prompt, favour off) come after them
      last = rows.rindex { |m| m['eventPattern'] == 'game_loaded' && m.dig('setGlobal', 's_ko_waited_beatrix') == true }
      rows[(last + 1)..].each do |m|
        keys = Array(m['actions']).map { |a| a['key'] } + (m['setGlobal'] || {}).keys
        assert keys.any? { |k| k.to_s.start_with?('s_lost_', 's_ko_scene_', 's_ko_fav_told_', 's_log_held', 's_adv_') }, m['eventPattern']
      end
    end

    # PLAYB 2: the prompt waits while a knock-out's scene is due or open, and shows when it closes.
    test 'a log opened while a knock-out scene is due or open shows nothing, and is held' do
      CREW.each do |s|
        g = { "s_down_#{s}" => true, "s_ko_scene_#{s}" => true }
        assert_equal [], prompts(g), s
        held = @data['globalVariables'].merge(g)
        @log['triggerOnInteract'].each do |a|
          held[a['key']] = a['value'] if a['type'] == 'set_global' && holds?(a['condition'], held)
        end
        assert_equal true, held['s_log_held'], s
      end
    end

    test 'the scene closing shows the held prompt once, with the same words as the log' do
      rows = @handler['eventMappings']
      CREW.each do |s|
        on = rows.find { |m| m['eventPattern'] == "npc_ko:#{s}" && m.dig('setGlobal', "s_ko_scene_#{s}") == true }
        off = rows.find { |m| m['eventPattern'] == "npc_ko:#{s}" && m.dig('setGlobal', "s_ko_scene_#{s}") == false }
        assert on && off, s
        assert_nil on['delayMs']
        assert_operator off['delayMs'], :>, 3000, 'clears after the scene opens'
        refute off['fireDuringMinigame'], 'the clear waits for the open chat to close'
        show = rows.find { |m| m['eventPattern'] == "global_variable_changed:s_ko_scene_#{s}" }
        assert_equal 'value === false && globalVars.s_log_held === true', show['condition']
        assert_equal @log['triggerOnInteract'], show['actions']
        load = rows.find { |m| m['eventPattern'] == 'game_loaded' && m['condition'] == "globalVars.s_ko_scene_#{s} === true" }
        assert_equal [['s_log_held', false], ["s_ko_scene_#{s}", false]], load['actions'].map { |a| [a['key'], a['value']] }
        # the released prompt, run with the scene closed, gives exactly one prompt
        one("s_down_#{s}" => true, "s_ko_scene_#{s}" => false, 's_log_held' => true)
      end
    end

    # PLAYB 3: once signed the log never asks again; it says it is signed (a toast and its label).
    SIGNED_LINE = "The night's log is signed. The calls you made stand."

    def hints(globals)
      g = @data['globalVariables'].merge(globals)
      @log['triggerOnInteract'].filter_map do |a|
        next unless holds?(a['condition'], g)

        g[a['key']] = a['value'] if a['type'] == 'set_global'
        a['message'] if a['type'] == 'hint'
      end
    end

    test 'a signed log shows no prompt and says it is signed, in every state; an unsigned one never says so' do
      CREW.each do |s|
        [{}, { "s_down_#{s}" => true }, { "s_ko_scene_#{s}" => true }, { "pq_#{s}_beaten" => true },
         { "pq_#{s}_wronged" => true }, { "s_down_#{s}" => true, "s_ko_waited_#{s}" => true }].each do |extra|
          assert_equal [], prompts(extra.merge('pq_last_bell' => true)), "#{s} #{extra}"
          assert_equal [SIGNED_LINE], hints(extra.merge('pq_last_bell' => true)), "#{s} #{extra}"
          assert_equal [], hints(extra), "#{s} #{extra}: not signed"
        end
      end
      variants = @log['observationVariants']
      assert_equal 1, variants.size
      assert_equal 'globalVars.pq_last_bell === true', variants.first['condition']
      assert_includes variants.first['value'], 'It is signed'
      refute_includes @data['scenario_brief'], 'When you are done, sign off'
    end
  end
end
