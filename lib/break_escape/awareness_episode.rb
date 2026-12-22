# frozen_string_literal: true

module BreakEscape
  # Questions about a scenario's awareness episode (social.awarenessEpisode) that the server
  # answers before the client has loaded the scenario. The stage rules mirror stagesFor,
  # isCheck and stepAwayBeats in minigames/episode-runner/episode-model.js.
  module AwarenessEpisode
    # Stages where the learner does the attacker's work. `play` is the runner's shared
    # attacker-scene stage: ca08's takeover, ca16's offer to eight staff.
    ATTACKER_STAGES = %w[osint build write mfa guess play].freeze
    # The other stages a defendOnly episode never runs. ca19 has both with everyday choices
    # and no attacker, so they prove nothing alone.
    SHARED_STAGES = %w[mistake flip].freeze

    module_function

    # True when the learner plays the attacker at some point, false when they never do, and
    # nil when the scenario has no awareness episode.
    #
    # An attack is an attacker stage, or a world beat with the role "attack".
    def attack_half?(scenario_data)
      social = scenario_data.is_a?(Hash) ? scenario_data['social'] : nil
      episode = social.is_a?(Hash) ? social['awarenessEpisode'] : nil
      return nil unless episode.is_a?(Hash)
      return false if %w[defendOnly brief].include?(episode['variant'])

      stages = Array(episode['stages']).grep(String)
      return false if stages.include?('check')
      return true if stages.empty? # the runner's default list for a full episode has an attack
      return true if (stages & ATTACKER_STAGES).any?

      Array(episode['stepAways']).any? { |b| b.is_a?(Hash) && b['role'] == 'attack' }
    end
  end
end
