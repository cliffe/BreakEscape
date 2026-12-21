# frozen_string_literal: true

require 'openssl'

module BreakEscape
  # Gives the client what it needs to tell a wrong key from a right one without ever seeing
  # a `requires`. A key with no cuts/keyPins of its own takes the pins of the key lock it
  # really opens (matched on the same identity rule has_key_in_inventory? uses), so the
  # lockpicking minigame refuses a key that does not fit. A key that opens nothing gets pins of
  # its own, seeded so they equal no lock's: it is cut like any other key and fits nothing. A
  # key lock authored with no keyPins takes its key's authored pins, else seeded pins, the same
  # on the lock and on its key. The server still decides every unlock; this only shapes what is
  # served.
  #
  # Derived on the way out, never written to scenario_data or player_state.
  module KeyPinsForClient
    module_function

    PIN_COUNT = 4
    PIN_MIN = 25
    PIN_MAX = 65
    CUT_FIELDS = %w[cuts keyPins key_pins].freeze
    CUT_GAP = 20

    # Deterministic per (game id, target): PIN_COUNT integers in PIN_MIN..PIN_MAX. Keyed with the
    # app secret so the pins of a guessed reference cannot be worked out from the public game id.
    def seeded_pins(game_id, target_id)
      bytes = OpenSSL::HMAC.digest('SHA256', Rails.application.secret_key_base.to_s, "#{game_id}:#{target_id}").bytes
      span = PIN_MAX - PIN_MIN + 1
      bytes.first(PIN_COUNT).map { |b| PIN_MIN + (b % span) }
    end

    # { lock reference => [pin sets] } for every key lock in the scenario. Authored lock pins
    # come first. A lock with none takes the authored pins of a key that opens it, else one
    # seeded set per lock (its sorted references joined), registered under each reference that
    # has no authored set. Built once per payload and passed to apply!.
    def lock_pins_index(scenario_data, game_id)
      authored = Hash.new { |h, k| h[k] = [] }
      pinless = []
      key_pins = Hash.new { |h, k| h[k] = [] }
      walk(scenario_data) do |hash|
        if key_lock?(hash)
          refs = lock_refs(hash)
          if usable_pins?(hash['keyPins'])
            refs.each { |ref| authored[ref] << hash['keyPins'] unless authored[ref].include?(hash['keyPins']) }
          else
            pinless << refs
          end
        elsif key_item?(hash)
          pins = authored_key_pins(hash)
          candidates_of(hash).each { |c| key_pins[c] << pins unless key_pins[c].include?(pins) } if pins
        end
      end
      pinless.uniq.each do |refs|
        open_refs = refs.reject { |ref| authored.key?(ref) }
        next if open_refs.empty?

        pins = refs.filter_map { |ref| key_pins[ref].first }.first || seeded_pins(game_id, refs.sort.join('|'))
        open_refs.each { |ref| authored[ref] << pins }
      end
      authored.default_proc = nil
      authored
    end

    # Rewrites obj (a client-bound copy) in place. Run it before `requires` is stripped.
    # `wrapped` marks the scenarioData of a key item, which takes its outer item's pins.
    def apply!(obj, index, game_id, wrapped = false)
      case obj
      when Hash
        apply_to_lock!(obj, index, game_id) if key_lock?(obj)
        apply_to_key!(obj, index, game_id) if key_item?(obj) && !wrapped
        obj['allKeys'].each { |entry| apply_to_key!(entry, index, game_id) if entry.is_a?(Hash) } if obj['allKeys'].is_a?(Array)
        outer_key = key_item?(obj)
        obj.each { |field, value| apply!(value, index, game_id, outer_key && field == 'scenarioData') }
      when Array
        obj.each { |item| apply!(item, index, game_id) }
      end
      obj
    end

    def apply_to_lock!(lock, index, game_id)
      return if usable_pins?(lock['keyPins'])

      refs = lock_refs(lock)
      pins = refs.filter_map { |ref| index[ref]&.first }.first || seeded_pins(game_id, refs.sort.join('|'))
      lock['keyPins'] = pins.dup
    end

    def apply_to_key!(key, index, game_id)
      inner = key['scenarioData'].is_a?(Hash) ? key['scenarioData'] : nil
      return if [key, inner].compact.any? { |h| CUT_FIELDS.any? { |f| h[f].present? } }

      candidates = candidates_of(key)
      candidates |= candidates_of(inner) if inner
      forged = [key, inner].compact.any? { |h| BreakEscape::ItemIdentity.client_forged?(h) }
      pins = forged ? nil : candidates.filter_map { |c| index[c]&.first }.first
      pins ||= decoy_pins(index, game_id, candidates.first || key['name'] || inner&.dig('name') || 'key')
      key['keyPins'] = pins.dup
      inner['keyPins'] = pins.dup if inner
    end

    # Pins for a key that opens nothing: its own seeded set, nudged by a counter if it would
    # equal some lock's pins (it must fit nothing).
    def decoy_pins(index, game_id, label)
      taken = index.values.flatten(1)
      counter = 0
      loop do
        pins = seeded_pins(game_id, counter.zero? ? "nofit:#{label}" : "nofit:#{label}:#{counter}")
        return pins unless taken.include?(pins)

        counter += 1
      end
    end

    # Authored pins of a key, whichever field it uses (cuts are pin - CUT_GAP).
    def authored_key_pins(key)
      [key, (key['scenarioData'] if key['scenarioData'].is_a?(Hash))].compact.each do |h|
        %w[keyPins key_pins].each { |f| return h[f] if usable_pins?(h[f]) }
        return h['cuts'].map { |c| c + CUT_GAP } if usable_pins?(h['cuts']) && h['cuts'].all?(Numeric)
      end
      nil
    end

    def candidates_of(item)
      BreakEscape::ItemIdentity.identity_candidates(item)
    end

    def key_lock?(hash)
      hash['lockType'] == 'key' && lock_refs(hash).any?
    end

    def key_item?(hash)
      hash['type'] == 'key'
    end

    def lock_refs(hash)
      Array(hash['requires']).select { |r| r.is_a?(String) && !r.empty? }
    end

    def usable_pins?(pins)
      pins.is_a?(Array) && pins.any?
    end

    def walk(obj, &block)
      case obj
      when Hash
        yield obj
        obj.each_value { |value| walk(value, &block) }
      when Array
        obj.each { |item| walk(item, &block) }
      end
    end
  end
end
