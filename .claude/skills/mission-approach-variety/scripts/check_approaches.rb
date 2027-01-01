#!/usr/bin/env ruby
# frozen_string_literal: true

# Checks an approaches.yml table against the rules in SKILL.md. It reads only that file, never a mission.
# Usage: ruby check_approaches.rb <approaches.yml>      Exit 1 when there is an error.
require 'yaml'
require 'set'

RESULTS = %w[yes part no].freeze
NOTES = %w[careless careful].freeze
KINDS = {
  'people' => %w[talk errand phish qr call], 'open sources' => %w[osint],
  'physical' => %w[locks pin prints], 'wireless' => %w[rfid bluetooth rogue_wifi],
  'computers' => %w[keylogger written crack hack plant logs]
}.flat_map { |kind, ids| ids.map { |id| [id, kind] } }.to_h.freeze
GUILT = /\b(guilty|guilt|cultist|culprit|innocent)\b/i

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
  warning "#{id}: works on everyone." if hits == count && id != 'talk'
  error 'talk: alone, it is enough to decide about someone.' if id == 'talk' && solved.positive?
  error "#{id}: alone, it decides #{solved} of #{count}; at least 2 must stay undecided." if solved > count - 2
end

suspects.keys.group_by { |who| approaches.map { |id| works.(who, id) } }.each_value do |same|
  warning "#{same.join(' and ')}: the same approaches work on them." if same.size > 1
end

kits.each do |role, kit|
  left = suspects.keys - decided.(everyone | Array(kit))
  error "#{role}: can't decide about #{left.join(', ')} with the starting kit and what everyone has." if left.any?
end
left = suspects.keys - decided.(everyone)
warning "Without any special kit, these can't be decided: #{left.join(', ')}." if left.any?

width = approaches.map(&:size).max
puts "#{data['mission']}: #{count} suspects, #{approaches.size} approaches"
puts format("%-#{width}s  %-10s  %s", 'approach', 'works on', 'alone, decides')
approaches.sort_by { |id| -decided.([id]).size }.each do |id|
  hits = suspects.keys.count { |who| works.(who, id) }
  puts format("%-#{width}s  %-10s  %s", id, "#{hits} of #{count}", "#{decided.([id]).size} of #{count}")
end
@warnings.each { |line| puts "WARN   #{line}" }
@errors.each { |line| puts "ERROR  #{line}" }
puts "#{@errors.size} errors, #{@warnings.size} warnings"
exit(@errors.empty? ? 0 : 1)
