# frozen_string_literal: true

# scenarios/test_eh_deduce (plain JSON, no ERB tags), for the EH1 technique deduction tests.
module DeduceScenario
  PATH = File.expand_path('../../scenarios/test_eh_deduce/scenario.json.erb', __dir__)

  def self.data
    JSON.parse(File.read(PATH))
  end
end
