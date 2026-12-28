# frozen_string_literal: true

# Heard-of techniques (js/systems/heard-techniques.js). A `mentionsTechniques` list on an item,
# text file or post, and a `#heard:<id>` ink tag, name keys of the top-level `techniques`
# registry. An id that is not there is dropped without a word in play, so it is an error here.
# Two entry points called by scripts/validate_scenario.rb: check_heard_mentions (the scenario)
# and check_ink_heard_tags (each ink file). The browser's store and the server also drop an id
# that is not HEARD_ID, even a registered one. A technique card with a click of its own is an
# error too: cards are reached only on the Techniques page, so that click can never happen.

# js/systems/heard-techniques.js ID and NetworkModel::HEARD_MAX's pattern (network_model.rb)
HEARD_ID = /\A[a-z0-9_]{1,64}\z/
HEARD_ID_WORDS = 'the game drops it (lower-case letters, digits and _ only, at most 64)'
# Item keys that make a tap on the item do something (interactions.js handleObjectInteraction).
# onPickup and onRead run as the card is taken, so they are fine
CARD_CLICK_KEYS = %w[triggerOnInteract onInteract readable contents locked droppable wearable
                     consumable healAmount minigameData interactionType].freeze

def heard_technique_ids(json_data)
  map = json_data['techniques']
  map.is_a?(Hash) ? map.keys.reject { |k| k.start_with?('_') } : []
end

def check_heard_mentions(json_data)
  known = heard_technique_ids(json_data)
  issues = []
  walk = lambda do |node, path|
    case node
    when Array then node.each_with_index { |child, i| walk.call(child, "#{path}[#{i}]") }
    when Hash
      if node['type'] == 'technique_card'
        CARD_CLICK_KEYS.each do |k|
          next if [nil, false].include?(node[k])

          issues << "❌ ERROR: scenario.json.erb '#{path}' is a technique_card with '#{k}': cards are reached " \
                    'only on the Techniques page, so it never happens.'
        end
      end
      node.each do |key, child|
        here = path.empty? ? key.to_s : "#{path}.#{key}"
        next walk.call(child, here) unless key == 'mentionsTechniques'

        Array(child).each do |id|
          if !known.include?(id)
            issues << "❌ ERROR: scenario.json.erb '#{here}' names technique '#{id}', which is not in 'techniques'."
          elsif !HEARD_ID.match?(id)
            issues << "❌ ERROR: scenario.json.erb '#{here}' names technique '#{id}': #{HEARD_ID_WORDS}."
          end
        end
      end
    end
  end
  walk.call(json_data, '')
  issues
end

def check_ink_heard_tags(ink_lines, source_ink_path, json_data)
  known = heard_technique_ids(json_data)
  ink_lines.each_with_index.flat_map do |line, i|
    line.sub(%r{//.*}, '').scan(/#\s*heard\b:?([^#\n\]]*)/).filter_map do |(raw)|
      id = raw.strip
      at = "❌ ERROR: '#{source_ink_path}' line #{i + 1}: '#heard:#{id}'"
      if !known.include?(id)
        "#{at} names a technique that is not in 'techniques'."
      elsif !HEARD_ID.match?(id)
        "#{at}: #{HEARD_ID_WORDS}."
      end
    end
  end
end
