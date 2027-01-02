# frozen_string_literal: true

require 'set'
require_relative 'capture_model' unless defined?(BreakEscape::CaptureModel)
require_relative 'network_model' unless defined?(BreakEscape::NetworkModel)
require_relative 'npc_records' unless defined?(BreakEscape::NpcRecords)
require_relative 'declared_grants' unless defined?(BreakEscape::DeclaredGrants)

module BreakEscape
  # Server evidence (planning_notes/security/SERVER_TRUST_FIX_PLAN.md section 3): does a record
  # that honest play leaves behind sit in the server's own state? One vocabulary for every gate
  # that asks (concludeRequires.evidence first), shared with scripts/validate_scenario.rb.
  #
  #   met?(game, spec)    -> true/false. Reads existing records only; never writes, never saves.
  #   unmet(game, spec)   -> short strings for a `missing` list ("roomUnlocked:store_room").
  #   validate(spec, scenario, server_owned_globals:, server_completed_only_tasks:)
  #                       -> [{ level: :error|:warning, message: }] for the validator.
  #
  # A spec is a Hash with exactly one kind key, an Array of specs (all must be met), or
  # { "anyOf" => [spec, ...] } (at least one). A kind's value is one id or a list (all of them,
  # except signedIn, where a list means any). serverGlobal takes { "name" => n } or
  # { "name" => n, "equals" => v }, a bare name string (the same as { "name" => n }), or a list of
  # those. `unlocked` (server trust S8, the Personal Quests E-GH form) names a room or an object and
  # is met as roomUnlocked or objectUnlocked; `ops` names an ops finding id met once opsUsed holds it.
  #
  # Anything malformed, an unknown kind or an id the scenario lacks is not met (fail closed) and
  # a validator ERROR.
  #
  # Plain Ruby, no ActiveSupport, so the validator can require_relative it. The runtime half
  # calls Game methods (some private, hence send) and BreakEscape::ItemIdentity only inside
  # met?/unmet, which only the Rails app calls.
  module ServerEvidence
    module_function

    # Server trust S8 (review R2 m2): every key a client reader shows as an item's content. One list drives
    # Game#strip_gated_item_text!, the add answer's `released` fields and the validator's warning.
    GATED_TEXT_KEYS = %w[text observations textVariants observationVariants noteContent fileContent content].freeze

    KINDS = %w[task flag roomUnlocked roomReached objectUnlocked unlocked signedIn foothold npcKo npcMet serverGlobal holding ops].freeze
    # Locks whose unlock the server takes on the client's word (S10 lowers this only to a presence floor).
    CLIENT_TRUSTED_LOCK_TYPES = %w[biometric bluetooth ble].freeze
    # Task types that are never evidence: the client completes them on its own say.
    CLIENT_TASK_TYPES = %w[collect_items custom manual npc_conversation].freeze
    INVALID = 'invalid'
    # A flag ref the server resolves through scenario flags (Game#server_satisfied_target_flags).
    VM_FLAG_REF = /\A[^:]+:flag_\d+\z/.freeze

    # ---------------------------------------------------------------- shape

    # [:all, [children]] | [:any, [children]] | [:leaf, kind, value] | nil (malformed)
    def parse(spec)
      case spec
      when Array
        return nil if spec.empty?

        kids = spec.map { |s| parse(s) }
        kids.include?(nil) ? nil : [:all, kids]
      when Hash
        return nil unless spec.size == 1

        key, value = spec.first
        key = key.to_s
        if key == 'anyOf'
          return nil unless value.is_a?(Array) && !value.empty?

          kids = value.map { |s| parse(s) }
          kids.include?(nil) ? nil : [:any, kids]
        elsif KINDS.include?(key)
          values = leaf_values(key, value)
          values ? [:leaf, key, values] : nil
        end
      end
    end

    # The value list for one kind, or nil when malformed.
    def leaf_values(kind, value)
      if kind == 'serverGlobal'
        list = (value.is_a?(Array) ? value : [value]).map { |g| text?(g) ? { 'name' => g } : g }
        return nil if list.empty?
        return nil unless list.all? { |g| g.is_a?(Hash) && text?(g['name']) && (g.keys - %w[name equals]).empty? }

        list
      else
        list = value.is_a?(Array) ? value : [value]
        return nil if list.empty? || !list.all? { |v| text?(v) }

        list.map(&:to_s)
      end
    end

    def text?(value)
      value.is_a?(String) && !value.strip.empty?
    end

    def label(kind, value)
      kind == 'serverGlobal' ? "serverGlobal:#{value['name']}" : "#{kind}:#{value}"
    end

    # ---------------------------------------------------------------- runtime

    def met?(game, spec)
      unmet(game, spec).empty?
    end

    def unmet(game, spec)
      tree = parse(spec)
      return [INVALID] unless tree

      unmet_tree(game, tree)
    end

    def unmet_tree(game, tree)
      case tree[0]
      when :all then tree[1].flat_map { |kid| unmet_tree(game, kid) }
      when :any
        misses = tree[1].map { |kid| unmet_tree(game, kid) }
        misses.any?(&:empty?) ? [] : ["anyOf(#{misses.map { |m| m.join('+') }.join('|')})"]
      when :leaf then unmet_leaf(game, tree[1], tree[2])
      else [INVALID]
      end
    end

    def unmet_leaf(game, kind, values)
      if kind == 'signedIn'
        signed = Array(game.signed_in_pcs).map(&:to_s)
        return values.any? { |id| signed.include?(id) } ? [] : ["signedIn:#{values.join('|')}"]
      end

      values.reject { |v| leaf_met?(game, kind, v) }.map { |v| label(kind, v) }
    end

    def leaf_met?(game, kind, value)
      scenario = game.scenario_data.is_a?(Hash) ? game.scenario_data : {}
      state = game.player_state.is_a?(Hash) ? game.player_state : {}
      case kind
      when 'task'
        task = find_task(scenario, value)
        return false unless task
        return false unless state.dig('objectivesState', 'tasks', value, 'status') == 'completed'

        owned = ->(name) { game.server_owned_global_name?(name) }
        server_checked_task?(task, scenario, game.server_completed_only_task_ids, owned)
      when 'flag'
        flag_met?(game, scenario, state, value)
      when 'roomUnlocked'
        room?(scenario, value) && !awareness_world_room?(scenario, value) && Array(state['unlockedRooms']).include?(value)
      when 'roomReached'
        room?(scenario, value) && !awareness_world_room?(scenario, value) && game.player_reached_room?(value) ? true : false
      when 'objectUnlocked'
        game.object_unlocked?(value) ? true : false
      when 'unlocked'
        # A room id reads as roomUnlocked, anything else as objectUnlocked (room ids win, as in the validator)
        if room?(scenario, value)
          !awareness_world_room?(scenario, value) && Array(state['unlockedRooms']).include?(value)
        else
          game.object_unlocked?(value) ? true : false
        end
      when 'ops'
        # opsUsed is written only by use_technique! and by a settings-file look (network_ops.rb)
        Array(state['opsUsed']).map(&:to_s).include?(value)
      when 'foothold'
        game.gained_footholds.map(&:to_s).include?(value)
      when 'npcKo'
        game.send(:npc_ko_record_present?, value) && game.npc_ko_claimable?(value) ? true : false
      when 'npcMet'
        game.send(:npc_encountered?, value) ? true : false
      when 'serverGlobal'
        name = value['name'].to_s
        return false unless game.server_owned_global_name?(name)

        current = state.dig('globalVariables', name)
        value.key?('equals') ? current == value['equals'] : truthy?(current)
      when 'holding'
        holding?(state, value)
      else
        false
      end
    end

    # The rule Game#server_satisfied_target_flags uses: a ref some submit_flags task lists is met once
    # that task's server record has it (station form, "drop_terminal:catalogue_server-flag1", recorded
    # by /flags in flag_task_matches); a "vm:flag_N" ref is also met when its resolved value is in
    # submitted_flags. Nothing else counts.
    def flag_met?(game, scenario, state, ref)
      if ref.match?(VM_FLAG_REF)
        value = game.resolve_flag_ref(ref)
        submitted = Array(state['submitted_flags']).map { |f| f.to_s.downcase }
        return true if !value.nil? && text?(value.to_s) && submitted.include?(value.to_s.downcase)
      end

      flag_tasks_listing(scenario, ref).any? { |task| game.send(:server_satisfied_target_flags, task).include?(ref) }
    end

    def flag_tasks_listing(scenario, ref)
      tasks_of(scenario).select { |t| t['type'] == 'submit_flags' && Array(t['targetFlags']).include?(ref) }
    end

    def truthy?(value)
      !(value.nil? || value == false || value == 0 || value == '')
    end

    # An unforged inventory item addressed by that id, matched as Game#has_key_in_inventory? matches
    # (ItemIdentity.identity_candidates: its id, or the lock it opens). Client-built notepads, decor cups
    # and dispensed drinks never count (the same exclusions).
    def holding?(state, item_id)
      Array(state['inventory']).any? do |item|
        next false unless item.is_a?(Hash)
        next false if item['type'] == BreakEscape::DeclaredGrants::NOTEPAD_TYPE || item['decor'] == true || item['dispensed'] == true
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        data = item['scenarioData'].is_a?(Hash) ? item['scenarioData'] : item
        candidates = BreakEscape::ItemIdentity.identity_candidates(data) | BreakEscape::ItemIdentity.identity_candidates(item)
        candidates.include?(item_id)
      end
    end

    # ItemIdentity.identity_candidates for a scenario item, in plain Ruby for the validator: the id, then
    # opens_lock (or the legacy key_id). The holding rule on both sides; a test keeps the two equal.
    def holding_ids(item)
      return [] unless item.is_a?(Hash)

      [item['id'], item['opens_lock'] || item['key_id']].compact.map(&:to_s).reject(&:empty?).uniq
    end

    # ---------------------------------------------------------------- scenario reads (shared)

    def rooms_of(scenario)
      rooms = scenario.is_a?(Hash) ? scenario['rooms'] : nil
      rooms.is_a?(Hash) ? rooms : {}
    end

    def room?(scenario, room_id)
      rooms_of(scenario)[room_id].is_a?(Hash)
    end

    def tasks_of(scenario)
      aims = scenario.is_a?(Hash) ? scenario['objectives'] : nil
      Array(aims).grep(Hash).flat_map { |aim| Array(aim['tasks']).grep(Hash) }
    end

    def find_task(scenario, task_id)
      tasks_of(scenario).find { |t| t['taskId'].to_s == task_id.to_s }
    end

    # The NPC records the server knows, as Game.scenario_npc_records lists them: each room's npcs (with
    # the room id), then the headless email records (no room), a headless record whose id a room NPC
    # already has dropped. Top-level `npcs` are not server records. One list with Game's (NpcRecords).
    # Account-only NPCs stay in (manifest: keep): an account can be named by unlockDoor/unlockable, so
    # keeping it makes the unlock rule stricter, and an account is never met or KO'd.
    def npc_entries(scenario)
      NpcRecords.entries(scenario)
    end

    # Each object under rooms.<id>.objects through contents, with its room and whether every
    # container above it is unlocked. [{ object:, room:, open_path: }]
    def object_entries(scenario)
      out = []
      walk = lambda do |list, room_id, open_path|
        Array(list).grep(Hash).each do |obj|
          out << { object: obj, room: room_id, open_path: open_path }
          walk.call(obj['contents'], room_id, open_path && obj['locked'] != true)
        end
      end
      rooms_of(scenario).each { |room_id, room| walk.call(room['objects'], room_id, true) if room.is_a?(Hash) }
      out
    end

    def find_object(scenario, object_id)
      object_entries(scenario).find { |e| e[:object]['id'].to_s == object_id.to_s }
    end

    # Ids an NPC can unlock: its `unlockable` list and every eventMapping's unlockDoor.
    def npc_unlock_targets(scenario)
      targets = Set.new
      npc_entries(scenario).each do |entry|
        npc = entry[:npc]
        Array(npc['unlockable']).each { |t| targets << t.to_s }
        Array(npc['eventMappings']).grep(Hash).each do |m|
          Array(m['unlockDoor']).each { |t| targets << t.to_s }
        end
      end
      targets
    end

    # Rooms the player reaches from the start room through unlocked doors only (gap D: each of
    # these is "unlocked" and "reached" after one POST, and its NPCs are "met").
    def open_reach_rooms(scenario)
      rooms = rooms_of(scenario)
      start = scenario.is_a?(Hash) ? scenario['startRoom'].to_s : ''
      return Set.new unless rooms[start].is_a?(Hash)

      seen = Set[start]
      queue = [start]
      until queue.empty?
        room = rooms[queue.shift]
        conns = room.is_a?(Hash) && room['connections'].is_a?(Hash) ? room['connections'].values : []
        conns.flat_map { |c| Array(c) }.map(&:to_s).each do |next_id|
          nxt = rooms[next_id]
          next if seen.include?(next_id) || !nxt.is_a?(Hash) || nxt['locked'] == true

          seen << next_id
          queue << next_id
        end
      end
      seen
    end

    # ---------------------------------------------------------------- split gates (shared with Game)
    #
    # The single source for the gated-door split predicate. Game#scenario_has_rfid_cloner?,
    # #object_subtree_rfid_cloner?, #gate_for_connected_room and #gate_splits? delegate here, and
    # scripts/validate_scenario.rb (scenario_contains_rfid_cloner?) calls scenario_has_rfid_cloner?,
    # so the runtime, the validator and the evidence exemption cannot drift.

    # ActiveSupport's present? for the values a gate field holds, without ActiveSupport.
    def present_value?(value)
      case value
      when nil, false then false
      when String then !value.match?(/\A[[:space:]]*\z/)
      when Array, Hash then !value.empty?
      else true
      end
    end

    # True when this object, or anything nested in its contents, is an rfid_cloner.
    def object_subtree_rfid_cloner?(obj)
      return false unless obj.is_a?(Hash)

      data = obj['scenarioData']
      type = obj['type'] || (data.is_a?(Hash) ? data['type'] : nil)
      return true if type == 'rfid_cloner'

      contents = obj['contents']
      contents.is_a?(Array) && contents.any? { |item| object_subtree_rfid_cloner?(item) }
    end

    # True when any room object (or its nested contents) is an rfid_cloner. Room objects only: an
    # NPC's itemsHeld or the start kit does not count (the runtime split proxy, GATED_DOOR §3.1).
    def scenario_has_rfid_cloner?(scenario)
      rooms_of(scenario).each_value.any? do |room|
        room.is_a?(Hash) && room['objects'].is_a?(Array) && room['objects'].any? { |obj| object_subtree_rfid_cloner?(obj) }
      end
    end

    # The gate (with openFor) on the first door whose connectedRoom is room_id, or nil. Doors live
    # per-room, so the door into a room sits in the adjacent room's doors array.
    def gate_for_connected_room(scenario, room_id)
      return nil unless present_value?(room_id)

      rooms_of(scenario).each_value do |room|
        next unless room.is_a?(Hash) && room['doors'].is_a?(Array)

        room['doors'].each do |door|
          next unless door.is_a?(Hash) && door['connectedRoom'] == room_id

          gate = door['gate']
          return gate if gate.is_a?(Hash) && present_value?(gate['openFor'])
        end
      end
      nil
    end

    # A gate splits when it is an own room (gate.ownRoom: true always splits), its playerMayPassIf
    # is server-owned (`owned` answers that) or the scenario has a room rfid_cloner.
    def gate_splits?(scenario, gate, owned)
      return false unless gate.is_a?(Hash)
      return true if gate['ownRoom'] == true

      pass = gate['playerMayPassIf']
      return true if present_value?(pass) && owned.call(pass)

      scenario_has_rfid_cloner?(scenario)
    end

    # True when any door into room_id carries a gate with ownRoom: true (an own room: the guests on
    # openFor go in offstage, and no NPC unlock ever opens it for the player). Every door is read,
    # not only the first gate, so a second doorway cannot hide the flag.
    def own_room?(scenario, room_id)
      return false unless present_value?(room_id)

      rooms_of(scenario).each_value.any? do |room|
        room.is_a?(Hash) && room['doors'].is_a?(Array) && room['doors'].any? do |door|
          door.is_a?(Hash) && door['connectedRoom'] == room_id && door['gate'].is_a?(Hash) && door['gate']['ownRoom'] == true
        end
      end
    end

    # Ids of the NPCs that name target_id in `unlockable` or an eventMapping's unlockDoor.
    def npc_openers(scenario, target_id)
      npc_entries(scenario).filter_map do |entry|
        npc = entry[:npc]
        named = Array(npc['unlockable']).map(&:to_s) +
                Array(npc['eventMappings']).grep(Hash).flat_map { |m| Array(m['unlockDoor']).map(&:to_s) }
        npc['id'].to_s if named.include?(target_id)
      end
    end

    # True when the NPC path into room_id never writes unlockedRooms: the first door with a gate
    # (as Game#gate_for_connected_room picks it) splits, and every NPC that can open the room is in
    # that gate's openFor (Game#gated_route_room? splits only those).
    def split_gate_into?(scenario, room_id, owned)
      gate = gate_for_connected_room(scenario, room_id)
      return false unless gate && gate_splits?(scenario, gate, owned)

      open_for = Array(gate['openFor']).map(&:to_s)
      openers = npc_openers(scenario, room_id)
      !openers.empty? && openers.all? { |id| open_for.include?(id) }
    end

    # Game#awareness_world_room? on scenario data: social.awarenessEpisode.world.room.
    def awareness_world_room?(scenario, room_id)
      social = scenario.is_a?(Hash) ? scenario['social'] : nil
      episode = social.is_a?(Hash) ? social['awarenessEpisode'] : nil
      world = episode.is_a?(Hash) ? episode['world'] : nil
      world.is_a?(Hash) && world['room'].is_a?(String) && world['room'] == room_id
    end

    # Why a room is not evidence (empty when it is). kind 'roomUnlocked' or 'roomReached'.
    def room_rule_errors(scenario, room_id, kind, owned)
      room = rooms_of(scenario)[room_id]
      return ["room '#{room_id}' does not exist"] unless room.is_a?(Hash)
      if awareness_world_room?(scenario, room_id)
        return ["room '#{room_id}' is the awareness episode's world room, which the server serves and counts as " \
                'reached without any unlock']
      end

      errors = []
      unless room['locked'] == true
        errors << "room '#{room_id}' is not locked, so any POST opens it (gap D)"
        return errors
      end
      if CLIENT_TRUSTED_LOCK_TYPES.include?(room['lockType'].to_s)
        errors << "room '#{room_id}' has a #{room['lockType']} lock, which the server takes on the client's word"
      end
      if npc_unlock_targets(scenario).include?(room_id) && !room.key?('npcUnlockRequires')
        exempt = kind == 'roomUnlocked' && split_gate_into?(scenario, room_id, owned)
        unless exempt
          errors << "room '#{room_id}' is opened by an NPC (unlockDoor mapping or unlockable) and has no npcUnlockRequires"
        end
      end
      errors
    end

    # Why an object is not evidence (empty when it is).
    def object_rule_errors(scenario, object_id)
      entry = find_object(scenario, object_id)
      return ["object '#{object_id}' does not exist"] unless entry

      obj = entry[:object]
      return ["object '#{object_id}' is not locked: true"] unless obj['locked'] == true

      errors = []
      if CLIENT_TRUSTED_LOCK_TYPES.include?(obj['lockType'].to_s)
        errors << "object '#{object_id}' has a #{obj['lockType']} lock, which the server takes on the client's word"
      end
      if npc_unlock_targets(scenario).include?(object_id) && !obj.key?('npcUnlockRequires')
        errors << "object '#{object_id}' is in an NPC's unlockable list and has no npcUnlockRequires"
      end
      errors
    end

    def sign_in_pc?(scenario, id)
      BreakEscape::CaptureModel.sign_in_pc_ids(scenario).include?(id.to_s)
    end

    def jack_or_ap?(scenario, id)
      return true if BreakEscape::CaptureModel.reachable_jack_ids(scenario).include?(id.to_s)

      BreakEscape::NetworkModel.wifi_aps(scenario).any? { |e| e[:object]['id'].to_s == id.to_s }
    end

    # Section 3 "server-checked task". `completed_only` is the creditOnPass/deduction/doom task set;
    # `owned` answers server_owned_global_name? (for a room's split gate).
    def server_checked_task?(task, scenario, completed_only, owned)
      task_errors(task, scenario, completed_only, owned).empty?
    end

    def task_errors(task, scenario, completed_only, owned)
      id = task['taskId'].to_s
      type = task['type'].to_s
      return [] if type == 'submit_flags'
      return [] if Array(completed_only).map(&:to_s).include?(id)
      return ["task '#{id}' is #{type}, which the client completes on its own say"] if CLIENT_TASK_TYPES.include?(type)

      case type
      when 'unlock_room'
        room_rule_errors(scenario, task['targetRoom'].to_s, 'roomUnlocked', owned).map { |e| "task '#{id}': #{e}" }
      when 'enter_room'
        room_rule_errors(scenario, task['targetRoom'].to_s, 'roomReached', owned).map { |e| "task '#{id}': #{e}" }
      when 'unlock_object'
        target = task['targetObject'].to_s
        return [] if sign_in_pc?(scenario, target) || jack_or_ap?(scenario, target)

        object_rule_errors(scenario, target).map { |e| "task '#{id}': #{e}" }
      else
        ["task '#{id}' has type '#{type}', which is not server-checked"]
      end
    end

    # ---------------------------------------------------------------- free keys

    # Items an attacker gets for (almost) nothing: the start kit, takeable items in rooms reached
    # through unlocked doors (in unlocked containers), and NPC itemsHeld without giveRequires.
    # [{ item:, source: }]
    def free_items(scenario)
      out = []
      Array(scenario.is_a?(Hash) ? scenario['startItemsInInventory'] : nil).grep(Hash).each do |item|
        out << { item: item, source: 'startItemsInInventory' }
      end
      open_rooms = open_reach_rooms(scenario)
      object_entries(scenario).each do |e|
        next unless e[:open_path] && open_rooms.include?(e[:room]) && e[:object]['takeable'] == true

        out << { item: e[:object], source: "takeable in #{e[:room]}" }
      end
      npc_entries(scenario).each do |entry|
        npc = entry[:npc]
        Array(npc['itemsHeld']).grep(Hash).each do |item|
          next if item.key?('giveRequires')

          out << { item: item, source: "#{npc['id']}'s itemsHeld" }
        end
      end
      out
    end

    def item_ids(item)
      %w[id opens_lock key_id keyId card_id].map { |k| item[k] }.select { |v| text?(v) }.map(&:to_s)
    end

    # The free source of a key, card or lockpick this lock accepts, or nil.
    def free_key_source(scenario, lockable)
      lock_type = lockable['lockType'].to_s
      return nil unless %w[key rfid].include?(lock_type)

      wanted = Array(lockable['requires']).map(&:to_s)
      free_items(scenario).each do |entry|
        item = entry[:item]
        return entry[:source] if lock_type == 'key' && item['type'].to_s == 'lockpick'
        return entry[:source] unless (item_ids(item) & wanted).empty?
      end
      nil
    end

    # ---------------------------------------------------------------- validator

    def validate(spec, scenario, server_owned_globals:, server_completed_only_tasks:)
      owned_set = server_owned_globals.map(&:to_s).to_set
      owned = ->(name) { owned_set.include?(name.to_s) }
      tree = parse(spec)
      unless tree
        return [{ level: :error,
                  message: 'is malformed: use one kind key per spec, an array (all of) or { "anyOf": [...] }, ' \
                           "with non-empty ids. Kinds: #{KINDS.join(', ')}" }]
      end

      out = []
      validate_tree(tree, scenario, owned, owned_set, Array(server_completed_only_tasks), out)
      out.uniq
    end

    def validate_tree(tree, scenario, owned, owned_set, completed_only, out)
      if tree[0] == :leaf
        tree[2].each { |v| validate_leaf(tree[1], v, scenario, owned, owned_set, completed_only, out) }
      else
        tree[1].each { |kid| validate_tree(kid, scenario, owned, owned_set, completed_only, out) }
      end
    end

    def add_error(out, message)
      out << { level: :error, message: message }
    end

    def add_warning(out, message)
      out << { level: :warning, message: message }
    end

    def validate_leaf(kind, value, scenario, owned, owned_set, completed_only, out)
      tag = label(kind, value)
      case kind
      when 'task'
        task = find_task(scenario, value)
        return add_error(out, "#{tag}: no task with that id") unless task

        task_errors(task, scenario, completed_only, owned).each { |e| add_error(out, "#{tag}: #{e}; not server evidence") }
        room_free_key_warning(out, tag, scenario, task['targetRoom'].to_s) if %w[unlock_room enter_room].include?(task['type'])
      when 'flag'
        unless flag_ref_known?(scenario, value)
          add_error(out, "#{tag}: unknown flag ref (name an entry of a submit_flags task's targetFlags, or vm:flag_N " \
                         'for a VM listed under flags)')
        end
        vm_flag_unlisted_warning(out, tag, scenario, value)
      when 'roomUnlocked', 'roomReached'
        errors = room_rule_errors(scenario, value, kind, owned)
        errors.each { |e| add_error(out, "#{tag}: #{e}; not server evidence") }
        room_free_key_warning(out, tag, scenario, value) if errors.empty?
      when 'objectUnlocked'
        validate_object_leaf(out, tag, scenario, value)
      when 'unlocked'
        if room?(scenario, value)
          errors = room_rule_errors(scenario, value, 'roomUnlocked', owned)
          errors.each { |e| add_error(out, "#{tag}: #{e}; not server evidence") }
          room_free_key_warning(out, tag, scenario, value) if errors.empty?
        elsif find_object(scenario, value)
          validate_object_leaf(out, tag, scenario, value)
        else
          add_error(out, "#{tag}: no room or object with that id")
        end
      when 'ops'
        validate_ops(out, tag, scenario, value)
      when 'signedIn'
        add_error(out, "#{tag}: not a sign-in PC (lockType login)") unless sign_in_pc?(scenario, value)
      when 'foothold'
        add_error(out, "#{tag}: not a network jack or Wi-Fi access point") unless jack_or_ap?(scenario, value)
      when 'npcKo'
        validate_npc_ko(out, tag, scenario, value)
      when 'npcMet'
        entry = npc_entries(scenario).find { |e| e[:npc]['id'].to_s == value }
        return add_error(out, "#{tag}: no NPC with that id") unless entry
        return add_error(out, "#{tag}: an account-only NPC is never met (it is stripped from the room data); not server evidence") if entry[:npc]['accountOnly'] == true

        add_warning(out, "#{tag}: presence floor only; an NPC behind unlocked doors is met after one POST")
      when 'serverGlobal'
        name = value['name'].to_s
        unless owned_set.include?(name)
          add_error(out, "#{tag}: '#{name}' is not server-owned (worn, imported, creditOnPass, deduction, doom, lure or " \
                   'the named server globals), so a client sync can write it')
        end
      when 'holding'
        validate_holding(out, tag, scenario, value)
      end
    end

    def validate_object_leaf(out, tag, scenario, object_id)
      errors = object_rule_errors(scenario, object_id)
      errors.each { |e| add_error(out, "#{tag}: #{e}; not server evidence") }
      return unless errors.empty?

      src = free_key_source(scenario, find_object(scenario, object_id)[:object])
      add_warning(out, "#{tag}: evidence costs one POST plus taking the key (#{src})") if src
    end

    # An ops finding is evidence once a technique grant was given for it (opsUsed). Only a weakness
    # with a `grants` entry is ever granted; a decoy or a weakness with no grant never is.
    def validate_ops(out, tag, scenario, finding_id)
      weakness = BreakEscape::NetworkModel.weaknesses(scenario).find { |rec| rec[:finding_id] == finding_id }
      unless weakness
        decoy = BreakEscape::NetworkModel.decoys(scenario).any? { |rec| rec[:finding_id] == finding_id }
        return add_error(out, "#{tag}: a decoy finding is never used, so this is never met") if decoy

        return add_error(out, "#{tag}: no ops finding with that id (<hostId>.<serviceName>.<weaknessId>)")
      end
      return if weakness[:entry]['grants'].is_a?(Hash)

      add_error(out, "#{tag}: the weakness has no grants, so no technique is ever used on it and this is never met")
    end

    def room_free_key_warning(out, tag, scenario, room_id)
      room = rooms_of(scenario)[room_id]
      return unless room.is_a?(Hash) && room['locked'] == true

      src = free_key_source(scenario, room)
      add_warning(out, "#{tag}: evidence costs one POST plus taking the key (#{src})") if src
    end

    # The refs flag_met? can ever meet: one a submit_flags task lists, or a vm:flag_N ref whose VM is
    # under flags (empty when the scenario is rendered without a VM set, as the validator renders it).
    def flag_ref_known?(scenario, ref)
      return true unless flag_tasks_listing(scenario, ref).empty?
      return false unless ref.match?(VM_FLAG_REF)

      flags = scenario['flags']
      flags.is_a?(Hash) && flags[ref.split(':', 2).first].is_a?(Hash)
    end

    # A vm:flag_N ref is accepted for any N once the VM is under flags, but the validator renders
    # without a VM set and cannot see how many flags the VM has: flag_9 on a three-flag VM validates
    # and never resolves. Warn unless some submit_flags task lists a flag of that VM.
    def vm_flag_unlisted_warning(out, tag, scenario, ref)
      return unless ref.match?(VM_FLAG_REF)

      vm = ref.split(':', 2).first
      listed = tasks_of(scenario).any? do |t|
        t['type'] == 'submit_flags' && Array(t['targetFlags']).any? { |f| f.to_s.start_with?("#{vm}:") }
      end
      return if listed

      add_warning(out, "#{tag}: the validator cannot check this flag number without a VM set; a number the VM does not " \
                       'have never resolves at runtime')
    end

    def validate_npc_ko(out, tag, scenario, npc_id)
      entry = npc_entries(scenario).find { |e| e[:npc]['id'].to_s == npc_id }
      return add_error(out, "#{tag}: no NPC with that id") unless entry

      npc = entry[:npc]
      return add_error(out, "#{tag}: an account-only NPC is never in a room, so it is never KO'd; not server evidence") if npc['accountOnly'] == true

      if entry[:room].nil? || npc['koImmune'] == true || npc['nonCombatant'] == true || npc['npcType'].to_s == 'phone'
        return add_error(out, "#{tag}: the NPC cannot be KO'd (not a room NPC, koImmune, nonCombatant, or a phone NPC)")
      end
      return unless open_reach_rooms(scenario).include?(entry[:room])

      add_warning(out, "#{tag}: '#{entry[:room]}' is reached through unlocked doors only, so this is met plus one POST " \
                '(the KO record is a client claim)')
    end

    def validate_holding(out, tag, scenario, item_id)
      known = Array(scenario['startItemsInInventory']).grep(Hash).any? { |i| holding_ids(i).include?(item_id) } ||
              object_entries(scenario).any? { |e| holding_ids(e[:object]).include?(item_id) } ||
              npc_entries(scenario).any? { |e| Array(e[:npc]['itemsHeld']).grep(Hash).any? { |i| holding_ids(i).include?(item_id) } }
      return add_error(out, "#{tag}: no item with that id or opens_lock in the scenario") unless known

      free = free_items(scenario).find { |e| holding_ids(e[:item]).include?(item_id) }
      add_warning(out, "#{tag}: the item is free (#{free[:source]}), so holding it costs one POST") if free
    end
  end
end
