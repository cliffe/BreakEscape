# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# locked: true on a type whose interactions.js branch returns before the generic lock
# check is ignored in play, so the validator warns. A plain object still honours the lock.
class ValidateTypedLockIgnoredTest < ActiveSupport::TestCase
  INTERACTIONS = File.expand_path('../../public/break_escape/js/systems/interactions.js', __dir__)
  REGISTRY = File.expand_path('../../public/break_escape/js/systems/minigame-registry.js', __dir__)

  def scenario(objects)
    { 'startRoom' => 'r', 'rooms' => { 'r' => { 'objects' => objects, 'npcs' => [] } } }
  end

  test 'locked: true on a workstation warns and names the id and type' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'ws1', 'type' => 'workstation', 'name' => 'Desk PC', 'locked' => true }
    ]))
    assert_equal 1, issues.size
    assert_match(/WARNING/, issues.first)
    assert_match(/ws1/, issues.first)
    assert_match(/workstation/, issues.first)
    assert_match(/ignores the lock for that type/, issues.first)
  end

  test 'locked: true on a plain object gives no warning' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'door_panel', 'type' => 'object', 'name' => 'Panel', 'locked' => true }
    ]))
    assert_empty issues
  end

  test 'types that check locked themselves give no warning' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'mail1', 'type' => 'mail_terminal', 'locked' => true },
      { 'id' => 'log1', 'type' => 'ops_log_terminal', 'locked' => true }
    ]))
    assert_empty issues
  end

  test 'validator list matches typed early returns in interactions.js' do
    engine = engine_lock_ignored_types
    listed = LOCK_IGNORED_OBJECT_TYPES.sort
    assert_equal listed, engine,
                 "validator #{listed.inspect} engine #{engine.inspect}"
  end

  private

  # Reads handleObjectInteraction up to the generic lock check and collects type
  # strings whose branch returns without its own lock test. Inventory-only tools
  # fall through for a world click, so they are left out.
  def engine_lock_ignored_types
    src = File.read(INTERACTIONS)
    start = src.index('export function handleObjectInteraction')
    stop = src.index('if (data.locked === true && !droppedLockedInWorld)', start)
    raise 'could not find handleObjectInteraction or the generic lock check' unless start && stop && stop > start

    region = src[start...stop]
    types = []

    scan_typed_ifs(region) do |cond, block|
      next if cond.include?('locked === true')
      next if block.include?('handleUnlock')
      next if cond =~ /takeable === false|inventory\.items\.includes/
      next if block.include?('isInventoryItem')
      next unless block.include?('return')

      types.concat(cond.scan(/(?:sprite\.scenarioData|data)\.type === ["']([^"']+)["']/).flatten)
    end

    if region.include?('hasMinigameStarter')
      reg = File.read(REGISTRY)
      block = reg[/const BUILT_IN = \{(.*?)^\};/m, 1].to_s
      types.concat(block.scan(/^\s*'([^']+)':\s*\{/).flatten)
      types.delete('mail_terminal')
    end

    region.scan(/const PICKUP_ONLY_TYPES = new Set\(\[([\s\S]*?)\]\)/) do |body|
      types.concat(body[0].scan(/'([^']+)'/).flatten)
    end
    region.scan(/const PICKUP_THEN_INTERACT_TYPES = new Set\(\[([\s\S]*?)\]\)/) do |body|
      types.concat(body[0].scan(/'([^']+)'/).flatten)
    end
    types.delete('mail_terminal')
    types.delete('phone') # desk phone still reaches the generic lock check

    types.uniq.sort
  end

  def scan_typed_ifs(region)
    idx = 0
    while (m = region.match(/if\s*\(/, idx))
      cond_start = m.end(0) - 1
      depth = 0
      i = cond_start
      while i < region.size
        depth += 1 if region[i] == '('
        depth -= 1 if region[i] == ')'
        break if depth.zero?
        i += 1
      end
      cond = region[cond_start..i]
      rest = region[(i + 1)..-1].to_s
      brace = rest.index('{')
      if brace && rest[0...brace] =~ /\A\s*\z/ && cond =~ /(?:sprite\.scenarioData|data)\.type ===/
        block = extract_brace_block(region, i + 1 + brace)
        yield cond, block
      end
      idx = m.end(0)
    end
  end

  def extract_brace_block(src, open_idx)
    depth = 0
    i = open_idx
    while i < src.size
      depth += 1 if src[i] == '{'
      if src[i] == '}'
        depth -= 1
        return src[open_idx..i] if depth.zero?
      end
      i += 1
    end
    src[open_idx..-1]
  end
end
