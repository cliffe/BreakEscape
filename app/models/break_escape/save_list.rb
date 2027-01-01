module BreakEscape
  # The resume screen's save list (games/show.html.erb, standalone only): what each of the player's
  # saves for one mission is, without opening it.
  #
  # One query, scoped by player and mission, reads only id, updated_at, tasks_completed, total_tasks,
  # mission_concluded_at, a number by creation order over all those saves (oldest = #1, so a save
  # keeps its number), a "started" yes/no and two counts (finished tasks, clues found) worked out in
  # SQL. player_state and scenario_data are never loaded. STARTED_SQL is Game#has_progress? in SQL (save_list_test holds the two together).
  module SaveList
    extend ActiveSupport::Concern

    # One page of the list. With more saves than this besides the open one, unstarted ones are left out.
    PAGE_SIZE = 6

    # Game#has_progress?: more than one unlocked room, anyone met (a list, or a hash in old saves), or objectivesState present
    # (Ruby's present?: not nil, false, {}, [] or a blank string). jsonb_array_length raises on a
    # non-array, so each one sits behind a jsonb_typeof CASE: an odd row counts as not started.
    STARTED_SQL = <<~SQL.squish.freeze
      CASE WHEN jsonb_typeof(player_state) = 'object' THEN (
        (CASE WHEN jsonb_typeof(player_state->'unlockedRooms') = 'array'
              THEN jsonb_array_length(player_state->'unlockedRooms') > 1 ELSE false END)
        OR (CASE jsonb_typeof(player_state->'encounteredNPCs')
              WHEN 'array' THEN jsonb_array_length(player_state->'encounteredNPCs') > 0
              WHEN 'object' THEN player_state->'encounteredNPCs' <> '{}'::jsonb
              ELSE false END)
        OR (CASE jsonb_typeof(player_state->'objectivesState')
              WHEN 'object' THEN player_state->'objectivesState' <> '{}'::jsonb
              WHEN 'array' THEN jsonb_array_length(player_state->'objectivesState') > 0
              WHEN 'string' THEN (player_state->>'objectivesState') !~ '^[[:space:]]*$'
              WHEN 'boolean' THEN player_state->'objectivesState' = 'true'::jsonb
              WHEN 'number' THEN true
              ELSE false END)
      ) ELSE false END
    SQL

    NUMBER_SQL = 'ROW_NUMBER() OVER (ORDER BY created_at, id)'.freeze

    # Every finished task, scored or not (tasks_completed counts the scored ones only).
    FINISHED_TASKS_SQL = <<~SQL.squish.freeze
      CASE WHEN jsonb_typeof(player_state->'objectivesState'->'tasks') = 'object' THEN (
        SELECT COUNT(*) FROM jsonb_each(player_state->'objectivesState'->'tasks') t
        WHERE t.value->>'status' = 'completed'
      ) ELSE 0 END
    SQL

    # A deduction case's found clues (player_state['deduction']['earned']); 0 in any other mission.
    CLUES_SQL = <<~SQL.squish.freeze
      CASE WHEN jsonb_typeof(player_state->'deduction'->'earned') = 'array'
           THEN jsonb_array_length(player_state->'deduction'->'earned') ELSE 0 END
    SQL

    # One save as the screen shows it: number, label text and the time it was last played.
    Entry = Struct.new(:id, :number, :started, :finished, :tasks_completed, :total_tasks, :played_at,
                       :tasks_finished, :clues_found, keyword_init: true) do
      def name
        "Session ##{number}"
      end

      # A finished save counts as started, whatever its player_state says.
      def started?
        started || finished
      end

      # The text before the time: "4 of 13 tasks done, played", "Finished, played", "No tasks done
      # yet, played", "Played" (no task count) or "Not started" (no time follows). With no scored task
      # done: "2 tasks done, played" (any finished task), else "3 clues found, played".
      def detail
        return 'Finished, played' if finished
        return 'Not started' unless started
        return 'Played' if total_tasks.to_i <= 0
        return unscored_detail if tasks_completed.to_i <= 0

        "#{tasks_completed.to_i} of #{total_tasks.to_i} tasks done, played"
      end

      # Counts only, so nothing about the case or who did it is given away.
      def unscored_detail
        return "#{tasks_finished} #{'task'.pluralize(tasks_finished)} done, played" if tasks_finished.to_i.positive?
        return "#{clues_found} #{'clue'.pluralize(clues_found)} found, played" if clues_found.to_i.positive?

        'No tasks done yet, played'
      end

      # nil for "Not started": no time is shown.
      def time
        started? ? played_at&.utc : nil
      end

      def datetime
        time&.iso8601
      end

      # UTC text; ui/session-load-confirm.js rewrites it in the player's own time zone.
      def time_text(now = Time.now.utc)
        t = time
        return nil unless t

        t.strftime(t.year == now.year ? '%-d %b, %H:%M UTC' : '%-d %b %Y, %H:%M UTC')
      end
    end

    # current: the open save (nil if it is not this player's); others: the rest in the order shown;
    # total: every save the player has for the mission, left-out ones included; left_out: how many
    # unstarted ones others leaves out.
    List = Struct.new(:current, :others, :total, :left_out, keyword_init: true)

    class_methods do
      # Started saves, last played first, then unstarted ones (left out when there are more than
      # PAGE_SIZE others in all). Only the player's own saves in this mission.
      def save_list_for(player, mission, open: nil)
        entries = save_entries_for(player, mission)
        open_id = open.is_a?(Game) ? open.id : open
        current = entries.find { |e| e.id == open_id }
        others = (entries - [current]).sort_by { |e| [e.started? ? 0 : 1, -e.played_at.to_f, -e.id] }
        shown = others.size > PAGE_SIZE ? others.select(&:started?) : others
        List.new(current: current, others: shown, total: entries.size, left_out: others.size - shown.size)
      end

      # For a page with no resume screen (Hacktivity): only the count, without reading any save.
      def save_count_for(player, mission)
        List.new(current: nil, others: [], total: where(player: player, mission: mission).count, left_out: 0)
      end

      def save_entries_for(player, mission)
        where(player: player, mission: mission)
          .pluck(:id, :updated_at, :tasks_completed, :total_tasks, :mission_concluded_at,
                 Arel.sql(NUMBER_SQL), Arel.sql("(#{STARTED_SQL})"), Arel.sql("(#{FINISHED_TASKS_SQL})"),
                 Arel.sql("(#{CLUES_SQL})"))
          .map do |id, updated_at, done, total, concluded_at, number, started, finished_tasks, clues|
            Entry.new(id: id, number: number.to_i, started: started == true, finished: concluded_at.present?,
                      tasks_completed: done, total_tasks: total, played_at: updated_at,
                      tasks_finished: finished_tasks.to_i, clues_found: clues.to_i)
          end
      end
    end
  end
end
