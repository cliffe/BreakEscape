# frozen_string_literal: true

require 'set'

# EH1 playerRoles: can each role, on its own, finish the required tasks? Only one role's kit is
# ever in a game, so the walk runs once per role: shared start items plus that role's items.
#
# A fixed-point walk over rooms, containers and NPCs from the start room. It only models locks
# that need a tool or a carried credential (key, rfid, biometric, bluetooth); every other lock,
# and any lock the scenario also opens by script or gate, counts as openable. A task is reported
# only when the walk with EVERY role's items reaches its target and the role's walk does not, so
# a mechanism the walk does not know about cannot raise an error.
module PlayerRoleReach
  module_function

  UNLOCK_KEYS = %w[unlockDoor unlockObject unlockRoom].freeze
  UNLOCK_TYPES = %w[unlock_door unlock_object unlock_room].freeze
  UNLOCK_TAG = /#\s*unlock_(?:door|object|room)\s*:\s*([\w-]+)/.freeze

  # Ids the scenario unlocks by itself: event mappings, actions, ink tags and gate doors.
  def scripted_ids(data, repo_root)
    ids = Set.new
    walk = lambda do |node|
      case node
      when Array then node.each { |n| walk.call(n) }
      when Hash
        UNLOCK_KEYS.each { |k| Array(node[k]).each { |v| ids << v if v.is_a?(String) } }
        ids.merge(node.values.grep(String)) if UNLOCK_TYPES.include?(node['type'])
        ids << node['connectedRoom'] if node['gate'].is_a?(Hash)
        story = node['storyPath']
        if story.is_a?(String) && repo_root
          ink = File.join(repo_root, story.sub(/\.json\z/, '.ink'))
          File.read(ink).scan(UNLOCK_TAG) { |m| ids << m[0] } if File.file?(ink)
        end
        node.each_value { |v| walk.call(v) }
      end
    end
    walk.call(data)
    ids
  end

  def openable?(lock, held, scripted, id)
    return true if scripted.include?(id)

    wanted = Array(lock['requires']).map(&:to_s)
    case lock['lockType']
    when 'key'
      held.any? { |i| i['type'] == 'lockpick' || wanted.include?((i['opens_lock'] || i['key_id']).to_s) }
    when 'rfid'
      held.any? do |i|
        i['type'] == 'rfid_cloner' || (i['type'] == 'keycard' && wanted.include?((i['card_id'] || i['opens_lock']).to_s))
      end
    when 'biometric' then held.any? { |i| i['type'] == 'fingerprint_kit' }
    when 'bluetooth' then held.any? { |i| i['type'] == 'bluetooth_scanner' }
    else true
    end
  end

  # { rooms:, objects:, opened:, npcs:, items: } for a player who starts with `kit`.
  def walk(data, kit, scripted)
    rooms = data['rooms'].is_a?(Hash) ? data['rooms'] : {}
    neighbours = Hash.new { |h, k| h[k] = Set.new }
    rooms.each do |rid, room|
      (room.is_a?(Hash) && room['connections'].is_a?(Hash) ? room['connections'] : {}).each_value do |v|
        Array(v).grep(String).each do |other|
          neighbours[rid] << other
          neighbours[other] << rid
        end
      end
    end
    start = data['startRoom'] || (data['player'].is_a?(Hash) ? data['player']['startRoom'] : nil)
    state = { rooms: Set[start].delete(nil), objects: Set.new, opened: Set.new, npcs: Set.new, items: {} }
    take = nil
    take = lambda do |item|
      next unless item.is_a?(Hash)

      state[:items][item.object_id] = item
      locked = item['locked'] && !openable?(item, state[:items].values, scripted, item['id'])
      state[:objects] << item['id'] if item['id']
      next if locked

      state[:opened] << item['id'] if item['id']
      Array(item['contents']).each { |c| take.call(c) }
    end
    meet = lambda do |npc|
      next unless npc.is_a?(Hash)

      state[:npcs] << npc['id']
      Array(npc['itemsHeld']).each { |i| take.call(i) }
    end
    grants = BreakEscape::DeclaredGrants.for(data).map { |g| g['item'] }
    loop do
      before = [state[:rooms].size, state[:items].size, state[:opened].size]
      (kit + grants).each { |i| take.call(i) }
      Array(data['npcs']).each { |n| meet.call(n) }
      state[:rooms].to_a.each do |rid|
        room = rooms[rid]
        next unless room.is_a?(Hash)

        Array(room['objects']).each { |o| take.call(o) }
        Array(room['npcs']).each { |n| meet.call(n) }
        neighbours[rid].each do |other|
          target = rooms[other]
          next unless target.is_a?(Hash)

          state[:rooms] << other if !target['locked'] || openable?(target, state[:items].values, scripted, other)
        end
      end
      break if before == [state[:rooms].size, state[:items].size, state[:opened].size]
    end
    state
  end

  def required_tasks(data)
    Array(data['objectives']).grep(Hash).reject { |a| a['optional'] }.flat_map do |aim|
      Array(aim['tasks']).grep(Hash).reject { |t| t['optional'] }
    end
  end

  # The targets of `task` that `mine` cannot reach although `all` (every role's items) can.
  def missing(task, mine, all)
    lost = []
    check = lambda do |name, set|
      lost << name if name && all[set].include?(name) && !mine[set].include?(name)
    end
    check.call(task['targetRoom'], :rooms)
    check.call(task['targetNPC'], :npcs)
    check.call(task['targetObject'], task['type'] == 'unlock_object' ? :opened : :objects)
    count = [task['targetCount'].to_i, 1].max
    { 'type' => Array(task['targetItems']), 'collection_group' => Array(task['targetGroup']) }.each do |key, wanted|
      next if wanted.empty?

      have = ->(state) { state[:items].values.count { |i| wanted.include?(i[key]) } }
      lost << wanted.join(', ') if have.call(mine) < count && have.call(all) > have.call(mine)
    end
    lost
  end

  # [issues, report_lines]
  def check(data, repo_root)
    roles = data.is_a?(Hash) && data['playerRoles'].is_a?(Array) ? data['playerRoles'].grep(Hash) : []
    return [[], []] if roles.empty?

    shared = Array(data['startItemsInInventory'])
    scripted = scripted_ids(data, repo_root)
    all = walk(data, shared + roles.flat_map { |r| Array(r['items']) }, scripted)
    issues = []
    # Other roles' own items are not places: leave them out of the printed list.
    kit_ids = roles.flat_map { |r| Array(r['items']).grep(Hash).map { |i| i['id'] } }.to_set
    lines = roles.map do |role|
      mine = walk(data, shared + Array(role['items']), scripted)
      required_tasks(data).each do |task|
        missing(task, mine, all).each do |target|
          issues << "❌ ERROR: role '#{role['id']}' cannot complete task '#{task['taskId']}': with the shared kit " \
                    "and its own items it cannot reach or open '#{target}' (another role can)."
        end
      end
      shut = (all[:rooms] - mine[:rooms]).to_a + (all[:opened] - mine[:opened]).reject { |id| kit_ids.include?(id) }
      "  role '#{role['id']}': #{shut.empty? ? 'reaches everything any role does' : "cannot open or reach: #{shut.sort.join(', ')}"}"
    end
    [issues, lines]
  end
end
