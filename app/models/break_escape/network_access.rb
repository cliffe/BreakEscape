module BreakEscape
  # Networks for the player (docs/achitechture/ACCESS_MODEL_SLICE_9_3_PLAN.md, slice 9.3a):
  # footholds gained by planting a rogue device in a network jack, the link item that
  # stands for each, the network view, remote sign-in through a foothold, hosts with no
  # screen of their own, and file shares.
  #
  # The scenario-level rules (membership, jacks, hosts, resources, reach) are in
  # BreakEscape::NetworkModel, which the validator and the dungeon graph share. This
  # concern holds the player-side model code, so Game takes only small hooks.
  #
  # player_state keys (in Game::ACCESS_STATE_DEFAULTS):
  #   footholds        { footholdId => { 'via', 'network', 'source', 'device', 'seq' } }
  #   gainedFootholds  [jackId, ...], every jack a foothold was ever gained from
  module NetworkAccess
    extend ActiveSupport::Concern

    # A client or scenario value echoed in an answer is cut to this many characters,
    # ellipsis included.
    ECHO_MAX_CHARS = 40

    def self.echo_cut(value)
      text = value.to_s
      text.length > ECHO_MAX_CHARS ? "#{text[0, ECHO_MAX_CHARS - 1]}…" : text
    end

    # Top-level scenario keys the bootstrap never ships (section 6).
    WITHHELD_SCENARIO_KEYS = %w[networks networkLinks resources logSources hosts techniques helpdesks techniqueFamilies knackMachines].freeze
    # Fields deleted from every object the server sends: membership, and the jack's
    # link name and holder, which arrive on the link item (section 6).
    WITHHELD_OBJECT_FIELDS = %w[
      network
      linkName
      linkStoreIn
      services
      cachedAccounts
      sharedTile
    ].freeze

    def withhold_network_keys!(filtered)
      WITHHELD_SCENARIO_KEYS.each { |key| filtered.delete(key) }
      filtered
    end

    # Room data (section 6): each jack carries jackPlanted, true while the server holds a
    # foothold there, so the jack's look survives a reload.
    def attach_network_state!(objects)
      Array(objects).each do |obj|
        next unless obj.is_a?(Hash)

        obj['jackPlanted'] = network_footholds.key?(foothold_id_for(obj['id'])) if NetworkModel.jack?(obj)
        attach_network_state!(obj['contents']) if obj['contents'].is_a?(Array)
      end
    end

    # A jack's foothold id (4.1).
    def foothold_id_for(jack_id)
      "jack_#{jack_id}"
    end

    # The footholds held now. A game from before this slice has no key: read as none.
    def network_footholds
      held = player_state.is_a?(Hash) ? player_state['footholds'] : nil
      held.is_a?(Hash) ? held : {}
    end

    def gained_footholds
      list = player_state.is_a?(Hash) ? player_state['gainedFootholds'] : nil
      list.is_a?(Array) ? list : []
    end

    # Ids for items in a resource's contents (3.4): `<resourceId>_content_<n>`, nested
    # as Game#stamp_contents_ids! nests them. Called by stamp_scenario_object_ids!.
    def stamp_resource_content_ids!
      NetworkModel.resources(scenario_data).each do |resource_id, resource|
        next unless resource['contents'].is_a?(Array)

        resource['contents'].each_with_index do |item, i|
          next unless item.is_a?(Hash)

          item['id'] ||= "#{resource_id}_content_#{i}"
          stamp_contents_ids!(item)
        end
      end
    end

    # ==========================================
    # Jacks, devices and footholds (step 3; sections 4.1 and 5)
    # ==========================================

    JACK_NOT_FOUND = 'Jack not found'.freeze
    NO_DEVICE = 'You have nothing to plug into this port.'.freeze
    DEVICE_IN_USE = 'That device is already in use'.freeze
    # Default shown when a secured jack refuses an unknown device (section 5.4): names
    # the fix the lab's own text teaches, disabling unused ports. Overridden per jack by
    # portSecurityMessage.
    PORT_SECURITY_REFUSAL = 'This switch port only takes known machines. Unused ports like this one should be disabled.'.freeze

    # A room object found by id alone, as jacks and devices are named:
    # { object:, room_id:, room:, path: } with path the containers between the room and
    # the object. Nothing under a sign-in object is searched (its contents are a desktop).
    def network_room_object(object_id)
      return nil if object_id.blank? || !scenario_data.is_a?(Hash) || !scenario_data['rooms'].is_a?(Hash)

      scenario_data['rooms'].each do |room_id, room|
        next unless room.is_a?(Hash)

        found = network_object_in(room['objects'], object_id.to_s, [])
        return found.merge(room_id: room_id, room: room) if found
      end
      nil
    end

    # The jack with this id (a room object with networkJack: true on a network the
    # scenario defines) with its network, or nil.
    def find_jack(jack_id)
      info = network_room_object(jack_id)
      return nil unless info && NetworkModel.jack?(info[:object])

      network = NetworkModel.network_of(info[:object], info[:room])
      return nil unless network && NetworkModel.networks(scenario_data).key?(network)

      info.merge(network: network)
    end

    # The refusal text when a jack object has port security (section 5.4), or nil when it
    # does not. The authored portSecurityMessage wins; a default names the fix otherwise.
    def port_security_refusal(jack_object)
      return nil unless jack_object.is_a?(Hash) && jack_object['portSecurity']

      message = jack_object['portSecurityMessage']
      message.is_a?(String) && !message.strip.empty? ? message : PORT_SECURITY_REFUSAL
    end

    # "Object reachable" (section 5): a room object whose room is unlocked or never
    # locked, with every locked container above it unlocked. The server cannot see where
    # the player stands (main plan 4.2).
    def object_reachable?(info)
      return false unless info && info[:room_id]

      room = room_data(info[:room_id])
      room.is_a?(Hash) && (!room['locked'] || room_unlocked?(info[:room_id])) &&
        path_unlocked?(info[:path]) && panel_unlocked?(info, room)
    end

    # An object with revealOnGlobal whose global is not true on the server's copy of the
    # globals is hidden from the player (the client never shows it), so no plug-in reaches it.
    def hidden_until_reveal?(object)
      name = object.is_a?(Hash) ? object['revealOnGlobal'] : nil
      return false if name.blank?

      frustration_globals[name.to_s] != true
    end

    # A patch-panel port (panelOf) is reached only through its panel, so a locked panel gates
    # it like a locked container above it (Pentest B1). Any other object passes.
    def panel_unlocked?(info, room)
      panel_id = info[:object].is_a?(Hash) ? info[:object]['panelOf'] : nil
      return true if panel_id.blank?

      found = network_object_in(room['objects'], panel_id.to_s, [])
      found ? path_unlocked?(found[:path] + [found[:object]]) : false
    end

    # The first rogue device the server inventory holds, in scenario order, or the one
    # named by device_id with no fallback (section 5, "Rogue device held"). The flag is
    # read from the scenario definition, never from the stored inventory entry.
    # { definition:, entry: } or nil.
    def held_rogue_device(device_id = nil)
      inventory = Array(player_state['inventory']).select { |item| item.is_a?(Hash) }
      return nil if inventory.empty?

      seen = {}
      NetworkModel.rogue_device_definitions(scenario_data).each do |found|
        definition = found[:item]
        next if seen[definition['id']]

        seen[definition['id']] = true
        next if device_id.present? && definition['id'] != device_id.to_s

        # A forged clientAdded device must never pass for a plantable rogue device:
        # today held_in? blocks it only incidentally (its forced server id never
        # equals the definition id), which fails if a scenario defines a device with
        # no id. Guard explicitly on the marker (code review R2, m1).
        entry = inventory.find do |item|
          next false if ItemIdentity.client_forged?(item)

          ItemIdentity.held_in?(definition, [item])
        end
        return { definition: definition, entry: entry } if entry
      end
      nil
    end

    # Is this item a device planted in a jack right now (4.1)? Matched on identity
    # against the server's copy kept in each foothold.
    def planted_device?(item)
      return false unless item.is_a?(Hash)

      devices = network_footholds.values.filter_map { |foothold| foothold['device'] if foothold.is_a?(Hash) && foothold['device'].is_a?(Hash) }
      devices.any? && ItemIdentity.held_in?(item, devices)
    end

    # Room data never offers a planted device (4.1): not as a room object, not inside
    # an open container, not in an NPC's itemsHeld. Called by apply_room_state_changes!,
    # beside the rule for items in the inventory.
    def hide_planted_devices!(room)
      return if network_footholds.empty?

      strip = lambda do |list|
        next unless list.is_a?(Array)

        list.reject! { |obj| planted_device?(obj) }
        list.each { |obj| strip.call(obj['contents']) if obj.is_a?(Hash) }
      end
      strip.call(room['objects'])
      return unless room['npcs'].is_a?(Array)

      room['npcs'] = room['npcs'].map do |npc|
        next npc unless npc.is_a?(Hash) && npc['itemsHeld'].is_a?(Array) && npc['itemsHeld'].any? { |held| planted_device?(held) }

        # A copy: NPCs from npcs_added belong to player_state
        npc.merge('itemsHeld' => npc['itemsHeld'].reject { |held| planted_device?(held) })
      end
    end

    # The inventory part of a network route answer (sync deltas P2). touched_ids are the ids
    # the action added or removed. An id now present in the server inventory is returned in
    # `added` (through item_for_answer, so no saved_cards can ride an echo); an id now absent
    # is returned in `removed`. The same rule on every route and every retry reconciles the
    # tray exactly, and an id the player still holds a copy of is never named as removed.
    def network_inventory_delta(touched_ids)
      inv = Array(player_state['inventory'])
      added = []
      removed = []
      touched_ids.compact.map(&:to_s).uniq.each do |id|
        item = inv.find { |it| it.is_a?(Hash) && it['id'].to_s == id }
        if item
          added << item_for_answer(item)
        else
          removed << id
        end
      end
      { added: added, removed: removed }
    end

    # The inventory fields for a network answer: the `added`/`removed` delta for a request
    # that opted in with `delta: true`, or the whole-inventory echo otherwise (one release of
    # compatibility for an old open tab, 4.4). Merged into each route's success and already body.
    def inventory_answer_fields(delta, touched_ids)
      if delta
        network_inventory_delta(touched_ids)
      else
        { inventory: client_inventory }
      end
    end

    # POST /network/plant (section 5). Returns { status:, body: }.
    def plant_device!(jack_id, device_id = nil, delta: false)
      jack = find_jack(jack_id)
      return { status: :not_found, body: { success: false, error: JACK_NOT_FOUND } } unless jack
      # A port still hidden by its revealOnGlobal is refused exactly like an unreachable one.
      unless object_reachable?(jack) && !hidden_until_reveal?(jack[:object])
        return { status: :forbidden, body: { success: false, reason: 'unreachable', error: 'Jack not reachable' } }
      end

      # Port security (section 5.4): a secured jack takes the device in, refuses an
      # unknown machine, gives no foothold and leaves the device in the inventory. It
      # only refuses; a bypass is not part of this slice.
      if (refusal = port_security_refusal(jack[:object]))
        return { status: :unprocessable_entity, body: { success: false, reason: 'port_security', error: refusal } }
      end

      jack_id = jack[:object]['id'].to_s
      foothold_id = foothold_id_for(jack_id)
      if network_footholds.key?(foothold_id)
        stored = network_footholds[foothold_id]
        stored_device_id = stored.is_a?(Hash) && stored['device'].is_a?(Hash) ? stored['device']['id'] : nil
        touched = [link_item_id(foothold_id), stored_device_id]
        return { status: :ok, body: { success: true, already: true, first: false, foothold: foothold_for_client(foothold_id)
                                    }.merge(inventory_answer_fields(delta, touched)) }
      end

      device = held_rogue_device(device_id)
      return { status: :unprocessable_entity, body: { success: false, reason: 'no_device', error: NO_DEVICE } } unless device

      definition = device[:definition]
      copy = device[:entry].deep_dup
      record_collected_item!(device[:entry], create_state: true)
      player_state['inventory'] = Array(player_state['inventory']).reject do |item|
        item.is_a?(Hash) && ItemIdentity.held_in?(definition, [item])
      end
      hide_device_in_its_room!(definition)

      first = !gained_footholds.include?(jack_id)
      player_state['footholds'] = network_footholds
      seq = network_footholds.values.map { |f| f.is_a?(Hash) ? f['seq'].to_i : 0 }.max.to_i + 1
      player_state['footholds'][foothold_id] = {
        'via' => 'jack', 'network' => jack[:network], 'source' => jack_id, 'device' => copy, 'seq' => seq,
        'name' => jack[:object]['linkName'].presence ||
                  distinct_link_name(default_link_name(LINK_DEVICE_WORDS[copy.is_a?(Hash) ? 'drop_box' : 'jack'], room_display_name(jack[:room_id])),
                                     jack_id, link_peer_jacks(jack[:room_id]))
      }
      player_state['gainedFootholds'] = gained_footholds
      player_state['gainedFootholds'] << jack_id if first
      start_token_clocks!(foothold_id) # keyring K5 (plan 10)
      player_state['inventory'] << link_item_for(foothold_id)
      # A worn device planted in a jack comes off (Wearables)
      release_worn_unless_held!
      sync_held_item_globals!
      # Ops log L3: one row per plant (an already-planted jack returned above); the save below stores it
      write_log_row!('net_link_up', as: nil, where: { kind: 'jack', id: jack_id })
      save!

      touched = [link_item_id(foothold_id), copy['id']]
      { status: :ok, body: { success: true, foothold: foothold_for_client(foothold_id), first: first
                           }.merge(inventory_answer_fields(delta, touched)) }
    end

    # POST /network/unplug (section 5). Returns { status:, body: }.
    def unplug_device!(jack_id, delta: false)
      jack = find_jack(jack_id)
      return { status: :not_found, body: { success: false, error: JACK_NOT_FOUND } } unless jack

      foothold_id = foothold_id_for(jack[:object]['id'])
      unless network_footholds.key?(foothold_id)
        return { status: :unprocessable_entity, body: { success: false, reason: 'not_planted', error: 'Nothing is plugged in here' } }
      end
      unless object_reachable?(jack)
        return { status: :forbidden, body: { success: false, reason: 'unreachable', error: 'Jack not reachable' } }
      end

      player_state['footholds'] = network_footholds
      foothold = player_state['footholds'].delete(foothold_id)
      link_id = link_item_id(foothold_id)
      Array(player_state['inventory']).each { |item| record_collected_item!(item, create_state: true) if item.is_a?(Hash) && item['id'] == link_id }
      player_state['inventory'] = Array(player_state['inventory']).reject { |item| item.is_a?(Hash) && item['id'] == link_id }
      device = foothold.is_a?(Hash) ? foothold['device'] : nil
      if device.is_a?(Hash) && device.any? && !ItemIdentity.held_in?(device, player_state['inventory'])
        player_state['inventory'] << device
      end
      # Keyring K5 R2 t2: a token that had already run out ends as expired, so the answer names it
      # in tokenExpiredPcIds (the client says the token line, not the unplug line)
      ended = drop_expired_token_sessions! + end_sessions_through!(foothold_id)
      # Keyring K4 (plan 9): a `from` session carries no foothold, so the prune ends one whose
      # source (or the source's own route) went with the foothold, and the answer names it too
      ended += prune_unreachable_sessions!
      sync_held_item_globals!
      # Ops log L3: one row per unplug (a jack with nothing planted returned above); the save below stores it
      write_log_row!('net_link_down', as: nil, where: { kind: 'jack', id: jack[:object]['id'].to_s })
      save!

      device_id = device.is_a?(Hash) ? device['id'] : nil
      touched = [link_id, device_id]
      { status: :ok, body: with_token_expired_pc_ids({ success: true, endedPcIds: ended }.merge(inventory_answer_fields(delta, touched))) }
    end

    # ==========================================
    # Wi-Fi (slice 9.3b sub-slice W; sections 4.3 and 5.3)
    # ==========================================

    AP_NOT_FOUND = 'Access point not found'.freeze
    WRONG_WIFI_KEY = 'That key was not accepted'.freeze

    # A Wi-Fi foothold's id (5.3): one per network, so a second access point of a network
    # already joined is the same foothold.
    def wifi_foothold_id(network_id)
      "wifi_#{network_id}"
    end

    # The access point with this id: a room object with wifiAp: true on a network the
    # scenario defines with a wifi block, with its network and { ssid, psk }, or nil.
    def find_wifi_ap(ap_id)
      info = network_room_object(ap_id)
      return nil unless info && info[:object].is_a?(Hash) && info[:object]['wifiAp'] == true

      network = NetworkModel.network_of(info[:object], info[:room])
      return nil unless network && NetworkModel.networks(scenario_data).key?(network)

      wifi = NetworkModel.wifi_of(scenario_data, network)
      return nil unless wifi

      info.merge(network: network, wifi: wifi)
    end

    # POST /network/join (5.3, section 6). Returns { status:, body: }. The key is compared
    # on the server (an open network, psk absent, skips the check). A wrong key is never
    # counted. Joining a network already held answers already: true and still records the
    # access point in gainedFootholds.
    def join_network!(ap_id, key = nil, delta: false)
      ap = find_wifi_ap(ap_id)
      return { status: :not_found, body: { success: false, error: AP_NOT_FOUND } } unless ap
      unless object_reachable?(ap) && !hidden_until_reveal?(ap[:object])
        return { status: :forbidden, body: { success: false, reason: 'unreachable', error: 'Access point not reachable' } }
      end

      network_id = ap[:network]
      ap_object_id = ap[:object]['id'].to_s
      foothold_id = wifi_foothold_id(network_id)
      no_link = ap[:object]['wifiLinkItem'] == false
      if network_footholds.key?(foothold_id)
        record_gained_ap!(ap_object_id)
        touched = network_footholds[foothold_id].is_a?(Hash) && network_footholds[foothold_id]['wifiLinkItem'] == false ? [] : [link_item_id(foothold_id)]
        return { status: :ok, body: { success: true, already: true, first: false,
                                      foothold: foothold_for_client(foothold_id)
                                    }.merge(inventory_answer_fields(delta, touched)) }
      end

      psk = ap[:wifi]['psk']
      if NetworkModel.present_string?(psk) && !(key.is_a?(String) && key == psk)
        return { status: :unprocessable_entity, body: { success: false, reason: 'wrong_key', error: WRONG_WIFI_KEY } }
      end

      first = !gained_footholds.include?(ap_object_id)
      player_state['footholds'] = network_footholds
      seq = network_footholds.values.map { |f| f.is_a?(Hash) ? f['seq'].to_i : 0 }.max.to_i + 1
      net_name = network_name(network_id).presence || 'Wi-Fi'
      record = { 'via' => 'wifi', 'network' => network_id, 'source' => ap_object_id,
                 'name' => ap[:object]['linkName'].presence || default_link_name(LINK_DEVICE_WORDS['wifi'], net_name),
                 'seq' => seq }
      ap_sprite = ap[:object]['sprite']
      record['sprite'] = ap_sprite if ap_sprite.is_a?(String) && !ap_sprite.empty?
      record['wifiLinkItem'] = false if no_link # a venue network: no link item, no network view
      player_state['footholds'][foothold_id] = record
      player_state['gainedFootholds'] = gained_footholds
      player_state['gainedFootholds'] << ap_object_id if first
      start_token_clocks!(foothold_id) # keyring K5 (plan 10)
      unless no_link
        player_state['inventory'] = Array(player_state['inventory'])
        player_state['inventory'] << link_item_for(foothold_id)
      end
      sync_held_item_globals!
      # Ops log L3: one row per join (a network already held, or a wrong key, returned above)
      write_log_row!('net_wifi_join', as: nil, where: { kind: 'ap', id: ap_object_id })
      save!

      { status: :ok, body: { success: true, foothold: foothold_for_client(foothold_id), first: first
                           }.merge(inventory_answer_fields(delta, no_link ? [] : [link_item_id(foothold_id)])) }
    end

    # Add an access point id to gainedFootholds if absent, and save (5.3, N9): a task or
    # mapping on a second access point of a joined network still completes.
    def record_gained_ap!(ap_object_id)
      return if gained_footholds.include?(ap_object_id)

      player_state['gainedFootholds'] = gained_footholds
      player_state['gainedFootholds'] << ap_object_id
      save!
    end

    # Ends every session opened through this foothold (4.1, an unplug); returns their
    # PC ids. The caller saves.
    def end_sessions_through!(foothold_id)
      sessions = player_state['sessions'].is_a?(Hash) ? player_state['sessions'] : {}
      ended = sessions.select { |_pc_id, session| session.is_a?(Hash) && session['foothold'] == foothold_id }.keys
      player_state['sessions'] = sessions.except(*ended)
      ended
    end

    # ==========================================
    # Implants (sub-slice I; sections 4.5 and 5.5)
    # ==========================================

    IMPLANT_NO_ACTION = 'No such implant here'.freeze
    IMPLANT_NOT_READY = 'The device did not take.'.freeze
    # S5a: a session-shaped device needs someone signed in at the PC's own keyboard; a live
    # foothold, relay, `from` or technique session there is not at that console.
    IMPLANT_NEEDS_CONSOLE = 'Nobody is signed in at this keyboard.'.freeze
    # The server's copy of the client's USB refusal lines (pc-policy.js), so a blocked
    # implant shows the same authored line.
    USB_REFUSAL_LINES = { 'storage_blocked' => 'USB storage is disabled on this PC.',
                          'blocked' => 'USB devices are disabled on this PC.' }.freeze

    def implant_foothold_id_for(pc_id)
      "implant_#{pc_id}"
    end

    # The grow-only record of item ids the player has ever dropped (Game#add_item_to_room!),
    # the durable proof the dropped shape reads (5.5). Empty before this slice.
    def dropped_items
      list = player_state.is_a?(Hash) ? player_state['droppedItems'] : nil
      list.is_a?(Array) ? list : []
    end

    # The declared grant_foothold action for this PC and shape (5.5). The rule is one action
    # per [pc, shape]: the validator (validate_network.rb) errors on two grant_footholds that
    # share a PC and shape, so the spec, the validator and this selection all key on the pair.
    # `path` is still forwarded from the client (apply-actions passes action.path) and used only
    # as an extra tie-break if ever present; it is not load-bearing, because the validator never
    # lets two actions reach the same [pc, shape] for it to tell apart (review R1 server minor 1).
    def grant_foothold_action_for(pc_id, shape, path)
      NetworkModel.grant_foothold_actions(scenario_data).find do |a|
        a[:pc] == pc_id.to_s && a[:shape] == shape.to_s && (path.to_s.empty? || a[:path] == path.to_s)
      end
    end

    # A held inventory item named by needsHeld (its id, type or name), or nil. needsHeld should
    # name a device by its id when two held items share a type: id is matched first, so an
    # id-named needsHeld is unambiguous where a type-named one could pick either (review R1 nit 2).
    def inventory_item_matching(needs_held)
      needs = needs_held.to_s
      return nil if needs.empty?

      Array(player_state['inventory']).find do |item|
        next false if BreakEscape::ItemIdentity.client_forged?(item)

        item.is_a?(Hash) && [item['id'], item['type'], item['name']].compact.map(&:to_s).include?(needs)
      end
    end

    # POST /network/implant (5.5, section 6). shape is 'dropped' or 'session'; path picks the
    # action when a PC has several. Returns { status:, body: }. It gives a foothold on the PC's
    # own network and nothing else: no session, no desktop, no owner's access.
    def implant_foothold!(pc_id, shape, path, delta: false)
      pc_id = pc_id.to_s
      shape = shape.to_s
      action = grant_foothold_action_for(pc_id, shape, path)
      return implant_no_action unless action

      foothold_id = implant_foothold_id_for(pc_id)
      # Already held (before the preconditions, m2): a repeat answers already, never not_ready.
      # Name the device the first (successful) call consumed, from the stored foothold record, so
      # a retry after a lost response reconciles the tray exactly as the first success would have
      # (review R2 M1). The dropped shape stores no device, so consumedId is nil there.
      if network_footholds.key?(foothold_id)
        held = network_footholds[foothold_id]
        consumed = held.is_a?(Hash) && held['device'].is_a?(Hash) ? held['device']['id'] : nil
        return { status: :ok, body: { success: true, already: true, first: false, consumedId: consumed,
                                      foothold: foothold_for_client(foothold_id)
                                    }.merge(inventory_answer_fields(delta, [link_item_id(foothold_id), consumed])) }
      end

      info = find_login_pc(pc_id)
      return implant_no_action unless info

      network = object_network(info[:object])
      return implant_not_ready unless NetworkModel.present_string?(network)

      device_copy = nil
      if shape == 'session'
        session = access_sessions[pc_id]
        return implant_not_ready unless session.is_a?(Hash)
        # S5a: a live session that is not the keyboard's (a foothold, relay, `from` or technique
        # session) answers needs_console, only where a session is live (session_access not nil);
        # a locked or expired one keeps the quiet not_ready.
        return implant_needs_console if (session['foothold'].present? || remote_route_session?(session)) &&
                                        !session_access(pc_id).nil?
        # A non-foothold session only: a claim or a keyboard sign-in, never a live
        # remote-through-foothold session (testing via alone is wrong, 5.5).
        return implant_not_ready unless session['foothold'].blank?
        # Keyring K2 (plan 3.8): a relay or `from` session also has a blank foothold, but a
        # shared screen or a session opened from another desktop never takes a plant.
        return implant_not_ready if remote_route_session?(session)
        # A locked session still takes an implant, by design: a physical USB plant needs no unlocked screen and reads no account data (slice 6 Lock, integrator ruling).

        entry = inventory_item_matching(action[:needs_held])
        return implant_not_ready unless entry

        # The USB hook (5.5): the PC's policy must not refuse the device's usbClass. Reuses
        # AccessWork.plant_refused?, the table pc-policy.js uses, never a parallel method.
        # S5a: an unlocked admin session at this keyboard overrides the policy (keyboard_admin?).
        admin = keyboard_admin?(pc_id)
        if BreakEscape::AccessWork.plant_refused?(scenario_data, info[:object], entry, admin: admin)
          usb = BreakEscape::AccessWork.usb_policy_for(scenario_data, info[:object])
          message = USB_REFUSAL_LINES[usb] || USB_REFUSAL_LINES['blocked']
          return { status: :unprocessable_entity, body: { success: false, reason: 'usb_refused', error: message } }
        end

        if admin && BreakEscape::AccessWork.plant_refused?(scenario_data, info[:object], entry)
          write_log_row!('usb_install_overridden', as: ops_account_as(session['id']),
                                                   where: { kind: 'pc', id: pc_id.to_s },
                                                   detail: { 'device' => entry['usbClass'].to_s })
        end

        device_copy = entry.deep_dup
        record_collected_item!(entry, create_state: true)
        player_state['inventory'] = Array(player_state['inventory']).reject { |item| item.equal?(entry) }
      else # dropped
        return implant_not_ready unless dropped_items.include?(action[:needs_dropped].to_s)
      end

      first = !gained_footholds.include?(pc_id)
      # The dropped branch never normalised the inventory (the session branch did at its reject);
      # guard once here so the << below is safe on a nil/non-array inventory (review R1 nit 1).
      player_state['inventory'] = Array(player_state['inventory'])
      player_state['footholds'] = network_footholds
      seq = network_footholds.values.map { |f| f.is_a?(Hash) ? f['seq'].to_i : 0 }.max.to_i + 1
      record = { 'via' => 'implant', 'network' => network, 'source' => pc_id, 'seq' => seq,
                 'name' => implant_link_name(action, shape, info), 'sprite' => implant_sprite(device_copy, info[:object]) }
      record['device'] = device_copy if device_copy.is_a?(Hash)
      player_state['footholds'][foothold_id] = record
      player_state['gainedFootholds'] = gained_footholds
      player_state['gainedFootholds'] << pc_id if first
      start_token_clocks!(foothold_id) # keyring K5 (plan 10)
      player_state['inventory'] << link_item_for(foothold_id)
      sync_held_item_globals!
      save!

      # consumedId names the one tray device the session shape removed, so the client reconciles
      # only the ids that changed (review R1 client M1); the dropped shape consumes nothing.
      consumed_id = device_copy['id'] if device_copy.is_a?(Hash)
      { status: :ok, body: { success: true, consumedId: consumed_id, foothold: foothold_for_client(foothold_id), first: first
                           }.merge(inventory_answer_fields(delta, [link_item_id(foothold_id), consumed_id])) }
    end

    # Default link names (UX feedback round slice 1, o-link-names): one pattern for every
    # foothold kind, "<device>: <place>", written into the foothold record once at grant. The
    # place is the source object's room for a physical kind; a Wi-Fi link names its network,
    # since one network spans several rooms. An authored name wins: a jack's or a PC's
    # `linkName`, or a grant_foothold action's `name`. A record granted before this has no
    # stored name (a jack) or the old authored one (an implant) and keeps the name it had.
    LINK_DEVICE_WORDS = { 'drop_box' => 'Drop box', 'session' => 'Keystroke injector', 'dropped' => 'USB stick',
                          'jack' => 'Network jack', 'wifi' => 'Wi-Fi' }.freeze

    def default_link_name(device_word, place)
      place.present? ? "#{device_word}: #{place}" : device_word
    end

    # A room's player-facing name, as getRoomDisplayName (utils/room-display-name.js) gives it:
    # the door sign or room name, else the id with underscores as spaces, each word capitalised.
    def room_display_name(room_id)
      return nil if room_id.blank?

      room = scenario_data.is_a?(Hash) && scenario_data['rooms'].is_a?(Hash) ? scenario_data['rooms'][room_id.to_s] : nil
      named = room.is_a?(Hash) ? (room['door_sign'].presence || room['name'].presence) : nil
      return named if named.is_a?(String)

      room_id.to_s.tr('_', ' ').gsub(/\b\w/, &:upcase)
    end

    def implant_link_name(action, shape, info)
      authored = action[:name].presence || info[:object]['linkName'].presence
      return authored if authored.is_a?(String)

      word = LINK_DEVICE_WORDS[shape == 'dropped' ? 'dropped' : 'session']
      implantable = NetworkModel.grant_foothold_actions(scenario_data).select { |a| a[:shape] == shape }.map { |a| a[:pc] }
      distinct_link_name(default_link_name(word, room_display_name(info[:room_id])), info[:object]['id'],
                         room_objects_where(info[:room_id]) { |obj| implantable.include?(obj['id'].to_s) })
    end

    # Two footholds in one room would share a default name (code review R1 n5). The decision
    # rests on the scenario, never on what is held (code review R2 n1): when the source's room
    # has more than one source of that kind (`peers`, in scenario order), every one of them adds
    # its own name, "Drop box: Desks, Spare wall port", so a link reads the same however the
    # player replants. Two peers with one readable name are numbered by their scenario order.
    # An authored name never comes here.
    def distinct_link_name(name, source_id, peers)
      return name if peers.size <= 1

      source = peers.find { |obj| obj['id'].to_s == source_id.to_s }
      source_name = readable_object_name(source, source_id)
      named = source_name.present? ? "#{name}, #{source_name}" : name
      twins = peers.select { |obj| readable_object_name(obj, obj['id']) == source_name }
      index = twins.index { |obj| obj['id'].to_s == source_id.to_s }.to_i
      index.zero? ? named : "#{named} #{index + 1}"
    end

    # The jacks in a room that can hold a link (code review R3 m1): a port-security jack is
    # refused before any record is written, so it never needs telling apart. Port security is
    # scenario data, so the choice stays deterministic. A future port-security bypass should
    # count those jacks again.
    def link_peer_jacks(room_id)
      room_objects_where(room_id) { |obj| NetworkModel.jack?(obj) && port_security_refusal(obj).nil? }
    end

    # A room's objects (and their contents, as network_object_in walks them) that the block
    # picks, in scenario order.
    def room_objects_where(room_id, &pick)
      room = room_data(room_id)
      out = []
      collect_room_objects(room.is_a?(Hash) ? room['objects'] : nil, out, &pick)
      out
    end

    def collect_room_objects(list, out, &pick)
      return unless list.is_a?(Array)

      list.each do |obj|
        next unless obj.is_a?(Hash)

        out << obj if pick.call(obj)
        collect_room_objects(obj['contents'], out, &pick) unless NetworkModel.sign_in_object?(obj)
      end
    end

    # An object's player-facing name (code review R1 n4): its name, a PC's host label, else its
    # id with underscores as spaces and a capital first letter. Never the raw id.
    def readable_object_name(object, fallback_id)
      obj = object.is_a?(Hash) ? object : {}
      named = obj['name'].presence || obj['host'].presence
      return named if named.is_a?(String)

      text = fallback_id.to_s.tr('_', ' ').strip
      text.empty? ? nil : text.sub(/\A\w/, &:upcase)
    end

    def implant_no_action
      { status: :not_found, body: { success: false, reason: 'no_action', error: IMPLANT_NO_ACTION } }
    end

    def implant_needs_console
      { status: :unprocessable_entity, body: { success: false, reason: 'needs_console', error: IMPLANT_NEEDS_CONSOLE } }
    end

    def implant_not_ready
      { status: :unprocessable_entity, body: { success: false, reason: 'not_ready', error: IMPLANT_NOT_READY } }
    end

    # The sprite stored on an implant foothold: the device's own, else the PC's (5.3).
    def implant_sprite(device_copy, pc)
      (device_copy.is_a?(Hash) && (device_copy['sprite'].presence || device_copy['type'].presence)) ||
        (pc.is_a?(Hash) ? pc['sprite'] : nil)
    end

    # The link item for an implant foothold (5.3): its name and sprite from the foothold
    # record stored at implant time, its observations naming the PC.
    def implant_link_item(foothold_id, foothold)
      device = foothold['device'].is_a?(Hash) ? foothold['device'] : {}
      pc = find_login_pc(foothold['source'])&.dig(:object) || {}
      host = pc['host'].presence || pc['name'].presence || foothold['source'].to_s
      item = {
        'id' => link_item_id(foothold_id),
        'type' => 'network_link',
        'name' => foothold['name'].presence || "Implant: #{host}",
        'sprite' => foothold['sprite'].presence || device['sprite'].presence || device['type'],
        'takeable' => false,
        'footholdId' => foothold_id,
        'sourceId' => foothold['source'],
        'observations' => "Your implant on #{host}. Open it to see what it reaches."
      }
      item
    end

    def link_item_id(foothold_id)
      "netlink_#{foothold_id}"
    end

    # The link item for a held foothold, in exactly the shape of 4.1. An implant's source
    # is a PC, not a jack, so it builds from the name and sprite stored on the foothold
    # record at implant time (5.3). A Wi-Fi foothold (5.3) likewise reads its name and sprite
    # from the record written at join, so each handle survives a reload when the device or the
    # access point is no longer in hand, rather than re-deriving from a jack.
    def link_item_for(foothold_id)
      foothold = network_footholds[foothold_id] || {}
      return implant_link_item(foothold_id, foothold) if foothold['via'] == 'implant'
      return wifi_link_item_for(foothold_id, foothold) if foothold['via'] == 'wifi'

      device = foothold['device'].is_a?(Hash) ? foothold['device'] : {}
      jack = find_jack(foothold['source'])&.dig(:object) || {}
      device_name = device['name'].presence || 'Device'
      jack_name = jack['name'].presence || foothold['source'].to_s
      item = {
        'id' => link_item_id(foothold_id),
        'type' => 'network_link',
        # The name stored at plant (o-link-names); a jack planted before that derives it as it did
        'name' => foothold['name'].presence || jack['linkName'].presence || "#{device_name}: #{jack_name}",
        'sprite' => device['sprite'].presence || device['type'],
        'takeable' => false,
        'footholdId' => foothold_id,
        'sourceId' => foothold['source'],
        'observations' => "Your #{device_name} on #{jack_name}. Open it to see what it reaches."
      }
      item['storeIn'] = jack['linkStoreIn'] if jack['linkStoreIn'].is_a?(String) && !jack['linkStoreIn'].empty?
      item
    end

    # The link item for a Wi-Fi foothold (5.3): the name and sprite come from the foothold
    # record (stored at join), the observations name the network.
    def wifi_link_item_for(foothold_id, foothold)
      net_name = network_name(foothold['network']).presence || 'Wi-Fi'
      name = foothold['name'].presence || "Wi-Fi: #{net_name}"
      item = {
        'id' => link_item_id(foothold_id),
        'type' => 'network_link',
        'name' => name,
        'takeable' => false,
        'footholdId' => foothold_id,
        'sourceId' => foothold['source'],
        'observations' => "Your Wi-Fi link to #{net_name}. Open it to see what it reaches."
      }
      item['sprite'] = foothold['sprite'] if foothold['sprite'].is_a?(String) && !foothold['sprite'].empty?
      item
    end

    def network_name(network_id)
      NetworkModel.networks(scenario_data).dig(network_id, 'name')
    end

    # A held foothold as the bootstrap and the plant answer give it (section 6).
    def foothold_for_client(foothold_id)
      foothold = network_footholds[foothold_id] || {}
      link = link_item_for(foothold_id)
      out = { 'id' => foothold_id, 'via' => foothold['via'], 'name' => link['name'], 'itemId' => link['id'],
              'sourceId' => foothold['source'], 'network' => { 'id' => foothold['network'], 'name' => network_name(foothold['network']) } }
      # A foothold with no link item (a venue's Wi-Fi, wifiLinkItem: false) names no item id.
      if foothold['wifiLinkItem'] == false
        out.delete('itemId')
        out['wifiLinkItem'] = false
      end
      out
    end

    def held_foothold_ids
      network_footholds.sort_by { |_id, foothold| foothold.is_a?(Hash) ? foothold['seq'].to_i : 0 }.map(&:first)
    end

    # Every held foothold for GET /scenario: no hosts (section 6). Each also carries its link
    # item's sprite, observations and, when set, storeIn (none is secret), so a client that
    # lost the link item rebuilds the real one (restoreHandles, network-links.js).
    def footholds_for_client
      held_foothold_ids.map do |id|
        link = link_item_for(id)
        foothold_for_client(id).merge(link.slice('sprite', 'observations', 'storeIn'))
      end
    end

    # GET /network (sections 4.3, 5 and 6). Returns { status:, body: }.
    def network_view(foothold_id = nil)
      ids =
        if foothold_id.present?
          unless network_footholds.key?(foothold_id.to_s)
            return { status: :not_found, body: { error: "Foothold not found: #{foothold_id}" } }
          end

          [foothold_id.to_s]
        else
          held_foothold_ids
        end
      footholds = ids.map do |id|
        place = { 'source' => link_source_place(id) }
        # An implant on a switched-off PC (review R3 M1) is listed, marked not responding, and
        # reaches nothing: no rows of its own network, and only greyed blocks
        if implant_source_off?(id)
          source = find_login_pc(network_footholds[id]['source'])
          next foothold_for_client(id).merge(place).merge('responding' => false, 'sourceHost' => source ? host_label(source[:object]) : nil,
                                             'hosts' => [], 'networks' => network_blocks(id))
        end

        # A foothold whose own network is down (an outage, 5.2) lists none of its rows: they
        # would only be refused, and the hosts leave every view while the network is down
        own = network_footholds[id]['network']
        foothold_for_client(id).merge(place).merge('hosts' => network_up?(own) ? network_rows(own, id) : [],
                                      'networks' => network_blocks(id))
      end
      { status: :ok, body: { footholds: footholds } }
    end

    # The object a foothold was made at and its room, for the view's subtitle (UX feedback
    # round slice 1): { name:, room: }. Both are what the player saw in the world when they
    # planted, implanted or joined there, so neither is new information.
    def link_source_place(foothold_id)
      foothold = network_footholds[foothold_id.to_s]
      return nil unless foothold.is_a?(Hash)

      info = foothold['via'] == 'implant' ? find_login_pc(foothold['source']) : network_room_object(foothold['source'])
      return nil unless info && info[:object].is_a?(Hash)

      { 'name' => readable_object_name(info[:object], foothold['source']), 'room' => room_display_name(info[:room_id]) }
    end

    # The per-foothold network blocks (5.1): one `up` entry per network in player_reach (the
    # own network with via null, a pivot-reached network naming the host and session it is
    # reached through), and one greyed `down` entry per network the player holds a session on
    # through this foothold but cannot reach now (its hosts limited to the held-session rows).
    # A network the player neither reaches nor holds a session on is absent and unnamed. The
    # own network's rows also stay in the flat `hosts` array (9.3a); the block is additive.
    def network_blocks(foothold_id)
      own = network_footholds[foothold_id]['network']
      reach = player_reach(foothold_id)
      session_hosts = view_session_hosts
      # An up block is reached through a host that answers (review R2 m2): an off host relays
      # nothing, so it is never named there. A down block keeps naming it (the right hint).
      live_hosts = session_hosts.reject { |h| host_service_off?(h[:pc]) }
      blocks = reach.to_a.sort.map do |net|
        { 'id' => net, 'name' => network_name(net), 'via' => (net == own ? nil : via_for(net, live_hosts, reach, own)),
          'hosts' => network_rows(net, foothold_id), 'route' => 'up' }.merge(ops_block_fields(net))
      end
      blocks + down_blocks(foothold_id, reach, session_hosts)
    end

    # The greyed blocks (5.1): a network the player holds a session on, reached through this
    # foothold, that player_reach no longer includes. Its name is safe to show (the player
    # learned it by signing in there); its rows are only the held-session hosts. None appears
    # in sub-slice K (no outages), but O reuses this.
    def down_blocks(foothold_id, reach, session_hosts)
      structural = structural_reach(foothold_id)
      own = network_footholds[foothold_id]['network']
      nets = session_hosts.map { |h| h[:net] }.uniq.reject { |net| reach.include?(net) }
      nets.select { |net| structural.include?(net) }.sort.map do |net|
        # A down block advertises no action the server would refuse: no sign-in, no session
        # It names the account a session is kept for, as a powered-down row does (heldAs).
        rows = session_hosts.select { |h| h[:net] == net }.map do |h|
          full = host_row(h[:pc], foothold_id)
          held_as = full.dig('session', 'displayName') || full['heldAs']
          row = full.except('remoteSignIn', 'session', 'responding', 'heldAs')
          held_as.present? ? row.merge('heldAs' => held_as) : row
        end
        { 'id' => net, 'name' => network_name(net), 'via' => via_for(net, session_hosts, structural, own),
          'hosts' => rows, 'route' => 'down' }.merge(ops_block_fields(net, with_ops: false))
      end
    end

    # [{ pc_id:, pc:, host_id:, net:, seq: }] for every held session at a sign-in host, for
    # the view blocks. The `via` of a pivot-reached network names the bridging session. `seq`
    # is the session's position in the stored sessions hash, the primary tie-break for `via`
    # (5.1). The column is jsonb, which keeps object keys sorted by length then bytewise, so
    # after a save this is that order, not the order of sign-in; it is still deterministic.
    def view_session_hosts
      access_sessions.each_with_index.filter_map do |(pc_id, session), seq|
        next unless session.is_a?(Hash)
        # Keyring K2 (plan 3.8): a relay session is never a bridge or a down block
        next if relay_session?(session)
        # K5 (plan 10): nor is an expired token session
        next if credential_session_expired?(session)

        info = find_login_pc(pc_id)
        next unless info

        net = object_network(info[:object])
        net ? { pc_id: pc_id.to_s, pc: info[:object], host_id: info[:object]['id'], net: net, seq: seq } : nil
      end
    end

    # The bridging host a network is reached through (5.1): a held session at a host on a
    # network linked to it and itself reached; when several bridge, the one with the lowest
    # session seq, then by host id, so the label is deterministic (plan 5.1). nil when none
    # (the own network, via null). `displayName` is the bridging session's account.
    # Only a host nearer the plugged-in network `own` than `network` is counted: one that is
    # itself reached through `network` is never the way into it. This chooses the label only.
    def via_for(network, session_hosts, reach, own)
      linked = NetworkModel.linked_networks(scenario_data, network)
      candidates = session_hosts.select { |h| linked.include?(h[:net]) && reach.include?(h[:net]) }
      steps = network_steps(own, session_hosts, reach)
      candidates.select! { |h| steps[h[:net]] && steps[h[:net]] < steps[network] } if steps[network]
      return nil if candidates.empty?

      best = candidates.min_by { |h| [h[:seq].to_i, h[:host_id].to_s] }
      via = { 'hostId' => best[:host_id], 'host' => host_label(best[:pc]) }
      session = access_sessions[best[:host_id].to_s]
      npc = session.is_a?(Hash) ? scenario_room_npc(session['id']) : nil
      via['displayName'] = npc['displayName'] || npc['id'] if npc
      # UI slice 6: the network view draws structural_reach, so a locked pivot still names the
      # bridge; mark it locked so the label does not read as a live route (the access walk has
      # already dropped it, so nothing on the far network opens without the password).
      via['locked'] = true if session_locked?(session)
      via
    end

    # How many pivots each reached network is from `own`: a link is crossed only from a network
    # with a held session host on it.
    def network_steps(own, session_hosts, reach)
      held = session_hosts.to_set { |h| h[:net] }
      steps = { own => 0 }
      queue = [own]
      queue.each do |net|
        next unless held.include?(net)

        NetworkModel.linked_networks(scenario_data, net).each do |other|
          next if steps.key?(other) || !reach.include?(other)

          steps[other] = steps[net] + 1
          queue << other
        end
      end
      steps
    end

    # The rows of a network's view: each sign-in host, then each resource, each sorted by id.
    # foothold_id: the foothold the view is built for. Optional, unused for now (S3 reads it).
    def network_rows(network_id, foothold_id = nil)
      # An unswept discovery network lists only the PCs the player holds a session on (5.2): the
      # rest is told by the sweep. Sign-in itself is not gated by this.
      return ops_held_session_rows(network_id, foothold_id) unless ops_network_listing?(network_id)

      hosts = NetworkModel.sign_in_objects_on(network_id, scenario_data).map { |entry| host_row(entry[:object], foothold_id) }
      hosts += ops_device_rows(network_id)
      # A resource whose own offWhen holds is withheld while down (5.2), as a resource on a
      # down network is: its row leaves the view until the global clears.
      resources = NetworkModel.resources_on(network_id, scenario_data).reject { |_id, resource| resource_down?(resource) }
      hosts + resources.map { |id, resource| resource_row(id, resource) }
    end

    # A sign-in PC's label on the network (3.2).
    def host_label(pc)
      pc['host'].presence || pc['name']
    end

    # The PC's policy turns remote sign-in off (3.4).
    def remote_blocked?(pc)
      effective_policy(pc)['remote'] == 'blocked'
    end

    # The default remote sign-in screen when a policy names no remoteScreen (credential
    # keyring D1 (a)): the PC's own account tiles are shown over the network.
    DEFAULT_REMOTE_SCREEN = 'tiles'.freeze

    # The policy's remoteScreen (credential keyring K0, section 5.1): "tiles" shows the PC's
    # own account tiles over the network (by its loginPicker), "typed" shows none of the PC's
    # accounts until a password is right, as Network Level Authentication does. Default
    # "tiles" (D1 (a)). Never affects the keyboard screen; a headless host shows no PC tiles
    # under either value.
    def remote_screen(pc)
      value = effective_policy(pc)['remoteScreen']
      %w[tiles typed].include?(value) ? value : DEFAULT_REMOTE_SCREEN
    end

    # The remote sign-in screen's account tiles (credential keyring K0, section 5.1): a GET
    # /login_accounts request that carries a foothold is judged as if the player stood at the
    # PC, reached through the foothold, and never gets the sticky note. Returns { status:, body: }.
    #
    # The player's own captured sign-ins come from GET /capture_secrets, not from here: this
    # answer holds only the PC's own tiles, so it names no password, note or capture state.
    def remote_login_accounts(info, foothold)
      pc = info[:object]
      # 1. A foothold that is not a short id string never falls through to the keyboard branch.
      unless foothold.is_a?(String) && !foothold.empty? && foothold.length <= 64
        return { status: :bad_request, body: { error: 'Invalid foothold' } }
      end
      # 2. The foothold must be held and reach the host (host_reachable_through? reads
      #    network_footholds and the player's reach).
      unless host_reachable_through?(foothold, pc)
        return { status: :forbidden, body: { error: "PC not reachable: #{pc['id']}" } }
      end
      # 3. The PC's policy turns remote sign-in off.
      return { status: :unprocessable_entity, body: { remoteBlocked: true } } if remote_blocked?(pc)
      # 4. The host's own office-life service is off.
      if host_service_off?(pc)
        return { status: :forbidden, body: { error: PC_NOT_RESPONDING_MESSAGE, reason: 'not_responding' } }
      end

      remote_login_tiles_answer(pc)
    end

    # Keyring K4 (plan 9): the remote sign-in screen reached from a desktop the player holds
    # (GET /login_accounts with from=), judged by the `from` route's source and reach checks and
    # never given the sticky note. The controller has already refused it outside a scenario that
    # declares credentials. Returns { status:, body: }.
    def from_login_accounts(info, source_id)
      pc = info[:object]
      return { status: :bad_request, body: { error: 'Invalid from' } } unless valid_from_param?(source_id)
      return { status: :forbidden, body: { error: "PC not reachable: #{pc['id']}" } } if from_route_refusal(source_id, pc)
      return { status: :unprocessable_entity, body: { remoteBlocked: true } } if remote_blocked?(pc)
      if host_service_off?(pc)
        return { status: :forbidden, body: { error: PC_NOT_RESPONDING_MESSAGE, reason: 'not_responding' } }
      end

      remote_login_tiles_answer(pc)
    end

    # The remote sign-in screen's 200 answer (K0 and K4): the PC's own tiles only.
    def remote_login_tiles_answer(pc)
      headless = NetworkModel.headless?(pc)
      picker = pc.key?('loginPicker') ? pc['loginPicker'] : 'accounts'
      screen = remote_screen(pc)
      # Tiles only under "tiles" and never for a headless host; "typed" and a headless host
      # answer 200 with an empty list, never 403.
      tiles = (!headless && screen == 'tiles') ? login_account_tiles(pc) : []
      body = {
        pc_id: pc['id'],
        host: host_label(pc),
        headless: headless,
        loginPicker: picker,
        remoteScreen: screen,
        loginAccounts: tiles
      }
      # S5c: the PC's domain, so a remote sign-in screen can show it as the keyboard one does.
      body[:domain] = pc['domain'] if pc['domain'].is_a?(String) && !pc['domain'].empty?
      { status: :ok, body: body }
    end

    # A sign-in host whose own office-life service is off (9.3b plan 5.2): its
    # object-level `offWhen` (9.2's field) holds on the server's copy of the globals, read the way
    # the NPC frustration path reads them. Its row answers "not responding", and a remote
    # sign-in, a remote desktop and a scoped request under a remote session there are refused
    # 403 not_responding. Off is off at its own keyboard too (user decision q72): a walk-up
    # sign-in, a claim, the keyboard desktop and the shares mapped there are refused 403 off,
    # "This PC is off." A session already held there, remote or local, is kept, as one over a
    # down route is, and works again when the PC is back on.
    #
    # Like an outage (network_up?), this is a soft gate, not a security boundary: the global is
    # client-synced. Clearing it only lets the player use a PC they could already reach.
    # `globals` lets a caller that asks for many hosts build the merged globals once.
    def host_service_off?(pc, globals = nil)
      cond = BreakEscape::AccessWork.object_off_when(pc)
      return false if cond.nil? || cond == false || cond == ''

      BreakEscape::AccessWork.globals_hold?(cond, globals || frustration_globals)
    end

    # An implant foothold (`via: "implant"`) is software running on its source PC, so while that
    # PC's own service is off the foothold reaches nothing (review R3 M1): the outage walk
    # returns no networks, the view marks it not responding, and a remote sign-in, a share or
    # a session through it is refused. structural_reach ignores this, so nothing is pruned and
    # the foothold works again, with no new implant, when the PC is back on.
    def implant_source_off?(foothold_id, globals = nil)
      foothold = network_footholds[foothold_id.to_s]
      return false unless foothold.is_a?(Hash) && foothold['via'] == 'implant'

      info = find_login_pc(foothold['source'])
      info ? host_service_off?(info[:object], globals) : false
    end

    PC_OFF_MESSAGE = 'This PC is off.'.freeze
    PC_NOT_RESPONDING_MESSAGE = 'PC not responding'.freeze

    # Why a desktop request is refused (render_login_desktop's 403 reason), or nil when it is
    # allowed. 'not_responding': through a foothold that reaches the host, whose own service is
    # off. 'off': at the keyboard of a reachable PC that is off (q72). Else 'unreachable'. The
    # power state is told only where the PC itself could be reached.
    #
    # Keyring K2 (plan 3.8): route is { foothold: } | { from: } | { relay: true } | nil (a bare
    # foothold id is still read as { foothold: }). A relay request whose record carries `relay`
    # answers not_responding when the PC is off; every other route refusal is unreachable.
    def desktop_refusal(info, route)
      route = desktop_route(route)
      return nil if desktop_request_allowed?(info, route)

      pc = info[:object]
      # Keyring K5 (plan 10): the client maps this to "{label} has expired."
      return 'expired' if credential_session_expired?(access_sessions[pc['id'].to_s])

      foothold_id = route && route[:foothold]
      if route && route[:relay]
        session = access_sessions[pc['id'].to_s]
        return 'not_responding' if relay_session?(session) && host_service_off?(pc)
      elsif route && route[:from]
        # K4: not_responding only when the record carries this route, the route to the target
        # holds and only the target itself is off; no_session when this route holds none; every other
        # `from` refusal is unreachable
        session = access_sessions[pc['id'].to_s]
        # No session by this route (none held, or held by another route): the client's copy is
        # stale, so say so and it drops it (K4 R2 m4)
        return 'no_session' unless session.is_a?(Hash) && session['from'].to_s == route[:from]
        if credentials_declared? && from_route_refusal(route[:from], pc).nil? && !remote_blocked?(pc) && host_service_off?(pc)
          return 'not_responding'
        end
      elsif foothold_id.present?
        if host_reachable_through?(foothold_id, pc) && host_service_off?(pc) &&
           (!remote_blocked?(pc) || technique_session_through?(access_sessions[pc['id'].to_s], foothold_id))
          return 'not_responding'
        end
      elsif login_pc_reachable?(info) && !NetworkModel.headless?(pc) && host_service_off?(pc)
        return 'off'
      end
      'unreachable'
    end

    # NetworkModel.look_paths of this mission, worked out once per scenario.
    def ops_look_paths
      data = scenario_data
      @ops_look_paths = [data.object_id, NetworkModel.look_paths(data)] unless @ops_look_paths&.first == data.object_id
      @ops_look_paths.last
    end

    # foothold_id: the foothold of the view being built; a technique session through it is listed on a
    # host that blocks remote sign-in too (plan 5.4, `openHere`).
    def host_row(pc, foothold_id = nil)
      row = { 'id' => pc['id'], 'kind' => 'pc', 'name' => pc['name'], 'host' => host_label(pc),
              'sprite' => pc['sprite'].presence || 'pc_desktop', 'headless' => NetworkModel.headless?(pc) }
      kind = NetworkModel.machine_kind(pc)
      row['machineKind'] = kind if kind
      system = NetworkModel.system_of(pc)
      row['system'] = system if system
      # Looking round: the planted paths of the whole mission, the same on every sign-in row
      paths = ops_look_paths
      row['lookPaths'] = paths if paths
      # Discovery's fields (address by the host's own network; scanned and services once scanned)
      ops_add_host_fields!(row, pc['id'], object_network(pc), NetworkModel.services_of(pc))
      # H7b L1: the player's findings on the PC's local service, only when any are held
      local = ops_local_finding_rows(pc['id'].to_s)
      row['localFindings'] = local if local.any?
      remote = !remote_blocked?(pc)
      session = access_sessions[pc['id'].to_s]
      open_here = !remote && technique_session_through?(session, foothold_id)
      held = nil
      # A claimed session is physical and not offered over the network (4.3); a relay session
      # is the holder's shared screen and never listed either (keyring K2, plan 3.8)
      if (remote || open_here) && session.is_a?(Hash) && session['via'] != 'claim' && !relay_session?(session) &&
         !credential_session_expired?(session) # K5 (plan 10)
        npc = scenario_room_npc(session['id'])
        if npc && self.class.account_holder?(npc)
          held = { 'username' => npc['creds']['username'], 'displayName' => npc['displayName'] || npc['id'],
                   'via' => session['via'].to_s,
                   'remote' => session['foothold'].present? || session['from'].present? || session['phish'].present? }
          # A landed attachment took it: the row says so ("Opened from your email")
          held['phish'] = true if session['via'] == 'technique' && session['phish'].present?
          # K4: a `from` session opens by that route
          held['route'] = { 'from' => session['from'] } if session['from'].present?
          # UI slice 6: a locked session is still held but refused until the password is
          # entered again; the view marks it Locked rather than offering Open.
          held['locked'] = true if session_locked?(session)
          held['access'] = 'admin' if client_access_level(pc['id']) == 'admin'
          held['openHere'] = true if open_here
          # The finding whose attack opened this session, so the view credits only that one
          held['finding'] = session['technique'] if session['via'] == 'technique'
        end
      end
      # A host whose service is off offers nothing: no sign-in and no session to open (5.2).
      # A session held there is kept, so the row names it (heldAs) rather than drop it silently.
      if host_service_off?(pc)
        row['responding'] = false
        row['heldAs'] = held['displayName'] if held
        return row
      end

      row['remoteSignIn'] = remote
      row['session'] = held if held
      row
    end

    def resource_row(resource_id, resource)
      row = { 'id' => resource_id, 'kind' => resource['kind'], 'name' => resource['name'], 'host' => resource['host'],
              'open' => resource['access'].nil? }
      # The client keys on 'listed', never on whether observations came with the row
      row['listed'] = true if NetworkModel.listed_only_share?(resource)
      row['observations'] = resource['observations'] if !NetworkModel.resource_contents?(resource) && resource['observations'].present?
      row
    end

    # ==========================================
    # Remote sign-in, headless hosts and shares (step 4; sections 4.4, 4.5 and 5)
    # ==========================================

    REMOTE_BLOCKED = 'Remote sign-in is turned off on this PC'.freeze

    # Does the scenario define any network? Without one there are no footholds, no
    # remote sign-in and nothing to map.
    def network_scenario?
      NetworkModel.networks(scenario_data).any?
    end

    # The network a sign-in object (or any room object) is on, read from the scenario's
    # own definition and its room (3.2), or nil.
    def object_network(obj)
      info = obj.is_a?(Hash) ? network_room_object(obj['id']) : nil
      info ? NetworkModel.network_of(info[:object], info[:room]) : nil
    end

    # ==========================================
    # Links and the pivot (slice 9.3b sub-slice K; sections 4.1 and 5.1)
    # ==========================================

    # Is a network's route up now (5.1, 5.2)? A network with no offWhen is always up.
    # Otherwise the network is down while its offWhen condition holds (AccessWork.globals_hold?,
    # the requireGlobal form; a bare name keeps the old downIf meaning).
    # The global is read from server state (player_state, falling back to the scenario's
    # declared default), never from a parameter in this access call, so the server decides the
    # route from its own view rather than from a value the request carries.
    #
    # The outage global is itself client-published: plan 5.2 has the browser sync it, so a
    # tampered client CAN clear it (merge_global_variables! does not protect it, by design).
    # An outage alone is therefore not a security boundary, only a soft gate. Clearing it buys
    # nothing a boundary would stop: a down-by-default network nobody has reached stays absent
    # and unnamed because reach still needs a server-held foothold or session, and a host
    # brought back into reach still demands its own password or ACL. validate_network.rb warns
    # that a secret which must not be read early needs an account-gated share or a session, not
    # an outage. network_outages_test's N5 cases drive the hostile sync and prove this.
    def network_up?(network_id)
      return true unless NetworkModel.present_string?(network_id)

      net = NetworkModel.networks(scenario_data)[network_id]
      cond = net.is_a?(Hash) ? net['offWhen'] : nil
      return true unless BreakEscape::AccessWork.off_when_present?(cond)

      !BreakEscape::AccessWork.globals_hold?(cond, frustration_globals)
    end

    # A resource whose own offWhen holds (5.2, the player side of 9.2's resource outage):
    # its own service is off, so it is withheld from the view and never served, exactly as a
    # resource on a down network is. A resource with no offWhen is never down. 9.2 owns the NPC
    # side of a resource outage; this reads the same field (format 1: offWhen, was downIf) for the
    # player, in the requireGlobal form through the shared AccessWork helper.
    def resource_down?(resource)
      cond = resource.is_a?(Hash) ? resource['offWhen'] : nil
      return false unless BreakEscape::AccessWork.off_when_present?(cond)

      BreakEscape::AccessWork.globals_hold?(cond, frustration_globals)
    end

    # The scoped-request route test (5.2), judged from the server's own session record, never
    # a client-sent foothold. A scoped request (a folder under a desktop, an inventory add, an
    # unlock) under a remote session (its sessions[pc] carries a foothold) is allowed only
    # while that PC is in the player_reach of that foothold, so a lost pivot or an outage over
    # the route is caught though the session record survives. A local session (blank foothold:
    # a local sign-in, a claim, or a remote session settled at the keyboard) is judged as 9.3a
    # did, except that a PC whose own service is off (5.2, q72) refuses every session's scoped
    # requests, local ones included: off is off at the keyboard too.
    #
    # Keyring K4 (plan 3.8): `visited` holds the PC ids already judged on this `from` walk, so
    # two sessions that name each other answer false instead of recursing.
    def session_route_up?(pc_id, visited = Set.new)
      session = access_sessions[pc_id.to_s]
      return true unless session.is_a?(Hash)
      # Keyring K5 (plan 10): an expired token session is down
      return false if credential_session_expired?(session)

      info = find_login_pc(pc_id)
      return false if info && host_service_off?(info[:object])

      # Keyring K2 (plan 3.8): a relay session is up while its invite has not ended (and the
      # PC is on, above). It has no foothold, so it must be judged before the blank return.
      return !ended_credential?(session['credential']) if relay_session?(session)
      # K4: a `from` session is up while its source check holds (target power is above)
      if session.key?('from')
        return false unless info && credentials_declared?

        return from_route_refusal(session['from'], info[:object], visited | [pc_id.to_s]).nil?
      end

      fid = session['foothold']
      return true if fid.blank?
      return false unless network_footholds.key?(fid.to_s)

      net = info ? object_network(info[:object]) : nil
      # A deliberate deny when the PC cannot be resolved (info nil) or has no network (net nil):
      # a session whose host the server can no longer place is treated as off-route rather than
      # trusted. This is the safe default; a future change that makes a legitimately reachable
      # remote PC momentarily unresolvable would silently deny a held session here, so the
      # happy path (a present, reachable PC passing) is covered by a test in network_outages_test.
      !net.nil? && player_reach(fid.to_s).include?(net)
    end

    # What a foothold could reach if nothing were down (5.1): start from the foothold's own
    # network and, repeatedly, from every network already reached on which the player holds
    # a session at a sign-in host, add that network's linked networks, to a fixpoint. A bare
    # foothold with no session reaches only its own network. Outages are ignored.
    def structural_reach(foothold_id)
      reach_walk(foothold_id, ignore_outages: true)
    end

    # The same walk with outages applied (5.1): the own network only when up, and a link is
    # crossed only into an up network, from a session on a network that is itself up. This is
    # the access reach. In K it equals structural_reach (network_up? is always true).
    def player_reach(foothold_id)
      reach_walk(foothold_id, ignore_outages: false)
    end

    # Memoised per game object on what the walk reads (review O R2 nit 2): the foothold record,
    # the held session keys and every network's offWhen value. A scoped request asks once per held
    # session (session_admits?'s profile scope), so repeat asks in one request reuse the walk; any
    # change to the inputs (a sign-in, an unplug, an outage global) misses the cache. A copy is
    # returned so a caller that changes the set cannot alter the cached one.
    def reach_walk(foothold_id, ignore_outages:)
      key = reach_cache_key(foothold_id, ignore_outages)
      @reach_cache = {} if !defined?(@reach_cache) || @reach_cache.nil? || @reach_cache.size > 64
      (@reach_cache[key] ||= reach_walk_uncached(foothold_id, ignore_outages: ignore_outages).freeze).dup
    end

    def reach_cache_key(foothold_id, ignore_outages)
      fid = foothold_id.to_s
      outages = ignore_outages ? nil : NetworkModel.networks(scenario_data).keys.map { |id| [id, network_up?(id)] }
      # The off state of each session host, which the outage walk reads (5.2)
      # (the merged globals are built once for them all, review R2 nit 2)
      unless ignore_outages
        globals = frustration_globals
        hosts_off = access_sessions.keys.map(&:to_s).sort.map { |id| (info = find_login_pc(id)) ? host_service_off?(info[:object], globals) : nil }
        # and the power of an implant's source PC (review R3 M1)
        source_off = implant_source_off?(fid, globals)
        # and the lock state of each held session, which the access walk reads (UI slice 6):
        # a lock cuts the pivot without changing the session keys, so it must key the cache.
        sessions_locked = access_sessions.keys.map(&:to_s).sort.map { |id| session_locked_at?(id) }
      end
      # Keyring K2 (plan 3.8): a relay session is no pivot, so the key names only the pivoting
      # sessions; session keys alone would miss a relay replacing a pivot in the same slot.
      pivots = access_sessions.reject { |_id, session| relay_session?(session) }.keys.map(&:to_s).sort
      # K5 (plan 10): the expired token sessions, in both variants (a token expiring cuts a pivot)
      expired_tokens = expired_token_session_ids
      [fid, ignore_outages, network_footholds[fid].to_json, pivots, outages, hosts_off, source_off, sessions_locked, expired_tokens,
       scenario_data.object_id, scenario_data['networks'].to_json, scenario_data['networkLinks'].to_json]
    end

    def reach_walk_uncached(foothold_id, ignore_outages:)
      foothold = foothold_id.present? ? network_footholds[foothold_id.to_s] : nil
      return Set.new unless foothold.is_a?(Hash)

      own = foothold['network']
      return Set.new unless NetworkModel.present_string?(own)

      up = ->(net) { ignore_outages || network_up?(net) }
      return Set.new unless up.call(own)
      # An implant on a switched-off PC relays nothing (review R3 M1). Outages only.
      return Set.new if !ignore_outages && implant_source_off?(foothold_id)

      reach_spread(Set.new([own]), ignore_outages: ignore_outages)
    end

    # The pivot loop the foothold walk and from_reach share: repeatedly, from every reached, up
    # network on which a held session host stands, add its up linked networks, to a fixpoint.
    def reach_spread(reached, ignore_outages:)
      up = ->(net) { ignore_outages || network_up?(net) }
      session_hosts = reach_session_hosts
      changed = true
      while changed
        changed = false
        session_hosts.each do |host|
          net = host[:net]
          next unless reached.include?(net) && up.call(net)
          # A host whose own service is off relays nothing onward (5.2), the host-level
          # counterpart of a down network. Outages only: structural_reach still counts it, so
          # nothing is pruned and the onward session returns with the power.
          next if !ignore_outages && host_service_off?(host[:pc])
          # UI slice 6: a locked session extends no pivot reach for access until the password
          # is entered again, so an open share reached only through it is refused. The access
          # walk only (ignore_outages): structural_reach still counts it, so the network view
          # (which draws structural_reach) is unchanged, mirroring the host-off cut above.
          next if !ignore_outages && session_locked_at?(host[:pc_id])

          NetworkModel.linked_networks(scenario_data, net).each do |linked|
            next unless up.call(linked)

            changed = true if reached.add?(linked)
          end
        end
      end
      reached
    end

    # ==========================================
    # Keyring K4: the `from: pcId` route (CREDENTIAL_KEYRING_PLAN.md 3.7, 3.8 and 9)
    # ==========================================

    # A source PC id as a `from` param may name it: a short id string. Anything else (an array, a
    # hash, a long or empty string) is refused before any state is read.
    FROM_PARAM_PATTERN = /\A[A-Za-z0-9_-]{1,64}\z/.freeze

    # The `from` route is answered only in a scenario that declares `credentials` (plan 9
    # "Scope"); elsewhere a `from` param is refused on every route.
    def credentials_declared?
      creds = scenario_data.is_a?(Hash) ? scenario_data['credentials'] : nil
      creds.is_a?(Hash) && creds.any?
    end

    def valid_from_param?(value)
      value.is_a?(String) && FROM_PARAM_PATTERN.match?(value)
    end

    # What a sign-in from a session on `network` can reach (plan 9): the foothold walk seeded
    # from that network instead of a foothold, so a link is crossed only from a reached network
    # on which a held, non-relay session host stands. It never calls session_route_up? on a
    # pivot, so it cannot recurse through another `from` session. Not networks_reachable_from,
    # which needs no session on the networks between. Cached per request as reach_walk is; the
    # key is reach_cache_key's (session keys, outages, host power, locks) plus the network.
    def from_reach(network, ignore_outages:)
      key = [:from, network.to_s] + reach_cache_key('', ignore_outages)
      @reach_cache = {} if !defined?(@reach_cache) || @reach_cache.nil? || @reach_cache.size > 64
      (@reach_cache[key] ||= from_reach_uncached(network, ignore_outages: ignore_outages).freeze).dup
    end

    def from_reach_uncached(network, ignore_outages:)
      return Set.new unless NetworkModel.present_string?(network)
      return Set.new unless ignore_outages || network_up?(network)

      reach_spread(Set.new([network]), ignore_outages: ignore_outages)
    end

    # The PC ids a session's `from` chain names, nearest first ([] for a session with no `from`),
    # or nil when the chain repeats (two sessions that name each other).
    def from_chain(pc_id)
      chain = []
      seen = Set.new([pc_id.to_s])
      current = pc_id.to_s
      loop do
        session = access_sessions[current]
        source = session.is_a?(Hash) ? session['from'] : nil
        break unless source.is_a?(String) && !source.empty?
        return nil if seen.include?(source)

        seen << source
        chain << source
        current = source
      end
      chain
    end

    # The source and reach checks of a `from` route to the sign-in PC `pc` (plan 3.7), shared by
    # POST /login, GET /login_accounts, GET /keyring, the desktop requests and session_route_up?.
    # nil when the route holds; :generic for a malformed param, a relay source, the target as its
    # own source or a target on the source's own `from` chain (the generic refusal); :unreachable
    # for a source not held, locked, off, whose own route is down, or whose from_reach misses
    # the target's network. Target power and remote: "blocked" are the caller's: a source's own
    # remote: "blocked" does not matter.
    def from_route_refusal(source_id, pc, visited = Set.new)
      return :generic unless valid_from_param?(source_id) && pc.is_a?(Hash)

      target_id = pc['id'].to_s
      return :generic if source_id == target_id

      source = access_sessions[source_id]
      return :unreachable unless source.is_a?(Hash)
      return :generic if relay_session?(source)

      chain = from_chain(source_id)
      return :generic if chain.nil? || chain.include?(target_id)
      return :unreachable if session_locked?(source) || visited.include?(source_id)

      info = find_login_pc(source_id)
      return :unreachable unless info && !host_service_off?(info[:object])
      return :unreachable unless session_route_up?(source_id, visited | [target_id])

      source_net = object_network(info[:object])
      target_net = NetworkModel.sign_in_object?(pc) ? object_network(pc) : nil
      return :unreachable if source_net.nil? || target_net.nil?
      return :unreachable unless from_reach(source_net, ignore_outages: false).include?(target_net)

      nil
    end

    # The prune's test for a `from` session (plan 3.8, R10 m4): its source session is gone or a
    # relay, its chain repeats, or its network has left the structural from_reach of the
    # source's network. Outages, power and locks never prune.
    def from_session_pruned?(pc_id, session)
      source_id = session['from']
      return true unless valid_from_param?(source_id)

      source = access_sessions[source_id]
      return true if !source.is_a?(Hash) || relay_session?(source) || from_chain(pc_id).nil?

      target = find_login_pc(pc_id)
      source_info = find_login_pc(source_id)
      target_net = target ? object_network(target[:object]) : nil
      source_net = source_info ? object_network(source_info[:object]) : nil
      return true if target_net.nil? || source_net.nil?

      !from_reach(source_net, ignore_outages: true).include?(target_net)
    end

    # [{ pc_id:, net: }] for every held session at a sign-in host on a network, used by the
    # reach walk. Any session counts (a claim or a password sign-in, however opened), so
    # sitting down at a pivot host (which clears the session's foothold in 9.3a) does not cut
    # the pivot.
    def reach_session_hosts
      access_sessions.filter_map do |pc_id, session|
        next unless session.is_a?(Hash)
        # Keyring K2 (plan 3.8): a relay session is a sink, never a pivot. reach_cache_key
        # keys on the pivoting sessions only, so a relay replacing a pivot misses the cache.
        next if relay_session?(session)
        # K5 (plan 10): an expired token session is no pivot (reach_cache_key keys on it)
        next if credential_session_expired?(session)

        info = find_login_pc(pc_id)
        next unless info

        net = object_network(info[:object])
        net ? { pc_id: pc_id.to_s, net: net, pc: info[:object] } : nil
      end
    end

    # The networks reachable over up links from a network (5.1): the pivot walk from a host
    # the player is signed in at. Used by the shares a signed-in desktop maps.
    def networks_reachable_from(network)
      return Set.new unless NetworkModel.present_string?(network) && network_up?(network)

      reached = Set.new([network])
      frontier = [network]
      until frontier.empty?
        net = frontier.shift
        NetworkModel.linked_networks(scenario_data, net).each do |linked|
          next unless network_up?(linked)

          frontier << linked if reached.add?(linked)
        end
      end
      reached
    end

    # Ends every session over a pivot that is gone (5.1): after any session ends, every
    # session that carries a foothold whose PC network is in no held foothold's
    # structural_reach is ended, and their ids returned. A session with a blank foothold is
    # physical (a local sign-in, a claim, or a remote session settled at the keyboard) and is
    # never pruned. The caller saves. An outage never prunes (structural_reach ignores them).
    #
    # Keyring K2 (plan 3.8): a session whose pivot has just become a relay (no longer a
    # pivot) ends together with every session beyond it. That comes from reach_session_hosts
    # skipping a relay. Relay sessions carry no foothold and are never pruned here.
    #
    # Keyring K4: a `from` session ends when from_session_pruned? holds. The loop runs to a
    # fixed point, so a pruned source (or pivot) ends every `from` session chained beyond it in
    # the next round.
    def prune_unreachable_sessions!
      # Keyring K5 (plan 10): expired token sessions end first (with_token_expired_pc_ids names them)
      ended = drop_expired_token_sessions!
      loop do
        sessions = player_state['sessions']
        break unless sessions.is_a?(Hash) && sessions.any?

        reachable = Set.new
        network_footholds.keys.each { |fid| reachable.merge(structural_reach(fid)) }

        round = sessions.select do |pc_id, session|
          next false unless session.is_a?(Hash)
          # Keyring K4: a `from` session is judged by its source (from_session_pruned?)
          next from_session_pruned?(pc_id, session) if session.key?('from')
          next false unless session['foothold'].present?

          info = find_login_pc(pc_id)
          net = info ? object_network(info[:object]) : nil
          net.nil? || !reachable.include?(net)
        end.keys
        break if round.empty?

        player_state['sessions'] = sessions.except(*round)
        ended.concat(round)
      end
      ended
    end

    # S4b R4 m1: could the route a request names ever be honest? A foothold id the scenario never
    # declares (not held now, and not a jack, wifi network or sign-in PC implant it defines) and a
    # `from` naming something that is not a sign-in PC cannot, so a request that names one is
    # judged as if it named no route (an unreached PC then answers as an invented id). A declared
    # foothold that was held and lost, a relay and a conflict stay "could be honest": the client
    # reads their 403 no_session to drop a dead session. route is desktop_route_params' shape.
    def route_could_be_honest?(route)
      return true unless route.is_a?(Hash)
      if route[:foothold].present?
        # an over-long id keeps its own 400 (remote_login_accounts step 1), judged elsewhere
        return route[:foothold].to_s.length > 64 || declared_foothold_id?(route[:foothold].to_s)
      end
      if route.key?(:from)
        # a malformed from= keeps its own refusal (400 or the generic one), judged elsewhere
        return true unless valid_from_param?(route[:from])

        return !find_login_pc(route[:from]).nil?
      end

      true
    end

    def declared_foothold_id?(foothold_id)
      return true if network_footholds.key?(foothold_id)

      case foothold_id
      when /\Ajack_(.+)\z/m then !find_jack(Regexp.last_match(1)).nil?
      when /\Awifi_(.+)\z/m then NetworkModel.networks(scenario_data).key?(Regexp.last_match(1))
      when /\Aimplant_(.+)\z/m then !find_login_pc(Regexp.last_match(1)).nil?
      else false
      end
    end

    # "Host reachable through a foothold" (section 5.1): the foothold is held, the target is
    # a sign-in object on a network, and that network is in the foothold's player_reach (its
    # own network, or a linked network reached through a held, up pivot session).
    def host_reachable_through?(foothold_id, pc)
      foothold = foothold_id.present? ? network_footholds[foothold_id.to_s] : nil
      return false unless foothold.is_a?(Hash) && NetworkModel.sign_in_object?(pc)

      network = object_network(pc)
      !network.nil? && player_reach(foothold_id.to_s).include?(network)
    end

    # The one place a desktop request is judged (4.4). With a foothold: it reaches the
    # host, the host's policy allows remote sign-in and the session there is not a claim;
    # the room is not consulted. Without: the PC is physically reachable and not headless;
    # the network is not consulted.
    #
    # Keyring K2 (plan 3.8): route is { foothold: } | { from: } | { relay: true } | nil (a bare
    # foothold id is read as { foothold: }). A relay or `from` request is checked against the
    # server's own record: the session must carry that same route field and its route must be
    # up. Such a request never falls through to the keyboard rule, and a no-route request at a
    # relay session is refused (the holder's keyboard never opens the shared screen).
    def desktop_request_allowed?(info, route)
      route = desktop_route(route)
      pc = info[:object]
      session = access_sessions[pc['id'].to_s]
      # Keyring K5 (plan 10): every route, the keyboard included, is refused at an expired token
      return false if credential_session_expired?(session)

      if route && route[:relay]
        relay_session?(session) && session_route_up?(pc['id'])
      elsif route && route[:from]
        # K4: the record carries this same source, its route is up (source check, target on)
        # and the target allows remote sign-in; only in a scenario that declares credentials
        credentials_declared? && session.is_a?(Hash) && session['from'].to_s == route[:from] &&
          !relay_session?(session) && session_route_up?(pc['id']) && !remote_blocked?(pc)
      elsif route && route[:foothold].present?
        host_reachable_through?(route[:foothold], pc) && !host_service_off?(pc) &&
          (!remote_blocked?(pc) || technique_session_through?(session, route[:foothold])) &&
          !(session.is_a?(Hash) && session['via'] == 'claim') && !remote_route_session?(session)
      else
        return false if relay_session?(session)

        # Off is off at the keyboard too (q72): a held session is kept, its desktop refused
        login_pc_reachable?(info) && !NetworkModel.headless?(pc) && !host_service_off?(pc)
      end
    end

    # The route a desktop request names (keyring K2, plan 3.8): a Hash with one of :foothold,
    # :from or :relay, or nil for the keyboard. A String is a foothold id (the older callers).
    def desktop_route(route)
      case route
      when nil then nil
      when String then route.present? ? { foothold: route } : nil
      when Hash
        r = route.symbolize_keys
        if r[:relay] then { relay: true }
        # K4: a whitespace-only source is still a `from` request (refused), never the keyboard
        elsif r[:from].is_a?(String) && !r[:from].empty? then { from: r[:from] }
        elsif r[:foothold].present? then { foothold: r[:foothold].to_s }
        end
      end
    end

    # A relay session (keyring K2, plan 3.7): an assist invite's shared screen, a sink.
    def relay_session?(session)
      session.is_a?(Hash) && session['relay'] == true
    end

    # A session opened by a relay or `from` route (keyring K2/K4), as opposed to a foothold or
    # the keyboard. Both carry a blank foothold, so readers that test the foothold alone must
    # also ask this.
    def remote_route_session?(session)
      relay_session?(session) || (session.is_a?(Hash) && session['from'].present?)
    end

    # A technique session at this PC that came through this very foothold (plan 5.4): the one
    # exception to `remote: "blocked"` on the foothold route. Reads the server's own record only.
    def technique_session_through?(session, foothold_id)
      return false unless session.is_a?(Hash) && session['via'] == 'technique' && foothold_id.present?
      # A landed attachment's session (LureSends#take_phish_host!) has no foothold of its own: the
      # opened file reaches out to the player, so any held foothold that reaches the host opens it.
      # Callers still require the host to be in that foothold's reach.
      return session['phish'].is_a?(String) && network_footholds.key?(foothold_id.to_s) if session['phish'].present?

      session['foothold'].to_s == foothold_id.to_s
    end

    # Whether a credential has been ended (plan 7.1). endedCredentials is written only by the
    # server (the 7.1 sync merge and bootstrap writer, a later run); read here without a default.
    def ended_credential?(cred_id)
      cred_id.present? && Array(player_state['endedCredentials']).include?(cred_id.to_s)
    end

    # A desktop served at the keyboard (4.4): the player is sitting at it now, so the
    # session no longer depends on a foothold and an unplug elsewhere does not end it.
    def settle_session_at_keyboard!(pc_id)
      session = access_sessions[pc_id.to_s]
      return unless session.is_a?(Hash) && (session.key?('foothold') || session.key?('from'))
      # Keyring K2 (plan 3.8): a credential session stays remote at the target's keyboard, so
      # a saved-connection session still ends on unplug (or, K4, with its `from` source)
      return if session['via'] == 'credential'
      # Network ops S3 (plan 5.4): a technique session is never settled, so it keeps its foothold
      return if session['via'] == 'technique'

      player_state['sessions'][pc_id.to_s] = session.except('foothold', 'from')
      save!
    end

    # A share's access list (4.5): a missing list admits everyone. Game.acl_admits? reads a
    # missing list as nobody, so it is not used for that case.
    def resource_acl_admits?(resource, npc)
      return true if resource['access'].nil?

      self.class.acl_admits?(resource['access'], npc)
    end

    # The rule of 4.5, from server state only: some source the player holds reaches the
    # resource, and the source is allowed. A source is a held foothold (allowed for a
    # resource with no access list) or the PC of a session the player holds (allowed when
    # the list admits the session's identity). A resource with no network is reached by
    # nothing.
    def resource_admits_player?(resource)
      !resource_admitting(resource).nil?
    end

    # Ops log L3: what admits the player to a resource: the PC id (a String) of the
    # first admitting session in sign-in-list order, else :foothold when only a held foothold does, else nil. A session is
    # named before a foothold, so the share row names an account whenever one admits it.
    def resource_admitting(resource)
      return nil unless resource.is_a?(Hash)
      # A listed-only share has nothing to serve, so GET /container answers "not found"
      return nil if NetworkModel.listed_only_share?(resource)
      # A resource whose own offWhen holds is off (5.2): not served, like one on a down
      # network. network_up? below also refuses a resource on a down network (player_reach).
      return nil if resource_down?(resource)

      network = resource['network']
      return nil unless NetworkModel.present_string?(network)

      # A session the player holds at a host whose network reaches the resource's network,
      # whose identity the list admits, opens it from that desktop. An access-listed share
      # maps across the pivot walk over up links (the member-of-staff model); an open share
      # is reached from a session only on its own network, never across a link (m3): a linked
      # open share needs a foothold that pivots to it (the branch below), like every other
      # resource on a linked network.
      open_share = resource['access'].nil?
      session_pc = sessions_oldest_first.find do |pc_id, session|
        next false unless session.is_a?(Hash)
        # UI slice 6: a locked session maps no shares until the password is entered again.
        next false if session_locked?(session)
        # Keyring K2 (plan 3.8): a relay session is no share source
        next false if relay_session?(session)

        info = find_login_pc(pc_id)
        npc = scenario_room_npc(session['id'])
        next false unless info && npc

        # A session at a host whose own service is off reaches nothing through it, at the
        # keyboard or remotely, and a remote session whose route is down (an outage, a lost
        # pivot) serves nothing either (5.2, q72): session_route_up? judges both
        next false unless session_route_up?(pc_id)

        host_net = object_network(info[:object])
        next false unless host_net

        reaches = open_share ? host_net == network : networks_reachable_from(host_net).include?(network)
        reaches && resource_acl_admits?(resource, npc)
      end&.first
      return session_pc if session_pc

      # An open share (no access list) is reached by any held foothold whose player_reach
      # includes the resource's network (its own, or a linked network through a pivot).
      :foothold if resource['access'].nil? && network_footholds.keys.any? { |fid| player_reach(fid).include?(network) }
    end

    # The file shares a session at this PC maps on its desktop (4.5): every file_share on
    # the PC's network whose access list admits the session's identity, as [[id, resource]].
    # A PC on no network maps none. A listed-only share (NetworkModel.listed_only_share?,
    # no contents or an empty list) is never mapped: the view shows its observations.
    def mapped_shares(pc, npc)
      return [] unless pc.is_a?(Hash) && npc.is_a?(Hash)
      # Keyring K2 (plan 3.8): the relay desktop maps nothing, so find_login_item finds nothing
      # through it either
      return [] if relay_session?(access_sessions[pc['id'].to_s])

      network = object_network(pc)
      return [] unless network

      # Every file_share on a network reachable from the PC's own network over up links (the
      # pivot walk, 5.1), so a finance PC maps an access-listed share on a linked server
      # network as it does for the member of staff. An open share maps only on its own
      # network, never across a link (m3), so a linked open share is not named here without a
      # foothold that pivots to it. Across networks the result is sorted by resource id.
      shares = []
      networks_reachable_from(network).each do |net|
        NetworkModel.resources_on(net, scenario_data).each do |id, resource|
          next unless resource['kind'] == 'file_share' && !NetworkModel.listed_only_share?(resource)
          # A share whose own offWhen holds is off (5.2): not mapped while down.
          next if resource_down?(resource)

          admit = resource['access'].nil? ? net == network : resource_acl_admits?(resource, npc)
          shares << [id, resource] if admit
        end
      end
      shares.sort_by { |id, _resource| id.to_s }
    end

    # The folder stub for each mapped share, appended to a desktop after the profiles.
    def mapped_share_stubs(pc, npc)
      mapped_shares(pc, npc).map do |id, resource|
        name = resource['name'].presence || id
        host = resource['host']
        label = host.is_a?(String) && !host.empty? ? "#{name} (\\\\#{host}\\#{name})" : name
        { 'id' => id, 'type' => 'network_share', 'name' => label, 'takeable' => false, 'locked' => false, 'hasContents' => true }
      end
    end

    # Where a resource, or an item in one, sits (4.5): { object:, scope:, path:, room_id: nil }
    # with the scope { type: 'resource', id: } for the record itself as well as for what is
    # in it, never a nil scope. Called by login_scope_of after the rooms and profiles. The
    # record is matched on its id only.
    def resource_scope_of(target)
      NetworkModel.resources(scenario_data).each do |resource_id, resource|
        scope = { type: 'resource', id: resource_id }
        return { object: resource, scope: scope, path: [], room_id: nil } if resource_id == target

        Array(resource['contents']).each do |item|
          found = locate_object_in(item, target, scope, [])
          return found.merge(room_id: nil) if found
        end
      end
      nil
    end

    # An item in a resource's contents, matched as find_scenario_object matches.
    def find_resource_item(target_id)
      NetworkModel.resources(scenario_data).each_value do |resource|
        Array(resource['contents']).each do |item|
          found = item.is_a?(Hash) && find_object_in_contents(item, target_id)
          return found if found
        end
      end
      nil
    end

    # A takeable item in a share mapped for the session at this PC (an add from a
    # desktop): { object:, scope:, path: } or nil.
    def find_mapped_share_item(pc, &match)
      npc = session_identity(pc['id'])
      return nil unless npc

      mapped_shares(pc, npc).each do |resource_id, resource|
        found = find_in_tree(resource['contents'], { type: 'resource', id: resource_id }, [], &match)
        return found if found
      end
      nil
    end

    # Is a share mapped for the session at this PC (scope_admitted_by_session?)?
    def share_mapped_at?(resource_id, pc_id)
      info = find_login_pc(pc_id)
      npc = session_identity(pc_id)
      return false unless info && npc

      mapped_shares(info[:object], npc).any? { |id, _resource| id == resource_id.to_s }
    end

    # POST /inventory add with source_resource_id, a share opened from the view (section
    # 5): 1. the rule of 4.5, else the answer for an invented item; 2. the item is in the
    # share; 3. every folder above it is unlocked; 4. it is takeable; 5. its transfer
    # allows the choice. { error: } or { item:, location:, transfer: }.
    def resource_item_for_add(resource_id, item_type, item_id, item_name, transfer)
      unknown = { error: "Item not found in scenario: #{NetworkAccess.echo_cut(item_type)}" }
      resource = NetworkModel.resources(scenario_data)[resource_id.to_s]
      return unknown unless resource && resource_admits_player?(resource)

      scope = { type: 'resource', id: resource_id.to_s }
      found = find_in_tree(resource['contents'], scope, []) { |obj| ItemIdentity.addressed_by?(obj, item_type, item_id, item_name) }
      return unknown unless found

      locked = found[:path].find { |container| container['locked'] && !object_unlocked?(container['id']) }
      # Fix 10: an item in a closed folder answers as an invented id, so a guessed id cannot confirm it.
      return unknown if locked

      file = found[:object]
      return { error: "Item is not takeable: #{NetworkAccess.echo_cut(file['name'])}" } unless file['takeable']

      choice = transfer.presence || 'move'
      return { error: "Invalid transfer: #{NetworkAccess.echo_cut(choice)}" } unless %w[copy move].include?(choice)

      allowed = file['transfer'].presence || 'both'
      return { error: "This file can only be #{allowed == 'copy' ? 'copied' : 'moved'}" } unless allowed == 'both' || allowed == choice

      { item: file, transfer: choice,
        location: { type: 'resource', resource_id: resource_id.to_s, path: found[:path].map { |c| c['id'] } } }
    end

    # The accounts map of GET /capture_secrets (4.4): { targetId => address } for each
    # credential capture under a declared target id whose address, normalised as usernames
    # are, is a username the account-holder pass would answer (a key of
    # account_capture_passwords). Whatever
    # revealSecret says, and never from the landing-page or single-secret passes. It
    # carries only the address the browser wrote, so it reveals no secret.
    def account_capture_usernames
      earned = se_captures_record
      return {} unless earned.is_a?(Hash) && earned.any?

      usernames = account_capture_passwords
      return {} if usernames.empty?

      # As in capture_secrets_for_client, an entry whose target id no capture route declares
      # cannot have been earned (engine plan section 6), so it is skipped here too.
      declared = declared_capture_target_ids
      earned.each_with_object({}) do |(target_id, entry), out|
        next unless entry.is_a?(Hash)
        next if entry['kind'] && entry['kind'] != 'credential'
        next unless declared.include?(target_id.to_s)
        # 6b: skip an entry whose evidence does not yet hold (capture_revealable?), as
        # capture_secrets_for_client does, so the two readers agree on what was earned.
        next unless capture_revealable?(entry, scenario: scenario_data)

        address = entry['address']
        next unless address.is_a?(String) && !address.strip.empty?

        out[target_id] = address.strip if usernames.key?(self.class.normalise_username(address))
      end
    end

    private

    def network_object_in(list, object_id, path)
      return nil unless list.is_a?(Array)

      list.each do |obj|
        next unless obj.is_a?(Hash)
        return { object: obj, path: path } if obj['id'].to_s == object_id
        next if NetworkModel.sign_in_object?(obj)

        found = network_object_in(obj['contents'], object_id, path + [obj])
        return found if found
      end
      nil
    end

    # A device defined as a room object leaves its room's data while planted (4.1). The
    # planted_device? filter hides it as well, so a lost write cannot bring it back.
    def hide_device_in_its_room!(definition)
      info = network_room_object(definition['id'])
      return unless info && info[:object].equal?(definition) && info[:path].empty?

      room_id = info[:room_id]
      player_state['room_states'] ||= {}
      player_state['room_states'][room_id] ||= { 'objects_added' => [], 'objects_removed' => [], 'object_states' => {}, 'npc_states' => {} }
      removed = player_state['room_states'][room_id]['objects_removed'] ||= []
      removed << definition['id'] unless removed.include?(definition['id'])
    end
  end
end
