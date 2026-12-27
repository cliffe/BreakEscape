# frozen_string_literal: true

# T5 tide events: the validator's checks for the top-level `tideEvents` block (the schema checks the shapes).
require_relative '../lib/break_escape/tide_event_model'

def check_tide_events(json_data)
  return [] unless json_data.is_a?(Hash) && json_data.key?('tideEvents')

  block = json_data['tideEvents']
  return ["❌ ERROR: 'tideEvents' must be an object."] unless block.is_a?(Hash)

  cfg = BreakEscape::TideEventModel.config_in(json_data)
  return ["❌ ERROR: 'tideEvents' needs at least one mark with an id."] unless cfg

  issues = []
  issues << "❌ ERROR: 'tideEvents' needs a 'doom' block: marks are measured on the tide." unless json_data['doom'].is_a?(Hash)
  if json_data['doom'].is_a?(Hash) && !json_data['doom']['drift'].is_a?(Hash)
    issues << "❌ ERROR: 'tideEvents' needs 'doom.drift': without it the browser never ticks, so no time passes."
  end
  issues << "❌ ERROR: 'tideEvents.dealt' is written by the server at game creation; do not author it." if block.key?('dealt')
  issues.concat(tide_pause_issues(cfg, json_data['doom']))
  issues.concat(tide_mark_issues(cfg))
  issues.concat(tide_global_issues(cfg, json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}))
  issues.concat(tide_fixed_issues(cfg))
  issues.concat(tide_lost_to_issues(cfg, json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}))
  issues.concat(tide_task_issues(cfg, json_data['objectives']))
  issues.concat(tide_creature_issues(json_data))
  issues.concat(tide_opt_in_issues(block, json_data))
  slots = BreakEscape::TideEventModel.slots(cfg)
  if slots.any? && BreakEscape::TideEventModel.deal(cfg, 1).empty?
    issues << "❌ ERROR: 'tideEvents.pool' cannot fill the slots #{slots.join(', ')} (one different event each, honouring notSlots)."
  end
  issues
end

# A pool event's deadline runs on the tide's clock, so without the conversation pause its cost can land mid-talk.
def tide_pause_issues(cfg, doom)
  drift = doom.is_a?(Hash) ? doom['drift'] : nil
  return [] if cfg['pool'].empty? || !drift.is_a?(Hash) || Array(drift['pauseIn']).include?('conversation')

  ["⚠️ WARNING: 'doom.drift.pauseIn' needs \"conversation\": without it a tide event's deadline can land mid-talk."]
end

def tide_mark_issues(cfg)
  issues = []
  ids = cfg['marks'].map { |m| m['id'] }
  issues << "❌ ERROR: 'tideEvents.marks' repeats a mark id." if ids.uniq.size != ids.size
  pool_ids = cfg['pool'].map { |p| p['id'] }
  issues << "❌ ERROR: 'tideEvents.pool' repeats an event id." if pool_ids.uniq.size != pool_ids.size
  %w[peakRise minutes].each do |key|
    values = cfg['marks'].map { |m| m[key] }.compact
    issues << "❌ ERROR: 'tideEvents.marks' must be in ascending order of #{key}." if values != values.sort
  end
  cfg['marks'].each do |m|
    issues << "❌ ERROR: tideEvents mark '#{m['id']}' needs a peakRise or minutes." if m['peakRise'].nil? && m['minutes'].nil?
    issues << "❌ ERROR: tideEvents mark '#{m['id']}' names fixed event '#{m['fixed']}', which 'tideEvents.fixed' lacks." if m['fixed'] && !cfg['fixed'].key?(m['fixed'])
  end
  cfg['pool'].each do |p|
    (p['notSlots'] - ids).each { |s| issues << "❌ ERROR: tideEvents pool event '#{p['id']}' notSlots names unknown mark '#{s}'." }
  end
  issues
end

def tide_global_issues(cfg, declared)
  issues = []
  server_only = BreakEscape::TideEventModel.server_only_names(cfg)
  named = cfg['pool'].flat_map { |p| [p['due'], p['warned'], p['cost']] } +
          cfg['fixed'].values.flat_map { |f| [f['due'], f['closedBy']] } + cfg['dropGlobals'] + cfg['finaleGlobals'] +
          Array(cfg['bringForward']).map { |f| f['cause'] }
  named.compact.uniq.each do |name|
    unless declared.key?(name)
      issues << "❌ ERROR: tideEvents global '#{name}' is not declared in globalVariables."
      next
    end
    next unless server_only.include?(name) && declared[name] != false

    issues << "❌ ERROR: tideEvents global '#{name}' must be declared false: a different start would show the deal."
  end
  issues
end

# lostTo: a client-written global, false at the start, and not one of the event's own due, warned or cost.
def tide_lost_to_issues(cfg, declared)
  cfg['pool'].flat_map do |p|
    name = p['lostTo']
    next [] if name.nil?

    issues = []
    unless declared.key?(name) && declared[name] == false
      issues << "❌ ERROR: tideEvents pool event '#{p['id']}' lostTo '#{name}' must be declared false in globalVariables."
    end
    %w[due warned cost].each do |key|
      issues << "❌ ERROR: tideEvents pool event '#{p['id']}' lostTo '#{name}' must not be its #{key} global." if p[key] == name
    end
    issues
  end
end

def tide_fixed_issues(cfg)
  cfg['fixed'].reject { |_, f| BreakEscape::TideEventModel.str?(f['closedBy']) }.keys.map do |id|
    "❌ ERROR: tideEvents fixed event '#{id}' needs a closedBy: without it no later event ever starts."
  end
end

def tide_task_issues(cfg, objectives)
  aims = Array(objectives).grep(Hash)
  cfg['pool'].flat_map do |p|
    name = p['fixedTask']
    next [] unless BreakEscape::TideEventModel.str?(name)

    aim = aims.find { |a| Array(a['tasks']).grep(Hash).any? { |t| t['taskId'] == name } }
    next ["❌ ERROR: tideEvents pool event '#{p['id']}' fixedTask '#{name}' is not a task in objectives."] unless aim

    tide_fix_task_issues(p, aim, Array(aim['tasks']).grep(Hash).find { |t| t['taskId'] == name })
  end
end

# A hidden fix task: outside the score (the aim's flag alone does not do that), in an aim that never shows open,
# and refused until its event is due.
def tide_fix_task_issues(event, aim, task)
  name = task['taskId']
  issues = []
  issues << "❌ ERROR: tideEvents fixedTask '#{name}' must sit in an aim with \"scored\": false (aim '#{aim['aimId']}')." if aim['scored'] != false
  issues << "❌ ERROR: tideEvents fixedTask '#{name}' needs its own \"scored\": false, or it counts in the score." if task['scored'] != false
  issues << "❌ ERROR: tideEvents fixedTask '#{name}': its aim '#{aim['aimId']}' needs an unlockCondition, so it stays hidden." unless aim['unlockCondition'].is_a?(Hash)
  if task['requireServerGlobal'] != event['due']
    issues << "❌ ERROR: tideEvents fixedTask '#{name}' needs \"requireServerGlobal\": \"#{event['due']}\", or it can be done before the event."
  end
  if task['silent'] != true
    issues << "⚠️ WARNING: tideEvents fixedTask '#{name}' needs \"silent\": true, or the player gets a task toast for a hidden task."
  end
  issues
end

# The opt-in keys, read from the authored block: the model silently drops a malformed one.
def tide_opt_in_issues(block, json_data)
  declared = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
  str = ->(v) { BreakEscape::TideEventModel.str?(v) }
  issues = []
  %w[holdSeconds graceCapSeconds].each do |key|
    next unless block.key?(key) && !(block[key].is_a?(Numeric) && block[key] >= 0)

    issues << "❌ ERROR: 'tideEvents.#{key}' must be a number of at least 0."
  end
  if block.key?('fromGlobal') && !(str.call(block['fromGlobal']) && declared.key?(block['fromGlobal']))
    issues << "❌ ERROR: 'tideEvents.fromGlobal' must name a global declared in globalVariables."
  end
  issues.concat(tide_forward_issues(block['bringForward'], json_data, declared)) if block.key?('bringForward')
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'].values.grep(Hash) : []
  npc_ids = (Array(json_data['npcs']) + rooms.flat_map { |r| Array(r['npcs']) }).grep(Hash).map { |n| n['id'] }
  Array(block['pool']).grep(Hash).each do |p|
    next unless p.key?('graceNpc') && !npc_ids.include?(p['graceNpc'])

    issues << "❌ ERROR: tideEvents pool event '#{p['id']}' graceNpc '#{p['graceNpc']}' is not an NPC in this scenario."
  end
  issues
end

# `when` is a declared global or a real quest's pq_<quest>_helped; `cause` is a global (declared false, checked with the rest).
def tide_forward_issues(list, json_data, declared)
  return ["❌ ERROR: 'tideEvents.bringForward' must be a list."] unless list.is_a?(Array)

  social = json_data['social'].is_a?(Hash) ? json_data['social']['deduction'] : nil
  quests = social.is_a?(Hash) && social['quests'].is_a?(Hash) ? social['quests'].keys : []
  helped = quests.map { |q| "pq_#{q}_helped" }
  list.flat_map do |entry|
    next ["❌ ERROR: every 'tideEvents.bringForward' entry needs \"when\" and \"cause\" strings."] unless
      entry.is_a?(Hash) && %w[when cause].all? { |k| BreakEscape::TideEventModel.str?(entry[k]) }
    next [] if declared.key?(entry['when']) || helped.include?(entry['when'])

    ["❌ ERROR: tideEvents bringForward when '#{entry['when']}' is neither a declared global nor a quest's pq_<quest>_helped."]
  end
end

# A tide creature opens no accusation when shot, so it must not be anyone the case can accuse.
def tide_creature_issues(json_data)
  deduction = json_data['social'].is_a?(Hash) ? json_data['social']['deduction'] : nil
  return [] unless deduction.is_a?(Hash)

  rite = deduction['accusation'].is_a?(Hash) ? deduction['accusation']['riteMembers'] : nil
  cast = Array(deduction['suspects']).flat_map { |s| s.is_a?(Hash) ? [s['id'], s['npc']] : [s] }
  cast += rite.to_a.flatten if rite.is_a?(Hash)

  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'].values.grep(Hash) : []
  npcs = Array(json_data['npcs']) + rooms.flat_map { |r| Array(r['npcs']) }
  npcs.grep(Hash).select { |n| n['tideCreature'] == true && cast.include?(n['id']) }.map do |n|
    "❌ ERROR: NPC '#{n['id']}' is a deduction suspect or rite member, so it cannot have \"tideCreature\": true."
  end
end
