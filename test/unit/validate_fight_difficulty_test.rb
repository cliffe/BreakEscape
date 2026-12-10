require 'test_helper'
require 'open3'
require 'tmpdir'

# combat.fightDifficulty (combat rework, slice 1): the schema declares the three values, the validator
# rejects anything else, and m01 and m02 carry "story".
class ValidateFightDifficultyTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def schema
    JSON.parse(File.read(File.join(ROOT, 'scripts/scenario-schema.json')))
  end

  def validator_output(path)
    out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
    out
  end

  test 'the schema declares combat.fightDifficulty as story, standard or hard' do
    prop = schema.dig('properties', 'combat', 'properties', 'fightDifficulty')
    assert prop, 'combat.fightDifficulty declared'
    assert_equal %w[story standard hard], prop['enum']
  end

  test 'm01 and m02 set the story difficulty' do
    %w[m01_first_contact m02_ransomed_trust].each do |m|
      src = File.read(File.join(ROOT, 'scenarios', m, 'scenario.json.erb'))
      assert_match(/"combat":\s*\{\s*"fightDifficulty":\s*"story"\s*\}/, src, m)
    end
  end

  test 'the validator accepts story and rejects an unknown value' do
    base = File.read(File.join(ROOT, 'scenarios/m01_first_contact/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      good = File.join(dir, 'scenario.json.erb')
      File.write(good, base)
      assert_no_match(/fightDifficulty/, validator_output(good))
      bad = File.join(dir, 'bad.json.erb')
      File.write(bad, base.sub('"fightDifficulty": "story"', '"fightDifficulty": "brutal"'))
      assert_match(/fightDifficulty/, validator_output(bad))
    end
  end
end
