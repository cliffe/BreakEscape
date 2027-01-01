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

    # Mapping conditions here are `&&` chains of comparisons on globals (or the event's data); anything else fails the
    # test loudly.
    def holds?(condition, state, data = {})
      return true if condition.nil?

      condition.split('&&').map(&:strip).all? do |clause|
        m = clause.match(/\A(globalVars|data)\.(\w+) (===|!==|>=|<) (true|false|\d+|'[^']*')\z/)
        assert m, "a condition this test cannot read: #{clause}"
        have = (m[1] == 'data' ? data : state)[m[2]]
        want = m[4].start_with?("'") ? m[4][1..-2] : JSON.parse(m[4])
        case m[3]
        when '===' then have == want
        when '!==' then have != want
        when '>=' then have.to_i >= want
        else have.to_i < want
        end
      end
    end

    def fired(npc_id, event, state, data = {})
      mappings(npc_id).select { |m| m['eventPattern'] == event && holds?(m['condition'], state, data) }
    end

    # The handler's rows for one event, applied to the state.
    def deliver(event, state)
      fired('handler', event, state).each { |m| state.merge!(m['setGlobal'] || {}) }
      state
    end

    def auto_offered?(state, event = 'cthulhu_lost')
      fired('captain_run', event, state).any? { |m| m['targetKnot'] == 'cast_off' }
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

    test 'nobody stopped: "Not yet." gets one reminder and keeps the cut on offer' do
      state = ram_ends(state_for('full', none_stopped: true))
      # Closing the chat without choosing changes nothing: talking to her gives the same knot.
      assert_equal [CUT, 'Not yet.'], talk(state)['choices']
      after = talk(state, pick: 'Not yet.')
      refute_includes after['tags'], 'set_global:r_cast_off:true'
      assert_includes after['tags'], 'set_global:r_cast_wait:true'
      state['r_cast_wait'] = true
      # She asks again by opening the same chat: a shouted line was lost in the noise of the ending.
      reminders = fired('captain_run', 'global_variable_changed:r_cast_wait', state)
      assert_equal [[15_000, 'cast_off', true]], reminders.map { |m| m.values_at('delayMs', 'targetKnot', 'onceOnly') }
      assert reminders.first['recheckAtOpen']
      %w[r_cast_off r_closing].each do |g|
        assert_empty fired('captain_run', 'global_variable_changed:r_cast_wait', state.merge(g => true)), g
      end
      assert_includes talk(state)['choices'], CUT
      cut(state)
      assert_equal true, state['r_closing']
    end

    test 'a reload before the cut keeps the offer and does not close' do
      state = state_for('full', none_stopped: true, v_lost_done: true)
      deliver('game_loaded', state)
      assert_equal false, state['r_closing']
      # Her chat comes back by itself on entering the run deck, as often as needed. Loading a game there enters the
      # room too, so a second row on game_loaded would open the same chat twice.
      event = 'room_entered:run_deck'
      assert auto_offered?(state, event)
      refute auto_offered?(state, 'game_loaded'), 'one chat per load'
      rows = fired('captain_run', event, state).select { |m| m['targetKnot'] == 'cast_off' }
      assert_equal 1, rows.size
      assert rows.none? { |m| m['onceOnly'] }
      refute auto_offered?(state.merge('r_cast_off' => true), event), 'after the cut'
      refute auto_offered?(state.merge('r_closing' => true), event), 'once closing'
      refute auto_offered?(state.merge('v_lost_done' => false), event), 'before the ram ends'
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
        %w[game_loaded room_entered:run_deck].each do |event|
          refute auto_offered?(state.merge('v_lost_done' => true), event), "#{label}: #{event}"
        end
        refute_includes talk(state)['choices'], CUT, label
        next unless state['r_lost_go']

        ended = ram_ends(state.dup)
        assert_equal true, ended['r_closing'], "#{label}: at the ram's end"
        refute_includes talk(ended)['choices'], CUT, label
        reloaded = deliver('game_loaded', state.merge('v_lost_done' => true))
        assert_equal true, reloaded['r_closing'], "#{label}: after a reload"
      end
    end

    test 'the run deck task stays on screen from the watch until the closing' do
      completes = lambda do |task|
        sc['triggers'].select { |t| t['actions'].any? { |a| a['type'] == 'complete_task' && a['taskId'] == task } }
                      .map { |t| t['on'] }
      end
      talk_task = sc['objectives'].flat_map { |a| a['tasks'] }.find { |t| t['taskId'] == 'r_talk_run' }
      assert_equal 'r_use_run', talk_task.dig('onComplete', 'unlockTask')
      assert_includes completes.call('r_talk_run'), 'global_variable_changed:r_lost_go'
      assert_equal ['global_variable_changed:r_closing'], completes.call('r_use_run')
    end

    test "the Handler's first word on the Door matches the meter, and only one of the two is ever said" do
      shown = lambda do |state, level|
        fired('handler', 'doom_shown', state, { 'level' => level }).select { |m| m.dig('setGlobal', 'r_door_said') }
                                                                  .map { |m| m.dig('sendTimedMessage', 'message') }
      end
      ajar = sc.dig('doom', 'thresholds', 0, 'at')
      fresh = sc['globalVariables']
      shut = shown.call(fresh, ajar - 1)
      moving = shown.call(fresh, ajar)
      assert_equal 1, shut.size
      assert_equal 1, moving.size
      refute_equal shut, moving
      assert_empty shown.call(fresh.merge('r_door_said' => true), ajar - 1)
      assert_empty shown.call(fresh.merge('r_door_said' => true), ajar)
    end

    test 'the knock-out task is ticked for any suspect knocked out, and skipped only when nobody was' do
      settle = lambda do |more|
        rows = fired('handler', 'global_variable_changed:pq_finale', sc['globalVariables'].merge('pq_finale' => true, **more))
        [rows.any? { |m| m['completeTask'] == 'r_find_cultists' }, rows.any? { |m| m['skipTask'] == 'r_find_cultists' }]
      end
      assert_equal [false, true], settle.call({})
      %w[solheim brooks bell ito karimi].each do |s|
        %w[beaten wronged].each do |k|
          assert_equal [true, false], settle.call({ "pq_#{s}_#{k}" => true }), "#{s} #{k}"
        end
      end
    end

    test 'the cut is not offered before the player has chosen to watch' do
      state = state_for('full', none_stopped: true, r_lost_go: false)
      refute_includes talk(state)['choices'], CUT
    end
  end
end
