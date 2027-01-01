# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_scenario'

# locked: true on a type whose interactions.js branch returns before the generic lock
# check is ignored in play, so the validator warns. A plain object still honours the lock.
class ValidateTypedLockIgnoredTest < ActiveSupport::TestCase
  INTERACTIONS = File.expand_path('../../public/break_escape/js/systems/interactions.js', __dir__)
  REGISTRY = File.expand_path('../../public/break_escape/js/systems/minigame-registry.js', __dir__)
  JS_ROOT = File.expand_path('../../public/break_escape/js', __dir__)
  # The generic lock test that ends the scan. If an edit changes this line, update the string here.
  GENERIC_LOCK_CHECK = 'if (data.locked === true && !droppedLockedInWorld)'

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
    assert_match(/ignores the lock/, issues.first)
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

  test 'the warning says what to do instead' do
    issues = check_typed_lock_ignored(scenario([{ 'id' => 'ws1', 'type' => 'workstation', 'locked' => true }]))
    assert_match(/lock the room or a container/i, issues.first)
    assert_match(/requiresGlobal/, issues.first)
  end

  test 'runtime-registered minigame types warn' do
    %w[helpdesk_form capture_log].each do |type|
      issues = check_typed_lock_ignored(scenario([{ 'id' => "obj_#{type}", 'type' => type, 'locked' => true }]))
      assert_equal 1, issues.size, type
      assert_match(/obj_#{type}/, issues.first)
      assert_match(/#{type}/, issues.first)
    end
  end

  test 'networkJack, wifiAp and wifiTwin flags warn and name the flag' do
    %w[networkJack wifiAp wifiTwin].each do |flag|
      issues = check_typed_lock_ignored(scenario([
        { 'id' => "obj_#{flag}", 'type' => 'object', 'locked' => true, flag => true }
      ]))
      assert_equal 1, issues.size, flag
      assert_match(/obj_#{flag}/, issues.first)
      assert_match(/#{flag}/, issues.first)
    end
  end

  test 'a flag set to false gives no warning' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'jack', 'type' => 'object', 'locked' => true, 'networkJack' => false }
    ]))
    assert_empty issues
  end

  test 'a non-empty triggerOnInteract warns' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'lever', 'type' => 'object', 'locked' => true,
        'triggerOnInteract' => [{ 'action' => 'set_global', 'key' => 'x', 'value' => true }] }
    ]))
    assert_equal 1, issues.size
    assert_match(/lever/, issues.first)
    assert_match(/triggerOnInteract/, issues.first)
  end

  test 'lockFirst on a password lock is honoured ahead of a triggerOnInteract' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'screen', 'type' => 'pc', 'locked' => true, 'lockType' => 'password', 'lockFirst' => true,
        'triggerOnInteract' => [] }
    ]))
    assert_empty issues
  end

  test 'a password lock without lockFirst, or lockFirst on another lock, still warns' do
    [{ 'lockType' => 'password' }, { 'lockType' => 'pin', 'lockFirst' => true }].each do |extra|
      issues = check_typed_lock_ignored(scenario([
        { 'id' => 'screen', 'type' => 'pc', 'locked' => true, 'triggerOnInteract' => [] }.merge(extra)
      ]))
      assert_equal 1, issues.size, extra.inspect
      assert_match(/triggerOnInteract/, issues.first)
    end
  end

  test 'an empty triggerOnInteract array also warns (the engine tests Array.isArray only)' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'lever', 'type' => 'object', 'locked' => true, 'triggerOnInteract' => [] }
    ]))
    assert_equal 1, issues.size
    assert_match(/lever/, issues.first)
    assert_match(/triggerOnInteract/, issues.first)
  end

  test 'a missing or non-array triggerOnInteract gives no warning' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'a', 'type' => 'object', 'locked' => true },
      { 'id' => 'b', 'type' => 'object', 'locked' => true, 'triggerOnInteract' => nil }
    ]))
    assert_empty issues
  end

  test 'flag, id and interactionType early returns in interactions.js are in the validator lists' do
    conds = engine_top_level_conditions
    flags = conds.flat_map { |c| c.scan(/scenarioData\.(\w+) === true/).flatten }
    ids = conds.flat_map { |c| c.scan(/scenarioData\.id === ["']([^"']+)["']/).flatten }
    kinds = conds.flat_map { |c| c.scan(/scenarioData\.interactionType === ["']([^"']+)["']/).flatten }
    assert_empty LOCK_IGNORED_FLAGS - flags, 'LOCK_IGNORED_FLAGS has a flag the engine no longer branches on'
    assert_empty LOCK_IGNORED_IDS - ids, 'LOCK_IGNORED_IDS has an id the engine no longer branches on'
    assert_empty LOCK_IGNORED_INTERACTION_TYPES - kinds, 'LOCK_IGNORED_INTERACTION_TYPES is stale'
    # The engine side: any other flag, id or interactionType branch needs adding to the validator.
    # Flags are limited to the three network ones named here plus any new `*Ap`/`*Twin`/`*Jack` name.
    unknown_flags = flags.grep(/\A(?:network|wifi)\w*\z/) - LOCK_IGNORED_FLAGS
    assert_empty unknown_flags, "interactions.js branches on flags the validator does not list: #{unknown_flags.inspect}"
    assert_empty ids - LOCK_IGNORED_IDS, "interactions.js branches on ids the validator does not list: #{(ids - LOCK_IGNORED_IDS).inspect}"
    assert_empty kinds - LOCK_IGNORED_INTERACTION_TYPES,
                 "interactions.js branches on interactionTypes the validator does not list: #{(kinds - LOCK_IGNORED_INTERACTION_TYPES).inspect}"
  end

  test 'ignored ids warn even when the type is plain' do
    %w[ehr_terminal claims_management_system warranty_checklist sis_config_panel].each do |id|
      issues = check_typed_lock_ignored(scenario([{ 'id' => id, 'type' => 'object', 'locked' => true }]))
      assert_equal 1, issues.size, id
      assert_match(/#{id}/, issues.first)
    end
  end

  test 'ignored interactionType values warn' do
    %w[blockchain_explorer shredded_document].each do |kind|
      issues = check_typed_lock_ignored(scenario([
        { 'id' => "obj_#{kind}", 'type' => 'object', 'locked' => true, 'interactionType' => kind }
      ]))
      assert_equal 1, issues.size, kind
      assert_match(/obj_#{kind}/, issues.first)
      assert_match(/#{kind}/, issues.first)
    end
  end

  test 'a takeable locked phone warns, a fixed one does not' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'ph1', 'type' => 'phone', 'takeable' => true, 'locked' => true },
      { 'id' => 'ph2', 'type' => 'phone', 'takeable' => false, 'locked' => true }
    ]))
    assert_equal 1, issues.size
    assert_match(/ph1/, issues.first)
    assert_match(/phone/, issues.first)
  end

  test 'an object with several reasons gets one warning that lists them' do
    issues = check_typed_lock_ignored(scenario([
      { 'id' => 'multi', 'type' => 'workstation', 'locked' => true, 'networkJack' => true }
    ]))
    assert_equal 1, issues.size
    assert_match(/workstation/, issues.first)
    assert_match(/networkJack/, issues.first)
  end

  test 'validator list matches typed early returns in interactions.js' do
    engine = engine_lock_ignored_types
    listed = LOCK_IGNORED_OBJECT_TYPES.sort
    assert_equal listed, engine,
                 "validator #{listed.inspect} engine #{engine.inspect}"
  end

  test 'mail_terminal and ops_log_terminal branches still test the lock themselves' do
    src = File.read(INTERACTIONS)
    ops = src.index("scenarioData.type === 'ops_log_terminal') {")
    assert ops, 'no ops_log_terminal branch in interactions.js: update this test'
    assert_includes src[ops, 200], 'locked === true', 'ops_log_terminal branch no longer tests the lock'

    pickup = src.index('PICKUP_THEN_INTERACT_TYPES.has')
    assert pickup, 'no PICKUP_THEN_INTERACT_TYPES.has branch: update this test'
    assert_includes src[pickup, 900], "type === 'mail_terminal' && sprite.scenarioData.locked === true"

    generic = src.index(GENERIC_LOCK_CHECK)
    late_mail = src.index("data.type === 'mail_terminal'", generic.to_i)
    assert generic && late_mail, 'generic lock check or late mail_terminal branch moved: update this test'
  end

  private

  # Reads handleObjectInteraction up to the generic lock check and collects type
  # strings whose branch returns without its own lock test. Inventory-only tools
  # fall through for a world click, so they are left out.
  def engine_lock_ignored_types
    src = File.read(INTERACTIONS)
    start = src.index('export function handleObjectInteraction')
    stop = start && src.index(GENERIC_LOCK_CHECK, start)
    unless start && stop && stop > start
      raise "could not find handleObjectInteraction or the generic lock check #{GENERIC_LOCK_CHECK.inspect}: " \
            'update GENERIC_LOCK_CHECK in this test to match interactions.js'
    end

    region = src[start...stop]
    types = []

    # Only statements directly in the function body: a nested `if` (for example the phone
    # reopen guard) is not a branch of its own. The substring exclusions below are heuristics.
    scan_typed_ifs(region) do |cond, block|
      next if cond.include?('locked === true')
      next if block.include?('handleUnlock')
      next if cond =~ /takeable === false|inventory\.items\.includes/
      next if block.include?('isInventoryItem')
      next unless block.include?('return')

      types.concat(cond.scan(/(?:sprite\.scenarioData|data)\.type === ["']([^"']+)["']|objectType === ["']([^"']+)["']/).flatten.compact)
    end

    # Minigame starters: BUILT_IN keys plus every runtime registerMinigameStarter call.
    # A type the branch excludes by `objectType !== 'x' && hasMinigameStarter` is not claimed.
    if region.include?('hasMinigameStarter')
      starters = registry_built_in_types + runtime_registered_types
      excluded = region.scan(/objectType !== ["']([^"']+)["']\s*&&\s*hasMinigameStarter/).flatten
      types.concat(starters - excluded)
    end

    # Every `const X_TYPES = new Set([...])` in the function. Pickup-then-interact types that
    # test the lock themselves, or that the validator warns about only when takeable, are
    # not ignored outright.
    region.scan(/const ([A-Z_]+_TYPES) = new Set\(\[([\s\S]*?)\]\)/) do |name, body|
      listed = body.scan(/'([^']+)'/).flatten
      if name == 'PICKUP_THEN_INTERACT_TYPES'
        guarded = listed.select { |t| region.include?("type === '#{t}' && sprite.scenarioData.locked === true") }
        takeable_only = LOCK_IGNORED_TAKEABLE_TYPES
        missing = takeable_only - listed
        assert_empty missing, "LOCK_IGNORED_TAKEABLE_TYPES #{missing.inspect} are not in #{name} any more"
        listed -= guarded + takeable_only
      end
      types.concat(listed)
    end

    types.uniq.sort
  end

  # The condition text of every if-statement directly in the function body, before the
  # generic lock check, with comments blanked.
  def engine_top_level_conditions
    src = File.read(INTERACTIONS)
    start = src.index('export function handleObjectInteraction')
    stop = start && src.index(GENERIC_LOCK_CHECK, start)
    raise "could not find handleObjectInteraction or #{GENERIC_LOCK_CHECK.inspect}: update GENERIC_LOCK_CHECK" unless start && stop

    region = src[start...stop].gsub(%r{//[^\n]*}) { |c| ' ' * c.size }
    depth = 0
    depth_at = region.each_char.map do |ch|
      depth += 1 if ch == '{'
      here = depth
      depth -= 1 if ch == '}'
      here
    end
    conds = []
    region.scan(/if\s*\(/) do
      m = Regexp.last_match
      next unless depth_at[m.begin(0)] == 1

      open = m.end(0) - 1
      level = 0
      close = (open...region.size).find do |i|
        level += 1 if region[i] == '('
        level -= 1 if region[i] == ')'
        level.zero?
      end
      conds << region[open..close]
    end
    conds
  end

  def registry_built_in_types
    block = File.read(REGISTRY)[/const BUILT_IN = \{(.*?)^\};/m, 1].to_s
    types = block.scan(/^\s*'([^']+)':\s*\{/).flatten
    assert_operator types.size, :>=, 8, 'minigame-registry.js BUILT_IN not found: update this test'
    types
  end

  # registerMinigameStarter('x', ...) or registerMinigameStarter(NAME, ...) anywhere under
  # public/break_escape/js; a constant is resolved from `const NAME = '...'` in any file.
  def runtime_registered_types
    files = Dir.glob(File.join(JS_ROOT, '**', '*.js')).reject { |f| f == REGISTRY }.map { |f| [f, File.read(f)] }
    types = []
    files.each do |file, text|
      text.scan(/registerMinigameStarter\(\s*(?:['"]([\w-]+)['"]|([A-Z_]+))\s*,/) do |literal, const|
        type = literal || files.filter_map { |_, t| t[/const #{const}\s*=\s*['"]([\w-]+)['"]/, 1] }.first
        assert type, "#{file}: registerMinigameStarter(#{const}) names a constant this test cannot resolve: update this test"
        types << type
      end
    end
    assert_includes types, 'helpdesk_form', 'registerMinigameStarter scan found no helpdesk_form: update this test'
    assert_includes types, 'capture_log', 'registerMinigameStarter scan found no capture_log: update this test'
    types
  end

  # Yields only if-statements at brace depth 1 (directly in the function body). Comments are
  # blanked first so a brace in a comment does not move the depth.
  def scan_typed_ifs(raw_region)
    region = raw_region.gsub(%r{//[^\n]*}) { |c| ' ' * c.size }
    depth_at = []
    depth = 0
    region.each_char.with_index do |ch, i|
      depth += 1 if ch == '{'
      depth_at[i] = depth
      depth -= 1 if ch == '}'
    end
    idx = 0
    while (m = region.match(/if\s*\(/, idx))
      if depth_at[m.begin(0)] != 1
        idx = m.end(0)
        next
      end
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
      if brace && rest[0...brace] =~ /\A\s*\z/ && cond =~ /(?:(?:sprite\.scenarioData|data)\.type|objectType) ===/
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
