# frozen_string_literal: true

require 'json'

module BreakEscape
  # Coffee machines, water coolers and fridges the player can take a drink or food from
  # (dispensers: coffee, water, fridge). The server decides everything: whether the id the
  # client names is a real dispenser in a room the player has reached, which item it gives
  # (a fridge picks cake or pizza here, never on the client), and the one-held-per-kind limit.
  # The item is built here from DISPENSED_ITEMS, so nothing in the request reaches the inventory.
  #
  # The kind and role rules are written twice, here and in public/break_escape/js/systems/
  # dispensers.js (DISPENSER_KINDS, ROLE_FIELDS, OUT_OF_PLAY_FIELDS, offers()).
  # test/unit/break_escape/dispensers_test.rb compares the lists.
  #
  # A dispenser is either a scenario room object, by its id, or Tiled decor in the room's map,
  # by the client's decor id "<roomId>_<imageName>_<tiledObjectId>" (core/rooms.js). Decor ids
  # are checked against the decor the client draws from the map (HidingSpots.drawn_decor).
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
      # water_glass1: office-misc-cup4's glass recoloured blue (owner pick, 2 Dec 2026).
      'water' => [
        { 'id' => 'dispensed_water', 'type' => 'water_glass', 'name' => 'Glass of water', 'sprite' => 'water_glass1' }
      ],
      'fridge' => [
        # Food is droppable and an NPC magnet, like the cake and pizza scenarios hand out
        # (test_needs_sims, m06): the player can put it down where hungry staff crowd round it.
        # Same affordance numbers as those placed copies.
        { 'id' => 'dispensed_food', 'type' => 'cake1', 'name' => 'Cake', 'sprite' => 'cake1', 'droppable' => true,
          'affordance' => {
            'satisfies' => %w[hunger social], 'restores' => 40, 'useSeconds' => 12, 'capacity' => 3, 'chatter' => 'cake',
            'useSound' => 'eat_snack', 'magnet' => { 'tempt' => 45, 'servings' => 2, 'perPerson' => 1 }
          } },
        { 'id' => 'dispensed_food', 'type' => 'pizza_boxes1', 'name' => 'Pizza', 'sprite' => 'pizza_boxes1', 'droppable' => true,
          'affordance' => {
            'satisfies' => %w[hunger], 'restores' => 60, 'useSeconds' => 12,
            'magnet' => { 'tempt' => 60, 'servings' => 2, 'perPerson' => 1 }
          } }
      ]
    }.freeze

    # The fields of a held item the dispenser answer repeats back (DispenserUse#dispense!): exactly
    # what item_for mints. The client takes the answer as a whole inventory item, so every minted
    # field is here; anything else found on the stored copy stays on the server.
    HELD_ANSWER_KEYS = %w[id type name sprite takeable consumable dispensed dispensedFrom droppable affordance].freeze

    # A dropped dispensed item stands in the room under "<held id>__drop_<token>", so a second
    # drop never shares an id (and a room object) with the first. The held id is still the one
    # the inventory and the one-held limit know.
    DROP_ID_SEPARATOR = '__drop_'
    DROP_TOKEN_PATTERN = /\A[a-z0-9]{1,16}\z/.freeze
    # Dropped dispensed copies kept per room (Game#add_item_to_room!): a further drop evicts the
    # oldest, with its droppedItems id and its <id>_servings global. Mirrored in item-drop.js.
    MAX_DROP_COPIES_PER_ROOM = 5

    # Fields that give an object another job. One with any of these set does not dispense,
    # except a readable one (readable: true, maybe with text) and nothing else: the client
    # offers it "Take something to eat" beside "Read it" (the lab's p2_fridge).
    ROLE_FIELDS = %w[readable text contents locked lockType triggerOnInteract onInteract actions requires
                     interactionGate hasFingerprint].freeze
    READ_ROLE_FIELDS = %w[readable text].freeze
    # rooms.js copies these onto the sprite, and the client never interacts with a sprite that
    # is inactive, hidden or not interactable, so false on any of them means not a dispenser.
    OUT_OF_PLAY_FIELDS = %w[active visible interactable].freeze

    ID_PATTERN = /\A[A-Za-z0-9_.\-]+\z/.freeze
    ID_MAX = 160
    ROOM_TYPE_PATTERN = /\A[A-Za-z0-9_\-]+\z/.freeze
    MAPS_DIR = File.expand_path('../../public/break_escape/assets/rooms', __dir__)
    # Room types whose map file is named differently from the type: the client loads these
    # keys from these files (core/game.js tilemapTiledJSON). Without it the server looked for
    # room_it.json, found nothing on a case-sensitive disk, and refused every IT-room cup and
    # decor dispenser (m01 touch play, 24 Dec). dispensers_test keeps it in step with game.js.
    MAP_FILE_FOR_TYPE = { 'room_it' => 'room_IT' }.freeze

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
    # or false); then its sprite, type and officeType. A takeable or locked object never is one,
    # nor one out of play (OUT_OF_PLAY_FIELDS false).
    def kind_for_object(obj)
      return nil unless obj.is_a?(Hash)
      return nil if obj['takeable'] == true || obj['locked'] == true || obj['lockType'].is_a?(String)
      return nil if OUT_OF_PLAY_FIELDS.any? { |f| obj[f] == false }

      explicit = obj['dispenses']
      return nil if explicit == false
      return explicit if explicit.is_a?(String) && DISPENSER_KINDS.key?(explicit)

      kind_for_name(obj['sprite']) || kind_for_name(obj['type']) || OFFICE_TYPE_KINDS[obj['officeType'].to_s]
    end

    # Whether a role field is set: a non-empty list, or anything but nil, false and ''
    # (dispensers.js roleSet).
    def role_set?(value)
      return !value.empty? if value.is_a?(Array)

      !value.nil? && value != false && value != ''
    end

    # Whether the client lets the player take from this object: no other job, or readable
    # (true) as its only one (dispensers.js offers: claims or readableKind).
    def offered?(obj)
      roles = ROLE_FIELDS.select { |f| role_set?(obj[f]) }
      roles.empty? || (obj['readable'] == true && (roles - READ_ROLE_FIELDS).empty?)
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
        return kind && offered?(found[:object]) ? { kind: kind, room_id: found[:room_id] } : nil
      end

      resolve_decor(scenario, dispenser_id, map_loader)
    end

    # True only when the scenario sets ambientConsumables to boolean false (nil, absent, true,
    # "false" and 0 all leave map decor on, as the client's `=== false` does). Also read by the
    # inventory add, which refuses a decor cup under the same switch.
    def ambient_consumables_off?(scenario)
      scenario.is_a?(Hash) && scenario['ambientConsumables'] == false
    end

    # A decor id: some room's prefix, then the id of a Tiled object the client draws in that
    # room (HidingSpots.drawn_decor: the takeover and start-item skips, never a conditional
    # layer; the tables layer counts, a fridge there is drawn and clicked), whose image is a
    # dispenser.
    #
    # A scenario that sets ambientConsumables: false (a mystery whose map props are not leads)
    # has no decor dispensers: the client already offers none (dispensers.js kindOf), and the
    # server refuses a crafted POST for one the same way (not_a_dispenser). A scenario-object
    # dispenser is resolved before this and is unaffected.
    def resolve_decor(scenario, dispenser_id, map_loader)
      return nil if ambient_consumables_off?(scenario)

      spot = decor_spot(scenario, dispenser_id, map_loader, with_tables: true)
      kind = spot && kind_for_name(spot[:image])
      kind ? { kind: kind, room_id: spot[:room_id] } : nil
    end

    # { room_id:, image: } for a decor id: the Tiled object the client draws in the room whose id
    # prefixes it (HidingSpots.drawn_decor), or nil. Shared by resolve_decor and decor_cup_room.
    def decor_spot(scenario, decor_id, map_loader, with_tables: false)
      return nil unless valid_id?(decor_id) && scenario.is_a?(Hash) && scenario['rooms'].is_a?(Hash)

      scenario['rooms'].each do |room_id, room|
        next unless room.is_a?(Hash) && decor_id.start_with?("#{room_id}_")

        spot = HidingSpots.drawn_decor(map_loader.call(room['type']), room_id, scenario, with_tables: with_tables).find { |d| d[:id] == decor_id }
        return { room_id: room_id, image: spot[:image] } if spot
      end
      nil
    end

    # The room a picked-up map decor cup stands in, or nil when the add is no honest decor cup:
    # the switch is off, the id names an authored room object (that item takes the normal checks),
    # or the id is not a Tiled item the client draws in a scenario room with this cup image (the
    # client's id is "<room>_<image>_<tiled id>" and its type the image, core/rooms.js). Only the
    # items and table_items layers hold cups, so the tables layer is not read. The caller checks
    # the room is reached.
    def decor_cup_room(scenario, decor_id, cup_type, cup_types, map_loader: method(:load_map))
      return nil if ambient_consumables_off?(scenario) || !cup_types.include?(cup_type)
      return nil if HidingSpots.find_object(scenario, decor_id)

      spot = decor_spot(scenario, decor_id, map_loader)
      spot && spot[:image] == cup_type ? spot[:room_id] : nil
    end

    # A room map by room type, parsed once per file and mtime.
    def load_map(room_type)
      type = room_type.to_s
      return nil unless type.match?(ROOM_TYPE_PATTERN)

      path = File.join(MAPS_DIR, "#{MAP_FILE_FOR_TYPE.fetch(type, type)}.json")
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

    # The values a scenario dispenser's opt-in `lure` field may take. "nearest": food this
    # dispenser gives, once dropped, goes to the hungry NPC nearest the drop first, and word of
    # mouth about it is skipped (npc-needs.js, magnet.lure). No field, or any other value, keeps
    # the open scramble (everyone who sees it goes, the first to arrive eats).
    LURE_MODES = %w[nearest].freeze

    # The item this kind gives now: a fresh copy of the one choice, or a random one of several.
    # `lure` (a LURE_MODES value from the dispenser object) is stamped on the item's magnet block;
    # with nil, or a food with no magnet, the item is exactly as without the argument.
    def item_for(kind, rng: self.rng, lure: nil)
      choices = DISPENSED_ITEMS[kind]
      return nil unless choices

      pick = choices.length == 1 ? choices.first : choices[rng.rand(choices.length)]
      item = pick.merge('takeable' => true, 'consumable' => true, 'dispensed' => true, 'dispensedFrom' => kind)
      return item unless LURE_MODES.include?(lure) && item.dig('affordance', 'magnet').is_a?(Hash)

      magnet = item['affordance']['magnet'].merge('lure' => lure)
      item.merge('affordance' => item['affordance'].merge('magnet' => magnet))
    end

    # The lure mode a scenario room object dispenser sets ("nearest"), or nil. Only a scenario
    # object can set it (decor has no fields), and only a LURE_MODES value counts.
    def lure_for(scenario, dispenser_id)
      return nil unless valid_id?(dispenser_id) && scenario.is_a?(Hash) && scenario['rooms'].is_a?(Hash)

      mode = HidingSpots.find_object(scenario, dispenser_id)&.dig(:object, 'lure')
      LURE_MODES.include?(mode) ? mode : nil
    end

    # Whether the inventory already holds this kind's item.
    def held?(inventory, kind)
      !held_item(inventory, kind).nil?
    end

    # The inventory's item of this kind, or nil.
    def held_item(inventory, kind)
      ids = DISPENSED_ITEMS.fetch(kind, []).map { |i| i['id'] }.uniq
      Array(inventory).find { |item| item.is_a?(Hash) && ids.include?(item['id']) }
    end

    # Ids the server mints; a client add naming one is refused (it never comes from a scenario).
    # A dropped copy's id ("dispensed_food__drop_x") counts too.
    def dispensed_id?(id)
      !minted_id_for(id).nil?
    end

    # True for a dropped copy's id ("dispensed_food__drop_x"), not the held id itself.
    def drop_copy_id?(id)
      id.is_a?(String) && id.include?(DROP_ID_SEPARATOR) && !minted_id_for(id).nil?
    end

    # The held id behind an id the server mints: the id itself, or a dropped copy's prefix.
    # nil for anything else.
    def minted_id_for(id)
      return nil unless id.is_a?(String)

      held, sep, token = id.partition(DROP_ID_SEPARATOR)
      held = id if sep.empty?
      return nil unless DISPENSED_ITEMS.values.flatten.any? { |i| i['id'] == held }
      return nil unless sep.empty? || token.match?(DROP_TOKEN_PATTERN)

      held
    end
  end
end
