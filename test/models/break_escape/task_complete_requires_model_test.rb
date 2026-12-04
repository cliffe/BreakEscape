require 'test_helper'

module BreakEscape
  # Server trust S7 at the model: complete_task!'s completeRequires gate (trusted bypass) and the
  # unlock_objective_task! double count (plan section 7: an onComplete.unlockTask naming a completed
  # task set it back to active, so a second completion counted it again in tasks_completed).
  class TaskCompleteRequiresModelTest < ActiveSupport::TestCase
    def scenario
      {
        'startRoom' => 'lobby',
        'objectives' => [
          { 'aimId' => 'a1', 'title' => 'Aim', 'status' => 'active', 'tasks' => [
            { 'taskId' => 'first', 'title' => 'First', 'type' => 'manual', 'status' => 'active' },
            { 'taskId' => 'second', 'title' => 'Second', 'type' => 'manual', 'status' => 'active',
              'onComplete' => { 'unlockTask' => 'first' } },
            { 'taskId' => 'third', 'title' => 'Third', 'type' => 'manual', 'status' => 'locked' },
            { 'taskId' => 'gated', 'title' => 'Gated', 'type' => 'manual', 'status' => 'active',
              'completeRequires' => { 'roomUnlocked' => 'vault' } }
          ] }
        ],
        'rooms' => {
          'lobby' => { 'type' => 'room_office', 'connections' => { 'north' => 'vault' }, 'objects' => [] },
          'vault' => { 'type' => 'room_office', 'locked' => true, 'lockType' => 'key', 'requires' => 'k', 'objects' => [] }
        }
      }
    end

    def build
      create_access_game(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                         scenario: scenario, player_state: { 'currentRoom' => 'lobby', 'unlockedRooms' => ['lobby'] })
    end

    def status(game, id)
      game.player_state.dig('objectivesState', 'tasks', id, 'status')
    end

    test 'an unlockTask naming a completed task leaves it completed, so a repeat completion does not count again' do
      game = build
      assert game.complete_task!('first')[:success]
      assert_equal 1, game.tasks_completed

      assert game.complete_task!('second')[:success]
      assert_equal 'completed', status(game, 'first'), 'second.onComplete.unlockTask must not reopen first'
      assert_equal 2, game.tasks_completed

      result = game.complete_task!('first')
      assert_equal 'Already completed', result[:message]
      game.reload
      assert_equal 2, game.tasks_completed, 'a repeat completion must not raise the count'
      assert_equal 'completed', status(game, 'first')
    end

    test 'an unlockTask still moves a locked or unrecorded task to active' do
      game = build
      game.initialize_objectives
      game.player_state['objectivesState']['tasks']['third'] = { 'status' => 'locked' }
      game.send(:unlock_objective_task!, 'third')
      assert_equal 'active', status(game, 'third')
      game.send(:unlock_objective_task!, 'never_seen')
      assert_equal 'active', status(game, 'never_seen')
    end

    test 'completeRequires refuses an untrusted completion and lets a trusted one through' do
      game = build
      result = game.complete_task!('gated')
      assert_equal({ success: false, error: 'Not yet', reason: 'evidence', retryable: true }, result)
      assert_nil status(game.reload, 'gated')

      assert game.complete_task!('gated', {}, trusted: true)[:success]
      assert_equal 'completed', status(game.reload, 'gated')
    end

    test 'completeRequires completes once the evidence is on record' do
      game = build
      game.player_state['unlockedRooms'] << 'vault'
      game.save!
      assert game.complete_task!('gated')[:success]
      assert_equal 1, game.reload.tasks_completed
    end
  end
end
