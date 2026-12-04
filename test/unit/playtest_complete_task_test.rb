require 'test_helper'
require 'stringio'

# tools/playtest/new-game.rb --complete-task runs process_task_completion for the operator's head
# start. The keyword trusted: is required (server trust S6), so a missing one raises ArgumentError;
# this runs the real script block so the next signature change is caught.
class PlaytestCompleteTaskTest < ActiveSupport::TestCase
  SCRIPT = Rails.root.join('../../tools/playtest/new-game.rb').to_s

  def run_script(*args)
    old_argv = ARGV.dup
    ARGV.replace(args)
    out = StringIO.new
    old_out = $stdout
    $stdout = out
    begin
      load SCRIPT
    rescue SystemExit
      nil
    ensure
      $stdout = old_out
      ARGV.replace(old_argv)
    end
    out.string
  end

  test '--complete-task completes the task and runs its onComplete as a trusted completion' do
    mission = BreakEscape::Mission.find_by(name: 'test_objectives') ||
              BreakEscape::Mission.create!(name: 'test_objectives', display_name: 'Test Objectives', published: true)
    run_script(mission.name, '--complete-task', 'unlock_office')
    game = BreakEscape::Game.where(mission: mission).order(:id).last
    tasks = game.player_state.dig('objectivesState', 'tasks')
    assert_equal 'completed', tasks.dig('unlock_office', 'status')
    assert_equal 'active', tasks.dig('enter_office', 'status') # onComplete.unlockTask ran, no ArgumentError
  end
end
