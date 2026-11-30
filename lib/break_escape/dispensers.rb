# frozen_string_literal: true

require 'json'

module BreakEscape
  # Coffee machines, water coolers and fridges the player can take a drink or food from
  # (dispensers: coffee, water, fridge). The server decides everything: whether the id the
  # client names is a real dispenser in a room the player has reached, which item it gives
  # (a fridge picks cake or pizza here, never on the client), and the one-held-per-kind limit.
  # The item is built here from DISPENSED_ITEMS, so nothing in the request reaches the inventory.
  #
  # The kind rule is written twice, here and in public/break_escape/js/systems/dispensers.js
  # (DISPENSER_KINDS). test/unit/break_escape/dispensers_test.rb compares the lists.
  #
  # A dispenser is either a scenario room object, by its id, or Tiled decor in the room's map,
  # by the client's decor id "<roomId>_<imageName>_<tiledObjectId>" (core/rooms.js). Decor ids
  # are checked against the map file itself: the Tiled object must exist with that image.
  module Dispensers
    module_function

    # Base names (image or type with any trailing digits removed) per kind.
    DISPENSER_KINDS = {
      'coffee' => %w[coffee_station coffee_machine qdc_espresso espresso_machine kettle hot_water_boiler drinks_vending],
      'water' => %w[water_cooler water_fountain drinking_fountain uni_fountain],
      'fridge' => %w[qdc_fridge mini_fridge undercounter_fridge fridge staff_fridge]
    }.freeze

    # office-presets.json preset ids (an object's officeType) that are dispensers.
    OFFICE_TYPE_KINDS = { 'coffee' => 'coffee', 'kettle' => 'coffee', 'cooler' => 'water', 'fridge' => 'fridge' }.freeze

    # What each kind gives. Fixed ids: one of each kind held at a time (held? below).
    DISPENSED_ITEMS = {
      'coffee' => [
        { 'id' => 'dispensed_coffee', 'type' => 'coffee', 'name' => 'Coffee', 'sprite' => 'office-misc-cup2' }
      ],
      # No glass-of-water art exists yet; office-misc-cup4 (a glass) stands in until it does.
      'water' => [
        { 'id' => 'dispensed_water', 'type' => 'water_glass', 'name' => 'Glass of water', 'sprite' => 'office-misc-cup4' }
      ],
      'fridge' => [
        { 'id' => 'dispensed_food', 'type' => 'cake1', 'name' => 'Cake', 'sprite' => 'cake1' },
        { 'id' => 'dispensed_food', 'type' => 'pizza_boxes1', 'name' => 'Pizza', 'sprite' => 'pizza_boxes1' }
      ]
    }.freeze

    ID_PATTERN = /\A[A-Za-z0-9_.\-]+\z/.freeze
    ID_MAX = 160
    ROOM_TYPE_PATTERN = /\A[A-Za-z0-9_\-]+\z/.freeze
    MAPS_DIR = File.expand_path('../../public/break_escape/assets/rooms', __dir__)

    # The random source for a fridge's pick. Tests set a seeded Random or a stub with #rand.
    class << self
      attr_writer :rng

      def rng
        @rng ||= Random.new
      end
    end

    # The kind a texture or type name gives ('coffee', 'water', 'fridge'), or nil.
    def kind_for_name(name)
      base = name.to_s.sub(/\d+\z/, '')
      return nil if base.empty?

      DISPENSER_KINDS.each { |kind, bases| return kind if bases.include?(base) }
      nil
    end

    # The kind of a scenario room object, or nil. `dispenses` wins ("coffee", "water", "fridge"
    # or false); then its sprite, type and officeType. A takeable or locked object never is one.
    def kind_for_object(obj)
      return nil unless obj.is_a?(Hash)
      return nil if obj['takeable'] == true || obj['locked'] == true || obj['lockType'].is_a?(String)

      explicit = obj['dispenses']
      return nil if explicit == false
      return explicit if explicit.is_a?(String) && DISPENSER_KINDS.key?(explicit)

      kind_for_name(obj['sprite']) || kind_for_name(obj['type']) || OFFICE_TYPE_KINDS[obj['officeType'].to_s]
    end

    def valid_id?(id)
      id.is_a?(String) && !id.empty? && id.length <= ID_MAX && id.match?(ID_PATTERN)
    end

    # { kind:, room_id: } for a dispenser id in this scenario, or nil.
    def resolve(scenario, dispenser_id, map_loader: method(:load_map))
      return nil unless valid_id?(dispenser_id) && scenario.is_a?(Hash) && scenario['rooms'].is_a?(Hash)

      found = HidingSpots.find_object(scenario, dispenser_id)
      if found
        kind = kind_for_object(found[:object])
        return kind ? { kind: kind, room_id: found[:room_id] } : nil
      end

      resolve_decor(scenario, dispenser_id, map_loader)
    end

    # A decor id: some room's prefix, then "<image>_<tiledId>" naming a placed map object with
    # that image, whose image is a dispenser.
    def resolve_decor(scenario, dispenser_id, map_loader)
      scenario['rooms'].each do |room_id, room|
        prefix = "#{room_id}_"
        next unless room.is_a?(Hash) && dispenser_id.start_with?(prefix)

        m = dispenser_id[prefix.length..].match(/\A(.+)_(\d+)\z/)
        next unless m

        kind = kind_for_name(m[1])
        next unless kind

        map = map_loader.call(room['type'])
        next unless map_has_object?(map, m[1], m[2].to_i)

        return { kind: kind, room_id: room_id }
      end
      nil
    end

    # Whether the map places an object with this Tiled id and image (items and table_items layers,
    # where core/rooms.js draws decor).
    def map_has_object?(map, image, tiled_id)
      return false unless map.is_a?(Hash)

      %w[items table_items tables conditional_items conditional_table_items].any? do |layer_name|
        layer = Array(map['layers']).find { |l| l['name'] == layer_name && l['type'] == 'objectgroup' }
        layer && Array(layer['objects']).any? do |obj|
          obj['id'] == tiled_id && HidingSpots.tiled_image_name(obj, map) == image
        end
      end
    end

    # A room map by room type, parsed once per file and mtime.
    def load_map(room_type)
      type = room_type.to_s
      return nil unless type.match?(ROOM_TYPE_PATTERN)

      path = File.join(MAPS_DIR, "#{type}.json")
      return nil unless File.file?(path)

      @map_cache ||= {}
      mtime = File.mtime(path)
      cached = @map_cache[path]
      return cached[:map] if cached && cached[:mtime] == mtime

      map = JSON.parse(File.read(path))
      @map_cache[path] = { mtime: mtime, map: map }
      map
    rescue JSON::ParserError, SystemCallError
      nil
    end

    # The item this kind gives now: a fresh copy of the one choice, or a random one of several.
    def item_for(kind, rng: self.rng)
      choices = DISPENSED_ITEMS[kind]
      return nil unless choices

      pick = choices.length == 1 ? choices.first : choices[rng.rand(choices.length)]
      pick.merge('takeable' => true, 'consumable' => true, 'dispensed' => true, 'dispensedFrom' => kind)
    end

    # Whether the inventory already holds this kind's item.
    def held?(inventory, kind)
      ids = DISPENSED_ITEMS.fetch(kind, []).map { |i| i['id'] }.uniq
      Array(inventory).any? { |item| item.is_a?(Hash) && ids.include?(item['id']) }
    end

    # Ids the server mints; a client add naming one is refused (it never comes from a scenario).
    def dispensed_id?(id)
      DISPENSED_ITEMS.values.flatten.any? { |i| i['id'] == id }
    end
  end
end
