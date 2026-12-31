# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'
require_relative '../support/blank_cards_scenario'

# social.people[].usualPlace: the casebook person page's "Usually in" line.
class ValidateUsualPlaceTest < ActiveSupport::TestCase
  SCHEMA = File.expand_path('../../scripts/scenario-schema.json', __dir__)

  def issues_for(value)
    data = BlankCardsScenario.data
    data['social'] ||= {}
    data['social']['people'] = [{ 'id' => 'test_ada', 'name' => 'Ada', 'usualPlace' => value }]
    validate_json(data, SCHEMA).grep(/usualPlace/)
  end

  test 'a string of up to 60 characters passes; a longer one or a non-string does not' do
    assert_empty issues_for('x' * 60)
    assert_not_empty issues_for('x' * 61)
    assert_not_empty issues_for(['the snug'])
  end
end
