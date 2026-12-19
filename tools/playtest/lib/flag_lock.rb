# Flag-locked objects (lockType "flag") for tools/playtest/new-game.rb.
#
# When a player submits a flag at such an object the server opens it:
# games_controller#unlock records it with Game#unlock_object! (player_state['unlockedObjects'])
# and then completes the task named by the object's completesTask. A --submit-flag head start
# matches a flag station first (find_flag_station_for_flag also prefers stations), so a
# rewardless station hid the lock that takes the same flag. This finds those locks.
module FlagLock
  module_function

  # Room objects with lockType "flag" whose requires resolves to `value` (case-insensitive).
  # `resolve` turns a "vm:flag_N" reference into its value, as new-game.rb's lambda does.
  # Only "vm:flag_N" references count: the server never opens a flag lock with a literal requires.
  def objects_for(scenario_data, value, resolve)
    all_objects(scenario_data).select do |o|
      o['lockType'] == 'flag' && o['requires'].to_s.include?(':') && resolve.call(o['requires']).to_s.casecmp?(value.to_s)
    end
  end

  # Every object in every room, containers' contents included.
  def all_objects(scenario_data)
    found = []
    walk = lambda do |objs|
      Array(objs).each do |o|
        next unless o.is_a?(Hash)

        found << o
        walk.call(o['contents'])
      end
    end
    (scenario_data['rooms'] || {}).each_value { |room| walk.call(room['objects']) }
    found
  end

  def find(scenario_data, object_id)
    all_objects(scenario_data).find { |o| o['id'].to_s == object_id.to_s }
  end

  # Open `obj` the way the server does and return a short note. Its completesTask is completed
  # with the lock's own requires reference as the submitted flag, as the unlock endpoint does.
  def open!(game, obj)
    id = obj['id']
    return "#{obj['name'] || '(unnamed)'}: no id, not unlocked" if id.blank?

    game.unlock_object!(id)
    return "#{id}: refused (gated second-step object, opens only through its own route)" unless game.object_unlocked?(id)

    note = id.dup
    task_id = obj['completesTask']
    if task_id
      ps = game.player_state
      if ps.dig('objectivesState', 'tasks', task_id, 'status') == 'completed'
        note << " (task #{task_id} already completed)"
      else
        res = game.complete_task!(task_id, { submittedFlags: [obj['requires'].to_s] }, trusted: false)
        note << (res[:success] ? " (completed task #{task_id})" : " (task #{task_id} not completed: #{res[:error]})")
      end
    end
    note
  end
end
