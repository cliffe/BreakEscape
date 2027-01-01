# frozen_string_literal: true

# Under Rails the autoloader finds DeclaredGrants; the validator loads it by path.
require_relative 'declared_grants' unless defined?(BreakEscape::DeclaredGrants)
# Step 2b: author_notes (and, through it, scenario_schema) so grant_foothold_actions skips notes.
require_relative 'author_notes' unless defined?(BreakEscape::AuthorNotes)
# The one name of each attack and finding family (config/break_escape/attack_names.json).
require_relative 'attack_names' unless defined?(BreakEscape::AttackNames)

module BreakEscape
  # Networks (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md, sections 3 and 4.2): which
  # networks a scenario defines, which room objects are on each, the jacks, the hosts and
  # resources a network exposes, where a rogue device can come from, and what reaches what.
  #
  # The server (NetworkAccess), the validator and the dungeon graph all read these rules,
  # so they agree, as AccessIdentities does for identities.
  #
  # Plain Ruby, no ActiveSupport, so scripts/validate_scenario.rb and
  # scripts/generate_dungeon_graph.rb can require_relative it.
  module NetworkModel
    module_function

    # What a sign-in PC or a `hosts` entry may say it is (`machineKind`): every kind id the
    # console can dress a session as (cli-gen/session-machine.js KINDS) except `unknown`. One a
    # line; scripts/scenario-schema.json holds the same list in definitions.machineKind, and a JS
    # test compares them.
    MACHINE_KINDS = %w[
      printer
      camera
      router
      door_controller
      database
      till
      web_server
      nas
      file_server
      office_pc
    ].freeze

    # The kinds a session can find as Windows or Linux. Every other kind is Linux only
    # (session-machine.js `systems`; the same JS test compares them).
    MACHINE_KINDS_ANY_SYSTEM = %w[office_pc].freeze

    # The object's `machineKind` when it is one of MACHINE_KINDS, else nil.
    def machine_kind(object)
      kind = object.is_a?(Hash) ? object['machineKind'] : nil
      kind if kind.is_a?(String) && MACHINE_KINDS.include?(kind)
    end

    # What a sign-in PC may say it runs (`system`). Left out, the console opens it as Windows
    # unless its name or a scan says Linux. scripts/scenario-schema.json holds the same list.
    SYSTEMS = %w[linux windows].freeze

    # The object's `system` when it is one of SYSTEMS, else nil.
    def system_of(object)
      system = object.is_a?(Hash) ? object['system'] : nil
      system if system.is_a?(String) && SYSTEMS.include?(system)
    end

    # { networkId => { 'name' => ... } }, only the entries that are hashes.
    def networks(data)
      nets = data.is_a?(Hash) ? data['networks'] : nil
      return {} unless nets.is_a?(Hash)

      nets.select { |_id, net| net.is_a?(Hash) }
    end

    # { resourceId => resource }, only the entries that are hashes.
    def resources(data)
      res = data.is_a?(Hash) ? data['resources'] : nil
      return {} unless res.is_a?(Hash)

      res.select { |_id, resource| resource.is_a?(Hash) }
    end

    # An object's own network, else its room's default, else nil (3.2).
    def network_of(object, room = nil)
      own = object.is_a?(Hash) ? object['network'] : nil
      return own if present_string?(own)

      default = room.is_a?(Hash) ? room['network'] : nil
      present_string?(default) ? default : nil
    end

    def sign_in_object?(obj)
      obj.is_a?(Hash) && obj['lockType'] == 'login'
    end

    def jack?(obj)
      obj.is_a?(Hash) && obj['networkJack'] == true
    end

    def headless?(obj)
      obj.is_a?(Hash) && obj['headless'] == true
    end

    def rogue_device?(item)
      item.is_a?(Hash) && item['rogueDevice'] == true
    end

    # A resource holds something only when its contents are a non-empty list; nil, a
    # missing key and [] all mean none. The view shows the observations of a resource
    # with no contents.
    def resource_contents?(resource)
      resource.is_a?(Hash) && resource['contents'].is_a?(Array) && !resource['contents'].empty?
    end

    # A file share with no contents is listed only (4.5): the view shows its row with Look
    # and its observations, no desktop maps it, and nothing can be opened or taken from it.
    def listed_only_share?(resource)
      resource.is_a?(Hash) && resource['kind'] == 'file_share' && !resource_contents?(resource)
    end

    # [{ object:, room:, room_id:, path:, network: }] for every room object, in scenario
    # order, recursing into containers' contents. Nothing under a sign-in object is listed:
    # a sign-in PC's contents are its desktop, not objects in the room. NPCs' items are
    # not room objects.
    def room_objects(data)
      out = []
      rooms = data.is_a?(Hash) ? data['rooms'] : nil
      return out unless rooms.is_a?(Hash)

      walk = lambda do |list, room_id, room, path, container|
        next unless list.is_a?(Array)

        list.each_with_index do |obj, idx|
          next unless obj.is_a?(Hash)

          here = "#{path}[#{idx}]"
          out << { object: obj, room: room, room_id: room_id, path: here,
                   network: network_of(obj, room), container: container }
          walk.call(obj['contents'], room_id, room, "#{here}/contents", obj) unless sign_in_object?(obj)
        end
      end
      rooms.each do |room_id, room|
        next unless room.is_a?(Hash)

        walk.call(room['objects'], room_id, room, "rooms/#{room_id}/objects", nil)
      end
      out
    end

    # Every room object with networkJack: true, with its network (which may be nil: the
    # validator reports that; the server refuses to plant there).
    def jacks(data)
      room_objects(data).select { |entry| jack?(entry[:object]) }
    end

    # The sign-in objects on a network, sorted by id (3.4). Not scenario order: the
    # server stores scenario_data as jsonb, which keeps object keys sorted by length then
    # bytes, so the order rooms were written in is gone by the time the server reads them.
    # Sorting by id gives the server, the validator and the dungeon graph one order an
    # author can predict.
    def sign_in_objects_on(network_id, data)
      return [] unless present_string?(network_id)

      found = room_objects(data).select { |entry| sign_in_object?(entry[:object]) && entry[:network] == network_id }
      sort_by_id(found) { |entry| entry[:object]['id'] }
    end

    # [[resourceId, resource]] on a network, sorted by id as the sign-in objects are. A
    # resource with no network is never listed (3.4). A view lists hosts before resources.
    def resources_on(network_id, data)
      return [] unless present_string?(network_id)

      found = resources(data).select { |_id, resource| resource['network'] == network_id }.to_a
      sort_by_id(found, &:first)
    end

    # Sorted by the id the block returns, as a string; equal ids keep their order.
    def sort_by_id(list)
      list.each_with_index.sort_by { |item, idx| [yield(item).to_s, idx] }.map(&:first)
    end

    # Every definition of a rogue device (3.3): [{ item:, home:, path: }] where home is
    # 'room', 'container', 'start', 'npc' or 'grant'. Only items with an id count.
    def rogue_device_definitions(data)
      out = []
      return out unless data.is_a?(Hash)

      add = lambda do |item, home, path|
        out << { item: item, home: home, path: path } if rogue_device?(item) && present_string?(item['id'])
      end

      room_objects(data).each do |entry|
        add.call(entry[:object], entry[:container] ? 'container' : 'room', entry[:path])
      end

      start = data['startItemsInInventory']
      if start.is_a?(Array)
        start.each_with_index { |item, idx| add.call(item, 'start', "startItemsInInventory[#{idx}]") }
      end

      rooms = data['rooms'].is_a?(Hash) ? data['rooms'] : {}
      rooms.each do |room_id, room|
        next unless room.is_a?(Hash) && room['npcs'].is_a?(Array)

        room['npcs'].each_with_index do |npc, i|
          next unless npc.is_a?(Hash) && npc['itemsHeld'].is_a?(Array)

          npc['itemsHeld'].each_with_index do |item, j|
            add.call(item, 'npc', "rooms/#{room_id}/npcs[#{i}]/itemsHeld[#{j}]")
          end
        end
      end

      DeclaredGrants.for(data).each { |grant| add.call(grant['item'], 'grant', grant['path']) }
      out
    end

    # Links (slice 9.3b sub-slice K, docs/achitechture/ACCESS_MODEL_SLICE_9_3B_PLAN.md 5.1).
    # Two in-game networks joined by a link; a link is undirected. networkLinks is a list of
    # two-item lists of network ids; a malformed entry or one naming an undefined network is
    # dropped here (the validator reports it). Returns a list of [a, b] pairs.
    def network_links(data)
      list = data.is_a?(Hash) ? data['networkLinks'] : nil
      return [] unless list.is_a?(Array)

      nets = networks(data)
      list.filter_map do |entry|
        next unless entry.is_a?(Array) && entry.length == 2

        a, b = entry
        next unless present_string?(a) && present_string?(b) && a != b && nets.key?(a) && nets.key?(b)

        [a, b]
      end
    end

    # The networks directly joined to a network by a link (undirected), sorted by id.
    def linked_networks(data, network)
      return [] unless present_string?(network)

      out = []
      network_links(data).each do |a, b|
        out << b if a == network
        out << a if b == network
      end
      out.uniq.sort
    end

    # The cap on how many simple paths reach_paths returns (plan 5.1, open question 6): the
    # validator warns above it. A hard ceiling on the enumeration keeps a dense link graph
    # from a runaway walk on every GET /network.
    REACH_PATHS_CAP = 8
    REACH_PATHS_CEILING = 64

    # Every simple path of network ids from `from` to `to` over the link graph, shortest
    # first and, within one length, ordered by the id list, so the output is stable. Bounded
    # by REACH_PATHS_CEILING to cap the walk; the caller (reach_paths) applies the eight cap.
    def all_reach_paths(data, from, to)
      nets = networks(data)
      return [] unless present_string?(from) && present_string?(to) && nets.key?(from) && nets.key?(to)
      return [[from]] if from == to

      adj = Hash.new { |h, k| h[k] = [] }
      network_links(data).each do |a, b|
        adj[a] << b
        adj[b] << a
      end
      adj.each_value { |v| v.uniq!; v.sort! }

      found = []
      walk = lambda do |path|
        return if found.length >= REACH_PATHS_CEILING

        last = path.last
        if last == to
          found << path
          return
        end
        adj[last].each do |nb|
          next if path.include?(nb)

          walk.call(path + [nb])
        end
      end
      walk.call([from])
      found.sort_by { |p| [p.length, p] }
    end

    # The simple paths reach_paths exposes: all of them, shortest first, capped at eight.
    def reach_paths(data, from, to)
      all_reach_paths(data, from, to).first(REACH_PATHS_CAP)
    end

    # Every grant_foothold action the server can honour (slice 9.3b sub-slice I, 5.5).
    # Walks the scenario and keeps a grant_foothold only where DeclaredGrants.executed?
    # says the path is server-run (a timers entry's actions, an object's triggerOnInteract,
    # onInteract.actions, conditionalActions, or an onConfirm whose own path is server-run),
    # the same test the validator uses, so "declared" means one thing in both places. Each
    # entry: { pc:, shape: 'dropped' | 'session', needs_dropped:, needs_held:, name:, path: }.
    # Built beside the rogue-device walk, not inside DeclaredGrants.for (whose { path, item }
    # contract for give_item must stay untouched).
    def grant_foothold_actions(data)
      out = []
      return out unless data.is_a?(Hash)

      # Step 2b: walk the live scenario (AuthorNotes.each_live skips "_" notes and visits free
      # data in full), so a grant_foothold an author parked in a note never widens the server's
      # allow list, while a grant inside a minigame's action list (free data) is still honoured.
      AuthorNotes.each_live(data, ScenarioSchema.root) do |node, _snode, keys|
        next unless node.is_a?(Hash) && node['type'] == 'grant_foothold' && DeclaredGrants.executed?(keys)

        shape = node['needsSession'] ? 'session' : 'dropped'
        out << { pc: node['pc'].to_s, shape: shape, needs_dropped: node['needsDropped'],
                 needs_held: node['needsHeld'], name: node['name'], path: DeclaredGrants.path_string(keys) }
      end
      out
    end

    # How a station on station_network reaches a resource (4.2), as a list of routes, each a
    # list of condition globals: [[]] is one route with no conditions, [] is no route. A
    # resource with no network is reachable with no condition; one on the station's own
    # network is reached by the station network's own outage condition; one on another
    # network is reached over the links, each route the offWhen conditions of the networks on
    # one of its simple paths (the station's, every intermediate's and the resource's network,
    # not the resource's own offWhen). No path means no route. In sub-slice K no network
    # carries an outage (sub-slice O un-reserves it), so every route is empty; the shape is
    # ready for O. 9.2's NPC-work composer reads this as `routes`.
    def reach_conditions(data, station_network, resource)
      target = resource.is_a?(Hash) ? resource['network'] : nil
      return [[]] unless present_string?(target)
      return [] unless present_string?(station_network)

      paths = reach_paths(data, station_network, target)
      return [] if paths.empty?

      nets = networks(data)
      # Format 1 (step 8a): a route is a list of the outage conditions of the networks on its
      # path, each in the requireGlobal form the network's own offWhen carries. A bare name (every
      # corpus network) stays a String; the { name: value } form is kept whole, so a network that
      # is down under either form is down on a link route too, evaluated the same way as
      # network_up? (AccessWork.globals_hold?). A network with no outage contributes nothing.
      down_of = lambda do |net_id|
        net = nets[net_id]
        down = net.is_a?(Hash) ? net['offWhen'] : nil
        case down
        when String then down.strip.empty? ? nil : down
        when Hash then down.empty? ? nil : down
        end
      end
      paths.map { |path| path.map { |net_id| down_of.call(net_id) }.compact.uniq }
    end

    # Outages (slice 9.3b sub-slice O, docs/achitechture/ACCESS_MODEL_SLICE_9_3B_PLAN.md 5.2).
    # This is the single Ruby truthy source: AccessWork.truthy_global? delegates here,
    # and slice 9.2's npc-work.js `truthy` mirrors it on the client, so the server, the browser
    # and the validator decide an outage the same way. True unless the value is one of the
    # globals-relevant falsy forms: false, nil, 0, "" and a missing key (read as nil) are
    # falsy; everything else, the string "false" included, is truthy. 0.0 is falsy too, through
    # Ruby's 0.0 == 0 (and JS's 0.0 === 0), not a clause of its own. It is the globals-relevant
    # subset of JavaScript's rule: a scenario global is never NaN or undefined.
    def truthy?(value)
      !(value.nil? || value == false || value == 0 || value == '')
    end

    # Wi-Fi (slice 9.3b sub-slice W, docs/achitechture/ACCESS_MODEL_SLICE_9_3B_PLAN.md 5.3).
    # The { ssid, psk } block of a network, or nil. It lives on the network and never ships
    # to the browser; psk absent means an open network.
    def wifi_of(data, network_id)
      net = networks(data)[network_id]
      wifi = net.is_a?(Hash) ? net['wifi'] : nil
      wifi.is_a?(Hash) ? wifi : nil
    end

    # Every room object with wifiAp: true whose network defines a wifi block (5.3), as
    # room_objects entries. Several access points may serve one network.
    def wifi_aps(data)
      room_objects(data).select do |entry|
        obj = entry[:object]
        obj.is_a?(Hash) && obj['wifiAp'] == true && present_string?(entry[:network]) &&
          !wifi_of(data, entry[:network]).nil?
      end
    end

    # Ops core S1 (docs/achitechture/OPS_CORE_PLAN.md 5.1). Hosts, discovery and services.
    # SERVICES_PER_HOST is the schema's maxItems; services_of reads no more than that.
    SERVICES_PER_HOST = 8

    # { hostId => entry } for the top-level `hosts` map (hosts with no sign-in), only the
    # entries that are hashes. Notes (keys starting `_`) are not hosts.
    def hosts(data)
      map = data.is_a?(Hash) ? data['hosts'] : nil
      return {} unless map.is_a?(Hash)

      map.select { |id, entry| entry.is_a?(Hash) && !(id.is_a?(String) && id.start_with?('_')) }
    end

    # True when the network is a discovery network (`discovery: "scan"`); false for "open",
    # an absent key, any other value and an unknown network.
    def discovery?(data, network_id)
      net = networks(data)[network_id]
      net.is_a?(Hash) && net['discovery'] == 'scan'
    end

    # One record per host on a network, of either kind, sorted by id:
    # { id:, kind: 'pc' | 'device', object:, network:, services: }. A 'pc' is a sign-in
    # room object (object: the room object); a 'device' is a `hosts` entry (object: the
    # entry). A `hosts` entry whose network is not a `networks` key is left out. An id
    # held by both kinds (the validator refuses it) lists the sign-in object.
    def hosts_on(network_id, data)
      return [] unless present_string?(network_id) && networks(data).key?(network_id)

      out = sign_in_objects_on(network_id, data).map do |entry|
        obj = entry[:object]
        { id: obj['id'], kind: 'pc', object: obj, network: network_id, services: services_of(obj) }
      end
      taken = out.map { |rec| rec[:id] }
      hosts(data).each do |id, entry|
        next unless entry['network'] == network_id && !taken.include?(id)

        out << { id: id, kind: 'device', object: entry, network: network_id, services: services_of(entry) }
      end
      sort_by_id(out) { |rec| rec[:id] }
    end

    # The services a host declares, at most SERVICES_PER_HOST, malformed entries (not a hash)
    # skipped, never raised on. Takes a host record from hosts_on, a room object or a
    # `hosts` entry.
    #
    # H7b L1 (CONTRACT_LOOK.md): a `local: true` service is what the machine holds inside, found by
    # looking round from a session there. It is never listed, scanned or counted, so it is left out here
    # and every listing drops it with no change at its own site. local_services_of reads it.
    def services_of(host)
      declared_services(host).reject { |svc| local_service?(svc) }.first(SERVICES_PER_HOST)
    end

    # The local service of a sign-in host, as a list of at most one (the first declared). A host
    # that is not a sign-in object has none.
    def local_services_of(host)
      host = host[:object] if host.is_a?(Hash) && host.key?(:object)
      return [] unless sign_in_object?(host)

      declared_services(host).select { |svc| local_service?(svc) && present_string?(svc['name']) }.first(1)
    end

    def local_service?(svc)
      svc.is_a?(Hash) && svc['local'] == true
    end

    def declared_services(host)
      host = host[:object] if host.is_a?(Hash) && host.key?(:object)
      list = host.is_a?(Hash) ? host['services'] : nil
      return [] unless list.is_a?(Array)

      list.select { |svc| svc.is_a?(Hash) }
    end

    # H7b L1: every sign-in room object with a local service, whatever its network (it need not be on
    # one), as host records { id:, kind: 'pc', object:, network:, services: }, sorted by id. Only
    # sign-in objects find_login_pc can name (not inside a container).
    def local_hosts(data)
      found = room_objects(data).select do |entry|
        entry[:container].nil? && sign_in_object?(entry[:object]) && present_string?(entry[:object]['id']) &&
          local_services_of(entry[:object]).any?
      end
      sort_by_id(found) { |entry| entry[:object]['id'] }.map do |entry|
        obj = entry[:object]
        { id: obj['id'], kind: 'pc', object: obj, network: entry[:network], services: services_of(obj) }
      end
    end

    # H7b L1: the weaknesses of a host's local service (findings_of shape). Decoys are never read on a
    # local service (the validator refuses them).
    def local_findings_of(host_id, host)
      local_services_of(host).flat_map do |svc|
        findings_in(host_id, svc, 'weaknesses', 'weakness').map { |found| found.merge(local: true) }
      end
    end

    # H7b L1 looks: the vias a look is made by, and which vias find each card family.
    LOOK_VIAS = %w[sudo cron perms config].freeze
    # The most planted paths of one kind and system a mission sends (`look_paths`); local-look.js reads as many.
    LOOK_PATHS_MAX = 24
    LOOK_FOUND_BY = { 'sudo_rule' => %w[sudo], 'root_job' => %w[cron perms], 'service_perms' => %w[perms] }.freeze

    # The shape of a local weakness (its family, or `settings` for a settings-file mistake), or nil when
    # its family and foundBy do not go together: such a weakness is never shown or found.
    def look_shape(entry)
      return nil unless entry.is_a?(Hash) && LOOK_VIAS.include?(entry['foundBy'])
      return (entry['foundBy'] == 'config' ? 'settings' : nil) unless entry.key?('family')

      allowed = LOOK_FOUND_BY[entry['family']]
      allowed&.include?(entry['foundBy']) ? entry['family'] : nil
    end

    # The system a planted path belongs to, by how it is written: nil when it is neither.
    def look_path_system(path)
      return nil unless path.is_a?(String) && !path.empty? && path.length <= 200
      return 'linux' if path.start_with?('/')

      'windows' if path.match?(/\A[A-Za-z]:\\/)
    end

    # A planted service as `look_paths` sends it: its path, and its own name (what is typed after `sc qc`,
    # without a note such as "(runs as ...)") when that is a usable string.
    def look_service(path, name)
      name = name.sub(/\s+\(.*\z/m, '') if name.is_a?(String) && name.length <= 200
      usable = name.is_a?(String) && !name.empty? && name.length <= 200
      usable ? { 'path' => path, 'service' => name } : { 'path' => path }
    end

    # Every sign-in row of a mission with a planted look carries this (`lookPaths`), the same on each:
    # the paths of all planted files in the mission, by system and by what they are, so that the console
    # puts a harmless copy at each on every PC of that system and only a look tells a faulty PC from a
    # clean one. Paths and service names only: no rule, rights, password, file contents or PC. nil with no
    # planted look. { system => { 'tools' => [path], 'jobs' => [{ 'script', 'file'? }],
    #   'services' => [{ 'path', 'service'? }], 'settings' => [path] } }, each group sorted, empty groups and
    # systems left out. `limit` nil gives them all, for the validator's count.
    def look_paths(data, limit: LOOK_PATHS_MAX)
      out = Hash.new { |h, k| h[k] = Hash.new { |g, n| g[n] = [] } }
      local_hosts(data).each do |host|
        local_findings_of(host[:id], host).each do |found|
          entry = found[:entry]
          shape = look_shape(entry)
          look = entry['look'].is_a?(Hash) ? entry['look'] : {}
          case shape
          when 'sudo_rule'
            tool = look['rule'].is_a?(String) ? look['rule'][%r{(?:\A|[\s:,])(/[^\s,]+)}, 1] : nil
            out['linux']['tools'] << tool if look_path_system(tool) == 'linux'
          when 'root_job'
            system = look_path_system(look['script'])
            next unless system

            job = { 'script' => look['script'] }
            job['file'] = look['file'] if system == 'linux' && look_path_system(look['file']) == 'linux'
            out[system]['jobs'] << job
          when 'service_perms'
            system = look_path_system(look['path'])
            out[system]['services'] << look_service(look['path'], look['service']) if system
          when 'settings'
            system = look_path_system(look['file'])
            out[system]['settings'] << look['file'] if system
          end
        end
      end
      return nil if out.empty?

      out.keys.sort.to_h do |system|
        groups = out[system].keys.sort.to_h do |group|
          order = group == 'services' ? ->(item) { [item['path'], item['service'].to_s] } : :to_s.to_proc
          list = out[system][group].uniq.sort_by(&order)
          [group, limit ? list.first(limit) : list]
        end
        [system, groups]
      end
    end

    # Ops core S2 (OPS_CORE_PLAN.md 5.1). Weaknesses and decoys of services, at most
    # FINDINGS_PER_LIST of each kind per service (the schema's maxItems); a malformed entry
    # (not a hash, or with no usable id) is skipped, never raised on.
    FINDINGS_PER_LIST = 4

    # A finding id is built, never authored: three ids joined by dots.
    def finding_id(host_id, service_name, id)
      "#{host_id}.#{service_name}.#{id}"
    end

    # Every weakness of every service of every host, sorted by finding id, each
    # { finding_id:, host_id:, host: <hosts_on record>, service_name:, service:, kind: 'weakness', id:, entry: }.
    def weaknesses(data)
      service_findings(data, 'weaknesses', 'weakness')
    end

    # The same for decoys (kind: 'decoy').
    def decoys(data)
      service_findings(data, 'decoys', 'decoy')
    end

    # Every host record of every network, in network then id order.
    def hosts_on_all(data)
      networks(data).keys.flat_map { |net_id| hosts_on(net_id, data) }
    end

    # H7b L1: a local service's weaknesses are walked too (validators and server_evidence read them),
    # once each, whatever the host's network. A scenario with no local service reads as before.
    def service_findings(data, key, kind)
      out = []
      networks(data).each_key do |net_id|
        hosts_on(net_id, data).each do |rec|
          rec[:services].each do |svc|
            findings_in(rec[:id], svc, key, kind).each { |found| out << found.merge(host: rec) }
          end
        end
      end
      if key == 'weaknesses'
        seen = out.map { |rec| rec[:finding_id] }
        local_hosts(data).each do |rec|
          local_findings_of(rec[:id], rec).each do |found|
            next if seen.include?(found[:finding_id])

            seen << found[:finding_id]
            out << found.merge(host: rec)
          end
        end
      end
      out.sort_by { |rec| rec[:finding_id] }
    end

    # The weaknesses and decoys of one service of a host (by host id), together, sorted by finding id:
    # { finding_id:, host_id:, service_name:, service:, kind:, id:, entry: }. The one reader the
    # server's finding builder uses, so a decoy and a weakness are read the same way.
    def findings_of(host_id, service)
      # One record per finding id, a weakness before a decoy of the same id (sort_by is not stable), so
      # a scenario that was never validated still reads the same way every time.
      (findings_in(host_id, service, 'weaknesses', 'weakness') + findings_in(host_id, service, 'decoys', 'decoy'))
        .uniq { |rec| rec[:finding_id] }.sort_by { |rec| rec[:finding_id] }
    end

    def findings_in(host_id, svc, key, kind)
      return [] unless svc.is_a?(Hash) && present_string?(svc['name']) && svc[key].is_a?(Array)

      svc[key].select { |entry| entry.is_a?(Hash) && present_string?(entry['id']) }.first(FINDINGS_PER_LIST).map do |entry|
        { finding_id: finding_id(host_id, svc['name'], entry['id']), host_id: host_id,
          service_name: svc['name'], service: svc, kind: kind, id: entry['id'], entry: entry }
      end
    end

    # Ops core S3 (OPS_CORE_PLAN.md 4.3 and 5.1). The technique card registry and the cards that
    # carry its keys. A malformed entry is skipped, never raised on.

    # { techniqueId => entry } for the top-level `techniques` map: hashes only, `_` notes skipped.
    # An id the attack catalog lists (AttackNames) carries the catalog's name, summary and defence.
    def techniques(data)
      map = data.is_a?(Hash) ? data['techniques'] : nil
      return {} unless map.is_a?(Hash)

      map.each_with_object({}) do |(id, entry), out|
        next unless entry.is_a?(Hash) && !(id.is_a?(String) && id.start_with?('_'))

        out[id] = AttackNames.apply_technique(id, entry)
      end
    end

    # Heard-of techniques: the ids a browser may ask the names of (GET /network?heard=a,b).
    HEARD_ID = /\A[a-z0-9_]{1,64}\z/
    HEARD_MAX = 32

    # { id => { 'name', 'worksOn' => { 'class' } } } for the ids in `csv` that the registry knows.
    # Nothing else of an entry is sent, and nothing about an unknown id. `csv` is untrusted: anything
    # but a String gives {}, and only the first HEARD_MAX well-formed ids are looked at.
    def heard_techniques(data, csv)
      return {} unless csv.is_a?(String) && csv.valid_encoding?

      registry = techniques(data)
      csv.split(',').grep(HEARD_ID).uniq.first(HEARD_MAX).each_with_object({}) do |id, out|
        entry = registry[id]
        works = entry && entry['worksOn']
        next unless works.is_a?(Hash) && present_string?(entry['name']) && present_string?(works['class'])

        out[id] = { 'name' => entry['name'], 'worksOn' => { 'class' => works['class'] } }
      end
    end

    # Can this registry entry be used on this weakness of this service? `technique` is the entry
    # (with its `worksOn`), `service` the service hash, `weakness` the weakness hash. The class must
    # be equal; the product must equal the service's product when `worksOn` gives one; the service's
    # version must be in the `versions` list when it gives one. No version comparison.
    #
    # EH1 knack: a weakness (or decoy) may name one `family`; then the entry's `worksOn.families` must
    # list it. A weakness with no `family` key matches as before, whatever families a card lists. A
    # `family` key that is not a non-empty string matches no card (fail closed).
    def technique_matches?(technique, service, weakness)
      works = technique.is_a?(Hash) ? technique['worksOn'] : nil
      return false unless works.is_a?(Hash) && service.is_a?(Hash) && weakness.is_a?(Hash)
      return false unless present_string?(works['class']) && works['class'] == weakness['class']
      return false if weakness.key?('family') && !technique_families(technique).include?(weakness['family'])
      return false if works.key?('product') && works['product'] != service['product']
      return false if works.key?('versions') &&
                      !(works['versions'].is_a?(Array) && works['versions'].include?(service['version']))

      true
    end

    # EH1 knack: technique families. A family groups weaknesses of one class that need different cards
    # (two kinds of misconfiguration, say). These are known to every scenario; a scenario declares more
    # in the top-level `techniqueFamilies` map { familyId => plain name } (withheld from the bootstrap).
    # Their names and about-lines (finishing "It's for ...") are findings, so they are named as states,
    # and come from the attack catalog (config/break_escape/attack_names.json).
    BUILTIN_FAMILIES = %w[shared leftover pairing service_mode common_password sudo_rule root_job service_perms].freeze
    FAMILY_NAMES = AttackNames.family_names.slice(*BUILTIN_FAMILIES).freeze
    # What a technique of each built-in family is for, finishing "It's for ...". Sent only on a held card.
    FAMILY_ABOUTS = AttackNames.family_abouts.slice(*BUILTIN_FAMILIES).freeze
    FAMILIES_PER_TECHNIQUE = 4
    # How many different machines a technique must have worked on for its knack, when the scenario's
    # top-level `knackMachines` does not say (an integer from 1 to KNACK_MACHINES_MAX).
    KNACK_MACHINES_DEFAULT = 2
    KNACK_MACHINES_MAX = 8

    # The family ids a registry entry lists in `worksOn.families`: strings only, at most
    # FAMILIES_PER_TECHNIQUE, in authored order, no repeats. [] when it lists none.
    def technique_families(technique)
      works = technique.is_a?(Hash) ? technique['worksOn'] : nil
      list = works.is_a?(Hash) ? works['families'] : nil
      return [] unless list.is_a?(Array)

      list.select { |fam| present_string?(fam) }.uniq.first(FAMILIES_PER_TECHNIQUE)
    end

    # Whether the scenario opts in to the knack: it has `knackMachines` or `techniqueFamilies`, a card
    # lists `worksOn.families`, or a weakness or decoy names a `family`. Any other scenario sends no
    # knack fields and settles no finding for the player.
    def knack_scenario?(data)
      return false unless data.is_a?(Hash)
      return true if data.key?('knackMachines') || data.key?('techniqueFamilies')
      return true if techniques(data).each_value.any? { |tech| tech['worksOn'].is_a?(Hash) && tech['worksOn'].key?('families') }

      (weaknesses(data) + decoys(data)).any? { |rec| rec[:entry].key?('family') }
    end

    # { familyId => name }: the built-in families, then the scenario's declared ones (a declared id
    # with a non-empty string name). A declared entry is the name, or { name, about }. An id the attack
    # catalog lists keeps the catalog's name, so one family has one name in every scenario.
    def families(data)
      declared = data.is_a?(Hash) ? data['techniqueFamilies'] : nil
      out = FAMILY_NAMES.dup
      return out unless declared.is_a?(Hash)

      declared.each do |id, entry|
        name = entry.is_a?(Hash) ? entry['name'] : entry
        next unless present_string?(id) && !id.start_with?('_') && present_string?(name)

        out[id] = AttackNames.family(id)&.[]('name') || name
      end
      out
    end

    # { familyId => about }: the built-in ones, then the scenario's. A declared entry replaces a built-in
    # family whole, so a renamed family without its own `about` has none.
    def family_abouts(data)
      declared = data.is_a?(Hash) ? data['techniqueFamilies'] : nil
      out = FAMILY_ABOUTS.dup
      return out unless declared.is_a?(Hash)

      declared.each do |id, entry|
        next unless families(data).key?(id)

        out.delete(id)
        catalog = AttackNames.family(id)&.[]('about')
        if catalog
          out[id] = catalog
        elsif entry.is_a?(Hash) && present_string?(entry['about'])
          out[id] = entry['about']
        end
      end
      out
    end

    # The scenario's knack threshold: `knackMachines` when it is an integer from 1 to
    # KNACK_MACHINES_MAX, else the default.
    def knack_machines(data)
      value = data.is_a?(Hash) ? data['knackMachines'] : nil
      value.is_a?(Integer) && value.between?(1, KNACK_MACHINES_MAX) ? value : KNACK_MACHINES_DEFAULT
    end

    # Every item carrying `technique_card`, where an item can be: [{ item:, home:, path: }], home one
    # of 'room', 'container', 'start', 'npc', 'share', 'grant'. Found the way rogue_device_definitions
    # finds devices, plus a share's `contents`; a container item's own `contents` are walked too.
    # Items inside a sign-in PC's desktop are not listed (a card is a tray item, not a desktop file).
    def technique_items(data)
      out = []
      return out unless data.is_a?(Hash)

      add = lambda do |item, home, path|
        out << { item: item, home: home, path: path } if item.is_a?(Hash) && item.key?('technique_card')
      end
      walk = lambda do |list, home, path|
        next unless list.is_a?(Array)

        list.each_with_index do |item, idx|
          next unless item.is_a?(Hash)

          add.call(item, home, "#{path}[#{idx}]")
          walk.call(item['contents'], home, "#{path}[#{idx}]/contents")
        end
      end

      room_objects(data).each do |entry|
        add.call(entry[:object], entry[:container] ? 'container' : 'room', entry[:path])
      end
      walk.call(data['startItemsInInventory'], 'start', 'startItemsInInventory')
      rooms = data['rooms'].is_a?(Hash) ? data['rooms'] : {}
      rooms.each do |room_id, room|
        next unless room.is_a?(Hash) && room['npcs'].is_a?(Array)

        room['npcs'].each_with_index do |npc, i|
          walk.call(npc['itemsHeld'], 'npc', "rooms/#{room_id}/npcs[#{i}]/itemsHeld") if npc.is_a?(Hash)
        end
      end
      resources(data).each do |id, resource|
        walk.call(resource['contents'], 'share', "resources/#{id}/contents") if resource.is_a?(Hash)
      end
      DeclaredGrants.for(data).each { |grant| add.call(grant['item'], 'grant', grant['path']) }
      out
    end

    def present_string?(value)
      value.is_a?(String) && !value.strip.empty?
    end
  end
end
