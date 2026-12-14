# frozen_string_literal: true

# Run by tools/pq_lodge_diff.rb through `rails runner` (RAILS_ENV=test). Builds unsaved eh_lodge games, deals fixtures
# when the scenario has roleSets, and prints {"A": [key paths], ...} of the public bootstrap as the last JSON line.
# Writes nothing to the database.
require 'json'
require_relative 'pq_lodge_diff'

data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(File.join(PqLodgeDiff::ROOT, PqLodgeDiff::SCENARIO))))
out = {}
ARGV.fetch(0, 'main').split(',').each do |fx|
  game = BreakEscape::Game.new(scenario_data: JSON.parse(JSON.generate(data)))
  game.deal_deduction_case!(seed: 1, fixture: fx) unless fx == 'main'
  view = JSON.parse(JSON.generate(game.filtered_scenario_for_bootstrap))
  out[fx] = PqLodgeDiff.key_paths(view).uniq.sort
end
puts JSON.generate(out)
