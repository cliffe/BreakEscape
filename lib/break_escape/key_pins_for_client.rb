# frozen_string_literal: true

require 'digest'

module BreakEscape
  # Gives the client what it needs to tell a wrong key from a right one without ever seeing
  # a `requires`. A key with no cuts/keyPins of its own takes the pins of the key lock it
  # really opens (matched on the same identity rule has_key_in_inventory? uses), so the
  # lockpicking minigame refuses a key that does not fit. A key that opens nothing is marked
  # noFit. A key lock authored with no keyPins gets seeded pins, the same on the lock and on
  # its key. The server still decides every unlock; this only shapes what is served.
  #
  # Derived on the way out, never written to scenario_data or player_state.
  module KeyPinsForClient
    module_function

    PIN_COUNT = 4
    PIN_MIN = 25
    PIN_MAX = 65
    CUT_FIELDS = %w[cuts keyPins key_pins].freeze

    # Deterministic per (game id, lock reference): PIN_COUNT integers in PIN_MIN..PIN_MAX.
    def seeded_pins(game_id, target_id)
      bytes = Digest::SHA256.digest("#{game_id}:#{target_id}").bytes
      span = PIN_MAX - PIN_MIN + 1
      bytes.first(PIN_COUNT).map { |b| PIN_MIN + (b % span) }
    end

    # { lock reference => [pin sets] } for every key lock in the scenario, authored sets
    # first. A lock with no authored pins contributes the seeded set only when no other lock
    # sharing its reference is authored. Built once per payload and passed to apply!.
    def lock_pins_index(scenario_data, game_id)
      authored = Hash.new { |h, k| h[k] = [] }
      pinless = []
      walk(scenario_data) do |hash|
        next unless key_lock?(hash)

        refs = lock_refs(hash)
        pins = hash['keyPins']
        refs.each do |ref|
          if usable_pins?(pins)
            authored[ref] << pins unless authored[ref].include?(pins)
          else
            pinless << ref
          end
        end
      end
      pinless.uniq.each { |ref| authored[ref] << seeded_pins(game_id, ref) unless authored.key?(ref) }
      authored.default_proc = nil
      authored
    end

    # Rewrites obj (a client-bound copy) in place. Run it before `requires` is stripped.
    def apply!(obj, index, game_id)
      case obj
      when Hash
        apply_to_lock!(obj, index, game_id) if key_lock?(obj)
        apply_to_key!(obj, index) if key_item?(obj)
        obj['allKeys'].each { |entry| apply_to_key!(entry, index) if entry.is_a?(Hash) } if obj['allKeys'].is_a?(Array)
        obj.each_value { |value| apply!(value, index, game_id) }
      when Array
        obj.each { |item| apply!(item, index, game_id) }
      end
      obj
    end

    def apply_to_lock!(lock, index, game_id)
      return if usable_pins?(lock['keyPins'])

      ref = lock_refs(lock).first
      return unless ref

      lock['keyPins'] = (index[ref]&.first || seeded_pins(game_id, ref)).dup
    end

    def apply_to_key!(key, index)
      inner = key['scenarioData'].is_a?(Hash) ? key['scenarioData'] : nil
      return if [key, inner].compact.any? { |h| CUT_FIELDS.any? { |f| h[f].present? } }

      candidates = BreakEscape::ItemIdentity.identity_candidates(key)
      candidates |= BreakEscape::ItemIdentity.identity_candidates(inner) if inner
      pins = candidates.filter_map { |c| index[c]&.first }.first
      if pins
        key['keyPins'] = pins.dup
      else
        key['noFit'] = true
      end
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
