#!/usr/bin/env ruby
# frozen_string_literal: true

# Prints the scenario snippets for one snuffable candle (systems/candle-snuff.js):
#   1. the scenario object (type, position, snuffable, spriteVariants with the engine's `value` key);
#   2. the id-keyed list for the room's base lighting.emitters (snuffed entry first, then the lit pool).
#
#   ruby tools/candle_snuff_snippets.rb <id> <room> [--sprite stand|cluster|candelabra] [--x 6] [--y 4]
#                                       [--intensity 0.75] [--relight tap|never] [--no-respawn] [--name Candle]
#
# The emitter list goes in the room's BASE lighting.emitters, not in a variant: room variants merge emitters by key,
# so it survives them unless a variant names the same id (the validator warns if one does without the snuffed entry).
# LIT_INTENSITY 0.75 is the stamp worked out for the lit undercroft (17% crop drop against ambient alone). It is
# marginal (about 11%) where a candle's pool overlaps one of the room's warm `lights`, so place candles clear of them.
# If a browser check shows a drop under 10%, pass --intensity 0.9.
require 'json'
require 'optparse'

LIT_INTENSITY = 0.75
SPRITES = {
  'stand' => 'spooky-candles-eh_lodge_stand',
  'cluster' => 'spooky-candles-eh_lodge_cluster',
  'candelabra' => 'spooky-candles-eh_lodge_candelabra'
}.freeze
# The lit pool: the room's existing candle look, retuned so the pool reads (PLAN_V2 slice C)
LIT_ENTRY = { 'color' => '#ffb066', 'radius' => 40, 'effect' => 'fire', 'flames' => 4, 'floorTint' => 0.15, 'offsetY' => -4 }.freeze

def candle_object(id, opts)
  key = SPRITES.fetch(opts[:sprite])
  snuffable = { 'by' => 'hostile', 'relight' => opts[:relight] }
  snuffable['relightOnRespawn'] = false unless opts[:respawn]
  {
    'type' => key, 'id' => id, 'name' => opts[:name], 'takeable' => false,
    'position' => { 'x' => opts[:x], 'y' => opts[:y] },
    'snuffable' => snuffable,
    'spriteVariants' => [{ 'condition' => "globalVars.#{id}_snuffed", 'value' => "#{key}_out" }]
  }
end

def emitter_list(id, opts)
  [
    { 'condition' => "globalVars.#{id}_snuffed", 'intensity' => 0 },
    LIT_ENTRY.merge('intensity' => opts[:intensity])
  ]
end

def parse(argv)
  opts = { sprite: 'stand', x: 0, y: 0, intensity: LIT_INTENSITY, relight: 'tap', respawn: true, name: 'Candle' }
  OptionParser.new do |o|
    o.banner = 'Usage: candle_snuff_snippets.rb <id> <room> [options]'
    o.on('--sprite NAME', SPRITES.keys) { |v| opts[:sprite] = v }
    o.on('--x N', Float) { |v| opts[:x] = v == v.to_i ? v.to_i : v }
    o.on('--y N', Float) { |v| opts[:y] = v == v.to_i ? v.to_i : v }
    o.on('--intensity N', Float) { |v| opts[:intensity] = v }
    o.on('--relight MODE', %w[tap never]) { |v| opts[:relight] = v }
    o.on('--no-respawn', 'keep the candle out after a respawn') { opts[:respawn] = false }
    o.on('--name NAME') { |v| opts[:name] = v }
  end.parse!(argv)
  abort 'Usage: candle_snuff_snippets.rb <id> <room> [options]' unless argv.size == 2
  [argv[0], argv[1], opts]
end

if $PROGRAM_NAME == __FILE__
  id, room, opts = parse(ARGV.dup)
  puts "// 1. rooms.#{room}.objects[]"
  puts JSON.pretty_generate(candle_object(id, opts))
  puts
  puts "// 2. rooms.#{room}.lighting.emitters (the base block, not a variant)"
  puts JSON.pretty_generate({ id => emitter_list(id, opts) })
  puts
  puts '// 3. top level propAnimations, once per scenario (the lit candle flickers; the _out sprite holds still)'
  puts JSON.pretty_generate({ 'propAnimations' => { SPRITES.fetch(opts[:sprite]) => { 'fps' => 4 } } })
  puts
  puts "// Keep the candle's pool clear of the room's warm `lights` entries: the #{opts[:intensity]} stamp reads about"
  puts '// 17% against ambient alone, about 11% where it overlaps a 0.4 warm light.'
end
