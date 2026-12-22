module BreakEscape
  module Companion
    # Masks a game's own secrets out of companion text before anything is written
    # (review S1, S3). Sources: values of secret-named keys and "requires" on non-item locks
    # in scenario_data (the rule tools/scenario_grep.rb uses), and VM flags in player_state.
    # Exact-token, case-insensitive matches of 4 or more characters, plus any flag{...}
    # shape. The marker never carries a length. Never log what was matched.
    class Masker
      MARK = '[masked]'.freeze
      MIN_SECRET = 4
      SECRET_KEY = /pass|pin|code|secret|answer|hash|phrase|credential|combination|solution|flag/i
      ITEM_LOCKS = %w[key rfid biometric bluetooth].freeze
      FLAG_SHAPE = /flag\{[^}]*\}/i
      MAX_DEPTH = 40

      def self.for_game(game)
        values = Set.new
        collect_scenario(game.scenario_data, values) if game.respond_to?(:scenario_data)
        state = game.respond_to?(:player_state) ? game.player_state : nil
        if state.is_a?(Hash)
          collect_all(state['flags_by_vm'], values)
          collect_all(state['standalone_flags'], values)
        end
        new(values)
      end

      # Values of secret-named keys and non-item "requires", at any depth.
      def self.collect_scenario(node, out, depth = 0)
        return if depth > MAX_DEPTH

        case node
        when Hash
          lock_type = node['lockType']
          node.each do |k, v|
            key = k.to_s
            if key.match?(SECRET_KEY) || (key == 'requires' && !ITEM_LOCKS.include?(lock_type))
              collect_scalars(v, out)
            end
            collect_scenario(v, out, depth + 1) if v.is_a?(Hash) || v.is_a?(Array)
          end
        when Array
          node.each { |v| collect_scenario(v, out, depth + 1) }
        end
      end

      # A scalar, or an array of scalars (one level, as scenario_grep reads arrays).
      def self.collect_scalars(value, out)
        case value
        when String, Integer, Float then out << value.to_s
        when Array then value.each { |v| out << v.to_s if v.is_a?(String) || v.is_a?(Integer) || v.is_a?(Float) }
        end
      end

      # Every string or number leaf.
      def self.collect_all(node, out, depth = 0)
        return if depth > MAX_DEPTH

        case node
        when Hash then node.each_value { |v| collect_all(v, out, depth + 1) }
        when Array then node.each { |v| collect_all(v, out, depth + 1) }
        when String, Integer, Float then out << node.to_s
        end
      end

      def initialize(values)
        list = values.map { |v| v.to_s.strip }.select { |v| v.length >= MIN_SECRET }.uniq.sort_by { |v| -v.length }
        @pattern = if list.empty?
                     nil
        else
                     Regexp.new("(?<![[:alnum:]])(?:#{list.map { |v| Regexp.escape(v) }.join('|')})(?![[:alnum:]])", Regexp::IGNORECASE)
        end
      end

      def mask_string(str)
        out = str.gsub(FLAG_SHAPE, MARK)
        @pattern ? out.gsub(@pattern, MARK) : out
      end

      # A deep copy with every string value (and hash key) masked.
      def mask(node, depth = 0)
        return nil if depth > MAX_DEPTH

        case node
        when String then mask_string(node)
        when Array then node.map { |v| mask(v, depth + 1) }
        when Hash then node.each_with_object({}) { |(k, v), h| h[mask_string(k.to_s)] = mask(v, depth + 1) }
        else node
        end
      end
    end
  end
end
