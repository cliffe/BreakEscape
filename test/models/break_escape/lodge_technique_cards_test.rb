require 'test_helper'

module BreakEscape
  # EH1 lodge: all ten technique cards can be got in play, whatever role the player has (or none).
  # A role's starting cards don't count; the shared starting kit does, as every player has it. A card
  # in someone's itemsHeld counts only if an ink file hands it over. Prints technique keys and places only.
  class LodgeTechniqueCardsTest < ActiveSupport::TestCase
    SCENARIO_DIR = File.expand_path('../../../scenarios/eh_lodge', __dir__)
    TECHNIQUES = %w[default_logins missing_updates guessable_passwords shared_accounts leftover_accounts
                    read_in_clear urgency cover_story borrowed_authority fake_page].freeze

    # [technique, card id, path] for every technique card anywhere in the rendered scenario
    def cards_in(node, path = [], out = [])
      case node
      when Hash
        out << [node['technique_card'], node['id'], path] if node['type'] == 'technique_card'
        node.each { |key, value| cards_in(value, path + [key], out) }
      when Array
        node.each_with_index { |value, i| cards_in(value, path + [i], out) }
      end
      out
    end

    test 'each of the ten cards has a source that needs no role' do
      data = JSON.parse(ScenarioBinding.render(File.read(File.join(SCENARIO_DIR, 'scenario.json.erb'))))
      ink = Dir[File.join(SCENARIO_DIR, 'ink', '*.ink')].map { |f| File.read(f) }.join("\n")
      found = cards_in(data).reject { |_, _, path| path.include?('playerRoles') }
      reachable = found.select do |_, id, path|
        !path.include?('itemsHeld') || ink.match?(/give_item:technique_card:#{Regexp.escape(id.to_s)}\b/)
      end

      sources = reachable.group_by(&:first).transform_values { |rows| rows.map { |_, _, path| path.first(4).join('/') } }
      puts sources.sort.map { |key, places| "#{key}: #{places.join(', ')}" } if ENV['VERBOSE_CARDS']
      assert_equal [], TECHNIQUES - sources.keys, 'techniques with no source in play'
    end
  end
end
