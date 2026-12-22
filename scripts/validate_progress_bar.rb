# frozen_string_literal: true

# timers[].progressBar (ui/progress-bar-timers.js and the dispatcher): a bar showing an NPC preparing
# something. It fills while the NPC works, pauses when the player hits them, stops for good if they are
# knocked out, and runs the timer's actions when full.
#
#   check_progress_bar(json_data) -> issue strings

# Timer keys the engine never reads on a bar timer (it has no clock and its own hold rules).
PROGRESS_BAR_IGNORED_KEYS = %w[showCountdown countdownHours holdToasts waitUntilIdle idleForMs idleMaxWaitMs
                               fireWhileKnockedOut holdWhileForced
                               holdInVmContext].freeze

def check_progress_bar(json_data)
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'].values : []
  npc_ids = rooms.flat_map { |room| Array(room['npcs']).filter_map { |npc| npc['id'] if npc.is_a?(Hash) } }
  timers = json_data['timers'].is_a?(Array) ? json_data['timers'] : []
  timers.each_with_index.flat_map do |timer, i|
    next [] unless timer.is_a?(Hash) && timer.key?('progressBar')

    progress_bar_issues(timer, "timers[#{i}] (#{timer['id'] || 'no id'})", npc_ids) +
      progress_bar_global_and_text_issues(timer, "timers[#{i}] (#{timer['id'] || 'no id'})", json_data)
  end
end

# The most revealText characters: one line under the label in an 8px pixel font.
PROGRESS_BAR_REVEAL_MAX = 28

# firstPauseGlobal and revealText. No message quotes revealText: it may be the flag it must not be.
def progress_bar_global_and_text_issues(timer, where, json_data)
  bar = timer['progressBar']
  return [] unless bar.is_a?(Hash)

  issues = []
  if bar.key?('firstPauseGlobal')
    name = bar['firstPauseGlobal']
    declared = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
    unless name.is_a?(String) && declared.key?(name)
      issues << "❌ ERROR: '#{where}/progressBar/firstPauseGlobal' names #{name.inspect}, which is not declared " \
                'in globalVariables. Declare it (usually false).'
    end
  end
  return issues unless bar.key?('revealText')

  text = bar['revealText']
  field = "'#{where}/progressBar/revealText'"
  if !text.is_a?(String) || text.strip.empty? || text.length > PROGRESS_BAR_REVEAL_MAX
    issues << "❌ ERROR: #{field} must be a non-empty string of at most #{PROGRESS_BAR_REVEAL_MAX} characters."
  elsif !text.match?(/\A[ -~]+\z/)
    issues << "❌ ERROR: #{field} must be printable ASCII (space to ~) only."
  elsif text.downcase.include?('flag{') || progress_bar_flag_values(json_data).include?(text.strip.downcase)
    issues << "❌ ERROR: #{field} holds a VM flag. It reaches the browser from the start, so it must be a prop."
  end
  issues
end

# Every flag value the rendered scenario declares, lower-cased: the top-level flags block (vm => {flag_n => value})
# and each 'flags' list (flag stations, launch devices). "vm:flag_N" entries there are references, not values.
def progress_bar_flag_values(json_data)
  values = []
  strings = lambda do |node|
    case node
    when Hash then node.each_value { |v| strings.call(v) }
    when Array then node.each { |v| strings.call(v) }
    when String then values << node.strip.downcase unless node.match?(/\A[\w.-]+:flag_\d+\z/)
    end
  end
  walk = lambda do |node|
    case node
    when Hash then node.each { |k, v| k == 'flags' ? strings.call(v) : walk.call(v) }
    when Array then node.each { |v| walk.call(v) }
    end
  end
  walk.call(json_data)
  values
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
