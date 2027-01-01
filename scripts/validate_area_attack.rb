# frozen_string_literal: true

require_relative 'server_owned_globals'
require_relative 'validate_network_ops' # network_ops_credit_globals

# EP3 (lodge d20; plan G21; review EP3_R1 M3): checks on behavior.hostile.areaAttack, the opt-in
# telegraphed area attack (public/break_escape/js/systems/npc-area-attack.js). The schema
# (scenario-schema.json) already gives the ranges and unknown keys; this adds what it cannot say:
#
#   AA1 error    blockedBy names no declared global (scenario globalVariables or importGlobals).
#   AA2 error    blockedBy names a global the client cannot write (imported, worn, a creditOnPass
#                credit, a deduction case's server-written global, se_captures): the client's clear
#                is dropped, so after a reload the ward would block every wave.
#   AA3 warning  areaAttack on an NPC with no hostile object, or on a koImmune NPC (nobody can stop it).
#   AA4 warning  windUpMs (or windupMs) below the fair minimum for its radius: the game raises it.
#   AA5 warning  the ring is about as wide as the room's free floor (radius above half the shorter
#                interior side, less half a tile), so there may be no outside to step into.
#   AA6 warning  cracks on a tell other than "stomp": the game ignores it.
#   AA7 warning  cracks names an image not under public/break_escape/assets/ (repo_root only): the
#                landing skips it, so the stomp leaves no cracks.
#   AA8 error    restMs is not a number from 0 to 3000.
#
# Mirrors npc-area-attack.js minimumWindUpMs: radius * 32 / 150 * 1000 + 500, rounded up.
module ValidateAreaAttack
  TILE = 32
  PLAYER_SPEED = 150
  REACTION_MS = 500
  # Mirrors AREA_ATTACK_LIMITS.cooldownMs in npc-area-attack.js (6000 is the floor)
  AREA_LIMITS_COOLDOWN = [6000, 60_000].freeze

  def self.minimum_wind_up_ms(radius)
    ((radius * TILE / PLAYER_SPEED.to_f) * 1000 + REACTION_MS).ceil
  end

  # Globals a client sync cannot write, by kind for the message. The union is the shared
  # scenario_server_owned_globals (scripts/server_owned_globals.rb); anything it holds that no named
  # kind explains (doom, lure, se_captures) is listed as 'server-owned'.
  def self.read_only_globals(json)
    worn = defined?(BreakEscape::WearableModel) ? BreakEscape::WearableModel.worn_globals(json).map(&:to_s) : []
    worn += %w[pp_disguise] unless worn.empty? # Game#wearable_read_only_globals
    imported = Array(json['importGlobals']).filter_map { |e| carry_over_import_name(e) }
    credit = network_ops_credit_globals(json)
    ded = ValidateSocial::Deduction.server_owned_names(json).first
    rest = scenario_server_owned_globals(json).to_a - worn - imported - credit - ded
    { imported: imported, worn: worn, credit: credit, deduction: ded, server: rest }
  end

  # repo_root: for the room-fit check (AA5); nil skips it.
  def self.check(json, repo_root = nil)
    issues = []
    rooms = json.is_a?(Hash) ? json['rooms'] : nil
    return issues unless rooms.is_a?(Hash)

    declared = json['globalVariables'].is_a?(Hash) ? json['globalVariables'].keys.map(&:to_s) : []
    declared += Array(json['importGlobals']).filter_map { |e| carry_over_import_name(e) }
    read_only = nil
    type_map = nil
    dims_cache = {}

    rooms.each do |room_id, room|
      next unless room.is_a?(Hash)

      Array(room['npcs']).each_with_index do |npc, i|
        next unless npc.is_a?(Hash) && npc['behavior'].is_a?(Hash)

        hostile = npc['behavior']['hostile']
        area = hostile.is_a?(Hash) ? hostile['areaAttack'] : nil
        next unless area.is_a?(Hash)

        at = "rooms/#{room_id}/npcs[#{i}](#{npc['id']})/behavior/hostile/areaAttack"
        if npc['koImmune'] == true
          issues << "⚠️ WARNING: '#{at}' is on a koImmune NPC: nobody can stop its waves. [AA3]"
        end

        ward = area['blockedBy']
        if ward.is_a?(String) && !ward.strip.empty?
          name = ward.strip
          if !declared.include?(name)
            issues << "❌ ERROR: '#{at}/blockedBy' names '#{name}', which is not a declared global. " \
                      "Declare it in globalVariables (false), and set it true where the ward is earned. [AA1]"
          else
            read_only ||= read_only_globals(json)
            kind = read_only.find { |_, names| names.include?(name) }&.first
            if kind
              issues << "❌ ERROR: '#{at}/blockedBy' names '#{name}', a #{kind} global the client cannot write: " \
                        "the ward's clear would be dropped and it would block every wave after a reload. " \
                        "Use a scenario global of its own. [AA2]"
            end
          end
        end

        radius = area['radius']
        wind = area['windUpMs'] || area['windupMs']
        if radius.is_a?(Numeric) && radius.positive? && wind.is_a?(Numeric)
          floor = minimum_wind_up_ms([[radius, 1].max, 6].min)
          if wind < floor
            issues << "⚠️ WARNING: '#{at}' windUpMs #{wind} is shorter than the #{floor} ms it takes to walk out of " \
                      "a #{radius}-tile ring and react; the game raises it to #{floor}. [AA4]"
          end
        end

        rest = area['restMs']
        if area.key?('restMs') && !(rest.is_a?(Numeric) && rest.between?(0, 3000))
          issues << "❌ ERROR: '#{at}/restMs' must be a number from 0 to 3000: it is how long, in milliseconds, " \
                    'the NPC stands still after the attack lands. [AA8]'
        end

        cracks = area['cracks']
        if cracks.is_a?(String) && !cracks.strip.empty?
          if area['tell'] != 'stomp'
            issues << "⚠️ WARNING: '#{at}/cracks' is set but tell is not \"stomp\": the game ignores it. [AA6]"
          elsif repo_root && !File.file?(File.join(repo_root, 'public/break_escape/assets', cracks.strip))
            issues << "⚠️ WARNING: '#{at}/cracks' names '#{cracks.strip}', which is not under " \
                      'public/break_escape/assets/: the stomp lands with no cracks until the image is added. [AA7]'
          end
        end

        next unless repo_root && radius.is_a?(Numeric) && room['type'] && defined?(geom_room_dimensions)

        type_map ||= geom_type_to_tilemap(repo_root)
        dims = geom_room_dimensions(room['type'], type_map, repo_root, dims_cache)
        next unless dims

        inner_w = dims[:w_tiles] - 2
        inner_h = dims[:h_tiles] - GEOM_VISUAL_TOP - 1
        fit = ([inner_w, inner_h].min / 2.0) - 0.5
        next unless radius > fit

        issues << "⚠️ WARNING: '#{at}' radius #{radius} tiles is wider than room '#{room_id}' " \
                  "(#{room['type']}, about #{inner_w}x#{inner_h} free tiles) allows: at most #{fit} " \
                  "so a player can step out of the ring. [AA5]"
      end
    end
    issues
  end
end
