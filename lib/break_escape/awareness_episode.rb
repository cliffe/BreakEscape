# frozen_string_literal: true

module BreakEscape
  # Questions about a scenario's awareness episode (social.awarenessEpisode) that the server
  # answers before the client has loaded the scenario. The stage rules mirror stagesFor,
  # isCheck and stepAwayBeats in minigames/episode-runner/episode-model.js.
  module AwarenessEpisode
    # Stages where the learner does the attacker's work.
    ATTACKER_STAGES = %w[osint build write mfa guess].freeze
    # The other stages a defendOnly episode never runs. They come with the attack in most
    # episodes, and with everyday choices in ca16 and ca19, so they prove nothing alone.
    SHARED_STAGES = %w[mistake play flip].freeze

    module_function

    # True when the learner plays the attacker at some point, false when they never do, and
    # nil when the scenario has no awareness episode.
    #
    # An attack is one of: an attacker stage; a `play` stage with a landedGlobal (an attack
    # that can land, unlike ca16's reply board); or a world beat with the role "attack".
    def attack_half?(scenario_data)
      social = scenario_data.is_a?(Hash) ? scenario_data['social'] : nil
      episode = social.is_a?(Hash) ? social['awarenessEpisode'] : nil
      return nil unless episode.is_a?(Hash)
      return false if %w[defendOnly brief].include?(episode['variant'])

      stages = Array(episode['stages']).grep(String)
      return false if stages.include?('check')
      return true if stages.empty? # the runner's default list for a full episode has an attack
      return true if (stages & ATTACKER_STAGES).any?
      return true if stages.include?('play') && landing_play?(episode['play'])

      Array(episode['stepAways']).any? { |b| b.is_a?(Hash) && b['role'] == 'attack' }
    end

    def landing_play?(play)
      play.is_a?(Hash) && play['landedGlobal'].is_a?(String) && play['landedGlobal'].present?
    end
  end
end
