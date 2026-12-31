# frozen_string_literal: true

require 'set'

# EH1 playerRoles: can each role, on its own, finish the required tasks? Only one role's kit is
# ever in a game, so the walk runs once per role: shared start items plus that role's items.
#
# A fixed-point walk over rooms, containers and NPCs from the start room. It only models locks
# that need a tool or a carried credential (key, rfid, biometric, bluetooth); every other lock,
# and any lock the scenario also opens by script or gate, counts as openable. Where an unlock
# has no target the validator can read, the report is a warning. A task is reported
# only when the walk with EVERY role's items reaches its target and the role's walk does not, so
# a mechanism the walk does not know about cannot raise an error.
module PlayerRoleReach
  module_function

  UNLOCK_KEYS = %w[unlockDoor unlockObject unlockRoom].freeze
  UNLOCK_TYPES = %w[unlock_door unlock_object unlock_room].freeze
  UNLOCK_TAG = /#\s*unlock_(?:door|object|room)\s*:\s*([^\s#\]]+)/.freeze

  # Ids (or names) the scenario unlocks by itself. Uses the validator's own lists
  # (scripted_unlock_targets, lock_step_unlock_names, doom thresholds) plus action keys, ink tags
  # and gate doors. Also returns why some unlock cannot be traced to a lock: [ids, unknowns].
  def scripted_ids(data, repo_root)
    ids = Set.new(scripted_unlock_targets(data))
    ids.merge(lock_step_unlock_names(data)) if data['rooms'].is_a?(Hash)
    ids.merge(ValidateSocial::Doom.threshold_rooms(data))
    unknown = Set.new
    walk = lambda do |node|
      case node
      when Array then node.each { |n| walk.call(n) }
      when Hash
        UNLOCK_KEYS.each { |k| Array(node[k]).each { |v| ids << v if v.is_a?(String) } }
        ids.merge(node.values.grep(String)) if UNLOCK_TYPES.include?(node['type'])
        unknown << "an #{node['type']} action or reward with no target" if untargeted?(node)
        ids << node['connectedRoom'] if node['gate'].is_a?(Hash)
        story = node['storyPath']
        read_ink(File.join(repo_root, story.sub(/\.json\z/, '.ink')), ids, unknown) if story.is_a?(String) && repo_root
        node.each_value { |v| walk.call(v) }
      end
    end
    walk.call(data)
    [ids, unknown.to_a.sort]
  end

  def untargeted?(node)
    keys = case node['type']
    when 'unlock_door' then %w[target_room room_id roomId room connectedRoom]
    when 'unlock_object' then %w[objectId]
    end
    !keys.nil? && keys.none? { |k| node[k] }
  end

  # Unlock tags in an ink file and the files it INCLUDEs.
  def read_ink(path, ids, unknown, seen = Set.new)
    return unless seen.add?(path) && File.file?(path)

    text = File.read(path)
    text.scan(UNLOCK_TAG) do |(target)|
      if target.match?(/\A[\w-]+\z/)
        ids << target
      else
        unknown << "an ink unlock tag with a computed target in #{File.basename(path)}"
      end
    end
    text.scan(/^\s*INCLUDE\s+(.+?)\s*$/) { |(inc)| read_ink(File.join(File.dirname(path), inc), ids, unknown, seen) }
  end

  def openable?(lock, held, scripted, id)
    return true if scripted.include?(id) || scripted.include?(lock['name'])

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
    scripted, unknown = scripted_ids(data, repo_root)
    all = walk(data, shared + roles.flat_map { |r| Array(r['items']) }, scripted)
    issues = []
    # Other roles' own items are not places: leave them out of the printed list.
    kit_ids = roles.flat_map { |r| Array(r['items']).grep(Hash).map { |i| i['id'] } }.to_set
    lines = roles.map do |role|
      mine = walk(data, shared + Array(role['items']), scripted)
      shut = (all[:rooms] - mine[:rooms]).to_a + (all[:opened] - mine[:opened]).reject { |id| kit_ids.include?(id) }
      required_tasks(data).each do |task|
        missing(task, mine, all).each do |target|
          detail = "role '#{role['id']}' cannot complete task '#{task['taskId']}': with the shared kit " \
                   "and its own items it cannot reach or open '#{target}' (another role can)."
          issues << if unknown.empty?
                      "❌ ERROR: #{detail}"
          else
                      "⚠️ WARNING: possibly, #{detail} Shut to it: '#{shut.sort.join("', '")}'. The validator " \
                        "cannot tell what #{unknown.join(' or ')} opens; check by hand."
          end
        end
      end
      "  role '#{role['id']}': #{shut.empty? ? 'reaches everything any role does' : "cannot open or reach: #{shut.sort.join(', ')}"}"
    end
    [issues, lines]
  end
end

# EH start screens (`startScreens: true`): the role card shows every STARTING technique (a
# technique_card in the shared start items or in a role's items) in its group with one sentence.
# Only a mission that opts in is checked, so every mission without the field validates as before.
module StartScreensCheck
  module_function

  GROUPS = %w[hacking social].freeze
  ART_NAME = /\A[A-Za-z0-9_-]{1,80}\z/.freeze

  # Technique ids carried by starting cards, in order: shared start items, then each role's.
  def starting_technique_ids(data)
    roles = data['playerRoles'].is_a?(Array) ? data['playerRoles'].grep(Hash) : []
    items = Array(data['startItemsInInventory']) + roles.flat_map { |r| Array(r['items']) }
    items.grep(Hash).select { |i| i['type'] == 'technique_card' && i['technique_card'].is_a?(String) }
         .map { |i| i['technique_card'] }.uniq
  end

  # The role card marks a group "++" when the role adds a starting technique of it beyond the shared
  # kit (Game#role_technique_view). The mark reads as "the one for this", so warn when two roles get it.
  def boost_warnings(data, registry)
    cards = ->(items) { Array(items).grep(Hash).select { |i| i['type'] == 'technique_card' }.map { |i| i['technique_card'] } }
    shared = cards.call(data['startItemsInInventory'])
    roles = data['playerRoles'].is_a?(Array) ? data['playerRoles'].grep(Hash) : []
    GROUPS.filter_map do |group|
      boosted = roles.select do |role|
        (cards.call(role['items']) - shared).any? { |id| registry[id].is_a?(Hash) && group_of(registry[id]) == group }
      end
      next if boosted.size < 2

      "⚠️ WARNING: roles #{boosted.map { |r| "'#{r['id']}'" }.join(', ')} all get \"++\" in the #{group} group on the role page " \
        "(each adds a #{group} technique beyond the shared kit). Meant for one role: move the extras into the shared kit or out of technique cards."
    end
  end

  # As Game#technique_group: a technique with no group is placed by its class (talk is social).
  def group_of(entry)
    return entry['group'] if GROUPS.include?(entry['group'])

    entry['worksOn'].is_a?(Hash) && entry['worksOn']['class'] == 'talk' ? 'social' : 'hacking'
  end

  def art?(repo_root, name)
    return true unless repo_root

    File.file?(File.join(repo_root, 'public', 'break_escape', 'assets', 'objects', "#{name}.png"))
  end

  def check(data, repo_root)
    return [] unless data.is_a?(Hash) && data.key?('startScreens')

    flag = data['startScreens']
    return ["❌ ERROR: 'startScreens' must be true or false."] unless [true, false].include?(flag)
    return [] unless flag

    issues = []
    registry = data['techniques'].is_a?(Hash) ? data['techniques'] : {}
    starting_technique_ids(data).each do |id|
      entry = registry[id]
      next unless entry.is_a?(Hash) # an unknown card id is the ops validator's error

      at = "techniques/#{id}"
      unless GROUPS.include?(entry['group'])
        issues << "❌ ERROR: '#{at}' is a starting technique on the role page and needs 'group': \"hacking\" or \"social\"" \
                  "#{entry.key?('group') ? " (it has #{entry['group'].inspect})" : ''}."
      end
      sentence = entry['sentence']
      unless sentence.is_a?(String) && !sentence.strip.empty?
        issues << "❌ ERROR: '#{at}' is a starting technique on the role page and needs a 'sentence': what it does, in one plain sentence."
      end
      pic = entry['picture']
      next if pic.nil?

      if !pic.is_a?(String) || !pic.match?(ART_NAME)
        issues << "❌ ERROR: '#{at}/picture' must be an object art name (letters, digits, _ and -)."
      elsif !art?(repo_root, pic)
        issues << "⚠️ WARNING: '#{at}/picture' names assets/objects/#{pic}.png, which does not exist; the role page shows the group picture or the card's art."
      end
    end
    issues.concat(boost_warnings(data, registry))
    roles = data['playerRoles'].is_a?(Array) ? data['playerRoles'].grep(Hash) : []
    roles.each_with_index do |role, idx|
      icon = role['icon']
      next unless icon.is_a?(String) && icon.match?(ART_NAME) && !art?(repo_root, icon)

      issues << "⚠️ WARNING: 'playerRoles[#{idx}]/icon' names assets/objects/#{icon}.png, which does not exist; the role page shows the first item's art."
    end
    issues
  end
end
