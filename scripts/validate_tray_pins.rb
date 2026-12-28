# frozen_string_literal: true

# Tray pins (ui/inventory-bag-model.js). One entry point, check_tray_pins, called by
# scripts/validate_scenario.rb. "trayPinned": true on a held item makes it one of the player's
# starting pins: it sits in the strip after the kit until the player pins or unpins something.
# At most TRAY_MAX_ITEM_PINS items are pinned, the first held. The kit has places of its own, so
# the flag does nothing on a kit item.

TRAY_MAX_ITEM_PINS = 2 # inventory-bag-model.js MAX_PINS
# Item types the kit takes (inventory-bag-model.js kitKind); a key goes onto the key ring
TRAY_KIT_TYPES = %w[notepad phone key key_ring revolver].freeze

# What makes this item part of the kit, in words, or nil
def tray_kit_reason(node)
  return "a #{node['type']}" if TRAY_KIT_TYPES.include?(node['type'])
  return 'the laptop (laptopDesktop)' if node['laptopDesktop'] == true

  data = node['minigameData']
  'the casebook' if node['type'] == 'case-file' && data.is_a?(Hash) && data['mode'] == 'deduction'
end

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

    kit = tray_kit_reason(node)
    if kit
      issues << "⚠️ WARNING: tray pins: #{where}: #{kit} already has a place in the kit; trayPinned does nothing here"
      next
    end
    # The same item may be listed once per player role: count it once
    pinned << (node['id'].is_a?(String) ? node['id'] : path)
  end
  pinned.uniq!
  if pinned.size > TRAY_MAX_ITEM_PINS
    issues << "⚠️ WARNING: tray pins: #{pinned.size} items have trayPinned (#{pinned.join(', ')}); " \
              "only the first #{TRAY_MAX_ITEM_PINS} held start pinned"
  end
  issues
end
