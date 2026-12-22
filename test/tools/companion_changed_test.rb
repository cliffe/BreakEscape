require 'minitest/autorun'
require 'stringio'
require 'tmpdir'
require 'fileutils'
require_relative '../../tools/companion/changed'

# Run with: ruby -Itest test/tools/companion_changed_test.rb
# A throwaway repository in a temporary directory; every value in it is invented.
class CompanionChangedTest < Minitest::Test
  OLD_PIN = '5824'.freeze
  NEW_PIN = '9137'.freeze
  PASSWORD = 'marmalade'.freeze
  SCENARIO = <<~ERB.freeze
    <%
    door_password = '#{PASSWORD}'
    %>
    {
      "startRoom": "lobby",
      "rooms": {
        "lobby": {
          "type": "room_office",
          "objects": [
            { "type": "notes", "id": "desk_note", "text": "Old text {with braces}" },
            {
              "type": "safe",
              "id": "lobby_safe",
              "lockType": "pin",
              "requires": "#{OLD_PIN}"
            },
            { "type": "pc", "id": "#{PASSWORD}", "text": "screen" }
          ]
        },
        "store": {
          "type": "room_office",
          "npcs": [
            {
              "id": "dana",
              "displayName": "Dana"
            }
          ]
        }
      }
    }
  ERB
  INK = "VAR seen = false\n=== start ===\nHello.\n-> hub\n\n=== hub ===\nWhat now?\n-> END\n".freeze

  def setup
    @root = Dir.mktmpdir('companion_changed')
    @folder = File.join(@root, 'scenarios/demo')
    FileUtils.mkdir_p(File.join(@folder, 'ink'))
    File.write(File.join(@root, '.gitignore'), "/tmp/\n")
    write('scenario.json.erb', SCENARIO)
    write('ink/dana.ink', INK)
    git('init', '-q')
    @first = commit('first version')
  end

  def teardown
    FileUtils.remove_entry(@root)
  end

  def write(name, text)
    File.write(File.join(@folder, name), text)
  end

  def git(*args)
    env = { 'GIT_CONFIG_GLOBAL' => File::NULL, 'GIT_CONFIG_NOSYSTEM' => '1',
            'GIT_AUTHOR_NAME' => 'tester', 'GIT_AUTHOR_EMAIL' => 'nobody',
            'GIT_COMMITTER_NAME' => 'tester', 'GIT_COMMITTER_EMAIL' => 'nobody' }
    out, status = Open3.capture2e(env, 'git', '-C', @root, *args)
    assert status.success?, out
    out
  end

  def commit(subject)
    git('add', '-A')
    git('commit', '-q', '-m', subject)
    git('rev-parse', 'HEAD').strip
  end

  def session(id, commit: @first, scenario: 'demo', started_at: '2026-01-01T00:00:00Z')
    dir = File.join(@root, 'tmp/handover/companion/sessions', id.to_s)
    FileUtils.mkdir_p(dir)
    File.write(File.join(dir, 'meta.json'),
               JSON.generate(scenario: scenario, game_id: id, commit: commit, started_at: started_at))
    dir
  end

  def run_changed(*argv)
    out = StringIO.new
    err = StringIO.new
    code = CompanionChanged.run(argv, out: out, err: err, root: @root)
    [code, out.string, err.string]
  end

  def report(*extra)
    code, out, err = run_changed('demo', *extra)
    assert_equal 0, code, err
    out
  end

  def change_scenario
    write('scenario.json.erb', SCENARIO.sub('Old text', 'New text').sub(OLD_PIN, NEW_PIN)
                                       .sub('"text": "screen"', '"text": "lit"'))
  end

  def assert_no_secrets(text)
    [OLD_PIN, NEW_PIN, PASSWORD, 'New text', 'Old text'].each { |s| refute_includes text, s }
  end

  def test_names_changed_ids_and_knots_and_never_a_value
    session(7)
    change_scenario
    commit("set the safe to #{NEW_PIN}, was #{OLD_PIN}, password #{PASSWORD}")
    write('ink/dana.ink', INK.sub('What now?', 'What next?'))
    out = report
    assert_includes out, "Last played: commit #{@first[0, 10]}"
    assert_includes out, '- set the safe to [hidden], was [hidden], password [hidden]'
    assert_includes out, 'M scenarios/demo/scenario.json.erb'
    assert_includes out, 'M scenarios/demo/ink/dana.ink', 'an uncommitted edit counts'
    assert_match(/scenario\.json\.erb: .*lobby\/desk_note/, out)
    assert_match(/scenario\.json\.erb: .*lobby\/lobby_safe/, out)
    assert_includes out, '- ink/dana.ink: hub'
    refute_match(/dana\.ink: .*start/, out)
    assert_no_secrets(out)
  end

  def test_a_nested_object_and_a_removed_line_name_the_enclosing_id
    session(7)
    write('scenario.json.erb', SCENARIO.lines.reject { |l| l.include?('displayName') }.join)
    assert_includes report, '- scenario.json.erb: store/dana'
  end

  def test_untracked_files_are_listed_with_their_knots
    session(7)
    write('ink/new.ink', "=== fresh_knot ===\nHi.\n-> END\n")
    out = report
    assert_includes out, '? scenarios/demo/ink/new.ink'
    assert_includes out, '- ink/new.ink: fresh_knot'
  end

  def test_nothing_changed_and_nothing_recorded
    assert_equal "No earlier play of demo is recorded.\n", report
    session(7)
    assert_includes report, 'Nothing in scenarios/demo has changed since.'
  end

  def test_the_newest_other_session_is_used_and_the_current_game_skipped
    change_scenario
    second = commit('second')
    session(7, started_at: '2026-01-01T00:00:00Z')
    session(8, commit: second, started_at: '2026-01-02T00:00:00Z')
    session(9, commit: second, scenario: 'other', started_at: '2026-01-03T00:00:00Z')
    assert_includes report, "commit #{second[0, 10]}"
    assert_includes report('--game', '8'), "commit #{@first[0, 10]}"
  end

  def test_record_writes_history_which_then_wins
    change_scenario
    second = commit('second')
    session(7)
    session(8, commit: second, started_at: '2025-01-01T00:00:00Z')
    assert_equal [0, "recorded demo\n", ''], run_changed('--record', '8')
    history = JSON.parse(File.read(File.join(@root, 'tmp/handover/companion/sessions/_history.json')))
    assert_equal({ 'commit' => second, 'played_at' => '2025-01-01T00:00:00Z', 'game_id' => 8 }, history['demo'])
    assert_includes report, "commit #{second[0, 10]}"
    assert_includes report('--game', '8'), "commit #{@first[0, 10]}", 'the current game is skipped'
  end

  def test_symlinked_sessions_and_bad_commits_are_skipped
    elsewhere = session(7)
    moved = File.join(@root, 'tmp/elsewhere')
    File.rename(elsewhere, moved)
    File.symlink(moved, elsewhere)
    session(8, commit: '--output=x')
    assert_equal "No earlier play of demo is recorded.\n", report
    assert_equal 1, run_changed('--record', '7').first
    assert_equal 1, run_changed('--record', '8').first
    session(9, commit: 'f' * 40)
    assert_includes report, 'not in this checkout'
  end

  def test_refuses_bad_arguments
    [[], ['../demo'], ['demo', '--game', '../1'], ['demo', '--other', '1'], ['--record']].each do |argv|
      assert_equal 2, run_changed(*argv).first, argv.inspect
    end
    assert_equal 1, run_changed('nope').first
    assert_equal 1, run_changed('--record', '../7').first
    assert_equal 1, run_changed('--record', '12').first
  end
end
