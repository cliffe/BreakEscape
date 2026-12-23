# frozen_string_literal: true

require 'minitest/autorun'
require 'json'
require 'open3'
require 'tmpdir'
require 'fileutils'
require_relative '../../tools/check_mapping_index_drift'

# tools/check_mapping_index_drift.rb: eventMappings may be appended to or edited, never shifted.
class MappingIndexDriftTest < Minitest::Test
  def erb(npcs)
    JSON.generate('rooms' => { 'r' => { 'npcs' => npcs } }) + "<%# fixture %>"
  end

  def npc(id, patterns, extra = {})
    { 'id' => id, 'eventMappings' => patterns.map { |p| { 'eventPattern' => p }.merge(extra) } }
  end

  def check(base, head)
    MappingDrift.check_texts('s', erb(base), erb(head))
  end

  def test_append_ok
    assert_empty check([npc('a', %w[x y])], [npc('a', %w[x y z])])
  end

  def test_mid_insert_fails
    out = check([npc('a', %w[x y])], [npc('a', %w[x n y])])
    assert_equal ['MAPDRIFT s a base[1]=y head[1]=n'], out
  end

  def test_removal_fails
    out = check([npc('a', %w[x y z])], [npc('a', %w[x z])])
    assert_equal ['MAPDRIFT s a base[1]=y head[1]=z', 'MAPDRIFT s a base[2]=z head[2]=(missing)'], out
  end

  def test_content_edit_ok
    base = [npc('a', %w[x y], 'onceOnly' => true)]
    head = [npc('a', %w[x y], 'onceOnly' => false)]
    assert_empty check(base, head)
  end

  def test_new_npc_ok
    assert_empty check([npc('a', %w[x])], [npc('a', %w[x]), npc('b', %w[q r])])
  end

  def test_npc_removed_ok
    assert_empty check([npc('a', %w[x]), npc('b', %w[q])], [npc('a', %w[x])])
  end

  # Intended renames listed in tools/mapping_drift_accepted.json (passed in here as `accepted:`).
  RENAME = [{ 'scenario' => 'm01_x', 'npc' => 'a', 'index' => 1, 'from' => 'ko:old', 'to' => 'ko:new' }].freeze

  def check_accepted(name, base, head, list = RENAME)
    MappingDrift.check_texts(name, erb(base), erb(head), accepted: list)
  end

  def test_accepted_rename_passes
    assert_empty check_accepted('m01_x', [npc('a', %w[x ko:old])], [npc('a', %w[x ko:new])])
  end

  def test_accepted_rename_matches_a_scenario_path
    assert_empty check_accepted('scenarios/m01_x/scenario.json.erb', [npc('a', %w[x ko:old])], [npc('a', %w[x ko:new])])
  end

  def test_same_rename_fails_when_not_listed
    out = check_accepted('m01_x', [npc('a', %w[x ko:old])], [npc('a', %w[x ko:new])], [])
    assert_equal ['MAPDRIFT m01_x a base[1]=ko:old head[1]=ko:new'], out
  end

  def test_unlisted_change_still_fails
    out = check_accepted('m01_x', [npc('a', %w[x ko:old])], [npc('a', %w[x ko:other])])
    assert_equal ['MAPDRIFT m01_x a base[1]=ko:old head[1]=ko:other'], out
  end

  def test_listed_rename_in_another_scenario_or_npc_fails
    refute_empty check_accepted('m02_y', [npc('a', %w[x ko:old])], [npc('a', %w[x ko:new])])
    refute_empty check_accepted('m01_x', [npc('b', %w[x ko:old])], [npc('b', %w[x ko:new])])
  end

  def test_insert_before_an_accepted_rename_still_fails
    out = check_accepted('m01_x', [npc('a', %w[x ko:old])], [npc('a', %w[n x ko:new])])
    assert_equal ['MAPDRIFT m01_x a base[0]=x head[0]=n', 'MAPDRIFT m01_x a base[1]=ko:old head[1]=x'], out
  end

  def test_removal_is_never_accepted
    list = [{ 'scenario' => 'm01_x', 'npc' => 'a', 'index' => 1, 'from' => 'ko:old', 'to' => nil }]
    out = check_accepted('m01_x', [npc('a', %w[x ko:old])], [npc('a', %w[x])], list)
    assert_equal ['MAPDRIFT m01_x a base[1]=ko:old head[1]=(missing)'], out
  end

  def test_pair_cli_uses_the_accepted_file
    Dir.mktmpdir do |dir|
      base = File.join(dir, 'base.erb')
      head = File.join(dir, 'head.erb')
      File.write(base, erb([npc('agent_0x99', %w[npc_attacked:sarah_martinez npc_ko:sarah_martinez])]))
      File.write(head, erb([npc('agent_0x99', %w[npc_attacked:sarah_obrien npc_ko:sarah_obrien])]))
      tool = File.expand_path('../../tools/check_mapping_index_drift.rb', __dir__)
      out, status = Open3.capture2e('ruby', tool, '--pair', 'm01_first_contact', base, head)
      assert status.success?, out
      out, status = Open3.capture2e('ruby', tool, '--pair', 'm02_other', base, head)
      assert_equal 0, status.exitstatus, "shifted mappings only warn: #{out}"
      assert_includes out, 'WARNING: 2 eventMappings shifted'
      out, status = Open3.capture2e({ 'MAPDRIFT_STRICT' => '1' }, 'ruby', tool, '--pair', 'm02_other', base, head)
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'WARNING: 2 eventMappings shifted'
      assert_includes out, 'MAPDRIFT-CHECK 1 scenarios, 0 failures'
    end
  end

  # A base ERB that reads a sibling data file must render against the base tree's copy, not the
  # head tree's, when the branch changed both.
  def with_sibling_repo
    Dir.mktmpdir do |repo|
      sh = ->(*cmd) { Open3.capture2e(*cmd, chdir: repo).tap { |o, s| assert s.success?, o } }
      # git init -b needs git 2.28+; init + symbolic-ref also works on 2.25 (merge-bot VM).
      sh.call('git', 'init', '-q')
      sh.call('git', 'symbolic-ref', 'HEAD', 'refs/heads/main')
      sh.call('git', 'config', 'user.email', 't@example.com')
      sh.call('git', 'config', 'user.name', 't')
      dir = File.join(repo, 'scenarios', 'm99_x')
      FileUtils.mkdir_p(dir)
      yield repo, dir, sh
    end
  end

  def sibling_erb(npcs)
    "<% raise 'stale' unless File.read('scenarios/m99_x/data.txt').strip == 'v#{npcs.size}' %>\n" + erb(npcs)
  end

  def run_tool(repo, *args)
    tool = File.expand_path('../../tools/check_mapping_index_drift.rb', __dir__)
    # nil unsets the merge bot's own base, a commit these throwaway repos do not have.
    Open3.capture2e({ 'MAPDRIFT_STRICT' => '1', 'MAPDRIFT_BASE' => nil }, 'ruby', tool, *args, chdir: repo)
  end

  def test_base_render_uses_base_tree_sibling_files
    with_sibling_repo do |repo, dir, sh|
      File.write(File.join(dir, 'scenario.json.erb'), sibling_erb([npc('a', %w[x])]))
      File.write(File.join(dir, 'data.txt'), "v1\n")
      sh.call('git', 'add', '-A')
      sh.call('git', 'commit', '-qm', 'base')
      File.write(File.join(dir, 'scenario.json.erb'), sibling_erb([npc('a', %w[x y]), npc('b', %w[q])]))
      File.write(File.join(dir, 'data.txt'), "v2\n")
      out, status = run_tool(repo, 'main')
      assert status.success?, out
      assert_includes out, 'MAPDRIFT-CHECK 1 scenarios, 0 failures'
    end
  end

  def test_base_tree_retry_still_catches_drift
    with_sibling_repo do |repo, dir, sh|
      File.write(File.join(dir, 'scenario.json.erb'), sibling_erb([npc('a', %w[x y])]))
      File.write(File.join(dir, 'data.txt'), "v1\n")
      sh.call('git', 'add', '-A')
      sh.call('git', 'commit', '-qm', 'base')
      File.write(File.join(dir, 'scenario.json.erb'), sibling_erb([npc('a', %w[n x y]), npc('b', %w[q])]))
      File.write(File.join(dir, 'data.txt'), "v2\n")
      out, status = run_tool(repo, 'main')
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'MAPDRIFT scenarios/m99_x/scenario.json.erb a base[0]=x head[0]=n'
    end
  end

  def test_render_error_reported_when_retry_also_fails
    with_sibling_repo do |repo, dir, sh|
      File.write(File.join(dir, 'scenario.json.erb'), "<% raise 'always' %>")
      sh.call('git', 'add', '-A')
      sh.call('git', 'commit', '-qm', 'base')
      File.write(File.join(dir, 'scenario.json.erb'), "<% raise 'always' %> ")
      out, status = run_tool(repo, 'main')
      assert_equal 1, status.exitstatus, out
      assert_includes out, 'render-error'
    end
  end

  # Drift in one scenario must not turn another's render error into a warning.
  def test_a_render_error_beside_drift_still_fails
    with_sibling_repo do |repo, dir, sh|
      other = File.join(repo, 'scenarios/m98_y')
      FileUtils.mkdir_p(other)
      File.write(File.join(dir, 'scenario.json.erb'), erb([npc('a', %w[x])]))
      File.write(File.join(other, 'scenario.json.erb'), erb([npc('a', %w[x])]))
      sh.call('git', 'add', '-A')
      sh.call('git', 'commit', '-qm', 'base')
      File.write(File.join(dir, 'scenario.json.erb'), erb([npc('a', %w[n x])]))
      File.write(File.join(other, 'scenario.json.erb'), "<% raise 'always' %>")
      out, status = run_tool(repo, 'main')
      assert_equal 1, status.exitstatus, out
      assert_includes out, 'a base[0]=x head[0]=n'
      assert_includes out, 'render-error'
    end
  end

  # main at [x], the branch cut there, then main appends y. Yields on the branch, one behind main.
  def with_branch_behind_main
    with_sibling_repo do |repo, dir, sh|
      file = File.join(dir, 'scenario.json.erb')
      commit = lambda do |patterns, message|
        File.write(file, erb([npc('a', patterns)]))
        sh.call('git', 'add', '-A')
        sh.call('git', 'commit', '-qm', message)
      end
      commit.call(%w[x], 'base')
      sh.call('git', 'checkout', '-qb', 'branch')
      sh.call('git', 'checkout', '-q', 'main')
      commit.call(%w[x y], 'main appends')
      sh.call('git', 'checkout', '-q', 'branch')
      yield repo, commit, sh
    end
  end

  def test_branch_behind_main_is_not_drift
    with_branch_behind_main do |repo, _commit, _sh|
      out, status = run_tool(repo, 'main')
      assert status.success?, out
      assert_includes out, 'MAPDRIFT-CHECK 0 scenarios, 0 failures'
    end
  end

  def test_branch_behind_main_still_reports_its_own_drift
    with_branch_behind_main do |repo, commit, _sh|
      commit.call(%w[n x], 'branch inserts')
      out, status = run_tool(repo, 'main')
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'a base[0]=x head[0]=n'
    end
  end

  # What the merge bot tests: main merged into the branch, so main's own append is in the base.
  def test_merged_tree_that_puts_a_mapping_before_mains_is_drift
    with_branch_behind_main do |repo, commit, sh|
      sh.call('git', 'merge', '-q', '--no-edit', 'main')
      commit.call(%w[x n y], 'resolved the wrong way round')
      out, status = run_tool(repo, 'main')
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'a base[1]=y head[1]=n'
    end
  end

  # Mid-merge, HEAD is still the branch tip but the tree already holds main's mappings.
  def test_merge_in_progress_counts_mains_mappings
    with_branch_behind_main do |repo, _commit, sh|
      sh.call('git', 'commit', '-q', '--allow-empty', '-m', 'branch work')
      sh.call('git', 'merge', '-q', '--no-commit', '--no-ff', 'main')
      out, status = run_tool(repo, 'main')
      assert status.success?, out

      File.write(File.join(repo, 'scenarios/m99_x/scenario.json.erb'), erb([npc('a', %w[x n y])]))
      out, status = run_tool(repo, 'main')
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'a base[1]=y head[1]=n'
    end
  end

  # The branch merges main while main lands an older head of the branch: two merge-bases.
  def test_every_merge_base_of_a_criss_cross_history_is_compared
    with_branch_behind_main do |repo, commit, sh|
      sh.call('git', 'commit', '-q', '--allow-empty', '-m', 'branch work')
      sh.call('git', 'tag', 'older')
      sh.call('git', 'tag', 'main_before', 'main')
      sh.call('git', 'merge', '-q', '--no-edit', 'main_before')
      sh.call('git', 'checkout', '-q', 'main')
      sh.call('git', 'merge', '-q', '--no-edit', 'older')
      sh.call('git', 'checkout', '-q', 'branch')
      bases, = Open3.capture2('git', 'merge-base', '--all', 'main', 'HEAD', chdir: repo)
      assert_equal 2, bases.split.size
      out, status = run_tool(repo, 'main')
      assert status.success?, out

      commit.call(%w[x n y], 'branch inserts')
      out, status = run_tool(repo, 'main')
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'a base[1]=y head[1]=n'
      assert_includes out, 'WARNING: 1 eventMappings shifted'
      assert_includes out, 'MAPDRIFT-CHECK 1 scenarios, 0 failures'
    end
  end

  # main removed a mapping after the old branch was cut: merging that branch is not to blame.
  def test_merging_an_old_branch_does_not_report_mains_own_shift
    with_branch_behind_main do |repo, commit, sh|
      sh.call('git', 'commit', '-q', '--allow-empty', '-m', 'branch work')
      sh.call('git', 'checkout', '-q', 'main')
      commit.call(%w[y], 'main shifts on purpose')
      sh.call('git', 'merge', '-q', '--no-commit', '--no-ff', 'branch')
      out, status = run_tool(repo, 'main')
      assert status.success?, out
    end
  end

  def test_no_common_history_compares_with_the_ref_itself
    with_branch_behind_main do |repo, commit, sh|
      sh.call('git', 'checkout', '-q', '--orphan', 'unrelated')
      commit.call(%w[n x y], 'no shared history')
      out, status = run_tool(repo, 'main')
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'a base[0]=x head[0]=n'
    end
  end

  def test_a_base_ref_that_does_not_exist_fails
    with_branch_behind_main do |repo, _commit, _sh|
      out, status = run_tool(repo, 'no-such-ref')
      assert_equal 1, status.exitstatus, out
    end
  end

  # GitHub's checkout has no local main, only origin/main.
  def test_no_local_main_compares_with_origin_main
    with_branch_behind_main do |repo, commit, sh|
      sh.call('git', 'update-ref', 'refs/remotes/origin/main', 'main')
      sh.call('git', 'branch', '-qD', 'main')
      out, status = run_tool(repo)
      assert status.success?, out
      assert_includes out, 'MAPDRIFT-CHECK 0 scenarios, 0 failures'

      commit.call(%w[n x], 'branch inserts')
      out, status = run_tool(repo)
      assert_equal 3, status.exitstatus, out
      assert_includes out, 'a base[0]=x head[0]=n'
    end
  end

  def test_npcs_found_anywhere
    base = JSON.generate('startRoom' => 'r', 'phoneNpcs' => [npc('p', %w[x y])])
    head = JSON.generate('startRoom' => 'r', 'phoneNpcs' => [npc('p', %w[n x y])])
    assert_equal 2, MappingDrift.check_texts('s', base, head).size
  end
end
