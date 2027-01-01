module BreakEscape
  # EH start screens (tmp/handover/eh-start/CONTRACT.md). A mission with `startScreens: true` asks,
  # before a new game starts, in this order: You (the configuration page), Difficulty, then the role
  # (PlayerRoles) when it has playerRoles. A mission without the field behaves exactly as before.
  #
  # The difficulty is one of three words, saved per game in player_state by the server only:
  #   playerDifficulty  'easy' (Story mode and hints), 'normal' (hints) or 'tough' (neither).
  #                     Kept by a Restart and by a new case; never written by a sync.
  # It is taken only while the game has not started: no role picked and no progress
  # (PlayerRoles#role_progress?), under the game lock. Changing it before then is allowed (Back).
  # It changes no browser-wide setting: the game page reads it from breakEscapeConfig.difficulty.
  module StartScreens
    extend ActiveSupport::Concern

    START_SCREENS_KEY = 'startScreens'.freeze
    DIFFICULTY_KEY = 'playerDifficulty'.freeze
    DIFFICULTIES = %w[easy normal tough].freeze
    DEFAULT_DIFFICULTY = 'normal'.freeze

    def start_screens?
      scenario_data.is_a?(Hash) && scenario_data[START_SCREENS_KEY] == true
    end

    # The saved word, or nil.
    def player_difficulty
      value = player_state.is_a?(Hash) ? player_state[DIFFICULTY_KEY] : nil
      DIFFICULTIES.include?(value) ? value : nil
    end

    # The screens may still be shown and changed: a start-screens game with no role picked and no
    # progress. A game under way never asks again.
    def start_screens_open?
      start_screens? && player_role_id.nil? && !role_progress?
    end

    # games#show sends the player to You (then Difficulty) only while this holds.
    def difficulty_choice_needed?
      start_screens_open? && player_difficulty.nil?
    end

    # Save the difficulty. Returns { status:, body: } for the controller. The caller holds the game lock.
    def choose_difficulty!(value)
      unless start_screens?
        return start_refusal(:no_start_screens, 'This mission does not ask for a difficulty.', :unprocessable_entity)
      end
      unless value.is_a?(String) && DIFFICULTIES.include?(value)
        return start_refusal(:bad_difficulty, 'That is not one of the difficulties.', :unprocessable_entity)
      end
      unless start_screens_open?
        return start_refusal(:started, 'This game has already started, so its difficulty stays as it is.', :conflict)
      end

      player_state[DIFFICULTY_KEY] = value
      save!
      # "Show techniques that fit" (TechniqueHints), only where the mission has it: on for Easy, off for
      # Tough, and the mission's own setting for Normal. The player can still switch it in the Menu.
      hints = technique_hints_default
      set_technique_hints!(value == 'easy' || (value == 'normal' && hints == 'show')) if hints
      { status: :ok, body: { success: true, difficulty: value } }
    end

    # The value to preselect: this game's own, else the player's last choice in another game of this
    # mission, else Normal. Read-only.
    def difficulty_prefill
      player_difficulty || last_start_choice(DIFFICULTY_KEY, DIFFICULTIES) || DEFAULT_DIFFICULTY
    end

    # The role to preselect when none is chosen: the player's last pick in this mission, if this
    # game still offers it.
    def role_prefill
      ids = player_roles.map { |r| r['id'] }
      last_start_choice(PlayerRoles::ROLE_STATE_KEY, ids)
    end

    private

    def start_refusal(reason, message, status)
      { status: status, body: { success: false, reason: reason.to_s, error: message } }
    end

    # The latest value of player_state[key] in this player's other games of this mission, if it is
    # one of `allowed`.
    def last_start_choice(key, allowed)
      return nil if allowed.empty? || player.nil? || mission_id.nil?

      value = self.class.where(player: player, mission_id: mission_id)
                  .where.not(id: id)
                  .where('player_state ->> ? IS NOT NULL', key)
                  .order(updated_at: :desc)
                  .limit(1)
                  .pick(Arel.sql(self.class.sanitize_sql_array(['player_state ->> ?', key])))
      allowed.include?(value) ? value : nil
    end
  end
end
