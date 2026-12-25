# Create a playtest game the same way the standalone "new game" form does.
#
#   BREAK_ESCAPE_STANDALONE=true bin/rails runner tools/playtest/new-game.rb <mission> [flag_hints.xml] [--imports=none|latest|<file.json>]
#
# From a git worktree, use tools/playtest/new-game.sh instead, with the same
# arguments and without the bin/rails prefix. It sets BUNDLE_PATH to the main
# checkout's vendor/bundle, because a worktree has none. Or set BUNDLE_PATH
# yourself. Plain bin/rails does not find the gems there.
#
# <mission> is the scenario name ("m02_ransomed_trust") or the numeric id.
#
# Flags come from a SecGen flag-hints XML, seeded BEFORE save! so the scenario
# ERB renders with them. With no XML the scenario is read to work out which VM
# it wants and how many flags, and stand-in values are synthesised — so the
# usual case is one argument and no XML to write. Pass an XML only to control
# the exact values (a real SecGen build, or reproducing someone else's run).
#
# Aborts rather than handing back a game with no valid flags: that failure makes
# every flag submission return "Invalid flag" and looks exactly like a scenario
# bug halfway through a run.
#
# --imports (carry-over, docs/agents/CARRY_OVER_PLAN.md) sets what a mission
# with importGlobals takes from earlier missions:
#   none    (the default) every import at its default: "never played". Every
#           local playtest shares one demo player, so without this an earlier
#           test run's finished m06 would leak into the next m07 run.
#   latest  look the player's finished runs up, as a real game does.
#   <file>  a JSON object { "m06_assets_seized": true, "m06_completed": true }.
# Games started from the browser UI always look up (latest).
#
# Test-only head-start options (they edit this one game row, nothing in the
# engine; a normal "new game" cannot reach them). Repeatable; both
# `--opt value` and `--opt=value` work:
#   --start-room ROOM_ID   begin in that room (rewrites THIS game's copy of
#                          scenario_data['startRoom'], so it is unlocked, loaded
#                          and the spawn point). Must be a room id in the scenario.
#                          Phone NPCs (npcType "phone") defined in the original start
#                          room are moved into the new start room in this game's copy,
#                          because the client only loads the start room's NPCs at boot
#                          and would otherwise never register them (contacts, hub,
#                          #unlock_door). Other NPCs stay where they are; a person NPC
#                          outside the new start room that owns eventMappings gets a
#                          WARNING naming it (use --carry-npc).
#   --carry-npc NPC_ID     also move this NPC (any type) from the original start room
#                          into the new start room. Repeatable. It spawns at its
#                          x/y in the new room, so use for position-free NPCs.
#   --unlock ROOM_ID       also mark a room unlocked (the start room always is)
#   --keep-gated-unlocked  a gated (tailgate) room such as lab_physical_pentest's secure_area is
#                          demoted to a route room on first load (its world items then refuse
#                          pickup: 422 "Room not unlocked"). This keeps it unlocked.
#   --set name=value       set a global variable. value is parsed as JSON when it
#                          can be (true, false, 3, "x"), else kept as a string. An NPC
#                          setVisible mapping on global_variable_changed:<name> with a
#                          plain condition is applied (npcVisibility seeded, as a reload
#                          would keep it); its bark/unlockAim etc. are not replayed.
#   --give ITEM_ID         put a scenario item in the inventory, found by its
#                          object id (rooms, containers, NPC itemsHeld, startItems);
#                          the room copy is marked removed so it is not doubled
#   --capture TARGET_ID[:kind]  record an earned capture (a captured account, say hampshire)
#                          without playing the route: writes the proof facts the server would
#                          have recorded (planted keylogger, dropped card, session) then records
#                          the capture through Game#record_capture! (by: :server), so the
#                          tablet tile and /capture_secrets work. It does not set the story
#                          global (add --set kp_creds_captured=true for Ruth's lines).
#                          Repeatable.
#   --complete-task TASK_ID  mark an objective task completed in the stored state, the
#                          way Game#complete_task! does (completedAt, onComplete unlockTask/
#                          unlockAim/setGlobal, aim completion, tasks_completed, score,
#                          mission conclusion) but WITHOUT its per-type validation, so
#                          e.g. an npc_conversation task needs no met NPC. Repeatable.
#                          Unknown ids abort and list the tasks. Client eventMappings that
#                          would have fired on completion do NOT replay.
#   --submit-flag FLAG_ID  record a VM flag as submitted the way POST /flags does, with no VM:
#                          Game#submit_flag, the station's flagRewards (give_item,
#                          unlock_door, emit_event; set_global/unlock_object applied
#                          straight to the state) and submit_flags task progress. Repeatable.
#                          Unknown ids abort and list the flags. Hacktivity scoring is skipped.
#                          FLAG_ID is one of:
#                            <vm>:flag_N     the reference form, N counting from 1
#                            <vm>-flagN      the same flag, dash spelling
#                            <station>:<vm>-flagN   a flag as one station names it (targetFlags)
#                          <vm> is the VM name the scenario passes to flags_for_vm or
#                          vm_flags_json, which is also the key of its top-level "flags"
#                          object. It is NOT the title of a vm_object, and it need not be
#                          the VM the player attacks. Examples, from the scenario files:
#                            m01_first_contact: shatter_server:flag_1 (its "flags" key is
#                              "shatter_server"; its one vm_object is "kali", the attacker box)
#                            m10_full_disclosure: bunker_monitor:flag_1 and
#                              bunker_monitor:flag_2 (its "flags" keys are bunker_monitor,
#                              release_host and core_host; its vm_object is "attack_vm")
#                          Read the prefix from the scenario's own "flags" object; the
#                          script prints the known ids when one is unknown.
#                          Every lockType "flag" object that takes the same flag is also
#                          opened (player_state unlockedObjects, as the server does when the
#                          flag is submitted at that object), whether or not a station matched:
#                          m01 shatter_server:flag_1 matches the rewardless entropy_launch_device,
#                          and entropy_encrypted_archive opens with it. Its completesTask is
#                          completed too. The head-start notes name each object opened.
#   --unlock-object OBJECT_ID  open a named flag-locked object the same way, with no flag
#                          submitted (no scoring, no station rewards). Repeatable. Unknown
#                          ids abort and list the flag-locked objects.
#   --seed-full-cloner     (test_access_networks only) put an rfid_cloner item holding 50
#                          made-up EM4100 cards (about 9.5 KB, under the 64 KB cap) into this
#                          game's inventory, the shape an old save written by update_saved_cards
#                          has. For the sync-delta live proof case B (SYNC_DELTAS_PLAN 10.3):
#                          test_access_networks has no card copier, and no route can fill a
#                          list past the scenario's own cards, so the full list is seeded here.
#                          No value. Aborts unless the scenario is test_access_networks, the
#                          env is development or test, and the inventory holds no rfid_cloner;
#                          writes under the game's row lock.
# Set globals sit in player_state like any played-in value; imported globals
# (importGlobals) are re-applied by the server, so use --imports=<file> for those.
# BE_SPRITE=<key> (environment) sets the player character; it must be one the mission
# offers. With it unset a neutral default is used (female_office_worker_v2, else the first
# offered sprite no NPC wears, else this aborts): the shared demo user's saved avatar is
# never inherited, and never written either: the pick is stamped on the new game as
# scenario_data player.pinnedSprite (tooling-only marker, games#show honours it). The account's
# saved sprite stays the owner's own throughout. restore-sprite.sh and the callers
# (session-stop.sh, run-take.sh) remain as a no-op fallback for older restore files
# (lib/avatar_swap.rb).
# --help prints this text.

if ARGV.include?('--help') || ARGV.include?('-h')
  puts File.read(__FILE__).lines.take_while { |l| l.start_with?('#') }.map { |l| l.sub(/\A# ?/, '') }.join
  exit
end
require_relative 'lib/refuse_test_database'
RefuseTestDatabase.check!
require_relative 'lib/reward_keys'
require_relative 'lib/flag_needs'
require_relative 'lib/capture_seed'
require_relative 'lib/flag_lock'

imports_opt = 'none'
seed_full_cloner = false
keep_gated_unlocked = false
start_room_opt = nil
unlock_opts = []
carry_opts = []
set_opts = []
give_opts = []
complete_opts = []
flag_opts = []
capture_opts = []
unlock_object_opts = []
head_start = { '--start-room' => ->(v) { start_room_opt = v }, '--unlock' => ->(v) { unlock_opts << v }, '--carry-npc' => ->(v) { carry_opts << v },
               '--set' => ->(v) { set_opts << v }, '--give' => ->(v) { give_opts << v },
               '--complete-task' => ->(v) { complete_opts << v }, '--submit-flag' => ->(v) { flag_opts << v }, '--capture' => ->(v) { capture_opts << v },
               '--unlock-object' => ->(v) { unlock_object_opts << v } }
rest = []
args = ARGV.dup
until args.empty?
  a = args.shift
  name, inline = a.split('=', 2)
  if name == '--seed-full-cloner'
    seed_full_cloner = true
  elsif name == '--keep-gated-unlocked'
    keep_gated_unlocked = true
  elsif head_start.key?(name)
    val = inline || args.shift
    abort "#{name} needs a value (see --help)" if val.nil?
    head_start[name].call(val)
  else
    rest << a
  end
end
ARGV.replace(rest)
ARGV.reject! { |a| a.start_with?('--imports=') && (imports_opt = a.split('=', 2)[1]) }
arg = ARGV[0] or abort 'usage: new-game.rb <mission_name_or_id> [flag_hints.xml] [--imports=none|latest|<file.json>] [--start-room R] [--carry-npc NPC_ID] [--unlock R] [--set k=v] [--give ITEM_ID] [--complete-task TASK_ID] [--submit-flag FLAG_ID] [--unlock-object OBJECT_ID]  (--help for details)'
xml_path = ARGV[1]

mission = if arg =~ /\A\d+\z/
            BreakEscape::Mission.find_by(id: arg)
else
            BreakEscape::Mission.find_by(name: arg)
end
unless mission
  names = BreakEscape::Mission.pluck(:id, :name).map { |i, n| "#{i}\t#{n}" }
  abort "No mission '#{arg}'. Available:\n#{names.join("\n")}"
end

# Which VM does this scenario draw flags from, and how many does it reference?
# Both come from the un-rendered template: `flags_for_vm('vm', [...])` names the
# VM, and "vm:flag_N" references fix the count.
def scenario_flag_needs(mission)
  template = mission.scenario_path.join('scenario.json.erb')
  template = mission.scenario_path.join('scenario.json') unless File.exist?(template)
  return {} unless File.exist?(template)

  FlagNeeds.from_source(File.read(template))
end

state = {}
needs = scenario_flag_needs(mission)

if xml_path && File.exist?(xml_path)
  by_vm = BreakEscape::Mission.parse_flag_hints_xml(File.read(xml_path))
  source = "xml:#{xml_path}"
elsif needs.any?
  # Distinctive values, never flag{1}..flag{N}: when something goes wrong a
  # generic value is indistinguishable from the others in a response body.
  by_vm = needs.each_with_object({}) do |(vm, count), acc|
    acc[vm] = (1..count).map { |i| "flag{#{mission.name}_#{vm}_#{i}_#{SecureRandom.hex(3)}}" }
  end
  source = 'derived from scenario'
else
  by_vm = {}
  source = 'none (no VM flags in this scenario)'
end

if by_vm.any?
  state['flags_by_vm'] = by_vm
  state['standalone_flags'] = by_vm.values.flatten.uniq
end

g = BreakEscape::Game.new(
  player: BreakEscape::DemoUser.first || BreakEscape::DemoUser.create!(handle: 'playtest'),
  mission: mission
)
case imports_opt
when 'latest' then nil
when 'none' then state[BreakEscape::CarryOver::OVERRIDES_KEY] = {}
else
  abort "--imports file not found: #{imports_opt}" unless File.exist?(imports_opt)
  overrides = JSON.parse(File.read(imports_opt))
  abort '--imports file must hold a JSON object' unless overrides.is_a?(Hash)
  state[BreakEscape::CarryOver::OVERRIDES_KEY] = overrides
end

g.player_state = state
g.save!

# Head start (test only). Runs after the first save so the game's own scenario
# copy exists; every edit is to this row.
head_start_notes = []
if [start_room_opt, unlock_opts, set_opts, give_opts, carry_opts, capture_opts].any?(&:present?)
  rooms = g.scenario_data['rooms'] || {}
  ([start_room_opt] + unlock_opts).compact.each do |r|
    abort "No room '#{r}' in #{mission.name}. Rooms: #{rooms.keys.join(', ')}" unless rooms.key?(r)
  end
  ps = g.player_state
  if start_room_opt
    sd = g.scenario_data
    orig_start = sd['startRoom']
    sd['startRoom'] = start_room_opt
    if orig_start != start_room_opt
      # The game spawns at startPosition (room-relative TILES) if the scenario has one, else a fixed
      # 160,144 px offset: right for a 10x9-tile room, inside the wall of a smaller one. Put the player
      # on the middle tile of the new start room, from its room file's size.
      room_type = sd.dig('rooms', start_room_opt, 'type')
      room_json = File.expand_path("../../public/break_escape/assets/rooms/#{room_type}.json", __dir__)
      if room_type && File.exist?(room_json)
        rj = JSON.parse(File.read(room_json))
        if rj['width'].to_i > 4 && rj['height'].to_i > 4
          sd['startPosition'] = { 'x' => rj['width'] / 2.0, 'y' => rj['height'] / 2.0 }
          head_start_notes << "startPosition=#{sd['startPosition'].values.join(',')} (tiles)"
        end
      end
      from_npcs = Array(sd.dig('rooms', orig_start, 'npcs'))
      moving, staying = from_npcs.partition { |n| n['npcType'] == 'phone' || carry_opts.include?(n['id']) }
      missing = carry_opts - moving.map { |n| n['id'] }
      abort "--carry-npc: no NPC #{missing.join(', ')} in original start room #{orig_start}" if missing.any?
      if moving.any?
        sd['rooms'][orig_start]['npcs'] = staying
        dest = (sd['rooms'][start_room_opt]['npcs'] ||= [])
        moving.each { |n| dest << n unless dest.any? { |d| d['id'] == n['id'] } }
        head_start_notes << "moved NPCs #{moving.map { |n| n['id'] }.join(',')} #{orig_start} -> #{start_room_opt}"
      end
      # The client loads NPCs per room, so a person NPC left in another room never registers its
      # eventMappings and they never fire. Warn (do not move: that is the caller's call).
      sd['rooms'].each do |rid, rd|
        next if rid == start_room_opt
        Array(rd['npcs']).each do |n|
          next if n['npcType'] == 'phone' || Array(n['eventMappings']).empty?
          warn "WARNING: #{n['id']} (room #{rid}) owns #{Array(n['eventMappings']).size} eventMappings but is outside start room #{start_room_opt}; " \
               "its mappings will not register. Add --carry-npc #{n['id']} (only works from the original start room #{orig_start})."
        end
      end
    end
    g.scenario_data = sd
    ps['currentRoom'] = start_room_opt
    head_start_notes << "start_room=#{start_room_opt}"
  end
  ps['unlockedRooms'] = (Array(ps['unlockedRooms']) + [start_room_opt].compact + unlock_opts).uniq
  head_start_notes << "unlocked=#{ps['unlockedRooms'].join(',')}"
  if keep_gated_unlocked
    # Game#migrate_soft_locked_route_rooms! demotes a gated (tailgate) room from unlockedRooms to npcRouteRooms on the
    # first load, so its world items 422 "Room not unlocked" on pickup. The flag marks that one-shot
    # migration done, so the head-start room stays unlocked.
    ps['routeRoomsMigrated'] = true
    head_start_notes << 'routeRoomsMigrated (gated head-start rooms stay unlocked)'
  end
  gv = (ps['globalVariables'] ||= {})
  set_opts.each do |kv|
    k, v = kv.split('=', 2)
    abort "--set wants name=value, got '#{kv}'" if k.blank? || v.nil?
    gv[k] = begin
      JSON.parse(v)
    rescue JSON::ParserError
      v
    end
    head_start_notes << "set #{k}=#{gv[k].inspect}"
  end
  # A global that is already set at load never "changes", so a `global_variable_changed:<name>`
  # eventMapping with setVisible never fires (priya_s stayed "unknown-entity"). A real reload keeps
  # such an NPC through player_state['npcVisibility'] (savedNpcVisibility), so seed that for each
  # --set global. Only a plain condition (none, or `[data.]value === <literal>`) is evaluated;
  # other effects (bark, unlockAim, needs...) are NOT replayed and are named in a warning.
  if set_opts.any?
    vis = (ps['npcVisibility'] ||= {})
    each_npc = lambda do |&blk|
      (g.scenario_data['rooms'] || {}).each_value { |rd| Array(rd['npcs']).each { |n| blk.call(n) } }
    end
    each_npc.call do |n|
      Array(n['eventMappings']).each do |m|
        pat = m['eventPattern'].to_s
        next unless pat.start_with?('global_variable_changed:')
        name = pat.sub('global_variable_changed:', '')
        next unless set_opts.any? { |kv| kv.split('=', 2).first == name }
        cond = m['condition'].to_s.strip
        lit = cond[/\A(?:data\.)?value === (true|false|-?\d+(?:\.\d+)?|"[^"]*")\z/, 1]
        if cond.empty? || (lit && JSON.parse(lit) == gv[name])
          if m.key?('setVisible')
            vis[n['id']] = (m['setVisible'] == true || m['setVisible'] == 'true')
            head_start_notes << "npcVisibility #{n['id']}=#{vis[n['id']]} (mapping on #{name})"
          end
          others = m.keys - %w[eventPattern condition onceOnly setVisible cooldown maxTriggers]
          warn "NOTE: #{n['id']} mapping on #{name} also has #{others.join(', ')}; not replayed by --set." if others.any?
        elsif !lit
          warn "NOTE: #{n['id']} mapping on #{name} has condition #{cond.inspect}, not evaluated by --set; its effects are not replayed."
        end
      end
    end
  end
  if set_opts.any?
    # GamesController sends objectivesState to the client only when it is present, and
    # Game#objectives_state_for_client (story-gated aims) runs only then. Seed it the way
    # --complete-task does (Game#initialize_objectives), without completing anything.
    g.player_state = ps
    g.send(:initialize_objectives)
    ps = g.player_state
    head_start_notes << 'objectivesState seeded (story-gated aims open from --set globals)'
  end
  give_opts.each do |item_id|
    found = nil
    owner_room = nil
    owner_npc = nil
    walk = lambda do |node, room, npc|
      case node
      when Hash
        npc = node['id'] if node['itemsHeld'].is_a?(Array) && node['id'].present?
        if node['id'] == item_id && found.nil?
          found = node
          owner_room = room
          owner_npc = npc
        end
        node.each_value { |v| walk.call(v, room, npc) }
      when Array then node.each { |v| walk.call(v, room, npc) }
      end
    end
    rooms.each { |rid, rd| walk.call(rd, rid, nil) }
    walk.call(g.scenario_data['startItemsInInventory'], nil, nil)
    abort "--give: no object with id '#{item_id}' in #{mission.name}" unless found
    item = found.deep_dup
    item['takeable'] = true
    ps['inventory'] = Array(ps['inventory'])
    ps['inventory'] << item unless ps['inventory'].any? { |i| i['id'] == item_id }
    if owner_npc
      # The client re-validates NPC-held items against the server on load and
      # drops them ("NPC not encountered") unless the NPC has been met.
      ps['encounteredNPCs'] = (Array(ps['encounteredNPCs']) + [owner_npc]).uniq
      g.player_state = ps
      g.record_npc_gift!(owner_npc, item)
      ps = g.player_state
      head_start_notes << "met #{owner_npc}"
    elsif owner_room
      rs = ((ps['room_states'] ||= {})[owner_room] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} })
      rs['objects_removed'] << item_id unless rs['objects_removed'].include?(item_id)
    end
    head_start_notes << "give #{item_id} (#{item['type']}, from #{owner_npc || owner_room || 'startItems'})"
    head_start_notes << "NOTE #{item_id} is a notes item: it opens in the notepad, not the inventory" if item['type'] == 'notes'
  end
  g.player_state = ps
  g.save!
end

# Objective / flag head start (test only, script-only: nothing in the engine
# calls this file). Mirrors Game#complete_task! (minus validation) and the
# GamesController#submit_flag pipeline, writing straight to this game's row.
if complete_opts.any? || flag_opts.any?
  g.reload
  sd = g.scenario_data
  g.send(:initialize_objectives)
  ps = g.player_state

  all_tasks = Array(sd['objectives']).flat_map { |a| Array(a['tasks']).map { |t| t['taskId'] } }
  bad = complete_opts - all_tasks
  abort "--complete-task: unknown task(s) #{bad.join(', ')}. Tasks:\n  #{all_tasks.join("\n  ")}" if bad.any?

  # Flag ids: every spelling resolves to a flag VALUE through flags_by_vm
  # (scenario_data['flags'] as a second source).
  vm_flags = {}
  (ps['flags_by_vm'] || {}).each { |vm, arr| vm_flags[vm] = Array(arr) if arr.is_a?(Array) }
  (sd['flags'] || {}).each do |vm, h|
    next unless h.is_a?(Hash)
    vm_flags[vm] ||= h.sort_by { |k, _| k[/\d+/].to_i }.map { |_, v| v }
  end
  flag_index = {}
  vm_flags.each do |vm, arr|
    arr.each_with_index do |val, i|
      flag_index["#{vm}:flag_#{i + 1}"] = val
      flag_index["#{vm}-flag#{i + 1}"] = val
    end
  end
  stations = []
  (sd['rooms'] || {}).each do |rid, room|
    Array(room['objects']).each { |o| stations << [rid, o] if %w[flag-station launch-device].include?(o['type']) }
    Array(room['npcs']).each { |n| Array(n['itemsHeld']).each { |o| stations << [rid, o] if %w[flag-station launch-device].include?(o['type']) } }
  end
  stations.each do |_rid, st|
    key = st['id'].presence || st['name']
    Array(st['acceptsVms']).first.then do |vm|
      next unless vm
      Array(st['flags']).each_with_index { |_, i| (v = flag_index["#{vm}-flag#{i + 1}"]) && flag_index["#{key}:#{vm}-flag#{i + 1}"] = v }
    end
  end
  resolve = ->(ref) { ref.is_a?(String) && ref.match?(/\A[^:]+:flag_\d+\z/) ? (flag_index[ref] || g.resolve_flag_ref(ref)) : ref }
  bad = flag_opts.reject { |f| flag_index.key?(f) }
  if bad.any?
    abort "--submit-flag: unknown flag id(s) #{bad.join(', ')}. Known (<vm>:flag_N, <vm>-flagN):\n  " +
          flag_index.keys.select { |k| k.include?(':flag_') }.map { |k| "#{k} (#{k.sub(':flag_', '-flag')})" }.join("\n  ")
  end

  # ---- tasks ----
  complete_opts.each do |tid|
    task = g.send(:find_task_in_scenario, tid)
    if ps.dig('objectivesState', 'tasks', tid, 'status') == 'completed'
      head_start_notes << "complete-task #{tid}: already completed"
      next
    end
    ps = g.player_state # re-fetch: save! can hand back a fresh copy
    ps['objectivesState']['tasks'][tid] = (ps['objectivesState']['tasks'][tid] || {}).merge('status' => 'completed', 'completedAt' => Time.current.iso8601)
    g.send(:process_task_completion, task, trusted: true) # operator head start stands in for a server completion
    g.send(:check_aim_completion, task['aimId'])
    g.send(:recheck_pending_mission_conclusions!)
    g.tasks_completed = (g.tasks_completed || 0) + 1
    g.score = g.calculate_task_score.round
    g.save!
    aim_done = g.player_state.dig('objectivesState', 'aims', task['aimId'], 'status') == 'completed'
    head_start_notes << "complete-task #{tid} (aim #{task['aimId']}#{aim_done ? ' now complete' : ''})"
  end

  # ---- flags ----
  flag_opts.each do |fid|
    value = flag_index[fid]
    res = g.submit_flag(value)
    unless res[:success]
      head_start_notes << "submit-flag #{fid}: #{res[:message]}"
      next
    end
    ps = g.player_state
    station = nil
    stations.each do |_rid, st|
      refs = Array(st['flags'])
      if refs.any? { |r| resolve.call(r).to_s.casecmp?(value) }
        station = st
        break
      end
    end
    if station.nil?
      stations.each do |rid, st|
        next unless Array(st['acceptsVms']).any? { |vm| vm_flags[vm]&.include?(value) }
        station = st
        break
      end
    end
    if station.nil?
      (sd['rooms'] || {}).each_value do |room|
        Array(room['objects']).each do |o|
          station ||= o if o['lockType'] == 'flag' && o['requires'] && resolve.call(o['requires']).to_s.casecmp?(value)
        end
      end
    end
    fvm = fid[/\A(?:[^:]+:)?(.+?)(?::flag_|-flag)/, 1]
    ids = []
    if station && (vm = Array(station['acceptsVms']).first) && (idx = Array(station['flags']).find_index { |r| resolve.call(r).to_s.casecmp?(value) })
      legacy = "#{vm}-flag#{idx + 1}"
      key = station['id'].presence || station['name'].presence
      ids = key ? ["#{key}:#{legacy}", legacy] : [legacy]
    end
    # rewards
    rewards = []
    if station && station['flagRewards']
      fr = station['flagRewards']
      sid = station['id'] || station['name']
      if fr.is_a?(Hash)
        k = fr.keys.find { |kk| kk.downcase == value.downcase }
        rewards << fr[k] if k
      elsif station['requires']
        rewards.concat(fr)
      else
        i = Array(station['flags']).find_index { |r| resolve.call(r).to_s.casecmp?(value) }
        rewards << fr[i] if i && fr[i]
      end
      rewards.map! { |r| r.merge('flag_station_id' => sid) }
    end
    applied = []
    unless ps['flag_rewards_claimed']&.include?(value)
      rewards.each do |r|
        case r['type']
        when 'give_item'
          item = Array(station['itemsHeld']).find { |i| i['type'] == r['item_type'] || i['name'] == r['item_name'] }
          if item then g.add_inventory_item!(item, fact_source: true); applied << "give_item #{item['type']}" else applied << 'give_item: item not found in station' end
        when 'unlock_door'
          room = r['target_room'] || r['room_id']
          g.unlock_room!(room) if room
          applied << "unlock_door #{room}"
        when 'emit_event'
          ev = r['event_name'] || "flag_submitted:#{value}"
          ps = g.player_state
          (ps['pending_events'] ||= []) << { 'name' => ev, 'data' => { 'flag' => value, 'timestamp' => Time.current.to_i } }
          applied << "emit_event #{ev} (queued; client fires on load)"
        when 'set_global'
          ps = g.player_state
          (ps['globalVariables'] ||= {})[r['key']] = r['value']
          applied << "set_global #{r['key']}=#{r['value'].inspect}"
        when 'unlock_object'
          oid = RewardKeys.unlock_object_id(r)
          oid ? (g.unlock_object!(oid); applied << "unlock_object #{oid}") : applied << 'unlock_object: no id in reward'
        when 'grant_fact'
          added = g.stamp_earned_facts!([r['fact']])
          applied << "grant_fact #{r['fact']}#{added.empty? ? ' (not a known fact)' : ''}"
        else
          applied << "#{r['type']} (client-only, not applied)"
        end
      end
      ps = g.player_state
      (ps['flag_rewards_claimed'] ||= []) << value
      g.save!
    end
    outcome = ids.any? ? g.process_flag_task_completions!(ids) : { completed_tasks: [], updated_tasks: [] }
    # Flag-locked objects taking this flag: the server opens them when the flag is submitted at
    # them, and the station match above never reaches them (m01: entropy_launch_device has no
    # rewards and shadows entropy_encrypted_archive).
    opened = FlagLock.objects_for(sd, value, resolve).map { |o| FlagLock.open!(g, o) }
    head_start_notes << "submit-flag #{fid} unlocked flag-lock object(s): #{opened.join('; ')}" if opened.any?
    head_start_notes << "submit-flag #{fid} -> station=#{station && (station['id'] || station['name'])} flagIds=#{ids.first(2).join('|')} rewards=[#{applied.join('; ')}] tasks_completed=#{outcome[:completed_tasks].inspect} tasks_updated=#{outcome[:updated_tasks].inspect}"
  end
  g.save!
end

# --unlock-object: open a named flag-locked object (no flag needed) the way a flag submission does.
if unlock_object_opts.any?
  g.reload
  sd = g.scenario_data
  unlock_object_opts.each do |oid|
    obj = FlagLock.find(sd, oid)
    abort "--unlock-object: no object '#{oid}'. Flag-locked objects:\n  " +
          FlagLock.all_objects(sd).select { |o| o['lockType'] == 'flag' }.map { |o| o['id'] }.compact.join("\n  ") unless obj
    head_start_notes << "unlock-object #{FlagLock.open!(g, obj)}"
  end
end

# --capture: after every other edit, so a capture's proof facts are not overwritten.
capture_opts.each do |spec|
  head_start_notes << CaptureSeed.apply!(g, spec)
rescue ArgumentError => e
  abort e.message
end

# Seed a full RFID cloner (test only; sync-delta live proof case B, SYNC_DELTAS_PLAN
# 10.3). Guarded tightly: it only ever touches the game this run created (g), and
# only test_access_networks in development or test, with no cloner already held.
# The write runs under the game's row lock, which reloads the row, so it is safe
# even though the page is not open yet. Builds the shape an old save written by
# update_saved_cards has: a top-level saved_cards list on the cloner item.
if seed_full_cloner
  abort '--seed-full-cloner: only in development or test' unless Rails.env.development? || Rails.env.test?
  abort "--seed-full-cloner: only test_access_networks, not #{mission.name}" unless mission.name == 'test_access_networks'

  make_card = lambda do |i|
    hex = format('%010X', ((i + 1) * 0x9E3779B1) & 0xFFFFFFFFFF)
    facility = hex[0, 2].to_i(16)
    card_number = hex[2, 4].to_i(16)
    {
      'card_id' => "seeded_card_#{format('%02d', i)}",
      'name' => "Visitor Badge ##{1000 + i}",
      'rfid_hex' => hex,
      'rfid_facility' => facility,
      'rfid_card_number' => card_number,
      'rfid_protocol' => 'EM4100',
      'rfid_data' => { 'hex' => hex, 'facility' => facility, 'cardNumber' => card_number, 'uid' => hex },
      'timestamp' => 1_700_000_000 + i
    }
  end
  cards = (0...50).map { |i| make_card.call(i) }

  g.with_lock do
    inv = Array(g.player_state['inventory'])
    already = inv.any? { |it| it.is_a?(Hash) && (it['type'] || it.dig('scenarioData', 'type')) == 'rfid_cloner' }
    abort '--seed-full-cloner: an rfid_cloner is already in the inventory' if already

    cloner = {
      'id' => 'seeded_full_cloner',
      'type' => 'rfid_cloner',
      'name' => 'RFID Flipper',
      'saved_cards' => cards,
      'observations' => 'Seeded for the sync-delta live proof (case B).'
    }
    ps = g.player_state
    ps['inventory'] = inv + [cloner]
    g.player_state = ps
    g.save!
  end
  head_start_notes << "seed-full-cloner: 50 cards, #{cards.to_json.bytesize} bytes"
  puts "SEEDED_FULL_CLONER=game #{g.id} (#{mission.name}): 50 EM4100 cards, #{cards.to_json.bytesize} bytes"
end

# The player character is always set explicitly, never inherited from the shared demo
# user's own saved avatar (it showed up in trailers). BE_SPRITE=<key> picks one (it must
# be offered for the mission); with none, a neutral default: female_office_worker_v2, else
# the first offered sprite no NPC wears, else this aborts. The pick is stamped on the new game
# as scenario_data player.pinnedSprite (+ spriteSheet); games#show uses it for playerSprite and
# skips the preference-validity redirect, so sprite-restricted missions (validSprites) work too
# and the demo account's saved sprite is never written (no swap, no restore file). The marker is
# verified through the page's own helpers with the preference as the owner left it. Only this
# tooling writes the marker. See lib/avatar_swap.rb.
require_relative 'lib/avatar_swap'
pref = if g.player.respond_to?(:ensure_break_escape_preference!)
         g.player.ensure_break_escape_preference!
         g.player.break_escape_preference
else
         g.player.ensure_preference! if g.player.respond_to?(:ensure_preference!)
         g.player.preference
end
begin
  sprite, orig = AvatarSwap.apply!(g, pref, ENV['BE_SPRITE'], dir: AvatarSwap.restore_dir(__dir__))
rescue AvatarSwap::Error => e
  abort "AVATAR FAIL: #{e.message}"
end
# Fallback only: restores a swap an older new-game.rb left (quiet no-op with no restore file).
at_exit { AvatarSwap.restore!(g.id, dir: AvatarSwap.restore_dir(__dir__)) if $!.is_a?(SystemExit) ? !$!.success? : !$!.nil? }
puts "SPRITE_PINNED=#{sprite} (#{ENV['BE_SPRITE'].to_s.strip.empty? ? 'neutral default' : 'BE_SPRITE'}; verified rendered; the saved sprite #{orig.inspect} is untouched)"

valid = g.send(:extract_valid_flags_from_scenario)
puts "MISSION=#{mission.name} (id #{mission.id})"
puts "GAME_ID=#{g.id}"
# The game keeps the scenario rendered here for its whole life, whatever tree the server runs:
# a proof must check this commit is the one it means to test (PX 10b-6, game 28391, played a
# pre-#359 m01 ending on a #359 server).
git_out = ->(*args) { IO.popen(['git', '-C', BreakEscape::Engine.root.to_s, *args], err: File::NULL, &:read).to_s.strip }
rendered_from = git_out.call('rev-parse', '--short', 'HEAD')
rendered_dirty = !git_out.call('status', '--porcelain', '--', "scenarios/#{mission.name}/scenario.json.erb", "scenarios/#{mission.name}/ink").empty?
puts "RENDERED_FROM=#{rendered_from.empty? ? 'unknown' : rendered_from}#{' (scenario has uncommitted edits)' if rendered_dirty}"
require_relative 'lib/playtest_url'
PlaytestUrl.lines(g.id, ENV['PLAYTEST_PORT']).each { |line| puts line }
puts "FLAG_SOURCE=#{source}"
puts "HEAD_START=#{head_start_notes.join(' | ')}" if head_start_notes.any?
if g.scenario_data['importedGlobals'].present?
  puts "IMPORTS=#{imports_opt} #{g.scenario_data['importedGlobals'].keys.map { |k| "#{k}=#{g.scenario_data['globalVariables'][k].inspect}" }.join(' ')}"
end
puts "FLAGS_EXPECTED=#{needs.map { |vm, n| "#{vm}:#{n}" }.join(' ')}" if needs.any?
puts "VALID_FLAGS=#{valid.length}"

if needs.any? && valid.empty?
  abort "PREFLIGHT FAIL: scenario references #{needs.inspect} but no valid flags rendered."
end
if needs.any? && valid.length < needs.values.sum
  warn "PREFLIGHT WARN: #{valid.length} valid flags but #{needs.values.sum} referenced — " \
       'some flag submissions will fail. Check the VM name.'
end
puts 'PREFLIGHT OK'

# The session needs the flag values to substitute <flag:N>. Write them out in
# the same XML shape the --flags option reads, so setup is one command.
if by_vm.any?
  out = mission.scenario_path.join('..', '..', 'tools', 'playtest',
                                   "#{mission.name}-flags-game#{g.id}.xml").cleanpath
  xml = +"<?xml version=\"1.0\"?>\n<flag_hints xmlns=\"http://www.github/cliffe/SecGen/marker\">\n"
  by_vm.each do |vm, flags|
    xml << "  <system>\n    <system_name>#{vm}</system_name>\n"
    flags.each { |f| xml << "    <challenge><flag>#{f}</flag></challenge>\n" }
    xml << "  </system>\n"
  end
  xml << "</flag_hints>\n"
  File.write(out, xml)
  puts "FLAGS_XML=#{out.to_s.sub("#{Dir.pwd}/", '')}"
end
