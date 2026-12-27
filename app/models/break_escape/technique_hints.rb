module BreakEscape
  # EH1: the player's switch "Show techniques that fit". A scenario offers it by setting
  # `techniqueHints` to "ask" (switch off) or "show" (switch on); that value is the default, and the
  # player may change it at any time. With the key unset, or anything else, there is no switch and
  # nothing here runs.
  #
  # player_state keys (server-written only; the sync cannot write them, and a Restart keeps both):
  #   techniqueHintsChoice   "ask" or "show", once the player has changed it.
  #   techniqueHintsHistory  [{ 'at' => iso time, 'to' => mode }], newest last, at most HISTORY_MAX,
  #                          so a playtest report can say which way it was set and when. Never sent.
  module TechniqueHints
    extend ActiveSupport::Concern

    MODES = %w[ask show].freeze
    CHOICE_KEY = 'techniqueHintsChoice'.freeze
    HISTORY_KEY = 'techniqueHintsHistory'.freeze
    HISTORY_MAX = 50

    # The scenario's own value, "ask" or "show", else nil.
    def technique_hints_default
      value = scenario_data.is_a?(Hash) ? scenario_data['techniqueHints'] : nil
      MODES.include?(value) ? value : nil
    end

    # The mode in force: nil unless the scenario sets one, otherwise the player's stored choice,
    # else the scenario's value.
    def technique_hints_mode
      default = technique_hints_default
      return nil unless default

      choice = player_state.is_a?(Hash) ? player_state[CHOICE_KEY] : nil
      MODES.include?(choice) ? choice : default
    end

    # What the browser is told about the switch.
    def technique_hints_view
      { 'on' => technique_hints_mode == 'show', 'default_on' => technique_hints_default == 'show' }
    end

    # Set the switch. The caller holds the game lock. Writes nothing when the mode is unchanged.
    def set_technique_hints!(on)
      mode = on ? 'show' : 'ask'
      return if technique_hints_mode == mode

      player_state[CHOICE_KEY] = mode
      history = Array(player_state[HISTORY_KEY]) + [{ 'at' => Time.current.utc.iso8601, 'to' => mode }]
      player_state[HISTORY_KEY] = history.last(HISTORY_MAX)
      save!
    end
  end
end
