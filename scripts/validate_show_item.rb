# frozen_string_literal: true

# The ink tag `#show_item:<item>` (js/ui/item-flash.js): the item's icon over the conversation for a
# moment. <item> is a held item's id, type or sprite, or else the name of an object image that
# js/core/game.js loads. The browser shows nothing for anything else, without a word:
# check_ink_show_item_tags (each ink file), called by scripts/validate_scenario.rb.

SHOW_ITEM_NAME = /\A[A-Za-z0-9_-]{1,64}\z/.freeze
SHOW_ITEM_GAME_JS = File.expand_path('../public/break_escape/js/core/game.js', __dir__)

# The object images loaded by name at start (literal this.load.image calls only)
def show_item_loaded_images(game_js = SHOW_ITEM_GAME_JS)
  File.read(game_js, encoding: 'UTF-8').scan(%r{load\.image\('([A-Za-z0-9_-]+)',\s*'objects/}).flatten
end

# Every hash in the scenario with a string `type`: rooms' objects, containers' contents, start items,
# NPC held items. The picture is chosen the way item-flash.js chooses it from the bag.
def show_item_candidates(json_data)
  out = []
  walk = lambda do |node|
    case node
    when Hash
      out << node if node['type'].is_a?(String)
      node.each_value { |v| walk.call(v) }
    when Array
      node.each { |v| walk.call(v) }
    end
  end
  walk.call(json_data)
  out
end

# The scenario items <name> could mean, in item-flash.js's order: id, then type, then sprite
def show_item_matches(name, json_data)
  items = show_item_candidates(json_data)
  %w[id type sprite].each do |field|
    hits = items.select { |it| it[field] == name }
    return hits unless hits.empty?
  end
  []
end

def show_item_held_at_start?(hits, json_data)
  start = Array(json_data.is_a?(Hash) ? json_data['startItemsInInventory'] : nil)
  # Notes go to the Notepad, not the bag, so they are never held as items
  hits.any? { |hit| start.any? { |s| s.equal?(hit) } && !hit['type'].match?(/\Anotes\d*\z/) }
end

# nil, or the message for one well-formed name
def show_item_problem(name, json_data, images, at)
  hits = show_item_matches(name, json_data)
  return nil if show_item_held_at_start?(hits, json_data)

  if images.include?(name)
    nil
  elsif hits.empty?
    "❌ ERROR: #{at} has no picture the browser can load: no item of that name and " \
      'no object image loaded by that name in js/core/game.js.'
  else
    "⚠️ WARNING: #{at} shows nothing unless the player holds the item by then; " \
      'to show it before that, name a loaded object image.'
  end
end

# Source lines with // and /* */ comments blanked, line numbers kept
def show_item_code_lines(ink_lines)
  text = ink_lines.map { |l| l.chomp }.join("\n")
  text = text.gsub(%r{/\*.*?(\*/|\z)|//[^\n]*}m) { |c| "\n" * c.count("\n") }
  text.split("\n", -1)
end

def check_ink_show_item_tags(ink_lines, source_ink_path, json_data, game_js: SHOW_ITEM_GAME_JS)
  images = nil
  show_item_code_lines(ink_lines).each_with_index.flat_map do |line, i|
    line.scan(/#\s*show_item\b(:?)([^#\n\]]*)/).filter_map do |(colon, raw)|
      name = raw.strip
      at = "'#{source_ink_path}' line #{i + 1}: '#show_item:#{name}'"
      if colon.empty? || name.empty?
        "❌ ERROR: #{at} names no item; write #show_item:<item id, type or image name>."
      elsif !SHOW_ITEM_NAME.match?(name)
        "❌ ERROR: #{at}: the name may hold only letters, digits, '_' and '-'."
      else
        show_item_problem(name, json_data, images ||= show_item_loaded_images(game_js), at)
      end
    end
  end
end
