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
  issues << "❌ ERROR: 'tideEvents.dealt' is written by the server at game creation; do not author it." if block.key?('dealt')
  issues.concat(tide_mark_issues(cfg))
  issues.concat(tide_global_issues(cfg, json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}))
  issues.concat(tide_task_issues(cfg, json_data['objectives']))
  slots = BreakEscape::TideEventModel.slots(cfg)
  if slots.any? && BreakEscape::TideEventModel.deal(cfg, 1).empty?
    issues << "❌ ERROR: 'tideEvents.pool' cannot fill the slots #{slots.join(', ')} (one different event each, honouring notSlots)."
  end
  issues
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
          cfg['fixed'].values.flat_map { |f| [f['due'], f['closedBy']] } + cfg['dropGlobals'] + cfg['finaleGlobals']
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

def tide_task_issues(cfg, objectives)
  issues = []
  aims = Array(objectives).grep(Hash)
  cfg['pool'].each do |p|
    task = p['fixedTask']
    next unless task.is_a?(String) && !task.empty?

    aim = aims.find { |a| Array(a['tasks']).grep(Hash).any? { |t| t['taskId'] == task } }
    if aim.nil?
      issues << "❌ ERROR: tideEvents pool event '#{p['id']}' fixedTask '#{task}' is not a task in objectives."
    elsif aim['scored'] != false
      issues << "❌ ERROR: tideEvents fixedTask '#{task}' must sit in an aim with \"scored\": false (aim '#{aim['aimId']}')."
    end
  end
  issues
end
