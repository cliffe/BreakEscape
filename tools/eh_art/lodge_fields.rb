# Renders scenarios/eh_lodge/scenario.json.erb IN MEMORY (srand(1), plain ruby, no gems) and prints ONLY the
# layout fields the art tooling needs, as JSON on stdout: startRoom, startPosition, top-level lighting, and per
# room: type, connections, lighting, doorStyle (if any), objects and npcs as id/type/name/position/sprite.
# It never prints contents, observations, ink, globals, locks, requirements or any other field, and it never
# writes a file. Usage: /usr/bin/ruby -rerb tools/eh_art/lodge_fields.rb <scenario.json.erb> [--sea-hold=false]
require 'erb'
require 'json'

path = ARGV[0] or abort('usage: lodge_fields.rb <scenario.json.erb> [--sea-hold=false]')
src = File.read(path)
src = src.sub('<% fb_sea_hold = true %>', '<% fb_sea_hold = false %>') if ARGV.include?('--sea-hold=false')
srand(1)
sc = JSON.parse(ERB.new(src).result(binding))

# A lighting variant's `condition` is code; the art tooling never needs it, so it is dropped here.
def strip_conditions(lighting)
  return lighting unless lighting.is_a?(Hash) && lighting['variants'].is_a?(Array)
  lighting.merge('variants' => lighting['variants'].map { |v| v.reject { |k, _| k == 'condition' } })
end

rooms = {}
sc['rooms'].each do |rid, r|
  rooms[rid] = {
    'type' => r['type'],
    'connections' => r['connections'],
    'lighting' => strip_conditions(r['lighting']),
    'doorStyle' => r['doorStyle'],
    'objects' => (r['objects'] || []).map { |o| { 'id' => o['id'], 'type' => o['type'], 'name' => o['name'], 'position' => o['position'], 'sprite' => o['sprite'] } },
    'npcs' => (r['npcs'] || []).select { |n| n['position'] }.map { |n| { 'id' => n['id'], 'name' => n['displayName'], 'npcType' => n['npcType'], 'position' => n['position'], 'sprite' => n['spriteSheet'] } }
  }.compact
end
puts JSON.generate('startRoom' => sc['startRoom'], 'startPosition' => sc['startPosition'], 'lighting' => sc['lighting'], 'colorGrade' => sc['colorGrade'], 'rooms' => rooms)
