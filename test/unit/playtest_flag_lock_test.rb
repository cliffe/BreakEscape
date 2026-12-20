require 'test_helper'
require 'stringio'
require 'tmpdir'
require 'fileutils'

# tools/playtest/new-game.rb --submit-flag must also open every lockType "flag" object that takes
# the submitted flag, the way the server opens it when a player submits the flag at that object
# (player_state['unlockedObjects'] via Game#unlock_object!). m01's shatter_server:flag_1 matches
# the rewardless entropy_launch_device first, and entropy_encrypted_archive stayed locked.
class PlaytestFlagLockTest < ActiveSupport::TestCase
  SCRIPT = Rails.root.join('../../tools/playtest/new-game.rb').to_s
  FIXTURE_DIR = Rails.root.join('../../test/fixtures/playtest_flag_lock')
  MISSION = 'playtest_flag_lock'.freeze

  # Points the fixture mission (and only it) at a scratch copy of the fixture scenario. The script
  # writes its flags XML to <scenario_path>/../../tools/playtest, so the copy sits two levels deep
  # in a scratch tree and the XML never lands in the repo.
  class << self
    attr_accessor :scratch_scenario
  end
  module FixtureScenarioPath
    def scenario_path
      name == MISSION && PlaytestFlagLockTest.scratch_scenario ? PlaytestFlagLockTest.scratch_scenario : super
    end
  end
  BreakEscape::Mission.prepend(FixtureScenarioPath) unless BreakEscape::Mission.ancestors.include?(FixtureScenarioPath)

  setup do
    @scratch = Dir.mktmpdir('playtest-flag-lock')
    scenario = Pathname.new(@scratch).join('scenarios', MISSION)
    FileUtils.mkdir_p(scenario)
    FileUtils.mkdir_p(File.join(@scratch, 'tools', 'playtest'))
    FileUtils.cp(FIXTURE_DIR.join('scenario.json.erb'), scenario.join('scenario.json.erb'))
    self.class.scratch_scenario = scenario
  end

  teardown do
    self.class.scratch_scenario = nil
    FileUtils.remove_entry(@scratch) if @scratch && File.exist?(@scratch)
  end

  def run_script(*args)
    old_argv = ARGV.dup
    ARGV.replace(args)
    old_lock = ENV['BE_AVATAR_LOCK']
    lock_dir = Dir.mktmpdir('avatar-lock')
    ENV['BE_AVATAR_LOCK'] = File.join(lock_dir, 'avatar.lock')
    out = StringIO.new
    old_out = $stdout
    $stdout = out
    begin
      Object.send(:define_method, :at_exit) { |&_blk| nil }
      load SCRIPT
    rescue SystemExit
      nil
    ensure
      Object.send(:remove_method, :at_exit)
      $stdout = old_out
      ARGV.replace(old_argv)
      old_lock ? ENV['BE_AVATAR_LOCK'] = old_lock : ENV.delete('BE_AVATAR_LOCK')
      FileUtils.remove_entry(lock_dir) if lock_dir && File.exist?(lock_dir)
    end
    out.string
  end

  def seeded_game(*args)
    mission = BreakEscape::Mission.find_by(name: MISSION) ||
              BreakEscape::Mission.create!(name: MISSION, display_name: 'Playtest Flag Lock', published: true)
    out = run_script(mission.name, *args)
    [BreakEscape::Game.where(mission: mission).order(:id).last, out]
  end

  test 'a rewardless station match still unlocks the flag-locked object taking the same flag' do
    game, out = seeded_game('--submit-flag', 'pxvm:flag_1')
    unlocked = game.player_state['unlockedObjects'] || []
    assert_includes unlocked, 'fixture_archive'
    assert_not_includes unlocked, 'fixture_vault'
    assert_not_includes unlocked, 'fixture_other'
    assert_match(/fixture_archive/, out)
    assert_equal 'completed', game.player_state.dig('objectivesState', 'tasks', 'fixture_task', 'status')
  end

  test 'a station with rewards still applies them and does not touch other locks' do
    game, _out = seeded_game('--submit-flag', 'pxvm:flag_2')
    ps = game.player_state
    assert_equal true, ps.dig('globalVariables', 'fixture_flag2_done')
    assert_includes ps['flag_rewards_claimed'].to_a.map(&:to_s).join(' '), 'flag{'
    unlocked = ps['unlockedObjects'] || []
    assert_includes unlocked, 'fixture_vault'
    assert_not_includes unlocked, 'fixture_archive'
    assert_not_includes unlocked, 'fixture_other'
  end

  test '--unlock-object opens a named flag-locked object and refuses unknown ids' do
    game, out = seeded_game('--unlock-object', 'fixture_archive')
    assert_includes game.player_state['unlockedObjects'], 'fixture_archive'
    assert_match(/unlock-object fixture_archive/, out)
    other, = seeded_game('--unlock-object', 'no_such_object') # aborts: nothing is unlocked
    assert_not_includes other.player_state['unlockedObjects'].to_a, 'no_such_object'
    assert_not_includes other.player_state['unlockedObjects'].to_a, 'fixture_archive'
  end
end
