# frozen_string_literal: true

module BreakEscape
  # Mythos hints on locked things (tmp/handover/hack1/MYTHOS_HINTS.md): POST /games/:id/mythos/hint
  # { kind: 'door'|'object', id, buy }. The assistant gives one line about a locked door or object that is
  # not a hackable machine: what the lock is and one way to open it, written from mission data on every
  # ask. Only in a mission with networkView.assistant; the controller answers 404 elsewhere.
  #
  # Answers:
  #   quote  -> { success, cost: 0|100, bought }, plus `line` only when the cost is 0
  #   buy    -> { success, line, charged }; `charged` is true the first time only
  # Anything refused, hidden, unknown, already open or marked `mythosHint: false` gets the same free
  # NOTHING line, which says nothing about why.
  #
  # A line is at most two sentences: what the lock needs, then who or where. It may say: the lock as the
  # page already shows it (pin count, pad length, how tries are limited), the player's own bag, and what a person offers anyone who talks to them, with the room they
  # are in. Never a code, key pattern or password, and never which object, room or person has a written
  # code: only the kind of thing it is on, and whether that is in a room the player has been into.
  # Nothing here reads the case's truth, a suspect's guilt, a quest (whose payout depends on guilt) or
  # onBackfire, so the line is the same whoever is guilty.
  #
  # `mythosHints` in player_state (the ids bought) is written only by mythos_hint!; sync_state merges
  # only its named sections, so a page can neither add nor clear it.
  #
  # Author setting for tools that reach the player in a conversation or by a favour, and for givers
  # whose offer depends on the role (networkView.assistant.hintGivers):
  #   "hintGivers": [
  #     { "giver": "maggie", "item": "lockpick", "how": "favour", "roles": ["scholar"],
  #       "closedBy": "maggie_fought", "openedBy": "maggie_asked", "favour": "maggie", "opens": ["archive_key"] }
  #   ]
  # giver: an NPC id. item: the tool's item type (lockpick, key, keycard, rfid_cloner...). how: favour,
  # ask (lent or given when asked) or copy (a card copied while talking); default ask. roles: the role ids
  # offered this tool (absent: every role). closedBy: a global (or list) that, once true, ends the offer.
  # openedBy: a global (or list) that must be true before the offer can be taken. favour: a
  # social.deduction.favours key whose offered and done state also applies. opens: for a key or card,
  # the lock refs (key_id, opens_lock or card_id) it opens. A mission without hintGivers validates and
  # plays as before. In a mission with player roles, an NPC's itemsHeld is never read as a giver (it lists
  # every role's version); only hintGivers, or what a knocked-out NPC dropped, name a person there.
  module MythosHints
    extend ActiveSupport::Concern

    HINT_COST = 100
    STATE_KEY = 'mythosHints'
    MAX_BOUGHT = 500
    MAX_GIVERS = 100
    KINDS = %w[door object].freeze
    # The lock types a hint speaks to (a blank lockType is a key lock). The page outlines only these:
    # HINT_LOCK_TYPES in public/break_escape/js/systems/mythos-cast.js, checked against this by a test.
    LOCK_KINDS = { 'key' => :key, 'rfid' => :rfid, 'pin' => :code, 'password' => :code }.freeze
    HOW = %w[favour ask copy].freeze
    NOTHING = 'Nothing useful to add about this one.'
    # A room the player has not been into is never named, for a kept item or a person alike
    UNREACHED = "in a room you haven't been into yet"
    NUMBER_WORDS = %w[zero one two three four five six seven eight nine ten].freeze
    KEY_TYPES = %w[key].freeze
    CARD_TYPES = %w[keycard].freeze
    # The kind of thing a written code is on, by the source object's type (never its name or room)
    SOURCE_KINDS = {
      'notes' => 'a note', 'note' => 'a note', 'letter' => 'a letter', 'book' => 'a book', 'diary' => 'a diary',
      'journal' => 'a diary', 'phone' => 'a phone', 'smartphone' => 'a phone', 'pc' => 'a computer',
      'laptop' => 'a computer', 'workstation' => 'a computer', 'tablet' => 'a computer',
      'postit' => 'a sticky note', 'sticky_note' => 'a sticky note', 'whiteboard' => 'a whiteboard'
    }.freeze
    OTHER_SOURCE_KIND = 'something'
    # Where a written code is, in general: never the room's name, the person's or the object's
    SOURCE_PLACES = {
      been: "in a room you've already been into", carried: 'that someone carries',
      unreached: UNREACHED, unsure: 'somewhere'
    }.freeze

    def mythos_hints_enabled?
      mythos_assistant_config.is_a?(Hash)
    end

    # The controller has checked mythos_hints_enabled? and the run, under the game lock.
    def mythos_hint!(params)
      kind = params['kind'].to_s
      id = params['id']
      buy = [true, 'true', 1, '1'].include?(params['buy'])
      hint = KINDS.include?(kind) && id.is_a?(String) && !id.empty? && id.length <= 200 ? mythos_resolve_hint(kind, id) : nil
      hint ||= { line: NOTHING, free: true }
      key = "#{kind}:#{id}"
      bought = hint[:free] ? false : mythos_hints_bought.include?(key)

      unless buy
        body = { success: true, cost: hint[:free] || bought ? 0 : HINT_COST, bought: bought }
        body[:line] = hint[:line] if body[:cost].zero?
        return { status: :ok, body: body }
      end

      charged = false
      if !hint[:free] && !bought
        list = mythos_hints_bought
        if list.length < MAX_BOUGHT
          player_state[STATE_KEY] = list + [key]
          charged = true
          save!
        end
      end
      { status: :ok, body: { success: true, line: hint[:line], charged: charged } }
    end

    def mythos_hints_bought
      list = player_state.is_a?(Hash) ? player_state[STATE_KEY] : nil
      list.is_a?(Array) ? list.grep(String) : []
    end

    # The validated hintGivers entries, or [] (networkView.assistant.hintGivers).
    def mythos_hint_givers
      list = mythos_assistant_config.is_a?(Hash) ? mythos_assistant_config['hintGivers'] : nil
      return [] unless list.is_a?(Array)

      list.first(MAX_GIVERS).select { |g| self.class.mythos_hint_giver_errors(g).empty? }
    end

    class_methods do
      # Problems with one hintGivers entry, as sentences (the validator prints them). [] when valid.
      def mythos_hint_giver_errors(entry)
        return ['must be an object'] unless entry.is_a?(Hash)

        errors = []
        errors << 'giver must be an NPC id' unless entry['giver'].is_a?(String) && !entry['giver'].empty?
        errors << 'item must be an item type' unless entry['item'].is_a?(String) && !entry['item'].empty?
        errors << "how must be one of #{HOW.join(', ')}" if entry.key?('how') && !HOW.include?(entry['how'])
        %w[roles opens].each do |k|
          next unless entry.key?(k)

          ok = entry[k].is_a?(Array) && entry[k].all? { |v| v.is_a?(String) && !v.empty? }
          errors << "#{k} must be a list of ids"  unless ok
        end
        %w[closedBy openedBy].each do |k|
          next unless entry.key?(k)

          v = entry[k]
          ok = (v.is_a?(String) && !v.empty?) || (v.is_a?(Array) && v.any? && v.all? { |g| g.is_a?(String) && !g.empty? })
          errors << "#{k} must be a global name or a list of them" unless ok
        end
        errors << 'favour must be a favour id' if entry.key?('favour') && !(entry['favour'].is_a?(String) && !entry['favour'].empty?)
        unknown = entry.keys - %w[giver item how roles closedBy openedBy favour opens]
        errors << "unknown keys: #{unknown.join(', ')}" if unknown.any?
        errors
      end
    end

    private

    def mythos_assistant_config
      view = scenario_data.is_a?(Hash) ? scenario_data['networkView'] : nil
      view.is_a?(Hash) ? view['assistant'] : nil
    end

    # { line:, free: } or nil for the NOTHING answer.
    def mythos_resolve_hint(kind, id)
      target = kind == 'door' ? mythos_door_target(id) : mythos_object_target(id)
      return nil unless target
      return nil if target[:lock]['mythosHint'] == false

      case mythos_lock_kind(target[:lock])
      when :key then mythos_key_hint(target)
      when :rfid then mythos_rfid_hint(target)
      when :code then mythos_code_hint(target, kind, id)
      end
    end

    def mythos_lock_kind(lock)
      type = lock['lockType']
      type.blank? ? :key : LOCK_KINDS[type]
    end

    # ---------------------------------------------------------------- targets the player has been shown

    # A locked room the player has not opened, next to a room they have reached.
    def mythos_door_target(room_id)
      room = room_data(room_id)
      return nil unless room.is_a?(Hash) && room['locked'] == true
      return nil if room_unlocked?(room_id)

      rooms = scenario_data['rooms']
      beside = rooms.any? do |rid, other|
        next false if rid == room_id || !other.is_a?(Hash)

        mythos_exits(other).include?(room_id) && player_reached_room?(rid)
      end
      beside ||= mythos_exits(room).any? { |rid| player_reached_room?(rid) }
      beside ? { lock: room, room_id: room_id, kind: 'door' } : nil
    end

    # A locked object in a room the player has reached, not inside a container still shut.
    def mythos_object_target(object_id)
      (scenario_data['rooms'] || {}).each do |room_id, room|
        next unless room.is_a?(Hash)

        found = mythos_find_shown(Array(room['objects']), object_id)
        next if found.nil?
        return nil if found == false || !player_reached_room?(room_id)
        return nil unless found['locked'] == true && !object_unlocked?(object_id)

        return { lock: found, room_id: room_id, kind: 'object' }
      end
      nil
    end

    # The object hash, false when it sits inside a shut container (or is hidden), nil when absent.
    def mythos_find_shown(list, object_id, shut: false)
      list.each do |obj|
        next unless obj.is_a?(Hash)

        hidden = shut || obj['hidden'] == true || obj['visible'] == false
        return (hidden ? false : obj) if obj['id'] == object_id

        inner_shut = hidden || (obj['locked'] == true && !object_unlocked?(obj['id']))
        found = mythos_find_shown(Array(obj['contents']), object_id, shut: inner_shut)
        return found unless found.nil?
      end
      nil
    end

    def mythos_exits(room)
      room.is_a?(Hash) && room['connections'].is_a?(Hash) ? room['connections'].values.flat_map { |v| Array(v) }.map(&:to_s) : []
    end

    # ---------------------------------------------------------------- key locks

    def mythos_key_hint(target)
      lock = target[:lock]
      key_ref = lock['requires'].is_a?(String) && !lock['requires'].empty? ? lock['requires'] : nil
      pickable = lock['pickable'] != false
      if key_ref && has_key_in_inventory?(key_ref)
        return mythos_free("Looked up this lock: the key you're carrying opens it.")
      end
      if pickable && mythos_holds_type?('lockpick')
        return mythos_free("Looked up this lock: the pick set you're carrying opens it.")
      end

      routes = []
      behind = mythos_behind(target)
      routes.concat(mythos_routes(type: 'lockpick', tool: 'a lock pick set', behind: behind)) if pickable
      routes.concat(mythos_routes(type: 'key', refs: [key_ref], tool: 'its key', behind: behind)) if key_ref
      mythos_paid(routes) { |best| mythos_key_need(lock, best[:tool]) }
    end

    def mythos_key_need(lock, tool)
      return "Looked up this lock: too fine to pick, so it needs #{tool}." if lock['pickable'] == false

      pins = lock['keyPins'].is_a?(Array) ? lock['keyPins'].length : nil
      word = pins && NUMBER_WORDS[pins]
      shape = word ? "#{word} pins" : 'a plain pin tumbler'
      "Looked up this lock: #{shape}, and #{tool} opens it."
    end

    # ---------------------------------------------------------------- badge readers

    def mythos_rfid_hint(target)
      lock = target[:lock]
      if rfid_requires_held?(lock)
        return mythos_free("Looked up this reader: the badge you're carrying opens it.")
      end

      # A revoked card opens no reader (Game#revoked_card_ids), so it is no route either
      refs = Array(lock['requires']).select { |r| r.is_a?(String) && !r.empty? } - revoked_card_ids
      return nil if refs.empty?

      clone = mythos_holds_type?('rfid_cloner') ? lock : nil
      routes = mythos_routes(type: 'keycard', refs: refs, tool: 'a badge it accepts', clone: clone,
                             behind: mythos_behind(target))
      mythos_paid(routes) do |best|
        need = best[:kit] ? 'your cloner can copy a badge it accepts' : 'it needs a badge it accepts'
        "Looked up this reader: #{need}."
      end
    end

    # ---------------------------------------------------------------- PIN pads and passwords

    def mythos_code_hint(target, kind, id)
      lock = target[:lock]
      pad = lock['lockType'] == 'pin'
      word = pad ? 'code' : 'password'
      opener = mythos_code_opener(lock)
      sources = mythos_code_sources(lock, mythos_behind(target))
      if mythos_code_found?(lock, kind, id) || sources.any? { |src| src[:place] == :held }
        return { line: "#{opener} You've already picked up something with it on: go back over your notes.", free: false }
      end

      # No source listed: Mythos says only that it can't tell (one may just be unlisted), and charges nothing
      return mythos_free("#{opener} I can't tell where the #{word} is kept.") if sources.empty?

      # One place only, the easiest to get to, with the kinds of thing found there
      place = SOURCE_PLACES.keys.find { |key| sources.any? { |src| src[:place] == key } }
      kinds = sources.select { |src| src[:place] == place }.map { |src| SOURCE_KINDS[src[:type]] || OTHER_SOURCE_KIND }
      kinds = kinds.uniq.sort.first(2)
      { line: "#{opener} The #{word} is on #{kinds.join(' or ')} #{SOURCE_PLACES[place]}: check what you find.", free: false }
    end

    def mythos_code_opener(lock)
      limit = mythos_try_limit(lock)
      if lock['lockType'] == 'pin'
        n = lock['pinLength'].is_a?(Integer) ? NUMBER_WORDS[lock['pinLength']] : nil
        shape = n ? "#{n} digits" : nil
        "Looked up this pad: #{[shape, limit].compact.join(', and ').presence || 'a PIN keypad'}."
      else
        "Looked up this prompt: #{limit || 'a password prompt'}."
      end
    end

    # What the pad really does about wrong tries, from the lock's own settings read as the pad reads them
    # (pin-minigame.js, password-minigame.js), or nil where the settings don't make it clear. maxAttempts 0
    # is no limit; none set follows unlimitedTries, else 5 on a PIN pad and 3 on a password prompt. Without
    # a pause, opening the pad again starts the count again. Only a password prompt can pause, and a PIN
    # cracker lifts a PIN pad's limit.
    def mythos_try_limit(lock)
      pad = lock['lockType'] == 'pin'
      return 'it never locks you out' if pad && has_pin_cracker_in_inventory?

      seconds = lock['lockoutSeconds']
      pauses = seconds.is_a?(Numeric) && seconds.positive?
      return nil if pauses && pad

      max = lock['maxAttempts']
      return nil unless max.nil? || (max.is_a?(Integer) && !max.negative?)

      max ||= scenario_data['unlimitedTries'] == true ? 0 : (pad ? 5 : 3)
      return (pauses ? nil : 'it never locks you out') if max.zero?

      count = NUMBER_WORDS[max] || max.to_s
      tries = max == 1 ? 'try' : 'tries'
      pauses ? "it pauses after #{count} wrong #{tries}" : "#{count} #{tries} each time you open it"
    end

    # The lock's codeFoundIn sources as { type:, place: }: only what kind of thing and roughly where,
    # never an id, name or room. One shut behind this very lock is no way through it.
    def mythos_code_sources(lock, behind)
      ids = Array(lock[FoundCodes::CODE_FOUND_IN_KEY]).grep(String)
      return [] if ids.empty?

      held = Array(player_state['inventory']).grep(Hash).filter_map do |i|
        i['id'] || (i['scenarioData']['id'] if i['scenarioData'].is_a?(Hash))
      end
      sources = []
      mythos_each_item do |item, where|
        next unless ids.include?(item['id'])

        in_hand = held.include?(item['id'])
        next if !in_hand && (mythos_behind?(where, behind) || mythos_carrier_behind?(where, behind))

        place = in_hand ? :held : mythos_source_place(where)
        next if place == :unsure && !SOURCE_KINDS.key?(item['type'].to_s) # nothing worth the tokens

        sources << { type: item['type'].to_s, place: place }
      end
      sources
    end

    # With roles, itemsHeld lists every role's version, and a knocked-out person has dropped theirs, so
    # neither is called carried.
    def mythos_source_place(where)
      return room_reached_durably?(where[:room]) ? :been : :unreached if where[:room]

      npc_id = where[:npc]['id']
      player_roles? || !npc_id.is_a?(String) || mythos_npc_room(npc_id).nil? ? :unsure : :carried
    end

    # The player has found a named source of this lock's code (the Captured passwords rule).
    def mythos_code_found?(lock, kind, id)
      code = lock['requires']
      code = code.to_s if code.is_a?(Integer)
      return false unless code.is_a?(String) && !code.empty?

      target_type = kind == 'door' ? 'door' : 'object'
      return false unless code_found_in_locks.any? { |l| l[:target_type] == target_type && l[:target_id] == id }

      found_codes_for_client.any? { |row| row[:value] == code }
    end

    # ---------------------------------------------------------------- routes

    def mythos_free(line)
      { line: line, free: true }
    end

    # The best route as two sentences: what the lock needs (from the block), then who or where.
    def mythos_paid(routes)
      return nil if routes.empty?

      best = routes.min_by.with_index { |r, i| [r[:kit] ? 0 : 1, r[:rank], r[:distance], i] }
      { line: "#{yield(best)} #{best[:text]}", free: false }
    end

    # What sits behind the lock asked about, so nothing there is offered as a way through it:
    # { room:, open: } for a door (the room it opens, and the rooms reached without going through
    # it), { object: } for a locked object (its contents). `open` is nil for a player standing in
    # the door's room, where only that room itself counts as behind.
    def mythos_behind(target)
      return { object: target[:lock]['id'] } unless target[:kind] == 'door'

      room_id = target[:room_id]
      { room: room_id, open: mythos_current_room == room_id ? nil : mythos_rooms_without(room_id) }
    end

    # True when a room, and so anyone or anything in it, is behind the door asked about. Other
    # locks are ignored (no solver here).
    def mythos_room_behind?(room_id, behind)
      return false unless behind && behind[:room]

      room_id == behind[:room] || (!behind[:open].nil? && !behind[:open].include?(room_id))
    end

    # True when an item sits behind the lock being asked about: in a room behind the door, or
    # inside the locked object at any depth.
    def mythos_behind?(where, behind)
      return false unless behind && where[:room]
      return true if mythos_room_behind?(where[:room], behind)

      behind[:object] ? Array(where[:chain]).include?(behind[:object]) : false
    end

    # True when an item is on a person, standing or knocked out, in a room behind the door.
    def mythos_carrier_behind?(where, behind)
      npc_id = where[:npc] && where[:npc]['id']
      return false unless npc_id.is_a?(String)

      room = (npc_defeated?(npc_id) ? mythos_ko_room(npc_id) : nil) || mythos_npc_room(npc_id)
      !room.nil? && mythos_room_behind?(room, behind)
    end

    # Every live route to one tool: hintGivers entries, items held by NPCs (see the module note on roles)
    # and items kept in rooms. Each route: { text:, tool:, kit:, rank:, distance: }. `clone` is the
    # lock when the player holds a cloner (a badge holder can then be copied), else nil.
    def mythos_routes(type:, tool:, refs: nil, clone: nil, behind: nil)
      refs = refs&.compact
      routes = []
      mythos_hint_givers.each do |giver|
        next unless giver['item'] == type && mythos_refs_match?(giver['opens'], refs)

        route = mythos_giver_route(giver, tool, behind)
        routes << route if route
      end
      roles_mission = player_roles?
      mythos_each_item do |item, where|
        next unless mythos_item_is?(item, type, refs)
        next if mythos_behind?(where, behind)

        copy = clone && CARD_TYPES.include?(type) && mythos_copy_opens?(item, where[:npc], clone)
        route = if where[:npc]
                  mythos_holder_route(where[:npc], tool, roles_mission: roles_mission, clone: copy, behind: behind)
        elsif where[:room]
                  mythos_kept_route(where[:room], tool)
        end
        routes << route if route
      end
      routes.uniq { |r| r[:text] }
    end

    def mythos_refs_match?(opens, refs)
      return true if refs.nil? || opens.nil?

      (Array(opens) & refs).any?
    end

    def mythos_item_is?(item, type, refs)
      item_type = item['type'] || item.dig('scenarioData', 'type')
      return false unless item_type == type
      return false if CARD_TYPES.include?(type) && revoked_card_ids.include?(item['card_id'].to_s)
      return true if refs.nil?

      own = [ItemIdentity.lock_ref(item), item['card_id'], item['id']].compact
      (own & refs).any?
    end

    # A copy of this badge would open the lock, by the engine's own refusals: the holder lets it be
    # copied (record_card_clone!), and a DESFire copy is UID-only, taken only where acceptsUIDOnly.
    def mythos_copy_opens?(item, npc, lock)
      return false unless npc.is_a?(Hash) && npc['cloneable'] != false

      card = self.class.npc_card(npc) # the card a copy is taken from, not the itemsHeld entry
      return false unless card && card['card_id'].present? && card['card_id'].to_s == item['card_id'].to_s

      !self.class.card_copy_uid_only?(card) || lock['acceptsUIDOnly'] == true
    end

    def mythos_giver_route(giver, tool, behind)
      npc_id = giver['giver']
      roles = giver['roles']
      return nil if roles.is_a?(Array) && !roles.include?(player_role_id)
      return nil if mythos_any_global?(giver['closedBy'])

      npc = mythos_npc(npc_id)
      return nil if npc.nil? # no such person, or an account with nobody behind it

      room = mythos_npc_room(npc_id)
      return nil if room.nil? # knocked out, departed or hidden: the offer is gone
      return nil if mythos_room_behind?(room, behind)

      how = giver['how'] || 'ask'
      favour = giver['favour']
      if favour && deduction_case?
        done = deduction_record.is_a?(Hash) && Array(deduction_record['favours']).include?(favour)
        return nil if done

        config = deduction_config.dig('favours', favour)
        offered = config.is_a?(Hash) && deduction_favour_offered?(favour, config)
      else
        offered = true
      end
      opened = giver['openedBy'].nil? || mythos_all_globals?(giver['openedBy'])
      name = mythos_npc_name(npc)
      place = mythos_person_place(room)
      text = if name && npc_encountered?(npc_id) && offered && opened
               case how
               when 'favour' then "#{name} offers one to anyone who does them a favour: #{mythos_where(room)}."
               when 'copy' then "#{name} lets people copy theirs while they talk: #{mythos_where(room)}."
               else "#{name} lends one if asked: #{mythos_where(room)}."
               end
      elsif offered && opened
               case how
               when 'favour' then "Someone #{place} would swap one for a favour."
               when 'copy' then "Someone #{place} carries one and lets people copy it."
               else "Someone #{place} might lend one."
               end
      else
               "Someone #{place} may help with that later."
      end
      { text: text, tool: tool, kit: false, rank: offered && opened ? 1 : 3, distance: mythos_distance(room) }
    end

    def mythos_holder_route(npc, tool, roles_mission:, clone:, behind:)
      npc_id = npc['id']
      return nil unless npc_id.is_a?(String)

      ko_room = npc_defeated?(npc_id) ? mythos_ko_room(npc_id) : nil
      if ko_room
        return nil if mythos_room_behind?(ko_room, behind)

        name = npc_encountered?(npc_id) ? mythos_npc_name(npc) : nil # unmet people stay unnamed
        net = mythos_unreached_network(ko_room)
        floor = 'with what they carried on the floor'
        text = if name && net
                 "#{name} had one and is out cold, #{floor}: their phone is on #{mythos_possessive(net)} list."
        elsif net
                 "Someone who had one, #{mythos_person_place(ko_room)}, is out cold, #{floor}."
        else
                 lead = name ? "#{name} had one and" : 'Someone who had one'
                 "#{lead} is out cold #{mythos_person_place(ko_room)}, #{floor}."
        end
        return { text: text, tool: tool, kit: false, rank: 1, distance: mythos_distance(ko_room) }
      end

      room = mythos_npc_room(npc_id)
      return nil if room.nil? || mythos_room_behind?(room, behind)

      met = npc_encountered?(npc_id)
      name = met ? mythos_npc_name(npc) : nil
      if clone
        text = name ? "#{name} carries one: #{mythos_where(room)}." : "Someone #{mythos_person_place(room)} carries one."
        return { text: text, tool: tool, kit: true, rank: 0, distance: mythos_distance(room) }
      end
      return nil if roles_mission # itemsHeld lists every role's version: only hintGivers speak for a giver

      text = name ? "#{name} carries one: #{mythos_where(room)}." : "Someone #{mythos_person_place(room)} carries one."
      { text: text, tool: tool, kit: false, rank: 2, distance: mythos_distance(room) }
    end

    def mythos_kept_route(room_id, tool)
      text = if room_reached_durably?(room_id)
               "One is kept #{mythos_room_words(room_id)}."
      else
               "One is kept #{UNREACHED}."
      end
      { text: text, tool: tool, kit: false, rank: 1, distance: mythos_distance(room_id) }
    end

    # Yield every item with where it is: { npc: record } for NPC itemsHeld, { room: id } for room objects
    # and container contents at any depth. Start items and grants are left out (held or server-made).
    # `chain` lists the ids of the containers an item sits in, outermost first.
    def mythos_each_item(&block)
      scenario_npc_records.each do |npc|
        next unless npc.is_a?(Hash) && !AccessIdentities.account_only?(npc)

        mythos_walk_items(Array(npc['itemsHeld']), { npc: npc, chain: [] }, &block)
      end
      (scenario_data['rooms'] || {}).each do |room_id, room|
        next unless room.is_a?(Hash)

        mythos_walk_items(Array(room['objects']), { room: room_id, chain: [] }, &block)
      end
    end

    def mythos_walk_items(list, where, &block)
      list.each do |item|
        next unless item.is_a?(Hash)

        block.call(item, where)
        inner = where.merge(chain: where[:chain] + [item['id']])
        mythos_walk_items(Array(item['contents']), inner, &block)
        mythos_walk_items(Array(item['itemsHeld']), inner, &block)
      end
    end

    def mythos_holds_type?(type)
      Array(player_state['inventory']).any? do |item|
        item.is_a?(Hash) && (item['type'] || item.dig('scenarioData', 'type')) == type
      end
    end

    # ---------------------------------------------------------------- people and places

    # A person by id, or nil. An account with no person behind it is nobody a hint can name or place.
    def mythos_npc(npc_id)
      scenario_npc_records.find { |n| n.is_a?(Hash) && n['id'] == npc_id && !AccessIdentities.account_only?(n) }
    end

    def mythos_npc_name(npc)
      name = npc['displayName']
      name.is_a?(String) && !name.strip.empty? ? name.strip[0, 60] : nil
    end

    # Where the server places a person now, or nil once knocked out, departed, caught or hidden.
    def mythos_npc_room(npc_id)
      return nil if npc_defeated?(npc_id) || deduction_accusations.key?(npc_id)

      deduction_npc_server_room(npc_id)
    end

    def mythos_ko_room(npc_id)
      states = player_state['room_states'].is_a?(Hash) ? player_state['room_states'] : {}
      states.each { |rid, st| return rid if st.is_a?(Hash) && st.dig('npc_states', npc_id, 'isKO') == true }
      DeductionRoutes.npc_room(scenario_data, npc_id)
    end

    # Where a named person is. A room the player has never been into is not named; if their phone
    # is on a WiFi the player can already see, the network is (the owner's one exception).
    def mythos_where(room_id)
      if room_reached_durably?(room_id)
        return "they were last seen #{mythos_room_words(room_id)}" unless mythos_room_wifi?(room_id)

        "their phone is on #{mythos_possessive(mythos_room_name(room_id))} WiFi list"
      elsif (net = mythos_unreached_network(room_id))
        "their phone is on #{mythos_possessive(net)} list"
      else
        "they're #{UNREACHED}"
      end
    end

    # The same for someone not named: follows "someone".
    def mythos_person_place(room_id)
      return mythos_room_words(room_id) if room_reached_durably?(room_id)

      net = mythos_unreached_network(room_id)
      net ? "whose phone is on #{mythos_possessive(net)} list" : UNREACHED
    end

    def mythos_room_wifi?(room_id)
      mythos_room_aps(room_id).any?
    end

    def mythos_room_aps(room_id)
      room = room_data(room_id)
      room.is_a?(Hash) ? Array(room['objects']).select { |o| o.is_a?(Hash) && o['wifiAp'] == true } : []
    end

    # For a room not yet reached, the display name (with "the") of a WiFi there that the player can
    # already see: a network some held foothold reaches. nil otherwise, or if it has no name.
    def mythos_unreached_network(room_id)
      return nil if room_reached_durably?(room_id)

      room = room_data(room_id)
      nets = mythos_room_aps(room_id).filter_map { |ap| NetworkModel.network_of(ap, room) }
      seen = nets.select { |net| held_foothold_ids.any? { |fid| player_reach(fid).include?(net) } }
      name = seen.filter_map { |net| network_name(net).presence }.first
      return nil unless name.is_a?(String)

      name.match?(/\A(the|a|an)\s/i) ? name : "the #{name}"
    end

    def mythos_room_words(room_id)
      "in #{mythos_room_name(room_id)}"
    end

    # The room's name as it reads mid-sentence: "the Canteen", "The Stacks", "Maggie's office".
    def mythos_room_name(room_id)
      name = room_display_name(room_id).to_s
      name.match?(/\A(the|a|an)\s/i) || name.include?("'s") ? name : "the #{name}"
    end

    def mythos_possessive(words)
      words.end_with?('s', 'S') ? "#{words}'" : "#{words}'s"
    end

    # Rooms between the player and this room through the rooms' connections (a large number if none).
    def mythos_distance(room_id)
      start = mythos_current_room
      return 0 if start == room_id

      seen = { start => 0 }
      queue = [start]
      until queue.empty?
        here = queue.shift
        mythos_exits(room_data(here)).each do |nxt|
          next if seen.key?(nxt)

          seen[nxt] = seen[here] + 1
          return seen[nxt] if nxt == room_id

          queue << nxt
        end
      end
      999
    end

    def mythos_current_room
      player_state['currentRoom'].is_a?(String) ? player_state['currentRoom'] : scenario_data['startRoom']
    end

    # Every room the player can walk to from here without ever entering `closed`, by connections
    # declared on either side.
    def mythos_rooms_without(closed)
      seen = Set[mythos_current_room]
      queue = seen.to_a
      until queue.empty?
        neighbour_room_ids(queue.shift).each do |nxt|
          queue << nxt if nxt != closed && seen.add?(nxt)
        end
      end
      seen
    end

    def mythos_any_global?(names)
      return false if names.nil?

      Array(names).any? { |g| global_variable_value(g) == true }
    end

    def mythos_all_globals?(names)
      Array(names).all? { |g| global_variable_value(g) == true }
    end
  end
end
