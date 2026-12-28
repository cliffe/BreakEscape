# frozen_string_literal: true

# social.deduction.roleSets.rules.questConfirm (topicClues.questConfirm in a topic-clue case): the quest hand-over popup.
# The schema leaves both blocks free, so the shape is checked here. Keeping the item (item and relic quests only) writes pq_<s>_refused = "kept", which the suspect's ink should answer.
def check_quest_confirm(json_data, repo_root)
  social = json_data.is_a?(Hash) ? json_data['social'] : nil
  deduction = social.is_a?(Hash) ? social['deduction'] : nil
  rules, path = quest_confirm_rules(deduction)
  hand_over = quest_hand_over_issues(deduction, rules, path)
  return hand_over unless rules.is_a?(Hash) && rules.key?('questConfirm')

  hand_over + quest_confirm_shape_issues(rules, path, json_data, deduction, repo_root)
end

# The block that holds questConfirm and its path, the same choice DeductionCase.quest_confirm_setting makes
def quest_confirm_rules(deduction)
  topic = deduction.is_a?(Hash) ? deduction['topicClues'] : nil
  return [topic, 'topicClues.questConfirm'] if topic.is_a?(Hash)

  role_sets = deduction.is_a?(Hash) ? deduction['roleSets'] : nil
  [role_sets.is_a?(Hash) ? role_sets['rules'] : nil, 'roleSets.rules.questConfirm']
end

# A quest the client shows the popup for: it asks for an item, or for a relic
def quest_popup?(quest)
  quest['relic'] == true || (quest['item'].is_a?(String) && !quest['item'].empty?)
end

def quest_confirm_shape_issues(rules, path, json_data, deduction, repo_root)
  setting = rules['questConfirm']
  filled = ->(v) { v.is_a?(String) && !v.strip.empty? }
  object = setting.is_a?(Hash) && (setting.keys - %w[heading body confirm cancel]).empty? &&
           %w[body confirm cancel].all? { |k| filled.call(setting[k]) } && (!setting.key?('heading') || setting['heading'].is_a?(String))
  unless setting == 'vouch' || object
    return ["❌ ERROR: '#{path}' must be \"vouch\" or { body, confirm, cancel } strings (optional heading)."]
  end

  quest_confirm_kept_issues(json_data, deduction, repo_root)
end

QUEST_HAND_OVER_MAX = 80

# A quest's optional `handOver`: the popup's question in natural words ("Give Mei Lin her phone back?"), filling <give>.
# Plain text, only on an item or relic quest (no popup otherwise), and dead text when no popup text says <give>.
def quest_hand_over_issues(deduction, rules, path)
  quests = deduction.is_a?(Hash) && deduction['quests'].is_a?(Hash) ? deduction['quests'] : {}
  setting = rules.is_a?(Hash) ? rules['questConfirm'] : nil
  says_give = setting == 'vouch' || (setting.is_a?(Hash) && (!setting.key?('heading') || setting.values.grep(String).any? { |v| v.include?('<give>') }))
  quests.each_with_object([]) do |(id, q), issues|
    next unless q.is_a?(Hash) && q.key?('handOver')

    text = q['handOver']
    at = "quest '#{id}' handOver"
    if !text.is_a?(String) || text.strip.empty?
      issues << "❌ ERROR: #{at} must be a non-empty string"
    elsif text.length > QUEST_HAND_OVER_MAX
      issues << "❌ ERROR: #{at} is #{text.length} characters; keep it to #{QUEST_HAND_OVER_MAX}"
    elsif text.match?(/[[:cntrl:]<>{}]/)
      issues << "❌ ERROR: #{at} must be plain text: no markup, braces or control characters"
    elsif !quest_popup?(q)
      issues << "⚠️ WARNING: #{at} is never shown: a quest with no item is handed in by word, with no popup"
    elsif !says_give
      issues << "⚠️ WARNING: #{at} is never shown: #{path} is off or its text has no <give>"
    end
  end
end

def quest_confirm_kept_issues(json_data, deduction, repo_root)
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'].values.grep(Hash) : []
  npcs = (Array(json_data['npcs']) + rooms.flat_map { |r| Array(r['npcs']) }).grep(Hash)
  quests = deduction['quests'].is_a?(Hash) ? deduction['quests'] : {}
  quests.filter_map do |suspect, quest|
    # A quest with no item is handed in by word: the client shows no popup, so no "kept" branch is needed
    next unless quest.is_a?(Hash) && quest_popup?(quest)

    entry = Array(deduction['suspects']).grep(Hash).find { |s| s['id'] == suspect }
    ids = [suspect, entry && entry['npc']].compact
    # A suspect may have a person and a phone record: any of their ink files may hold the branch
    paths = npcs.select { |n| ids.include?(n['id']) && n['storyPath'].is_a?(String) }
                .map { |n| File.join(repo_root, n['storyPath'].sub(/\.json\z/, '.ink')) }.select { |p| File.exist?(p) }
    next if paths.empty? || paths.any? { |p| File.read(p, encoding: 'UTF-8').include?('"kept"') }

    "⚠️ WARNING: questConfirm is on but the ink of quest suspect '#{suspect}' has no \"kept\" branch (pq_#{suspect}_refused == \"kept\")."
  end
end
