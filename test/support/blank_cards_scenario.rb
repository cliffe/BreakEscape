# frozen_string_literal: true

# scenarios/test_eh_blank_cards (plain JSON, no ERB tags), for the EH1 blank card tests.
module BlankCardsScenario
  PATH = File.expand_path('../../scenarios/test_eh_blank_cards/scenario.json.erb', __dir__)

  def self.data
    JSON.parse(File.read(PATH))
  end
end
