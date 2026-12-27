# frozen_string_literal: true

# social.deduction.roleSets.rules.questConfirm: the quest hand-over popup. The schema leaves roleSets free, so the
# shape is checked here. Keeping the item (quests with an item only) writes pq_<s>_refused = "kept", which the suspect's ink should answer.
def check_quest_confirm(json_data, repo_root)
  social = json_data.is_a?(Hash) ? json_data['social'] : nil
  deduction = social.is_a?(Hash) ? social['deduction'] : nil
  rules = deduction.is_a?(Hash) && deduction['roleSets'].is_a?(Hash) ? deduction['roleSets']['rules'] : nil
  return [] unless rules.is_a?(Hash) && rules.key?('questConfirm')

  setting = rules['questConfirm']
  filled = ->(v) { v.is_a?(String) && !v.strip.empty? }
  object = setting.is_a?(Hash) && (setting.keys - %w[heading body confirm cancel]).empty? &&
           %w[body confirm cancel].all? { |k| filled.call(setting[k]) } && (!setting.key?('heading') || setting['heading'].is_a?(String))
  unless setting == 'vouch' || object
    return ["❌ ERROR: 'roleSets.rules.questConfirm' must be \"vouch\" or { body, confirm, cancel } strings (optional heading)."]
  end

  quest_confirm_kept_issues(json_data, deduction, repo_root)
end

def quest_confirm_kept_issues(json_data, deduction, repo_root)
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'].values.grep(Hash) : []
  npcs = (Array(json_data['npcs']) + rooms.flat_map { |r| Array(r['npcs']) }).grep(Hash)
  quests = deduction['quests'].is_a?(Hash) ? deduction['quests'] : {}
  quests.filter_map do |suspect, quest|
    # A quest with no item is handed in by word: the client shows no popup, so no "kept" branch is needed
    next unless quest.is_a?(Hash) && quest['item'].is_a?(String) && !quest['item'].empty?

    entry = Array(deduction['suspects']).grep(Hash).find { |s| s['id'] == suspect }
    ids = [suspect, entry && entry['npc']].compact
    # A suspect may have a person and a phone record: any of their ink files may hold the branch
    paths = npcs.select { |n| ids.include?(n['id']) && n['storyPath'].is_a?(String) }
                .map { |n| File.join(repo_root, n['storyPath'].sub(/\.json\z/, '.ink')) }.select { |p| File.exist?(p) }
    next if paths.empty? || paths.any? { |p| File.read(p, encoding: 'UTF-8').include?('"kept"') }

    "⚠️ WARNING: questConfirm is on but the ink of quest suspect '#{suspect}' has no \"kept\" branch (pq_#{suspect}_refused == \"kept\")."
  end
end
