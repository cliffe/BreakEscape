#!/usr/bin/env ruby
# frozen_string_literal: true

# Checks an approaches.yml table against the rules in SKILL.md. It reads only that file, never a mission.
# Usage: ruby check_approaches.rb <approaches.yml>      Exit 1 when there is an error.
# With a quests:, finds:, favours: or influence: section it also checks the quests, favours and talk lines
# (references/side-quests.md).
require 'yaml'
require 'set'

RESULTS = %w[yes part no].freeze
NOTES = %w[careless careful].freeze
KINDS = {
  'people' => %w[talk rapport errand phish qr call], 'open sources' => %w[osint],
  'physical' => %w[locks pin prints], 'wireless' => %w[rfid bluetooth rogue_wifi],
  'computers' => %w[keylogger written crack hack plant logs]
}.flat_map { |kind, ids| ids.map { |id| [id, kind] } }.to_h.freeze
GUILT = /\b(guilty|guilt|cultist|culprit|innocent)\b/i
QUEST_KINDS = %w[fetch find_out fix message cover skill].freeze
STAKES = %w[minds danger side doubt].freeze
ENEMY_FIELDS = %w[helps_enemy risk_line if_guilty].freeze
FAVOUR_FIELDS = %w[person want gift].freeze
FAVOURS = (2..3).freeze
TOKENS = 'tokens'
FOOD = 'food' # something that restores health: every role can use it

path = ARGV[0]
abort 'Usage: ruby check_approaches.rb <approaches.yml>' unless path && File.file?(path)
text = File.read(path)
data = YAML.safe_load(text)
abort 'The file must hold a table with "suspects".' unless data.is_a?(Hash) && data['suspects'].is_a?(Hash)

@errors = []
@warnings = []
def error(line)
  @errors << line
end

def warning(line)
  @warnings << line
end

suspects = data['suspects']
topics = Array(data['topics'])
enough = data.fetch('enough', 2).to_i
everyone = Array(data['everyone'])
kits = data['kits'] || {}
cells = suspects.transform_values { |row| (row || {}).reject { |key, _| NOTES.include?(key) } }
approaches = (cells.values.flat_map(&:keys) + everyone + kits.values.flatten).compact.uniq
count = suspects.size

error 'No topics listed.' if topics.empty?
error 'enough must be at least 1.' if enough < 1
approaches.each { |id| error "Unknown approach '#{id}': add it to references/approaches.md and to KINDS here." unless KINDS[id] }
text.each_line.with_index(1) do |line, number|
  error "Line #{number}: the table must say nothing about guilt." if line.sub(/#.*/, '').match?(GUILT)
end

cells.each do |who, row|
  NOTES.each { |note| warning "#{who}: say what they are #{note} about." if suspects[who].to_h[note].to_s.strip.empty? }
  approaches.each do |id|
    cell = row[id]
    # A bare yes or no in YAML reads as true or false.
    cell['result'] = { true => 'yes', false => 'no' }.fetch(cell['result'], cell['result']) if cell.is_a?(Hash)
    unless cell.is_a?(Hash) && RESULTS.include?(cell['result'])
      error "#{who} / #{id}: no entry (use yes, part or no)."
      next
    end
    gives = Array(cell['gives'])
    unknown = gives - topics
    error "#{who} / #{id}: unknown topic #{unknown.join(', ')}." if unknown.any?
    if cell['result'] == 'no'
      %w[why tell refusal].each { |key| error "#{who} / #{id}: a no needs '#{key}'." if cell[key].to_s.strip.empty? }
      error "#{who} / #{id}: a no can't give a topic." if gives.any?
    elsif gives.empty?
      error "#{who} / #{id}: say which topics it gives."
    end
    error "#{who} / #{id}: a mistake must never close an approach." if cell['closes']
  end
end

abort(@errors.map { |line| "ERROR  #{line}" }.join("\n")) if @errors.any?

works = ->(who, id) { cells[who][id]['result'] != 'no' }
reach = ->(who, ids) { ids.select { |id| works.(who, id) }.flat_map { |id| Array(cells[who][id]['gives']) }.to_set }
decided = ->(ids) { suspects.keys.select { |who| reach.(who, ids).size >= enough } }

suspects.each_key do |who|
  ways = approaches.select { |id| works.(who, id) }
  error "#{who}: only #{ways.size} approaches work (3 or more needed)." if ways.size < 3
  error "#{who}: every approach that works is the same kind." if ways.map { |id| KINDS[id] }.uniq.size < 2
  free = ways & everyone
  error "#{who}: only #{free.size} approaches work without special kit (2 or more needed)." if free.size < 2
  warning "#{who}: every approach works; give them something they are careful about." if ways.size == approaches.size
end

approaches.each do |id|
  hits = suspects.keys.count { |who| works.(who, id) }
  solved = decided.([id]).size
  error "#{id}: works on #{hits} of #{count}; a tool should work on at least 2." if hits < 2
  warning "#{id}: works on only #{hits} of #{count}; aim for about #{count - 1}." if hits >= 2 && hits < count - 2
  error 'talk: alone, it is enough to decide about someone.' if id == 'talk' && solved.positive?
  error "#{id}: alone, it decides #{solved} of #{count}; at least 2 must stay undecided." if solved > count - 2
end

suspects.keys.group_by { |who| approaches.map { |id| works.(who, id) } }.each_value do |same|
  warning "#{same.join(' and ')}: the same approaches work on them." if same.size > 1
end

kits.each do |role, kit|
  reached = suspects.keys.count { |who| Array(kit).any? { |id| works.(who, id) } }
  error "#{role}: the starting tools reach only #{reached} of #{count}; at least #{count - 2} needed." if Array(kit).any? && reached < count - 2
  left = suspects.keys - decided.(everyone | Array(kit))
  error "#{role}: can't decide about #{left.join(', ')} with the starting kit and what everyone has." if left.any?
end
left = suspects.keys - decided.(everyone)
warning "Without any special kit, these can't be decided: #{left.join(', ')}." if left.any?

quests = data['quests']
finds = data['finds']
if quests || finds || data.key?('favours') || data.key?('influence')
  quests = Array(quests)
  finds = Array(finds)
  starting = kits.values.flatten.uniq
  good_reward = ->(reward) { [TOKENS, FOOD].include?(reward) || starting.include?(reward) }
  quests.each_with_index do |quest, index|
    quest = quest.is_a?(Hash) ? quest : {}
    who = quest['person'] || "quest #{index + 1}"
    %w[person kind errand reward told held_as].each do |key|
      error "#{who}: the quest needs '#{key}'." if quest[key].to_s.strip.empty?
    end
    reward = quest['reward'].to_s
    if ![TOKENS, FOOD].include?(reward) && quest['has_it'].to_s.strip.empty?
      error "#{who}: say what a role that already has #{reward} gets instead (has_it)."
    end
    if quest['kind'] && !QUEST_KINDS.include?(quest['kind'])
      error "#{who}: unknown kind '#{quest['kind']}' (use #{QUEST_KINDS.join(', ')})."
    end
    unless reward.empty? || good_reward.(reward)
      error "#{who}: the reward #{reward} is not a tool any role starts with (or use tokens or food)."
    end
    error "#{who}: every role starts with #{reward}, so it opens nothing new." if kits.any? && kits.values.all? { |kit| Array(kit).include?(reward) }
  end
  if data['hidden_enemy'] == true
    parts = []
    quests.each do |quest|
      quest = quest.to_h
      parts << quest['helps_enemy'].to_s.downcase.gsub(/[^a-z0-9]+/, ' ').strip
      next unless suspects.key?(quest['person'])

      ENEMY_FIELDS.each do |key|
        error "#{quest['person']}: with a hidden enemy, the quest needs '#{key}'." if quest[key].to_s.strip.empty?
      end
    end
    parts.reject(&:empty?).tally.each do |part, used|
      error "#{used} quests have the same helps_enemy: #{part}." if used > 1
    end
  end
  finds.each_with_index do |find, index|
    find = find.is_a?(Hash) ? find : {}
    name = find['what'] || "find #{index + 1}"
    %w[what where reward].each { |key| error "#{name}: the find needs '#{key}'." if find[key].to_s.strip.empty? }
    reward = find['reward'].to_s
    error "#{name}: the reward #{reward} is not a tool any role starts with (or use tokens or food)." unless reward.empty? || good_reward.(reward)
  end

  quests.each_with_index do |quest, index|
    quest = quest.is_a?(Hash) ? quest : {}
    who = quest['person'] || "quest #{index + 1}"
    stake = quest['stake'].to_s
    if stake.empty?
      warning "#{who}: nothing is at stake in this quest (stake: #{STAKES.join(', ')})."
    elsif !STAKES.include?(stake)
      error "#{who}: unknown stake '#{stake}' (use #{STAKES.join(', ')})."
    elsif quest['stake_how'].to_s.strip.empty?
      error "#{who}: say how the stake shows (stake_how)."
    end
    warning "#{who}: say what the quest leads to (later)." if quest['later'].to_s.strip.empty?
    tool = quest['reward']
    next unless suspects.key?(who) && approaches.include?(tool)

    others = suspects.keys.count { |other| other != who && works.(other, tool) }
    error "#{who}: the reward #{tool} works on #{others} of the other suspects; it should work on at least 2." if others < 2
  end
  staked = quests.count { |quest| (STAKES - %w[doubt]).include?(quest.to_h['stake'].to_s) }
  if staked.positive? && staked * 2 < quests.size
    error "Only #{staked} of #{quests.size} quests have something in the way, someone who minds or a side to take; at least half should."
  end

  people = quests.map { |quest| quest.to_h['person'] }.compact
  suspects.each_key do |who|
    held = people.count(who)
    error "#{who}: every suspect needs exactly one quest (has #{held})." unless held == 1
  end
  people.tally.each { |who, held| error "#{who}: has #{held} quests; give them one." if held > 1 && !suspects.key?(who) }
  favours = Array(data['favours']).map { |favour| favour.is_a?(Hash) ? favour : {} }
  favours.each_with_index do |favour, index|
    who = favour['person'] || "favour #{index + 1}"
    FAVOUR_FIELDS.each { |key| error "#{who}: the favour needs '#{key}'." if favour[key].to_s.strip.empty? }
    error "#{who}: only a suspect has a favour." if favour['person'] && !suspects.key?(who)
  end
  favours.map { |favour| favour['person'] }.compact.tally.each do |who, held|
    error "#{who}: has #{held} favours; one at most." if held > 1
  end
  favours.map { |favour| favour['gift'].to_s.strip.downcase }.reject(&:empty?).tally.each do |gift, held|
    error "#{gift}: the gift of #{held} favours; each favour's gift is different." if held > 1
  end
  warning "#{favours.size} favours; two or three is about right." unless FAVOURS.cover?(favours.size)
  lines = data['influence'].is_a?(Hash) ? data['influence'] : {}
  (lines.keys - suspects.keys).each { |who| error "influence: #{who} is not a suspect." }
  suspects.each_key do |who|
    %w[con rapport].each do |kind|
      warning "#{who}: no #{kind} line (influence)." if lines[who].to_h[kind].to_s.strip.empty?
    end
  end
  rewards = quests.map { |quest| quest.to_h['reward'].to_s }
  rewards.reject { |reward| reward == TOKENS }.tally.each do |tool, held|
    error "#{tool}: given by #{held} people; no reward is given by two people in one mission." if held > 1
  end
  kinds = quests.map { |quest| quest.to_h['kind'] }.compact
  kinds.tally.each { |kind, used| error "#{kind}: used by #{used} quests; use each kind at most twice." if used > 2 }
  if quests.size >= 5 && kinds.uniq.size < 4
    error "Only #{kinds.uniq.size} kinds of quest across #{quests.size} quests; use at least 4."
  end
  quests.map { |quest| quest.to_h['errand'].to_s.downcase.gsub(/[^a-z0-9]+/, ' ').strip }.reject(&:empty?)
        .tally.each { |errand, used| error "Two quests are the same errand: #{errand}." if used > 1 }
  error "#{rewards.count(TOKENS)} quests give tokens; at most 1." if rewards.count(TOKENS) > 1
  token_finds = finds.count { |find| find.to_h['reward'].to_s == TOKENS }
  error "#{token_finds} finds give tokens; at most 1." if token_finds > 1
  covered = (rewards + finds.map { |find| find.to_h['reward'].to_s }) & starting
  warning "Rewards cover #{covered.size} of the #{starting.size} starting tools; aim for most." if covered.size * 2 < starting.size

  earnable = (rewards + finds.map { |find| find.to_h['reward'].to_s }).uniq & approaches
  earn = kits.map { |role, kit| [role, earnable - Array(kit)] }.to_h
  kits.each do |role, kit|
    # Rule 4 already limits every approach; this names the quest if that rule is ever relaxed for a mission.
    earn[role].each do |extra|
      (everyone | Array(kit) | [extra]).each do |id|
        error "#{role} with #{extra} from a quest: #{id} alone settles every suspect." if decided.([id]).size == count
      end
    end
  end
end

# Optional features: map (references/features.md ids): used, planned, or the reason it's left out.
if data.key?('features')
  register = File.read(File.expand_path('../references/features.md', __dir__))
  known = register.scan(/^(?:### |\| )([A-Z]\d+b?)\b/).flatten.uniq
  map = data['features'].is_a?(Hash) ? data['features'] : {}
  error 'features must be a map of feature id to used, planned or a reason.' unless data['features'].is_a?(Hash)
  map.each do |id, value|
    error "features: unknown id #{id} (see references/features.md)." unless known.include?(id.to_s)
    error "features / #{id}: say used, planned, or why it's left out." if value.to_s.strip.empty?
  end
  missing = known - map.keys.map(&:to_s)
  warning "features: not yet covered: #{missing.join(', ')}." if missing.any?
end

width = approaches.map(&:size).max
puts "#{data['mission']}: #{count} suspects, #{approaches.size} approaches"
puts format("%-#{width}s  %-10s  %s", 'approach', 'works on', 'alone, decides')
approaches.sort_by { |id| -decided.([id]).size }.each do |id|
  hits = suspects.keys.count { |who| works.(who, id) }
  puts format("%-#{width}s  %-10s  %s", id, "#{hits} of #{count}", "#{decided.([id]).size} of #{count}")
end
if earn
  role_width = [kits.keys.map(&:size).max.to_i, 4].max
  puts
  puts format("%-#{role_width}s  %-20s  %s", 'role', 'tools at the start', 'tools it can earn')
  kits.each do |role, kit|
    puts format("%-#{role_width}s  %-20s  %s", role, Array(kit).join(', '), earn[role].empty? ? '-' : earn[role].join(', '))
  end
end
@warnings.each { |line| puts "WARN   #{line}" }
@errors.each { |line| puts "ERROR  #{line}" }
puts "#{@errors.size} errors, #{@warnings.size} warnings"
exit(@errors.empty? ? 0 : 1)
