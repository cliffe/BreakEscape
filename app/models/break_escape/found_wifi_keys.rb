require 'digest'

module BreakEscape
  # Found Wi-Fi passwords: the network keys (networks.<id>.wifi.psk) the server's own records show
  # the player has found, for the capture log's "Wi-Fi password" rows and the Join screen's tiles.
  # Served only by GET /capture_secrets, never in the bootstrap or a log line. Reads existing state
  # only: nothing here writes player_state, so scores and debrief counts are unchanged.
  #
  # What counts as found, per source (the server keeps no record of a text being read on screen):
  #   collected  an item the server inventory holds (POST /inventory stores a server copy), or a
  #              start item, whose authored text holds the key.
  #   read       a note in the player's synced notes holds the key, and the server has served a
  #              text that holds it: an object in a room it served, outside any locked container
  #              or inside one it opened, a file on a PC it holds a session for, or a message in a
  #              mailbox the player has reached. The note alone is the client's word; the served
  #              text alone is not proof it was read. Both together are.
  #   in view    a fixed readable object that never goes to the notes (takeable false and
  #              addToNotes false, a card on the wall) counts once the server has served it: that
  #              is the nearest event the server records for it.
  #   harvested  a capture GET /capture_secrets already serves whose value is the key (a rogue AP
  #              capture): it is listed for the Join tiles, marked harvested so the capture log
  #              draws no second row.
  # Ink lines and other social text are not counted: the server cannot tell they were shown.
  #
  # The JSON shape, GET /capture_secrets (only when the scenario has a Wi-Fi network with a key;
  # otherwise the key is absent):
  #   "wifiKeys": [
  #     { "id": "wk_<12 hex>",      // stable per key: sha256("wifi-key|<key>")[0,12]
  #       "secret": "<the key>",
  #       "where": "<label>",       // source name, at most 60 chars: object name, mail subject,
  #                                 // the toldBy name, or "Capture" for a harvest-only key
  #       "network": "<SSID>",      // optional: only when that text names it or the player joined it
  #       "harvested": true }       // optional: also served as a capture; the log draws no second row
  #   ]
  # One entry per distinct key, in authored order. An empty array when none is found yet.
  module FoundWifiKeys
    extend ActiveSupport::Concern

    # The text fields a player reads on an object (NpcHabits::Clues::TEXT_FIELDS less the name,
    # which is a label, not where a key is written), and its *Variants copies.
    WIFI_TEXT_FIELDS = %w[text observations postitNote].freeze
    MAIL_TEXT_FIELDS = %w[subject body text].freeze
    # Bounds on the client-synced notes read per request (hostile saves)
    MAX_NOTES_READ = 500
    MAX_NOTE_CHARS = 20_000
    MAX_WHERE_CHARS = 60

    # True when the scenario has a Wi-Fi network with a key: only then does GET /capture_secrets
    # carry wifiKeys.
    def wifi_keys_possible?
      wifi_psks.any?
    end

    # [{ id:, secret:, where:, network?:, harvested?: }], one per distinct key found, in the order
    # of the authored sources. `network` (the SSID) only when the text it was found in names that
    # network, or the player has joined it.
    def found_wifi_keys_for_client
      psks = wifi_psks
      return [] if psks.empty?

      noted = noted_texts
      held_ids = held_item_ids
      harvested = harvested_wifi_values(psks)
      out = []
      seen = Set.new
      wifi_text_sources.each do |src|
        psks.each_key do |key|
          next if seen.include?(key) || !src[:text].include?(key)
          next unless wifi_source_found?(src, key, noted, held_ids)

          seen << key
          out << wifi_key_entry(key, src, psks[key], harvested.include?(key))
        end
      end
      # A key known only through a capture (a rogue AP harvest) still fills the Join screen
      psks.each_key do |key|
        next if seen.include?(key) || !harvested.include?(key)

        seen << key
        out << { id: wifi_key_id(key), secret: key, where: 'Capture', harvested: true }
      end
      out
    end

    private

    # { psk => [network ids] } for every network with a nonblank key.
    def wifi_psks
      @wifi_psks ||= NetworkModel.networks(scenario_data).each_with_object({}) do |(net_id, _net), out|
        wifi = NetworkModel.wifi_of(scenario_data, net_id)
        psk = wifi.is_a?(Hash) ? wifi['psk'] : nil
        next unless psk.is_a?(String) && !psk.strip.empty?

        (out[psk] ||= []) << net_id.to_s
      end
    end

    def wifi_key_id(key)
      "wk_#{Digest::SHA256.hexdigest("wifi-key|#{key}")[0, 12]}"
    end

    def wifi_key_entry(key, src, net_ids, harvested)
      entry = { id: wifi_key_id(key), secret: key, where: src[:where] }
      ssid = net_ids.lazy.map { |id| wifi_ssid_seen(id, src[:text]) }.find(&:itself)
      entry[:network] = ssid if ssid
      entry[:harvested] = true if harvested
      entry
    end

    # The network's SSID when the text names it or the player holds its Wi-Fi foothold, else nil.
    def wifi_ssid_seen(net_id, text)
      ssid = NetworkModel.wifi_of(scenario_data, net_id)&.dig('ssid')
      return nil unless ssid.is_a?(String) && !ssid.strip.empty?
      return ssid if text.include?(ssid)

      network_footholds.key?("wifi_#{net_id}") ? ssid : nil
    end

    def wifi_source_found?(src, key, noted, held_ids)
      return true if src[:carried]
      return true if src[:item_id] && held_ids.include?(src[:item_id])
      return false unless wifi_source_served?(src)
      return true if src[:in_view]

      noted.any? { |t| t.include?(key) }
    end

    def wifi_source_served?(src)
      case src[:gate]
      when :mail then true # only reached mailboxes are listed
      when :npc then false # an NPC's held item counts once given (the inventory)
      else
        room = src[:room]
        return false unless room && room_unlocked?(room)
        return false unless src[:locks].all? { |id| object_unlocked?(id) }

        src[:pc].nil? || Array(player_state['signedInPcs']).include?(src[:pc])
      end
    end

    # The texts of the player's synced notes, bounded.
    def noted_texts
      Array(player_state['notes']).first(MAX_NOTES_READ).filter_map do |n|
        next nil unless n.is_a?(Hash)

        text = n['text']
        text.is_a?(String) && !text.empty? ? text[0, MAX_NOTE_CHARS] : nil
      end
    end

    def held_item_ids
      Array(player_state['inventory']).each_with_object(Set.new) do |item, ids|
        next unless item.is_a?(Hash) && !ItemIdentity.client_forged?(item)

        id = item['id'] || item.dig('scenarioData', 'id')
        ids << id.to_s if id.is_a?(String) && !id.empty?
      end
    end

    # The psks a served capture already holds (GET /capture_secrets' secrets map).
    def harvested_wifi_values(psks)
      values = capture_secrets_for_client.values
      psks.keys.select { |k| values.include?(k) }.to_set
    end

    # Every authored text a key could be found in, in scenario order:
    # [{ text:, where:, room:, locks:, pc:, item_id:, carried:, in_view:, gate: }].
    def wifi_text_sources
      @wifi_text_sources ||= build_wifi_text_sources
    end

    def build_wifi_text_sources
      out = []
      rooms = scenario_data['rooms'].is_a?(Hash) ? scenario_data['rooms'] : {}
      rooms.each do |room_id, room|
        next unless room.is_a?(Hash)

        walk_wifi_objects(room['objects'], out, room: room_id.to_s, locks: [], pc: nil)
        Array(room['npcs']).each do |npc|
          next unless npc.is_a?(Hash)

          Array(npc['itemsHeld']).each_with_index do |obj, i|
            next unless obj.is_a?(Hash)

            id = obj['id'].is_a?(String) && !obj['id'].empty? ? obj['id'] : "#{npc['id']}_held_#{i}"
            walk_wifi_objects([obj.merge('id' => id)], out, room: room_id.to_s, locks: [], pc: nil, gate: :npc)
          end
        end
      end
      walk_wifi_objects(scenario_data['startItemsInInventory'], out, room: nil, locks: [], pc: nil, carried: true)
      reached_mail_sources(out)
      out
    end

    def walk_wifi_objects(list, out, room:, locks:, pc:, gate: nil, carried: false)
      Array(list).each do |obj|
        next unless obj.is_a?(Hash)

        text = wifi_object_text(obj)
        unless text.empty?
          out << { text: text, where: wifi_where(obj['name']), room: room, locks: locks, pc: pc, gate: gate,
                   item_id: obj['id'].is_a?(String) && !obj['id'].empty? ? obj['id'] : nil, carried: carried,
                   in_view: obj['takeable'] != true && obj['addToNotes'] == false }
        end
        login = AccessIdentities.login_pc?(obj)
        inner_locks = obj['locked'] && !login && obj['id'].is_a?(String) ? locks + [obj['id']] : locks
        inner_pc = login ? obj['id'].to_s : pc
        walk_wifi_objects(obj['contents'], out, room: room, locks: inner_locks, pc: inner_pc, gate: gate, carried: carried)
      end
    end

    def wifi_object_text(obj)
      texts = WIFI_TEXT_FIELDS.filter_map { |f| obj[f] if obj[f].is_a?(String) && !obj[f].empty? }
      obj.each do |key, value|
        next unless key.to_s.end_with?('Variants', 'variants') && value.is_a?(Array)

        value.each do |variant|
          next unless variant.is_a?(Hash)

          WIFI_TEXT_FIELDS.each { |f| texts << variant[f] if variant[f].is_a?(String) && !variant[f].empty? }
        end
      end
      texts.join("\n")
    end

    def reached_mail_sources(out)
      mail = scenario_data.dig('social', 'mailClient')
      return unless mail.is_a?(Hash)

      gates = found_mail_gates
      Array(mail['seededMessages']).each do |m|
        next unless m.is_a?(Hash) && found_mailbox_reached?(m['mailbox'].to_s, gates)

        text = MAIL_TEXT_FIELDS.filter_map { |f| m[f] if m[f].is_a?(String) && !m[f].empty? }.join("\n")
        next if text.empty?

        out << { text: text, where: wifi_where(m['subject'] || 'Email'), room: nil, locks: [], pc: nil,
                 gate: :mail, item_id: nil, carried: false, in_view: false }
      end
    end

    def wifi_where(name)
      label = name.is_a?(String) ? name.strip : ''
      label = 'A note' if label.empty?
      label.length > MAX_WHERE_CHARS ? "#{label[0, MAX_WHERE_CHARS - 3]}..." : label
    end
  end
end
