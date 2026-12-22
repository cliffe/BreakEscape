# frozen_string_literal: true

# timers[].progressBar (ui/progress-bar-timers.js and the dispatcher): a bar showing an NPC preparing
# something. It fills while the NPC works, pauses when the player hits them, stops for good if they are
# knocked out, and runs the timer's actions when full.
#
#   check_progress_bar(json_data) -> issue strings

# Timer keys the engine never reads on a bar timer (it has no clock and its own hold rules).
PROGRESS_BAR_IGNORED_KEYS = %w[showCountdown countdownHours holdToasts waitUntilIdle idleForMs idleMaxWaitMs
                               fireWhileKnockedOut holdWhileForced].freeze

def check_progress_bar(json_data)
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'].values : []
  npc_ids = rooms.flat_map { |room| Array(room['npcs']).filter_map { |npc| npc['id'] if npc.is_a?(Hash) } }
  timers = json_data['timers'].is_a?(Array) ? json_data['timers'] : []
  timers.each_with_index.flat_map do |timer, i|
    next [] unless timer.is_a?(Hash) && timer.key?('progressBar')

    progress_bar_issues(timer, "timers[#{i}] (#{timer['id'] || 'no id'})", npc_ids)
  end
end

def progress_bar_issues(timer, where, npc_ids)
  bar = timer['progressBar']
  return ["❌ ERROR: '#{where}/progressBar' must be an object with an 'npc' id."] unless bar.is_a?(Hash)

  issues = []
  npc = bar['npc']
  unless npc_ids.include?(npc)
    issues << "❌ ERROR: '#{where}/progressBar/npc' is #{npc.inspect}, which is not the id of an NPC in any room."
  end
  delay = timer['delayMs']
  unless delay.is_a?(Numeric) && delay.positive?
    issues << "❌ ERROR: '#{where}/delayMs' must be a positive number: it is the working time that fills the bar."
  end
  pause = bar['pauseOnHitMs']
  if !pause.nil? && !(pause.is_a?(Numeric) && !pause.negative?)
    issues << "❌ ERROR: '#{where}/progressBar/pauseOnHitMs' must be a number of milliseconds, 0 or more."
  elsif pause.nil? || pause.zero?
    issues << "⚠️ WARNING: '#{where}/progressBar' has no pauseOnHitMs, so hitting the NPC never pauses the bar."
  end
  if timer['startOnGlobal'].to_s.empty?
    issues << "⚠️ WARNING: '#{where}' has no startOnGlobal, so its bar starts filling as the game loads."
  end
  ignored = PROGRESS_BAR_IGNORED_KEYS.select { |key| timer[key] }
  issues << "⚠️ WARNING: '#{where}' is a progressBar timer, which ignores #{ignored.join(', ')}." if ignored.any?
  issues
end
