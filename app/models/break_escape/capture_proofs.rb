module BreakEscape
  # Capture proofs (docs/achitechture/PHYSICAL_PENTEST_FEEDBACK_PLAN_ENGINE.md, section 6): the
  # facts the server records itself about plants and drops, and the check that a captured
  # account password is served only once one of that account's proofs holds.
  #
  # The scenario-level rules (the capture-writer walk, declared target ids, where a proof lives)
  # are in BreakEscape::CaptureModel, which the validator shares.
  #
  # player_state keys (in Game::ACCESS_STATE_DEFAULTS):
  #   plantedItems  [{ 'item' => itemId, 'on' => objectId }], devices seen leaving the inventory
  #                 at an object made for them, in a room the player had unlocked
  #   droppedItems  [itemId, ...], items accepted as a player_drop
  module CaptureProofs
    extend ActiveSupport::Concern

    # At most this many capture entries are taken from one sync body (sync deltas R2, 6a).
    MAX_CAPTURES_PER_SYNC = 64
    # The console fields of a hidden device, as plant-hiding.js reads them (client and server lists match).
    DEVICE_DATA_FIELDS = %w[id type name observations wifiTwin apScan apPortal apCaptureLog].freeze

    # Records a plant when the inventory remove names the object it was used on. Appends
    # { item, on } to plantedItems only if the item is held, the object (a room object with that
    # id) requires and consumes the item, its USB policy does not refuse it (sub-slice U), and its
    # room is the start room or unlocked. Called
    # before the removal; the removal happens either way. Returns true when recorded.
    def record_planted_item!(item_id, used_on)
      held_data, found, held_entry = plant_target_for(item_id, used_on)
      return false unless held_data
      # Slice 9.2 sub-slice U: a plant the object's USB policy refuses is never recorded, whatever
      # the browser decided (review R1, client reviewer's server item 1). S5a: an unlocked admin
      # session on the PC that judges the plant (plant_admin_pc) overrides the policy.
      admin_pc = plant_admin_pc(found[:object])
      admin = plant_admin?(found[:object])
      return false if AccessWork.plant_refused?(scenario_data, found[:object], held_data, admin: admin)
      return false unless room_unlocked?(found[:room_id])

      write_usb_override_row!(admin_pc, held_data) if admin && AccessWork.plant_refused?(scenario_data, found[:object], held_data)

      list = (player_state['plantedItems'] ||= [])
      entry = { 'item' => item_id, 'on' => used_on }
      # takeBack (keylogger take-back): the held entry rides in the record so a take-back returns
      # the same item (retrieve_device!). Never stored otherwise.
      setting = take_back_setting(found[:object])
      entry['kept'] = held_entry.deep_dup if setting && held_entry.is_a?(Hash)
      list << entry unless list.any? { |e| e.is_a?(Hash) && e['item'] == item_id && e['on'] == used_on }
      # takeBack.clearGlobal: the server owns both edges (true at the fit, false at the take-back),
      # so a whileGlobals proof holds even if the page reloads before its own set_global syncs.
      write_server_globals!(setting['clearGlobal'] => true) if setting && setting['clearGlobal']
      save!
      true
    end

    # An object's takeBack setting (keylogger take-back), normalised: nil when off, else
    # { 'clearGlobal' => name or nil }. `true` or { "clearGlobal": "<global>" } turn it on.
    def take_back_setting(obj)
      return nil unless obj.is_a?(Hash)

      value = obj['takeBack']
      return { 'clearGlobal' => nil } if value == true
      return nil unless value.is_a?(Hash)

      name = value['clearGlobal']
      { 'clearGlobal' => name.is_a?(String) && !name.empty? ? name : nil }
    end

    # [{ item, on, name, global }] (name: the kept item's; global: the clearGlobal, when set) for each fitted item this player can take back (a kept record on an object
    # with takeBack), for the browser's "Take it back" after a reload. Server record only.
    def take_back_fitted_for_client
      Array(player_state['plantedItems']).filter_map do |entry|
        next unless entry.is_a?(Hash) && entry['kept'].is_a?(Hash)
        next if HidingSpots.item_defs(scenario_data).key?(entry['item'])

        found = planted_target_object(entry['on'].to_s)
        setting = found && take_back_setting(found[:object])
        next unless setting

        kept = entry['kept']
        data = kept['scenarioData'].is_a?(Hash) ? kept['scenarioData'] : kept
        { 'item' => entry['item'], 'on' => entry['on'], 'name' => data['name'] || kept['name'],
          'global' => setting['clearGlobal'] }.compact
      end
    end

    # The USB policy's refusal line for a plant the inventory remove would make, or nil. Judges
    # exactly what record_planted_item! judges before its room check (same early returns), so it
    # never refuses a remove the plant proof would not have judged (an object in a room not yet
    # unlocked answers nil, as before S5a: the remove must not probe it), and writes nothing. A line is
    # the same text the implant path words (USB_REFUSAL_LINES); nil also when an admin session
    # overrides the policy.
    def plant_policy_refusal(item_id, used_on)
      held_data, found = plant_target_for(item_id, used_on)
      return nil unless held_data
      return nil unless room_unlocked?(found[:room_id])
      return nil unless AccessWork.plant_refused?(scenario_data, found[:object], held_data)

      return nil if plant_admin?(found[:object])

      usb = AccessWork.usb_policy_for(scenario_data, found[:object])
      NetworkAccess::USB_REFUSAL_LINES[usb] || NetworkAccess::USB_REFUSAL_LINES['blocked']
    end

    # ------------------------------------------------------------------
    # Hiding a device in a plant (docs/achitechture/PLANT_HIDING_PLAN.md, section 7)
    # ------------------------------------------------------------------

    HIDE_MESSAGES = {
      'not_a_spot' => 'That is not a hiding spot for it.',
      'not_hideable' => 'That cannot be hidden here.',
      'already_hidden' => 'It is already hidden.',
      'not_held' => 'You are not carrying that.',
      'room_locked' => 'You cannot reach that room.',
      'occupied' => 'Something is already hidden in this plant.',
      'retired' => 'That is not here any more.'
    }.freeze

    RETRIEVE_MESSAGES = {
      'not_hidden' => 'That is not hidden anywhere.',
      'not_retrievable' => 'That cannot be taken back.',
      'room_locked' => 'You cannot reach that room.',
      'not_fitted' => 'Nothing of yours is fitted there.'
    }.freeze

    # True while this hideable device is hidden. An item used on an object is not counted: a
    # mission may give another copy of it.
    def device_hidden?(item_id)
      item_id.present? && hidden_devices_for_client.any? { |e| e['item'] == item_id.to_s }
    end

    # POST /inventory action_type 'hide'. Returns { ok: true, hidden: { item, on, room } } (also
    # for an idempotent repeat), or { ok: false, reason:, message: } with a `hidden` entry when
    # the item is already hidden elsewhere. One save!: the plantedItems append and the removal
    # of the one held entry the check found.
    def hide_device!(item_id, spot_id)
      item_id = item_id.to_s
      spot_id = spot_id.to_s
      return hide_refusal('not_a_spot') unless HidingSpots.valid_spot_id?(spot_id)

      defn = HidingSpots.item_defs(scenario_data)[item_id]
      return hide_refusal('not_hideable') unless defn
      return hide_refusal('retired') if defn['retireOnGlobal'] && frustration_globals[defn['retireOnGlobal']] == true

      existing = Array(player_state['plantedItems']).find { |e| e.is_a?(Hash) && e['item'] == item_id }
      if existing
        entry = hidden_entry_for(existing, defn)
        return { ok: true, hidden: entry } if existing['on'] == spot_id

        return hide_refusal('already_hidden').merge(hidden: entry)
      end

      held = (player_state['inventory'] || []).find do |inv|
        next false unless inv.is_a?(Hash)
        # A forged clone ahead of the real kit is skipped, as record_planted_item! skips it
        next false if BreakEscape::ItemIdentity.client_forged?(inv)

        data = inv['scenarioData'].is_a?(Hash) ? inv['scenarioData'] : inv
        data['id'].to_s == item_id
      end
      return hide_refusal('not_held') if held.nil?

      spot = HidingSpots.resolve_spot(defn, spot_id, method(:planted_target_object))
      return hide_refusal('not_a_spot') unless spot
      return hide_refusal('room_locked') unless room_unlocked?(spot[:room])

      other_ids = HidingSpots.item_defs(scenario_data).keys - [item_id]
      taken = Array(player_state['plantedItems']).any? do |e|
        e.is_a?(Hash) && other_ids.include?(e['item']) && e['on'] == spot_id
      end
      return hide_refusal('occupied') if taken

      record = { 'item' => item_id, 'on' => spot_id }
      # hideable.retrievable (rogue WiFi): the held entry rides in the record so a take-back
      # returns the same item (retrieve_device!). Never stored otherwise.
      record['kept'] = held if defn['retrievable']
      (player_state['plantedItems'] ||= []) << record
      record_collected_item!(held, create_state: true)
      player_state['inventory'].reject! { |e| e.equal?(held) }
      release_worn_unless_held!
      sync_held_item_globals!
      save!
      { ok: true, hidden: { 'item' => item_id, 'on' => spot_id, 'room' => spot[:room] } }
    end

    # POST /inventory action_type 'retrieve' (rogue WiFi): take a hidden device back. Refused
    # unless this player's plantedItems holds it, its hideable is retrievable, the record kept
    # the held entry and the room is reachable. The caller holds the game lock (with_game_lock
    # reloads the row), so a second take-back finds no record and gives no second item. Proofs
    # that hold now are stamped first: a capture the device earned stays served (the latch,
    # latched_proof?). Returns { ok: true, retrieved: { item, room } } or a refusal.
    #
    # on (keylogger take-back): the object the item was fitted to. A fitted item (not hideable)
    # is taken back from an object with takeBack; its clearGlobal is set false in the same save.
    def retrieve_device!(item_id, on: nil)
      item_id = item_id.to_s
      on = on.to_s.presence
      list = Array(player_state['plantedItems'])
      entry = list.find { |e| e.is_a?(Hash) && e['item'] == item_id && (on.nil? || e['on'] == on) }
      return retrieve_refusal(on ? 'not_fitted' : 'not_hidden').merge(item: held_retrievable(item_id, on: on)) unless entry

      defn = HidingSpots.item_defs(scenario_data)[item_id]
      return retrieve_fitted!(entry) unless defn
      return retrieve_refusal('not_retrievable') unless defn['retrievable'] && entry['kept'].is_a?(Hash)

      room = hidden_entry_for(entry, defn)['room']
      return retrieve_refusal('room_locked') unless room_unlocked?(room)

      give_back_planted!(entry)
      { ok: true, retrieved: { 'item' => item_id, 'room' => room }, item: entry['kept'] }
    end

    # [{ item, on, room }] for each plantedItems entry whose item is hideable. Bounded by the
    # number of hideable items in the scenario.
    def hidden_devices_for_client
      defs = HidingSpots.item_defs(scenario_data)
      Array(player_state['plantedItems']).filter_map do |e|
        defn = e.is_a?(Hash) && defs[e['item']]
        hidden_entry_for(e, defn) if defn
      end
    end

    # itemId -> static definition for the bootstrap (no onHidden: it runs from the held item at
    # hide time). deviceData is the console object's behaviour fields, sent unless the hideable's
    # rooms are exactly [the device's authored room]. In that one case the hide room is always the
    # authored room, so the client takes the fields from that room's own answer (GET /room/:id,
    # filtered like every room object), where core/rooms.js hands the hiddenWith object to
    # plant-hiding.js, and the same 3 KB is not sent twice (plan review R1 m2). With more rooms the
    # device can be hidden in one whose load never notes the authored room, so the bootstrap
    # carries the fields (plan review R2 M1).
    def hideables_for_client
      HidingSpots.item_defs(scenario_data).transform_values do |defn|
        dev = defn['device'] && planted_target_object(defn['device'])
        out = defn.slice('rooms', 'spots', 'exclude', 'device', 'overlay', 'spotAt', 'confirm')
        out['retireOnGlobal'] = defn['retireOnGlobal'] if defn['retireOnGlobal']
        out['retrievable'] = true if defn['retrievable']
        out['roomGlobal'] = defn['roomGlobal'] if defn['roomGlobal']
        if dev && Array(defn['rooms']) != [dev[:room_id]]
          out['deviceData'] = dev[:object].slice(*DEVICE_DATA_FIELDS)
        end
        out
      end
    end

    private

    # The held item's data and the target object for a plant, or nil: the early returns shared by
    # record_planted_item! and plant_policy_refusal (empty ids, a hideable item, a client-forged
    # item, an item not held, no target object, an object that does not take the item).
    def plant_target_for(item_id, used_on)
      item_id = item_id.to_s
      used_on = used_on.to_s
      return nil if item_id.empty? || used_on.empty?
      # A hideable item is planted only through hide_device! (plant-hiding plan, section 7), so
      # an authored object outside hideable.rooms that takes it can never mint a plant proof.
      return nil if HidingSpots.item_defs(scenario_data).key?(item_id)

      held = (player_state['inventory'] || []).find do |inv|
        # An object added to a room with no server-known source is a bare client hash
        # stamped clientAdded (ItemIdentity::CLIENT_ADDED_MARKER): its type/name are
        # client-chosen, so a forged device must never be matched against a plant
        # target's requiresItem and mint a capture proof (code review R2, B1).
        next false if BreakEscape::ItemIdentity.client_forged?(inv)

        data = inv.is_a?(Hash) ? (inv['scenarioData'] || inv) : nil
        data.is_a?(Hash) && data['id'].to_s == item_id
      end
      held_data = held && (held['scenarioData'] || held)
      return nil unless held_data.is_a?(Hash)

      found = planted_target_object(used_on)
      return nil unless found
      return nil unless CaptureModel.object_takes_item?(found[:object], held_data)

      [held_data, found, held]
    end

    # The PC whose session judges the USB override for a plant on this object (S5a): the PC of
    # its first needsSession grant, else the object itself when it is a sign-in PC, else nil.
    def plant_admin_pc(obj)
      grant_pc = CaptureModel.session_grant_pc(obj)
      return grant_pc if grant_pc.present?

      return obj['id'].to_s if self.class.login_pc?(obj)

      # S5 ruling A: a governed port that names its PC, when that is a sign-in PC in a room
      port_pc = CaptureModel.port_pc(obj)
      port_pc && find_login_pc(port_pc) ? port_pc : nil
    end

    # A device that needs a session takes only the keyboard; any other plant takes any admin
    # session (plan section 4 "A device that needs a session takes only the keyboard").
    def keyboard_or_session_admin?(obj, pc_id)
      CaptureModel.session_grant_pc(obj).present? ? keyboard_admin?(pc_id) : session_admin?(pc_id)
    end

    def plant_admin?(obj)
      pc_id = plant_admin_pc(obj)
      !pc_id.nil? && keyboard_or_session_admin?(obj, pc_id)
    end

    # usb_install_overridden (log rows plan 11): written only when an admin session's override let
    # a plant through that the policy would have refused; as the session's account, where the PC.
    def write_usb_override_row!(pc_id, item)
      session = access_sessions[pc_id.to_s]
      write_log_row!('usb_install_overridden', as: ops_account_as(session.is_a?(Hash) ? session['id'] : nil),
                                               where: { kind: 'pc', id: pc_id.to_s },
                                               detail: { 'device' => item['usbClass'].to_s })
    end

    def hide_refusal(reason)
      { ok: false, reason: reason, message: HIDE_MESSAGES.fetch(reason) }
    end

    def retrieve_refusal(reason)
      { ok: false, reason: reason, message: RETRIEVE_MESSAGES.fetch(reason) }
    end

    # The held inventory entry of an item a take-back could have returned, or nil: a
    # retrievable hideable, or with on an item that takeBack object takes.
    def held_retrievable(item_id, on: nil)
      held = Array(player_state['inventory']).find do |inv|
        next false unless inv.is_a?(Hash) && !BreakEscape::ItemIdentity.client_forged?(inv)

        (inv['scenarioData'] || inv)['id'].to_s == item_id
      end
      return nil unless held

      defn = HidingSpots.item_defs(scenario_data)[item_id]
      return (held if defn['retrievable']) if defn

      found = on && planted_target_object(on)
      return nil unless found && take_back_setting(found[:object])

      held if CaptureModel.object_takes_item?(found[:object], held['scenarioData'] || held)
    end

    # Keeps what a plant had proved before it leaves plantedItems: where it was, and the authored
    # NPC capture proofs holding at that moment (quest evidence reads both).
    def remember_taken_back!(entry)
      held = Array(scenario_data['rooms']&.values).flat_map { |room| Array(room.is_a?(Hash) && room['npcs']) }
                                                 .flat_map { |npc| Array(capture_proofs_for(npc)) }
                                                 .select { |p| p['planted'] == entry['item'] && capture_proof_holds?(p) }
      (player_state['takenBackPlants'] ||= []) << { 'item' => entry['item'], 'on' => entry['on'], 'held' => held }
      player_state['takenBackPlants'].uniq!
    end

    # Keylogger take-back: an item fitted to an object whose takeBack allows it, in a reachable
    # room, with the held entry kept at the fit.
    def retrieve_fitted!(entry)
      found = planted_target_object(entry['on'].to_s)
      setting = found && take_back_setting(found[:object])
      return retrieve_refusal('not_retrievable') unless setting && entry['kept'].is_a?(Hash)
      return retrieve_refusal('room_locked') unless room_unlocked?(found[:room_id])

      cleared = setting['clearGlobal']
      give_back_planted!(entry, clear_global: cleared)
      { ok: true, retrieved: { 'item' => entry['item'], 'on' => entry['on'], 'room' => found[:room_id] },
        item: entry['kept'], cleared_global: cleared }
    end

    # Stamp what holds now (the latch), drop the plantedItems record and put the kept held entry
    # back unless an identical item is already held. One save!.
    def give_back_planted!(entry, clear_global: nil)
      stamp_proven_captures!(scenario: scenario_data)
      remember_taken_back!(entry)
      write_server_globals!(clear_global => false) if clear_global
      player_state['plantedItems'].reject! { |e| e.equal?(entry) }
      inv = (player_state['inventory'] ||= [])
      kept = entry['kept']
      inv << kept if kept.is_a?(Hash) && !BreakEscape::ItemIdentity.held_in?(kept, inv)
      sync_held_item_globals!
      save!
    end

    # The room a plantedItems record sits in now, from the server's own record: a hidden device's
    # resolved spot, else the room of the object it was fitted to. nil when neither resolves (an
    # inRoom proof then does not hold; hidden_entry_for's first-room fallback is not used here).
    def planted_entry_room(entry)
      ensure_scenario_data_loaded! # the narrow sync_state row has no scenario_data
      defn = HidingSpots.item_defs(scenario_data)[entry['item']]
      if defn
        spot = HidingSpots.resolve_spot(defn, entry['on'].to_s, method(:planted_target_object))
        return spot && spot[:room]
      end
      found = planted_target_object(entry['on'].to_s)
      found && found[:room_id]
    end

    # A proof's whileGlobals ({ name => value }) against the stored globals over the scenario
    # defaults. These are synced story flags the browser writes (the accepted limit: the device's
    # place is server-owned, whether it is cloning is not). nil holds; any other non-Hash fails.
    def proof_globals_hold?(want)
      return true if want.nil?
      return false unless want.is_a?(Hash)

      ensure_scenario_data_loaded! # the narrow sync_state row has no scenario_data
      globals = frustration_globals
      want.all? { |name, value| globals[name] == value }
    end

    public

    # Whether a planted proof names an item the player can take back (hideable.retrievable). Such
    # a proof latches: once a capture it backs is stored proven: true, the capture stays served
    # after the item leaves (authored_capture_secret, latched_account_capture?).
    def latched_proof?(proof)
      return false unless CaptureModel.proof_kind(proof) == 'planted'

      ensure_scenario_data_loaded! # the narrow sync_state row has no scenario_data
      defn = HidingSpots.item_defs(scenario_data)[proof['planted']]
      return defn['retrievable'] == true if defn

      take_back_target?(proof)
    end

    # Keylogger take-back: the object a planted proof names (on), or with no on any object that
    # takes the item (by id, type or name, as the fit is judged), has takeBack.
    def take_back_target?(proof)
      on = proof['on']
      if CaptureModel.present_string?(on)
        found = planted_target_object(on.to_s)
        return !take_back_setting(found && found[:object]).nil?
      end
      planted = proof['planted'].to_s
      item = CredentialModel.item_definition(scenario_data, planted) || { 'id' => planted }
      Array(scenario_data['rooms']&.values).any? do |room|
        room.is_a?(Hash) && Array(room['objects']).any? do |obj|
          obj.is_a?(Hash) && take_back_setting(obj) && CaptureModel.object_takes_item?(obj, item)
        end
      end
    end

    # An account holder whose proofs latch, with a proven credential capture stored for its
    # username (the server's record, never a client claim alone).
    def latched_account_capture?(npc, proofs)
      return false unless proofs.any? { |proof| latched_proof?(proof) }

      user = self.class.normalise_username(npc.dig('creds', 'username'))
      record = player_state['seCaptures']
      return false unless record.is_a?(Hash) && user.present?

      record.each_value.any? do |entry|
        entry.is_a?(Hash) && entry['proven'] == true && (entry['kind'] || 'credential') == 'credential' &&
          entry['address'].is_a?(String) && self.class.normalise_username(entry['address']) == user
      end
    end

    private

    # A record whose `on` no longer resolves takes the first room in hideable.rooms.
    def hidden_entry_for(entry, defn)
      spot = HidingSpots.resolve_spot(defn, entry['on'].to_s, method(:planted_target_object))
      { 'item' => entry['item'], 'on' => entry['on'], 'room' => spot ? spot[:room] : defn['rooms'].first }
    end

    public

    # Whether one authored proof holds, from server state only.
    def capture_proof_holds?(proof)
      case CaptureModel.proof_kind(proof)
      when 'planted'
        on = proof['on']
        in_room = proof['inRoom']
        planted = Array(player_state['plantedItems']).any? do |entry|
          entry.is_a?(Hash) && entry['item'] == proof['planted'] && (on.nil? || entry['on'] == on) &&
            (in_room.nil? || planted_entry_room(entry) == in_room)
        end
        # Rogue WiFi: inRoom (where the record sits now) and whileGlobals (story flags) narrow it
        planted &&= proof_globals_hold?(proof['whileGlobals'])
        foothold = CaptureModel.present_string?(on) && in_room.nil? && proof['whileGlobals'].nil? &&
                   Array(player_state['gainedFootholds']).include?(on)
        planted || foothold
      when 'dropped'
        # EH1 blank cards: a card made with a flawed page gives nothing when it is looked at
        Array(player_state['droppedItems']).include?(proof['dropped']) && !card_flaw(proof['dropped'])
      when 'session'
        Array(player_state['signedInPcs']).include?(proof['session'])
      else
        false
      end
    rescue ActiveRecord::ActiveRecordError
      raise # a failed query has aborted the transaction: nothing to carry on with
    rescue StandardError => e
      # Fails closed. This runs inside sync_state, where the browser resends a capture until it is
      # answered: raising here would roll back that sync and every later one.
      Rails.logger.error("[BreakEscape] capture proof check failed: #{e.class}: #{e.message.to_s[0, 200]}")
      false
    end

    def capture_proofs_for(npc)
      CaptureModel.proofs_for(npc, scenario_data)
    end

    def scenario_declares_capture_proofs?
      CaptureModel.declares_proofs?(scenario_data)
    end

    # Whether an account's password opens something: the account is admitted at a sign-in PC
    # (a room object login_pc? accepts; a PC with no access list admits every account), or, in a
    # scenario with networks, at a share whose access list admits it. A share with no access
    # list is reached by a foothold alone, so the password adds nothing there. Also when the
    # password is the code of a password or PIN lock anywhere in the scenario
    # (CaptureModel.password_opens_lock?, which the validator shares).
    def account_password_opens_something?(npc)
      return true if CaptureModel.password_opens_lock?(npc, scenario_data)

      pcs =AccessIdentities.room_objects(scenario_data).map { |entry| entry[:object] }.select { |obj| self.class.login_pc?(obj) }
      return true if pcs.any? { |pc| pc_admits_account?(pc, npc) }
      return false unless network_scenario?

      NetworkModel.resources(scenario_data).values.any? do |resource|
        !resource['access'].nil? && resource_acl_admits?(resource, npc)
      end
    end

    # The account check inside account_capture_passwords: in a scenario that declares proofs,
    # an account whose password opens something is served only once one of its proofs holds.
    # Elsewhere every account is served as before, with an info line when it has no proof.
    def account_capture_served?(npc)
      proofs = capture_proofs_for(npc)
      unless scenario_declares_capture_proofs?
        if proofs.empty?
          Rails.logger.info "[BreakEscape] capture_secrets: account #{npc['id']} served without a capture proof (scenario declares none)"
        end
        return true
      end
      return true unless account_password_opens_something?(npc)

      proofs.any? { |proof| capture_proof_holds?(proof) } || latched_account_capture?(npc, proofs)
    end

    # The capture target ids the scenario declares (CaptureModel.declared_target_ids).
    # A heard share (slice 9.2 sub-slice H) declares its sharer too (review R1 m2), so both
    # readers, capture_secrets_for_client and NetworkAccess#account_capture_usernames, agree.
    def declared_capture_target_ids
      shared = Array(player_state['sharedLogins']).select { |id| id.is_a?(String) }
      CaptureModel.declared_target_ids(scenario_data).to_set | shared
    end

    # --- Server-owned capture record (sync deltas R2, 6a) -----------------------------------
    #
    # The record lives in player_state['seCaptures'] = { targetId => entry }, each entry
    # { targetId, roleLabel, address, kind, host, note, at, proven }. Every field but `at` and
    # `proven` is taken from the scenario (CaptureModel.capture_candidates), so the server owns
    # it: the client names the target and the kind and chooses between the candidate values the
    # writers allow, nothing more. Under 6a every entry is stored proven: true (everything is
    # revealable); 6b computes `proven`. None of these methods saves; the caller saves once.
    # They take `scenario:` explicitly because the sync_state row lock loads a narrow column set
    # without scenario_data.

    # Record one client-claimed capture. Returns { result: :recorded | :already | :refused,
    # entry:, reason: }.
    def record_capture!(input, scenario:, by: :client)
      return { result: :refused, reason: 'invalid' } unless input.is_a?(Hash)

      target_id = input['targetId']
      return { result: :refused, reason: 'invalid' } unless valid_capture_target_id?(target_id)

      kind = input['kind']
      kind = 'credential' if kind.nil? || kind == ''
      return { result: :refused, reason: 'invalid' } unless CaptureModel::CAPTURE_KINDS.include?(kind)

      %w[address host roleLabel].each do |field|
        value = input[field]
        next if value.nil?
        return { result: :refused, reason: 'invalid' } unless value.is_a?(String) && value.length <= CaptureModel::MAX_CAPTURE_FIELD_CHARS
      end

      record = (player_state['seCaptures'] ||= {})
      return { result: :already, entry: record[target_id] } if record[target_id].is_a?(Hash)

      # Attachment foothold (m6): the server records this target's foothold from its own landing only
      if by == :client && kind == 'foothold' && server_phish_foothold_target?(scenario, target_id)
        return { result: :refused, reason: 'invalid' }
      end
      if by == :client && !CaptureModel.client_target_ids(scenario).include?(target_id)
        return record_heard_or_refuse(target_id, scenario: scenario)
      end

      candidates = CaptureModel.capture_candidates(scenario, target_id, kind)
      return { result: :refused, reason: 'invalid' } if candidates.empty?

      chosen = pick_capture_candidate(candidates, input)
      # 6a stored proven: true on every entry (everything was revealable, as today). 6b computes
      # it: a credential whose phish evidence or capture proof does not yet hold is stored
      # proven: false and stamped later (stamp_proven_captures!) once the evidence reaches the
      # server. A foothold, and a credential with no evidence to wait on, is proven at once.
      proven = capture_evidence_holds?(chosen[:fields], scenario: scenario)
      entry = store_capture_entry(record, chosen[:fields], proven: proven)
      { result: :recorded, entry: entry }
    end

    # Record the capture of a heard share from the server's own composition, first wins.
    def record_shared_login!(npc_id, scenario:, workaround: nil, at: nil)
      record = (player_state['seCaptures'] ||= {})
      return { result: :already, entry: record[npc_id] } if record[npc_id].is_a?(Hash)

      capture = CaptureModel.shared_login_capture(scenario, npc_id, workaround: workaround)
      return { result: :refused, reason: 'invalid' } unless capture

      entry = { 'targetId' => capture['targetId'], 'kind' => capture['kind'], 'address' => capture['address'],
                'note' => capture['note'], 'at' => (at.is_a?(Numeric) ? at : capture_now_ms), 'proven' => true }
      record[npc_id] = entry
      { result: :recorded, entry: entry }
    end

    # Record every sharedLogins id whose NPC still has a share_login workaround and has no record
    # entry (the bootstrap backfill). Returns whether anything changed.
    def record_shared_logins!(scenario:)
      changed = false
      record = (player_state['seCaptures'] ||= {})
      Array(player_state['sharedLogins']).each do |npc_id|
        next unless npc_id.is_a?(String)
        next if record[npc_id].is_a?(Hash)
        next unless CaptureModel.share_login_npc?(scenario, npc_id)

        result = record_shared_login!(npc_id, scenario: scenario)
        changed = true if result[:result] == :recorded
      end
      changed
    end

    # Cheap predicate (player_state + scenario NPC list) for the locked bootstrap step.
    def unrecorded_shared_logins?(scenario: scenario_data)
      record = player_state['seCaptures']
      rec = record.is_a?(Hash) ? record : {}
      Array(player_state['sharedLogins']).any? do |npc_id|
        npc_id.is_a?(String) && !rec[npc_id].is_a?(Hash) && CaptureModel.share_login_npc?(scenario, npc_id)
      end
    end

    # --- Phish evidence: landing-page build route (Route 1) ---------------------------------
    #
    # docs/achitechture/PHISH_EVIDENCE_SERVER_PLAN.md sections 3.1, 3.2, 4. The server records the
    # landing-page build itself, in player_state['seLandingPages'] = { pageId => entry }, each
    # { pageId, targetId, choices, credibility, meetsThreshold, built: true, at }. The client's
    # choices are validated field by field against the page's own authored menus (the same
    # closed-menu discipline pick_capture_candidate applies to a capture), and the verdict is
    # recomputed with BreakEscape::PhishScore, never taken from the body (the body carries no
    # score). This chunk only writes the store; nothing reads it for the gate yet (the reader
    # change and the capture re-stamp land later in the build order, plan section 14).

    # Record one client-claimed landing-page build, server-verified. Returns
    # { result: :recorded, entry: } or { result: :refused, reason: 'invalid' }. Does not save;
    # the route wrapper saves once. First-wins on the page, last-score-wins on a rebuild (a repeat
    # build with different choices replaces choices/credibility/meetsThreshold, keeping built).
    def record_landing_page_build!(input, scenario:)
      return { result: :refused, reason: 'invalid' } unless input.is_a?(Hash)

      page_id = input['pageId']
      return { result: :refused, reason: 'invalid' } unless valid_capture_target_id?(page_id)

      page_def = CaptureModel.landing_page(scenario, page_id)
      return { result: :refused, reason: 'invalid' } unless page_def.is_a?(Hash)

      target_id = input['targetId']
      return { result: :refused, reason: 'invalid' } unless valid_landing_target?(page_def, target_id, scenario)

      choices = input['choices']
      return { result: :refused, reason: 'invalid' } unless valid_build_choices?(page_def, choices)

      verdict = recompute_page_verdict?(scenario, page_id) ? BreakEscape::PhishScore.score(page_def, choices, target_id.to_s) : nil
      meets = verdict ? verdict[:meets_threshold] == true : false
      credibility = verdict ? verdict[:credibility] : nil

      store = (player_state['seLandingPages'] ||= {})
      existing = store[page_id]
      # A+B R2 minor 1: a reload re-drive must never downgrade a recorded build. The reload re-drive
      # marks its body redrive:true; the server trusts that flag only in the downgrade-refusing
      # direction, so a client global that drifted weaker than a correct server build cannot launder
      # a weaker verdict over it on reload. A normal rebuild (no flag) stays last-wins, so an honest
      # deliberate weaken, and an honest improve-after-weak (live case f), both still apply.
      if input['redrive'] == true && existing.is_a?(Hash) && existing['meetsThreshold'] == true &&
         redrive_downgrade?(existing, meets, credibility)
        return { result: :already, entry: existing }
      end

      entry = {
        'pageId' => page_id, 'targetId' => target_id.to_s,
        'choices' => normalise_build_choices(choices),
        'credibility' => credibility, 'meetsThreshold' => meets,
        'built' => true, 'at' => capture_now_ms
      }
      store[page_id] = entry
      { result: :recorded, entry: entry }
    end

    # Whether a re-drive's recomputed verdict is weaker than the recorded build (A+B R2 minor 1):
    # the new verdict fails the threshold, or scores a lower credibility than the recorded one. An
    # equal or stronger re-drive replaces in place (a no-op for identical choices).
    def redrive_downgrade?(existing, meets, credibility)
      return true unless meets

      existing_cred = existing['credibility']
      existing_cred.is_a?(Numeric) && credibility.is_a?(Numeric) && credibility < existing_cred
    end

    # Route-facing wrapper (POST se/landing_page): validate, record, save, and answer the shape
    # the controller renders.
    def build_landing_page!(input)
      result = record_landing_page_build!(input, scenario: scenario_data)
      if result[:result] == :refused
        return { status: :unprocessable_entity, body: { success: false, reason: result[:reason] || 'invalid' } }
      end

      save!
      entry = result[:entry]
      { status: :ok, body: { success: true, pageId: entry['pageId'],
                             meetsThreshold: entry['meetsThreshold'], credibility: entry['credibility'] } }
    end

    # --- Phish evidence: phish send route (Route 2) -----------------------------------------
    #
    # docs/achitechture/PHISH_EVIDENCE_SERVER_PLAN.md sections 3.3, 5, 13. The server records each
    # phish send in player_state['sePhishSends'] = { "targetId/kitId" => entry }, each
    # { targetId, kitId, pageId, landed, at }. Under the settled lighter gate (decision two,
    # section 13) `landed` is true exactly when the kit's landing page is server-recorded built by
    # Route 1 with the server's own meetsThreshold holding: the route resolves NO account and
    # judges NO message. The composed message is validated field by field against the target's
    # authored accounts and payload kits as hostile-input hygiene only (like a typed lock code); it
    # never decides `landed`. The body's `landed` is ignored. Nothing reads sePhishSends for the
    # gate yet (the reader change is a later chunk, plan section 14); the re-stamp here runs the
    # existing client-evidence reader, so honest play is unaffected.

    # Record one client-claimed phish send, server-verified. Returns
    # { result: :recorded|:already, entry:, retryable: } or { result: :refused, reason: 'invalid' }.
    # Does not save; the route wrapper saves once. First-wins on landed:true (a later send cannot
    # un-land an earlier success), last-wins while still landed:false (a resend after the page is
    # built overwrites the earlier miss). `retryable` is true only when no built page is recorded
    # yet (the send arrived before Route 1 committed); a built-but-weak page is a permanent miss.
    def record_phish_send!(input, scenario:)
      return { result: :refused, reason: 'invalid' } unless input.is_a?(Hash)

      target_id = input['targetId']
      return { result: :refused, reason: 'invalid' } unless valid_capture_target_id?(target_id)
      return { result: :refused, reason: 'invalid' } unless CaptureModel.phish_target_ids(scenario).include?(target_id)

      kit_id = input['kitId']
      return { result: :refused, reason: 'invalid' } unless valid_capture_target_id?(kit_id)
      kit = CaptureModel.link_payload_kit(scenario, kit_id)
      return { result: :refused, reason: 'invalid' } unless kit.is_a?(Hash)

      return { result: :refused, reason: 'invalid' } unless valid_send_message?(scenario, input)

      page_id = kit['landingPageId']
      page = player_state.dig('seLandingPages', page_id)
      page_built = page.is_a?(Hash) && page['built'] == true
      # Shared with the legacy migration (chunk B): one definition of a landed build, so Route 2
      # and the imported send never diverge (plan section 5; chunk B review minor 3). A page built
      # for somebody else is an ordinary miss, answered like a built-but-weak page.
      landed = phish_page_build_landed?(page) &&
               !phish_page_built_for_someone_else?(page, CaptureModel.landing_page(scenario, page_id), target_id)

      store = (player_state['sePhishSends'] ||= {})
      key = "#{target_id}/#{kit_id}"
      existing = store[key]
      return { result: :already, entry: existing, retryable: false } if existing.is_a?(Hash) && existing['landed'] == true

      entry = { 'targetId' => target_id.to_s, 'kitId' => kit_id.to_s, 'pageId' => page_id,
                'landed' => landed, 'at' => capture_now_ms }
      store[key] = entry
      { result: :recorded, entry: entry, retryable: !page_built }
    end

    # Route-facing wrapper (POST se/phish_send): validate, record the send, re-stamp any capture
    # whose evidence now holds, save once, and answer. The answer carries the send verdict plus,
    # in the sync's captures shape, any capture this send freshly made revealable (plan section 6);
    # a send that arrived before its build returns retryable so the client re-posts once.
    def send_phish!(input)
      result = record_phish_send!(input, scenario: scenario_data)
      if result[:result] == :refused
        return { status: :unprocessable_entity, body: { success: false, reason: result[:reason] || 'invalid' } }
      end

      before = proven_capture_target_ids
      stamp_proven_captures!(scenario: scenario_data)
      save!

      entry = result[:entry]
      landed = entry['landed'] == true
      body = { success: true, targetId: entry['targetId'], kitId: entry['kitId'],
               pageId: entry['pageId'], landed: landed }
      unless landed
        if result[:retryable]
          body[:reason] = 'page_not_built_yet'
          body[:retryable] = true
        else
          body[:reason] = 'page_below_threshold'
        end
      end

      newly = proven_capture_target_ids - before
      if newly.any?
        cleaned = captures_for_client(scenario: scenario_data)
        answers = {}
        newly.each { |tid| answers[tid] = cleaned[tid] if cleaned.key?(tid) }
        body[:captures] = answers if answers.any?
      end
      { status: :ok, body: body }
    end

    # The set of currently-proven credential targetIds, for a before/after diff around a stamp.
    def proven_capture_target_ids
      record = player_state['seCaptures']
      return [] unless record.is_a?(Hash)

      record.filter_map { |target_id, entry| target_id if entry.is_a?(Hash) && entry['proven'] == true }
    end

    # Validate a phish send's composed message against the scenario's authored accounts and payload
    # kits (plan section 3.3 step 3). Hostile-input hygiene only: it bounds the body to authored
    # options and caps id/slot lengths so a tampered body cannot inject arbitrary data or raise; it
    # does NOT judge the message and does not feed `landed`. An unset (nil) field passes, as an
    # honest composition may omit optional fields.
    def valid_send_message?(scenario, input)
      from_account = input['fromAccount']
      unless from_account.nil?
        return false unless valid_choice_id?(from_account)
        return false unless CaptureModel.mail_account_ids(scenario).include?(from_account)
      end

      %w[link attachment].each do |key|
        value = input[key]
        next if value.nil?
        return false unless valid_choice_id?(value)
        return false unless CaptureModel.payload_kit_id?(scenario, value)
      end

      # headerFrom is the claimed sender (plan section 5 step 3). A string form must name an
      # authored account; the composer's object form ({ account: true } or { name, address } of
      # authored slot values) is bounded. nil passes.
      return false unless valid_header_from?(scenario, input['headerFrom'])

      return false unless bounded_string_map?(input['slots'])
      return false unless bounded_string_map?(input['templates'])
      return false unless bounded_info_map?(input['linkInfo'])

      # The remaining free-text fields are never stored and never judged, but a tampered body must
      # not carry an arbitrarily large value (plan section 5, chunk A review minor 5). nil or empty
      # passes; anything else is a string capped at the id length. `to` stays an address, not an
      # authored id, so it is only length-capped, not menu-checked (keeps the superset honest).
      %w[to subject linkText attachmentKind inReplyTo].each do |key|
        return false unless length_capped?(input[key])
      end

      true
    end

    # Whether a composed headerFrom is bounded. nil passes; a string must be an authored account; a
    # Hash (the client's composed form) must have bounded keys and only nil/boolean/bounded-string
    # values, so an oversized name or address is refused without rejecting an honest send.
    def valid_header_from?(scenario, value)
      return true if value.nil?
      if value.is_a?(String)
        return false unless valid_choice_id?(value)

        return CaptureModel.mail_account_ids(scenario).include?(value)
      end
      return false unless value.is_a?(Hash)

      value.all? do |key, v|
        next false unless valid_choice_id?(key)
        next true if v.nil? || v == true || v == false

        v.is_a?(String) ? valid_choice_id?(v) : false
      end
    end

    # nil or empty passes; otherwise a string capped at the id length. For free-text fields the gate
    # neither stores nor reads, so only size matters.
    def length_capped?(value)
      value.nil? || (value.is_a?(String) && value.length <= CaptureModel::MAX_CAPTURE_TARGET_CHARS)
    end

    # A bounded info object (linkInfo): nil passes; otherwise a Hash of bounded keys whose values
    # are nil, boolean, numeric, or a length-capped string. A nested object or oversized string is
    # refused. Lenient on scalar types so an honest linkInfo (domainId/pageId/domain strings) passes.
    def bounded_info_map?(map)
      return true if map.nil?
      return false unless map.is_a?(Hash)

      map.all? do |key, value|
        next false unless valid_choice_id?(key)

        case value
        when nil, true, false, Numeric then true
        when String then value.length <= CaptureModel::MAX_CAPTURE_TARGET_CHARS
        else false
        end
      end
    end

    # A nil map passes; otherwise every key and string value must be a bounded choice id (shape and
    # length cap), and a non-string leaf is refused. Keeps a hostile slots/templates object bounded
    # without a deep authored-value match (the gate does not read these).
    def bounded_string_map?(map)
      return true if map.nil?
      return false unless map.is_a?(Hash)

      map.all? do |key, value|
        next false unless valid_choice_id?(key)
        next true if value.nil?

        value.is_a?(String) ? valid_choice_id?(value) : false
      end
    end

    # Whether an old save still holds a non-empty legacy globalVariables.se_captures to migrate.
    def legacy_captures?
      legacy = player_state.dig('globalVariables', 'se_captures')
      legacy.is_a?(Hash) && legacy.any?
    end

    # Move a legacy globalVariables.se_captures map into player_state['seCaptures'] once (a data
    # move inside player_state, no schema change), then delete the global. A declared target goes
    # through the candidate match and keeps its stored `at`; a heard share in sharedLogins is
    # recorded from the server's composition; any other target is dropped. First wins. Returns
    # whether anything changed.
    #
    # A phish target's capture is never proven on the client global alone: it follows the same
    # server-store path as a live capture, recorded proven only when the re-derived build evidence
    # holds (capture_evidence_holds?). In the bootstrap pass the stores are usually still empty at
    # this point, so the entry is recorded unproven; the same locked pass then runs
    # migrate_legacy_phish_evidence! (fills seLandingPages / sePhishSends) and stamp_proven_captures!
    # (stamps it), so an honest legacy save is proven on its first bootstrap and a weak or forged one
    # is withheld (run_bootstrap_writers! order, game.rb). A non-phish capture has no server
    # re-derivation to defer to, so it keeps the old-rules grandfather (proven: true).
    def migrate_legacy_captures!(scenario:)
      globals = player_state['globalVariables']
      legacy = globals.is_a?(Hash) ? globals['se_captures'] : nil
      unless legacy.is_a?(Hash)
        return false unless globals.is_a?(Hash) && globals.key?('se_captures')

        globals.delete('se_captures')
        return true
      end

      record = (player_state['seCaptures'] ||= {})
      legacy.each do |target_id, entry|
        next if record[target_id].is_a?(Hash)
        next unless entry.is_a?(Hash)

        at = entry['at']
        if CaptureModel.share_login_npc?(scenario, target_id) && Array(player_state['sharedLogins']).include?(target_id)
          record_shared_login!(target_id, scenario: scenario, at: at)
        elsif CaptureModel.client_target_ids(scenario).include?(target_id)
          kind = entry['kind']
          kind = 'credential' if kind.nil? || kind == ''
          candidates = CaptureModel.capture_candidates(scenario, target_id, kind)
          next if candidates.empty?

          chosen = pick_capture_candidate(candidates, entry)
          proven = if CaptureModel.phish_target_ids(scenario).include?(target_id)
                     capture_evidence_holds?(chosen[:fields], scenario: scenario)
          else
                     true
          end
          stored = store_capture_entry(record, chosen[:fields], proven: proven)
          stored['at'] = at if at.is_a?(Numeric)
        end
      end

      globals.delete('se_captures')
      true
    end

    # --- legacy phish evidence: a one-time import (plan sections 9, 9.1) --------------------
    #
    # A save made before the phish-evidence server stores existed holds its build and send facts
    # in the client global globalVariables.se_landing_pages, not in seLandingPages / sePhishSends.
    # On the first bootstrap that holds scenario_data, migrate it once: re-derive the build verdict
    # with PhishScore from the stored choices (never trusting the old meetsThreshold), and import a
    # landed send off the save's own durable victim.submitted marker, gated on that re-derived
    # build. No stored sent mail is consulted (the mailbox cap can trim it), and no client landed is
    # trusted. Mirrors migrate_legacy_captures!: a data move inside player_state, no schema change.

    # Whether an old save still holds legacy phish evidence to import: a non-empty
    # globalVariables.se_landing_pages with the migration not yet run. player_state alone (no
    # scenario), so it is a cheap predicate for bootstrap_state_needs_write? (plan section 9.1).
    def legacy_phish_evidence?
      return false if player_state['phishEvidenceMigrated'] == true

      legacy = player_state.dig('globalVariables', 'se_landing_pages')
      legacy.is_a?(Hash) && legacy.any?
    end

    # Import the legacy phish evidence into the two server-owned stores once, gated on a top-level
    # server-owned phishEvidenceMigrated flag. Ordered before stamp_proven_captures! in
    # run_bootstrap_writers!, so the stamp in the same locked pass picks up the migrated evidence.
    # Returns whether anything changed. Idempotent: the entry guard returns at once once the flag is
    # set (the lock can be taken by any other writer's predicate, and this migration leaves
    # se_landing_pages in place for the builder UI, so without the guard it would re-read that
    # client-writable global on every later locked bootstrap).
    def migrate_legacy_phish_evidence!(scenario:)
      return false if player_state['phishEvidenceMigrated'] == true

      legacy = player_state.dig('globalVariables', 'se_landing_pages')
      if legacy.is_a?(Hash) && legacy.any?
        land_store = (player_state['seLandingPages'] ||= {})
        send_store = (player_state['sePhishSends'] ||= {})

        legacy.each do |page_id, rec|
          next unless valid_capture_target_id?(page_id)
          next unless rec.is_a?(Hash) && rec['built'] == true

          page_def = CaptureModel.landing_page(scenario, page_id)
          next unless page_def.is_a?(Hash)

          choices = rec['choices']
          # Off-menu or absent choices migrate as not built: the player rebuilds, honest play
          # reaches it again (plan section 9).
          next unless valid_build_choices?(page_def, choices)

          target_id = rec['targetId']
          next unless valid_landing_target?(page_def, target_id, scenario)

          # Re-derive the build verdict (first-wins per page), storing the server's own
          # meetsThreshold, never the old record's. A forged meetsThreshold: true over junk choices
          # migrates to the server verdict computed from those choices.
          build = (land_store[page_id] ||= migrated_build_entry(scenario, page_def, page_id, target_id, choices, rec))

          # Import the landed send off the durable victim.submitted marker, gated on the re-derived
          # build above. No stored sent mail is consulted.
          victim = rec['victim']
          next unless victim.is_a?(Hash) && victim['submitted'] == true
          next unless CaptureModel.phish_target_ids(scenario).include?(target_id.to_s)

          info = CaptureModel.page_evidence_kits(scenario)[page_id]
          # page_evidence_kits already keeps only present-string kit ids (capture_model.rb).
          kit_ids = info ? Array(info[:kits]) : []
          next if kit_ids.empty?

          kit_id = kit_ids.min
          landed = phish_page_build_landed?(build) && !phish_page_built_for_someone_else?(build, page_def, target_id)
          key = "#{target_id}/#{kit_id}"
          existing = send_store[key]
          # First-wins on landed: true; a later live Route 2 send for the same target/kit credits once.
          next if existing.is_a?(Hash) && existing['landed'] == true

          send_store[key] = {
            'targetId' => target_id.to_s, 'kitId' => kit_id, 'pageId' => page_id,
            'landed' => landed, 'at' => migrated_at(rec)
          }
        end
      end

      # Runs a single time: set the flag whatever the save held, so a later locked bootstrap never
      # re-reads the client-writable se_landing_pages global (plan section 9.1).
      player_state['phishEvidenceMigrated'] = true
      true
    end

    # The record for the browser: every entry (bar a flawed card's) without the server-only keys (proven) and never a
    # secret. The bootstrap and every sync answer use this shape. Reads se_captures_record, so an
    # old save whose captures still sit in the legacy global reads through in place until the
    # bootstrap migrates them.
    def captures_for_client(scenario: nil)
      record = se_captures_record
      out = {}
      record.each do |target_id, entry|
        next unless entry.is_a?(Hash)
        # A flawed card: the player was told nothing came of it, so no row until a card works.
        # Read from the entry, so it needs no scenario.
        next if entry['flawed'] == true && entry['proven'] != true

        cleaned = { 'targetId' => (entry['targetId'] || target_id), 'kind' => (entry['kind'] || 'credential') }
        %w[roleLabel address host note at].each { |k| cleaned[k] = entry[k] if entry.key?(k) && !entry[k].nil? }
        out[target_id] = cleaned
      end
      out
    end

    # --- 6b: reveal/proof gating ------------------------------------------------------------
    #
    # Under 6a every entry is stored proven: true, so everything is revealable as soon as it is
    # recorded (as today). 6b closes that window: a capture recorded on a client claim alone is
    # no longer served until its evidence holds. The readers (capture_secrets_for_client,
    # NetworkAccess#account_capture_usernames) serve an entry only when capture_revealable? is
    # true. None of these methods saves; the caller saves once.

    # Whether a stored entry's evidence holds now. A foothold (and any non-credential) reveals
    # nothing, so it always holds. For a credential:
    #   part 2 (phish): when the entry's address is a landing page's capture address, or the
    #     target is a phish target with exactly one page secret (the single-secret fallback), the
    #     server must hold that page's build record (built, meetsThreshold) in seLandingPages and a
    #     landed send to this target carrying one of the page's link kits in sePhishSends, both
    #     server-owned stores written only by the two gated routes (plan section 6);
    #   part 3 (proofs): when the target's capture proofs are not empty, one of them must hold.
    # Every other credential holds.
    def capture_evidence_holds?(entry, scenario:)
      return true unless entry.is_a?(Hash)

      kind = entry['kind'] || 'credential'
      return true unless kind == 'credential'

      target_id = entry['targetId']
      page_id = phish_evidence_page_for(entry, scenario)
      if page_id
        return false unless phish_page_evidence_holds?(page_id, target_id, scenario)
      end

      # Part 3 (6b review n1): a non-empty proof list must have one proof hold, even for an account
      # whose password opens nothing. This is stricter than main's account pass
      # (account_capture_served? short-circuits when account_password_opens_something? is false), so
      # a credential with a captureProof whose password opens nothing is withheld until the proof
      # holds. The direction is safe (it only ever withholds, never over-serves) and no authored
      # scenario hits it today; kept deliberately and logged here and in the build log.
      proofs = CaptureModel.target_capture_proofs(scenario, target_id)
      if proofs.any?
        return false unless proofs.any? { |pr| capture_proof_holds?(pr) }
      end

      true
    end

    # entry['proven'] once stamped, else whether the evidence holds now (an honest capture whose
    # evidence arrived a moment after it is served the instant the evidence is there).
    def capture_revealable?(entry, scenario:)
      return false unless entry.is_a?(Hash)
      return true if entry['proven'] == true

      capture_evidence_holds?(entry, scenario: scenario)
    end

    # Stamp proven: true on each stored entry whose evidence now holds. droppedItems, signedInPcs
    # and gainedFootholds only grow; plantedItems shrinks on a take-back, which stamps first, and
    # an inRoom or whileGlobals proof can stop holding. A stamp is never removed. The phish evidence now lives in the two server-owned stores, written only by
    # the two gated routes (each of which re-stamps), and the bootstrap stamp picks up a migrated
    # legacy save. No save; the caller saves. Returns whether anything changed.
    def stamp_proven_captures!(scenario:)
      record = player_state['seCaptures']
      return false unless record.is_a?(Hash)

      changed = false
      record.each_value do |entry|
        next unless entry.is_a?(Hash)
        next if entry['proven'] == true
        next unless capture_evidence_holds?(entry, scenario: scenario)

        entry['proven'] = true
        changed = true
      end
      changed
    end

    # Cheap-first predicate for the bootstrap lock (SYNC_DELTAS_PLAN 2.4): true only when some
    # unproven entry's evidence holds now. Returns false at once when nothing is unproven.
    def stampable_captures?(scenario: scenario_data)
      return false unless unproven_captures?

      record = player_state['seCaptures']
      record.each_value.any? do |entry|
        entry.is_a?(Hash) && entry['proven'] != true &&
          capture_evidence_holds?(entry, scenario: scenario)
      end
    end

    # Cheap: whether any stored entry is not yet proven (player_state alone).
    def unproven_captures?
      record = player_state['seCaptures']
      record.is_a?(Hash) && record.each_value.any? { |entry| entry.is_a?(Hash) && entry['proven'] != true }
    end

    private

    # Q1 (plan section 16): option A, the recommendation. Recompute the page verdict for every
    # scenario, one code path. The server owns the page score outright, so it never trusts a
    # client verdict. Switching to option B (recompute only when the page's served secret is
    # protected) is this one predicate returning false for an unprotected page.
    def recompute_page_verdict?(_scenario, _page_id)
      true
    end

    # Whether a build's targetId is one the page is authored for: a key of the page's targets
    # map, or a declared phish target (plan section 3.2 step 2).
    def valid_landing_target?(page_def, target_id, scenario)
      return false unless valid_capture_target_id?(target_id)

      targets = page_def['targets']
      return true if targets.is_a?(Hash) && targets.key?(target_id)

      CaptureModel.phish_target_ids(scenario).include?(target_id)
    end

    # Validate the build choices field by field against the page's authored menus (plan section
    # 3.2 step 3). A value naming something off the menu is refused; an unset (nil) choice is
    # allowed, as the scorer treats it. The fake-check variant validates choices.check.
    def valid_build_choices?(page_def, choices)
      return false unless choices.is_a?(Hash)
      return valid_check_choices?(page_def, choices['check']) if page_def['pageType'] == 'fakeCheck'

      return false unless choice_on_menu_or_nil?(choices['brand'], landing_menu_ids(page_def['brands']))
      return false unless valid_purpose_choice?(page_def, choices['purpose'])
      # logo and padlock are fixed closed option sets, not page-authored menus (plan section 3.2
      # step 3); a page need not author a `logos` list. An unrecognised logo only scores zero on
      # recompute, so this guards shape and hostile input, not the gate.
      return false unless choice_on_menu_or_nil?(choices['logo'], LANDING_LOGO_IDS)
      return false unless choice_on_menu_or_nil?(choices['wording'], landing_menu_ids(page_def['wordings']))
      return false unless valid_build_padlock?(choices['padlock'])
      return false unless valid_build_fields?(page_def, choices['fields'])
      # The domain must resolve to an option under the chosen brand (same resolver the scorer
      # uses), so a stored build can never be the guard's blocked case.
      return false if choices['domainId'].nil?
      return false unless valid_choice_id?(choices['domainId'])

      !BreakEscape::PhishScore.find_domain_option(page_def, choices['brand'], choices['domainId']).nil?
    end

    # The fixed logo closed set (landing-page-model.js scoreLogo recognises crisp/blurry/stretched,
    # anything else scores zero; the builder also offers 'none').
    LANDING_LOGO_IDS = Set['crisp', 'blurry', 'stretched', 'none'].freeze
    # Fallback purpose ids for a page that authors no purposes menu.
    LANDING_PURPOSE_FALLBACK_IDS = Set['signin', 'expired', 'payslip'].freeze
    # The form fields the builder offers for a page that authors no fields list: the keys of
    # FIELD_LABELS in landing-page-model.js (se_landing_page_build_test.rb checks they match).
    LANDING_FIELD_FALLBACK_IDS = Set['email', 'password', 'one_time_code', 'card_number', 'ni_number'].freeze

    # purpose validates against the page's authored purposes menu when it has one, else the fixed
    # fallback (plan section 3.2 step 3 groups purpose with the closed option sets).
    def valid_purpose_choice?(page_def, value)
      ids = landing_menu_ids(page_def['purposes'])
      ids = LANDING_PURPOSE_FALLBACK_IDS if ids.empty?
      choice_on_menu_or_nil?(value, ids)
    end

    def valid_check_choices?(page_def, check)
      return false unless check.is_a?(Hash)

      menus = page_def['check'].is_a?(Hash) ? page_def['check'] : {}
      choice_on_menu_or_nil?(check['hostId'], landing_menu_ids(menus['hosts'])) &&
        choice_on_menu_or_nil?(check['pretextId'], landing_menu_ids(menus['pretexts'])) &&
        choice_on_menu_or_nil?(check['stepsId'], landing_menu_ids(menus['steps'])) &&
        choice_on_menu_or_nil?(check['urgencyId'], landing_menu_ids(menus['urgencies']))
    end

    # The id set of an authored menu list ([{ 'id' => .. }, ..]).
    def landing_menu_ids(list)
      Array(list).filter_map { |opt| opt['id'] if opt.is_a?(Hash) && opt['id'].is_a?(String) }.to_set
    end

    # A single choice id: nil (unset) passes; otherwise a non-empty string within the cap that
    # names a value in the menu id set.
    def choice_on_menu_or_nil?(value, ids)
      return true if value.nil?
      return false unless valid_choice_id?(value)

      ids.include?(value)
    end

    def valid_choice_id?(value)
      value.is_a?(String) && !value.empty? && value.length <= CaptureModel::MAX_CAPTURE_TARGET_CHARS
    end

    def valid_build_padlock?(value)
      value.nil? || value == true || value == false
    end

    # fields is nil (treated as none) or an array of known field ids on the page, each within
    # the cap. Anything else is refused. A page with no fields list offers the builder's own five;
    # an authored empty list offers none.
    def valid_build_fields?(page_def, fields)
      return true if fields.nil?
      return false unless fields.is_a?(Array)

      authored = page_def['fields']
      known = authored.is_a?(Array) ? authored.grep(String).to_set : LANDING_FIELD_FALLBACK_IDS
      fields.all? { |f| valid_choice_id?(f) && known.include?(f) }
    end

    # The closed choice set stored on the build entry, mirroring landing-page-model.js normChoices:
    # the seven sign-in keys, plus the four-key `check` only when present (fake check).
    def normalise_build_choices(choices)
      c = choices.is_a?(Hash) ? choices : {}
      out = {
        'brand' => c['brand'], 'purpose' => c['purpose'], 'domainId' => c['domainId'],
        'logo' => c['logo'], 'wording' => c['wording'],
        'fields' => (c['fields'].is_a?(Array) ? c['fields'].dup : []),
        'padlock' => c['padlock'] == true
      }
      if c['check'].is_a?(Hash)
        chk = c['check']
        out['check'] = {
          'hostId' => chk['hostId'], 'pretextId' => chk['pretextId'],
          'urgencyId' => chk['urgencyId'], 'stepsId' => chk['stepsId']
        }
      end
      out
    end

    # The seLandingPages entry the legacy migration writes for one page: the server's re-derived
    # verdict (plan section 9), the same shape record_landing_page_build! stores. First-wins per
    # page (the caller only builds it when the store has no entry).
    def migrated_build_entry(scenario, page_def, page_id, target_id, choices, rec)
      verdict = recompute_page_verdict?(scenario, page_id) ? BreakEscape::PhishScore.score(page_def, choices, target_id.to_s) : nil
      {
        'pageId' => page_id, 'targetId' => target_id.to_s,
        'choices' => normalise_build_choices(choices),
        'credibility' => verdict ? verdict[:credibility] : nil,
        'meetsThreshold' => verdict ? verdict[:meets_threshold] == true : false,
        'built' => true, 'at' => migrated_at(rec)
      }
    end

    # The legacy record's own timestamp when numeric, else the migration time.
    def migrated_at(rec)
      at = rec.is_a?(Hash) ? rec['at'] : nil
      at.is_a?(Numeric) ? at : capture_now_ms
    end

    # The server's "landed" rule: a send lands exactly when its kit's landing page has been
    # recorded built by Route 1 and the server's own recomputed meetsThreshold holds. Route 2
    # (chunk A) computes landed the same way off the same seLandingPages entry; shared here so the
    # two paths cannot drift. Takes a seLandingPages entry (or nil for a page the server has no
    # build for).
    def phish_page_build_landed?(page_entry)
      page_entry.is_a?(Hash) && page_entry['built'] == true && page_entry['meetsThreshold'] == true
    end

    # Whether a page mailed to `mail_target_id` was built for somebody else. True only when all
    # three hold: the build record names a targetId; that targetId is not the mail's target; and the
    # page definition has a non-empty `targets` map that does not list the mail's target. So a page
    # with no `targets`, a page whose `targets` lists the mailed person, and a record with no
    # targetId are never a wrong-person send. The browser keeps the same rule in
    # pageBuiltForSomeoneElse (public/break_escape/js/minigames/landing-page-builder/
    # landing-page-model.js): change both together.
    def phish_page_built_for_someone_else?(page_entry, page_def, mail_target_id)
      built_for = page_entry.is_a?(Hash) ? page_entry['targetId'] : nil
      return false unless built_for.is_a?(String) && !built_for.empty?
      return false if built_for == mail_target_id.to_s

      targets = page_def.is_a?(Hash) ? page_def['targets'] : nil
      return false unless targets.is_a?(Hash) && targets.any?

      !targets.key?(mail_target_id.to_s)
    end

    # The landing page id whose part 2 evidence a credential entry needs, or nil. The entry's
    # address matching a page's capture address names that page; otherwise a phish target with
    # exactly one page secret takes that single secret's page (the reader's single-secret
    # fallback).
    def phish_evidence_page_for(entry, scenario)
      address = entry['address']
      if CaptureModel.present_string?(address)
        kits = CaptureModel.page_evidence_kits(scenario)
        match = kits.find { |_pid, info| info[:address] == address }
        return match[0] if match
      end

      phish = CaptureModel.phish_target_ids(scenario).to_set
      return nil unless phish.include?(entry['targetId'].to_s)

      secret_pages = CaptureModel.pages_with_secret(scenario)
      secret_pages.size == 1 ? secret_pages.first : nil
    end

    # Whether the two server-owned stores hold the part 2 evidence (plan section 6). The gate reads
    # only seLandingPages (the build route's record) and sePhishSends (the send route's record),
    # never the client's se_landing_pages global or mailState: the page must be recorded built with
    # the server's own meetsThreshold, and a send that landed to this target carrying one of the
    # page's authored link kits must be recorded. The derived victim submission is exactly these two
    # server facts holding together (page meetsThreshold and send landed).
    def phish_page_evidence_holds?(page_id, target_id, scenario)
      page = player_state.dig('seLandingPages', page_id)
      return false unless page.is_a?(Hash) && page['built'] == true && page['meetsThreshold'] == true

      info = CaptureModel.page_evidence_kits(scenario)[page_id]
      kit_ids = info ? Array(info[:kits]) : []
      return false if kit_ids.empty?

      Array(player_state['sePhishSends']).any? do |_key, send|
        send.is_a?(Hash) && send['landed'] == true &&
          send['targetId'].to_s == target_id.to_s && kit_ids.include?(send['kitId'])
      end
    end

    def capture_now_ms
      (Time.now.to_f * 1000).round
    end

    def valid_capture_target_id?(target_id)
      target_id.is_a?(String) && !target_id.empty? && target_id.length <= CaptureModel::MAX_CAPTURE_TARGET_CHARS
    end

    # The candidate whose client-given address/host/roleLabel all match, preferring a plain
    # candidate to an overlaid one; else the first (plain-first) candidate.
    def pick_capture_candidate(candidates, input)
      ordered = candidates.sort_by { |c| c[:source][:overlaid] ? 1 : 0 }
      ordered.find { |c| capture_candidate_matches_client?(c, input) } || ordered.first
    end

    def capture_candidate_matches_client?(candidate, input)
      %w[address host roleLabel].all? do |field|
        value = input[field]
        value.nil? || value == '' || candidate[:fields][field] == value
      end
    end

    # Store the candidate's fields whole (nothing authored is cut), with the server's `at` and
    # `proven`. Returns the stored entry.
    def store_capture_entry(record, fields, proven:)
      entry = { 'targetId' => fields['targetId'], 'kind' => fields['kind'] }
      %w[roleLabel address host note].each { |k| entry[k] = fields[k] if fields.key?(k) }
      entry['at'] = capture_now_ms
      entry['proven'] = proven
      record[fields['targetId']] = entry
      entry
    end

    # Record a heard share itself, or refuse a client claim for an undeclared target.
    def record_heard_or_refuse(target_id, scenario:)
      if CaptureModel.share_only_target?(scenario, target_id)
        return record_shared_login!(target_id, scenario: scenario) if Array(player_state['sharedLogins']).include?(target_id)

        return { result: :refused, reason: 'server_only' }
      end
      { result: :refused, reason: 'undeclared' }
    end

    # { object:, room_id: } for the room object (under rooms.<id>.objects, by id only, never by
    # name) that a plant names, or nil.
    def planted_target_object(object_id)
      rooms = scenario_data['rooms']
      return nil unless rooms.is_a?(Hash)

      rooms.each do |room_id, room|
        next unless room.is_a?(Hash) && room['objects'].is_a?(Array)

        obj = room['objects'].find { |o| o.is_a?(Hash) && o['id'].to_s == object_id }
        return { object: obj, room_id: room_id } if obj
      end
      nil
    end
  end
end
