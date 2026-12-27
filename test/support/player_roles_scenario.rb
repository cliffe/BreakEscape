# frozen_string_literal: true

# scenarios/test_eh_roles (plain JSON, no ERB tags) and its mission, for the EH1 role tests.
module PlayerRolesScenario
  PATH = File.expand_path('../../scenarios/test_eh_roles/scenario.json.erb', __dir__)

  def self.data
    JSON.parse(File.read(PATH))
  end

  def self.mission
    BreakEscape::Mission.find_or_create_by!(name: 'test_eh_roles') do |m|
      m.display_name = 'Test: player roles'
      m.published = true
      m.difficulty_level = 1
    end
  end

  def self.prefer_sprite!(player)
    BreakEscape::PlayerPreference.find_or_create_by!(player: player) do |pref|
      pref.selected_sprite = 'female_hacker_hood_v2'
      pref.in_game_name = 'TestAgent'
    end
  end
end
