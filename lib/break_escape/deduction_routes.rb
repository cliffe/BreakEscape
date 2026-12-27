# frozen_string_literal: true

require 'json'

module BreakEscape
  # Deduction routes (deduction plan §4.1, §5.14, §8): *room of a route* and the numbered cell grants
  # of a source. The validator (DL8, DL30 and the derived sets, scripts/validate_social/deduction.rb)
  # and the server's claim check (`deduction/fact`) both call it, so they place a route the same way
  # and number a source's grants the same way as the route-form rewrite.
  #
  # A room is a room id, NONE (a KO drop: an item an NPC gives up only when knocked out, so the
  # server can place no room) or nil (unknown: the validator warns "route room unknown; set room").
  #
  # Ink is read through `story_texts:`, a callable `npc_hash -> [String]` (the NPC's .ink source or
  # compiled story, and its JSON record). The server and the validator each resolve a storyPath their
  # own way, as for AccessWork.offer_texts; the default reads the NPC's JSON record only.
  #
  # Plain Ruby, no ActiveSupport, on the scenario hash (String keys).
  module DeductionRoutes
    NONE = :none
    # The fixed globals the backup recovery minigame writes
    # (minigames/backup-recovery/backup-recovery-minigame.js:336-342)
    BACKUP_GLOBALS = %w[backup_restore_initiated backup_recovery_source recovery_eta_hours backup_reinfected].freeze
    # The forensic data platform's defaults when reviewedVar or confirmedVar is absent
    FDP_DEFAULTS = { 'reviewedVar' => 'fdp_reviewed', 'confirmedVar' => 'forensic_chain_verified' }.freeze
    # The sources whose cell grants can be claimed (§5.5's claim table) and the list each runs
    CLAIM_SOURCES = %w[object trigger timer].freeze
    # A tag in an .ink source (`# give_item:x`), a compiled story (`"^give_item:x"`) or an old
    # compiled tag (`{"#": "give_item:x"}`); the parameter ends at a quote, a backslash, a line
    # break or the next `#`
    TAG_LEAD = %r{(?:\#|\^|"\#"\s*:\s*")\s*}.freeze
    GIVE_ITEM_RE = /#{TAG_LEAD}give_item(?![\w-])(?:\s*:\s*([^"\\\n#]*))?/.freeze
    GIVE_INVENTORY_RE = /#{TAG_LEAD}give_npc_inventory_items(?![\w-])(?:\s*:([^"\\\n#]*))?/.freeze

    module_function

    # ---------------------------------------------------------------- scenario walks

    def rooms(scenario)
      r = scenario.is_a?(Hash) ? scenario['rooms'] : nil
      r.is_a?(Hash) ? r.select { |_id, room| room.is_a?(Hash) } : {}
    end

    def list(value)
      value.is_a?(Array) ? value.select { |v| v.is_a?(Hash) } : []
    end

    # Every object in a room, containers' contents included, depth first in document order
    def each_room_object(room, &block)
      walk_objects(list(room['objects']), &block)
    end

    def walk_objects(objects, &block)
      objects.each do |obj|
        block.call(obj)
        walk_objects(list(obj['contents']), &block)
      end
    end

    def room_npcs(room)
      list(room['npcs'])
    end

    def npc_room(scenario, npc_id)
      rooms(scenario).each { |rid, room| return rid if room_npcs(room).any? { |n| n['id'] == npc_id } }
      nil
    end

    # The room whose objects (or a container's contents there) hold the object or item
    def object_room(scenario, object_id)
      return nil if object_id.nil?

      rooms(scenario).each do |rid, room|
        each_room_object(room) { |obj| return rid if obj['id'] == object_id }
      end
      nil
    end

    def find_object(scenario, object_id)
      rooms(scenario).each_value do |room|
        each_room_object(room) { |obj| return obj if obj['id'] == object_id }
      end
      nil
    end

    def intel_facts(scenario)
      f = scenario.is_a?(Hash) ? scenario.dig('social', 'intelFacts') : nil
      f.is_a?(Hash) ? f : {}
    end

    # MCI slice B R2 (M1): `debriefText` is the past-tense line for a hearsay item that proved false, so it states
    # the answer. It leaves every entry the browser gets during play and ships with the reveal (hearsay_debrief_lines).
    # A route's `closedText` leaves too: it reaches the browser only through the case view's `quietText`, and only for
    # a route that is closed now (DeductionCase#deduction_reach_cells).
    def strip_debrief_text!(entry)
      return entry unless entry.is_a?(Hash)

      entry.delete('debriefText')
      routes = entry['deduction'].is_a?(Hash) ? entry['deduction']['routes'] : nil
      routes.each { |r| r.delete('closedText') if r.is_a?(Hash) } if routes.is_a?(Array)
      entry
    end

    # fact id => authored debriefText, for the hearsay facts that carry one. Reveal-only.
    def hearsay_debrief_lines(scenario)
      intel_facts(scenario).each_with_object({}) do |(id, entry), out|
        next unless entry.is_a?(Hash) && entry['hearsay'].is_a?(Hash)

        line = entry['debriefText']
        out[id] = line if line.is_a?(String) && !line.strip.empty?
      end
    end

    def deduction(scenario)
      d = scenario.is_a?(Hash) ? scenario.dig('social', 'deduction') : nil
      d.is_a?(Hash) ? d : {}
    end

    # The cells: intel facts with a `deduction` hash
    def cell_ids(scenario)
      intel_facts(scenario).select { |_id, entry| entry.is_a?(Hash) && entry['deduction'].is_a?(Hash) }.keys
    end

    # ---------------------------------------------------------------- give_item, judged per item

    def default_story_texts(npc)
      [JSON.generate(npc.reject { |k, _| k == 'itemsHeld' })]
    end

    def texts_for(npc, story_texts)
      texts = story_texts ? story_texts.call(npc) : default_story_texts(npc)
      Array(texts).select { |t| t.is_a?(String) }
    end

    # The itemsHeld entry a `#give_item` parameter hands over, as giveItem does
    # (npc-game-bridge.js giveItem): the first entry of the type and, if given, the selector (id,
    # opens_lock, key_id or name, case-insensitive); a bare tag gives nothing, since the game refuses it
    # (chat-helpers.js: "give_item requires item type parameter")
    def given_entry(held, param)
      param = param.to_s.strip
      return nil if param.empty?

      type, selector = param.split(/[|:]/).map(&:strip)
      selector = nil if selector.nil? || selector.empty?
      held.find do |item|
        next false unless item['type'] == type
        next true unless selector

        [item['id'], item['opens_lock'], item['key_id'], item['name']].any? do |v|
          v && !v.to_s.empty? && v.to_s.downcase == selector.downcase
        end
      end
    end

    # Whether some tag in the NPC's story hands this itemsHeld entry over (a gift or trade)
    def hands_over?(npc, item, story_texts: nil)
      held = list(npc['itemsHeld'])
      texts_for(npc, story_texts).any? do |text|
        text.scan(GIVE_ITEM_RE).any? { |(param)| given_entry(held, param).equal?(item) } ||
          text.scan(GIVE_INVENTORY_RE).any? do |(param)|
            types = param.to_s.split(',').map(&:strip).reject(&:empty?)
            types.empty? || types.include?(item['type'])
          end
      end
    end

    # Each itemsHeld entry of each NPC, with its nested itemsHeld and contents under the same
    # top-level entry: yields (room id, npc, top-level entry, item)
    def each_held_item(scenario)
      rooms(scenario).each do |rid, room|
        room_npcs(room).each do |npc|
          list(npc['itemsHeld']).each do |top|
            walk_held(top) { |item| yield rid, npc, top, item }
          end
        end
      end
    end

    def walk_held(item, &block)
      block.call(item)
      (list(item['itemsHeld']) + list(item['contents'])).each { |inner| walk_held(inner, &block) }
    end

    # The room an item id is placed in: a room object or contents gives that room; an NPC-held item
    # gives that NPC's room when its story hands it over, else NONE. nil when the id is nowhere.
    def item_room(scenario, item_id, story_texts: nil)
      room = object_room(scenario, item_id)
      return room if room

      each_held_item(scenario) do |rid, npc, top, item|
        next unless item['id'] == item_id

        return hands_over?(npc, top, story_texts: story_texts) ? rid : NONE
      end
      nil
    end

    # Every item whose revealsFacts names the fact: [{ 'item', 'holder', 'room' }]. A room item
    # takes its room; an NPC-held item takes the NPC's room when some #give_item of that NPC hands
    # it over, else NONE (a KO drop, §8).
    def revealing_items(scenario, fact, story_texts: nil)
      out = []
      reveals = ->(item) { item['revealsFacts'].is_a?(Array) && item['revealsFacts'].include?(fact) }
      rooms(scenario).each do |rid, room|
        each_room_object(room) { |obj| out << { 'item' => obj, 'holder' => nil, 'room' => rid } if reveals.call(obj) }
      end
      each_held_item(scenario) do |rid, npc, top, item|
        next unless reveals.call(item)

        room = hands_over?(npc, top, story_texts: story_texts) ? rid : NONE
        out << { 'item' => item, 'holder' => npc['id'], 'room' => room }
      end
      out
    end

    # ---------------------------------------------------------------- room of a route

    # §8 *room of a route*: `room` if given; npc, object, favour and trigger inferred; anything
    # else (timer, osint, mail, unknown ids) nil.
    def room_of(scenario, route, story_texts: nil)
      return nil unless route.is_a?(Hash)
      return route['room'] if route['room'].is_a?(String) && !route['room'].empty?

      id = route['id']
      case route['via']
      when 'npc' then npc_room(scenario, id)
      when 'object' then object_room(scenario, id)
      when 'favour' then favour_room(scenario, id)
      when 'trigger'
        trigger = list(scenario['triggers']).find { |t| t['id'] == id }
        trigger ? trigger_room(scenario, trigger, story_texts: story_texts) : nil
      end
    end

    def favour_room(scenario, suspect_id)
      favour = deduction(scenario)['favours']
      favour = favour.is_a?(Hash) ? favour[suspect_id] : nil
      room = favour.is_a?(Hash) ? favour['room'] : nil
      room.is_a?(String) && !room.empty? ? room : nil
    end

    # A trigger's room, inferred from its event and `where`
    def trigger_room(scenario, trigger, story_texts: nil)
      return nil unless trigger.is_a?(Hash)

      where = trigger['where'].is_a?(Hash) ? trigger['where'] : {}
      event = trigger['on'].is_a?(String) ? trigger['on'] : ''
      %w[objectId itemId].each do |key|
        next unless where[key].is_a?(String)

        room = item_room(scenario, where[key], story_texts: story_texts)
        return room if room
      end
      if event.match?(/\Acard_(?:cloned|emulated)(?::|\z)/) && where['cardName'].is_a?(String)
        room = card_holder_room(scenario, where['cardName'])
        return room if room
      end
      return where['connectedRoom'] if where['connectedRoom'].is_a?(String) && !where['connectedRoom'].empty?

      event_room(scenario, event)
    end

    def event_room(scenario, event)
      return nil if event.end_with?('*')

      if (m = event.match(/\Aroom_entered:(.+)\z/))
        return m[1]
      end
      if (m = event.match(/\Aglobal_variable_changed:(.+)\z/))
        return global_writer_room(scenario, m[1])
      end
      nil
    end

    # The room of the NPC whose itemsHeld or rfidCard has a card of that name (a clone takes its
    # name from rfidCard, `name` else `card_id`: chat-helpers.js clone_keycard)
    def card_holder_room(scenario, card_name)
      rooms(scenario).each do |rid, room|
        room_npcs(room).each do |npc|
          card = npc['rfidCard']
          return rid if card.is_a?(Hash) && (card['name'] || card['card_id']) == card_name

          found = false
          list(npc['itemsHeld']).each { |top| walk_held(top) { |item| found ||= item['name'] == card_name } }
          return rid if found
        end
      end
      nil
    end

    # The room of the object whose completion writes the global: a set_global in a
    # completionActions or triggerOnInteract list (log filter, B's badge log), a stateWrites map
    # (shredded document, claims terminal), a forensic_data_platform's reviewedVar or confirmedVar
    # (or their defaults), or, for the backup recovery minigame's fixed globals, the scenario's
    # backup_recovery object
    def global_writer_room(scenario, name)
      rooms(scenario).each do |rid, room|
        each_room_object(room) { |obj| return rid if writes_global?(obj, name) }
      end
      return nil unless BACKUP_GLOBALS.include?(name)

      rooms(scenario).each do |rid, room|
        each_room_object(room) { |obj| return rid if object_type(obj) == 'backup_recovery' }
      end
      nil
    end

    def object_type(obj)
      sd = obj['scenarioData']
      obj['type'] || (sd.is_a?(Hash) ? sd['type'] : nil)
    end

    def writes_global?(obj, name)
      return true if object_type(obj) == 'forensic_data_platform' && fdp_globals(obj).include?(name)

      found = false
      each_own_hash(obj) do |h|
        %w[completionActions triggerOnInteract].each do |key|
          found ||= actions_set_global?(h[key], name)
        end
        found ||= h['stateWrites'].is_a?(Hash) && h['stateWrites'].value?(name)
      end
      found
    end

    def fdp_globals(obj)
      sd = obj['scenarioData']
      md = obj['minigameData'] || (sd.is_a?(Hash) ? sd['minigameData'] : nil)
      md = {} unless md.is_a?(Hash)
      FDP_DEFAULTS.map { |key, default| md[key].is_a?(String) && !md[key].empty? ? md[key] : default }
    end

    # Every hash inside an object, not descending into its contents (they are objects of their own)
    def each_own_hash(node, top: true, &block)
      case node
      when Hash
        block.call(node)
        node.each { |k, v| each_own_hash(v, top: false, &block) unless top && k == 'contents' }
      when Array
        node.each { |v| each_own_hash(v, top: false, &block) }
      end
    end

    def actions_set_global?(actions, name)
      list(actions).any? do |a|
        (a['type'] == 'set_global' && a['key'] == name) ||
          (a['type'] == 'confirm_action' && actions_set_global?(a['onConfirm'], name))
      end
    end

    # ---------------------------------------------------------------- cell grants

    # The action list of a claimable source: an object's triggerOnInteract, a top-level triggers
    # entry's actions, a timer's actions. nil for any other via or an unknown id.
    def source_actions(scenario, via, id)
      return nil unless scenario.is_a?(Hash)

      case via
      when 'object'
        obj = find_object(scenario, id)
        obj ? obj['triggerOnInteract'] : nil
      when 'trigger' then (list(scenario['triggers']).find { |t| t['id'] == id } || {})['actions']
      when 'timer' then (list(scenario['timers']).find { |t| t['id'] == id } || {})['actions']
      end
    end

    # The numbered cell grants of one source (§4.1): walking its action list in document order, with
    # a confirm_action's onConfirm list in place, each grant_fact naming a cell and each grant_facts
    # holding one takes the next number from 0. [{ 'n', 'facts' (the cell ids only), 'action' }].
    def cell_grants(scenario, via, id)
      return [] unless CLAIM_SOURCES.include?(via)

      cells = cell_ids(scenario)
      out = []
      number_grants(source_actions(scenario, via, id), cells, out)
      out
    end

    def number_grants(actions, cells, out)
      list(actions).each do |action|
        case action['type']
        when 'grant_fact'
          out << grant_entry(out, [action['fact']], action) if cells.include?(action['fact'])
        when 'grant_facts'
          ids = fact_ids(action['facts']).select { |f| cells.include?(f) }
          out << grant_entry(out, ids, action) unless ids.empty?
        when 'confirm_action'
          number_grants(action['onConfirm'], cells, out)
        end
      end
    end

    # The ids a grant_facts action's `facts` names, however the author wrote it: an array, a lone
    # string (coerced, as the earning side does) or an object (its keys, so they are withheld and never
    # shipped). X3 R3-1, R3-3.
    def fact_ids(facts)
      (facts.is_a?(Hash) ? facts.keys : Array(facts)).grep(String)
    end

    def grant_entry(out, facts, action)
      { 'n' => out.length, 'facts' => facts, 'action' => action }
    end
  end
end
