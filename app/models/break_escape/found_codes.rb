# frozen_string_literal: true

module BreakEscape
  # Found codes (captured passwords plan, section 5): the code of a PIN or password lock, listed in
  # the Captured passwords list once the player has found a text the mission says states it.
  #
  # The authored field is `codeFoundIn: ["<object id>", ...]` on a lock whose lockType is `pin` or
  # `password` (a room's door, or an object at any depth). Each id names a readable object whose
  # text states the lock's `requires` word for word. Notes are never searched for a code: only the
  # named sources are candidates, so a PIN hidden as a year in a letter is never listed unless an
  # author says the letter states it. A code the player must work out or put together is never
  # named, so it never appears.
  #
  # "Found" uses FoundWifiKeys' readers (carried, held, a fixed card the server kept in
  # wifiCardsSeen, a served text) but is stricter about notes: a note counts only when it quotes a
  # line of the named source that no unnamed source shares (code_source_read?), so a code copied
  # from a decoy note never lists. Reads existing state only. `codeFoundIn` itself never reaches the browser: it is
  # stripped with the generator-only keys (Game.strip_puzzle_graph_keys!).
  module FoundCodes
    extend ActiveSupport::Concern

    CODE_LOCK_TYPES = %w[pin password].freeze
    CODE_FOUND_IN_KEY = 'codeFoundIn'
    # Bounds on what one authored lock may name (a hostile or mistaken scenario)
    MAX_CODE_SOURCES = 20

    # True when some pin or password lock in the scenario names a source for its code.
    def found_codes_possible?(scenario = nil)
      code_found_in_locks(scenario).any?
    end

    # True when some PIN lock names a source (the PIN pad's button flag, BE0 call D1).
    def found_pin_codes_possible?
      code_found_in_locks.any? { |lock| lock[:lock_type] == 'pin' }
    end

    # [{ value:, where:, lock_type: }], one per distinct code whose named source the player has
    # found, in authored lock order. `where` is the source's name.
    def found_codes_for_client
      locks = code_found_in_locks
      return [] if locks.empty?

      noted = noted_texts
      held_ids = held_item_ids
      sources = wifi_text_sources
      seen = Set.new
      locks.each_with_object([]) do |lock, out|
        code = lock[:code]
        next if seen.include?(code)

        src = sources.find do |s|
          s[:item_id] && lock[:sources].include?(s[:item_id]) && s[:text].include?(code) &&
            code_source_read?(s, code, lock[:sources], sources, noted, held_ids)
        end
        next unless src

        seen << code
        out << { value: code, where: src[:where], lock_type: lock[:lock_type] }
      end
    end

    # { source object id => [codes] } for the wifiCardsSeen merge: a fixed card named by some
    # lock's codeFoundIn is kept once looked at, when its text holds that lock's code.
    def code_cards_in(scenario)
      code_found_in_locks(scenario).each_with_object({}) do |lock, out|
        lock[:sources].each { |id| (out[id] ||= []) << lock[:code] }
      end
    end

    private

    # Whether the player has read this NAMED source itself (stricter than wifi_source_found?, which
    # accepts any note holding the bare key once the source is served). Counts: carried, held, a
    # fixed card the server kept in wifiCardsSeen, or a synced note quoting a line of this source
    # that holds the code, is not the bare code, and appears in no unnamed source. A note copied
    # from an unnamed note (the decoy) or holding only the code proves nothing: the server cannot
    # tell where it came from, so it does not count.
    def code_source_read?(src, code, named, sources, noted, held_ids)
      return true if src[:carried] || held_ids.include?(src[:item_id])
      return false unless wifi_source_served?(src)
      return Array(player_state['wifiCardsSeen']).include?(src[:item_id]) if src[:in_view]

      others = sources.reject { |s| s[:item_id] && named.include?(s[:item_id]) }.map { |s| s[:text] }
      lines = src[:text].split("\n").map(&:strip).select do |line|
        line.include?(code) && line != code && others.none? { |t| t.include?(line) }
      end
      lines.any? && noted.any? { |t| lines.any? { |line| t.include?(line) } }
    end

    # [{ code:, lock_type:, sources:, target_type:, target_id: }] for every pin or password lock
    # with a nonblank `requires` and at least one named source. Memoised for the game's own
    # scenario only; the sync path passes the stored scenario in.
    def code_found_in_locks(scenario = nil)
      return build_code_found_in_locks(scenario) if scenario

      @code_found_in_locks ||= build_code_found_in_locks(scenario_data)
    end

    def build_code_found_in_locks(scenario)
      out = []
      rooms = scenario.is_a?(Hash) && scenario['rooms'].is_a?(Hash) ? scenario['rooms'] : {}
      rooms.each do |room_id, room|
        next unless room.is_a?(Hash)

        add_code_lock(out, room, 'door', room_id.to_s)
        walk_code_locks(room['objects'], out)
      end
      out
    end

    def walk_code_locks(list, out)
      Array(list).each do |obj|
        next unless obj.is_a?(Hash)

        add_code_lock(out, obj, 'object', obj['id'])
        walk_code_locks(obj['contents'], out)
      end
    end

    def add_code_lock(out, hash, target_type, target_id)
      return unless hash.key?(CODE_FOUND_IN_KEY) && CODE_LOCK_TYPES.include?(hash['lockType'])

      code = hash['requires']
      code = code.to_s if code.is_a?(Integer)
      return unless code.is_a?(String) && !code.strip.empty?

      sources = Array(hash[CODE_FOUND_IN_KEY]).first(MAX_CODE_SOURCES).select { |id| id.is_a?(String) && !id.empty? }
      return if sources.empty?

      out << { code: code, lock_type: hash['lockType'], sources: sources,
               target_type: target_type, target_id: target_id.is_a?(String) ? target_id : nil }
    end
  end
end
