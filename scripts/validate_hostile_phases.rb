# frozen_string_literal: true

require_relative 'validate_area_attack'

# Combat slice 7 (Dagon): checks on behavior.hostile.phases, byDifficulty, bossBar, keepDamageOnRespawn and
# keptDamageLine (public/break_escape/js/systems/hostile-phases.js). The schema gives the shapes; this adds the
# rules it cannot say:
#
#   HP1 error    phases is not an array of at most 3 entries, or an entry has no atHPFraction strictly between
#                0 and 1 and below the entry before it.
#   HP2 error    a phase set or byDifficulty entry names a key outside the whitelist (rings, radius and blockedBy
#                of the ring cannot be patched), or a value out of range.
#   HP3 error    byDifficulty names attackDamage (the dial already scales melee) or a difficulty other than
#                story, standard or hard.
#   HP4 error    an areaAttack patch has no base areaAttack to patch, or the merged ring (base, each phase in turn,
#                byDifficulty, and both together) is outside the area attack ranges: cooldownMs under 6000, damage
#                or windUpMs out of range, or windUpMs under the fair minimum for the radius.
#   HP5 error    an NPC has statsWhen rows naming attackDamage or attackCooldown and a phase or byDifficulty entry
#                naming the same key (a matched statsWhen row would win and hide it).
#   HP6 warning  startHP / maxHP is below the first atHPFraction: the NPC would open in phase 2.
#   HP7 error    bossBar is not true, false or a non-empty string; keepDamageOnRespawn is not a boolean;
#                keptDamageLine is not a string of at most 120 characters.
#   HP8 error    keepHostileOnRespawn is not a boolean; warning: true without leash: true, or on a koImmune NPC.
#   HP9 error    revealGraceMs is not an integer from 0 to 5000 (ms the NPC holds its first swing after it turns).
#   HP10 error   roomTether is not "stay" or "follow"; fightTip is not a non-empty string of at most 160 characters.
#        warning roomTether "stay" with chaseAcrossRooms: true (stay wins: it never leaves its room).
#   HP11 error   followsBoss is not the id of another NPC in the scenario; warning: without roomTether "follow".
module ValidateHostilePhases
  PHASE_KEYS = %w[fightStyle poise staggerMs guardReactivity guardBreakAt attackDamage attackCooldown windupScale
                  recoveryMs openAfterSwingMs tint areaAttack].freeze
  DIFFICULTY_KEYS = (PHASE_KEYS - ['attackDamage']).freeze
  DIFFICULTIES = %w[story standard hard].freeze
  AREA_PATCH_KEYS = %w[cooldownMs damage windUpMs].freeze
  STYLES = %w[brawler guarded slugger cower].freeze
  RANGES = {
    'poise' => [0, 200], 'staggerMs' => [200, 2000], 'guardReactivity' => [0, 1], 'guardBreakAt' => [20, 400],
    'windupScale' => [0.5, 1.5], 'recoveryMs' => [300, 3000], 'openAfterSwingMs' => [0, 2000]
  }.freeze
  MAX_PHASES = 3
  MAX_LINE = 120
  MAX_REVEAL_GRACE_MS = 5000
  ROOM_TETHERS = %w[stay follow].freeze
  MAX_TIP = 160

  def self.number?(v)
    v.is_a?(Numeric) && v.to_f.finite?
  end

  def self.check(json)
    issues = []
    rooms = json.is_a?(Hash) ? json['rooms'] : nil
    return issues unless rooms.is_a?(Hash)

    npc_ids = rooms.values.flat_map { |r| r.is_a?(Hash) ? Array(r['npcs']).filter_map { |n| n['id'] if n.is_a?(Hash) } : [] }
    rooms.each do |room_id, room|
      next unless room.is_a?(Hash)

      Array(room['npcs']).each_with_index do |npc, i|
        next unless npc.is_a?(Hash) && npc['behavior'].is_a?(Hash) && npc['behavior']['hostile'].is_a?(Hash)

        at = "rooms/#{room_id}/npcs[#{i}](#{npc['id']})/behavior/hostile"
        check_hostile(npc['behavior']['hostile'], at, issues, npc)
        check_follows_boss(npc['behavior']['hostile'], at, issues, npc, npc_ids)
      end
    end
    issues
  end

  def self.check_hostile(hostile, at, issues, npc = nil)
    check_plain_keys(hostile, at, issues)
    check_keep_hostile(hostile, at, issues, npc)
    check_reveal_grace(hostile, at, issues)
    check_tether_and_tip(hostile, at, issues)
    phases = hostile['phases']
    diff = hostile['byDifficulty']
    return if phases.nil? && diff.nil?

    entries = phases.nil? ? [] : check_phases(phases, at, issues)
    patches = diff.nil? ? {} : check_by_difficulty(diff, at, issues)
    check_merged_rings(hostile, entries, patches, at, issues)
    check_stats_when(hostile, entries, patches, at, issues)
    check_start_hp(hostile, entries, at, issues)
  end

  # keepHostileOnRespawn (KO respawn beside the fight): the NPC stays hostile after the player's Respawn.
  def self.check_keep_hostile(hostile, at, issues, npc)
    return unless hostile.key?('keepHostileOnRespawn')

    v = hostile['keepHostileOnRespawn']
    unless [true, false].include?(v)
      issues << "❌ ERROR: '#{at}/keepHostileOnRespawn' must be true or false (got #{v.inspect}). [HP8]"
      return
    end
    return unless v

    if hostile['leash'] != true
      issues << "⚠️ WARNING: '#{at}/keepHostileOnRespawn' is true without leash: true; an unleashed hostile follows the player " \
                "into the room they wake in. [HP8]"
    end
    return unless npc.is_a?(Hash) && npc['koImmune'] == true

    issues << "⚠️ WARNING: '#{at}/keepHostileOnRespawn' is true on a koImmune NPC; it can never be beaten, so it may block " \
              "the way for good. [HP8]"
  end

  # revealGraceMs (npc-combat.js inRevealGrace): no swing for that long after the NPC turns hostile or is revealed.
  def self.check_reveal_grace(hostile, at, issues)
    return unless hostile.key?('revealGraceMs')

    v = hostile['revealGraceMs']
    return if v.is_a?(Integer) && v.between?(0, MAX_REVEAL_GRACE_MS)

    issues << "❌ ERROR: '#{at}/revealGraceMs' must be a whole number of ms from 0 to #{MAX_REVEAL_GRACE_MS} " \
              "(got #{v.inspect}). [HP9]"
  end

  # followsBoss: the NPC a "follow" NPC fights beside; its KO calms the follower.
  def self.check_follows_boss(hostile, at, issues, npc, npc_ids)
    return unless hostile.key?('followsBoss')

    v = hostile['followsBoss']
    unless v.is_a?(String) && v != npc['id'] && npc_ids.include?(v)
      issues << "❌ ERROR: '#{at}/followsBoss' must be the id of another NPC in the scenario (got #{v.inspect[0, 40]}). [HP11]"
      return
    end
    return if hostile['roomTether'] == 'follow'

    issues << "⚠️ WARNING: '#{at}/followsBoss' does nothing without roomTether \"follow\". [HP11]"
  end

  # roomTether and fightTip (npc-chase-leash.js): owner playtest 29 Dec points 30 and 31.
  def self.check_tether_and_tip(hostile, at, issues)
    if hostile.key?('roomTether')
      v = hostile['roomTether']
      if !ROOM_TETHERS.include?(v)
        issues << "❌ ERROR: '#{at}/roomTether' must be \"stay\" or \"follow\" (got #{v.inspect}). [HP10]"
      elsif v == 'stay' && hostile['chaseAcrossRooms'] == true
        issues << "⚠️ WARNING: '#{at}' has roomTether \"stay\" and chaseAcrossRooms: true; stay wins and it never leaves " \
                  'its room. [HP10]'
      end
    end
    return unless hostile.key?('fightTip')

    v = hostile['fightTip']
    return if v.is_a?(String) && !v.strip.empty? && v.strip.length <= MAX_TIP

    issues << "❌ ERROR: '#{at}/fightTip' must be a non-empty string of at most #{MAX_TIP} characters " \
              "(got #{v.inspect[0, 40]}). [HP10]"
  end

  def self.check_plain_keys(hostile, at, issues)
    if hostile.key?('bossBar')
      v = hostile['bossBar']
      ok = [true, false].include?(v) || (v.is_a?(String) && !v.strip.empty?)
      issues << "❌ ERROR: '#{at}/bossBar' must be true, false or a non-empty title string (got #{v.inspect}). [HP7]" unless ok
    end
    if hostile.key?('keepDamageOnRespawn') && ![true, false].include?(hostile['keepDamageOnRespawn'])
      issues << "❌ ERROR: '#{at}/keepDamageOnRespawn' must be true or false (got #{hostile['keepDamageOnRespawn'].inspect}). [HP7]"
    end
    return unless hostile.key?('keptDamageLine')

    v = hostile['keptDamageLine']
    return if v.is_a?(String) && v.length <= MAX_LINE

    issues << "❌ ERROR: '#{at}/keptDamageLine' must be a string of at most #{MAX_LINE} characters (got #{v.inspect[0, 40]}). [HP7]"
  end

  # Returns the valid entries [{ fraction:, set: }] in order
  def self.check_phases(phases, at, issues)
    unless phases.is_a?(Array)
      issues << "❌ ERROR: '#{at}/phases' must be an array (got #{phases.class}). [HP1]"
      return []
    end
    issues << "❌ ERROR: '#{at}/phases' has #{phases.length} entries; at most #{MAX_PHASES}. [HP1]" if phases.length > MAX_PHASES
    last = 1.0
    out = []
    phases.each_with_index do |entry, k|
      where = "#{at}/phases[#{k}]"
      unless entry.is_a?(Hash)
        issues << "❌ ERROR: '#{where}' must be an object with atHPFraction and set. [HP1]"
        next
      end
      f = entry['atHPFraction']
      if !number?(f) || f <= 0 || f >= 1
        issues << "❌ ERROR: '#{where}/atHPFraction' must be a number above 0 and below 1 (got #{f.inspect}). [HP1]"
      elsif f >= last
        issues << "❌ ERROR: '#{where}/atHPFraction' (#{f}) must be lower than the entry before it (#{last}). [HP1]"
      else
        last = f
      end
      set = entry['set']
      unless set.is_a?(Hash)
        issues << "❌ ERROR: '#{where}/set' must be an object. [HP2]"
        set = {}
      end
      check_set(set, PHASE_KEYS, "#{where}/set", issues)
      out << { fraction: f, set: set }
    end
    out
  end

  # Returns { 'story' => set, ... } for the valid difficulty entries
  def self.check_by_difficulty(diff, at, issues)
    unless diff.is_a?(Hash)
      issues << "❌ ERROR: '#{at}/byDifficulty' must be an object keyed by story, standard or hard. [HP3]"
      return {}
    end
    out = {}
    diff.each do |name, set|
      where = "#{at}/byDifficulty/#{name}"
      unless DIFFICULTIES.include?(name)
        issues << "❌ ERROR: '#{where}': the difficulty must be one of #{DIFFICULTIES.join(', ')}. [HP3]"
        next
      end
      unless set.is_a?(Hash)
        issues << "❌ ERROR: '#{where}' must be an object. [HP2]"
        next
      end
      if set.key?('attackDamage')
        issues << "❌ ERROR: '#{where}/attackDamage': byDifficulty cannot name attackDamage (the fight difficulty already " \
                  'scales melee damage; naming it would scale it twice). [HP3]'
      end
      check_set(set, DIFFICULTY_KEYS, where, issues)
      out[name] = set
    end
    out
  end

  def self.check_set(set, allowed, where, issues)
    set.each do |key, v|
      next if key == 'attackDamage' && !allowed.include?(key) # reported by HP3

      unless allowed.include?(key)
        issues << "❌ ERROR: '#{where}/#{key}' is not allowed here (allowed: #{allowed.join(', ')}). [HP2]"
        next
      end
      check_value(key, v, where, issues)
    end
  end

  def self.check_value(key, v, where, issues)
    case key
    when 'fightStyle'
      issues << "❌ ERROR: '#{where}/fightStyle' must be one of #{STYLES.join(', ')}. [HP2]" unless STYLES.include?(v)
    when 'attackDamage', 'attackCooldown'
      issues << "❌ ERROR: '#{where}/#{key}' must be a number above 0. [HP2]" unless number?(v) && v.positive?
    when 'tint'
      issues << "❌ ERROR: '#{where}/tint' must be a hex colour like #7fb069. [HP2]" unless v.is_a?(String) && v.match?(/\A#\h{6}\z/)
    when 'areaAttack'
      return issues << "❌ ERROR: '#{where}/areaAttack' must be an object. [HP2]" unless v.is_a?(Hash)

      v.each_key do |k|
        next if AREA_PATCH_KEYS.include?(k)

        issues << "❌ ERROR: '#{where}/areaAttack/#{k}' cannot be patched; only #{AREA_PATCH_KEYS.join(', ')} (rings, " \
                  'radius and blockedBy stay as the base ring has them). [HP2]'
      end
    else
      lo, hi = RANGES[key]
      ok = number?(v) && v >= lo && v <= hi
      issues << "❌ ERROR: '#{where}/#{key}' must be a number from #{lo} to #{hi} (got #{v.inspect}). [HP2]" unless ok
    end
  end

  def self.patch_of(set)
    area = set.is_a?(Hash) ? set['areaAttack'] : nil
    return {} unless area.is_a?(Hash)

    area.slice(*AREA_PATCH_KEYS).select { |_, v| number?(v) }
  end

  # The merged ring after the patches in `sets`, in order
  def self.merged_ring(base, sets)
    sets.reduce(base.dup) { |ring, set| ring.merge(patch_of(set)) }
  end

  def self.check_merged_rings(hostile, entries, patches, at, issues)
    patched = entries.any? { |e| patch_of(e[:set]).any? } || patches.values.any? { |s| patch_of(s).any? }
    return unless patched

    base = hostile['areaAttack']
    unless base.is_a?(Hash)
      issues << "❌ ERROR: '#{at}' patches areaAttack in a phase or byDifficulty entry but has no areaAttack to patch. [HP4]"
      return
    end
    sets = entries.map { |e| e[:set] }
    # every cumulative phase state alone, then each with each difficulty entry on top
    states = [[]] + (1..sets.length).map { |n| sets.first(n) }
    states.each_with_index do |phase_sets, n|
      [nil, *patches.keys].each do |dial|
        chain = phase_sets + (dial ? [patches[dial]] : [])
        label = "phase #{n + 1}#{dial ? " with byDifficulty.#{dial}" : ''}"
        check_ring(merged_ring(base, chain), label, at, issues)
      end
    end
  end

  def self.check_ring(ring, label, at, issues)
    lo, hi = ValidateAreaAttack::AREA_LIMITS_COOLDOWN
    cd = ring['cooldownMs'] || 9000
    if number?(cd) && (cd < lo || cd > hi)
      issues << "❌ ERROR: '#{at}/areaAttack' at #{label}: cooldownMs #{cd} is outside #{lo} to #{hi} (6000 is the floor, engine policy). [HP4]"
    end
    dmg = ring['damage']
    if number?(dmg) && (dmg < 1 || dmg > 15)
      issues << "❌ ERROR: '#{at}/areaAttack' at #{label}: damage #{dmg} is outside 1 to 15. [HP4]"
    end
    wind = ring['windUpMs'] || ring['windupMs'] || 1500
    return unless number?(wind) && number?(ring['radius'])

    floor = [1000, ValidateAreaAttack.minimum_wind_up_ms(ring['radius'])].max
    if wind < floor || wind > 5000
      issues << "❌ ERROR: '#{at}/areaAttack' at #{label}: windUpMs #{wind} is outside #{floor} to 5000 " \
                "(the fair minimum for radius #{ring['radius']} is #{floor}). [HP4]"
    end
  end

  def self.check_stats_when(hostile, entries, patches, at, issues)
    rows = hostile['statsWhen']
    return unless rows.is_a?(Array)

    row_keys = rows.select { |r| r.is_a?(Hash) }.flat_map { |r| r.keys & %w[attackDamage attackCooldown] }.uniq
    return if row_keys.empty?

    named = entries.flat_map { |e| e[:set].keys } + patches.values.flat_map(&:keys)
    (row_keys & named).each do |key|
      issues << "❌ ERROR: '#{at}': statsWhen rows name #{key} and so does a phase or byDifficulty entry; a matched " \
                'statsWhen row wins and would hide the phase value. [HP5]'
    end
  end

  def self.check_start_hp(hostile, entries, at, issues)
    first = entries.first
    max = hostile['maxHP']
    start = hostile['startHP']
    return unless first && number?(first[:fraction]) && number?(max) && number?(start) && max.positive? && start.positive?

    return unless start.to_f / max < first[:fraction]

    issues << "⚠️ WARNING: '#{at}': startHP #{start} of maxHP #{max} is below the first phase fraction " \
              "#{first[:fraction]}, so the NPC opens in phase 2. [HP6]"
  end
end
