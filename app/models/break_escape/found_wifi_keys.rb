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
  #   in view    a fixed readable object that never goes to the notes on its own (takeable false
  #              and addToNotes false, a card on the wall, or any fixed text file, on a desk or a
  #              PC desktop) counts once the player has looked at it:
  #              the page sends its id in the synced wifiCardsSeen section (a delta), and the
  #              server keeps it only for such a card, holding a key, that it has served.
  #   told       networks.<id>.wifi.toldWhen names a global the scenario sets when an NPC tells
  #              the key in a chat, call or message; once it is true the key counts, shown as
  #              toldBy (default "Told in a chat").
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
    # The page records a card only from the text it shows (recordWifiCardSeen), so a key held only in
    # observations or postitNote is not "in view"
    IN_VIEW_TEXT_FIELDS = %w[text].freeze
    MAIL_TEXT_FIELDS = %w[subject body text].freeze
    # Bounds on the client-synced notes read per request (hostile saves)
    MAX_NOTES_READ = 500
    MAX_NOTE_CHARS = 20_000
    MAX_WHERE_CHARS = 60
    TOLD_WHERE = 'Told in a chat'.freeze
    # Bounds on one wifiCardsSeen delta (hostile saves): ids read per request, and id length
    MAX_CARDS_SEEN_READ = 64
    MAX_CARD_ID_CHARS = 200

    # True when the scenario has a Wi-Fi network with a key: only then does GET /capture_secrets
    # carry wifiKeys.
    def wifi_keys_possible?
      wifi_psks.any?
    end

    # The bootstrap's wifiKeyed block, only where a keyed network names a toldWhen global (else
    # nil, and the page reads that as none): the names, so the page knows which global changes may
    # list a key. Names only; the globals themselves already ship.
    def wifi_keyed_for_bootstrap
      return nil unless wifi_keys_possible?

      told = wifi_psks.values.flatten.uniq.filter_map do |net_id|
        name = NetworkModel.wifi_of(scenario_data, net_id)&.dig('toldWhen')
        name if name.is_a?(String) && !name.empty?
      end
      told.empty? ? nil : { 'toldWhen' => told.uniq }
    end

    # [{ id:, secret:, where:, network?:, harvested?: }], one per distinct key found, in the order
    # of the authored sources. `network` (the SSID) only when the text it was found in names that
    # network, or the player has joined it.
    # `secrets` is the capture_secrets_for_client map when the caller already has it (review R1 m6).
    def found_wifi_keys_for_client(secrets: nil)
      psks = wifi_psks
      return [] if psks.empty?

      noted = noted_texts
      held_ids = held_item_ids
      harvested = harvested_wifi_values(psks, secrets || capture_secrets_for_client)
      out = []
      seen = Set.new
      wifi_found_sources(psks, noted, held_ids).each do |key, src|
        seen << key
        out << wifi_key_entry(key, src, psks[key], harvested.include?(key))
      end
      # A key an NPC told the player (toldWhen), when no text listed it first
      psks.each do |key, net_ids|
        next if seen.include?(key)

        told = net_ids.lazy.map { |id| wifi_told_where(id) }.find(&:itself)
        next unless told

        seen << key
        entry = { id: wifi_key_id(key), secret: key, where: told }
        ssid = net_ids.lazy.map { |id| wifi_ssid_seen(id, '') }.find(&:itself)
        entry[:network] = ssid if ssid
        entry[:harvested] = true if harvested.include?(key)
        out << entry
      end
      # A key known only through a capture (a rogue AP harvest) still fills the Join screen
      psks.each_key do |key|
        next if seen.include?(key) || !harvested.include?(key)

        seen << key
        out << { id: wifi_key_id(key), secret: key, where: 'Capture', harvested: true }
      end
      out
    end

    # The sync merge of wifiCardsSeen ({ objectId => true }, grow-only): keeps an id only when it
    # is a fixed card (in view) whose text holds a Wi-Fi key, or a lock's code that the lock's
    # codeFoundIn names this card for (FoundCodes), in a room the server has served,
    # outside any locked container or inside one it opened, and on a PC only with its session.
    # Anything else is dropped without a word. Runs on the sync path's narrow row, so the
    # scenario is passed in.
    def merge_wifi_cards_seen!(incoming, scenario:)
      return unless incoming.is_a?(Hash) && scenario.is_a?(Hash)

      ids = incoming.keys.first(MAX_CARDS_SEEN_READ).filter_map do |k|
        id = k.to_s
        id if !id.empty? && id.length <= MAX_CARD_ID_CHARS && incoming[k] == true
      end
      return if ids.empty?

      psks = wifi_psks_in(scenario)
      # Found codes (FoundCodes) share this record: a fixed card a lock's codeFoundIn names is kept
      # too, so a mission with no Wi-Fi still keeps the card its PIN is written on. The key keeps its
      # Wi-Fi name so the sync path and saved games are unchanged.
      codes = code_cards_in(scenario)
      return if psks.empty? && codes.empty?

      kept = Array(player_state['wifiCardsSeen']).select { |id| id.is_a?(String) }
      cards = room_wifi_sources(scenario).select { |src| src[:in_view] && src[:item_id] && src[:gate].nil? }
      ids.each do |id|
        next if kept.include?(id)

        card = cards.find { |src| src[:item_id] == id }
        next unless card && (psks.keys.any? { |k| card[:text].include?(k) } ||
                             Array(codes[id]).any? { |c| card[:text].include?(c) })
        next unless wifi_room_served?(card, scenario['startRoom'])
        next if card[:pc] && !Array(player_state['signedInPcs']).include?(card[:pc])
        # A story action took it away: an honest read came first, so that id is already kept (R2-m1)
        next if Array(player_state.dig('room_states', card[:room], 'objects_removed')).include?(id)

        kept << id
      end
      player_state['wifiCardsSeen'] = kept unless kept.empty?
    end

    private

    # { psk => [network ids] } for every network with a nonblank key.
    def wifi_psks
      @wifi_psks ||= wifi_psks_in(scenario_data)
    end

    def wifi_psks_in(scenario)
      NetworkModel.networks(scenario).each_with_object({}) do |(net_id, _net), out|
        wifi = NetworkModel.wifi_of(scenario, net_id)
        psk = wifi.is_a?(Hash) ? wifi['psk'] : nil
        next unless psk.is_a?(String) && !psk.strip.empty?

        (out[psk] ||= []) << net_id.to_s
      end
    end

    # toldBy (or the default label) once the network's toldWhen global is true, else nil.
    def wifi_told_where(net_id)
      wifi = NetworkModel.wifi_of(scenario_data, net_id)
      return nil unless wifi.is_a?(Hash)

      name = wifi['toldWhen']
      return nil unless name.is_a?(String) && !name.empty?

      globals = player_state['globalVariables']
      return nil unless globals.is_a?(Hash) && globals[name] == true

      wifi_where(wifi['toldBy'].is_a?(String) && !wifi['toldBy'].strip.empty? ? wifi['toldBy'] : TOLD_WHERE)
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

    # { key => source it was found in }, keys in the order first found. "Found in" names a source
    # the player read: the first one collected, looked at, or whose own wording a note holds; a
    # source matched by the bare key only is the fallback (review R1 m5).
    def wifi_found_sources(psks, noted, held_ids)
      out = {}
      sure = Set.new
      wifi_text_sources.each do |src|
        psks.each_key do |key|
          next if sure.include?(key) || !src[:text].include?(key)
          next unless wifi_source_found?(src, key, noted, held_ids)

          if wifi_source_read?(src, key, noted, held_ids)
            out[key] = src
            sure << key
          else
            out[key] ||= src
          end
        end
      end
      out
    end

    # Better evidence than a note holding the bare key, which may come from any later source.
    def wifi_source_read?(src, key, noted, held_ids)
      return true if src[:carried] || src[:in_view] || (src[:item_id] && held_ids.include?(src[:item_id]))

      parts = src[:text].split("\n").map(&:strip).select { |part| part.include?(key) && part != key }
      noted.any? { |t| parts.any? { |part| t.include?(part) } }
    end

    def wifi_source_found?(src, key, noted, held_ids)
      return true if src[:carried]
      return true if src[:item_id] && held_ids.include?(src[:item_id])
      return false unless wifi_source_served?(src)
      return Array(player_state['wifiCardsSeen']).include?(src[:item_id]) if src[:in_view]

      noted.any? { |t| t.include?(key) }
    end

    def wifi_source_served?(src)
      case src[:gate]
      when :mail then true # only reached mailboxes are listed
      when :npc then false # an NPC's held item counts once given (the inventory)
      else
        wifi_room_served?(src, scenario_data['startRoom']) &&
          (src[:pc].nil? || Array(player_state['signedInPcs']).include?(src[:pc])) &&
          !wifi_source_withheld?(src)
      end
    end

    # Review R1 M2: the room and container filters' own predicates, so a text they hold back is
    # never counted as served: a step-gated container not yet open (step_closed_gated?), a text or
    # contents withheld by giveRequires or withholdTextUntilGiven (strip_gated_item_text!), a finale
    # object before the stamp (apply_finale_payload!) and a text the case filter takes out
    # (withhold_case_ties!). Each runs on a copy; nothing is written. Full load only (GET
    # /capture_secrets), so a crafted wifiCardsSeen id the narrow sync row keeps is still never listed.
    def wifi_source_withheld?(src)
      obj = src[:obj]
      return false unless obj.is_a?(Hash)

      src[:ancestors].any? { |a| step_closed_gated?(a) || wifi_contents_withheld?(a) } ||
        wifi_text_withheld?(obj) || wifi_finale_withheld?(src[:top])
    end

    def wifi_contents_withheld?(container)
      return false unless container.key?('contents')

      probe = container.deep_dup
      strip_gated_item_text!(probe)
      !probe.key?('contents')
    end

    def wifi_text_withheld?(obj)
      probe = obj.deep_dup
      strip_gated_item_text!(probe)
      return true if probe['textWithheld']

      withhold_case_ties!(probe)
      wifi_object_text(probe) != wifi_object_text(obj)
    end

    def wifi_finale_withheld?(top)
      return false unless top.is_a?(Hash)

      probe = { 'objects' => [top] }
      apply_finale_payload!(probe)
      probe['objects'].empty?
    end

    # The source's room was served and every container around it opened. Reads player_state
    # only (and the start room passed in), so it also runs on the sync path's narrow row.
    def wifi_room_served?(src, start_room)
      room = src[:room]
      return false unless room
      return false unless room == start_room || Array(player_state['unlockedRooms']).include?(room)

      opened = Array(player_state['unlockedObjects'])
      src[:locks].all? { |id| opened.include?(id) }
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
    def harvested_wifi_values(psks, secrets)
      values = secrets.values
      psks.keys.select { |k| values.include?(k) }.to_set
    end

    # Every authored text a key could be found in, in scenario order:
    # [{ text:, where:, room:, locks:, pc:, item_id:, carried:, in_view:, gate: }].
    def wifi_text_sources
      @wifi_text_sources ||= build_wifi_text_sources
    end

    def build_wifi_text_sources
      out = room_wifi_sources(scenario_data)
      walk_wifi_objects(scenario_data['startItemsInInventory'], out, room: nil, locks: [], pc: nil, carried: true)
      reached_mail_sources(out)
      out
    end

    def room_wifi_sources(scenario)
      out = []
      rooms = scenario['rooms'].is_a?(Hash) ? scenario['rooms'] : {}
      rooms.each do |room_id, room|
        next unless room.is_a?(Hash)

        walk_wifi_objects(room['objects'], out, room: room_id.to_s, locks: [], pc: nil)
        Array(room['npcs']).each do |npc|
          next unless npc.is_a?(Hash)
          next if AccessIdentities.account_only?(npc) # no person to give the player what it holds

          Array(npc['itemsHeld']).each_with_index do |obj, i|
            next unless obj.is_a?(Hash)

            id = obj['id'].is_a?(String) && !obj['id'].empty? ? obj['id'] : "#{npc['id']}_held_#{i}"
            walk_wifi_objects([obj.merge('id' => id)], out, room: room_id.to_s, locks: [], pc: nil, gate: :npc)
          end
        end
      end
      out
    end

    # `ancestors` are the authored containers above an object, outermost first; `top` the room-level
    # one (the object itself at the top), for the filter predicates in wifi_source_withheld?.
    def walk_wifi_objects(list, out, room:, locks:, pc:, gate: nil, carried: false, ancestors: [])
      Array(list).each do |obj|
        next unless obj.is_a?(Hash)

        in_view = wifi_in_view?(obj)
        text = wifi_object_text(obj, in_view ? IN_VIEW_TEXT_FIELDS : WIFI_TEXT_FIELDS)
        unless text.empty?
          out << { text: text, where: wifi_where(obj['name']), room: room, locks: locks, pc: pc, gate: gate,
                   item_id: obj['id'].is_a?(String) && !obj['id'].empty? ? obj['id'] : nil, carried: carried,
                   in_view: in_view,
                   obj: obj, ancestors: ancestors, top: ancestors.first || obj }
        end
        walk_wifi_objects(obj['contents'], out, room: room, locks: wifi_inner_locks(obj, locks),
                                                pc: AccessIdentities.login_pc?(obj) ? obj['id'].to_s : pc,
                                                gate: gate, carried: carried, ancestors: ancestors + [obj])
      end
    end

    # A fixed text read in place that never reaches the notes on its own: a card with addToNotes
    # false, or any fixed text file (its reader adds a note only on request). Matches the page's
    # recordWifiCardSeen (interactions.js).
    def wifi_in_view?(obj)
      return false if obj['takeable'] == true
      return true if obj['type'] == 'text_file'

      !!obj['readable'] && obj['addToNotes'] == false
    end

    # A locked container's id joins the locks its contents wait on (opened once in unlockedObjects).
    # One with no id can never be recorded open (review R1 m2), so it never opens here either.
    def wifi_inner_locks(obj, locks)
      return locks unless obj['locked'] && !AccessIdentities.login_pc?(obj)

      locks + [obj['id'].is_a?(String) && !obj['id'].empty? ? obj['id'] : :unopenable]
    end

    def wifi_object_text(obj, fields = WIFI_TEXT_FIELDS)
      texts = fields.filter_map { |f| obj[f] if obj[f].is_a?(String) && !obj[f].empty? }
      obj.each do |key, value|
        next unless key.to_s.end_with?('Variants', 'variants') && value.is_a?(Array)

        value.each do |variant|
          next unless variant.is_a?(Hash)

          fields.each { |f| texts << variant[f] if variant[f].is_a?(String) && !variant[f].empty? }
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
                 gate: :mail, item_id: nil, carried: false, in_view: false, obj: nil, ancestors: [], top: nil }
      end
    end

    def wifi_where(name)
      label = name.is_a?(String) ? name.strip : ''
      label = 'A note' if label.empty?
      label.length > MAX_WHERE_CHARS ? "#{label[0, MAX_WHERE_CHARS - 3]}..." : label
    end
  end
end
