# frozen_string_literal: true

require 'test_helper'
require 'json-schema'
require_relative '../../support/deduction_case_scenario'

module BreakEscape
  # F5 (deduction milestone R1): the support scenario the deduction Rails tests build in Ruby is checked
  # against the scenario schema, as the fixture scenarios are in test/js/deduction-fixtures-schema.test.mjs.
  # The EQ3 skeleton bug hid because this scenario wrote a key (`slot` on a fact's `deduction`) the schema
  # rejects, so the code read a field only the tests supplied.
  class DeductionScenarioSchemaTest < ActiveSupport::TestCase
    def schema_errors(data)
      schema = JSON.parse(File.read(BreakEscape::ScenarioSchema::DEFAULT_PATH))
      JSON::Validator.fully_validate(schema, data, strict: false)
    end

    # The support scenario's own `social.deduction` block is the server tests' loose shape (suspect hashes,
    # no labels), not the authored one; the authored shape is checked on the real fixtures. So that block
    # is left out here, and the rooms, triggers, timers and every intel fact (where EQ3 hid) are checked.
    # One known gap is listed by path: flagRewards names grant_facts, which the schema's flagRewards type
    # enum does not (reported in milestone1_R1.md under F5).
    KNOWN = [%r{\AThe property '#/rooms/lobby/objects/3/flagRewards/2/type'}].freeze

    def checked_errors(data)
      data = data.merge('social' => data['social'].reject { |k, _| k == 'deduction' })
      schema_errors(data).reject { |e| KNOWN.any? { |re| e.match?(re) } }
    end

    test 'DeductionCaseScenario.scenario (rooms, triggers, timers, intel facts) is valid against the scenario schema' do
      assert_empty checked_errors(DeductionCaseScenario.scenario)
    end

    test 'the check catches the EQ3 shape: a fact whose deduction block names a slot' do
      data = DeductionCaseScenario.scenario
      data['social']['intelFacts']['c_a_motive']['deduction']['slot'] = 'motive'
      assert_predicate checked_errors(data), :any?
    end
  end
end
