# frozen_string_literal: true

require 'test_helper'
require 'open3'

module BreakEscape
  # R'lyeh with nobody stopped (full grade): after the lost ram the closing waits until the player cuts the mooring line.
  # Reads the real rendered mappings and runs the captain's compiled ink. No DB, no game.
  class Eh04CastOffTest < ActiveSupport::TestCase
    DIR = File.expand_path('../../../scenarios/eh04_rlyeh', __dir__)
    ROOT = File.expand_path('../../..', __dir__)
    CUT = 'Cut the line.'

    # Talks to the captain from `start` with the given globals; takes the choice named `pick`, if any.
    TALK_JS = <<~JS
      const fs = require('fs'), vm = require('vm');
      const [lib, ink, vars, pick] = process.argv.slice(1);
      const module_ = { exports: {} };
      vm.runInThisContext('(function (module, exports) {' + fs.readFileSync(lib, 'utf8') + '\\n})')(module_, module_.exports);
      const story = new module_.exports.Story(fs.readFileSync(ink, 'utf8').replace(/^\\uFEFF/, ''));
      for (const [k, v] of Object.entries(JSON.parse(vars))) story.variablesState[k] = v;
      story.ChoosePathString('start');
      const tags = [];
      const read = () => { while (story.canContinue) { story.Continue(); tags.push(...story.currentTags); } };
      read();
      const choices = story.currentChoices.map((c) => c.text);
      if (pick) { story.ChooseChoiceIndex(choices.indexOf(pick)); read(); }
      console.log(JSON.stringify({ choices, tags }));
    JS

    class << self
      def scenario
        @scenario ||= JSON.parse(ScenarioBinding.render(File.read(File.join(DIR, 'scenario.json.erb'))))
      end
    end

    def sc
      self.class.scenario
    end

    def mappings(npc_id)
      npc = sc['rooms'].values.flat_map { |r| Array(r['npcs']) }.find { |n| n['id'] == npc_id }
      assert npc, "no NPC #{npc_id}"
      Array(npc['eventMappings'])
    end

    # Mapping conditions here are `&&` chains of comparisons on globals; anything else fails the test loudly.
    def holds?(condition, state)
      return true if condition.nil?

      condition.split('&&').map(&:strip).all? do |clause|
        m = clause.match(/\AglobalVars\.(\w+) (===|!==|>=) (true|false|\d+|'[^']*')\z/)
        assert m, "a condition this test cannot read: #{clause}"
        have = state[m[1]]
        want = m[3].start_with?("'") ? m[3][1..-2] : JSON.parse(m[3])
        case m[2]
        when '===' then have == want
        when '!==' then have != want
        else have.to_i >= want
        end
      end
    end

    def fired(npc_id, event, state)
      mappings(npc_id).select { |m| m['eventPattern'] == event && holds?(m['condition'], state) }
    end

    # The handler's rows for one event, applied to the state.
    def deliver(event, state)
      fired('handler', event, state).each { |m| state.merge!(m['setGlobal'] || {}) }
      state
    end

    def auto_offered?(state)
      fired('captain_run', 'cthulhu_lost', state).any? { |m| m['targetKnot'] == 'cast_off' }
    end

    def talk(state, pick: nil)
      vars = state.slice('rlyeh_grade', 'r_none_stopped', 'r_lost_go', 'v_lost_done', 'r_cast_off', 'r_closing')
      out, err, status = Open3.capture3('node', '-e', TALK_JS, '--',
                                        File.join(ROOT, 'public/break_escape/assets/vendor/ink.js'),
                                        File.join(DIR, 'ink/r_captain_run.json'), JSON.generate(vars), pick.to_s)
      assert status.success?, "the captain's ink did not run: #{err.lines.last(5).join}"
      JSON.parse(out)
    end

    def state_for(grade, none_stopped:, **more)
      sc['globalVariables'].merge('rlyeh_grade' => grade, 'r_none_stopped' => none_stopped, 'r_lost_go' => true)
                           .merge(more.transform_keys(&:to_s))
    end

    # The player takes the cut: her chat's tags set the global, and its change is delivered.
    def cut(state)
      result = talk(state, pick: CUT)
      assert_includes result['tags'], 'set_global:r_cast_off:true'
      state['r_cast_off'] = true
      deliver('global_variable_changed:r_cast_off', state)
    end

    # The lost ram ends: the fight writes its global, then sends the event.
    def ram_ends(state)
      state['v_lost_done'] = true
      deliver('cthulhu_lost', state)
    end

    test 'nobody stopped: she offers the cut when the lost ram ends, and cutting reaches the closing' do
      state = state_for('full', none_stopped: true)
      assert auto_offered?(state), 'her chat opens by itself on the ram ending'
      ram_ends(state)
      assert_equal false, state['r_closing'], 'the closing waits for the cut'
      assert_includes talk(state)['choices'], CUT
      cut(state)
      assert_equal true, state['r_closing']
      refute_includes talk(state)['choices'], CUT
    end

    test 'nobody stopped: leaving her keeps the cut on offer' do
      state = ram_ends(state_for('full', none_stopped: true))
      after = talk(state, pick: 'Leave her.')
      refute_includes after['tags'], 'set_global:r_cast_off:true'
      assert_includes talk(state)['choices'], CUT
      cut(state)
      assert_equal true, state['r_closing']
    end

    test 'a reload before the cut keeps the offer and does not close' do
      state = state_for('full', none_stopped: true, v_lost_done: true)
      deliver('game_loaded', state)
      assert_equal false, state['r_closing']
      assert_includes talk(state)['choices'], CUT
      cut(state)
      assert_equal true, state['r_closing']
    end

    test 'a reload after the cut goes straight to the closing' do
      state = state_for('full', none_stopped: true, v_lost_done: true, r_cast_off: true)
      deliver('game_loaded', state)
      assert_equal true, state['r_closing']
      refute_includes talk(state)['choices'], CUT
    end

    test 'no other route offers the cut, and each lost route still closes' do
      lost = [['full', false], ['fed', true], ['fed', false]]
      won = [['best', false], ['middle', false]]
      (lost + won).each do |grade, none_stopped|
        label = "#{grade}, nobody stopped #{none_stopped}"
        state = state_for(grade, none_stopped: none_stopped, r_lost_go: lost.include?([grade, none_stopped]))
        refute auto_offered?(state), label
        refute_includes talk(state)['choices'], CUT, label
        next unless state['r_lost_go']

        ended = ram_ends(state.dup)
        assert_equal true, ended['r_closing'], "#{label}: at the ram's end"
        refute_includes talk(ended)['choices'], CUT, label
        reloaded = deliver('game_loaded', state.merge('v_lost_done' => true))
        assert_equal true, reloaded['r_closing'], "#{label}: after a reload"
      end
    end

    test 'the cut is not offered before the player has chosen to watch' do
      state = state_for('full', none_stopped: true, r_lost_go: false)
      refute_includes talk(state)['choices'], CUT
    end
  end
end
