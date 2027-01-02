module BreakEscape
  # The origin record (clue rules engine plan, ENGINE_PLAN.md section 4.1): how and where the player first got
  # each clue, so the casebook can say "Found in her locker" or "Lin told you, by phone".
  #
  # player_state['deduction']['origins'] = { fact id => { how, place?, from?, channel? } }, server-written only,
  # beside `earned`. Written once, when a fact is first earned, and otherwise never changed (in a topicClues case only,
  # a later find replaces a talk, heard or mail record): an id that already has a record (or was earned before records existed) keeps it.
  # Place words come from scenario data only, never from a request, and are capped at ORIGIN_PLACE_MAX characters.
  #
  # Every write goes through the earn points (earn_cells! and stamp_earned_facts! take an `origin:`); a case
  # without the origin keyword passed writes nothing, and the casebook falls back to the routes (section 4.5).
  module DeductionOrigins
    extend ActiveSupport::Concern

    ORIGIN_HOWS = %w[found breakin talk heard osint hack mail errand favour search flag story brief].freeze
    ORIGIN_FROM_HOWS = %w[talk heard errand favour search].freeze
    ORIGIN_CHANNEL_HOWS = %w[talk heard].freeze
    ORIGIN_CHANNELS = %w[person phone email].freeze
    ORIGIN_ITEM_HOWS = %w[errand].freeze # relic quests: the relic handed over, in scenario words
    ORIGIN_PLACE_MAX = 60
    # The claim's `via` and the origin's `how` (section 4.2). A via not listed (timer) writes no record.
    CLAIM_VIA_HOWS = { 'object' => 'found', 'trigger' => 'found', 'osint' => 'osint', 'mail' => 'mail',
                       'ops' => 'hack' }.freeze
    # A record of one of TOLD_HOWS gives way to a later one of FIND_HOWS (record_deduction_origin!).
    TOLD_HOWS = %w[talk heard mail].freeze
    FIND_HOWS = %w[found breakin osint hack errand search flag].freeze

    # True when `later` (a clean origin) replaces the stored record `earlier`: a find over a told record.
    def self.find_replaces?(earlier, later)
      earlier.is_a?(Hash) && TOLD_HOWS.include?(earlier['how']) && later.is_a?(Hash) && FIND_HOWS.include?(later['how'])
    end

    # A clean copy of `origin` with only the known keys, or nil when it is not usable. `how` must be known;
    # `from` only for the kinds that name a person, `channel` only for talk and hearsay.
    def self.clean_origin(origin)
      return nil unless origin.is_a?(Hash)

      o = origin.transform_keys(&:to_s)
      how = o['how']
      return nil unless ORIGIN_HOWS.include?(how)

      out = { 'how' => how }
      place = place_words(o['place'])
      out['place'] = place if place
      if ORIGIN_FROM_HOWS.include?(how) && o['from'].is_a?(String) && !o['from'].empty? && o['from'].length <= 64
        out['from'] = o['from']
      end
      out['channel'] = o['channel'] if ORIGIN_CHANNEL_HOWS.include?(how) && ORIGIN_CHANNELS.include?(o['channel'])
      item = ORIGIN_ITEM_HOWS.include?(how) ? place_words(o['item']) : nil
      out['item'] = item if item
      out
    end

    # Display words: a non-empty String, whitespace-trimmed, at most ORIGIN_PLACE_MAX characters; else nil.
    def self.place_words(text)
      return nil unless text.is_a?(String)

      t = text.strip
      t.empty? ? nil : t[0, ORIGIN_PLACE_MAX]
    end

    # The stored records (read only; {} without a case record).
    def deduction_origins
      rec = player_state.is_a?(Hash) ? player_state['deduction'] : nil
      o = rec.is_a?(Hash) ? rec['origins'] : nil
      o.is_a?(Hash) ? o : {}
    end

    def deduction_origin(id)
      o = deduction_origins[id]
      o.is_a?(Hash) ? o : nil
    end

    # Stores `origin` for `id` unless it already has one, with one exception, in a topicClues case only (every other
    # case keeps its first record): a later find (FIND_HOWS) replaces a told record (TOLD_HOWS), so a clue heard first and then found reads as found; never the other way round
    # (ENGINE_FIX_EXTRAS 8). `origin` may be a Hash or a callable taking the id (one earn of several cells from
    # several routes). Only in a case; never saves. True when it wrote.
    def record_deduction_origin!(id, origin)
      return false unless deduction_case? && id.is_a?(String)

      origin = origin.call(id) if origin.respond_to?(:call)
      clean = DeductionOrigins.clean_origin(origin)
      return false unless clean

      rec = deduction_record!
      origins = rec['origins'].is_a?(Hash) ? rec['origins'] : (rec['origins'] = {})
      if origins.key?(id)
        return false unless BreakEscape::TopicClues.config(scenario_data) && DeductionOrigins.find_replaces?(origins[id], clean)
      end

      origins[id] = clean
      note_influence_find!(id, clean['how']) # influence: a find of the player's own (no-op without it)
      true
    end

    # Adds the stored origin to each entry of an { id => entry } map in place (entries the caller already
    # copied). Returns the map.
    def add_deduction_origins!(entries)
      return entries unless entries.is_a?(Hash)

      origins = deduction_origins
      return entries if origins.empty?

      entries.each do |id, entry|
        o = origins[id]
        entry['origin'] = o.deep_dup if entry.is_a?(Hash) && o.is_a?(Hash)
      end
      entries
    end

    # A room's words for an origin: topicClues.places[room], else the room's door_sign. nil when neither.
    def origin_room_words(room_id)
      return nil unless room_id.is_a?(String) && !room_id.empty? && scenario_data.is_a?(Hash)

      tc = scenario_data.dig('social', 'deduction', 'topicClues')
      words = tc.is_a?(Hash) && tc['places'].is_a?(Hash) ? DeductionOrigins.place_words(tc['places'][room_id]) : nil
      return words if words

      room = scenario_data['rooms'].is_a?(Hash) ? scenario_data['rooms'][room_id] : nil
      room.is_a?(Hash) ? DeductionOrigins.place_words(room['door_sign']) : nil
    end

    # The channel a scenario gives an NPC: an NPC with npcType "phone" is spoken to by phone, any other in person.
    def origin_npc_channel(npc_id)
      npc = find_npc_in_scenario(npc_id)
      npc.is_a?(Hash) && npc['npcType'] == 'phone' ? 'phone' : 'person'
    end

    # A talk or hearsay origin from `npc_id`: in person, the room the player stands in now (client-reported
    # currentRoom; it only changes words), else the NPC's own room.
    def talk_origin(npc_id, how: 'talk', channel: nil)
      channel ||= origin_npc_channel(npc_id)
      out = { 'how' => how, 'from' => npc_id, 'channel' => channel }
      if channel == 'person'
        current = player_state.is_a?(Hash) ? player_state['currentRoom'] : nil
        words = origin_room_words(current) if current.is_a?(String)
        words ||= origin_room_words(BreakEscape::DeductionRoutes.npc_room(scenario_data, npc_id))
        out['place'] = words if words
      end
      out
    end

    # The origin a `deduction/fact` claim writes for `fact` through (via, id): the matched route's authored
    # place, else (finds) the words of its room. nil for a via with no origin kind.
    def claim_origin(fact, via, id)
      return talk_origin(id) if via == 'npc'

      how = CLAIM_VIA_HOWS[via]
      return nil unless how

      route = deduction_claim_route(fact, via, id)
      out = { 'how' => how }
      place = route && DeductionOrigins.place_words(route['place'])
      if !place && route && how == 'found'
        place = origin_room_words(BreakEscape::DeductionRoutes.room_of(scenario_data, route,
                                                                       story_texts: deduction_story_texts))
      end
      out['place'] = place if place
      out
    end

    # The route of `fact` a claim through (via, id) matches: osint and mail by via alone, the others by id too.
    def deduction_claim_route(fact, via, id)
      entry = BreakEscape::DeductionRoutes.intel_facts(scenario_data)[fact]
      return nil unless entry.is_a?(Hash) && entry['deduction'].is_a?(Hash)

      Array(entry['deduction']['routes']).find do |r|
        r.is_a?(Hash) && r['via'] == via && (%w[osint mail].include?(via) || r['id'] == id)
      end
    end
  end
end
