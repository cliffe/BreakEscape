require 'test_helper'
require 'open3'
require 'tmpdir'

# interactions.js gates any object whose minigameData sets `requiresGlobal`, showing `lockedMessage`
# while it is shut, so the validator knows both fields on every minigameData schema (backlog line 49).
class ValidateRequiresGlobalAnyObjectTest < ActiveSupport::TestCase
  ROOT = File.expand_path('../..', __dir__)

  def validator_output(minigame_data, globals = { 'ready' => false })
    Dir.mktmpdir do |dir|
      scenario = {
        'scenarioName' => 'gate', 'startRoom' => 'office', 'globalVariables' => globals,
        'rooms' => { 'office' => { 'type' => 'room_office', 'connections' => {}, 'objects' => [
          { 'type' => 'checklist', 'id' => 'gated_list', 'name' => 'List', 'minigameData' => minigame_data }
        ] } }
      }
      path = File.join(dir, 'scenario.json')
      File.write(path, JSON.generate(scenario))
      out, = Open3.capture2e('ruby', File.join(ROOT, 'scripts/validate_scenario.rb'), path, chdir: ROOT)
      out
    end
  end

  test 'a gated object of a type whose schema does not list the gate fields gets no undeclared-field error' do
    out = validator_output('warranties' => [], 'requiresGlobal' => 'ready', 'lockedMessage' => 'Not yet.')
    refute_match(/undeclared field '(requiresGlobal|lockedMessage)'/, out)
  end

  test 'a genuinely unknown field is still reported' do
    out = validator_output('warranties' => [], 'requiresGlobl' => 'ready')
    assert_match(/undeclared field 'requiresGlobl'/, out)
  end

  test 'no minigameData schema repeats the gate fields' do
    schemas = JSON.parse(File.read(File.join(ROOT, 'scripts/minigame-data-schemas.json'))).reject { |k, _| k.start_with?('_') }
    schemas.each do |name, s|
      refute_includes((s['optional'] || []) + (s['required'] || []), 'requiresGlobal', name)
      refute_includes((s['optional'] || []) + (s['required'] || []), 'lockedMessage', name)
    end
  end

  test 'a gate naming an undeclared global is a warning' do
    out = validator_output({ 'warranties' => [], 'requiresGlobal' => 'raedy' })
    assert_match(/WARNING: .*requiresGlobal' names 'raedy', which is not declared/, out)
    refute_match(/ERROR: .*requiresGlobal' names/, out)
  end

  test 'a gate naming a declared global gets no warning' do
    refute_match(/requiresGlobal' names/, validator_output({ 'warranties' => [], 'requiresGlobal' => 'ready' }))
  end
end
