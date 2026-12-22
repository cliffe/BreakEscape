# frozen_string_literal: true

require 'json'

# Room objects the game would have to find a spot for itself: no free map slot and no "position".
# Mirrors the slot matching in core/rooms.js (TiledItemPool and
# processScenarioObjectsWithConditionalMatching): an object claims a free map sprite of its base
# type, trying "as-type:X" alone, else its "sprite" then its "type"; tableItems claim by "type".
# Only counts matter here, so layer order is ignored. scripts/room_gen/slot_audit.py lists which
# slot each object takes. Relies on geom_type_to_tilemap from validate_scenario.rb.
UNPLACED_SLOT_LAYERS = %w[items table_items conditional_items conditional_table_items].freeze

# { base type => number of sprites of it in the room map }, or nil when the map can't be read.
def room_slot_counts(path)
  map = JSON.parse(File.read(path))
  images = {}
  map['tilesets'].each do |set|
    Array(set['tiles']).each do |tile|
      images[set['firstgid'] + tile['id']] = File.basename(tile['image'], '.*') if tile['image']
    end
  end
  counts = Hash.new(0)
  map['layers'].each do |layer|
    next unless UNPLACED_SLOT_LAYERS.include?(layer['name'])
    Array(layer['objects']).each do |object|
      image = images[object['gid']] or next
      base = image.sub(/\d+\z/, '')
      base = "notes#{image[/\d+/]}" if base == 'note'
      counts[base] += 1
    end
  end
  counts
rescue Errno::ENOENT, JSON::ParserError
  nil
end

# Takes the first key with a free slot; false when there is none.
def claim_room_slot(free, keys)
  key = keys.find { |k| k.is_a?(String) && free[k].to_i.positive? }
  free[key] -= 1 if key
  !key.nil?
end

def check_unplaced_objects(json_data, repo_root)
  return [] unless json_data.is_a?(Hash) && json_data['rooms'].is_a?(Hash)

  type_map = geom_type_to_tilemap(repo_root)
  slots = {}
  issues = []
  json_data['rooms'].each do |room_id, room|
    next unless room.is_a?(Hash) && (file = type_map[room['type']])

    slots[file] = room_slot_counts(File.join(repo_root, 'public/break_escape/assets/rooms', file)) unless slots.key?(file)
    next unless slots[file]

    free = slots[file].dup
    Array(room['objects']).each do |object|
      # Never a room sprite of its own: a patch-panel jack, or a plant's hidden console.
      next unless object.is_a?(Hash) && !object['panelOf'] && !object['hiddenWith']

      position = object['position']
      placed = position.is_a?(Hash) && %w[x y px py].any? { |k| position.key?(k) }
      if object['type'] == 'table' && object['tableItems'].is_a?(Array)
        object['tableItems'].each { |item| claim_room_slot(free, [item['type']]) if item.is_a?(Hash) }
        # Without a sprite or coordinates it pairs with a map table; a sprite alone lands anywhere.
        next unless object['sprite'] && !placed
      else
        as_type = position[/\Aas-type:(.*)/, 1] if position.is_a?(String)
        keys = as_type ? [as_type] : [object['sprite'], object['type']]
        next if claim_room_slot(free, keys) || placed
      end

      issues << "⚠️ WARNING: rooms/#{room_id} '#{object['name'] || object['id'] || object['type']}' has no map slot " \
                'and no "position", so the game picks a spot for it, which can be anywhere on the floor. Add a "position" (tiles from the ' \
                'room\'s top-left) on or beside the furniture it belongs to.'
    end
  end
  issues
end
