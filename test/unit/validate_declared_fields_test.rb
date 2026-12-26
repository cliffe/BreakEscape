require 'test_helper'
require 'open3'

# `emptyText` is read by the engine (interactions.js handleContainerInteraction) and `onceOnly`
# is dropped from timers (they are one-shot). The validator must not call the first unknown
# nor the m02/m04 timers carriers of the second.
class ValidateDeclaredFieldsTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def validator_output(mission)
    out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'),
                           File.join(ROOT, 'scenarios', mission, 'scenario.json.erb'), '--no-graph', chdir: ROOT)
    out
  end

  test 'the schema declares emptyText on items' do
    schema = JSON.parse(File.read(File.join(ROOT, 'scripts/scenario-schema.json')))
    assert schema.dig('definitions', 'item', 'properties', 'emptyText'), 'item.emptyText declared'
  end

  test 'the schema declares the five ask-cue eventMapping keys with the engine types' do
    schema = JSON.parse(File.read(File.join(ROOT, 'scripts/scenario-schema.json')))
    props = schema.dig('definitions', 'eventMapping', 'properties')
    { 'whenPerceivable' => 'boolean', 'whenInView' => 'boolean', 'askCue' => 'boolean', 'askCueQuiet' => 'boolean',
      'askCueUntil' => 'string', 'askCueMs' => 'number' }.each do |key, type|
      assert_equal type, props.dig(key, 'type'), "eventMapping.#{key}"
    end
  end

  test 'no unknown-field warning for the ask-cue keys in ca16' do
    refute_match(/unknown field '(whenPerceivable|askCue|askCueUntil|askCueMs|askCueQuiet)'/, validator_output('ca16_insider_risk'))
  end

  test 'no unknown-field warning for emptyText (m02) or timer onceOnly (m02, m04)' do
    %w[m02_ransomed_trust m04_critical_failure].each do |m|
      out = validator_output(m)
      refute_match(/unknown field 'emptyText'/, out, m)
      refute_match(/timers\[\d+\].*unknown field 'onceOnly'/, out, m)
    end
  end

  test 'no timer in m02 or m04 still carries onceOnly' do
    %w[m02_ransomed_trust m04_critical_failure].each do |m|
      text = File.read(File.join(ROOT, 'scenarios', m, 'scenario.json.erb'))
      block = text[/^\s*"timers": \[.*?^  \],/m]
      assert block, "#{m} timers block"
      refute_includes block, 'onceOnly', m
    end
  end

  # NPC ttsChatter (read by TtsLineExtractor#revealed_hidden_npc?) is a boolean on the npc definition.
  def validator_output_with_tts_chatter(value_json)
    require 'tmpdir'
    src = File.read(File.join(ROOT, 'scenarios/test_npc_visibility/scenario.json.erb'))
    patched = src.sub('"id": "hidden_pharmacist",', %("id": "hidden_pharmacist", "ttsChatter": #{value_json},))
    assert_not_equal src, patched, 'fixture NPC id not found'
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'scenario.json.erb')
      File.write(path, patched)
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, chdir: ROOT)
      out
    end
  end

  test 'the schema declares npc ttsChatter as a boolean' do
    schema = JSON.parse(File.read(File.join(ROOT, 'scripts/scenario-schema.json')))
    assert_equal 'boolean', schema.dig('definitions', 'npc', 'properties', 'ttsChatter', 'type')
  end

  test 'an NPC with ttsChatter true or false draws no schema message' do
    %w[true false].each do |v|
      refute_match(/ttsChatter/, validator_output_with_tts_chatter(v), "ttsChatter: #{v}")
    end
  end

  test 'a non-boolean ttsChatter is flagged' do
    assert_match(/ttsChatter.*boolean/, validator_output_with_tts_chatter('"yes"'))
  end
end
