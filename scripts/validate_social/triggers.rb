# frozen_string_literal: true

# Lints for the scenario `triggers` block and for `triggerOnInteract` clue grants (deduction plan 4.6, 5.10, 5.13, 8).
#
#   DL16  the top-level `triggers` array: ids, `on`, `actions` (types and keys from scripts/action_key_table.json,
#         the one source), `where`, `condition`, and the loop, door and double-grant warnings. Runs only when the
#         scenario has a `triggers` key.
#   DL25  a locked object whose triggerOnInteract grants a fact: it runs before the lock check. Warning; an error
#         (X13) when the lock is a PIN or password and a granted fact is a deduction cell (the clue leaks on the
#         first click). Only a scenario with social.deduction has cells.
#   DL26  an unlocked object that has contents, a minigame or takeable: true and whose triggerOnInteract grants a
#         fact: it runs and returns before the contents, scene or pickup. Warning.
#
#   DL48  the meaning of the `influence` action, the `cascade` threshold effect and the `friend` entry (mistakes-cost
#         plan 4): `npc` names a social.characters entry (or one of its channel npc ids); exactly one of `delta` /
#         `set`; `friend` names another character; a cascade has a target with its own friend; and the globals the
#         engine writes (`once`, `<base>_caught_n`, `<base>_caught_at`, `<base>_cascade_heard`, `<base>_burned`) are
#         declared, so synced player state does not grow outside the declared set. Runs over every action list in
#         the scenario and over social.characters; needs no `triggers` key.
#
# DL25 and DL26 run over every scenario's objects and are warnings only (bar DL25's cell error); nothing shipped trips them. Errors print as
# "❌ ERROR: TRIGGERS: DL<n>: ..." and warnings as "⚠️ TRIGGERS: DL<n>: ...". Neither needs a `social` block.
module ValidateSocial
  module Triggers
    TABLE_PATH = File.expand_path('../action_key_table.json', __dir__)
    TRIGGER_KEYS = %w[id on where condition once actions].freeze
    SCALARS = [String, Integer, Float, TrueClass, FalseClass, NilClass].freeze

    def self.err(msg)
      "❌ ERROR: TRIGGERS: #{msg}"
    end

    def self.warn_(msg)
      "⚠️ TRIGGERS: #{msg}"
    end

    # type => { 'required' => [...], 'optional' => [...] }, read from the key table on first use.
    def self.table
      @table ||= JSON.parse(File.read(TABLE_PATH))['actions']
    end

    def self.check(ctx)
      issues = []
      json = ctx.json
      issues.concat(trigger_list(ctx, json['triggers'])) if json.key?('triggers')
      issues.concat(grant_on_interact(json))
      issues.concat(influence_checks(ctx))
      issues
    end

    # ---- DL48 ------------------------------------------------------------------------------------------------

    def self.influence_checks(ctx)
      json = ctx.json
      social = json['social']
      chars = social.is_a?(Hash) ? social['characters'] : nil
      chars = {} unless chars.is_a?(Hash)
      chars = chars.select { |_, c| c.is_a?(Hash) }
      issues = []
      issues.concat(friend_checks(ctx, chars))
      each_influence_action(json) { |a| issues.concat(influence_action_checks(ctx, chars, a)) }
      issues.concat(pickup_needs_warnings(json))
      issues
    end

    # The payload keys that name the picking NPC (npc-needs.js emits `npcId`), and the strict form a mapping
    # condition reads it by: data.npcId === 'x'
    PICKUP_NPC_KEYS = %w[npcId npc_id npc].freeze
    PICKUP_COND_NPC = /\bdata\.(?:npcId|npc_id|npc)\s*===?\s*(['"])(.+?)\1/

    # ⚠️ a trigger on npc_picked_up for an NPC with neither `needs` nor `needsHome`: the client lets an
    # interests-only NPC pick things up, but the server (Game#carry_object!, needs_npc_ids) refuses its carry, so the
    # event is never backed by a real pickup. A needs-less owner wants `"needs": {}`.
    # Read wherever the engine reads one: a top-level trigger (or any nested `{ on, where }` object), with any
    # payload key naming the NPC, as a string or a { "prefix": "..." } matcher; and an eventMapping on
    # npc_picked_up whose condition names the NPC (data.npcId === 'x').
    def self.pickup_needs_warnings(json)
      records = ValidateSocial.npc_records(json).select { |n| n.is_a?(Hash) && n['id'].is_a?(String) }.to_h { |n| [n['id'], n] }
      issues = []
      each_pickup_listener(json) do |label, ids, prefixes|
        named = ids.select { |i| records.key?(i) } + prefixes.flat_map { |pre| records.keys.select { |i| i.start_with?(pre) } }
        named.uniq.each do |id|
          npc = records[id]
          next if npc.key?('needs') || npc.key?('needsHome')

          issues << warn_("DL48: #{label} relies on '#{id}' picking an item up, but '#{id}' has no `needs` or `needsHome`: " \
                          'the server refuses its carry, so the pickup never happens (add "needs": {})')
        end
      end
      issues.uniq
    end

    # Yields (label, [npc ids], [id prefixes]) for every pickup listener that names an NPC
    def self.each_pickup_listener(node, &block)
      case node
      when Hash
        if node['on'].is_a?(String) && node['on'].start_with?('npc_picked_up') && node['where'].is_a?(Hash)
          ids = []
          prefixes = []
          PICKUP_NPC_KEYS.each do |k|
            v = node['where'][k]
            ids << v if v.is_a?(String)
            prefixes << v['prefix'] if v.is_a?(Hash) && v['prefix'].is_a?(String) && !v['prefix'].empty?
          end
          yield "trigger '#{node['id']}'", ids, prefixes unless ids.empty? && prefixes.empty?
        elsif node['eventPattern'].is_a?(String) && node['eventPattern'].start_with?('npc_picked_up') && node['condition'].is_a?(String)
          ids = node['condition'].scan(PICKUP_COND_NPC).map(&:last)
          yield "eventMapping '#{node['eventPattern']}'", ids, [] unless ids.empty?
        end
        node.each_value { |v| each_pickup_listener(v, &block) }
      when Array
        node.each { |v| each_pickup_listener(v, &block) }
      end
    end

    # Character id for a character key or a channel npc id; nil when it resolves to none
    def self.character_for(chars, npc)
      return nil unless npc.is_a?(String)
      return npc if chars.key?(npc)

      chars.each { |id, c| return id if c['channels'].is_a?(Hash) && c['channels'].values.include?(npc) }
      nil
    end

    # The base the engine derives its per-character globals from: the influence global without `_influence`
    def self.influence_base(id, char)
      g = char.dig('influence', 'global')
      (g.is_a?(String) && !g.empty? ? g : "#{id}_influence").sub(/_influence\z/, '')
    end

    def self.each_influence_action(node, &block)
      case node
      when Hash
        yield node if node['type'] == 'influence'
        node.each_value { |v| each_influence_action(v, &block) }
      when Array
        node.each { |v| each_influence_action(v, &block) }
      end
    end

    def self.absent?(v)
      v.nil? || v == ''
    end

    def self.num?(v)
      v.is_a?(Numeric)
    end

    def self.declared_or(ctx, name, what)
      ctx.all_globals.key?(name) ? [] : [err("DL48: #{what} writes '#{name}', which is not declared in globalVariables (synced state must not grow outside the declared set)")]
    end

    def self.influence_action_checks(ctx, chars, action)
      id = character_for(chars, action['npc'])
      return [err("DL48: influence action npc '#{action['npc']}' is not a social.characters entry or one of its channel npc ids; the press would do nothing")] unless id

      issues = []
      # The engine (applyAction) reads null and an empty string as absent, for delta, set and once
      delta = action.key?('delta') && !absent?(action['delta'])
      set = action.key?('set') && !absent?(action['set'])
      issues << err("DL48: influence action on '#{id}' needs exactly one of `delta` and `set` (it has #{delta && set ? 'both' : 'neither'})") if delta == set
      issues << err("DL48: influence action on '#{id}' has a non-numeric `delta`") if delta && !num?(action['delta'])
      issues << err("DL48: influence action on '#{id}' has a non-numeric `set`") if set && !num?(action['set'])
      if action.key?('doing')
        doing = action['doing']
        if !doing.is_a?(String) || doing.strip.empty?
          issues << err("DL48: influence action on '#{id}' has a `doing` that is not a non-empty string")
        elsif doing.length > 60
          issues << err("DL48: influence action on '#{id}' has a `doing` over 60 characters (#{doing.length}); the catch cue is one short line")
        elsif action['reason'] != 'caught'
          issues << warn_("DL48: influence action on '#{id}' sets `doing` but its reason is not \"caught\"; the cue is never shown")
        end
      end
      base = influence_base(id, chars[id])
      issues.concat(declared_or(ctx, "#{base}_caught_n", "influence action on '#{id}' with `cap`")) if num?(action['cap']) && action['cap'] > 0
      issues.concat(declared_or(ctx, "#{base}_caught_at", "influence action on '#{id}' with `window`")) if num?(action['window']) && action['window'] > 0
      once = action['once']
      once = nil if absent?(once)
      if once.is_a?(String) && !once.empty?
        issues.concat(declared_or(ctx, once, "influence action on '#{id}' with `once`"))
      elsif once == true
        reason = action['reason'].is_a?(String) ? action['reason'] : 'action'
        issues.concat(declared_or(ctx, "#{base}_once_#{reason}", "influence action on '#{id}' with `once: true`"))
      elsif !once.nil? && once != false
        issues << err("DL48: influence action on '#{id}' has `once` that is neither true, false nor a declared global name")
      end
      issues
    end

    def self.friend_checks(ctx, chars)
      issues = []
      chars.each do |id, c|
        friend = c['friend']
        if c.key?('friend')
          if !friend.is_a?(String) || friend.empty? || !chars.key?(friend)
            issues << err("DL48: social.characters.#{id}.friend '#{friend}' is not a social.characters entry")
          elsif friend == id
            issues << err("DL48: social.characters.#{id}.friend names the character itself")
          end
        end
        base = influence_base(id, c)
        cascades = Array(c['thresholds']).grep(Hash).flat_map { |t| Array(t['effects']).grep(Hash) }.select { |e| e['type'] == 'cascade' }
        issues.concat(declared_or(ctx, "#{base}_burned", "a burned threshold on '#{id}'")) if Array(c['thresholds']).grep(Hash).any? { |t| t['id'] == 'burned' }
        cascades.each do |e|
          target = e['friend'] || friend
          if !chars.key?(target) || target == id
            issues << err("DL48: social.characters.#{id} has a cascade effect but no friend (give the character a `friend`, or the effect one) that is another social.characters entry")
            next
          end
          t = chars[target]
          issues << warn_("DL48: the cascade from '#{id}' reaches '#{target}', which has no `friend` of its own: the engine never lowers such a character (the Kwame rule)") unless t['friend'].is_a?(String)
          tb = influence_base(target, t)
          issues.concat(declared_or(ctx, "#{tb}_cascade_heard", "the cascade from '#{id}' to '#{target}'"))
          issues.concat(declared_or(ctx, "#{tb}_burned", "the cascade from '#{id}' to '#{target}' (it checks the friend is not Burned)"))
        end
      end
      issues.uniq
    end

    # ---- DL16 ------------------------------------------------------------------------------------------------

    def self.trigger_list(ctx, list)
      return [err('DL16: `triggers` must be an array of trigger objects')] unless list.is_a?(Array)

      issues = []
      seen = {}
      openers = nil
      lazy_openers = -> { openers ||= build_openers(ctx) }
      list.each_with_index do |t, i|
        unless t.is_a?(Hash)
          issues << err("DL16: triggers[#{i}] must be an object")
          next
        end
        id = t['id']
        label = id.is_a?(String) && !id.strip.empty? ? "trigger '#{id}'" : "triggers[#{i}]"
        if !id.is_a?(String) || id.strip.empty?
          issues << err("DL16: triggers[#{i}] has no id; its fired state is saved under trig_fired:<id>")
        elsif seen.key?(id)
          issues << err("DL16: trigger id '#{id}' is used more than once (triggers[#{seen[id]}] and triggers[#{i}])")
        else
          seen[id] = i
        end
        issues.concat(trigger_checks(t, label, lazy_openers))
      end
      issues.concat(double_grants(ctx.json, list))
      issues
    end

    def self.trigger_checks(trig, label, openers)
      issues = []
      on = trig['on']
      issues << err("DL16: #{label} has no `on` event name") if !on.is_a?(String) || on.strip.empty?
      issues.concat(where_checks(trig, label))
      if trig.key?('condition') && condition_checker?
        problem = Object.send(:action_condition_problem, trig['condition'])
        issues << err("DL16: #{label} condition #{problem}") if problem
      end
      issues << err("DL16: #{label} `once` must be true or false") if trig.key?('once') && ![true, false].include?(trig['once'])
      trig.each_key do |k|
        issues << err("DL16: #{label} has unknown key '#{k}' (keys: #{TRIGGER_KEYS.join(', ')})") unless TRIGGER_KEYS.include?(k) || k.start_with?('_')
      end
      acts = trig['actions']
      if !acts.is_a?(Array) || acts.empty?
        issues << err("DL16: #{label} needs `actions`, a non-empty array")
      else
        issues.concat(action_list(acts, label))
        issues.concat(loop_warnings(trig, label)) if trig['once'] == false
        issues.concat(door_warnings(trig, label, openers.call))
      end
      issues
    end

    # The matcher forms scenario-triggers.js matchesWhere reads besides plain equality
    def self.where_matcher?(value)
      value.is_a?(Hash) && value.size == 1 &&
        ((value['prefix'].is_a?(String) && !value['prefix'].empty?) || [true, false].include?(value['present']))
    end

    def self.where_checks(trig, label)
      return [] unless trig.key?('where')

      where = trig['where']
      return [err("DL16: #{label} `where` must be an object of payload fields and scalar values")] unless where.is_a?(Hash)

      where.filter_map do |k, v|
        next if SCALARS.any? { |c| v.is_a?(c) }
        next if where_matcher?(v)

        err("DL16: #{label} `where.#{k}` must be a string, number, true, false or null (equality on one payload field), " \
            'or a matcher { "prefix": "text" } / { "present": true|false }')
      end
    end

    # action_condition_problem lives in validate_scenario.rb (the strict action-condition grammar); a caller that
    # loads only validate_social.rb has no grammar to check against, so the condition check is skipped there.
    def self.condition_checker?
      Object.private_method_defined?(:action_condition_problem) || Object.method_defined?(:action_condition_problem)
    end

    # The action types and keys of a list, from the key table; recurses into confirm_action.onConfirm.
    def self.action_list(acts, owner, path = 'actions')
      issues = []
      acts.each_with_index do |a, i|
        at = "#{path}[#{i}]"
        unless a.is_a?(Hash)
          issues << err("DL16: #{owner} #{at} must be an action object")
          next
        end
        type = a['type']
        if !type.is_a?(String) || type.empty?
          issues << err("DL16: #{owner} #{at} needs a string `type`")
          next
        end
        spec = table[type]
        unless spec
          issues << err("DL16: #{owner} action type '#{type}' is unknown (#{at}); the known types are the rows of scripts/action_key_table.json")
          next
        end
        issues.concat(action_keys(a, spec, type, "#{owner} #{at}"))
        issues.concat(action_list(a['onConfirm'], owner, "#{at}.onConfirm")) if type == 'confirm_action' && a['onConfirm'].is_a?(Array)
      end
      issues
    end

    def self.action_keys(action, spec, type, where)
      issues = []
      allowed = spec['required'] + spec['optional'] + %w[type condition]
      spec['required'].each { |k| issues << err("DL16: #{where} (#{type}) is missing required key '#{k}'") unless action.key?(k) }
      extra = action.keys.reject { |k| allowed.include?(k) || k.start_with?('_') }
      unless extra.empty?
        issues << err("DL16: #{where} (#{type}) has unknown key(s): #{extra.join(', ')} (keys read: #{(spec['required'] + spec['optional']).join(', ')})")
      end
      issues
    end

    # ⚠️ once: false with an action that can fire the trigger's own event, or an item_picked_up event.
    def self.loop_warnings(trig, label)
      on = trig['on']
      return [] unless on.is_a?(String)

      issues = []
      if on.start_with?('item_picked_up')
        issues << warn_("DL16: #{label} has once: false on '#{on}': the pickup event fires again for the same item (drop it and pick it up), so the actions repeat; use once: true or a condition")
      end
      loop_actions(trig['actions']).each do |a|
        if a['type'] == 'set_global' && a['key'].is_a?(String) && own_event?(on, "global_variable_changed:#{a['key']}")
          issues << warn_("DL16: #{label} has once: false on '#{on}' and sets '#{a['key']}', which fires that event again: the trigger can loop")
        elsif a['type'] == 'emit_event' && a['event_name'].is_a?(String) && own_event?(on, a['event_name'])
          issues << warn_("DL16: #{label} has once: false on '#{on}' and emits '#{a['event_name']}', which fires that event again: the trigger can loop")
        end
      end
      issues
    end

    # The actions a trigger runs, with those inside a confirm_action's onConfirm (at any depth)
    def self.loop_actions(list)
      Array(list).grep(Hash).flat_map do |a|
        a['type'] == 'confirm_action' ? [a] + loop_actions(a['onConfirm']) : [a]
      end
    end

    # True when an event named `emitted` matches the trigger's `on` (a trailing * matches a prefix).
    def self.own_event?(on, emitted)
      on.end_with?('*') ? emitted.start_with?(on.chomp('*')) : on == emitted
    end

    # ⚠️ a trigger on door_unlocked for a room an NPC's ink opens with #unlock_door: that path emits
    # door_unlocked_by_npc, so the trigger would never hear it.
    #
    # door_unlocked's payload (unlock-system.js unlockTarget) gives roomId as the room the door sprite stands in
    # and connectedRoom as the locked room behind it (doors.js doorProperties, lock read from connectedRoom's
    # data), so a trigger keyed on the room that was opened matches connectedRoom. door_unlocked_by_npc gives
    # the opened room as roomId.
    def self.door_warnings(trig, label, openers)
      return [] unless trig['on'] == 'door_unlocked' && trig['where'].is_a?(Hash)

      issues = []
      where = trig['where']
      if where['roomId'].is_a?(String) && !where.key?('connectedRoom')
        issues << warn_("DL16: #{label} matches door_unlocked on roomId '#{where['roomId']}', the room the door stands in, " \
                        "not the room it opens: match connectedRoom: '<the locked room>'")
      end
      room = where['connectedRoom'] || where['roomId']
      # Quiet for an opener whose ink line also sets every global this trigger sets: nothing is lost.
      npc = room.is_a?(String) ? openers[room].find { |_n, globals| !sets_only?(trig['actions'], globals) }&.first : nil
      issues << warn_("DL16: #{label} listens for door_unlocked on '#{room}', which NPC '#{npc}' opens: also listen for door_unlocked_by_npc") if npc
      issues
    end

    # True when every action is a set_global of a global in `globals` (and there is at least one action).
    def self.sets_only?(actions, globals)
      acts = Array(actions)
      !acts.empty? && acts.all? { |a| a.is_a?(Hash) && a['type'] == 'set_global' && globals.include?(a['key']) }
    end

    # room id => { npc id => globals set (#set_global:<name>) on the ink lines that hold #unlock_door:<room> }.
    # Empty when the ink cannot be found.
    def self.build_openers(ctx)
      map = Hash.new { |h, k| h[k] = {} }
      return map unless ctx.repo_root

      ValidateSocial.npc_story_paths(ctx.json).each do |npc, story|
        root = ValidateSocial.ink_source_path(ctx.repo_root, story)
        next unless root && File.file?(root)

        ValidateSocial.ink_files(root).each do |file|
          File.read(file, encoding: 'UTF-8').each_line do |line|
            line.scan(/#\s*unlock_door\s*:\s*([A-Za-z0-9_]+)/) do |(room)|
              set = (map[room][npc] ||= [])
              line.scan(/#\s*set_global\s*:\s*(\w+)/) { |(g)| set << g }
            end
          end
        end
      end
      map
    end

    # ⚠️ one event grants the same fact from both an eventMapping's actions and a trigger.
    def self.double_grants(json, list)
      mapped = Hash.new { |h, k| h[k] = {} } # event pattern => { fact => npc id }
      ValidateSocial.npc_records(json).each do |npc|
        Array(npc['eventMappings']).each do |m|
          next unless m.is_a?(Hash) && m['eventPattern'].is_a?(String) && m['actions'].is_a?(Array)

          granted_facts(m['actions']).each { |f| mapped[m['eventPattern']][f] ||= npc['id'] }
        end
      end
      issues = []
      list.each do |t|
        next unless t.is_a?(Hash) && t['on'].is_a?(String) && t['actions'].is_a?(Array)

        granted_facts(t['actions']).each do |f|
          npc = mapped.dig(t['on'], f)
          next unless npc

          issues << warn_("DL16: trigger '#{t['id']}' and an event mapping on NPC '#{npc}' both grant '#{f}' on '#{t['on']}': keep one route")
        end
      end
      issues
    end

    # Fact ids named by grant_fact / grant_facts actions in a list (nested onConfirm included).
    def self.granted_facts(acts)
      acts.flat_map do |a|
        next [] unless a.is_a?(Hash)

        own = a['type'] == 'grant_facts' ? Array(a['facts']) : [a['type'] == 'grant_fact' ? a['fact'] : nil]
        nested = a['type'] == 'confirm_action' && a['onConfirm'].is_a?(Array) ? granted_facts(a['onConfirm']) : []
        own.grep(String) + nested
      end.uniq
    end

    # ---- DL25 and DL26 ---------------------------------------------------------------------------------------

    # Lock types the engine asks for after triggerOnInteract has run (a `login` PC never runs it)
    CODE_LOCKS = %w[pin password].freeze

    # The deduction cells (intel facts with a `deduction` hash) of a scenario that opts in with social.deduction
    def self.deduction_cells(json)
      social = json['social']
      return [] unless social.is_a?(Hash) && social['deduction'].is_a?(Hash) && social['intelFacts'].is_a?(Hash)

      social['intelFacts'].select { |_, f| f.is_a?(Hash) && f['deduction'].is_a?(Hash) }.keys
    end

    def self.grant_on_interact(json)
      issues = []
      cells = deduction_cells(json)
      Mail.each_object(json) do |obj, path|
        acts = obj['triggerOnInteract']
        next unless acts.is_a?(Array)

        facts = granted_facts(acts)
        next if facts.empty?

        id = obj['id'] || obj['name'] || path
        fact = facts.first
        leak = obj['locked'] == true && CODE_LOCKS.include?(obj['lockType']) ? (facts & cells).first : nil
        if leak
          issues << err("DL25: triggerOnInteract on #{obj['lockType']}-locked '#{id}' grants deduction cell '#{leak}' on the " \
                        'first click, before the lock is asked for (interactions.js runs it first): put the evidence in ' \
                        "contents, or grant it from a trigger on the unlock event")
        elsif obj['locked'] == true
          issues << warn_("DL25: triggerOnInteract on locked '#{id}' grants '#{fact}' before the lock: put the evidence in contents")
        elsif early_return?(obj)
          issues << warn_("DL26: triggerOnInteract on '#{id}' grants '#{fact}' and returns before its contents, minigame or pickup: grant from a trigger on the scene's event")
        end
      end
      issues
    end

    def self.early_return?(obj)
      Array(obj['contents']).any? || obj['minigameData'].is_a?(Hash) || obj['takeable'] == true
    end
  end
end
