# frozen_string_literal: true

# Heard-of techniques (js/systems/heard-techniques.js). A `mentionsTechniques` list on an item,
# text file or post, and a `#heard:<id>` ink tag, name keys of the top-level `techniques`
# registry. An id that is not there is dropped without a word in play, so it is an error here.
# Two entry points called by scripts/validate_scenario.rb: check_heard_mentions (the scenario)
# and check_ink_heard_tags (each ink file).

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
      node.each do |key, child|
        here = path.empty? ? key.to_s : "#{path}.#{key}"
        next walk.call(child, here) unless key == 'mentionsTechniques'

        Array(child).each do |id|
          next if known.include?(id)

          issues << "❌ ERROR: scenario.json.erb '#{here}' names technique '#{id}', which is not in 'techniques'."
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
      next if known.include?(id)

      "❌ ERROR: '#{source_ink_path}' line #{i + 1}: '#heard:#{id}' names a technique that is not in 'techniques'."
    end
  end
end
