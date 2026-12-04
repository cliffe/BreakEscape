require 'test_helper'
require 'stringio'
require 'tmpdir'
require 'fileutils'

# tools/playtest/new-game.rb --complete-task runs process_task_completion for the operator's head
# start. The keyword trusted: is required (server trust S6), so a missing one raises ArgumentError;
# this runs the real script block so the next signature change is caught.
class PlaytestCompleteTaskTest < ActiveSupport::TestCase
  SCRIPT = Rails.root.join('../../tools/playtest/new-game.rb').to_s

  def run_script(*args)
    old_argv = ARGV.dup
    ARGV.replace(args)
    old_lock = ENV['BE_AVATAR_LOCK']
    lock_dir = Dir.mktmpdir('avatar-lock')
    ENV['BE_AVATAR_LOCK'] = File.join(lock_dir, 'avatar.lock') # never wait on the main tree's lock
    out = StringIO.new
    old_out = $stdout
    $stdout = out
    begin
      # new-game.rb registers an at_exit hook (AvatarSwap.restore!) that would touch the main
      # tree's tmp/avatar.lock once ENV is restored; swallow the registration while loading.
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

  test '--complete-task completes the task and runs its onComplete as a trusted completion' do
    mission = BreakEscape::Mission.find_by(name: 'test_objectives') ||
              BreakEscape::Mission.create!(name: 'test_objectives', display_name: 'Test Objectives', published: true)
    seen = []
    original = BreakEscape::Game.instance_method(:process_task_completion)
    BreakEscape::Game.send(:define_method, :process_task_completion) do |task, **kw|
      seen << kw
      original.bind(self).call(task, **kw)
    end
    begin
      run_script(mission.name, '--complete-task', 'unlock_office')
    ensure
      BreakEscape::Game.send(:define_method, :process_task_completion, original)
    end
    assert_equal [{ trusted: true }], seen
    game = BreakEscape::Game.where(mission: mission).order(:id).last
    tasks = game.player_state.dig('objectivesState', 'tasks')
    assert_equal 'completed', tasks.dig('unlock_office', 'status')
    assert_equal 'active', tasks.dig('enter_office', 'status') # onComplete.unlockTask ran, no ArgumentError
  end
end
