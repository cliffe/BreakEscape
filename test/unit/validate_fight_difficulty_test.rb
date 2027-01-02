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

  test 'the validator checks hostile.poise and staggerMs ranges and warns on a guarded poise' do
    base = File.read(File.join(ROOT, 'scenarios/test_combat_arena/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      File.write(path, base.sub('"fightStyle": "slugger"', '"fightStyle": "slugger", "poise": 500, "staggerMs": 50'))
      out = validator_output(path)
      assert_match(/hostile\.poise must be a number from 0 to 200/, out)
      assert_match(/hostile\.staggerMs must be a number from 200 to 2000/, out)
      File.write(path, base.sub('"fightStyle": "guarded"', '"fightStyle": "guarded", "poise": 40'))
      assert_match(/poise has no effect on a guarded NPC/, validator_output(path))
      File.write(path, base.sub('"fightStyle": "slugger"', '"fightStyle": "slugger", "poise": 40, "staggerMs": 900'))
      assert_no_match(/hostile\.(poise|staggerMs)/, validator_output(path))
    end
  end

  test 'the validator checks hostile.guardReactivity (0 to 1) and guardBreakAt (20 to 400)' do
    base = File.read(File.join(ROOT, 'scenarios/test_combat_arena/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      File.write(path, base.sub('"fightStyle": "slugger"', '"fightStyle": "slugger", "guardReactivity": 2, "guardBreakAt": 5'))
      out = validator_output(path)
      assert_match(/hostile\.guardReactivity must be a number from 0 to 1/, out)
      assert_match(/hostile\.guardBreakAt must be a number from 20 to 400/, out)
      File.write(path, base.sub('"fightStyle": "slugger"', '"fightStyle": "slugger", "guardReactivity": 0.4, "guardBreakAt": 60'))
      assert_no_match(/hostile\.(guardReactivity|guardBreakAt)/, validator_output(path))
    end
  end

  test 'the schema declares combat.maxAttackers and the validator accepts 1 to 8 only' do
    prop = schema.dig('properties', 'combat', 'properties', 'maxAttackers')
    assert prop, 'combat.maxAttackers declared'
    assert_equal 'integer', prop['type']
    assert_equal [1, 8], [prop['minimum'], prop['maximum']]
    base = File.read(File.join(ROOT, 'scenarios/m01_first_contact/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      [0, 9, 2.5, '"two"'].each do |bad|
        File.write(path, base.sub('"fightDifficulty": "story"', %("fightDifficulty": "story", "maxAttackers": #{bad})))
        assert_match(/combat\.maxAttackers must be a whole number from 1 to 8/, validator_output(path), bad.to_s)
      end
      [1, 1.0].each do |good|
        File.write(path, base.sub('"fightDifficulty": "story"', %("fightDifficulty": "story", "maxAttackers": #{good})))
        assert_no_match(/maxAttackers/, validator_output(path), good.to_s)
      end
      # a whole Float is an integer to the schema and the engine; on a standard dial any count 1 to 8 is clean
      [2.0, 3, 8].each do |good|
        File.write(path, base.sub('"fightDifficulty": "story"', %("fightDifficulty": "standard", "maxAttackers": #{good})))
        assert_no_match(/maxAttackers/, validator_output(path), good.to_s)
      end
      # story means story: a count above 1 on a story dial draws a warning, not an error
      [3, 2.0].each do |dead|
        File.write(path, base.sub('"fightDifficulty": "story"', %("fightDifficulty": "story", "maxAttackers": #{dead})))
        out = validator_output(path)
        assert_match(/WARNING: combat\.maxAttackers .* no effect while combat\.fightDifficulty is "story"/, out, dead.to_s)
        assert_no_match(/must be a whole number from 1 to 8/, out, dead.to_s)
      end
    end
  end

  test 'the schema declares the glancing-hit keys' do
    props = schema.dig('properties', 'combat', 'properties')
    assert_equal 'boolean', props.dig('glancingHits', 'type')
    assert_equal 'number', props.dig('cleaveShare', 'type')
    assert_equal [0.1, 1], [props.dig('cleaveShare', 'minimum'), props.dig('cleaveShare', 'maximum')]
  end

  test 'the validator checks combat.glancingHits and combat.cleaveShare' do
    base = File.read(File.join(ROOT, 'scenarios/test_combat_arena/scenario.json.erb'))
    m01 = File.read(File.join(ROOT, 'scenarios/m01_first_contact/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      combat = ->(text, extra) { text.sub('"rooms": {', %("combat": { #{extra} }, "rooms": {)) }
      [0.05, 1.5, '"x"'].each do |bad|
        File.write(path, combat.call(base, %("cleaveShare": #{bad})))
        assert_match(/combat\.cleaveShare/, validator_output(path), bad.to_s)
      end
      [0.1, 0.3, 1, 1.0].each do |good|
        File.write(path, combat.call(base, %("cleaveShare": #{good})))
        assert_no_match(/combat\.cleaveShare must/, validator_output(path), good.to_s)
      end
      File.write(path, combat.call(base, '"glancingHits": "no"'))
      assert_match(/combat\.glancingHits must be true or false/, validator_output(path))
      File.write(path, combat.call(base, '"glancingHits": false'))
      assert_no_match(/combat\.glancingHits must|changes nothing/, validator_output(path), 'a hostile scenario may turn it off')
      File.write(path, m01.sub('"fightDifficulty": "story"', '"fightDifficulty": "story", "glancingHits": false').gsub(/"hostile":\s*\{/, '"hostileX": {'))
      assert_match(/WARNING: combat\.glancingHits is false but no NPC authors a behavior\.hostile block/, validator_output(path))
    end
  end

  test 'the schema declares combat.npcGuard as off, light or full' do
    assert_equal %w[off light full], schema.dig('properties', 'combat', 'properties', 'npcGuard', 'enum')
  end

  test 'the validator checks combat.npcGuard' do
    base = File.read(File.join(ROOT, 'scenarios/test_combat_arena/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      combat = ->(extra) { base.sub('"rooms": {', %("combat": { #{extra} }, "rooms": {)) }
      ['"on"', '"Full"', 'true', '0', 'null'].each do |bad|
        File.write(path, combat.call(%("npcGuard": #{bad})))
        assert_match(/combat\.npcGuard must be "off", "light" or "full"/, validator_output(path), bad)
      end
      %w[off light full].each do |good|
        File.write(path, combat.call(%("npcGuard": "#{good}")))
        assert_no_match(/npcGuard/, validator_output(path), good)
      end
    end
  end

  test 'the validator checks combat.lonePressMs (a whole number from 0 to 1000)' do
    base = File.read(File.join(ROOT, 'scenarios/test_combat_arena/scenario.json.erb'))
    assert_equal 'integer', schema.dig('properties', 'combat', 'properties', 'lonePressMs', 'type')
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      combat = ->(extra) { base.sub('"rooms": {', %("combat": { #{extra} }, "rooms": {)) }
      [-1, 1001, 400.5, '"x"'].each do |bad|
        File.write(path, combat.call(%("lonePressMs": #{bad})))
        assert_match(/combat\.lonePressMs must be a whole number from 0 to 1000/, validator_output(path), bad.to_s)
      end
      [0, 400, 400.0, 1000].each do |good|
        File.write(path, combat.call(%("lonePressMs": #{good})))
        assert_no_match(/combat\.lonePressMs must/, validator_output(path), good.to_s)
      end
    end
  end

  test 'the validator checks hostile.openAfterSwingMs (0 to 2000) and glanceFloor (0.1 to 1)' do
    base = File.read(File.join(ROOT, 'scenarios/test_combat_arena/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      [[-1, 'openAfterSwingMs'], [2001, 'openAfterSwingMs'], [700.5, 'openAfterSwingMs']].each do |v, _|
        File.write(path, base.sub('"fightStyle": "slugger"', %("fightStyle": "slugger", "openAfterSwingMs": #{v})))
        assert_match(/hostile\.openAfterSwingMs must be a whole number from 0 to 2000/, validator_output(path), v.to_s)
      end
      [0, 700, 700.0, 2000].each do |v|
        File.write(path, base.sub('"fightStyle": "slugger"', %("fightStyle": "slugger", "openAfterSwingMs": #{v})))
        assert_no_match(/hostile\.openAfterSwingMs/, validator_output(path), v.to_s)
      end
      [0.05, 1.5].each do |v|
        File.write(path, base.sub('"fightStyle": "slugger"', %("fightStyle": "slugger", "glanceFloor": #{v})))
        assert_match(/hostile\.glanceFloor must be a number from 0\.1 to 1/, validator_output(path), v.to_s)
      end
      [0.1, 0.5, 1].each do |v|
        File.write(path, base.sub('"fightStyle": "slugger"', %("fightStyle": "slugger", "glanceFloor": #{v})))
        assert_no_match(/hostile\.glanceFloor/, validator_output(path), v.to_s)
      end
    end
  end
end
