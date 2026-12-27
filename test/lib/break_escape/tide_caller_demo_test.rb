# frozen_string_literal: true

require 'test_helper'
require 'break_escape/tide_event_model'

# test_tide_caller: a list read out costs at the server's next check, and the debrief globals agree with it.
class TideCallerDemoTest < ActiveSupport::TestCase
  DIR = BreakEscape::Engine.root.join('scenarios/test_tide_caller')
  MIN = 60_000

  def demo
    @demo ||= JSON.parse(BreakEscape::ScenarioBinding.render(File.read(DIR.join('scenario.json.erb'))))
  end

  def step(state, ms, globals = {}, tasks = [])
    BreakEscape::TideEventModel.step(state, peak_rise: 2, active_ms: ms, globals: globals, tasks_done: tasks)
  end

  def ringing
    cfg = BreakEscape::TideEventModel.config_in(demo)
    state = BreakEscape::TideEventModel.fresh_state(cfg, { 'ev_1' => 'caller' })
    assert_equal({ 'tc_caller_due' => true }, step(state, 0))
    step(state, 1000, { 'tc_caller_warned' => true })
    state
  end

  test 'a list read out is charged once, also when the end bell rings first' do
    [{}, { 'tc_finale' => true }].each do |extra|
      state = ringing
      globals = { 'tc_caller_warned' => true, 'tc_caller_gave' => true }.merge(extra)
      assert_equal({ 'tc_caller_cost' => true }, step(state, 2000, globals))
      assert_equal({}, step(state, 5 * MIN, globals.merge('tc_caller_cost' => true)))
    end
  end

  test 'an ignored call still costs at the deadline, and a dealt-with one never does' do
    state = ringing
    assert_equal({}, step(state, MIN, { 'tc_caller_warned' => true }))
    assert_equal({ 'tc_caller_cost' => true }, step(state, 2 * MIN + 1000, { 'tc_caller_warned' => true }))
    assert_equal({}, step(ringing, 5 * MIN, { 'tc_caller_warned' => true }, ['tc_caller_fixed']))
  end

  test 'every read-out choice in the ink sets the lostTo global, and only those' do
    ink = File.read(DIR.join('ink/tc_caller.ink'))
    choices = ink.split(/^\s*(?=\+ )/).drop(1)
    given = choices.select { |c| c.include?('#set_global:tc_caller_gave:true') }.map { |c| c[/\[(.*?)\]/, 1] }
    assert_equal ["All right, here's the list.", "All right, I'll read it to you on that line."], given
  end
end
