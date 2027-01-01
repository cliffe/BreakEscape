# frozen_string_literal: true

require 'set'

module BreakEscape
  # The tokens of a scenario that can name a room object the PLAYER has a reason to touch
  # (card 20b, owner points 25 and 34). An object with no text and no action of its own stays
  # live in the browser only when one of these tokens is its id (Game#mark_referenced_objects!
  # sends `referenced: true`, nothing more).
  #
  # Every string and hash key counts except data about how CHARACTERS use things, which gives the
  # player nothing to do:
  #   - on a room object: affordance (its breakable block aside: spoil and mend are player choices,
  #     judged in the browser), needsTag, officeType;
  #   - on an NPC: its needs, home, interests, onUse hooks, habits, workarounds, seating, poses,
  #     patrol, chatter and exchanges, and the other needs-system settings in NPC_CHARACTER_KEYS;
  #   - lighting blocks (a room's emitters are keyed by object id), chatter pools, actionIcons;
  #   - an event mapping's eventPattern when it is an NPC event (npc_used:<id>, npc_queued:<id>, ...).
  # The rest of such a mapping is still read. When unsure, a key is read: the object stays live.
  #
  # Plain Ruby, no ActiveSupport, so scripts/validate_scenario.rb can require_relative it and agree
  # with the server.
  module ObjectReferenceTokens
    TOKEN = /[A-Za-z0-9_-]+/.freeze

    OBJECT_CHARACTER_KEYS = %w[affordance needsTag officeType].freeze
    NPC_CHARACTER_KEYS = %w[
      needs needsHome interests onUse needsRooms needsAvoidRooms needsKnownRooms needsDeferMin needsSpeed
      needsMinHomeS needsCompany seated swivel poses socialUse usePayload awayTiming answersPhones habits
      workNeeds workarounds chatter exchanges
    ].freeze
    ANYWHERE_CHARACTER_KEYS = %w[lighting actionIcons].freeze
    TOP_CHARACTER_KEYS = %w[chatter].freeze

    module_function

    # @return [Set<String>] tokens of the scenario outside character-use data
    def player_tokens(data)
      tokens = Set.new
      walk(data, :top, tokens)
      tokens
    end

    # Tokens of free text (an ink story): all of it counts.
    def text_tokens(text, tokens = Set.new)
      text.to_s.scan(TOKEN) { |t| tokens << t }
      tokens
    end

    # kind: :top, :room, :object, :npc, :behavior or :any (what the hash being walked is)
    def walk(value, kind, tokens)
      case value
      when String then value.scan(TOKEN) { |t| tokens << t }
      when Array then value.each { |x| walk(x, kind == :objects ? :object : (kind == :npcs ? :npc : :any), tokens) }
      when Hash then walk_hash(value, kind, tokens)
      end
    end

    def walk_hash(hash, kind, tokens)
      npc_event = hash['eventPattern'].is_a?(String) && hash['eventPattern'].start_with?('npc_')
      hash.each do |key, x|
        next if key == 'id' # the object's own id
        next if skip_key?(kind, key)
        next if key == 'eventPattern' && npc_event

        walk(key, :any, tokens) # a reference can be held as a key
        if kind == :object && key == 'affordance'
          walk(x['breakable'], :any, tokens) if x.is_a?(Hash)
          next
        end
        walk(x, child_kind(kind, key), tokens)
      end
    end

    def skip_key?(kind, key)
      return true if ANYWHERE_CHARACTER_KEYS.include?(key)
      return true if kind == :top && TOP_CHARACTER_KEYS.include?(key)
      return true if kind == :npc && NPC_CHARACTER_KEYS.include?(key)
      return true if kind == :behavior && key == 'patrol'
      # affordance is read for its breakable block only (walk_hash)
      kind == :object && OBJECT_CHARACTER_KEYS.include?(key) && key != 'affordance'
    end

    CHILD_KINDS = {
      %i[top rooms] => :rooms, %i[room objects] => :objects, %i[object contents] => :objects,
      %i[object itemsHeld] => :objects, %i[npc itemsHeld] => :objects, %i[room npcs] => :npcs, %i[top npcs] => :npcs,
      %i[top phoneNPCs] => :npcs, %i[npc behavior] => :behavior
    }.freeze

    def child_kind(kind, key)
      return :room if kind == :rooms

      CHILD_KINDS.fetch([kind, key.to_s.to_sym], :any)
    end
    private_class_method :walk, :walk_hash, :skip_key?, :child_kind
  end
end
