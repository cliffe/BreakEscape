module BreakEscape
  # Every NPC record a scenario defines, in one place: each room's npcs (in room order), then the
  # headless email records (data contract 00 S8), a headless record whose id a room NPC already has
  # dropped. Top-level `npcs` are not server records. Plain Ruby, no ActiveSupport, so the validator
  # side of ServerEvidence can require_relative it; Game.scenario_npc_records and
  # Game.headless_npc_records delegate here, so the server and the evidence rules read one list.
  module NpcRecords
    module_function

    # phoneId "mail_only" is a phone no scenario lists, so a headless record never shows as a contact.
    HEADLESS_PHONE_ID = 'mail_only'.freeze

    # [{ npc:, room: }]: room NPCs with their room id, then headless records with room nil.
    def entries(data)
      return [] unless data.is_a?(Hash)

      out = []
      rooms = data['rooms']
      if rooms.is_a?(Hash)
        rooms.each do |room_id, room|
          next unless room.is_a?(Hash) && room['npcs'].is_a?(Array)

          room['npcs'].each { |npc| out << { npc: npc, room: room_id } if npc.is_a?(Hash) }
        end
      end
      ids = out.map { |e| e[:npc]['id'] }
      headless_npc_records(data).each { |rec| out << { npc: rec, room: nil } unless ids.include?(rec['id']) }
      out
    end

    def scenario_npc_records(data)
      entries(data).map { |e| e[:npc] }
    end

    # One record per social.characters entry with an emailRecord, registered with no room and no
    # sprite so mail can reach a character whose room has not loaded (00 S8, section 9). The record's
    # id is the character's channels.email; an entry without one has no record. Then the ink-email
    # contacts (headless_contact_records).
    def headless_npc_records(data)
      social = data.is_a?(Hash) ? data['social'] : nil
      characters = social.is_a?(Hash) ? social['characters'] : nil
      characters = {} unless characters.is_a?(Hash)

      characters.filter_map do |_character_id, character|
        next unless character.is_a?(Hash)

        record = character['emailRecord']
        record_id = character['channels'].is_a?(Hash) ? character['channels']['email'] : nil
        next unless record.is_a?(Hash) && record_id.is_a?(String) && !record_id.empty?

        headless_record(record, record_id, record['displayName'] || character['displayName'] || record_id)
      end + headless_contact_records(data, characters)
    end

    # Ink-email correspondents: a social.mailClient.contacts entry with an `npc` id and an
    # `emailRecord` defines a headless record under that id, with no social.characters entry.
    # A character's record with the same id wins.
    def headless_contact_records(data, characters)
      social = data['social']
      mail_client = social.is_a?(Hash) ? social['mailClient'] : nil
      contacts = mail_client.is_a?(Hash) ? mail_client['contacts'] : nil
      return [] unless contacts.is_a?(Array)

      taken = characters.values.filter_map do |ch|
        ch['channels']['email'] if ch.is_a?(Hash) && ch['emailRecord'].is_a?(Hash) && ch['channels'].is_a?(Hash)
      end
      contacts.filter_map do |contact|
        next unless contact.is_a?(Hash)

        record = contact['emailRecord']
        npc_id = contact['npc']
        next unless record.is_a?(Hash) && npc_id.is_a?(String) && !npc_id.empty? && !taken.include?(npc_id)

        taken << npc_id
        headless_record(record, npc_id, record['displayName'] || contact['name'] || npc_id)
      end
    end

    def headless_record(record, id, display_name)
      record.merge(
        'id' => id,
        'displayName' => display_name,
        'npcType' => 'phone',
        'phoneId' => HEADLESS_PHONE_ID,
        'itemsHeld' => record['itemsHeld'].is_a?(Array) ? record['itemsHeld'] : []
      )
    end
  end
end
