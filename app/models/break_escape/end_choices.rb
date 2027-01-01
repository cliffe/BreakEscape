# frozen_string_literal: true

module BreakEscape
  # The choices after a case's credits (owner playtest 29 Dec, point 3): "Play again" deals a new mystery and
  # "Next mission: <title>" opens the next case. Opt-in, under the scenario's top-level `endChoices`:
  #
  #   "endChoices": {
  #     "nextMission": "<mission name>",   optional: the mission offered next (Mission#name, the scenario folder)
  #     "playAgain":   true,               optional, default true: offer Play again (a new deal) when the game may have one
  #     "showLines":   false               optional, default false: the two plain lines beside the buttons
  #   }
  #
  # The browser never sees nextMission: the bootstrap copy keeps showLines only (slice_end_choices), and GET
  # /games/:id/end_choices answers only once the run has concluded. Its title and link are sent only when this player
  # may open that mission by the existing rules (MissionPolicy#show? and #create_game?, so the host's can_create_game
  # hook decides in Hacktivity). A mission they may not open, or one that does not exist, gives no next entry at all:
  # the answer is the same as for a scenario that names none.
  #
  # Play again uses the existing routes, never a new one: POST /reset with newCase where the page offers New mystery
  # (standalone: Game#new_case_offered?), else POST /new_session (a fresh game with a fresh deal) where GamePolicy
  # allows it. Only a case that can be dealt again (role sets or topic clues) offers it.
  module EndChoices
    END_CHOICES_KEY = 'endChoices'

    # The browser's copy of the setting: showLines only, as a boolean. nil for anything that is not a Hash.
    def self.slice_for_client(spec)
      return nil unless spec.is_a?(Hash)

      { 'showLines' => spec['showLines'] == true }
    end

    def end_choices_config
      data = scenario_data
      cfg = data.is_a?(Hash) ? data[END_CHOICES_KEY] : nil
      cfg.is_a?(Hash) ? cfg : nil
    end

    # The answer for GET /end_choices: { 'available' => false } before the run has concluded or without the setting,
    # else { 'available' => true, 'playAgain' => 'reset' | 'new_session' (or absent), 'next' => { title, url } (or absent) }.
    def end_choices_for_client(player)
      cfg = end_choices_config
      return { 'available' => false } unless cfg && run_concluded?

      answer = { 'available' => true }
      route = end_choice_play_again_route(player, cfg)
      answer['playAgain'] = route if route
      nxt = end_choice_next_mission(player, cfg)
      answer['next'] = nxt if nxt
      answer
    end

    private

    def end_choice_case_mission?
      data = scenario_data
      BreakEscape::DeductionDealer.role_sets?(data) || BreakEscape::TopicClues.on?(data)
    end

    def end_choice_play_again_route(player, cfg)
      return nil if cfg['playAgain'] == false
      return nil unless end_choice_case_mission?
      # The page's own New mystery (show.html.erb newCaseOffered): the same game row, its completion kept
      return 'reset' if !BreakEscape::Mission.hacktivity_mode? && new_case_offered?
      return nil if vm_set_state == :released # new_session refuses a released set

      end_choice_policy_allows?(BreakEscape::GamePolicy, player, self, :new_session?) ? 'new_session' : nil
    end

    def end_choice_next_mission(player, cfg)
      name = cfg['nextMission']
      return nil unless name.is_a?(String) && !name.strip.empty?

      mission = BreakEscape::Mission.find_by(name: name.strip)
      return nil if mission.nil? || mission.id == mission_id
      return nil unless end_choice_policy_allows?(BreakEscape::MissionPolicy, player, mission, :show?) &&
                        end_choice_policy_allows?(BreakEscape::MissionPolicy, player, mission, :create_game?)

      { 'title' => mission.display_name.to_s,
        'url' => BreakEscape::Engine.routes.url_helpers.mission_path(mission, next: 1) }
    end

    # A policy that raises refuses, as an access check should.
    def end_choice_policy_allows?(klass, player, record, query)
      !!klass.new(player, record).public_send(query)
    rescue StandardError => e
      Rails.logger.warn "[BreakEscape] end choices: #{klass.name}##{query} refused (#{e.class})"
      false
    end
  end
end
