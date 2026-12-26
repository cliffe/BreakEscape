# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# T5 tide events: the validator's checks, the server-only twin and the hidden fix task (EH1 ruling 1), on the demo.
class ValidateTideEventsTest < ActiveSupport::TestCase
  PATH = BreakEscape::Engine.root.join('scenarios/test_tide_queue/scenario.json.erb')

  def demo
    JSON.parse(BreakEscape::ScenarioBinding.render(File.read(PATH)))
  end

  test 'the demo passes, and a scenario without the block is not checked' do
    assert_empty check_tide_events(demo)
    assert_empty check_tide_events({})
  end

  test 'errors: undeclared or non-false server-only global, marks out of order, unknown fixed, open fix aim, no deal' do
    d = demo
    d['globalVariables'].delete('tq_lights_cost')
    d['globalVariables']['tq_lights_due'] = true
    d['tideEvents']['marks'].reverse!
    d['tideEvents']['marks'][1]['fixed'] = 'nope'
    d['objectives'][1]['scored'] = true
    d['tideEvents']['pool'].pop
    text = check_tide_events(d).join("\n")
    ["'tq_lights_cost' is not declared", "'tq_lights_due' must be declared false", 'ascending order of peakRise',
     "fixed event 'nope'", 'scored', 'cannot fill the slots'].each { |s| assert_includes text, s }
  end

  test 'the validator server-owned set has every pool due and cost and the fixed due, as Game does' do
    data = demo
    owned = scenario_server_owned_globals(data)
    %w[tq_lights_due tq_lights_cost tq_caller_due tq_caller_cost tq_deep_due].each { |n| assert_includes owned, n }
    refute_includes owned, 'tq_lights_warned'
    game = BreakEscape::Game.new(scenario_data: data.deep_dup, player_state: {})
    game.send(:prepare_scenario_data!)
    game.send(:initialize_player_state)
    assert_equal owned, game.client_unwritable_global_names.map(&:to_s).to_set
  end
end
