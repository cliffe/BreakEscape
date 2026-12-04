# frozen_string_literal: true

module BreakEscape
  # Server evidence (SERVER_TRUST_FIX_PLAN.md section 3): asks whether something honest play leaves
  # behind is on the server's own record.
  #
  #   met?(game, spec)          -> true/false. Reads existing records only; never writes, never saves.
  #   unmet(game, spec)         -> array of short strings for a `missing` list ("roomReached:blast_tunnel").
  #   validate(spec, scenario)  -> array of { level: :error|:warning, message: } for the validator.
  #
  # A spec is a Hash with exactly one kind key, an Array of specs (all must be met), or
  # { "anyOf": [spec, ...] } (at least one). A kind's value is one id or a list (all of them).
  # Anything malformed, unknown or not in the scenario is not met (fail closed) and a validator ERROR.
  #
  # SLICE S4 BUILD: the smallest self-contained version, written for the room key npcUnlockRequires
  # while S1 builds the full module on its own branch. It knows the kinds S4 and S5 use (task,
  # roomUnlocked, roomReached, npcMet, serverGlobal). Every other kind of the plan's table is refused
  # (not met, validator ERROR) until S1's version replaces this file at merge. The static server-owned
  # globals here cover the gate credit globals, imports, worn globals and the named constant; S1 adds
  # the deduction, doom and lure blocks.
  #
  # Plain Ruby (no ActiveSupport), so scripts/validate_scenario.rb can require_relative it.
  module ServerEvidence
    module_function

    KINDS = %w[task flag roomUnlocked roomReached objectUnlocked signedIn foothold npcKo npcMet serverGlobal holding].freeze
    SUPPORTED = %w[task roomUnlocked roomReached npcMet serverGlobal].freeze
    CLIENT_TRUSTED_LOCKS = %w[biometric bluetooth ble].freeze
    NEVER_EVIDENCE_TASK_TYPES = %w[collect_items custom manual npc_conversation].freeze
    # Mirrors Game::SERVER_OWNED_GLOBAL_NAMES (kept here so the validator needs no Rails).
    NAMED_SERVER_GLOBALS = %w[se_captures].freeze

    # ---- runtime ----------------------------------------------------------------------------

    def met?(game, spec)
      unmet(game, spec).empty?
    end

    def unmet(game, spec)
      scenario = game.scenario_data
      return ['malformed'] unless scenario.is_a?(Hash)

      collect_unmet(game, spec, scenario)
    end

    def collect_unmet(game, spec, scenario)
      case spec
      when Array
        return ['malformed:empty'] if spec.empty?

        spec.flat_map { |part| collect_unmet(game, part, scenario) }
      when Hash
        return ['malformed'] unless spec.size == 1

        kind, value = spec.first
        if kind == 'anyOf'
          return ['malformed:anyOf'] unless value.is_a?(Array) && !value.empty?

          branches = value.map { |part| collect_unmet(game, part, scenario) }
          return [] if branches.any?(&:empty?)

          ["anyOf(#{branches.map { |b| b.join('+') }.join('|')})"]
        else
          kind_unmet(game, kind.to_s, value, scenario)
        end
      else
        ['malformed']
      end
    end

    def kind_unmet(game, kind, value, scenario)
      return ["unknownKind:#{kind}"] unless SUPPORTED.include?(kind)

      if kind == 'serverGlobal'
        return ['serverGlobal:malformed'] unless value.is_a?(Hash) && value['name'].is_a?(String)

        return server_global_met?(game, value) ? [] : ["serverGlobal:#{value['name']}"]
      end

      ids = ids_of(value)
      return ["#{kind}:malformed"] if ids.empty?

      ids.reject { |id| id_met?(game, kind, id, scenario) }.map { |id| "#{kind}:#{id}" }
    end

    def id_met?(game, kind, id, scenario)
      case kind
      when 'task'
        task = find_task(scenario, id)
        task && task_completed?(game, id) &&
          server_checked_task?(task, scenario, Array(game.server_completed_only_task_ids))
      when 'roomUnlocked'
        rooms_of(scenario).key?(id) && game.room_unlocked?(id) ? true : false
      when 'roomReached'
        rooms_of(scenario).key?(id) && game.player_reached_room?(id) ? true : false
      when 'npcMet'
        Array(game.player_state['encounteredNPCs']).include?(id)
      else
        false
      end
    end

    def task_completed?(game, task_id)
      tasks = game.player_state.is_a?(Hash) ? game.player_state['objectivesState'] : nil
      tasks = tasks.is_a?(Hash) ? tasks['tasks'] : nil
      entry = tasks.is_a?(Hash) ? tasks[task_id] : nil
      entry.is_a?(Hash) && entry['status'] == 'completed'
    end

    def server_global_met?(game, value)
      name = value['name']
      return false unless game.server_owned_global_name?(name)

      globals = game.player_state['globalVariables']
      current = globals.is_a?(Hash) ? globals[name] : nil
      value.key?('equals') ? current == value['equals'] : (current != nil && current != false)
    end

    # ---- validator --------------------------------------------------------------------------

    # `scenario` is the rendered scenario hash. Optional `server_owned:` (an Array or Set of global
    # names) replaces the built-in static derivation, for a caller that already has a wider one.
    def validate(spec, scenario, server_owned: nil)
      issues = []
      owned = server_owned ? server_owned.to_a.map(&:to_s) : static_server_owned_globals(scenario)
      validate_node(spec, scenario, owned, issues, 'spec')
      issues
    end

    def validate_node(spec, scenario, owned, issues, at)
      err = ->(m) { issues << { level: :error, message: "#{at}: #{m}" } }
      case spec
      when Array
        return err.call('an empty list is never met') if spec.empty?

        spec.each_with_index { |part, i| validate_node(part, scenario, owned, issues, "#{at}[#{i}]") }
      when Hash
        return err.call("a spec has exactly one kind key (got #{spec.keys.join(', ')})") unless spec.size == 1

        kind, value = spec.first
        kind = kind.to_s
        if kind == 'anyOf'
          return err.call('anyOf takes a non-empty list of specs') unless value.is_a?(Array) && !value.empty?

          value.each_with_index { |part, i| validate_node(part, scenario, owned, issues, "#{at}.anyOf[#{i}]") }
        elsif !KINDS.include?(kind)
          err.call("unknown evidence kind '#{kind}'")
        elsif !SUPPORTED.include?(kind)
          err.call("evidence kind '#{kind}' is not supported by this build yet")
        else
          validate_kind(kind, value, scenario, owned, issues, "#{at}.#{kind}")
        end
      else
        err.call('a spec is an object or a list of objects')
      end
    end

    def validate_kind(kind, value, scenario, owned, issues, at)
      err = ->(m) { issues << { level: :error, message: "#{at}: #{m}" } }
      warn = ->(m) { issues << { level: :warning, message: "#{at}: #{m}" } }

      if kind == 'serverGlobal'
        unless value.is_a?(Hash) && value['name'].is_a?(String) && !value['name'].empty? &&
               (value.keys - %w[name equals]).empty?
          return err.call('serverGlobal takes { "name": n } or { "name": n, "equals": v }')
        end

        unless owned.include?(value['name'])
          err.call("global '#{value['name']}' is client-written, not server-owned (a forged sync could set it)")
        end
        return
      end

      ids = ids_of(value)
      return err.call('takes an id or a non-empty list of ids') if ids.empty?

      ids.each do |id|
        case kind
        when 'task'
          task = find_task(scenario, id)
          next err.call("task '#{id}' is not in the scenario's objectives") unless task

          reason = task_not_server_checked_reason(task, scenario)
          err.call("task '#{id}' is not server-checked (#{reason})") if reason
        when 'roomUnlocked', 'roomReached'
          room_rule_errors(id, scenario, roomUnlocked: kind == 'roomUnlocked').each { |m| err.call(m) }
        when 'npcMet'
          next err.call("NPC '#{id}' is not in the scenario") unless npc_ids(scenario).include?(id)

          warn.call("npcMet '#{id}' is a presence floor only; an NPC behind unlocked doors is met after one POST")
        end
      end
    end

    # The section 3 room rule: a room is evidence only when getting into it needs a lock the server checks.
    def room_rule_errors(room_id, scenario, roomUnlocked: false)
      room = rooms_of(scenario)[room_id]
      return ["room '#{room_id}' is not in the scenario"] unless room.is_a?(Hash)

      errors = []
      unless room['locked'] == true
        errors << "room '#{room_id}' is not locked, so any POST /unlock opens it (gap D)"
      end
      if CLIENT_TRUSTED_LOCKS.include?(room['lockType'].to_s)
        errors << "room '#{room_id}' has a #{room['lockType']} lock, which the server does not check"
      end
      if npc_door_named?(room_id, scenario) && !room.key?('npcUnlockRequires') &&
         !(roomUnlocked && split_gate_room?(room_id, scenario))
        errors << "room '#{room_id}' opens on an NPC unlockDoor mapping or unlockable with no npcUnlockRequires"
      end
      errors
    end

    def task_not_server_checked_reason(task, scenario)
      type = task['type'].to_s
      return "type #{type} is client-completed" if NEVER_EVIDENCE_TASK_TYPES.include?(type)
      return nil if type == 'submit_flags'
      return nil if completed_only_task_ids(scenario).include?(task['taskId'].to_s)

      if %w[unlock_room enter_room].include?(type)
        room = task['targetRoom'].to_s
        errs = room_rule_errors(room, scenario, roomUnlocked: type == 'unlock_room')
        return errs.empty? ? nil : errs.first
      end
      "type #{type.empty? ? '(none)' : type} is not a server-checked task type in this build"
    end

    def server_checked_task?(task, scenario, completed_only_ids)
      return true if completed_only_ids.include?(task['taskId'].to_s)

      task_not_server_checked_reason(task, scenario).nil?
    end

    # ---- static scenario reads (shared by both halves) --------------------------------------

    def ids_of(value)
      list = value.is_a?(Array) ? value : [value]
      return [] if list.empty? || !list.all? { |v| v.is_a?(String) && !v.empty? }

      list
    end

    def rooms_of(scenario)
      rooms = scenario.is_a?(Hash) ? scenario['rooms'] : nil
      rooms.is_a?(Hash) ? rooms : {}
    end

    def find_task(scenario, task_id)
      Array(scenario['objectives']).each do |aim|
        next unless aim.is_a?(Hash)

        task = Array(aim['tasks']).find { |t| t.is_a?(Hash) && t['taskId'] == task_id }
        return task if task
      end
      nil
    end

    # Every NPC record: room npcs plus any other hash in the scenario that carries an id and
    # eventMappings or unlockable (headless records, phone contacts). Used only for door naming
    # and id checks, so over-collecting is harmless.
    def npc_records(scenario)
      out = []
      rooms_of(scenario).each_value do |room|
        Array(room['npcs']).each { |n| out << n if n.is_a?(Hash) } if room.is_a?(Hash)
      end
      social = scenario['social']
      walk = lambda do |node|
        case node
        when Hash
          out << node if node['id'].is_a?(String) && (node.key?('eventMappings') || node.key?('emailRecord'))
          node.each_value { |v| walk.call(v) }
        when Array then node.each { |v| walk.call(v) }
        end
      end
      walk.call(social) if social
      out
    end

    def npc_ids(scenario)
      npc_records(scenario).map { |n| n['id'] }.compact.uniq
    end

    # True when an NPC's unlockDoor mapping or `unlockable` list names the room, i.e. the
    # 'npc' unlock path can open it (Game#validate_unlock).
    def npc_door_named?(room_id, scenario)
      npc_records(scenario).any? do |npc|
        Array(npc['unlockable']).map(&:to_s).include?(room_id) ||
          Array(npc['eventMappings']).any? { |m| m.is_a?(Hash) && Array(m['unlockDoor']).map(&:to_s).include?(room_id) }
      end
    end

    # A door gate with openFor whose NPC path goes to npcRouteRooms (Game#gate_splits?): a
    # server-owned playerMayPassIf, or an rfid_cloner anywhere in the scenario.
    def split_gate_room?(room_id, scenario)
      owned = static_server_owned_globals(scenario)
      rooms_of(scenario).each_value.any? do |room|
        next false unless room.is_a?(Hash)

        Array(room['doors']).any? do |door|
          gate = door.is_a?(Hash) && door['connectedRoom'] == room_id ? door['gate'] : nil
          next false unless gate.is_a?(Hash) && Array(gate['openFor']).any?

          pass = gate['playerMayPassIf']
          (pass.is_a?(String) && owned.include?(pass)) || contains_rfid_cloner?(scenario)
        end
      end
    end

    def contains_rfid_cloner?(node)
      case node
      when Hash then node['type'] == 'rfid_cloner' || node.each_value.any? { |v| contains_rfid_cloner?(v) }
      when Array then node.any? { |v| contains_rfid_cloner?(v) }
      else false
      end
    end

    # Tasks a door gate credits (Game.completed_only_task_ids_in): server-completed only.
    def completed_only_task_ids(scenario)
      gate_credit_blocks(scenario).filter_map do |block|
        t = block['completeTask']
        t.to_s if t.is_a?(String) && !t.empty?
      end.uniq
    end

    def gate_credit_blocks(scenario)
      blocks = []
      rooms_of(scenario).each_value do |room|
        next unless room.is_a?(Hash)

        Array(room['doors']).each do |door|
          credit = door.is_a?(Hash) && door['gate'].is_a?(Hash) ? door['gate']['creditOnPass'] : nil
          credit.each_value { |b| blocks << b if b.is_a?(Hash) } if credit.is_a?(Hash)
        end
      end
      blocks
    end

    # Static union of server-owned globals (see the build note at the top for what S1 adds).
    def static_server_owned_globals(scenario)
      names = NAMED_SERVER_GLOBALS.dup
      gate_credit_blocks(scenario).each do |b|
        names.concat(b['setGlobal'].keys.map(&:to_s)) if b['setGlobal'].is_a?(Hash)
      end
      Array(scenario['importGlobals']).each do |entry|
        n = import_name(entry)
        names << n if n
      end
      names.concat(Array(BreakEscape::WearableModel.worn_globals(scenario))) if defined?(BreakEscape::WearableModel)
      names.uniq
    end

    # Mirrors CarryOver.import_name without ActiveSupport.
    def import_name(entry)
      return nil unless entry.is_a?(Hash)

      if entry.key?('completed')
        s = entry['completed'].to_s
        return s.strip.empty? ? nil : s
      end
      return entry['as'].to_s if entry['as'].is_a?(String) && !entry['as'].strip.empty?

      prefix = entry['from'].to_s[/\A((?:m|sis)\d\d)_/, 1]
      var = entry['var'].to_s
      prefix && !var.strip.empty? ? "#{prefix}_#{var}" : nil
    end
  end
end
