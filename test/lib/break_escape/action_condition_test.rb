# frozen_string_literal: true

require 'test_helper'

# The strict action-condition evaluator's Ruby port (deduction plan §5.8): every case of the shared
# conformance file (test/js/fixtures/action_condition/conformance.json, which
# utils/global-condition.js passes too, validator-action-condition-conformance.test.mjs) run through
# BreakEscape::ActionCondition with no node.
module BreakEscape
  class ActionConditionTest < ActiveSupport::TestCase
    FILE = JSON.parse(File.read(Engine.root.join('test/js/fixtures/action_condition/conformance.json')))

    test 'every conformance case parses and evaluates as the JS evaluator does' do
      assert_operator FILE['cases'].length, :>=, 60
      FILE['cases'].each do |c|
        cond = c['condition']
        assert_equal c['wellFormed'], ActionCondition.well_formed?(cond), "well formed: #{cond.inspect}"
        (c['globals'] || FILE['globals']).each_with_index do |g, i|
          assert_equal c['results'][i], ActionCondition.evaluate(cond, g), "#{cond.inspect} under #{g.inspect}"
        end
      end
    end

    test 'globals_in lists the names a condition reads' do
      assert_equal %w[a b], ActionCondition.globals_in('globalVars.a && !globalVars.b || globalVars.a')
      assert_equal [], ActionCondition.globals_in(nil)
    end

    test 'a missing name is undefined, not null' do
      assert ActionCondition.evaluate('globalVars.x === null', { 'x' => nil })
      refute ActionCondition.evaluate('globalVars.x === null', {})
      refute ActionCondition.evaluate('globalVars.x', nil)
    end
  end
end
