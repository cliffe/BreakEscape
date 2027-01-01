require 'test_helper'
require 'open3'
require 'tmpdir'
require_relative '../../scripts/validate_hostile_phases'

# Combat slice 7: behavior.hostile.phases, byDifficulty, bossBar, keepDamageOnRespawn and keptDamageLine.
class ValidateHostilePhasesTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def boss(extra = {})
    {
      'maxHP' => 100, 'fightStyle' => 'guarded', 'guardBreakAt' => 60,
      'areaAttack' => { 'radius' => 2, 'damage' => 12, 'windUpMs' => 2000, 'cooldownMs' => 9000 },
      'phases' => [
        { 'atHPFraction' => 0.66, 'set' => { 'guardReactivity' => 0.7, 'areaAttack' => { 'cooldownMs' => 7000 } } },
        { 'atHPFraction' => 0.33, 'set' => { 'tint' => '#7fb069', 'windupScale' => 0.8, 'recoveryMs' => 1400,
                                              'areaAttack' => { 'cooldownMs' => 6000 } } }
      ],
      'byDifficulty' => { 'story' => { 'fightStyle' => 'brawler', 'areaAttack' => { 'damage' => 7, 'cooldownMs' => 11_000 } } }
    }.merge(extra)
  end

  def issues_for(hostile)
    json = { 'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'boss', 'behavior' => { 'hostile' => hostile } }] } } }
    ValidateHostilePhases.check(json)
  end

  def assert_issue(hostile, pattern)
    out = issues_for(hostile).join("\n")
    assert_match(pattern, out)
  end

  test 'a well formed boss passes' do
    assert_empty issues_for(boss)
  end

  test 'roomTether takes stay or follow; anything else is HP10' do
    %w[stay follow].each { |t| assert_empty issues_for('maxHP' => 30, 'roomTether' => t), t }
    assert_issue({ 'maxHP' => 30, 'roomTether' => 'roam' }, /roomTether.*HP10/)
    assert_issue({ 'maxHP' => 30, 'roomTether' => true }, /roomTether.*HP10/)
  end

  test 'roomTether stay with chaseAcrossRooms warns' do
    assert_issue({ 'maxHP' => 30, 'roomTether' => 'stay', 'chaseAcrossRooms' => true }, /WARNING.*stay wins.*HP10/)
  end

  test 'fightTip is a non-empty string of at most 160 characters' do
    assert_empty issues_for('maxHP' => 30, 'fightTip' => 'Block his swipe, then hit back.')
    assert_issue({ 'maxHP' => 30, 'fightTip' => '  ' }, /fightTip.*HP10/)
    assert_issue({ 'maxHP' => 30, 'fightTip' => 'x' * 161 }, /fightTip.*HP10/)
    assert_issue({ 'maxHP' => 30, 'fightTip' => 3 }, /fightTip.*HP10/)
  end

  test 'revealGraceMs accepts a whole number from 0 to 5000' do
    [0, 1200, 5000].each { |ms| assert_empty issues_for('maxHP' => 30, 'revealGraceMs' => ms), ms.to_s }
  end

  test 'revealGraceMs refuses a negative, too large, fractional or non-number value' do
    [-1, 5001, 1.5, '1500', nil].each { |v| assert_issue({ 'maxHP' => 30, 'revealGraceMs' => v }, /revealGraceMs.*\[HP9\]/) }
  end

  test 'a hostile with no phase keys passes untouched' do
    assert_empty issues_for('maxHP' => 5)
  end

  test 'fractions must strictly fall inside 0 and 1, at most three entries' do
    set = { 'guardReactivity' => 0.5 }
    assert_issue(boss('phases' => [{ 'atHPFraction' => 0.3, 'set' => set }, { 'atHPFraction' => 0.5, 'set' => set }]), /lower than the entry before/)
    assert_issue(boss('phases' => [{ 'atHPFraction' => 1, 'set' => set }]), /above 0 and below 1/)
    assert_issue(boss('phases' => [{ 'atHPFraction' => 0, 'set' => set }]), /above 0 and below 1/)
    four = [0.8, 0.6, 0.4, 0.2].map { |f| { 'atHPFraction' => f, 'set' => set } }
    assert_issue(boss('phases' => four), /at most 3/)
  end

  test 'unknown set keys and a ring patch of rings are rejected' do
    assert_issue(boss('phases' => [{ 'atHPFraction' => 0.5, 'set' => { 'maxHP' => 5 } }]), /maxHP' is not allowed/)
    assert_issue(boss('phases' => [{ 'atHPFraction' => 0.5, 'set' => { 'areaAttack' => { 'rings' => 2 } } }]), /areaAttack\/rings' cannot be patched/)
    assert_issue(boss('phases' => [{ 'atHPFraction' => 0.5, 'set' => { 'areaAttack' => { 'blockedBy' => 'x' } } }]), /blockedBy' cannot be patched/)
  end

  test 'merged ring patches are checked against the area attack ranges' do
    low = boss('phases' => [{ 'atHPFraction' => 0.5, 'set' => { 'areaAttack' => { 'cooldownMs' => 5000 } } }])
    assert_issue(low, /cooldownMs 5000 is outside 6000/)
    fast = boss('phases' => [{ 'atHPFraction' => 0.5, 'set' => { 'areaAttack' => { 'windUpMs' => 900 } } }])
    assert_issue(fast, /windUpMs 900 is outside 1000 to 5000/)
    big = boss('phases' => [{ 'atHPFraction' => 0.5, 'set' => { 'areaAttack' => { 'damage' => 16 } } }])
    assert_issue(big, /damage 16 is outside 1 to 15/)
    assert_issue(boss('byDifficulty' => { 'story' => { 'areaAttack' => { 'cooldownMs' => 5000 } } }), /with byDifficulty.story: cooldownMs 5000/)
  end

  test 'a ring patch with no base ring is rejected' do
    hostile = boss
    hostile.delete('areaAttack')
    assert_issue(hostile, /no areaAttack to patch/)
  end

  test 'windupScale and recoveryMs ranges, tint and fight style values' do
    bad = { 'windupScale' => 3, 'recoveryMs' => 50, 'tint' => 'green', 'fightStyle' => 'ninja' }
    out = issues_for(boss('phases' => [{ 'atHPFraction' => 0.5, 'set' => bad }])).join("\n")
    assert_match(/windupScale' must be a number from 0.5 to 1.5/, out)
    assert_match(/recoveryMs' must be a number from 300 to 3000/, out)
    assert_match(%r{tint' must be a hex colour}, out)
    assert_match(/fightStyle' must be one of/, out)
  end

  test 'byDifficulty keys are story, standard or hard and cannot name attackDamage' do
    assert_issue(boss('byDifficulty' => { 'brutal' => { 'poise' => 5 } }), /must be one of story, standard, hard/)
    assert_issue(boss('byDifficulty' => { 'hard' => { 'attackDamage' => 9 } }), /cannot name attackDamage/)
    assert_issue(boss('byDifficulty' => { 'hard' => { 'maxHP' => 9 } }), /maxHP' is not allowed/)
  end

  test 'statsWhen and a phase naming the same stat is rejected' do
    hostile = boss('statsWhen' => [{ 'condition' => 'true', 'attackCooldown' => 1000 }])
    hostile['phases'][0]['set']['attackCooldown'] = 1500
    assert_issue(hostile, /statsWhen rows name attackCooldown/)
  end

  test 'startHP below the first fraction warns' do
    assert_issue(boss('startHP' => 50), /opens in phase 2/)
    assert_no_match(/opens in phase 2/, issues_for(boss('startHP' => 90)).join)
  end

  test 'bossBar, keepDamageOnRespawn and keptDamageLine types' do
    assert_empty issues_for(boss('bossBar' => 'The Dreamer', 'keepDamageOnRespawn' => true, 'keptDamageLine' => 'Still wounded.'))
    assert_empty issues_for(boss('bossBar' => true))
    assert_issue(boss('bossBar' => ''), /bossBar' must be true, false or a non-empty/)
    assert_issue(boss('bossBar' => 3), /bossBar' must be true/)
    assert_issue(boss('keepDamageOnRespawn' => 'yes'), /keepDamageOnRespawn' must be true or false/)
    assert_issue(boss('keptDamageLine' => 'x' * 121), /keptDamageLine' must be a string of at most 120/)
    assert_issue(boss('keptDamageLine' => 5), /keptDamageLine' must be a string/)
  end

  def issues_for_npc(hostile, extra = {})
    json = { 'rooms' => { 'r' => { 'npcs' => [{ 'id' => 'keeper', 'behavior' => { 'hostile' => hostile } }.merge(extra)] } } }
    ValidateHostilePhases.check(json)
  end

  test 'keepHostileOnRespawn: boolean, and warnings without leash or on a koImmune NPC' do
    assert_empty issues_for_npc('keepHostileOnRespawn' => true, 'leash' => true)
    assert_empty issues_for_npc('keepHostileOnRespawn' => false)
    assert_match(/keepHostileOnRespawn' must be true or false/, issues_for_npc('keepHostileOnRespawn' => 'yes').join)
    assert_match(/ERROR.*keepHostileOnRespawn/, issues_for_npc('keepHostileOnRespawn' => 1, 'leash' => true).join)
    unleashed = issues_for_npc('keepHostileOnRespawn' => true)
    assert_equal 1, unleashed.length
    assert_match(/WARNING.*without leash: true/, unleashed.first)
    immune = issues_for_npc({ 'keepHostileOnRespawn' => true, 'leash' => true }, 'koImmune' => true)
    assert_equal 1, immune.length
    assert_match(/WARNING.*koImmune/, immune.first)
  end

  test 'followsBoss names another NPC in the scenario, and wants roomTether follow' do
    check = lambda do |hostile|
      npcs = [{ 'id' => 'boss' }, { 'id' => 'add', 'behavior' => { 'hostile' => hostile } }]
      ValidateHostilePhases.check('rooms' => { 'a' => { 'npcs' => npcs } })
    end
    assert_empty check.call('followsBoss' => 'boss', 'roomTether' => 'follow')
    assert_match(/ERROR.*followsBoss.*HP11/, check.call('followsBoss' => 'nobody', 'roomTether' => 'follow').join)
    assert_match(/ERROR.*followsBoss/, check.call('followsBoss' => 'add', 'roomTether' => 'follow').join)
    assert_match(/WARNING.*does nothing without roomTether/, check.call('followsBoss' => 'boss').join)
  end

  test 'the validator runs the checks and the schema declares the keys' do
    schema = JSON.parse(File.read(File.join(ROOT, 'scripts/scenario-schema.json')))
    props = schema.dig('definitions', 'npc', 'properties', 'behavior', 'properties', 'hostile', 'oneOf', 1, 'properties')
    assert props, 'hostile schema block found'
    %w[roomTether followsBoss fightTip phases byDifficulty bossBar keepDamageOnRespawn keepHostileOnRespawn keptDamageLine].each { |k| assert props.key?(k), k }
    base = File.read(File.join(ROOT, 'scenarios/test_combat_arena/scenario.json.erb'))
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      File.write(path, base.sub('"fightStyle": "slugger"', '"fightStyle": "slugger", "phases": [{"atHPFraction": 1.5, "set": {}}]'))
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, '--skip-ink', '--no-graph', chdir: ROOT)
      assert_match(/atHPFraction' must be a number above 0 and below 1/, out)
    end
  end
end
