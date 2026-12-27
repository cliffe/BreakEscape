# frozen_string_literal: true

# Tray pins (inventory.js trayItemPinSlots). One entry point, check_tray_pins, called by
# scripts/validate_scenario.rb. "trayPinned": true on a held item keeps its tray slot beside
# the Notepad and phone. At most TRAY_MAX_ITEM_PINS items are pinned, in strip order; the
# Notepad and phone are pinned anyway, so the flag does nothing on them.

TRAY_MAX_ITEM_PINS = 2 # inventory.js TRAY_MAX_ITEM_PINS
TRAY_ALWAYS_PINNED_TYPES = %w[notepad phone].freeze

def tray_pins_walk(node, path, &block)
  case node
  when Hash
    block.call(node, path)
    node.each { |k, v| tray_pins_walk(v, "#{path}.#{k}", &block) }
  when Array
    node.each_with_index { |v, i| tray_pins_walk(v, "#{path}[#{i}]", &block) }
  end
end

def check_tray_pins(json_data)
  issues = []
  return issues unless json_data.is_a?(Hash)

  pinned = []
  tray_pins_walk(json_data, '$') do |node, path|
    next unless node.key?('trayPinned')

    where = node['id'].is_a?(String) ? "'#{node['id']}'" : path
    value = node['trayPinned']
    unless [true, false].include?(value)
      issues << "❌ ERROR: tray pins: #{where}: trayPinned must be true or false"
      next
    end
    next unless value

    if TRAY_ALWAYS_PINNED_TYPES.include?(node['type'])
      issues << "⚠️ WARNING: tray pins: #{where}: a #{node['type']} is always pinned; trayPinned does nothing here"
      next
    end
    # The same item may be listed once per player role: count it once
    pinned << (node['id'].is_a?(String) ? node['id'] : path)
  end
  pinned.uniq!
  if pinned.size > TRAY_MAX_ITEM_PINS
    issues << "⚠️ WARNING: tray pins: #{pinned.size} items have trayPinned (#{pinned.join(', ')}); " \
              "only the first #{TRAY_MAX_ITEM_PINS} held, in tray order, are pinned"
  end
  issues
end
