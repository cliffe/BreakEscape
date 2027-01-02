# frozen_string_literal: true

require 'digest'

module BreakEscape
  # The Captured passwords list (tmp/handover/be0-captured/PLAN.md, sections 4 and 6): every
  # password the player holds that a Join Wi-Fi, sign-in, password lock or PIN pad screen can take,
  # and, when the player has switched hints on, whether one of them opens the thing in front of them.
  #
  # Served only by GET /captured_passwords (GamesController#captured_passwords). Built from the
  # readers that already serve these values (capture secrets, the keyring's captured, cracked and
  # reset rows, found Wi-Fi keys) plus found codes (FoundCodes) and registry passwords whose item
  # states them word for word. A pure read: nothing here writes player_state, spends an attempt or
  # takes the game lock, and no value is logged.
  #
  # `available` is worked out from the listed values only, never from a value the client sends, and
  # with the same reach checks as the real attempt. Every "no" answers the same false, so an unknown
  # target, an unreached one and a reached one nothing fits cannot be told apart.
  module CapturedPasswords
    extend ActiveSupport::Concern

    SCREENS = %w[wifi signin password pin].freeze
    LOCK_SCREENS = %w[password pin].freeze
    MAX_TARGET_CHARS = 200
    MAX_ACCOUNT_CHARS = 64
    MAX_WHERE_CHARS = 60
    MAX_ROWS = 200
    PIN_PATTERN = /\A\d+\z/.freeze

    # The page config's capturedPasswords block ({ 'text' => bool, 'pin' => bool },
    # games/show.html.erb), or nil when the mission can never give a password, so a mission that
    # declares nothing gets no button. Not part of the scenario answer. Names no value. `pin` only
    # for a PIN lock with codeFoundIn (BE0 call D1).
    def captured_passwords_flags
      return nil unless scenario_data.is_a?(Hash)

      pin = found_pin_codes_possible?
      text = pin || captured_passwords_text_possible?
      text || pin ? { 'text' => text, 'pin' => pin } : nil
    end

    # The answer of GET /captured_passwords: { rows: [...], available?: bool }. `screen` is one of
    # SCREENS (the controller refuses anything else); `target` the access point, sign-in PC, door
    # (room id) or object id; `type` 'door' or 'object' for a lock; `route` the sign-in screen's
    # route ({ foothold: } / { from: } / { relay: true } / nil); `pin_length` an optional PIN length
    # the pad already shows; `account` the username chosen on a sign-in screen, which `available`
    # alone uses. Each row: { id:, value:, source:, where:, owner?:, network? }.
    #
    # A sign-in screen leaves out a found code that only a door, drawer, safe or other pin or
    # password lock gives (judged by the lock, never by the value), unless the player holds the same
    # value from another source. It is dropped before the row cap and before `available`, so the
    # answer is the one the player would get if that code did not exist.
    def captured_passwords_for_client(screen:, target: nil, type: nil, route: nil, hints: false, pin_length: nil,
                                      account: nil)
      rows = captured_password_rows
      rows = rows.reject { |r| r[:lock_only] } if screen == 'signin'
      rows = rows.first(MAX_ROWS)
      rows = rows.select { |r| pin_row?(r[:value], pin_length) } if screen == 'pin'
      answer = { rows: rows.map { |r| r.except(:account_ids, :lock_only) } }
      answer[:available] = captured_password_available?(screen, target, type, route, rows, account) if hints
      answer
    end

    private

    # Whether the mission could ever list a text password: captures it reveals, a crackable account,
    # a desk reset, a keyed Wi-Fi network, a found code (a sign-in PC's codeFoundIn included, so a
    # mission whose only source is a sign-in note gets { text: true, pin: false }, as every such
    # mission does) or a registry password.
    def captured_passwords_text_possible?
      return true if found_codes_possible? || wifi_keys_possible?
      return true if reveal_capture_secret? && declared_capture_target_ids.any?

      registry = CredentialModel.registry(scenario_data)
      return true if registry.values.any? do |e|
        next true if e['kind'] == 'hash'
        next false unless e['kind'] == 'password'

        CredentialModel.proof_kind(e['proof']) == 'held' || local_config_proof(e)
      end

      !HelpdeskModel.forms(scenario_data).nil? &&
        account_npcs.any? { |npc| CredentialModel.present_string?(npc.dig('creds', 'resetPassword')) }
    end

    def pin_row?(value, pin_length)
      return false unless PIN_PATTERN.match?(value)

      pin_length.nil? || value.length == pin_length
    end

    # Every held password, one row per distinct value, in this order: captured, cracked, reset,
    # landing-page captures, Wi-Fi keys, registry passwords, found codes. The first source of a
    # value gives its `where`; its owner is kept when any source names one. Not capped here (the
    # caller caps after the screen's filter). `lock_only` (never served) is true while every source
    # of the value is a pin or password lock's found code.
    def captured_password_rows
      secrets = capture_secrets_for_client
      out = []
      by_value = {}
      add = lambda do |value, source, where, owner: nil, network: nil, account_id: nil, lock_only: false|
        next unless value.is_a?(String) && !value.empty?

        row = by_value[value]
        if row
          row[:owner] ||= owner if owner
          row[:account_ids] << account_id if account_id
          row[:lock_only] &&= lock_only
          next
        end

        row = { id: captured_password_id(source, value), value: value, source: source, where: captured_where(where) }
        row[:owner] = owner if owner
        row[:network] = network if network
        row[:account_ids] = account_id ? [account_id] : []
        row[:lock_only] = lock_only
        by_value[value] = row
        out << row
      end

      hidden = hidden_capture_values
      account_rows = keyring_one_row_per_account(implicit_keyring_entries, cracked_keyring_entries) + keyring_helpdesk_entries
      account_rows.each do |e|
        value = e['password']
        source = { 'capture' => 'captured', 'cracked' => 'cracked', 'helpdesk' => 'reset' }[e['source']]
        next unless source && CredentialModel.present_string?(value)
        # A desk reset has replaced this account's password: the older one is a dead row here
        # (GET /keyring still shows it)
        next if source != 'reset' && superseded_password?(e.dig('account', 'npcId'), value)
        # Awareness missions: a cracked or reset value that is a capture secret the mission hides
        next if source != 'captured' && hidden.include?(value)

        add.call(value, source, e['label'], owner: e.dig('account', 'displayName'), account_id: e.dig('account', 'npcId'))
      end

      # A capture the keyring has no row for: a landing-page capture (no account), or one whose target
      # id is not an NPC id. The second still names its owner when one account has that username
      usernames = account_capture_usernames
      records = se_captures_record
      secrets.each do |target_id, secret|
        next if account_npcs.any? { |n| n['id'].to_s == target_id.to_s } && usernames.key?(target_id)

        npc = captured_username_owner(usernames[target_id])
        next if npc && superseded_password?(npc['id'], secret)

        entry = records[target_id] || records[target_id.to_s]
        label = entry.is_a?(Hash) ? (entry['roleLabel'].presence || entry['address'].presence) : nil
        add.call(secret, 'captured', label.is_a?(String) ? label : 'Captured',
                 owner: npc && account_block(npc, usernames[target_id])['displayName'], account_id: npc && npc['id'])
      end

      found_wifi_keys_for_client(secrets: secrets).each do |k|
        add.call(k[:secret], 'wifi', k[:where], network: k[:network])
      end

      registry_found_passwords.each do |r|
        add.call(r[:value], 'found', r[:where], owner: r[:owner], account_id: r[:account_id])
      end

      found_codes_for_client.each { |c| add.call(c[:value], 'found', c[:where], lock_only: !c[:signin]) }
      out
    end

    # The one account with this username, or nil when none or several have it.
    def captured_username_owner(username)
      return nil unless CredentialModel.present_string?(username)

      wanted = CaptureModel.normalise_username(username)
      found = account_npcs.select { |n| CaptureModel.normalise_username(n.dig('creds', 'username')) == wanted }
      found.one? ? found.first : nil
    end

    def superseded_password?(npc_id, value)
      return false unless account_reset?(npc_id, 'password')

      npc = account_npcs.find { |n| n['id'].to_s == npc_id.to_s }
      !npc.nil? && effective_password(npc) != value
    end

    # Values a mission with revealSecret not true keeps hidden: every authored capture secret, and
    # the password of an account with a capture route. Empty when captures are revealed.
    def hidden_capture_values
      return Set.new if reveal_capture_secret?

      values = Set.new
      CaptureModel.each_capture_writer(scenario_data) do |capture, *_rest|
        values << capture['secret'] if capture.is_a?(Hash) && capture['secret'].is_a?(String) && !capture['secret'].empty?
      end
      account_npcs.each do |npc|
        next unless self.class.capture_route?(npc)

        password = npc.dig('creds', 'password')
        values << password if password.is_a?(String) && !password.empty?
      end
      values
    end

    # Registry password entries (CredentialKeyring) whose proof holds now and whose text states the
    # account's password word for word: a `held` proof with its `foundIn` item, or a settings file the
    # player has read on a PC (its lines were sent with that finding). Other proofs can hold before
    # the file was ever sent to the player, and nothing records that it was, so they list nothing.
    # A file the player must work the password out from is never listed (the spoiler rule).
    def registry_found_passwords
      CredentialModel.registry(scenario_data).filter_map do |id, entry|
        next unless entry['kind'] == 'password' && credential_proof_holds?(id, entry)

        source = registry_password_source(entry)
        npc = source && CredentialModel.account_npc(scenario_data, entry['account'])
        next unless npc

        value = effective_password(npc)
        next unless CredentialModel.present_string?(value) && source[:text].include?(value)

        { value: value, where: CredentialModel.present_string?(source[:name]) ? source[:name] : 'A file',
          owner: npc['displayName'] || npc['id'], account_id: npc['id'] }
      end
    end

    # { text:, name: } of the file a registry password is written in, or nil for a proof that lists nothing.
    def registry_password_source(entry)
      if CredentialModel.proof_kind(entry['proof']) == 'held'
        definition = CredentialModel.item_definition(scenario_data, entry['foundIn'])
        return definition.is_a?(Hash) ? { text: wifi_object_text(definition), name: definition['name'] } : nil
      end

      found = local_config_proof(entry)
      return nil unless found

      look = found[:entry]['look']
      lines = look.is_a?(Hash) ? ops_look_strings(look['lines']) : nil
      { text: Array(lines).join("\n"), name: entry['label'].presence || entry['foundIn'] }
    end

    # The settings-file weakness a registry entry's proof names, or nil.
    def local_config_proof(entry)
      proof = entry['proof']
      CredentialModel.proof_kind(proof) == 'technique_card' ? local_config_found(proof['technique_card']) : nil
    end

    def captured_password_id(source, value)
      "cpw_#{Digest::SHA256.hexdigest("cpw|#{id}|#{source}|#{value}")[0, 12]}"
    end

    def captured_where(label)
      text = label.is_a?(String) ? label.strip : ''
      text = 'Captured' if text.empty?
      text.length > MAX_WHERE_CHARS ? "#{text[0, MAX_WHERE_CHARS - 3]}..." : text
    end

    # ---- available ------------------------------------------------------------------------

    def captured_password_available?(screen, target, type, route, rows, account)
      return false if rows.empty?
      return false unless target.is_a?(String) && !target.empty? && target.length <= MAX_TARGET_CHARS

      values = rows.map { |r| r[:value] }
      case screen
      when 'wifi' then wifi_password_available?(target, values)
      when 'signin' then signin_password_available?(target, route, values, account)
      when 'password', 'pin' then lock_password_available?(screen, target, type, values)
      else false
      end
    end

    # As POST /network/join judges it: a reached, revealed access point on a keyed network the
    # player has not joined yet, whose key is in the list.
    def wifi_password_available?(ap_id, values)
      ap = find_wifi_ap(ap_id)
      return false unless ap && object_reachable?(ap) && !hidden_until_reveal?(ap[:object])
      return false if network_footholds.key?(wifi_foothold_id(ap[:network]))

      psk = ap[:wifi]['psk']
      NetworkModel.present_string?(psk) && values.include?(psk)
    end

    # As POST /login judges it up to the password: the route half (typed_route_refusal, which only
    # reads), then an account this PC admits whose password now is in the list. Lockouts and a
    # second factor are left to the screen. A relay screen has no typed sign-in. With an account
    # chosen on the screen, only that one counts.
    def signin_password_available?(pc_id, route, values, account)
      return false if route.is_a?(Hash) && route[:relay]
      return false if account && (account.length > MAX_ACCOUNT_CHARS || account.strip.empty?)

      wanted = account && CaptureModel.normalise_username(account)

      info = find_login_pc(pc_id)
      return false unless info

      foothold = route.is_a?(Hash) && route[:foothold].is_a?(String) ? route[:foothold] : nil
      from_given = route.is_a?(Hash) && route.key?(:from)
      from = from_given ? route[:from] : nil
      return false if typed_route_refusal(info, foothold: foothold, from: from, from_given: from_given)

      pc = info[:object]
      account_npcs.any? do |npc|
        next false if wanted && CaptureModel.normalise_username(npc.dig('creds', 'username')) != wanted

        secret = resets_held? ? effective_password(npc) : npc.dig('creds', 'password')
        secret.is_a?(String) && !secret.empty? && values.include?(secret) && pc_admits_account?(pc, npc)
      end
    end

    # As POST /unlock judges it: a lock in force, not yet open, of this screen's kind, past every
    # reach check /unlock makes (validate_unlock holds the scope, step and room checks; the route
    # room and session checks are the controller's, repeated here), opened by a listed value.
    def lock_password_available?(screen, target, type, values)
      target_type = type.to_s == 'door' ? 'door' : 'object'
      return false unless %w[door object item].include?(type.to_s)

      if target_type == 'door'
        room = room_data(target)
        return false unless room.is_a?(Hash) && room['locked'] && !room_unlocked?(target) && room['lockType'] == screen
        # A door is seen from the room on one side of it (tighter than /unlock)
        return false unless neighbour_room_ids(target).any? { |id| room_reached_durably?(id) }

        return captured_values_open?('door', target, screen, values, nil)
      end

      resolved = second_step_ids.empty? ? nil : resolve_unlock_target(target)
      object = resolved ? resolved[:object] : find_scenario_object(target)
      return false unless object.is_a?(Hash) && object['locked'] && object['lockType'] == screen
      return false if object_unlocked?(target) || object_room_unreached?(target)
      return false if object_in_unpromoted_route_room?(target) || unlock_session_refusal('object', target)
      # A lock inside a locked container the player has not opened (tighter than /unlock, which
      # does not ask this without a second step): the badge never confirms a lock out of sight
      scope = login_scope_of(target)
      return false if scope && !path_unlocked?(scope[:path])
      return false if captured_lock_room_unreached?(target)
      if resolved && (behind_closed_step?(resolved[:path]) || !carried_step_reachable?(resolved[:object], resolved[:path]) ||
                      step_room_unreached?(resolved[:object], resolved[:path]))
        return false
      end

      captured_values_open?('object', target, screen, values, resolved)
    end

    # True when the lock is authored in a room the player has not reached, locked or not (tighter
    # than object_room_unreached?, which lets through an unlocked room behind a locked one), and
    # neither it nor a container above it has been carried out of there. Anything inside a sign-in
    # PC is left to the session check, as in object_room_unreached?.
    def captured_lock_room_unreached?(target)
      info = login_scope_of(target)
      return false unless info && info[:scope].nil? && info[:room_id].present?
      return false if room_reached_durably?(info[:room_id])

      (Array(info[:path]) + [info[:object]]).none? { |o| object_held_or_dropped_in_reach?(o) }
    end

    # validate_unlock per listed value, with its info lines quietened: a probe is not an attempt,
    # and its log lines name no value either way.
    def captured_values_open?(target_type, target, method, values, resolved)
      quiet_log do
        values.any? do |v|
          resolved ? validate_unlock(target_type, target, v, method, resolved: resolved) : validate_unlock(target_type, target, v, method)
        end
      end
    end

    def quiet_log(&block)
      logger = Rails.logger
      logger.respond_to?(:silence) ? logger.silence(Logger::WARN, &block) : yield
    end
  end
end
