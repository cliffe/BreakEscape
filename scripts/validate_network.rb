# frozen_string_literal: true

# Networks (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md, section 7.2): jacks, rogue
# devices, headless hosts, resources and shares. One entry point, check_network_model,
# called by scripts/validate_scenario.rb beside check_access_model. The rules come from
# BreakEscape::NetworkModel (membership, jacks, hosts and resources on a network, sorted by
# id, hosts before resources) and BreakEscape::AccessIdentities (roles, accounts), so the
# validator agrees with the server. Messages never quote a password.
require 'json'
require 'set'
require_relative '../lib/break_escape/network_model'
require_relative '../lib/break_escape/access_identities'
require_relative '../lib/break_escape/access_work'
require_relative '../lib/break_escape/capture_model'
require_relative '../lib/break_escape/declared_grants'
require_relative '../lib/break_escape/author_notes'
require_relative '../lib/break_escape/npc_habits/clues'

# Items that are physical things: taken down the wire from a remote desktop, they would
# arrive in the player's hand (7.2).
NETWORK_PHYSICAL_ITEM_TYPES = %w[key keycard lockpick lockpick_set rfid_cloner key-ring].freeze

# Format 1 (step 8a): a network/resource outage condition is `offWhen` in the requireGlobal form.
# The global names it reads (a bare name, or the keys of { name: value }); nil when the shape is
# neither a non-empty string nor a non-empty Hash.
def offwhen_names(cond)
  return [cond] if cond.is_a?(String) && !cond.strip.empty?
  return cond.keys if cond.is_a?(Hash) && !cond.empty?

  nil
end

# Whether an offWhen condition holds on a globals map (the declared defaults, for start-down):
# a bare name is truthy, { name: value } matches every pair.
def offwhen_holds_on?(cond, globals, nm)
  case cond
  when String then nm.truthy?(globals[cond])
  when Hash then cond.all? { |k, v| globals[k.to_s] == v }
  else false
  end
end

# Found Wi-Fi keys: networks.<id>.wifi.toldWhen names the global set when an NPC tells the key.
# It must be declared in globalVariables, start false, and be one the scenario can set: an action
# (setVariable, set_global) in the scenario, or a "#set_global:<name>" tag or "~ <name> =" line in its ink.
# It is for keys spoken in ink only (the global is client-writable, and GET /ink already serves the
# story): the ink file that sets it must hold the psk, else a forged global could list a held-back key.
def wifi_told_when_issues(json_data, scenario_dir, net_id, wifi)
  where = "'networks/#{net_id}/wifi'"
  told = wifi['toldWhen']
  out = []
  if wifi.key?('toldBy') && !told
    out << [:warn, "#{where} has toldBy but no toldWhen; toldBy is only the label for a key told in a chat."]
  end
  return out unless wifi.key?('toldWhen')
  unless told.is_a?(String) && told.match?(/\A\w+\z/)
    return out << [:err, "#{where} toldWhen must be a global name (letters, digits, _)."]
  end
  unless wifi['psk'].is_a?(String) && !wifi['psk'].strip.empty?
    out << [:warn, "#{where} toldWhen is set on a network with no key; there is nothing to list."]
  end
  globals = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
  unless globals.key?(told)
    return out << [:err, "#{where} toldWhen '#{told}' is not in globalVariables, so the key is never listed as found."]
  end
  if globals[told] == true
    out << [:warn, "#{where} toldWhen '#{told}' starts true, so the key is listed as found from the start."]
  end
  out << [:err, "#{where} toldWhen '#{told}' is never set by the scenario (no setVariable, set_global, " \
                '#set_global tag or ink assignment), so the key is never listed as found.'] unless wifi_global_set_anywhere?(json_data, scenario_dir, told)
  psk = wifi['psk']
  if scenario_dir && psk.is_a?(String) && !psk.strip.empty? && wifi_global_set_anywhere?(json_data, scenario_dir, told) &&
     wifi_setting_inks(scenario_dir, told).none? { |text| text.include?(psk) }
    out << [:err, "#{where} toldWhen '#{told}' is for a key spoken in ink: the psk must appear in the ink file " \
                  'that sets the global (#set_global tag or assignment).']
  end
  out
end

# The text of each ink file under the scenario that sets the global.
def wifi_setting_inks(scenario_dir, name)
  return [] unless scenario_dir && Dir.exist?(scenario_dir.to_s)

  pattern = /(?:#\s*set_global:#{Regexp.escape(name)}\b|~\s*#{Regexp.escape(name)}\s*=)/
  Dir.glob(File.join(scenario_dir.to_s, '**', '*.ink')).map { |f| File.read(f) }.grep(pattern)
end

def wifi_global_set_anywhere?(json_data, scenario_dir, name)
  found = false
  walk = lambda do |node|
    return if found
    case node
    when Hash
      found = true if node['setVariable'].is_a?(Hash) && node['setVariable'].key?(name)
      found = true if node['type'] == 'set_global' && node['key'] == name
      node.each_value { |v| walk.call(v) }
    when Array then node.each { |v| walk.call(v) }
    end
  end
  walk.call(json_data)
  return true if found
  wifi_setting_inks(scenario_dir, name).any?
end

def check_network_model(json_data, scenario_dir = nil)
  issues = []
  return issues unless json_data.is_a?(Hash)

  nm = BreakEscape::NetworkModel
  ai = BreakEscape::AccessIdentities
  err = ->(msg) { issues << "❌ ERROR: network model: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: network model: #{msg}" }
  info = []

  networks = nm.networks(json_data)
  resources = nm.resources(json_data)
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
  policies = json_data['policies'].is_a?(Hash) ? json_data['policies'] : {}
  profiles = json_data['accountProfiles'].is_a?(Hash) ? json_data['accountProfiles'] : {}
  objects = nm.room_objects(json_data)
  all_objects = ai.room_objects(json_data) # also NPC items, and under sign-in objects
  room_npcs = ai.room_npcs(json_data)
  npc_ids = room_npcs.map { |e| e[:npc]['id'].to_s }.to_set
  accounts = room_npcs.select { |e| ai.account?(e[:npc]) }
  roles_held = room_npcs.flat_map { |e| ai.identity_roles(e[:npc]) }.to_set
  label = ->(obj, fallback) { obj['id'] || fallback }
  effective_policy = lambda do |pc|
    name = pc['policy'].is_a?(String) && !pc['policy'].empty? ? pc['policy'] : json_data['defaultPolicy']
    policy = name.is_a?(String) ? policies[name] : nil
    policy.is_a?(Hash) ? policy : {}
  end
  quote_list = ->(ids) { ids.map { |id| "'#{id}'" }.join(', ') }

  # ---- Port security (sub-slice P, section 5.4 / 9.2) ----
  # portSecurity is only valid on a networkJack; portSecurityMessage needs portSecurity;
  # a jack cannot be a secured port and a Wi-Fi access point at once (4.4).
  all_objects.each do |e|
    obj = e[:object]
    if obj['portSecurity'] && !nm.jack?(obj)
      err.call("'#{e[:path]}' has 'portSecurity' but is not a networkJack; port security is only valid on a jack.")
    end
    if obj.key?('portSecurityMessage') && !obj['portSecurity']
      err.call("'#{e[:path]}' has 'portSecurityMessage' without 'portSecurity': true.")
    elsif obj.key?('portSecurityMessage') && obj['portSecurityMessage'].to_s.strip.empty?
      warn.call("'#{e[:path]}' has a blank 'portSecurityMessage'; the default refusal line is shown instead. " \
                'Remove the field, or write the line the switch should show.')
    end
    if obj['portSecurity'] && obj['wifiAp']
      err.call("'#{e[:path]}' is both 'portSecurity' and 'wifiAp'; a jack cannot be a secured port and an access point.")
    end
  end

  # ---- Network references ----
  net_ref = lambda do |value, where|
    next if value.nil?
    next if value.is_a?(String) && networks.key?(value)

    err.call("'#{where}' network '#{value}' names no entry in 'networks'.")
  end
  rooms.each { |room_id, room| net_ref.call(room['network'], "rooms/#{room_id}") if room.is_a?(Hash) && room.key?('network') }
  all_objects.each { |e| net_ref.call(e[:object]['network'], e[:path]) if e[:object].key?('network') }
  resources.each { |res_id, res| net_ref.call(res['network'], "resources/#{res_id}") if res.key?('network') }

  # ---- Jacks (3.3) ----
  jack_entries = []
  find_jacks = lambda do |node, path|
    case node
    when Array then node.each_with_index { |n, i| find_jacks.call(n, "#{path}[#{i}]") }
    when Hash
      jack_entries << [node, path] if nm.jack?(node)
      node.each { |k, v| find_jacks.call(v, path.empty? ? k.to_s : "#{path}/#{k}") }
    end
  end
  find_jacks.call(rooms, 'rooms')
  find_jacks.call(profiles, 'accountProfiles')
  find_jacks.call(resources, 'resources')
  find_jacks.call(json_data['startItemsInInventory'], 'startItemsInInventory') if json_data['startItemsInInventory'].is_a?(Array)
  top_level_jack = %r{\Arooms/[^/]+/objects\[\d+\]\z}
  jack_entries.each do |jack, path|
    where = "jack '#{label.call(jack, path)}'"
    unless path.match?(top_level_jack)
      err.call("#{where} at '#{path}' is inside a container, a profile or a share; a jack must be a room object.")
    end
    err.call("#{where} is a sign-in object (lockType \"login\"); a jack's click is the plant flow.") if nm.sign_in_object?(jack)
    %w[triggerOnInteract requiresItem locked lockType].each do |field|
      next unless jack.key?(field)
      next if field == 'locked' && jack['locked'] == false

      err.call("#{where} has '#{field}'; a jack takes none: its click is the plant flow.")
    end
    err.call("#{where} is takeable; a jack must stay where it is.") if jack['takeable'] == true
  end
  jacks = nm.jacks(json_data)
  jacks.each do |entry|
    next if entry[:network]

    err.call("jack '#{label.call(entry[:object], entry[:path])}' has no network of its own or from its room.")
  end

  # ---- Patch panel (panelOf / panelPorts) ----
  # A jack with panelOf has no sprite and no position and is reached only through its panel;
  # a panel's panelPorts entries with a jack name top-level jacks in the same room that name it back.
  rooms.each do |room_id, room|
    next unless room.is_a?(Hash) && room['objects'].is_a?(Array)

    objs = room['objects'].select { |o| o.is_a?(Hash) }
    by_id = objs.to_h { |o| [o['id'], o] }
    objs.each do |o|
      next unless o.key?('panelOf')

      where = "jack '#{o['id']}' in room '#{room_id}'"
      panel = o['panelOf'].is_a?(String) ? by_id[o['panelOf']] : nil
      if panel.nil?
        err.call("#{where} has panelOf '#{o['panelOf']}', which is no object in the same room.")
      elsif !Array(panel['panelPorts']).any? { |pp| pp.is_a?(Hash) && pp['jack'] == o['id'] }
        err.call("#{where} has panelOf '#{o['panelOf']}', but that object does not list it in panelPorts.")
      end
      err.call("#{where} has panelOf and a 'sprite' texture; a panel port has no sprite.") if o.key?('sprite')
      err.call("#{where} has panelOf and a position; a panel port has none.") if %w[x y position].any? { |k| o.key?(k) }
      err.call("#{where} has panelOf but is not a networkJack; a panel port is a jack.") unless nm.jack?(o)
    end
    objs.each do |panel|
      next unless panel.key?('panelPorts')

      pwhere = "panel '#{panel['id']}' in room '#{room_id}'"
      unless panel['panelPorts'].is_a?(Array)
        err.call("#{pwhere} has panelPorts that is not an array.")
        next
      end
      seen_ports = {}
      seen_jacks = {}
      panel['panelPorts'].each do |pp|
        next unless pp.is_a?(Hash)

        if pp.key?('port')
          err.call("#{pwhere} lists port #{pp['port']} more than once.") if seen_ports[pp['port']]
          seen_ports[pp['port']] = true
        end
        if pp.key?('jack')
          err.call("#{pwhere} lists jack '#{pp['jack']}' more than once.") if seen_jacks[pp['jack']]
          seen_jacks[pp['jack']] = true
        end
        next unless pp.key?('jack')

        jack = by_id[pp['jack']]
        if jack.nil?
          err.call("#{pwhere} lists port #{pp['port']} with jack '#{pp['jack']}', which is no object in the same room.")
        elsif !nm.jack?(jack)
          err.call("#{pwhere} lists port #{pp['port']} with '#{pp['jack']}', which is not a networkJack.")
        elsif jack.key?('panelOf') && jack['panelOf'] != panel['id']
          err.call("#{pwhere} lists jack '#{pp['jack']}', whose panelOf names '#{jack['panelOf']}' instead.")
        end
        # A jack with a world sprite (network_port) may also be listed; it need not name the panel back.
      end
    end
  end

  # ---- Rogue devices (3.3) ----
  device_entries = []
  all_objects.each { |e| device_entries << [e[:object], e[:path], e[:path].include?('/itemsHeld') ? :npc : :room] }
  Array(json_data['startItemsInInventory']).each_with_index do |item, i|
    device_entries << [item, "startItemsInInventory[#{i}]", :start] if item.is_a?(Hash)
  end
  BreakEscape::DeclaredGrants.for(json_data).each { |grant| device_entries << [grant['item'], grant['path'], :grant] }
  # Item definitions by id, for the capture-proof checks below (before the device filter).
  capture_item_defs = {}
  device_entries.each { |item, _p, _h| capture_item_defs[item['id'].to_s] ||= item if item.is_a?(Hash) && item['id'].is_a?(String) }
  device_entries.select! { |item, _path, _home| nm.rogue_device?(item) }
  device_entries.each do |item, path, home|
    where = "rogue device at '#{path}'"
    err.call("#{where} has no 'id'; the server finds a planted device by its id.") unless nm.present_string?(item['id'])
    if item['takeable'] == false || (home == :room && item['takeable'] != true)
      err.call("#{where} is not takeable; a rogue device is carried to the jack.")
    end
    if item['droppable'] == true
      err.call("#{where} is droppable; a dropped item stays in the server's inventory, so the device could be " \
               'in a room and in a jack at once.')
    end
  end
  device_refs = device_entries.flat_map { |item, _p, _h| [item['id'], item['name'], item['type']] }.compact.map(&:to_s).to_set
  all_objects.each do |e|
    obj = e[:object]
    next unless obj.key?('requiresItem') && obj['consumesItem'] == true

    named = Array(obj['requiresItem']).map(&:to_s) & device_refs.to_a
    next if named.empty?

    err.call("'#{e[:path]}' requires and consumes #{quote_list.call(named)}, a rogue device: it would be used up " \
             'there and could never reach a jack.')
  end
  if jacks.any? && device_entries.empty?
    warn.call("the scenario has a jack (#{quote_list.call(jacks.map { |j| label.call(j[:object], j[:path]) })}) " \
              "but no item with \"rogueDevice\": true, so nothing can be planted.")
  end
  if device_entries.any? && jacks.empty?
    warn.call("the scenario has a rogue device (#{quote_list.call(device_entries.map { |i, p, _| i['id'] || p })}) " \
              'but no jack to plant it in.')
  end

  # A planted proof on a non-jack object names a kit the object takes by id; a rogueDevice flag
  # would offer that kit to every jack as well (held_rogue_device).
  cm = BreakEscape::CaptureModel
  plain_objects = all_objects.map { |e| e[:object] }
  plant_objects = cm.top_level_room_objects(json_data) # the server records a plant on these only
  jack_ids = cm.reachable_jack_ids(json_data) # a jack plant is a foothold, found through contents
  sign_in_pc_ids = cm.sign_in_pc_ids(json_data) # login_scope_of's rule, not top level only
  cm.each_capture_writer(json_data) do |capture, _kind, path, _owner|
    proof = capture['proof']
    next unless cm.proof_kind(proof) == 'planted'

    on = proof['on']
    # A nested jack counts: the server records a jack plant as a foothold (find_jack walks contents).
    next if on && plain_objects.any? { |o| o['id'].to_s == on.to_s && nm.jack?(o) }

    item = capture_item_defs[proof['planted'].to_s]
    next unless item && nm.rogue_device?(item)

    warn.call("#{path}/proof: planted \"#{proof['planted']}\" carries rogueDevice but is planted on a non-jack object; " \
              'a rogue device is offered to every jack. Drop rogueDevice from this item')
  end

  # ---- Headless hosts (3.4) ----
  all_objects.each do |e|
    obj = e[:object]
    next unless obj.key?('headless') && obj['headless'] != false

    where = "'#{label.call(obj, e[:path])}'"
    unless nm.sign_in_object?(obj)
      err.call("#{where} has 'headless' but is not lockType \"login\"; only a sign-in object can be headless.")
      next
    end
    room = rooms[e[:room]]
    err.call("headless host #{where} has no network of its own or from its room; it could never be reached.") unless nm.network_of(obj, room)
    if ai.owner_id(obj, json_data)
      err.call("headless host #{where} is a workstation with an owner; a " \
               'headless host has no screen for anyone to sit at.')
    end
  end

  # ---- Wi-Fi (slice 9.3b sub-slice W, 5.3 and 9.2) ----
  networks.each do |net_id, net|
    wifi = net['wifi']
    next unless wifi

    unless wifi.is_a?(Hash)
      err.call("'networks/#{net_id}/wifi' must be an object { ssid, psk }.")
      next
    end
    err.call("'networks/#{net_id}/wifi' has no 'ssid'.") unless nm.present_string?(wifi['ssid'])
    err.call("'networks/#{net_id}/wifi' psk must be a string.") if wifi.key?('psk') && !wifi['psk'].is_a?(String)
    if wifi['psk'].is_a?(String) && !wifi['psk'].empty? && wifi['psk'].strip.empty?
      err.call("'networks/#{net_id}/wifi' psk is only whitespace; omit the key or use '' for an open network " \
               '(the server treats a blank psk as open, so a whitespace key would never be asked for).')
    end
    wifi_told_when_issues(json_data, scenario_dir, net_id, wifi).each { |level, msg| level == :err ? err.call(msg) : warn.call(msg) }
  end
  readable = BreakEscape::NpcHabits::Clues.readable_texts(json_data, scenario_dir).map { |t| t[:text].to_s }.join("\n")
  networks.each do |net_id, net|
    wifi = net['wifi']
    psk = wifi.is_a?(Hash) ? wifi['psk'] : nil
    next unless psk.is_a?(String) && !psk.strip.empty?

    warn.call("'networks/#{net_id}/wifi' psk is shorter than eight characters.") if psk.length < 8
    capture_writers_of_psk = cm.each_capture_writer(json_data).select { |cap, _k, _p, _o| cap['secret'] == psk }
    if capture_writers_of_psk.any? { |cap, *_| cap['proof'].nil? }
      warn.call("'networks/#{net_id}/wifi' psk is the secret of a capture writer that carries no proof; the server " \
                'never serves it, so the tablet stays blank. Give the writer a proof')
    end
    served_writers = cm.served_capture_writers(json_data)
    proven = capture_writers_of_psk.any? do |cap, *_|
      served_writers.any? { |c| c.equal?(cap) } && cm.proof_satisfiable?(cap['proof'], capture_item_defs, plant_objects, nil,
                                                                      jack_ids: jack_ids, sign_in_pc_ids: sign_in_pc_ids,
                                                                      scenario: json_data)
    end
    unless readable.include?(psk) || proven
      # C3 (plan 9): a psk found only in alternative-set feed posts may never ship.
      sets = BreakEscape::NpcHabits::Clues.set_member_texts(json_data).select { |t| t[:text].to_s.include?(psk) }
      if sets.any?
        warn.call("'networks/#{net_id}/wifi' psk appears only in posts whose shipping depends on timing " \
                  "(alternative sets #{sets.map { |t| t[:set] }.uniq.join(', ')}); the dungeon graph does not draw this clue.")
      else
        warn.call("'networks/#{net_id}/wifi' psk appears nowhere the player can read (a note, a document or ink); " \
                  'the key is a lock secret the player must be able to find.')
      end
    end
  end
  all_objects.each do |e|
    obj = e[:object]
    next unless obj['wifiAp'] == true

    where = "'#{label.call(obj, e[:path])}'"
    net = nm.network_of(obj, rooms[e[:room]])
    if net.nil?
      err.call("#{where} has 'wifiAp' but no network of its own or from its room.")
    elsif !networks.key?(net) || nm.wifi_of(json_data, net).nil?
      err.call("#{where} has 'wifiAp' but its network '#{net}' defines no 'wifi' block.")
    end
    err.call("#{where} is a sign-in object (lockType \"login\") with 'wifiAp'; an access point is not a sign-in host.") if nm.sign_in_object?(obj)
    err.call("#{where} is a network jack with 'wifiAp'; an object is one or the other.") if nm.jack?(obj)
    if obj['locked'] == true || obj.key?('lockType')
      err.call("#{where} has 'wifiAp' and a lock; an access point's click is the join flow, which runs before any lock.")
    end
    # ca20 E1: the object's own name must match the network's, and an open AP cannot front a keyed network.
    # The messages name the object and the block only, never the name or the key.
    wifi_block = net && networks.key?(net) ? nm.wifi_of(json_data, net) : nil
    if wifi_block.is_a?(Hash)
      if obj.key?('ssid') && obj['ssid'] != wifi_block['ssid']
        err.call("#{where} has an 'ssid' that differs from 'networks/#{net}/wifi'; a Wi-Fi panel row and the network must carry one name.")
      end
      if obj['wifiOpen'] == true && nm.present_string?(wifi_block['psk'])
        err.call("#{where} is 'wifiOpen' but 'networks/#{net}/wifi' has a key; an open access point cannot front a keyed network.")
      end
    end
  end

  # ca20 E1: a portal belongs on an access point and needs its page, button and one answer global.
  all_objects.each do |e|
    obj = e[:object]
    next unless obj.key?('portal')

    where = "'#{label.call(obj, e[:path])}'"
    portal = obj['portal']
    if obj['wifiAp'] != true
      err.call("#{where} has a 'portal' but is not a 'wifiAp'; only an access point can show a sign-in page.")
    elsif !portal.is_a?(Hash) || !portal['page'].is_a?(Hash) || !nm.present_string?(portal['button']) ||
          !%w[submitGlobals closeGlobals].any? { |k| portal[k].is_a?(Hash) && !portal[k].empty? }
      err.call("#{where} has a 'portal' without a 'page' object, a 'button' label and a 'submitGlobals' or 'closeGlobals' map.")
    end
  end

  # ---- Links and the pivot (slice 9.3b sub-slice K, 5.1 and 9.2) ----
  links_raw = json_data['networkLinks']
  if links_raw && !links_raw.is_a?(Array)
    err.call("'networkLinks' must be a list of two-item [networkA, networkB] lists.")
  elsif links_raw.is_a?(Array)
    links_raw.each_with_index do |entry, i|
      where = "networkLinks[#{i}]"
      unless entry.is_a?(Array) && entry.length == 2 && entry.all? { |v| v.is_a?(String) }
        err.call("'#{where}' must be a two-item list of network ids.")
        next
      end
      a, b = entry
      err.call("'#{where}' links a network to itself ('#{a}').") if a == b
      [a, b].each do |net|
        err.call("'#{where}' network '#{net}' names no entry in 'networks'.") unless networks.key?(net)
      end
    end
  end

  jacked_nets = jacks.map { |j| j[:network] }.compact.to_set
  host_on = ->(net) { nm.sign_in_objects_on(net, json_data).any? }
  # `carries` also counts a `hosts` device (N13); `host_on` does not: a device has no session to pivot through.
  carries = ->(net) { host_on.call(net) || nm.resources_on(net, json_data).any? || nm.hosts_on(net, json_data).any? }
  # An access point is a direct way in too: the player joins it, with no pivot.
  ap_nets = all_objects.select { |e| e[:object]['wifiAp'] == true }
                   .map { |e| nm.network_of(e[:object], rooms[e[:room]]) }.compact.to_set
  # A network reachable only through a pivot but with no host to open the pivot session.
  networks.each_key do |net_id|
    next if jacked_nets.include?(net_id) || ap_nets.include?(net_id) || !carries.call(net_id)

    paths = jacked_nets.flat_map { |src| nm.all_reach_paths(json_data, src, net_id) }
    next if paths.empty? # unreachable by a pivot too: the no-jack info line covers it

    # Judged per path (review K R2 m1): a path is usable only when every network before the
    # target carries a sign-in host to open the next hop's pivot session; the target needs none.
    next if paths.any? { |path| path[0..-2].all? { |net| host_on.call(net) } }

    warn.call("network '#{net_id}' is reachable only by pivoting over a link, but no network on the way to it has " \
              'a sign-in host a foothold can use to open the pivot session; it can never be reached.')
  end
  # More than eight simple paths between two networks that both carry hosts or resources.
  net_ids = networks.keys
  net_ids.combination(2).each do |a, b|
    next unless carries.call(a) && carries.call(b)

    count = nm.all_reach_paths(json_data, a, b).length
    next if count <= BreakEscape::NetworkModel::REACH_PATHS_CAP

    # all_reach_paths stops at REACH_PATHS_CEILING, so a count at the ceiling may understate
    # the true total; word it "at least" so a very dense graph is not reported as exact.
    ceiling = BreakEscape::NetworkModel::REACH_PATHS_CEILING
    shown = count >= ceiling ? "at least #{ceiling}" : count.to_s
    warn.call("networks '#{a}' and '#{b}' are joined by #{shown} link paths; the pivot keeps only the first " \
              "#{BreakEscape::NetworkModel::REACH_PATHS_CAP}. Simplify the link graph.")
  end

  # ---- Outages (slice 9.3b sub-slice O, 5.2 and 9.2) ----
  # A network offWhen names a global; the network is down while it is truthy. The value must be
  # a string, and the global should be declared. 9.2 owns the resource offWhen checks
  # (validate_access_work.rb); this adds the network side and the start-down open-share warning.
  decl_globals = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
  networks.each do |net_id, net|
    next unless net.key?('offWhen')

    names = offwhen_names(net['offWhen'])
    unless names
      err.call("'networks/#{net_id}/offWhen' must be a global name or { name: value } (the requireGlobal form).")
      next
    end

    names.each do |nm_name|
      warn.call("networks.#{net_id}.offWhen names '#{nm_name}', which is not declared in globalVariables.") unless decl_globals.key?(nm_name)
    end
  end
  # An open share with contents on a network whose offWhen default holds (it starts down): a
  # browser can write the global false, so a secret that must not be read early needs a session
  # as well, not an outage alone.
  net_starts_down = lambda do |net_id|
    net = networks[net_id]
    cond = net.is_a?(Hash) ? net['offWhen'] : nil
    !offwhen_names(cond).nil? && offwhen_holds_on?(cond, decl_globals, nm)
  end
  resources.each do |res_id, res|
    next unless res['kind'] == 'file_share' && res['access'].nil? && nm.resource_contents?(res)

    net = res['network']
    next unless net.is_a?(String) && net_starts_down.call(net)

    warn.call("open share '#{res_id}' with contents is on network '#{net}', which starts down (its offWhen default is " \
              'truthy); a browser can set that global false, so a secret that must not be read early needs an ' \
              'account-gated share or a session as well, not an outage alone.')
  end

  # ---- Policies ----
  policies.each do |policy_id, policy|
    next unless policy.is_a?(Hash) && policy.key?('remote')
    next if %w[allowed blocked].include?(policy['remote'])

    err.call("'policies/#{policy_id}' remote '#{policy['remote']}' must be \"allowed\" or \"blocked\".")
  end

  # ---- Resources (3.4, 4.5) ----
  resources.each do |res_id, res|
    if res.key?('contents') && res['kind'] != 'file_share'
      err.call("'resources/#{res_id}' has contents but kind '#{res['kind']}'; only a file_share holds contents.")
    elsif res.key?('contents') && !res['contents'].is_a?(Array)
      # The engine reads a non-list contents as none (NetworkModel.listed_only_share?), so a
      # typo would turn an openable share into a listed-only one without a word.
      kind = { Hash => 'an object', String => 'a string', NilClass => 'null' }.fetch(res['contents'].class, 'a value')
      warn.call("'resources/#{res_id}' contents is #{kind}, not a list; " \
                'the share is treated as listed only (nothing to open). Use a list of items, or [] for none.')
    end
  end

  # Resource ids and content ids against room objects, profile items and other resources.
  shadow_names = Hash.new { |h, k| h[k] = [] } # value => [where it is an id or a name]
  all_objects.each do |e|
    %w[id name].each { |f| shadow_names[e[:object][f].to_s] << "room object '#{e[:path]}'" if nm.present_string?(e[:object][f]) }
  end
  walk_items = lambda do |list, path, &blk|
    next unless list.is_a?(Array)

    list.each_with_index do |item, i|
      next unless item.is_a?(Hash)

      blk.call(item, "#{path}[#{i}]")
      walk_items.call(item['contents'], "#{path}[#{i}]/contents", &blk)
    end
  end
  profiles.each do |profile_id, profile|
    next unless profile.is_a?(Hash)

    walk_items.call(profile['contents'], "accountProfiles/#{profile_id}/contents") do |item, path|
      %w[id name].each { |f| shadow_names[item[f].to_s] << "profile item '#{path}'" if nm.present_string?(item[f]) }
    end
  end
  share_entries = [] # [id, path, resource id, item or nil]
  resources.each do |res_id, res|
    share_entries << [res_id, "resources/#{res_id}", res_id, nil]
    walk_items.call(res['contents'], "resources/#{res_id}/contents") do |item, path|
      share_entries << [item['id'], path, res_id, item]
      if nm.sign_in_object?(item)
        err.call("'#{path}' is a sign-in object (lockType \"login\") inside a resource's contents; a sign-in host " \
                 'is a room object.')
      end
    end
  end
  share_entries.each do |id, path, res_id, _item|
    next unless nm.present_string?(id)

    clashes = shadow_names[id.to_s].dup
    share_entries.each do |other_id, other_path, other_res, other_item|
      next if other_path == path

      clashes << "resource entry '#{other_path}'" if other_id.to_s == id.to_s
      clashes << "resource entry '#{other_path}'" if other_item && other_res != res_id && other_item['name'].to_s == id.to_s
    end
    next if clashes.empty?

    err.call("'#{path}' id '#{id}' is also the id or name of #{clashes.uniq.join(', ')}. The server matches a " \
             'share item on id or name after rooms and profiles, so the other would shadow it. Ids are global.')
  end

  # Access lists on resources: people must be room NPCs, roles should be held by someone.
  resources.each do |res_id, res|
    next unless res.key?('access')

    acl = res['access']
    where = "resources/#{res_id}/access"
    unless acl.is_a?(Hash)
      err.call("'#{where}' access list must be an object { roles, people }.")
      next
    end
    Array(acl['people']).each do |person|
      err.call("'#{where}' names unknown person '#{person}' (people must be room NPC ids).") unless npc_ids.include?(person.to_s)
    end
    Array(acl['roles']).each do |role|
      warn.call("'#{where}' admits role '#{role}', which no NPC holds.") unless roles_held.include?(role.to_s)
    end
  end

  # Passwords in the strings every foothold's view shows.
  passwords = accounts.filter_map do |e|
    pw = e[:npc]['creds']['password']
    [e[:npc]['id'], pw] if pw.is_a?(String) && !pw.empty?
  end
  shown = []
  networks.each { |net_id, net| shown << ["networks/#{net_id}/name", net['name']] }
  resources.each { |res_id, res| %w[name host observations].each { |f| shown << ["resources/#{res_id}/#{f}", res[f]] } }
  shown.each do |where, text|
    next unless text.is_a?(String)

    passwords.each do |npc_id, pw|
      next unless text.include?(pw)

      err.call("NPC '#{npc_id}' creds.password appears in '#{where}', which every foothold's view shows. A clue " \
               'belongs in the text of an item.')
    end
  end

  # ---- Hosts ----
  hosts = objects.select { |e| nm.sign_in_object?(e[:object]) && e[:network] && networks.key?(e[:network]) }
  account_admitted_at = ->(pc, npc) { ai.account_admitted?(pc, npc) }
  share_admits = ->(res, npc) { res['access'].nil? || ai.acl_admits?(res['access'], npc) }

  # Doors skipped: remote sign-in reaches a PC in a locked room from a jack outside it.
  hosts.each do |e|
    pc = e[:object]
    room = rooms[e[:room_id]]
    next if nm.headless?(pc)
    next unless room.is_a?(Hash) && room['locked'] == true
    next if effective_policy.call(pc).key?('remote')

    outside = jacks.select { |j| j[:network] == e[:network] && j[:room_id] != e[:room_id] }
    next if outside.empty?

    warn.call("sign-in PC '#{label.call(pc, e[:path])}' sits in locked room '#{e[:room_id]}' on network " \
              "'#{e[:network]}', which has a jack outside that room (#{quote_list.call(outside.map { |j| label.call(j[:object], j[:path]) })}). " \
              'Remote sign-in reaches it without the door. Write "remote": "allowed" in its policy to acknowledge ' \
              'the route, or "blocked" to close it.')
  end

  # A listed-only share (no contents) is mapped on no desktop, so an access list on it does nothing.
  resources.each do |res_id, res|
    next unless nm.listed_only_share?(res) && res['access'].is_a?(Hash)

    warn.call("share '#{res_id}' has an access list and no contents: no desktop maps it, and every foothold " \
              'on its network sees its observations. Give it contents, or drop the list.')
  end

  # Shares nobody can map.
  resources.each do |res_id, res|
    next unless res['kind'] == 'file_share' && res['access'].is_a?(Hash)
    next if nm.listed_only_share?(res)

    net = res['network']
    on_net = net.is_a?(String) ? hosts.select { |h| h[:network] == net } : []
    admitted = accounts.select { |a| share_admits.call(res, a[:npc]) }
    if on_net.empty?
      warn.call("share '#{res_id}' has an access list but no sign-in object on its network can map it, so no " \
                'desktop will ever show it.')
    elsif admitted.empty?
      warn.call("share '#{res_id}' has an access list that admits no account.")
    elsif admitted.none? { |a| on_net.any? { |h| account_admitted_at.call(h[:object], a[:npc]) } }
      warn.call("share '#{res_id}' admits #{quote_list.call(admitted.map { |a| a[:npc]['id'] })}, but none of them " \
                'can sign in at an object on its network.')
    end
  end

  # Two hosts with one label. A `hosts` device (N13) has its name for a label, read through hosts_on.
  host_label = ->(pc) { nm.present_string?(pc['host']) ? pc['host'] : pc['name'].to_s }
  labelled = hosts.map { |h| [host_label.call(h[:object]), label.call(h[:object], h[:path]), true] }
  networks.each_key do |net_id|
    nm.hosts_on(net_id, json_data).select { |rec| rec[:kind] == 'device' }.each do |rec|
      labelled << [rec[:object]['name'].to_s, rec[:id], false]
    end
  end
  labelled.group_by(&:first).each do |host, list|
    next if host.empty? || list.size < 2

    kind = list.all? { |entry| entry[2] } ? 'sign-in objects' : 'hosts'
    warn.call("#{kind} #{quote_list.call(list.map { |entry| entry[1] })} share the host " \
              "label '#{host}'; a network view would list two hosts the player cannot tell apart.")
  end

  # Physical items on a host's desktop.
  hosts.each do |e|
    walk_items.call(e[:object]['contents'], "#{e[:path]}/contents") do |item, path|
      next unless NETWORK_PHYSICAL_ITEM_TYPES.include?(item['type'].to_s)

      warn.call("'#{path}' is a #{item['type']} on the desktop of host '#{label.call(e[:object], e[:path])}'; over " \
                'the network it would be taken down the wire.')
    end
  end

  # Remote-only hosts under a lockout policy.
  reachable_rooms = Set.new
  start = json_data['startRoom']
  queue = rooms.key?(start) ? [start] : []
  until queue.empty?
    room_id = queue.shift
    next if reachable_rooms.include?(room_id)

    reachable_rooms << room_id
    conns = rooms[room_id].is_a?(Hash) ? rooms[room_id]['connections'] : nil
    next unless conns.is_a?(Hash)

    conns.each_value { |v| Array(v).each { |t| queue << t if t.is_a?(String) && rooms.key?(t) } }
  end
  hosts.each do |e|
    pc = e[:object]
    remote_only = nm.headless?(pc) || (!start.nil? && !reachable_rooms.include?(e[:room_id]))
    next unless remote_only
    next if effective_policy.call(pc)['remote'] == 'blocked'

    max = effective_policy.call(pc)['maxAttempts']
    next unless ai.positive_number?(max)

    warn.call("host '#{label.call(pc, e[:path])}' can be signed in to only over the network, under a policy with " \
              "maxAttempts #{max}: a lockout lasts the mission and there is no keyboard to fall back on.")
  end

  # An authored actions list shows before the jack or the sign-in host branch.
  (jacks + hosts).uniq { |e| e[:path] }.each do |e|
    next unless e[:object].key?('actions')

    kind = nm.jack?(e[:object]) ? 'jack' : 'sign-in host'
    warn.call("#{kind} '#{label.call(e[:object], e[:path])}' has an 'actions' list; the object action menu runs " \
              'first and would show before its own flow.')
  end

  # ---- Implants: grant_foothold actions (sub-slice I, 5.5 and 9.2) ----
  # Walk the scenario, carrying the nearest object that owns an action list as the action's
  # host, and test each grant_foothold against the same DeclaredGrants.executed? rule the
  # server's NetworkModel.grant_foothold_actions uses, so the two agree on "declared".
  # onConfirm is a server-run action list on its confirm_action object (DeclaredGrants.executed?),
  # so it hosts its actions like the object keys do. timers are handled below: each timer element
  # is carried as the host of its own actions, so the two session-shape guards do not go dark for a
  # grant_foothold placed in a timer or onConfirm (review R2 m2).
  host_action_keys = %w[triggerOnInteract onInteract conditionalActions completionActions onConfirm].freeze
  grant_entries = [] # { node:, keys:, path:, host: }
  # Step 2b: carry a schema Node and skip "_" notes (AuthorNotes.note?), so the network validator
  # and the server (NetworkModel.grant_foothold_actions) agree that a grant parked in a note is
  # not declared. Free data holds no notes and is walked in full, as the server walks it.
  gf_walk = lambda do |node, snode, keys, host|
    case node
    when Array
      inode = BreakEscape::ScenarioSchema.item(snode)
      node.each_with_index { |n, i| gf_walk.call(n, inode, keys + [i], host) }
    when Hash
      grant_entries << { node: node, keys: keys, path: BreakEscape::DeclaredGrants.path_string(keys), host: host } if node['type'] == 'grant_foothold'
      node.each do |k, v|
        ks = k.to_s
        next if BreakEscape::AuthorNotes.note?(snode, ks)

        cnode = BreakEscape::ScenarioSchema.child(snode, ks)
        if ks == 'timers' && v.is_a?(Array)
          tnode = BreakEscape::ScenarioSchema.item(cnode)
          v.each_with_index { |timer, i| gf_walk.call(timer, tnode, keys + ['timers', i], timer.is_a?(Hash) ? timer : host) }
        else
          gf_walk.call(v, cnode, keys + [ks], host_action_keys.include?(ks) ? node : host)
        end
      end
    end
  end
  gf_walk.call(json_data, BreakEscape::ScenarioSchema.root, [], nil)

  # Every item a needsHeld could name (room objects, NPC items, start items, declared
  # grants and resource contents), with each id/type/name mapped to its object so the USB
  # warning can read the named device's usbClass.
  item_refs = Set.new
  item_by_ref = {}
  add_item_ref = lambda do |item|
    next unless item.is_a?(Hash)

    %w[id type name].each do |f|
      next unless nm.present_string?(item[f])

      item_refs << item[f].to_s
      item_by_ref[item[f].to_s] ||= item
    end
  end
  all_objects.each { |e| add_item_ref.call(e[:object]) }
  Array(json_data['startItemsInInventory']).each { |item| add_item_ref.call(item) }
  BreakEscape::DeclaredGrants.for(json_data).each { |grant| add_item_ref.call(grant['item']) }
  resources.each_value { |res| walk_items.call(res['contents'], 'contents') { |item, _p| add_item_ref.call(item) } }

  signin_on_network = ->(pc_id) { hosts.find { |h| h[:object]['id'].to_s == pc_id.to_s } }
  seen_pc_shape = {}
  grant_entries.each do |entry|
    node = entry[:node]
    path = entry[:path]
    where = "grant_foothold at '#{path}'"
    unless BreakEscape::DeclaredGrants.executed?(entry[:keys])
      err.call("#{where} is on a path the engine does not run server-side (e.g. under flagRewards or eventMappings); " \
               'a grant_foothold must sit on a timer, triggerOnInteract, onInteract, conditionalActions, completionActions or onConfirm.')
      next
    end
    dropped = node.key?('needsDropped')
    session = node['needsSession'] == true
    if dropped && session
      err.call("#{where} sets both 'needsDropped' and 'needsSession'; it must be one shape or the other.")
    elsif !dropped && !session
      err.call("#{where} sets neither 'needsDropped' nor 'needsSession'; it must be one or the other.")
    end
    shape = session ? 'session' : 'dropped'
    pc = node['pc']
    if !nm.present_string?(pc) || !signin_on_network.call(pc)
      err.call("#{where} names pc '#{pc}', which is not a sign-in object (lockType \"login\") on a network.")
    end
    key = [pc.to_s, shape]
    if seen_pc_shape[key]
      err.call("#{where} and '#{seen_pc_shape[key]}' are both grant_foothold for pc '#{pc}' with the same shape; the " \
               'route cannot tell them apart. Give the PC one action per shape.')
    else
      seen_pc_shape[key] = path
    end
    if session
      needs_held = node['needsHeld']
      if !nm.present_string?(needs_held)
        err.call("#{where} is a 'needsSession' action with no 'needsHeld'; name the device the player plugs in.")
      elsif !item_refs.include?(needs_held.to_s)
        err.call("#{where} 'needsHeld' names '#{needs_held}', which is no item in the scenario.")
      end
      host = entry[:host]
      if host.is_a?(Hash) && host['id'].to_s == pc.to_s
        err.call("#{where} is a 'needsSession' action on the sign-in PC it targets; a sign-in PC never runs its own " \
                 'actions, so it must sit on a separate desk-side prop.')
      end
      if host.is_a?(Hash) && host['consumesItem'] == true
        err.call("#{where} is a 'needsSession' action whose host object sets 'consumesItem'; the server removes " \
                 "'needsHeld' itself, and a client consume would race it. Drop consumesItem.")
      end
      # consumedId is keyed on the device's id, and syncInventoryFromServer keys tray items on id,
      # so an id-less device can never be reconciled off the tray (review R2 m1).
      held_item = item_by_ref[needs_held.to_s]
      if held_item.is_a?(Hash) && !nm.present_string?(held_item['id'])
        err.call("#{where} 'needsHeld' names '#{needs_held}', whose device object has no 'id'; the implant is " \
                 'reconciled by id, so an id-less device would stay in the tray. Give the device an id.')
      end
      # USB policy warning: the target PC would refuse its own device.
      pc_obj = signin_on_network.call(pc)&.dig(:object)
      if held_item && pc_obj && BreakEscape::AccessWork.plant_refused?(json_data, pc_obj, held_item)
        warn.call("#{where} targets pc '#{pc}', whose USB policy refuses the usbClass of '#{needs_held}', so the " \
                  'implant can never be used there.')
      end
    end
  end

  # ---- Information lines ----
  names_on = lambda do |net_id|
    host_ids = nm.sign_in_objects_on(net_id, json_data).map { |h| h[:object]['id'] || h[:path] }
    res_ids = nm.resources_on(net_id, json_data).map(&:first)
    [host_ids, res_ids]
  end
  jacks.each do |j|
    next unless j[:network] && networks.key?(j[:network])

    host_ids, res_ids = names_on.call(j[:network])
    hosts_txt = host_ids.empty? ? 'no hosts' : "hosts #{quote_list.call(host_ids)}"
    res_txt = res_ids.empty? ? 'no resources' : "resources #{quote_list.call(res_ids)}"
    info << "ℹ️ Network reach: jack '#{label.call(j[:object], j[:path])}' on '#{j[:network]}' lists #{hosts_txt}; #{res_txt}"
  end
  # Link reach: for each network with a link, the networks a pivot reaches from it, and a
  # sign-in host on it that can bridge (the pivot session is opened at a host on the network).
  networks.keys.sort.each do |net_id|
    reached = nm.networks(json_data).keys.select do |other|
      other != net_id && nm.all_reach_paths(json_data, net_id, other).any?
    end
    next if reached.empty?

    host_ids = nm.sign_in_objects_on(net_id, json_data).map { |h| h[:object]['id'] || h[:path] }
    via = host_ids.empty? ? 'no sign-in host to pivot through' : "pivot hosts #{quote_list.call(host_ids)}"
    info << "ℹ️ Link reach: from '#{net_id}' a pivot reaches #{quote_list.call(reached)}; #{via}"
  end
  # Outages: each network and resource with an offWhen, and its declared starting state (5.2).
  networks.keys.sort.each do |net_id|
    cond = networks[net_id]['offWhen']
    next unless offwhen_names(cond)

    info << "ℹ️ Outage: network '#{net_id}' is down while #{cond.inspect} holds; it starts #{offwhen_holds_on?(cond, decl_globals, nm) ? 'down' : 'up'}."
  end
  resources.keys.sort.each do |res_id|
    cond = resources[res_id]['offWhen']
    next unless offwhen_names(cond)

    info << "ℹ️ Outage: resource '#{res_id}' is down while #{cond.inspect} holds; it starts #{offwhen_holds_on?(cond, decl_globals, nm) ? 'down' : 'up'}."
  end

  resources.keys.sort.each do |res_id|
    res = resources[res_id]
    next unless res['kind'] == 'file_share' && res['access'].is_a?(Hash) && res['network'].is_a?(String)
    next if nm.listed_only_share?(res)

    pcs = nm.sign_in_objects_on(res['network'], json_data).reject { |h| nm.headless?(h[:object]) }
    pairs = pcs.filter_map do |h|
      admitted = accounts.select { |a| share_admits.call(res, a[:npc]) && account_admitted_at.call(h[:object], a[:npc]) }
      next if admitted.empty?

      "'#{label.call(h[:object], h[:path])}' (#{admitted.map { |a| a[:npc]['id'] }.join(', ')})"
    end
    next if pairs.empty?

    info << "ℹ️ Reachable without a foothold: share '#{res_id}' maps on #{pairs.join(', ')}"
  end
  hosts.sort_by { |h| h[:object]['id'].to_s }.each do |h|
    next if nm.headless?(h[:object])
    room = rooms[h[:room_id]]
    next if room.is_a?(Hash) && room['locked'] == true

    info << "ℹ️ Reachable without a foothold: sign-in host '#{label.call(h[:object], h[:path])}' in open room '#{h[:room_id]}'"
  end
  networks.keys.sort.each do |net_id|
    next if jacks.any? { |j| j[:network] == net_id }

    host_ids, res_ids = names_on.call(net_id)
    next if host_ids.empty? && res_ids.empty?

    info << "ℹ️ Network '#{net_id}' has hosts or resources and no jack (it may exist only for NPC work)"
  end

  issues + info
end
