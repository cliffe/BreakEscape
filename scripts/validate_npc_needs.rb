# frozen_string_literal: true

# NPC needs system lints (docs/achitechture/NPC_NEEDS_SYSTEM.md section 11).
#
# Entry point: ValidateNpcNeeds.check(json) returns issue strings: "❌ ERROR ..." for
# errors, "⚠️ WARNING ..." for warnings, and "ℹ️ NPC needs ..." for the per-need
# timing report (T1 = minutes to the first beat, P = minutes between top-ups).
# A scenario with no NPC `needs`/`interests` and no `droppable` item gets no output.
require 'json'
require_relative '../lib/break_escape/access_work' unless defined?(BreakEscape::AccessWork)
require_relative '../lib/break_escape/access_identities' unless defined?(BreakEscape::AccessIdentities)
require_relative '../lib/break_escape/npc_habits' unless defined?(BreakEscape::NpcHabits)
require_relative '../lib/break_escape/server_evidence' unless defined?(BreakEscape::ServerEvidence)
require_relative 'server_owned_globals'
require_relative 'room_loader_art_sets'
require_relative 'validate_room_preload'

module ValidateNpcNeeds
  T1_WARN_MIN = 5.0

  Obj = Struct.new(:id, :room, :data, :x, :y, keyword_init: true)

  # screen_habits: { npc id => habits.screen } from the habits expansion (slice 9.1), read by
  # the autoLockSeconds rule before the authored field. Default {}: today's output.
  def self.check(json, screen_habits: {})
    return [] unless json.is_a?(Hash) && json['rooms'].is_a?(Hash)

    objs = []
    npcs = []
    json['rooms'].each do |room_id, room|
      next unless room.is_a?(Hash)

      Array(room['objects']).each { |o| collect(o, room_id, objs) }
      Array(room['npcs']).each do |n|
        next unless n.is_a?(Hash)

        npcs << [room_id, n]
        Array(n['itemsHeld']).each { |o| collect(o, room_id, objs) }
      end
    end
    Array(json['startItemsInInventory']).each { |o| collect(o, nil, objs) }

    issues = []
    objs = expand_presets(json, objs, issues)
    droppables = objs.select { |o| o.data['droppable'] == true }
    writable = Array(json.dig('writableCards', 'cards')).filter_map { |c| c.dig('item', 'id') if c.is_a?(Hash) }
    droppables.each do |o|
      magnet = o.data['affordance'].is_a?(Hash) && o.data['affordance']['magnet'].is_a?(Hash)
      issues << "⚠️ WARNING: item '#{o.id || o.data['name']}' is droppable without a needsTag — dropping it will not attract any NPC." unless o.data['needsTag'].is_a?(String) || magnet || writable.include?(o.id)
      issues << "❌ ERROR: droppable item '#{o.data['name']}' has no id; the drop is saved by id, so give it a unique one." if o.id.to_s.empty?
    end

    check_private(json, npcs, objs, issues)
    check_visuals(json, objs, issues)
    check_slots(json, objs, issues)
    check_left_behind(json, npcs, objs, issues)
    check_social(json, npcs, objs, issues)
    check_exchanges(json, npcs, issues)
    check_queues(json, npcs, objs, issues)
    check_shared(objs, npcs, issues)
    npcs.each { |room_id, npc| check_npc(json, npc, room_id, objs, issues, npcs) }
    check_swivel(npcs, issues)
    check_poses(npcs, objs, issues)
    check_lock_habits(json, npcs, objs, issues, screen_habits)
    check_seat_tap(npcs, objs, issues)
    check_off_when(json, npcs, objs, issues)
    check_print_habits(json, npcs, objs, issues)
    check_visit_commands(json, npcs, objs, issues)
    check_magnets(json, npcs, objs, issues)
    check_breakable(json, npcs, objs, issues)
    check_phones(json, npcs, objs, issues)
    check_room_tone(json, objs, issues)
    check_depart_limit(json, npcs, issues)
    check_call_away(json, npcs, objs, issues, screen_habits)
    issues
  end

  # Break and mend (NPC_NEEDS_SYSTEM 5.13): affordance.breakable. The object has an id, the engine's
  # <id>_spoiled global is declared false, there is a spoil label, menders are NPCs the needs loop
  # runs ("never" alone), seconds is 1 to 60 and each needsItem is some item in the mission.
  def self.check_breakable(json, npcs, objs, issues)
    globals = json['globalVariables'].is_a?(Hash) ? json['globalVariables'] : {}
    by_id = npcs.to_h { |room_id, n| [n['id'], [room_id, n]] }
    items = objs.flat_map { |o| [o.id, o.data['type']] }.compact.uniq
    item_ids = objs.filter_map(&:id)
    objs.each do |o|
      aff = o.data['affordance']
      next unless aff.is_a?(Hash) && aff.key?('breakable')

      b = aff['breakable']
      where = "breakable object '#{o.id || o.data['name'] || o.data['type']}'"
      unless b.is_a?(Hash)
        issues << "❌ ERROR: #{where} affordance.breakable must be an object ({ spoil, triedLine, mend })."
        next
      end
      if o.id.to_s.empty?
        issues << "❌ ERROR: #{where} has no id; its <id>_spoiled global is keyed on it."
      elsif globals["#{o.id}_spoiled"] != false
        issues << "❌ ERROR: #{where} needs '#{o.id}_spoiled' declared false in globalVariables."
      end
      spoil = b['spoil'].is_a?(Hash) ? b['spoil'] : {}
      mend = b['mend'].is_a?(Hash) ? b['mend'] : {}
      issues << "❌ ERROR: #{where} has no spoil.label; the player is offered no way to spoil it." if spoil['label'].to_s.strip.empty?
      { 'spoil' => spoil, 'mend' => mend }.each do |part, h|
        if h.key?('usesItem')
          if ![true, false].include?(h['usesItem'])
            issues << "❌ ERROR: #{where} #{part}.usesItem must be true or false."
          elsif h['usesItem'] && h['needsItem'].to_s.empty?
            issues << "❌ ERROR: #{where} #{part}.usesItem has no #{part}.needsItem to use up."
          end
        end
        want = h['needsItem']
        if h['usesItem'] == true && !want.to_s.empty? && items.include?(want) && !item_ids.include?(want)
          issues << "❌ ERROR: #{where} #{part}.usesItem needs #{part}.needsItem to be one item's id; '#{want}' is a type."
        end
        next if want.nil? || items.include?(want)

        issues << "❌ ERROR: #{where} #{part}.needsItem '#{want}' matches no item id or type in this scenario."
      end
      if mend.key?('seconds') && !(mend['seconds'].is_a?(Numeric) && mend['seconds'].between?(1, 60))
        issues << "❌ ERROR: #{where} mend.seconds must be a number from 1 to 60."
      end
      check_menders(json, where, o, mend, by_id, objs, issues)
    end
  end

  def self.check_menders(json, where, obj, mend, by_id, objs, issues)
    who = list(mend['by'])
    if (who - %w[never]).empty?
      issues << "⚠️ WARNING: #{where} has nobody in mend.by, so once spoiled it stays spoiled for the rest of the mission."
    end
    if who.include?('never') && who.length > 1
      issues << "❌ ERROR: #{where} mend.by 'never' cannot be mixed with other menders."
    end
    if who.include?('player') && mend['label'].to_s.strip.empty?
      issues << "⚠️ WARNING: #{where} mend.by includes 'player' but has no mend.label; the player is offered no way to mend it."
    end
    (who - %w[player never]).each do |id|
      npc_room, npc = by_id[id]
      if npc.nil?
        issues << "❌ ERROR: #{where} mend.by names unknown NPC '#{id}'."
      elsif npc['npcType'] == 'phone' || !(npc['needs'].is_a?(Hash) || npc['interests'].is_a?(Hash))
        issues << "❌ ERROR: #{where} mend.by '#{id}' is not a room NPC with needs or interests, so is never sent."
      else
        home = npc['needsHome']
        home_obj = objs.find { |x| x.id == home }
        home_room = (home.is_a?(Hash) ? home['room'] : home_obj&.room) || npc_room
        rule = leash_rule(json, npc, obj.room, home_room)
        issues << "⚠️ WARNING: #{where} mend.by '#{id}': room '#{obj.room}' is #{rule} for this NPC, so they are never sent there." if rule
      end
    end
  end

  # ── room tone (slice 20, OFFICE_LIFE_PLAN 12.6) ─────────────────────────────
  # roomTone a boolean; roomToneTypes values are profiles in js/data/room-tones.json; with roomTone,
  # at least one room resolves to a profile; profile sounds not loaded are info (no bed until a file
  # is approved); an authored ambientSound not loaded is a warning in every scenario (without
  # roomTone it fades the current loop out; with it, it is skipped as no bed).
  ROOM_TONES_FILE = File.expand_path('../public/break_escape/js/data/room-tones.json', __dir__)

  def self.room_tone_table
    @room_tone_table ||= File.file?(ROOM_TONES_FILE) ? JSON.parse(File.read(ROOM_TONES_FILE)) : {}
  end

  def self.room_tone_profile(json, type, table = room_tone_table)
    return nil unless type.is_a?(String)

    map = json['roomToneTypes']
    return (table.dig('profiles', map[type]) ? map[type] : nil) if map.is_a?(Hash) && map[type].is_a?(String)

    table.dig('types', type)
  end

  def self.check_room_tone(json, objs, issues)
    rooms = json['rooms']
    rooms.each do |room_id, room|
      next unless room.is_a?(Hash) && room['ambientSound'].is_a?(String) && !loaded_sounds.empty?
      next if loaded_sounds.include?(room['ambientSound'])

      issues << "⚠️ WARNING: room '#{room_id}' ambientSound '#{room['ambientSound']}' is not a sound the game loads (sound-manager.js): without roomTone it fades the ambient loop out (from this room and from rooms next to it that reach it first); with roomTone it counts as no bed."
    end
    issues << '❌ ERROR: roomTone must be true or false.' if json.key?('roomTone') && ![true, false].include?(json['roomTone'])
    issues << '❌ ERROR: faintChatter must be true or false.' if json.key?('faintChatter') && ![true, false].include?(json['faintChatter'])
    table = room_tone_table
    map = json['roomToneTypes']
    if json.key?('roomToneTypes')
      if map.is_a?(Hash)
        types = rooms.values.select { |r| r.is_a?(Hash) }.map { |r| r['type'] }
        map.each do |type, prof|
          issues << "❌ ERROR: roomToneTypes '#{type}' maps to '#{prof}', which is not a room tone profile (#{(table['profiles'] || {}).keys.join(', ')})." unless prof.is_a?(String) && table.dig('profiles', prof)
          issues << "⚠️ WARNING: roomToneTypes maps '#{type}', but no room has that type." unless types.include?(type)
        end
      else
        issues << '❌ ERROR: roomToneTypes must be an object of room type to profile.'
      end
      issues << '⚠️ WARNING: roomToneTypes is set but roomTone is not true; it is ignored.' unless json['roomTone'] == true
    end
    return unless json['roomTone'] == true

    used = rooms.each_with_object({}) do |(room_id, room), h|
      prof = room.is_a?(Hash) ? room_tone_profile(json, room['type'], table) : nil
      (h[prof] ||= []) << room_id if prof
    end
    # No profile is fine only where every room has its own loaded loop (the lodge plays authored loops only)
    authored = rooms.values.all? { |r| r.is_a?(Hash) && r['ambientSound'].is_a?(String) && loaded_sounds.include?(r['ambientSound']) }
    issues << '⚠️ WARNING: roomTone is true but no room resolves to a room tone profile (by exact type or roomToneTypes); only authored ambientSound loops play.' if used.empty? && !authored
    used.each do |prof, ids|
      p = table.dig('profiles', prof) || {}
      keys = ([p['bed']] + Array(p['spots']) + (p['typing'] ? ['typing_loop'] : [])).compact
      missing = keys.reject { |k| loaded_sounds.empty? || loaded_sounds.include?(k) }
      next if missing.empty?

      issues << "ℹ️ Room tone: profile '#{prof}' (#{ids.join(', ')}) needs #{missing.join(', ')}, not loaded yet; that layer stays silent."
    end
  end

  # ── desk phones (slice 19, OFFICE_LIFE_PLAN 12.5) ──────────────────────────
  # A phone is a declared object marked deskPhone: its owner (a single NPC id) is an NPC with a needsHome object in the
  # phone's room; the phone sits within 1.5 tiles of the owner's post (the owner answers without
  # moving) and has a standing affordance (a colleague answering never takes the owner's chair), is
  # not takeable, and its own approach cell (useFrom) is to the side of the owner's chair spot.
  # phoneCalls knots are the NPC's own lines (no speaker prefix, which the engine refuses), voiced,
  # with heard_<knot> declared. Scenario-level 'phone' lines are said by every NPC: no names.
  PHONE_REACH_TILES = 1.5
  NEAR_CHAIR_TILES = 36.0 / 32
  NOTICE_RADIUS_TILES = 24   # interests.<tag>.noticeRadius default (npc-needs.js NOTICE_RADIUS_TILES)

  def self.phone_cell(obj)
    uf = obj.data['affordance'].is_a?(Hash) ? obj.data['affordance']['useFrom'] : nil
    dx = uf.is_a?(Hash) && uf['dx'].is_a?(Numeric) ? uf['dx'] : 0
    dy = uf.is_a?(Hash) && uf['dy'].is_a?(Numeric) ? uf['dy'] : 0
    [obj.x + dx, obj.y + dy]
  end

  def self.positioned?(obj)
    obj.data['position'].is_a?(Hash) && obj.data['position']['x'].is_a?(Numeric) && obj.data['position']['y'].is_a?(Numeric)
  end

  def self.check_phones(json, npcs, objs, issues)
    by_id = npcs.to_h { |r, n| [n['id'], [r, n]] }
    phones = objs.select { |o| o.data['deskPhone'] == true }
    globals = json['globalVariables'].is_a?(Hash) ? json['globalVariables'] : {}
    phones.each do |ph|
      where = "desk phone '#{ph.id}'"
      owner_id = ph.data['owner']
      if ph.id.to_s.empty?
        issues << "❌ ERROR: a desk phone (owner '#{owner_id}') has no id; desk_phone_ring:<id> rings it by id."
        next
      end
      if ph.data['takeable'] == true
        issues << "❌ ERROR: #{where} is takeable; a desk phone stays on the desk (\"takeable\": false)."
      end
      if ph.data.key?('rings') && !(ph.data['rings'].is_a?(Integer) && ph.data['rings'].between?(1, 20))
        issues << "❌ ERROR: #{where} rings must be a whole number from 1 to 20 (default 4)."
      end
      aff = ph.data['affordance']
      if !aff.is_a?(Hash)
        issues << "❌ ERROR: #{where} has no affordance: give it officeType 'desk_phone' (with \"officePresets\": true) or write out { \"useSeconds\": 0, \"capacity\": 1, \"seat\": \"stand\" }."
      elsif aff['seat'] != 'stand'
        issues << "❌ ERROR: #{where} affordance does not stand (seat '#{aff['seat']}'); a colleague answering it would sit in the owner's chair. Set \"seat\": \"stand\"."
      end
      unless owner_id.is_a?(String) && by_id[owner_id]
        issues << "❌ ERROR: #{where} owner '#{owner_id}' is not an NPC in this scenario."
        next
      end
      _r, owner = by_id[owner_id]
      home_id = owner['needsHome']
      home = home_id.is_a?(String) ? objs.find { |o| o.id == home_id } : nil
      unless home && home.room == ph.room
        issues << "❌ ERROR: #{where}: its owner '#{owner_id}' needs a needsHome object in room '#{ph.room}' (the owner answers from its post)."
        next
      end
      uf = ph.data['affordance'].is_a?(Hash) ? ph.data['affordance']['useFrom'] : nil
      unless uf.is_a?(Hash)
        issues << "⚠️ WARNING: #{where} has no affordance useFrom: a colleague answering walks to the nearest free cell, usually #{owner_id}'s chair spot. Point useFrom to the side of the desk."
        next
      end
      next unless positioned?(ph) && positioned?(home)

      hx, hy = phone_cell(home)
      d = Math.hypot(ph.x - hx, ph.y - hy)
      if d > PHONE_REACH_TILES + 1e-6
        issues << "❌ ERROR: #{where} is #{d.round(2)} tiles from #{owner_id}'s post '#{home_id}'; put it within #{PHONE_REACH_TILES} tiles so the owner can answer without moving."
      end
      px, py = phone_cell(ph)
      if Math.hypot(px - hx, py - hy) <= NEAR_CHAIR_TILES
        issues << "⚠️ WARNING: #{where}: a colleague answering would stand on #{owner_id}'s chair spot; give the phone an affordance useFrom to the side."
      end
    end

    # The answerers and the call knots
    npcs.each do |room_id, n|
      where = "NPC '#{n['id']}'"
      if n.key?('answersPhones') && ![true, false].include?(n['answersPhones'])
        issues << "❌ ERROR: #{where} answersPhones must be true or false."
      elsif n['answersPhones'] == true && phones.none? { |ph| ph.room == room_id && ph.data['owner'] != n['id'] }
        issues << "⚠️ WARNING: #{where} answersPhones, but no colleague's desk phone is in room '#{room_id}'."
      end
      next unless n.key?('phoneCalls')

      unless n['phoneCalls'].is_a?(Array)
        issues << "❌ ERROR: #{where} phoneCalls must be a list of { knot, requireGlobal }."
        next
      end
      if phones.none? { |ph| ph.data['owner'] == n['id'] } && n['answersPhones'] != true
        issues << "⚠️ WARNING: #{where} has phoneCalls but owns no desk phone and does not answer others' (answersPhones)."
      end
      issues << "⚠️ WARNING: #{where} has phoneCalls but no voice; the call shows as bubbles only." unless n['voice'].is_a?(Hash)
      n['phoneCalls'].each do |e|
        unless e.is_a?(Hash) && e['knot'].is_a?(String) && !e['knot'].empty?
          issues << "❌ ERROR: #{where} phoneCalls: each entry needs a 'knot'."
          next
        end
        k = e['knot']
        rg = e['requireGlobal']
        issues << "⚠️ WARNING: #{where} phoneCalls '#{k}' requireGlobal '#{rg}' is not declared in globalVariables." if rg.is_a?(String) && !globals.key?(rg)
        issues << "⚠️ WARNING: #{where} phoneCalls '#{k}': declare heard_#{k} (false) in globalVariables; it is set when the call has been heard." unless globals.key?("heard_#{k}")
        texts = n['storyPath'] ? ink_knot_texts(n['storyPath'], k) : nil
        if texts.nil?
          issues << "❌ ERROR: #{where} phoneCalls: knot '#{k}' is not in #{n['storyPath'] || 'a story (no storyPath)'}."
          next
        end
        issues << "❌ ERROR: #{where} phoneCalls: knot '#{k}' has no lines." if texts.empty?
        texts.each do |t|
          if /\A([^:\n]+?):\s+(\S.*)\z/m.match?(t)
            issues << "❌ ERROR: #{where} phoneCalls: knot '#{k}' line #{t.inspect} reads as a speaker prefix; a call is the NPC's own half only (the engine refuses the knot)."
          end
          issues << "❌ ERROR: #{where} phoneCalls: knot '#{k}' line #{t.inspect} has a { } variable; spoken lines must not print variables." if t.match?(/[{}]/)
        end
      end
    end

    sc = json['chatter']
    return unless sc.is_a?(Hash)

    names = npcs.flat_map { |_r, n| [n['displayName'], n['displayName'].to_s.split.first].compact }.reject(&:empty?).uniq
    %w[phone phone_message].each do |topic|
      pool_lines(sc[topic]).each do |line|
        next unless line.is_a?(String)

        hit = names.find { |nm| line.match?(/\b#{Regexp.escape(nm)}\b/i) }
        issues << "⚠️ WARNING: scenario chatter '#{topic}' line #{line.inspect} names #{hit}; scenario-level lines are said by every NPC, so put it on that NPC's own pool." if hit
      end
    end
  end

  # ── call away (systems/call-away.js) ───────────────────────────────────────
  # A person with needs.called_away is sent to a place at most one door from their desk when a
  # mission emits call_away:<id>. These catch a person who would silently never go, or a player who
  # would never be told. check_npc already errors when no object satisfies the need or every one is
  # closed to them, and check_known_rooms holds the rules for a listed room.
  CALL_NEED = 'called_away'
  CALL_STAY_SECONDS = (60..90).freeze

  def self.check_call_away(json, npcs, objs, issues, screen_habits = {})
    stays = [] # [seconds, npc id]
    walks = {} # npc id => rooms they can be sent to
    npcs.each do |npc_room, npc|
      needs = npc['needs']
      next unless needs.is_a?(Hash) && needs.key?(CALL_NEED)

      where = "NPC '#{npc['id']}'"
      check_call_need(where, needs[CALL_NEED], issues)
      if npc['needsHome'].nil?
        issues << "❌ ERROR: #{where} has needs.called_away but no needsHome, so is never sent; add needsHome (their desk)."
      else
        check_call_sources(json, npc, npc_room, objs, issues, npcs, walks).each { |sec| stays << [sec, npc['id']] }
      end
      check_call_screen(json, npc, objs, issues, screen_habits)
      lead = npc.dig('awayTiming', 'warnLeadSeconds') if npc['awayTiming'].is_a?(Hash)
      unless lead.is_a?(Numeric) && lead.positive?
        issues << "⚠️ WARNING: #{where} can be called away but has no awayTiming.warnLeadSeconds, so the player gets no warning of their return; set it (10 is usual)."
      end
      check_call_lines(json, npc, issues)
    end
    check_call_magnets(objs, stays, issues)
    check_call_shared_asks(json, walks, issues)
  end

  # An emailed ask names one place, so one marked template should send its targets to one room.
  def self.check_call_shared_asks(json, walks, issues)
    social = json['social']
    return unless social.is_a?(Hash) && social['templates'].is_a?(Hash)

    targets = list(social['phishTargets']).grep(Hash)
    social['templates'].each do |id, tpl|
      next unless tpl.is_a?(Hash) && tpl['callAway'] == true

      offered = targets.select { |t| list(t.dig('templateSets', 'ask')).include?(id) && !walks.fetch(t['inRoom'], []).empty? }
      next if offered.map { |t| walks[t['inRoom']].sort }.uniq.size < 2

      said = offered.map { |t| "#{t['id']} to #{walks[t['inRoom']].join('/')}" }.join(', ')
      issues << "⚠️ WARNING: callAway template '#{id}' is shared by targets who walk to different rooms (#{said}); give each room its own ask."
    end
  end

  # The need must sit full until the module empties it.
  def self.check_call_need(where, need, issues)
    return unless need.is_a?(Hash)
    return if need['decayPerMin'] == 0.01 && need['urgentAt'] == 50 &&
              need.fetch('initial', 100) == 100 && need.fetch('jitterPct', 0).to_f.zero?

    issues << "⚠️ WARNING: #{where} need 'called_away' should be decayPerMin 0.01, urgentAt 50, initial 100 (or absent) and jitterPct 0 (or absent), or they wander off unasked."
  end

  # Returns the stay, in seconds, at each place this person can be sent to.
  def self.check_call_sources(json, npc, npc_room, objs, issues, npcs, walks = {})
    where = "NPC '#{npc['id']}'"
    home = npc['needsHome']
    home_room = (home.is_a?(Hash) ? home['room'] : objs.find { |o| o.id == home }&.room) || npc_room
    open = objs.select do |o|
      o.data['affordance'].is_a?(Hash) && list(o.data['affordance']['satisfies']).include?(CALL_NEED) &&
        !use_rule(json, npc, o, home_room, npcs)
    end
    return [] if open.empty? # check_npc has said so

    places = open.reject { |o| home.is_a?(String) && o.id == home }
    if places.empty?
      issues << "❌ ERROR: #{where} can only satisfy 'called_away' at their own needsHome, so never leaves; add a source away from the desk."
      return []
    end

    near = places.select { |o| o.room == home_room || connected?(json, home_room, o.room) }
    good = near.select { |o| o.room == home_room || known_for?(npc, o.room, CALL_NEED) }
    if near.empty?
      # A listed room that is not one door from the home or start room is check_known_rooms' error
      start = json['startRoom']
      said = places.all? do |o|
        known_for?(npc, o.room, CALL_NEED) && !(start.is_a?(String) && connected?(json, start, o.room))
      end
      unless said
        issues << "❌ ERROR: #{where} has no 'called_away' source in the home room '#{home_room}' or one door from it (found in #{places.map(&:room).compact.uniq.join(', ')}), so never goes; move the source next to the desk's room."
      end
    elsif good.empty?
      rooms = near.map(&:room).uniq.join(', ')
      issues << "❌ ERROR: #{where} 'called_away' source is in room '#{rooms}', which is not in needsKnownRooms for that need, so never goes; add \"needsKnownRooms\": { \"#{near.first.room}\": [\"called_away\"] }."
    end

    walks[npc['id']] = good.map(&:room).compact.uniq
    good.map do |o|
      sec = stay_seconds(o)
      unless CALL_STAY_SECONDS.cover?(sec)
        issues << "⚠️ WARNING: #{where} stays #{sec} s at '#{o.id}'; set its affordance.useSeconds to 60 to 90."
      end
      sec
    end
  end

  def self.stay_seconds(obj)
    v = obj.data.dig('affordance', 'useSeconds')
    v.is_a?(Numeric) ? v : BreakEscape::AccessWork::NEEDS_DEFAULT_USE_SECONDS
  end

  # What a leave does to one of their screens, as workstation-state.js decideLocked reads it:
  # :locks, :open, or :varies (a chance, or it depends how long the trip is).
  def self.screen_on_leave(data, habit)
    chance = data['lockChance']
    return chance >= 1 ? :locks : (chance <= 0 ? :open : :varies) if chance.is_a?(Numeric)
    return data['locksScreenOnLeave'] == false ? :open : :locks if data.key?('locksScreenOnLeave')
    return :locks unless habit.is_a?(Hash)
    return :varies if habit['lockIfAwayOverSeconds'].is_a?(Numeric)

    c = habit['lockChance']
    return :locks unless c.is_a?(Numeric) && c < 1

    c <= 0 ? :open : :varies
  end

  # An authored habits.screen wins over habits.locksScreen (NpcHabits.fill_screen_habit!).
  def self.call_screen_habit(npc, screen_habits)
    return screen_habits[npc['id']] if screen_habits.key?(npc['id'])

    h = npc['habits']
    return nil unless h.is_a?(Hash)
    return h['screen'] if h.key?('screen')

    chance = BreakEscape::NpcHabits::LOCK_CHANCES[h['locksScreen']]
    chance && { 'lockChance' => chance }
  end

  def self.check_call_screen(json, npc, objs, issues, screen_habits)
    habit = call_screen_habit(npc, screen_habits)
    objs.each do |o|
      next unless BreakEscape::AccessIdentities.workstation?(o.data) && station_owner(o.data) == npc['id']

      does = screen_on_leave(o.data, habit)
      if BreakEscape::AccessWork.policy_of(json, o.data)&.dig('autoLockMin') == 0
        if does == :open
          issues << "⚠️ WARNING: NPC '#{npc['id']}' never locks, but the policy on '#{o.id}' has autoLockMin 0, so it always locks; give the PC a policy with autoLockMin null."
        end
      elsif does == :varies
        issues << "❌ ERROR: NPC '#{npc['id']}' can be called away but the screen habit on '#{o.id}' differs from game to game; set habits.locksScreen to never or always (no lockChance between 0 and 1, no lockIfAwayOverSeconds)."
      end
    end
  end

  # Every request that ends without a trip raises one of these; something has to speak.
  def self.check_call_lines(json, npc, issues)
    patterns = []
    each_hash(json) { |h| patterns << h['eventPattern'] if h['eventPattern'].is_a?(String) }
    heard = ->(ev) { patterns.include?("#{ev}:#{npc['id']}") || patterns.include?("#{ev}:*") }
    name = npc['displayName'] || npc['id']
    unless heard.call('call_away_busy')
      issues << "❌ ERROR: NPC '#{npc['id']}' has no event mapping on call_away_busy:#{npc['id']}, so the player would hear nothing when #{name} can't go; map it to a line."
    end
    return if heard.call('call_away_silent')

    issues << "⚠️ WARNING: NPC '#{npc['id']}' has no event mapping on call_away_silent:#{npc['id']}, so a call to #{name} when knocked out or gone just goes quiet; map it to \"No answer\"."
  end

  def self.check_call_magnets(objs, stays, issues)
    shortest, npc_id = stays.min_by(&:first)
    return unless shortest

    objs.each do |o|
      next unless o.data.dig('affordance', 'magnet').is_a?(Hash)

      sec = stay_seconds(o)
      next if sec < shortest

      issues << "⚠️ WARNING: magnet '#{o.id}' holds people #{sec} s, not less than the #{shortest} s NPC '#{npc_id}' stays when called away; lower its affordance.useSeconds."
    end
  end

  # Slice 18b-i (OFFICE_LIFE_PLAN 12.4): a magnet is a droppable held item carrying
  # affordance.magnet, dropped anywhere (item-drop.js). It needs a fixed id (the servings global and
  # the decision log are keyed on it) and no needsTag (an interested NPC would carry it off); the
  # engine-owned <id>_servings global is declared at the starting count; tempt, servings and
  # perPerson are numbers in range; satisfies names a need some NPC has. A magnet as a room object
  # (the declared spot) is not built yet.
  def self.check_magnets(json, npcs, objs, issues)
    globals = json['globalVariables'].is_a?(Hash) ? json['globalVariables'] : {}
    have = npcs.flat_map { |_, n| n['needs'].is_a?(Hash) ? n['needs'].keys : [] }.uniq
    objs.each do |o|
      aff = o.data['affordance']
      next unless aff.is_a?(Hash) && aff.key?('magnet')

      m = aff['magnet']
      label = o.id || o.data['name'] || o.data['type']
      unless m.is_a?(Hash)
        issues << "❌ ERROR: item '#{label}' affordance.magnet must be an object ({ tempt, servings, perPerson })."
        next
      end
      unless o.data['droppable'] == true && o.room.nil?
        issues << "⚠️ WARNING: '#{label}' has affordance.magnet but is not a droppable item the player holds; only a dropped magnet is built (slice 18b-i), so it draws nobody."
      end
      issues << "❌ ERROR: magnet item '#{label}' has no id; its servings global and the decision log are keyed on the item's id, so give it a fixed one." if o.id.to_s.empty?
      issues << "❌ ERROR: magnet item '#{label}' has a needsTag; an NPC with that interest would pick it up and carry it off. Remove it." if o.data.key?('needsTag')
      { 'tempt' => [0, 95], 'servings' => [1, 1000], 'perPerson' => [1, 1000] }.each do |k, (lo, hi)|
        next unless m.key?(k)

        v = m[k]
        issues << "❌ ERROR: magnet '#{label}' magnet.#{k} must be a number from #{lo} to #{hi} (got #{v.inspect})." unless v.is_a?(Numeric) && v >= lo && v <= hi
      end
      servings = m['servings'].is_a?(Numeric) ? m['servings'].floor : 1
      unless o.id.to_s.empty?
        key = "#{o.id}_servings"
        if !globals.key?(key)
          issues << "❌ ERROR: magnet '#{o.id}' needs '#{key}' declared in globalVariables at #{servings} (the engine saves the servings left there, so a reload keeps a half-eaten one)."
        elsif globals[key] != servings
          issues << "❌ ERROR: magnet '#{o.id}' globalVariables '#{key}' is #{globals[key].inspect}; declare it at the starting count, #{servings}."
        end
      end
      Array(aff['satisfies']).each do |need|
        next if have.include?(need)

        issues << "⚠️ WARNING: magnet '#{label}' satisfies '#{need}', which no NPC has; nobody will come for that."
      end
      check_magnet_news(json, label, m, issues)
    end
  end

  # Slice 18b-ii: word of mouth. announce names a scenario-level chatter pool with lines (the pool's
  # own lines are checked with every scenario pool: 40 characters, no { }); newsRadius is in tiles,
  # 0-50. A dropped magnet can be anywhere, so a line naming one of the scenario's rooms is flagged.
  def self.check_magnet_news(json, label, m, issues)
    if m.key?('newsRadius')
      v = m['newsRadius']
      issues << "❌ ERROR: magnet '#{label}' magnet.newsRadius must be a number of tiles from 0 to 50 (got #{v.inspect})." unless v.is_a?(Numeric) && v >= 0 && v <= 50
    end
    return unless m.key?('announce')

    a = m['announce']
    unless a.is_a?(String) && !a.empty?
      issues << "❌ ERROR: magnet '#{label}' magnet.announce must name a scenario chatter pool (got #{a.inspect})."
      return
    end
    sc = json['chatter'].is_a?(Hash) ? json['chatter'] : {}
    lines = pool_lines(sc[a]).select { |l| l.is_a?(String) }
    if lines.empty?
      issues << "❌ ERROR: magnet '#{label}' magnet.announce '#{a}' names no scenario-level chatter pool with lines; add \"chatter\": { \"#{a}\": [...] } (announce lines are voiced for any NPC, so they live at scenario level)."
      return
    end
    rooms = json['rooms'].is_a?(Hash) ? json['rooms'] : {}
    words = rooms.flat_map do |rid, r|
      [rid, r.is_a?(Hash) ? r['door_sign'] : nil, r.is_a?(Hash) && r['type'].is_a?(String) ? r['type'].sub(/^room_/, '') : nil]
    end.compact.map { |w| w.to_s.downcase.tr('_', ' ').strip }.reject { |w| w.length < 3 }.uniq
    lines.each do |line|
      hit = words.find { |w| line.downcase.match?(/\b#{Regexp.escape(w)}\b/) }
      next unless hit

      issues << "⚠️ WARNING: magnet '#{label}' announce line #{line.inspect} names '#{hit}'; the player can drop it in any room, so the line may name the wrong one."
    end
  end

  # Slice 17 (OFFICE_LIFE_PLAN 12.3): print and forget. A hook's chance (0-1); habits.print's shape
  # and bounds; a mapping's needs.print command; affordance.uncollectedAfterSeconds. An owner (a
  # habits.print or a print command) needs a needsHome object, where the errand takes the print; a
  # habit with nothing that prints for it does nothing; a producer in a room the owner may not
  # reach is never fetched from. Per producer, slots against printing NPCs (forgotten prints hold
  # slots until a reload or a recycle).

  # Signature tricks slice 4: a mapping's `needs.visit` sends the NPC to a person or an object
  # ({ npcId | objectId, useSeconds? }). Exactly one target, which exists; useSeconds 1 to 60. The
  # visitor needs a needs or interests block, or control() queues nothing. A phone NPC has no
  # sprite, so a visit to one drops as no_target. A warning when every room the target may stand
  # in (declared room plus needsRooms) is outside the visitor's leash, because the visit would be
  # dropped (room_forbidden) after 120 s; a partial overlap is warned too.
  def self.check_visit_commands(json, npcs, objs, issues)
    npc_rooms = Hash.new { |h, k| h[k] = [] }
    npc_by_id = {}
    npcs.each do |room_id, n|
      next unless n['id'].is_a?(String)

      npc_rooms[n['id']] << room_id
      npc_by_id[n['id']] = n
    end
    npcs.each do |npc_room, npc|
      Array(npc['eventMappings']).each do |m|
        next unless m.is_a?(Hash) && m['needs'].is_a?(Hash) && m['needs'].key?('visit')

        where = "NPC '#{npc['id']}' mapping '#{m['eventPattern']}' needs.visit"
        spec = m['needs']['visit']
        unless spec.is_a?(Hash)
          issues << "❌ ERROR: #{where} must be { npcId } or { objectId }, with an optional useSeconds."
          next
        end
        unless npc['needs'].is_a?(Hash) || npc['interests'].is_a?(Hash)
          issues << "❌ ERROR: #{where} is on an NPC with neither a needs nor an interests block; the visit queues nothing."
        end
        has_npc = spec.key?('npcId')
        has_obj = spec.key?('objectId')
        target = has_npc ? spec['npcId'] : spec['objectId']
        unless has_npc != has_obj && target.is_a?(String) && !target.empty?
          issues << "❌ ERROR: #{where} must name exactly one of npcId and objectId, as a string."
          next
        end
        if spec.key?('useSeconds') && !(spec['useSeconds'].is_a?(Numeric) && spec['useSeconds'] >= 1 && spec['useSeconds'] <= 60)
          issues << "❌ ERROR: #{where} useSeconds must be a number from 1 to 60."
        end
        home_obj = objs.find { |o| o.id == npc['needsHome'] }
        home_room = home_obj&.room || npc_room
        if has_npc
          unless npc_rooms.key?(target)
            issues << "❌ ERROR: #{where} npcId '#{target}' is not an NPC in this scenario."
            next
          end
          target_npc = npc_by_id[target]
          if target_npc && target_npc['npcType'] == 'phone'
            issues << "❌ ERROR: #{where} npcId '#{target}' is a phone NPC; the visit drops as no_target."
          end
          rooms = npc_rooms[target].dup
          rooms.concat(Array(target_npc['needsRooms'])) if target_npc && target_npc['needsRooms'].is_a?(Array)
          rooms = rooms.compact.uniq
          ruled = rooms.map { |r| [r, leash_rule(json, npc, r, home_room)] }
          forbidden = ruled.select { |_, rule| rule }
          if forbidden.any? && forbidden.length == ruled.length
            issues << "⚠️ WARNING: #{where} '#{target}' is only in rooms this NPC may not enter (#{forbidden.first[1]}); the visit is dropped as room_forbidden."
          elsif forbidden.any?
            names = forbidden.map(&:first).join(', ')
            issues << "⚠️ WARNING: #{where} '#{target}' may stand in rooms this NPC may not enter (#{names}); dropped if they are in #{names} at the time."
          end
        else
          objects = objs.select { |o| o.id == target }
          if objects.empty?
            issues << "❌ ERROR: #{where} objectId '#{target}' is not an object id in this scenario."
            next
          end
          rule = leash_rule(json, npc, objects.first.room, home_room)
          issues << "⚠️ WARNING: #{where} '#{target}' is in room '#{objects.first.room}', which is #{rule} for this NPC; the visit is dropped as room_forbidden." if rule
        end
      end
    end
  end

  def self.fetch_range_ok?(v)
    v.is_a?(Array) && v.length == 2 && v.all? { |x| x.is_a?(Numeric) && x >= 0 && x <= 3600 } && v[0] <= v[1]
  end

  def self.check_print_habits(json, npcs, objs, issues)
    by_id = objs.select(&:id).group_by(&:id)
    printers = Hash.new { |h, k| h[k] = [] }
    objs.each do |o|
      v = o.data.dig('affordance', 'uncollectedAfterSeconds')
      next if v.nil? || (v.is_a?(Numeric) && v >= 0 && v <= 3600)

      issues << "❌ ERROR: object '#{o.id}' affordance.uncollectedAfterSeconds must be seconds from 0 to 3600 (default 60)."
    end
    npcs.each do |npc_room, npc|
      where = "NPC '#{npc['id']}'"
      hooks = npc['onUse'].is_a?(Hash) ? npc['onUse'] : {}
      hooked = []
      hooks.each do |oid, hook|
        next unless hook.is_a?(Hash)

        if hook.key?('chance') && !(hook['chance'].is_a?(Numeric) && hook['chance'] >= 0 && hook['chance'] <= 1)
          issues << "❌ ERROR: #{where} onUse '#{oid}' chance must be a number from 0 to 1 (default 1)."
        end
        issues << "⚠️ WARNING: #{where} onUse '#{oid}' sets chance without revealOutput; chance applies to prints only." if hook.key?('chance') && !hook.key?('revealOutput')
        # Slice 22: revealOutput is a producer id or a list of them in preference order
        hooked.concat(printer_list(hook['revealOutput'])) if hook.key?('revealOutput')
      end
      commanded = []
      Array(npc['eventMappings']).each do |m|
        next unless m.is_a?(Hash) && m['needs'].is_a?(Hash) && m['needs'].key?('print')

        cmd = m['needs']['print']
        spec = cmd.is_a?(String) || cmd.is_a?(Array) ? { 'producer' => cmd } : cmd
        prods = spec.is_a?(Hash) ? printer_list(spec['producer']) : []
        unless spec.is_a?(Hash) && (spec['producer'].is_a?(String) || spec['producer'].is_a?(Array)) && !prods.empty? && prods.length == Array(spec['producer']).length
          issues << "❌ ERROR: #{where} mapping '#{m['eventPattern']}' needs.print must be a producer id, a list of producer ids, or { producer, fetchAfterSeconds, forget }."
          next
        end
        issues << "⚠️ WARNING: #{where} mapping '#{m['eventPattern']}' needs.print lists a producer twice; the second is never used." if prods.uniq.length < prods.length
        prods.uniq.each do |prod|
          if by_id.key?(prod)
            commanded << prod
            issues << "⚠️ WARNING: #{where} mapping '#{m['eventPattern']}' prints to '#{prod}', but no object has outputOf '#{prod}'; every print is only a cosmetic copy." if objs.none? { |o| o.data['outputOf'] == prod }
          else
            issues << "❌ ERROR: #{where} mapping '#{m['eventPattern']}' needs.print producer '#{prod}' is not an object id in this scenario."
          end
        end
        if spec.key?('fetchAfterSeconds') && !fetch_range_ok?(spec['fetchAfterSeconds'])
          issues << "❌ ERROR: #{where} mapping '#{m['eventPattern']}' needs.print fetchAfterSeconds must be [min, max] seconds, 0 <= min <= max <= 3600."
        end
        issues << "❌ ERROR: #{where} mapping '#{m['eventPattern']}' needs.print forget must be true or false." if spec.key?('forget') && ![true, false].include?(spec['forget'])
      end
      habit = npc.dig('habits', 'print')
      unless habit.nil?
        if habit.is_a?(Hash)
          if habit.key?('fetchAfterSeconds') && !fetch_range_ok?(habit['fetchAfterSeconds'])
            issues << "❌ ERROR: #{where} habits.print.fetchAfterSeconds must be [min, max] seconds, 0 <= min <= max <= 3600 (default [20, 60])."
          end
          issues << "❌ ERROR: #{where} habits.print.forgetChance must be a number from 0 to 1 (default 0)." if habit.key?('forgetChance') && !(habit['forgetChance'].is_a?(Numeric) && habit['forgetChance'] >= 0 && habit['forgetChance'] <= 1)
          issues << "❌ ERROR: #{where} habits.print.weight must be 0.1 to 10 (default 2)." if habit.key?('weight') && !(habit['weight'].is_a?(Numeric) && habit['weight'] >= 0.1 && habit['weight'] <= 10)
          issues << "❌ ERROR: #{where} habits.print.shareAfterSeconds must be seconds > 0 (unset: a forgotten print stays reserved)." if habit.key?('shareAfterSeconds') && !(habit['shareAfterSeconds'].is_a?(Numeric) && habit['shareAfterSeconds'].positive?)
        else
          issues << "❌ ERROR: #{where} habits.print must be an object."
        end
        if hooked.empty? && commanded.empty?
          issues << "⚠️ WARNING: #{where} has a habits.print but no revealOutput hook and no mapping print command; nothing prints as it, so the habit does nothing."
        end
      end
      owner_prods = (habit.nil? ? [] : hooked) + commanded
      owner_prods.uniq.each { |prod| printers[prod] << npc['id'] }
      hooked.uniq.each { |prod| printers[prod] << npc['id'] unless printers[prod].include?(npc['id']) }
      next if owner_prods.empty?

      home = npc['needsHome']
      home_obj = home.is_a?(String) ? by_id[home]&.first : nil
      unless home_obj
        issues << "❌ ERROR: #{where} owns its prints (habits.print or a print command) but has no needsHome object; the fetch errand takes the print to its needsHome object and has nowhere to go."
        next
      end
      home_room = home_obj.room || npc_room
      reach = leash_reach(json, npc, home_room)
      owner_prods.uniq.each do |prod|
        p_obj = by_id[prod]&.first
        next if p_obj.nil? || p_obj.room.nil? || reach.include?(p_obj.room)

        issues << "⚠️ WARNING: #{where} prints to '#{prod}' in room '#{p_obj.room}', which its home room '#{home_room}' does not join through rooms it may enter (its leash, or a needsPrivateTo room); its prints there are never fetched."
      end
    end
    printers.each do |prod, ids|
      slots = objs.count { |o| o.data['outputOf'] == prod }
      issues << "ℹ️ Printing NPCs for '#{prod}': #{ids.length} (#{ids.sort.join(', ')}) for #{slots} slot(s); a forgotten print holds its slot until a reload, or until a print finds the pool full and recycles it (an empty pool prints only cosmetic copies)."
    end
  end

  # Slice 18a (OFFICE_LIFE_PLAN 12.4): an object's offWhen (the requireGlobal form; affordance.offWhen before format 1) takes a source
  # out while it holds. Each name it reads must be a declared global (error); something should set
  # it (warning; ink is not read). A hint action with no title shows "Intelligence Received", a spy
  # title, so in a scenario with needs NPCs or officePresets it warns.
  def self.check_off_when(json, npcs, objs, issues)
    globals = json['globalVariables'].is_a?(Hash) ? json['globalVariables'] : {}
    objs.each do |o|
      next unless o.data.is_a?(Hash) && o.data.key?('offWhen')

      cond = o.data['offWhen']
      names = if cond.is_a?(String) && !cond.empty? then [cond]
      elsif cond.is_a?(Hash) && !cond.empty? then cond.keys
      end
      unless names
        issues << "❌ ERROR: object '#{o.id}' offWhen must be a global name or { name: value } (the requireGlobal form)."
        next
      end
      names.each do |name|
        unless globals.key?(name)
          issues << "❌ ERROR: object '#{o.id}' offWhen '#{name}' is not declared in globalVariables."
          next
        end
        next if global_set_somewhere?(json, name)

        issues << "⚠️ WARNING: object '#{o.id}' offWhen '#{name}': nothing in the scenario sets it (a set_global action or a mapping's setGlobal; ink is not checked), so the source is never switched off."
      end
    end
    needs_scenario = json['officePresets'] == true || npcs.any? { |_, n| n['needs'].is_a?(Hash) || n['interests'].is_a?(Hash) }
    return unless needs_scenario

    untitled_hints(json, nil).each do |owner|
      issues << "⚠️ WARNING: #{owner || 'scenario'} has a hint action with no title; it shows under \"Intelligence Received\", a spy title. Give it a neutral title (e.g. the object's name)."
    end
  end

  def self.global_set_somewhere?(json, name)
    case json
    when Hash
      return true if json['type'] == 'set_global' && json['key'] == name
      return true if json['setGlobal'].is_a?(Hash) && json['setGlobal'].key?(name)

      json.any? { |k, v| k != 'globalVariables' && global_set_somewhere?(v, name) }
    when Array then json.any? { |v| global_set_somewhere?(v, name) }
    else false
    end
  end

  # Owners ("object 'x'", "NPC 'y'") of every { type: 'hint' } action without a title
  def self.untitled_hints(v, owner, out = [])
    case v
    when Hash
      if v['id'].is_a?(String) && (v.key?('npcType') || v.key?('type'))
        owner = v.key?('npcType') ? "NPC '#{v['id']}'" : "object '#{v['id']}'"
      end
      out << owner if v['type'] == 'hint' && v.key?('message') && !v.key?('title')
      v.each { |k, x| untitled_hints(x, owner, out) unless k == '_comment' }
    when Array then v.each { |x| untitled_hints(x, owner, out) }
    end
    out
  end

  # Slice 16 (OFFICE_LIFE_PLAN 12.2): the owner's habits.screen and the machine's autoLockSeconds.
  # The same rules as systems/workstation-state.js: an object's own lockChance or
  # locksScreenOnLeave wins over the habit; auto-lock only ever locks an open screen.
  LOCK_FIELDS = %w[lockChance locksScreenOnLeave].freeze

  def self.workstation?(data)
    data['workstation'] == true || LOCK_FIELDS.any? { |f| data.key?(f) }
  end

  def self.station_owner(data, _npcs = nil)
    return data['owner'] if data['owner'].is_a?(String) && !data['owner'].empty?

    nil
  end

  # Does this habit ever leave the screen open on a leave?
  def self.habit_leaves_open?(habit)
    return false unless habit.is_a?(Hash)
    return true if habit['lockIfAwayOverSeconds'].is_a?(Numeric)

    habit['lockChance'].is_a?(Numeric) && habit['lockChance'] < 1
  end

  def self.check_lock_habits(json, npcs, objs, issues, screen_habits = {})
    if json.key?('lockCues') && ![true, false].include?(json['lockCues'])
      issues << "❌ ERROR: lockCues must be true or false (default true)."
    end
    stations = objs.select { |o| o.data.is_a?(Hash) && o.data['id'].is_a?(String) && workstation?(o.data) }
    npcs.each do |_, npc|
      next unless npc['habits'].is_a?(Hash) && npc['habits'].key?('screen')

      where = "NPC '#{npc['id']}' habits.screen"
      h = npc.dig('habits', 'screen')
      unless h.is_a?(Hash)
        issues << "❌ ERROR: #{where} must be an object { lockChance, lockIfAwayOverSeconds }."
        next
      end
      if h.key?('lockChance') && !(h['lockChance'].is_a?(Numeric) && h['lockChance'] >= 0 && h['lockChance'] <= 1)
        issues << "❌ ERROR: #{where}.lockChance must be a number from 0 to 1."
      end
      if h.key?('lockIfAwayOverSeconds') && !(h['lockIfAwayOverSeconds'].is_a?(Numeric) && h['lockIfAwayOverSeconds'] >= 0)
        issues << "❌ ERROR: #{where}.lockIfAwayOverSeconds must be a number of seconds, 0 or more."
      end
      own = stations.select { |o| station_owner(o.data, npcs) == npc['id'] }
      # Slice 9.2 H (plan 6.4): a borrower's habit is also read at the hot desk it borrows (the
      # guest rule), so it applies there whatever its own stations say
      borrower = Array(npc['workarounds']).any? { |w| w.is_a?(Hash) && w['do'] == 'borrow_session' }
      if borrower
        # nothing to warn: the habit decides whether the hot desk is left signed in
      elsif own.empty?
        issues << "⚠️ WARNING: #{where} but the NPC owns no workstation (owner on an object with workstation: true): nothing to lock."
      elsif own.all? { |o| LOCK_FIELDS.any? { |f| o.data.key?(f) } }
        issues << "⚠️ WARNING: #{where} never applies: every station it owns (#{own.map(&:id).join(', ')}) sets lockChance or locksScreenOnLeave, and the object wins. Remove the object's field to use the habit."
      end
    end
    objs.each do |o|
      d = o.data
      next unless d.is_a?(Hash) && d.key?('autoLockSeconds')

      where = "object '#{o.id}' autoLockSeconds"
      unless d['autoLockSeconds'].is_a?(Numeric) && d['autoLockSeconds'] > 0
        issues << "❌ ERROR: #{where} must be a number of seconds above 0."
        next
      end
      unless workstation?(d)
        issues << "⚠️ WARNING: #{where} is set on an object that is not a workstation (workstation: true): it never locks."
        next
      end
      owner_id = station_owner(d, npcs)
      habit = screen_habits.key?(owner_id) ? screen_habits[owner_id] : npcs.find { |_, n| n['id'] == owner_id }&.last&.dig('habits', 'screen')
      always = d['lockChance'].is_a?(Numeric) ? d['lockChance'] >= 1 : (d.key?('locksScreenOnLeave') ? d['locksScreenOnLeave'] != false : !habit_leaves_open?(habit))
      if always
        issues << "⚠️ WARNING: #{where} never applies: the screen always locks when its owner leaves (locksScreenOnLeave, lockChance 1 or no habit that leaves it open), and auto-lock only locks an open screen."
      end
    end
  end

  # BL1 seat laptop (systems/seat-station.js): seatTapUses on a workstation sends a tap on its away owner's
  # seat to the workstation. It only ever works with a string owner, that owner a room NPC with needs whose
  # needsHome is this object and who sits at its post, on an object that stays put (not takeable).
  def self.check_seat_tap(npcs, objs, issues)
    objs.each do |o|
      d = o.data
      next unless d.is_a?(Hash) && d.key?('seatTapUses')

      where = "object '#{o.id || d['name']}' seatTapUses"
      unless [true, false].include?(d['seatTapUses'])
        issues << "❌ ERROR: #{where} must be true or false."
        next
      end
      next unless d['seatTapUses']

      why = seat_tap_never(d, npcs)
      issues << "⚠️ WARNING: #{where} never applies: #{why}." if why
    end
  end

  def self.seat_tap_never(data, npcs)
    return 'the object is not a workstation (workstation: true)' unless workstation?(data)
    return 'a takeable object has no seat of its own' if data['takeable'] == true

    owner = station_owner(data)
    return 'it needs an owner (an NPC id) on the object' unless owner

    npc = npcs.find { |_, n| n['id'] == owner }&.last
    return "its owner '#{owner}' is not an NPC in any room" unless npc
    return "its owner '#{owner}' has no needs, so never leaves the desk" unless npc['needs'].is_a?(Hash) || npc['interests'].is_a?(Hash)
    return "its owner's needsHome is not '#{data['id']}', so the seat at that post is not this desk's" unless npc['needsHome'] == data['id']
    return "its owner '#{owner}' is seated: false, so has no seat" if npc['seated'] == false

    nil
  end

  # Slice 21 (OFFICE_LIFE_PLAN 12.7): the idle swivel turns needs NPCs' swivel chairs. `swivel` on
  # an NPC with no needs does nothing; LOS cones read the facing the swivel sets.
  def self.check_swivel(npcs, issues)
    npcs.each do |_, npc|
      where = "NPC '#{npc['id']}'"
      needs_npc = npc['needs'].is_a?(Hash) || npc['interests'].is_a?(Hash)
      if (npc.key?('swivel') || npc.key?('swivelChance')) && !needs_npc
        issues << "⚠️ WARNING: #{where} sets swivel/swivelChance but has no needs; only needs NPCs swivel, so it does nothing."
      end
      if npc.key?('swivel') && ![true, false].include?(npc['swivel'])
        issues << "❌ ERROR: #{where} swivel must be true or false."
      end
      if npc.key?('swivelChance') && !(npc['swivelChance'].is_a?(Numeric) && npc['swivelChance'] >= 0 && npc['swivelChance'] <= 1)
        issues << "❌ ERROR: #{where} swivelChance must be a number from 0 to 1 (default 0.05)."
      end
      if needs_npc && npc.dig('los', 'enabled') == true && npc['swivel'] != false
        issues << "⚠️ WARNING: #{where} is a needs NPC with los.enabled; the idle swivel would turn its sight cone, so it never swivels. Set swivel: false to say so."
      end
    end
  end

  # NPC poses (docs/achitechture/NPC_POSES.md): `poses` on an NPC with no needs does nothing; a
  # listed pose the NPC's atlas has no frames for is silent at run time; affordance.pose or
  # affordance.machine on an object that satisfies no need: no use brings an NPC there.
  POSE_NAMES = %w[drink use phone].freeze
  CHARACTER_ASSETS = File.expand_path('../public/break_escape/assets/characters', __dir__)

  def self.atlas_poses(key)
    path = key.is_a?(String) && File.join(CHARACTER_ASSETS, "#{File.basename(key)}.json")
    return nil unless path && File.file?(path)

    frames = JSON.parse(File.read(path))['frames']
    names = frames.is_a?(Hash) ? frames.keys : Array(frames).map { |f| f.is_a?(Hash) ? f['filename'] : nil }
    names.compact.filter_map { |n| n[/\Apose_([a-z]+)_/, 1] }.uniq
  rescue JSON::ParserError, SystemCallError
    nil
  end

  def self.check_poses(npcs, objs, issues)
    npcs.each do |_, npc|
      next unless npc.key?('poses')

      where = "NPC '#{npc['id']}'"
      needs_npc = npc['needs'].is_a?(Hash) || npc['interests'].is_a?(Hash)
      unless needs_npc
        issues << "⚠️ WARNING: #{where} sets poses but has no needs; poses show only during needs uses and calls, so it does nothing."
        next
      end
      next unless npc['poses'].is_a?(Array)

      have = atlas_poses(npc['spriteSheet'])
      next unless have

      missing = npc['poses'].select { |n| POSE_NAMES.include?(n) } - have
      next if missing.empty?

      issues << "⚠️ WARNING: #{where} lists poses #{missing.join(', ')} but its atlas '#{npc['spriteSheet']}' has no pose_#{missing.first} frames; the idle shows instead (import them with --pose-from)."
    end
    objs.each do |o|
      aff = o.data['affordance']
      next unless aff.is_a?(Hash) && (aff.key?('pose') || aff.key?('machine'))
      next unless Array(aff['satisfies']).empty?

      issues << "⚠️ WARNING: object '#{o.id || o.data['name']}' sets affordance.pose/machine but satisfies no need, so no needs NPC uses it and the pose never shows."
    end
  end

  # ── affordance presets (OFFICE_LIFE_PLAN 2.1, slice 4) ───────────────────
  # The same table and rules as systems/office-presets.js: with "officePresets": true a declared
  # object (has an id, not decor, not takeable, no lockType, affordance not false) gets the preset
  # for its officeType, else its exact type; its own affordance fields win. Every later check sees
  # the expanded affordances, and each object that gained a preset is listed.

  PRESETS_FILE = File.expand_path('../public/break_escape/js/data/office-presets.json', __dir__)

  def self.preset_table
    @preset_table ||= File.file?(PRESETS_FILE) ? (JSON.parse(File.read(PRESETS_FILE))['presets'] || {}) : {}
  end

  def self.preset_id_for(data, table = preset_table)
    return nil unless data.is_a?(Hash)
    return nil if !data['id'].is_a?(String) || data['id'].empty? || data['decor'] == true
    return nil if data['affordance'] == false || data['takeable'] == true || data['lockType']
    return (table.key?(data['officeType']) ? data['officeType'] : nil) if data['officeType'].is_a?(String)

    table.find { |_id, p| Array(p['types']).include?(data['type']) }&.first
  end

  def self.resolve_affordance(data, on, table = preset_table)
    own = data['affordance'].is_a?(Hash) ? data['affordance'] : nil
    return nil if data['affordance'] == false
    return own unless on

    pid = preset_id_for(data, table)
    return own unless pid

    JSON.parse(JSON.generate(table[pid]['affordance'] || {})).merge(own || {})
  end

  def self.expand_presets(json, objs, issues)
    on = json['officePresets'] == true
    objs.each do |o|
      ot = o.data['officeType']
      next unless ot

      if !on
        issues << "⚠️ WARNING: object '#{o.id}' has officeType '#{ot}' but the scenario does not set \"officePresets\": true; it gets no preset."
      elsif !preset_table.key?(ot)
        issues << "❌ ERROR: object '#{o.id}' officeType '#{ot}' is not a preset (#{preset_table.keys.join(', ')})."
      end
    end

    objs.map do |o|
      pid = on ? preset_id_for(o.data) : nil
      # affordance: false (no affordance, no preset) is dropped so later checks see no Hash
      next o unless pid || (o.data.key?('affordance') && !o.data['affordance'].is_a?(Hash))

      if pid
        own = o.data['affordance'].is_a?(Hash) ? o.data['affordance'].keys - ['_comment'] : []
        note = own.empty? ? '' : " (own: #{own.join(', ')})"
        issues << "ℹ️ Office preset: '#{o.id}' (type '#{o.data['type']}') gets '#{pid}'#{note}."
      end
      aff = resolve_affordance(o.data, on)
      data = o.data.reject { |k, _| k == 'affordance' }
      data['affordance'] = aff if aff
      Obj.new(id: o.id, room: o.room, data: data, x: o.x, y: o.y)
    end
  end

  # ── social pairing and compatibility (OFFICE_LIFE_PLAN 2.4, 7.3; slice 8) ──
  # Chatter lines are one bubble each: at most 40 characters, no line breaks. An object's
  # affordance.chatter must name a pool (built-in, scenario or some NPC's) and needs capacity 2+.
  # needsCompany: avoids name real NPCs and declared groups; a requireGlobal names a declared
  # global (warning). Info: an NPC whose every object for some need is shared with someone it
  # avoids (either way, unconditionally) can only use it when they are not there.

  BUILTIN_CHATTER = %w[coffee cooler greet grumble].freeze
  # Slice 14: needs the validator warns about when declared deferrable: false (environmental)
  ENVIRONMENTAL_NEEDS = %w[caffeine thirst hunger rest].freeze
  CHAT_LINE_MAX = 40

  def self.pool_lines(pool)
    return pool if pool.is_a?(Array)
    return Array(pool['lines']) if pool.is_a?(Hash)

    []
  end

  def self.check_pool_lines(where, pools, issues)
    return unless pools.is_a?(Hash)

    pools.each do |topic, pool|
      next if topic == '_comment'

      unless pool.is_a?(Array) || (pool.is_a?(Hash) && pool['lines'].is_a?(Array))
        issues << "❌ ERROR: #{where} chatter '#{topic}' must be a list of lines or { lines: [...] }."
        next
      end
      pool_lines(pool).each do |line|
        if !line.is_a?(String) || line.strip.empty?
          issues << "❌ ERROR: #{where} chatter '#{topic}' has an empty or non-text line."
        elsif line.include?("\n")
          issues << "❌ ERROR: #{where} chatter '#{topic}' line #{line.inspect} has a line break; a bubble is one line."
        elsif line.length > CHAT_LINE_MAX
          issues << "❌ ERROR: #{where} chatter '#{topic}' line #{line.inspect} is #{line.length} characters; a bubble holds at most #{CHAT_LINE_MAX}."
        elsif line.match?(/[{}]/)
          # Slice 15: chatter is voiced; the TTS speaks the text as written (tts-audio rule 2)
          issues << "❌ ERROR: #{where} chatter '#{topic}' line #{line.inspect} has a { } variable; spoken lines must not print variables."
        end
      end
    end
  end

  def self.avoid_hits?(entry, other, groups_of)
    who = entry.is_a?(Hash) ? (entry['npc'] || (entry['group'] && "group:#{entry['group']}")) : entry
    return false unless who.is_a?(String)
    return true if who == '*' || who == other['id']

    who.start_with?('group:') && groups_of.call(other).include?(who.sub('group:', ''))
  end

  # ── queues at shared machines (OFFICE_LIFE_PLAN 2.5, slice 10) ─────────
  # affordance.queue: { cells: [{dx, dy}], maxWaitSeconds }, offsets in tiles from the approach
  # cell (useFrom, else the object's own tile). The engine drops a cell that is not walkable and
  # skips one in a room forbidden to the queuer; this flags what can be seen without the map: a
  # malformed cell, a cell beside a wall with a door (it may sit in the doorway), and a cell
  # outside the room in a neighbour forbidden to an NPC that needs the machine (review m8).

  GAME_JS = File.expand_path('../public/break_escape/js/core/game.js', __dir__)

  def self.room_map(type)
    @room_maps ||= {}
    return @room_maps[type] if @room_maps.key?(type)

    game_js = File.exist?(GAME_JS) ? File.read(GAME_JS) : ''
    @tilemaps ||= "#{game_js}\n#{art_sets_loader_source(File.expand_path('..', __dir__))}"
                  .scan(/tilemapTiledJSON\('([^']+)',\s*'rooms\/([^']+)'\)/).to_h
    file = @tilemaps[type]
    path = file && File.expand_path("../public/break_escape/assets/rooms/#{file}", __dir__)
    tj = path && File.exist?(path) ? (JSON.parse(File.read(path)) rescue nil) : nil
    @room_maps[type] = tj.is_a?(Hash) ? tj : nil
  end

  # @room_tiles is a cache a test may pre-seed with a room type's [width, height]
  def self.room_tiles(type)
    @room_tiles ||= {}
    return @room_tiles[type] if @room_tiles.key?(type)

    tj = room_map(type)
    @room_tiles[type] = tj && tj['width'] ? [tj['width'].to_i, tj['height'].to_i] : nil
  end

  # ── Tiled-claimed objects (decision D174) ───────────────────────────────────
  # An object with no scenario position claims a Tiled object of its type from the room's map
  # (rooms.js TiledItemPool.findMatchFor: the items layer first, then table_items,
  # conditional_items, conditional_table_items; the first one not yet claimed, in scenario order).
  # Its sprite is placed at (x, y - height) with origin 0,0, so its centre is (x + w/2, y - h/2).
  # Returns { object id => [centre px x, centre px y] or nil when no Tiled object matched }.
  TILED_LAYERS = %w[items table_items conditional_items conditional_table_items].freeze
  GRID_PX = 8   # the walkable grid the engine snaps approach and queue cells to (cell centres at 4 mod 8)

  def self.tiled_base_type(name)
    name.to_s.sub(/\.png\z/, '').sub(/\d+\z/, '')
  end

  # Image name of a Tiled object, as rooms.js getImageNameFromObjectWithMap: only the object
  # tilesets name an image, and among those the highest index wins
  def self.tiled_image_name(tj, gid)
    best = nil
    Array(tj['tilesets']).each do |ts|
      next unless ts.is_a?(Hash) && ts['firstgid'].is_a?(Integer) && gid.is_a?(Integer)

      max = ts['tilecount'] ? ts['firstgid'] + ts['tilecount'].to_i : ts['firstgid'] + 1
      next unless gid >= ts['firstgid'] && gid < max
      next unless ts['name'] == 'objects' || ts['name'].to_s.include?('objects/') || ts['name'].to_s.include?('tables/')

      best = [ts, gid - ts['firstgid']]
    end
    return nil unless best

    ts, local = best
    tile = Array(ts['tiles']).find { |t| t.is_a?(Hash) && t['id'] == local }
    if tile && tile['image']
      File.basename(tile['image'].to_s, '.png')
    elsif ts['name'].to_s.include?('objects/') || ts['name'].to_s.include?('tables/')
      File.basename(ts['name'].to_s, '.png')
    end
  end

  def self.tiled_claims(room)
    tj = room_map(room['type'])
    return {} unless tj

    pool = TILED_LAYERS.map do |layer|
      by_type = {}
      Array(tj['layers']).select { |l| l.is_a?(Hash) && l['name'] == layer && l['type'] == 'objectgroup' }.each do |l|
        Array(l['objects']).each do |t|
          img = tiled_image_name(tj, t['gid'])
          (by_type[tiled_base_type(img)] ||= []) << t if img
        end
      end
      by_type
    end
    taken = []
    find = lambda do |type|
      pool.each do |by_type|
        hit = Array(by_type[type]).find { |t| !taken.include?(t) }
        next unless hit

        taken << hit
        return hit
      end
      nil
    end
    out = {}
    Array(room['objects']).each do |o|
      next unless o.is_a?(Hash) && !o['panelOf'] && !o['hiddenWith']

      if o['type'] == 'table' && o['tableItems'].is_a?(Array)
        o['tableItems'].each { |ti| find.call(ti['type']) if ti.is_a?(Hash) }
        next
      end
      as = o['position'].is_a?(String) && o['position'].start_with?('as-type:') ? o['position'].sub('as-type:', '') : nil
      t = if as then find.call(as)
      elsif o['sprite'].is_a?(String) then find.call(o['sprite']) || find.call(o['type'])
      else find.call(o['type'])
      end
      out[o['id']] = t ? [t['x'].to_f + (t['width'].to_f / 2), t['y'].to_f - (t['height'].to_f / 2)] : nil if o['id']
    end
    out
  end

  def self.snap_px(v)
    ((v / GRID_PX).floor * GRID_PX) + (GRID_PX / 2)
  end

  def self.check_queues(json, npcs, objs, issues)
    claims = {}
    objs.each do |o|
      aff = o.data['affordance']
      next unless aff.is_a?(Hash) && aff.key?('queue')

      q = aff['queue']
      next if q == false   # switches a preset's queue off

      where = "object '#{o.id}' affordance.queue"
      cells = q.is_a?(Hash) ? q['cells'] : nil
      unless cells.is_a?(Array) && !cells.empty? && cells.all? { |c| c.is_a?(Hash) && c['dx'].is_a?(Numeric) && c['dy'].is_a?(Numeric) }
        issues << "❌ ERROR: #{where} needs cells: a non-empty list of { dx, dy } tile offsets from the approach cell."
        next
      end
      w = q['maxWaitSeconds']
      issues << "⚠️ WARNING: #{where}.maxWaitSeconds must be a positive number of seconds (default 30)." if q.key?('maxWaitSeconds') && !(w.is_a?(Numeric) && w.positive?)
      satisfies = list(aff['satisfies'])
      issues << "⚠️ WARNING: #{where} is on an object that satisfies no need; nobody will queue there." if satisfies.empty?
      room = json.dig('rooms', o.room)
      dims = room.is_a?(Hash) ? room_tiles(room['type']) : nil
      next if dims.nil? || o.room.nil?

      uf = aff['useFrom'].is_a?(Hash) ? aff['useFrom'] : {}
      conns = room['connections'].is_a?(Hash) ? room['connections'] : {}
      needers = npcs.select { |_r, n| n['needs'].is_a?(Hash) && (n['needs'].keys & satisfies).any? }
      tiled = !positioned?(o)
      if tiled
        # No scenario position: the engine uses the claimed Tiled object's pixel centre, so do the
        # same (approach cell, then each offset, snapped to the 8 px grid) and take the tile it is in.
        # Not modelled: walkability, duplicate-cell dropping, a scenario sprite's own size, and a
        # position with only one axis (the engine overrides per axis); a table with no Tiled table
        # (the engine then claims nothing for its tableItems), and the random spot the engine uses when no
        # Tiled object matches.
        centre = (claims[o.room] ||= tiled_claims(room))[o.id]
        if centre.nil?
          issues << "ℹ️ NPC needs: #{where}: the object's position could not be resolved (no unclaimed Tiled object matches it in the '#{room['type']}' map, or it is nested in another object), so its queue cell geometry is not checked."
          next
        end
        ax = snap_px(centre[0] + (uf['dx'].is_a?(Numeric) ? uf['dx'] : 0) * 32)
        ay = snap_px(centre[1] + (uf['dy'].is_a?(Numeric) ? uf['dy'] : 0) * 32)
      else
        bx = o.x.floor + uf['dx'].to_i
        by = o.y.floor + uf['dy'].to_i
      end
      cells.each_with_index do |c, i|
        if tiled
          cx = (snap_px(ax + (c['dx'] * 32)) / 32).floor
          cy = (snap_px(ay + (c['dy'] * 32)) / 32).floor
        else
          cx = bx + c['dx'].round
          cy = by + c['dy'].round
        end
        side = if cx.negative? then 'west' elsif cx >= dims[0] then 'east' elsif cy.negative? then 'north' elsif cy >= dims[1] then 'south' end
        if side
          nbr = Array(conns[side]).first
          issues << "⚠️ WARNING: #{where} cell #{i + 1} (tile #{cx},#{cy}) lies outside room '#{o.room}'#{nbr ? " in '#{nbr}'" : ''}; it may sit in a doorway or a wall, and the engine drops a cell that is not walkable."
          next unless nbr.is_a?(String)

          needers.each do |hr, n|
            rule = leash_rule(json, n, nbr, n['needsHome'].is_a?(Hash) ? n['needsHome']['room'] : hr)
            issues << "⚠️ WARNING: #{where} cell #{i + 1} is in room '#{nbr}', #{rule} for NPC '#{n['id']}', who needs this machine; that NPC skips the cell (and waits at its post if no cell is left)." if rule
          end
        else
          near = conns.keys.select do |dir|
            (dir == 'west' && cx <= 1) || (dir == 'east' && cx >= dims[0] - 2) || (dir == 'north' && cy <= 2) || (dir == 'south' && cy >= dims[1] - 2)
          end
          issues << "⚠️ WARNING: #{where} cell #{i + 1} (tile #{cx},#{cy}) is within a tile of the #{near.join('/')} wall, which has a door; if it lands in the doorway a queuer blocks it." if near.any?
        end
      end
    end
  end

  def self.spoken_topic?(json, npcs, topic)
    sc = json['chatter']
    return true if sc.is_a?(Hash) && pool_lines(sc[topic]).any?

    npcs.any? { |_r, n| n['chatter'].is_a?(Hash) && pool_lines(n['chatter'][topic]).any? }
  end

  # ── scripted exchanges (slice 15, OFFICE_LIFE_PLAN 11.4) ───────────────────
  # exchanges: [{ with, knot, requireGlobal }]. The knot must be in the NPC's compiled story; every
  # speaker it names ("Name: line", by id or displayName) must be an NPC in the scenario (error) with
  # a voice (warning), and should be the owner or the `with` NPC (the engine plays only the pair's
  # lines). No { } in the knot's text (rule 2). heard_<knot> is set at the first overheard line: declare it.
  # A knot longer than EXCHANGE_MAX_MS outlives its hold, so its last lines never play (warning).
  REPO_ROOT = File.expand_path('..', __dir__)
  # Line timing, as npc-needs.js exchangeLineMs and _startExchange (keep in step with the engine)
  EXCHANGE_MAX_MS = 60_000
  EXCHANGE_LINE_MAX_MS = 6000
  CHAT_BASE_MS = 2500
  CHAT_PER_CHAR_MS = 50
  CHAT_GAP_MS = 500

  def self.exchange_line_ms(text)
    [EXCHANGE_LINE_MAX_MS, CHAT_BASE_MS + (CHAT_PER_CHAR_MS * text.to_s.length)].min
  end

  def self.ink_knot_texts(story_path, knot)
    path = File.join(REPO_ROOT, story_path.to_s)
    return nil unless File.exist?(path)

    root = JSON.parse(File.read(path).sub(/\A\uFEFF/, ''))['root']
    named = root.is_a?(Array) ? root.last : nil
    return nil unless named.is_a?(Hash) && named[knot].is_a?(Array)

    out = []
    in_tag = false   # compiled tags are "#", "^text", "/#": the text between is a tag, never a spoken line
    walk = lambda do |node|
      case node
      when String
        if node == '#' then in_tag = true
        elsif node == '/#' then in_tag = false
        elsif !in_tag && node.start_with?('^') && !node[1..].strip.empty? then out << node[1..].strip
        end
      when Array then node.each { |c| walk.call(c) }
      when Hash then node.each { |k, v| walk.call(v) unless k == '#f' }
      end
    end
    walk.call(named[knot])
    out
  rescue JSON::ParserError
    nil
  end

  def self.check_exchanges(json, npcs, issues)
    by_name = {}
    npcs.each do |_r, n|
      by_name[n['id'].to_s.downcase] = n if n['id']
      by_name[n['displayName'].to_s.downcase] = n if n['displayName']
    end
    ids = npcs.map { |_r, n| n['id'] }
    groups = npcs.flat_map { |_r, n| Array(n.is_a?(Hash) ? n.dig('needsCompany', 'groups') : nil) }.uniq
    globals = json['globalVariables'].is_a?(Hash) ? json['globalVariables'] : {}
    # npc_exchange_heard carries { knot, ownerId, npcIds, objectId } and fires at the first overheard
    # line: a condition reading data.complete is always false (EXCHANGE_HEARD R2 m3)
    npcs.each do |_r, n|
      next unless n.is_a?(Hash)

      Array(n['eventMappings']).each do |m|
        next unless m.is_a?(Hash) && m['eventPattern'].to_s.start_with?('npc_exchange_heard') && m['condition'].to_s.match?(/\bdata\.complete\b/)

        issues << "⚠️ WARNING: NPC '#{n['id']}' mapping '#{m['eventPattern']}' reads data.complete, but npc_exchange_heard carries no complete field; it fires at the first overheard line, so the condition is never true."
      end
    end
    npcs.each do |_r, n|
      next unless n.key?('exchanges')

      where = "NPC '#{n['id']}' exchanges"
      unless n['exchanges'].is_a?(Array)
        issues << "❌ ERROR: #{where} must be a list of { with, knot, requireGlobal }."
        next
      end
      n['exchanges'].each do |e|
        unless e.is_a?(Hash) && e['knot'].is_a?(String) && e['with'].is_a?(String)
          issues << "❌ ERROR: #{where}: each entry needs a 'with' (an NPC id or group:<name>) and a 'knot'."
          next
        end
        w = e['with']
        if w.start_with?('group:')
          issues << "⚠️ WARNING: #{where} '#{e['knot']}' with '#{w}': no NPC declares that group." unless groups.include?(w[6..])
        elsif !ids.include?(w)
          issues << "❌ ERROR: #{where} '#{e['knot']}' with '#{w}' is not an NPC in this scenario."
        end
        rg = e['requireGlobal']
        if rg.is_a?(String) && !globals.key?(rg)
          issues << "⚠️ WARNING: #{where} '#{e['knot']}' requireGlobal '#{rg}' is not declared in globalVariables."
        end
        # topic pins the exchange to one object's chatter pool (a shared object can
        # carry more than one). It must be a non-empty string; a reachability check
        # (that some object both NPCs can reach uses that chatter) is a backlog item.
        if e.key?('topic') && !(e['topic'].is_a?(String) && !e['topic'].strip.empty?)
          issues << "❌ ERROR: #{where} '#{e['knot']}' topic must be a non-empty string."
        end
        unless globals.key?("heard_#{e['knot']}")
          issues << "⚠️ WARNING: #{where} '#{e['knot']}': declare heard_#{e['knot']} (false) in globalVariables; it is set when the exchange has been heard."
        end
        texts = n['storyPath'] ? ink_knot_texts(n['storyPath'], e['knot']) : nil
        if texts.nil?
          issues << "❌ ERROR: #{where}: knot '#{e['knot']}' is not in #{n['storyPath'] || 'a story (no storyPath)'}."
          next
        end
        issues << "❌ ERROR: #{where}: knot '#{e['knot']}' has no lines." if texts.empty?
        # The engine times each line's text without its "Name:" prefix, plus the gap after it
        total_ms = texts.sum do |t|
          m = /\A([^:\n]+?):\s+(\S.*)\z/m.match(t)
          exchange_line_ms(m ? m[2] : t) + CHAT_GAP_MS
        end
        if total_ms > EXCHANGE_MAX_MS
          issues << "⚠️ WARNING: #{where}: knot '#{e['knot']}' runs about #{(total_ms / 1000.0).round(1)} s, over the #{EXCHANGE_MAX_MS / 1000} s an exchange can hold the pair; the last lines will never be heard. Split the knot."
        end
        texts.each do |t|
          m = /\A([^:\n]+?):\s+(\S.*)\z/m.match(t)
          speaker = m ? by_name[m[1].strip.downcase] : n
          speaker = n if m && m[1].strip.downcase == 'npc'
          if m && speaker.nil?
            issues << "❌ ERROR: #{where}: knot '#{e['knot']}' line #{t.inspect} names '#{m[1].strip}', who is not an NPC in this scenario."
            next
          end
          unless speaker['voice'].is_a?(Hash)
            issues << "⚠️ WARNING: #{where}: knot '#{e['knot']}' speaker '#{speaker['id']}' has no voice; the line shows as a bubble only."
          end
          if !w.start_with?('group:') && ![n['id'], w].include?(speaker['id'])
            issues << "⚠️ WARNING: #{where}: knot '#{e['knot']}' line #{t.inspect} is spoken by '#{speaker['id']}', not by the pair; the engine will not play it."
          end
          issues << "❌ ERROR: #{where}: knot '#{e['knot']}' line #{t.inspect} has a { } variable; spoken lines must not print variables." if t.match?(/[{}]/)
          # Exchange lines draw as world bubbles, so they share the pool-line limit (spoken text, without "Name:")
          spoken = m ? m[2] : t
          if spoken.length > CHAT_LINE_MAX
            issues << "❌ ERROR: #{where}: knot '#{e['knot']}' line #{t.inspect} is #{spoken.length} characters; a bubble holds at most #{CHAT_LINE_MAX}."
          end
        end
      end
    end
  end

  def self.check_social(json, npcs, objs, issues)
    sc = json['chatter']
    if json.key?('chatter') && sc != false && !sc.is_a?(Hash)
      issues << "❌ ERROR: chatter must be an object of pools by topic, or false."
    end
    check_pool_lines('scenario', sc, issues) if sc.is_a?(Hash)
    pools = (sc == false ? [] : BUILTIN_CHATTER) + (sc.is_a?(Hash) ? sc.keys : [])
    npcs.each do |_r, n|
      check_pool_lines("NPC '#{n['id']}'", n['chatter'], issues) if n['chatter'].is_a?(Hash)
      pools += n['chatter'].keys if n['chatter'].is_a?(Hash)
    end
    objs.each do |o|
      aff = o.data['affordance']
      next unless aff.is_a?(Hash) && aff.key?('chatter')

      topic = aff['chatter']
      issues << "⚠️ WARNING: object '#{o.id}' affordance.chatter '#{topic}' is not a chatter pool (#{pools.uniq.sort.join(', ')}); nobody will speak there." unless pools.include?(topic)
      if pools.include?(topic) && sc != false && !spoken_topic?(json, npcs, topic)
        # Slice 15: the engine has no spoken lines; a built-in topic is picture chat only
        issues << "⚠️ WARNING: object '#{o.id}' affordance.chatter '#{topic}' has no lines in the scenario's or any NPC's chatter; its pairs show picture chat only (built-in pools are not spoken)."
      end
      issues << "⚠️ WARNING: object '#{o.id}' affordance.chatter needs capacity 2 or more, or a queue; one NPC at a time never chats." if (aff['capacity'] || 1).to_i < 2 && !aff['queue'].is_a?(Hash)
    end

    ids = npcs.map { |_r, n| n['id'] }
    groups_of = ->(n) { Array(n.is_a?(Hash) ? n.dig('needsCompany', 'groups') : nil).select { |g| g.is_a?(String) } }
    groups = npcs.flat_map { |_r, n| groups_of.call(n) }.uniq
    globals = json['globalVariables'].is_a?(Hash) ? json['globalVariables'].keys : []
    npcs.each do |_r, n|
      nc = n['needsCompany']
      next if nc.nil?

      where = "NPC '#{n['id']}' needsCompany"
      unless nc.is_a?(Hash)
        issues << "❌ ERROR: #{where} must be an object { groups, avoids }."
        next
      end
      if nc.key?('avoidRadius') && !(nc['avoidRadius'].is_a?(Numeric) && nc['avoidRadius'] >= 0 && nc['avoidRadius'] <= 10)
        issues << "❌ ERROR: #{where} avoidRadius must be a number of tiles from 0 to 10 (default 2 with avoids; 0 is slice 8's sharing-only rule)."
      end
      Array(nc['avoids']).each do |e|
        who = e.is_a?(Hash) ? (e['npc'] || (e['group'] && "group:#{e['group']}")) : e
        unless who.is_a?(String)
          issues << "❌ ERROR: #{where} avoids entry #{e.inspect} needs an NPC id, 'group:<name>', '*', or { npc | group, requireGlobal }."
          next
        end
        if who.start_with?('group:')
          g = who.sub('group:', '')
          issues << "⚠️ WARNING: #{where} avoids group '#{g}', which no NPC lists in needsCompany.groups." unless groups.include?(g)
        elsif who != '*' && !ids.include?(who)
          issues << "❌ ERROR: #{where} avoids unknown NPC '#{who}'."
        elsif who == n['id']
          issues << "⚠️ WARNING: #{where} avoids itself."
        end
        rg = e.is_a?(Hash) ? e['requireGlobal'] : nil
        names = rg.is_a?(String) ? [rg] : (rg.is_a?(Hash) ? rg.keys : [])
        names.each do |g|
          issues << "⚠️ WARNING: #{where} requireGlobal '#{g}' is not in globalVariables; the avoidance applies only once something sets it." unless globals.include?(g)
        end
      end
    end

    # Info: every object for one of an NPC's needs is shared with someone it avoids unconditionally
    avoid_pair = lambda do |a, b|
      [[a, b], [b, a]].any? do |x, y|
        Array(x.dig('needsCompany', 'avoids')).any? { |e| !(e.is_a?(Hash) && e.key?('requireGlobal')) && avoid_hits?(e, y, groups_of) }
      end
    end
    return unless npcs.any? { |_r, n| n['needsCompany'].is_a?(Hash) }

    npcs.each do |_r, n|
      next unless n['needs'].is_a?(Hash)

      n['needs'].each_key do |need|
        sat = objs.select { |o| o.data['affordance'].is_a?(Hash) && list(o.data['affordance']['satisfies']).include?(need) }
        next if sat.empty? || sat.any? { |o| (o.data['affordance']['capacity'] || 1).to_i < 2 }

        blockers = sat.map do |o|
          users = npcs.map(&:last).select do |m|
            m != n && m['needs'].is_a?(Hash) && m['needs'].keys.any? { |k| list(o.data['affordance']['satisfies']).include?(k) } && avoid_pair.call(n, m)
          end
          users.map { |m| m['id'] }
        end
        next if blockers.any?(&:empty?)

        issues << "ℹ️ NPC needs #{n['id']}.#{need}: every object for it (#{sat.map(&:id).sort.join(', ')}) is shared with someone it avoids (#{blockers.flatten.uniq.sort.join(', ')}); it uses them only while they are not there."
      end
    end
  end

  # ── office visuals (OFFICE_LIFE_PLAN 2.12, slice 3) ──────────────────────

  ASSETS = File.expand_path('../public/break_escape/assets', __dir__)
  SOUND_MANAGER = File.expand_path('../public/break_escape/js/systems/sound-manager.js', __dir__)
  HELD_MAX_PX = 24

  # [width, height] from a PNG header, or nil.
  def self.png_size(path)
    return nil unless File.file?(path)

    head = File.binread(path, 24)
    return nil unless head && head.bytesize == 24 && head[0, 8] == "\x89PNG\r\n\x1A\n".b

    head[16, 8].unpack('NN')
  rescue StandardError
    nil
  end

  def self.loaded_sounds
    @loaded_sounds ||= read_loaded_sounds
  end

  # load.audio keys, plus LAZY_LOOPS (the lodge loops: fetched on demand, but sounds the game loads)
  def self.read_loaded_sounds
    return [] unless File.file?(SOUND_MANAGER)

    src = File.read(SOUND_MANAGER)
    lazy = src[/LAZY_LOOPS = \{([\s\S]*?)\};/, 1].to_s.scan(/^\s*(\w+):/).flatten
    src.scan(/load\.audio\(\s*'([^']+)'/).flatten + lazy
  end

  # A carried item shows in the NPC's hand at native size: over 24 px looks like furniture.
  # useSound must be a sound the game loads. actionIcons textures must exist.
  def self.check_visuals(json, objs, issues)
    objs.each do |o|
      if o.data['needsTag'].is_a?(String) && o.data['type'].is_a?(String)
        size = png_size(File.join(ASSETS, 'objects', "#{o.data['type']}.png"))
        if size && (size[0] > HELD_MAX_PX || size[1] > HELD_MAX_PX)
          issues << "⚠️ WARNING: needsTag item '#{o.id}' (#{o.data['type']}, #{size[0]}x#{size[1]}) is over #{HELD_MAX_PX} px on a side; an NPC carries it in hand at native size, so it will look like carrying furniture."
        end
      end
      next unless o.data['affordance'].is_a?(Hash)

      %w[useSound startSound outputSound].each do |field|
        snd = o.data['affordance'][field]
        next unless snd.is_a?(String) && !loaded_sounds.empty? && !loaded_sounds.include?(snd)

        issues << "⚠️ WARNING: object '#{o.id}' affordance.#{field} '#{snd}' is not a sound the game loads (sound-manager.js); it will not play."
      end
    end
    if json.key?('showNpcIntentBubbles')
      issues << "⚠️ WARNING: showNpcIntentBubbles was renamed to showPressingNeeds (OFFICE_LIFE_PLAN 9.2); the old name is ignored."
    end
    if json.key?('npcThoughts') && ![true, false].include?(json['npcThoughts'])
      issues << "❌ ERROR: npcThoughts must be true or false (default true)."
    end
    if json['npcThoughts'] == false && (json['showPressingNeeds'] == true || json['actionIcons'].is_a?(Hash))
      issues << "⚠️ WARNING: showPressingNeeds or actionIcons is set while npcThoughts is false (D77); neither has any effect."
    end
    if json.key?('showPressingNeeds') && ![true, false].include?(json['showPressingNeeds'])
      issues << "❌ ERROR: showPressingNeeds must be true or false."
    end
    icons = json['actionIcons']
    return unless icons.is_a?(Hash)

    icons.each do |key, v|
      path = if v.is_a?(String) && v.start_with?('icon:') then File.join(ASSETS, 'icons', "#{v[5..]}.png")
      elsif v.is_a?(Hash) && v['sprite'].is_a?(String) then File.join(ASSETS, 'objects', "#{v['sprite']}.png")
      end
      next if path.nil? || File.file?(path)

      issues << "⚠️ WARNING: actionIcons '#{key}' texture #{path.sub("#{ASSETS}/", 'assets/')} does not exist; the text stand-in shows instead."
    end
  end

  # ── room leash and private objects (OFFICE_LIFE_PLAN 7.2, slice 2a) ──────

  # Room-level needsPrivateTo and object-level private / owner.
  def self.check_private(json, npcs, objs, issues)
    npc_ids = npcs.map { |_, n| n['id'] }.compact
    json['rooms'].each do |room_id, room|
      next unless room.is_a?(Hash) && room.key?('needsPrivateTo')

      unless room['needsPrivateTo'].is_a?(Array)
        issues << "❌ ERROR: room '#{room_id}' needsPrivateTo must be a list of NPC ids."
        next
      end
      room['needsPrivateTo'].each do |id|
        issues << "❌ ERROR: room '#{room_id}' needsPrivateTo names unknown NPC '#{id}'." unless npc_ids.include?(id)
      end
    end
    objs.each do |o|
      owners_of(o, npcs).each do |id|
        issues << "❌ ERROR: object '#{o.id}' owner names unknown NPC '#{id}'." unless id.is_a?(String) && npc_ids.include?(id)
      end
      next unless o.data['private'] == true && owners_of(o, npcs).empty?

      issues << "⚠️ WARNING: object '#{o.id}' is private but has no owner; it serves nobody."
    end
  end

  # The object's explicit owner(s), a String or a list. needsHome no longer sets one.
  def self.owners_of(obj, _npcs = nil)
    o = obj.data['owner']
    return o if o.is_a?(Array)
    return [o] if o.is_a?(String) && !o.empty?

    []
  end

  # Why an NPC's needs may not enter a room, or nil. The home room is never forbidden here; the
  # caller reports an author forbidding it.
  def self.leash_rule(json, npc, room_id, home_room)
    return nil if room_id.nil? || room_id == home_room

    allow = npc['needsRooms']
    return "outside needsRooms" if allow.is_a?(Array) && !allow.include?(room_id)
    return "in needsAvoidRooms" if Array(npc['needsAvoidRooms']).include?(room_id)

    priv = json.dig('rooms', room_id, 'needsPrivateTo')
    return "private to #{priv.inspect}" if priv.is_a?(Array) && !priv.include?(npc['id'])

    nil
  end

  # Why this NPC may not use obj for a need, or nil (private applies to uses only, OQ26).
  def self.use_rule(json, npc, obj, home_room, npcs)
    rule = leash_rule(json, npc, obj.room, home_room)
    return "room '#{obj.room}' is #{rule}" if rule
    return nil unless obj.data['private'] == true

    owners = owners_of(obj, npcs)
    owners.include?(npc['id']) ? nil : "it is private to #{owners.inspect}"
  end

  def self.leashed?(json, npc, objs)
    npc.key?('needsRooms') || npc.key?('needsAvoidRooms') ||
      json['rooms'].any? { |_, r| r.is_a?(Hash) && r['needsPrivateTo'].is_a?(Array) } ||
      objs.any? { |o| o.data['private'] == true }
  end

  # Rooms reachable from home over `connections` without entering a forbidden room.
  def self.leash_reach(json, npc, home_room)
    seen = [home_room]
    queue = [home_room]
    until queue.empty?
      r = queue.shift
      conns = json.dig('rooms', r, 'connections')
      next unless conns.is_a?(Hash)

      conns.values.flat_map { |v| Array(v) }.each do |n|
        next if !n.is_a?(String) || seen.include?(n) || !json['rooms'].key?(n) || leash_rule(json, npc, n, home_room)

        seen << n
        queue << n
      end
    end
    seen
  end

  def self.collect(item, room_id, out)
    return unless item.is_a?(Hash)

    pos = item['position'].is_a?(Hash) ? item['position'] : {}
    out << Obj.new(id: item['id'], room: room_id, data: item, x: pos['x'].to_f, y: pos['y'].to_f)
    Array(item['contents']).each { |c| collect(c, room_id, out) }
    Array(item['itemsHeld']).each { |c| collect(c, room_id, out) }
  end

  # Shared PCs (NPC_NEEDS_SYSTEM 5.14): affordance.shared and affordance.busyBlocksFitting.
  def self.check_shared(objs, npcs, issues)
    # Every shared PC, plus any other object a busyBlocksFitting watches: id => the first to name it
    watched_at = {}
    objs.each do |o|
      aff = o.data['affordance']
      next unless aff.is_a?(Hash)

      where = "object '#{o.id || o.data['name']}' affordance"
      watched_at[o] ||= "#{where}.shared" if aff['shared'] == true
      if aff.key?('shared')
        if ![true, false].include?(aff['shared'])
          issues << "❌ ERROR: #{where}.shared must be true or false."
        elsif aff['shared'] && o.data.key?('owner')
          issues << "❌ ERROR: #{where}.shared cannot be combined with owner: an owned PC is one person's. Drop one of them."
        end
      end
      next unless aff.key?('busyBlocksFitting')

      cfg = aff['busyBlocksFitting']
      next if cfg == false

      unless cfg == true || (cfg.is_a?(Hash) && %w[hint of].all? { |k| !cfg.key?(k) || (cfg[k].is_a?(String) && !cfg[k].empty?) })
        issues << "❌ ERROR: #{where}.busyBlocksFitting must be true or an object { hint, of } of non-empty strings."
        next
      end
      watched = cfg.is_a?(Hash) && cfg['of'] ? objs.find { |x| x.id == cfg['of'] } : o
      if watched.nil?
        issues << "❌ ERROR: #{where}.busyBlocksFitting.of names '#{cfg['of']}', which is no object."
      elsif list(watched.data['affordance'].is_a?(Hash) ? watched.data['affordance']['satisfies'] : nil).empty?
        issues << "⚠️ WARNING: #{where}.busyBlocksFitting watches an object that satisfies no need, so nobody uses it and nothing is ever refused."
      end
      issues << "⚠️ WARNING: #{where}.busyBlocksFitting does nothing without requiresItem on the same object." unless o.data['requiresItem']
      watched_at[watched] ||= "#{where}.busyBlocksFitting" if watched
    end
    watched_at.each { |watched, where| check_sitters(where, watched, npcs, issues) }
  end

  # A sitter with nothing running gets up after a refused try, except one the story holds in the
  # seat. At a shared PC that is somebody's needsHome, say so too: that person sits there.
  def self.check_sitters(where, watched, npcs, issues)
    shared = watched.data['affordance'].is_a?(Hash) && watched.data['affordance']['shared'] == true
    npcs.each do |_room, npc|
      next unless watched.id && npc['needsHome'] == watched.id

      held = list(npc['eventMappings']).any? { |m| m.is_a?(Hash) && %w[suspend suspend_at_post].include?(m['needs']) }
      next unless held || shared

      why = held ? 'is never moved while the story holds them there (suspend or suspend_at_post)' : 'can be found sitting at this shared PC'
      issues << "⚠️ WARNING: #{where}: NPC '#{npc['id']}' sits at '#{watched.id}' (needsHome) and #{why}; it counts as in use while they sit."
    end
  end

  def self.list(v)
    v.is_a?(Array) ? v : (v.nil? ? [] : [v])
  end

  # E-Gate: the NPC has scenario permission to unlock `room` (its `unlockable` names it, or an
  # `unlockDoor` eventMapping does). Mirrors the client adapter's npcMayUnlock. eventMappings is an
  # array of hashes only: the server keys it by index and reads Array(...), so a pattern->config
  # hash never matches there and is refused.
  def self.npc_may_unlock?(npc, room)
    return false unless npc.is_a?(Hash)
    return true if list(npc['unlockable']).include?(room)
    maps = npc['eventMappings']
    return false unless maps.is_a?(Array)
    maps.each do |m|
      next unless m.is_a?(Hash)
      return true if list(m['unlockDoor']).include?(room)
    end
    false
  end

  # Slice 22: revealOutput or a print command's producer as a list of non-empty id strings.
  def self.printer_list(v)
    (v.is_a?(Array) ? v : [v]).select { |x| x.is_a?(String) && !x.empty? }
  end

  # needsDepartLimit (scenario level): { count, windowS }, how many needs NPCs may leave their posts
  # together before the next own-routine leaver waits (systems/npc-needs-depart-limit.js). The engine
  # treats a bad shape as off, so it is an error here.
  DEPART_LIMIT_KEYS = %w[count windowS].freeze

  def self.check_depart_limit(json, npcs, issues)
    return unless json.key?('needsDepartLimit')

    v = json['needsDepartLimit']
    unless v.is_a?(Hash)
      issues << "❌ ERROR: needsDepartLimit must be an object { \"count\": 1-50, \"windowS\": seconds above 0, at most 600 }."
      return
    end
    extra = v.keys.reject { |k| DEPART_LIMIT_KEYS.include?(k) || k.start_with?('_') }
    issues << "❌ ERROR: needsDepartLimit has unknown field(s) #{extra.join(', ')}; only count and windowS." unless extra.empty?
    c = v['count']
    unless c.is_a?(Integer) && c.between?(1, 50)
      issues << '❌ ERROR: needsDepartLimit.count must be a whole number from 1 to 50.'
    end
    w = v['windowS']
    unless w.is_a?(Numeric) && w.positive? && w <= 600
      issues << '❌ ERROR: needsDepartLimit.windowS must be a number of seconds above 0, at most 600.'
    end
    return if npcs.any? { |_room, n| n['needs'].is_a?(Hash) && !n['needs'].empty? }

    issues << '⚠️ WARNING: needsDepartLimit is set but no NPC has needs, so it does nothing.'
  end

  # needsMinHomeS: a stay at home between a job and the next need pick (seconds of the needs clock).
  def self.check_min_home(npc, issues)
    return unless npc.key?('needsMinHomeS')

    v = npc['needsMinHomeS']
    unless v.is_a?(Numeric) && v.between?(0, 300)
      issues << "❌ ERROR: NPC '#{npc['id']}' needsMinHomeS must be a number of seconds from 0 to 300."
    end
    return if npc['needs'].is_a?(Hash) && !npc['needs'].empty?

    issues << "⚠️ WARNING: NPC '#{npc['id']}' sets needsMinHomeS but has no needs, so it does nothing."
  end

  def self.check_npc(json, npc, npc_room, objs, issues, npcs = [])
    nid = npc['id']
    needs = npc['needs']
    interests = npc['interests']
    check_min_home(npc, issues)
    return unless needs.is_a?(Hash) || interests.is_a?(Hash)

    where = "NPC '#{nid}'"
    patrol = npc.dig('behavior', 'patrol', 'enabled') == true
    issues << "❌ ERROR: #{where} declares needs/interests and behavior.patrol.enabled: true; a needs NPC must not patrol (the needs loop owns its movement)." if patrol
    # Slice 14: balking and parked needs
    if npc.key?('maxQueue') && !(npc['maxQueue'].is_a?(Integer) && npc['maxQueue'] >= 0)
      issues << "❌ ERROR: #{where} maxQueue must be a whole number >= 0 (0 never queues; unset is no limit)."
    end
    if npc.key?('needsDeferMin') && !(npc['needsDeferMin'].is_a?(Numeric) && npc['needsDeferMin'].positive? && npc['needsDeferMin'] <= 120)
      issues << "❌ ERROR: #{where} needsDeferMin must be minutes > 0 and <= 120 (default 4)."
    end

    by_id = objs.select(&:id).group_by(&:id)
    home = npc['needsHome']
    home_room = npc_room
    if home.is_a?(String)
      h = by_id[home]&.first
      if h.nil?
        issues << "❌ ERROR: #{where} needsHome '#{home}' is not an object id in this scenario."
      else
        home_room = h.room
      end
    elsif home.is_a?(Hash)
      home_room = home['room']
      issues << "❌ ERROR: #{where} needsHome room '#{home_room}' does not exist." unless json['rooms'].key?(home_room)
    end

    leashed = leashed?(json, npc, objs)
    if leashed
      %w[needsRooms needsAvoidRooms].each do |f|
        next unless npc.key?(f)

        unless npc[f].is_a?(Array)
          issues << "❌ ERROR: #{where} #{f} must be a list of room ids."
          next
        end
        npc[f].each { |r| issues << "❌ ERROR: #{where} #{f} names unknown room '#{r}'." unless json['rooms'].key?(r) }
      end
      if Array(npc['needsAvoidRooms']).include?(home_room)
        issues << "❌ ERROR: #{where} needsAvoidRooms lists its own home room '#{home_room}'; the home room is always allowed."
      end
      priv = json.dig('rooms', home_room, 'needsPrivateTo')
      if priv.is_a?(Array) && !priv.include?(nid)
        issues << "❌ ERROR: #{where} home room '#{home_room}' is needsPrivateTo #{priv.inspect}, which does not list it."
      end
      if home.is_a?(String) && (h = by_id[home]&.first) && h.data['private'] == true && !owners_of(h, npcs).include?(nid)
        issues << "❌ ERROR: #{where} needsHome '#{home}' is private to #{owners_of(h, npcs).inspect}."
      end
      reach = leash_reach(json, npc, home_room)
    end

    (npc['onUse'].is_a?(Hash) ? npc['onUse'] : {}).each do |oid, hook|
      issues << "❌ ERROR: #{where} onUse names '#{oid}', which is not an object id in this scenario." unless by_id.key?(oid)
      raw = hook.is_a?(Hash) ? hook['revealOutput'] : nil
      next if raw.nil?

      # Slice 22: a producer id or a list of them, in preference order
      prods = raw.is_a?(Array) ? raw : [raw]
      if raw.is_a?(Array) && raw.empty?
        issues << "❌ ERROR: #{where} onUse '#{oid}' revealOutput is an empty list; name one producer or more."
        next
      end
      issues << "⚠️ WARNING: #{where} onUse '#{oid}' revealOutput lists a producer twice; the second is never used." if prods.uniq.length < prods.length
      prods.uniq.each do |prod|
        if !prod.is_a?(String) || !by_id.key?(prod)
          issues << "❌ ERROR: #{where} onUse '#{oid}' revealOutput names '#{prod}', which is not an object id in this scenario."
        elsif objs.none? { |o| o.data['outputOf'] == prod }
          issues << "⚠️ WARNING: #{where} onUse '#{oid}' revealOutput names '#{prod}', but no object has outputOf '#{prod}'; every print shows only a cosmetic copy."
        end
      end
    end
    has_on_use = npc['onUse'].is_a?(Hash) && !npc['onUse'].empty?

    (needs.is_a?(Hash) ? needs : {}).each do |name, n|
      unless n.is_a?(Hash)
        issues << "❌ ERROR: #{where} need '#{name}' must be an object."
        next
      end
      decay = n['decayPerMin']
      urgent = n['urgentAt']
      initial = n.key?('initial') ? n['initial'] : 100
      issues << "❌ ERROR: #{where} need '#{name}' decayPerMin must be a number > 0 and <= 600." unless decay.is_a?(Numeric) && decay > 0 && decay <= 600
      issues << "❌ ERROR: #{where} need '#{name}' urgentAt must be a number from 1 to 99." unless urgent.is_a?(Numeric) && urgent >= 1 && urgent <= 99
      issues << "❌ ERROR: #{where} need '#{name}' initial must be 0 to 100." unless initial.is_a?(Numeric) && initial >= 0 && initial <= 100
      if n.key?('weight') && !(n['weight'].is_a?(Numeric) && n['weight'] >= 0.1 && n['weight'] <= 10)
        issues << "❌ ERROR: #{where} need '#{name}' weight must be 0.1 to 10."
      end
      if n.key?('jitterPct') && !(n['jitterPct'].is_a?(Numeric) && n['jitterPct'] >= 0 && n['jitterPct'] <= 50)
        issues << "❌ ERROR: #{where} need '#{name}' jitterPct must be 0 to 50."
      end
      if n.key?('deferrable')
        if n['deferrable'] != true && n['deferrable'] != false
          issues << "❌ ERROR: #{where} need '#{name}' deferrable must be true or false."
        elsif n['deferrable'] == false && ENVIRONMENTAL_NEEDS.include?(name)
          issues << "⚠️ WARNING: #{where} need '#{name}' is deferrable: false; the NPC will walk past anyone it avoids and join any queue for it. That is meant for story needs (rounds, a delivery), rarely for #{name}."
        end
      end
      next unless decay.is_a?(Numeric) && decay > 0 && urgent.is_a?(Numeric) && initial.is_a?(Numeric)

      targets = objs.select { |o| o.data['affordance'].is_a?(Hash) && list(o.data['affordance']['satisfies']).include?(name) }
      # Access slice 9.2 (ACCESS_MODEL_SLICE_9_2_PLAN.md 5.2): a judged need never uses another
      # NPC's desk, so those are not its targets
      if BreakEscape::AccessWork.judged?(json, npc, name)
        targets = targets.reject do |o|
          o.id != npc['needsHome'] && !BreakEscape::AccessWork.shared_desk_for?(json, o.data, name) && BreakEscape::AccessWork.desk?(json, o.data)
        end
      end
      # Sub-slice C (plan 8.1): the own workstation is a social_media source whatever its affordance
      if name == 'social_media' && BreakEscape::AccessWork.social_station?(json, npc, name)
        own = objs.find { |o| o.id == npc['needsHome'] }
        targets |= [own] if own
      end
      # social_media is met by a phone (sub-slice C), so no object need satisfy it; an NPC with
      # "phone": false still needs one (plan 10, review R1 m6)
      next if targets.empty? && name == 'social_media' && npc['phone'] != false
      if targets.empty?
        issues << "❌ ERROR: #{where} need '#{name}' has no object whose affordance.satisfies it; the NPC could never act on it."
        next
      end
      if leashed
        excluded = targets.map { |t| [t, use_rule(json, npc, t, home_room, npcs)] }.select { |_, why| why }
        if excluded.length == targets.length
          # The phone still meets social_media when every place is excluded (npc-needs.js
          # _socialCandidate falls back to it), so only an NPC with "phone": false is stuck
          next if name == 'social_media' && npc['phone'] != false

          why = excluded.map { |t, w| "'#{t.id}' (#{w})" }.join(', ')
          issues << "❌ ERROR: #{where} need '#{name}' is impossible under its room leash: every object that satisfies it is excluded: #{why}."
          next
        end
        targets -= excluded.map(&:first)
        targets.each do |t|
          next if t.room.nil? || reach.include?(t.room)

          issues << "⚠️ WARNING: #{where} need '#{name}' target '#{t.id}' in room '#{t.room}' can only be reached through a room its leash forbids; the engine will skip it."
        end
      end
      nearest = targets.find { |o| o.room == home_room } || targets.first
      restores = nearest.data['affordance'].is_a?(Hash) ? nearest.data['affordance']['restores'].to_f : 0.0
      # Sub-slice C (plan 8.1): a social_media use at the own PC restores socialUse's amount
      if name == 'social_media' && nearest.id == npc['needsHome'] && BreakEscape::AccessWork.social_station?(json, npc, name)
        su = npc['socialUse'].is_a?(Hash) ? npc['socialUse']['restores'] : nil
        restores = su.is_a?(Numeric) ? su.to_f : BreakEscape::AccessWork::SOCIAL_RESTORES.to_f
      end
      t1 = [(initial - urgent) / decay.to_f, 0].max
      p_min = ([100, urgent + restores].min - urgent) / decay.to_f
      issues << "ℹ️ NPC needs #{nid}.#{name}: T1 = #{t1.round(2)} min to first use, P = #{p_min.round(2)} min between uses (via '#{nearest.id}', restores #{restores.round})."
      if has_on_use && t1 > T1_WARN_MIN && name != CALL_NEED
        issues << "⚠️ WARNING: #{where} need '#{name}' first fires after #{t1.round(1)} min (T1 > #{T1_WARN_MIN.round} min) and the NPC has an onUse hook; lower initial or raise decayPerMin, or a player may never see the beat."
      end
      targets.each do |t|
        next if own_room_of?(json, t.room, nid)   # served offstage by the own-room gate; never walked to

        room_warnings(json, where, "need '#{name}' target '#{t.id}'", t, home_room, issues, known_for?(npc, t.room, name))
      end
    end

    check_known_rooms(json, npc, where, home_room, needs, objs, npcs, issues) if npc.key?('needsKnownRooms')

    (interests.is_a?(Hash) ? interests : {}).each do |tag, raw|
      w = raw.is_a?(Hash) ? raw['weight'] : raw
      issues << "❌ ERROR: #{where} interest '#{tag}' weight must be a number from 0.1 to 10." unless w.is_a?(Numeric) && w >= 0.1 && w <= 10
      items = objs.select { |o| o.data['needsTag'] == tag }
      accepters = objs.select { |o| o.data['affordance'].is_a?(Hash) && list(o.data['affordance']['accepts']).include?(tag) }
      issues << "❌ ERROR: #{where} interest '#{tag}' has no item with needsTag '#{tag}' anywhere in the scenario." if items.empty?
      # noticeRadius (q53 f): tiles from where the NPC stands within which it sees a tagged item (default 24)
      if raw.is_a?(Hash) && raw.key?('noticeRadius')
        nr = raw['noticeRadius']
        if !(nr.is_a?(Numeric) && nr >= 0.5 && nr <= 100)
          issues << "❌ ERROR: #{where} interest '#{tag}' noticeRadius must be a number of tiles from 0.5 to 100 (default 24)."
        elsif nr < 2
          issues << "⚠️ WARNING: #{where} interest '#{tag}' noticeRadius #{nr} is under 2 tiles: the NPC sees only an item dropped almost at its feet."
        end
      end
      # A notice room wider than the radius is cut short silently: from one corner the NPC
      # does not see an item in the far corner (review R1, F1). Default 24 tiles.
      given = raw.is_a?(Hash) && raw['noticeRadius'].is_a?(Numeric) && raw['noticeRadius'] >= 0.5 && raw['noticeRadius'] <= 100
      radius = given ? raw['noticeRadius'] : NOTICE_RADIUS_TILES
      seen_rooms = raw.is_a?(Hash) && raw['noticeRooms'].is_a?(Array) ? raw['noticeRooms'] : [home_room]
      seen_rooms.each do |r|
        room = r && json['rooms'].is_a?(Hash) ? json['rooms'][r] : nil
        dims = room.is_a?(Hash) ? room_tiles(room['type']) : nil
        next unless dims

        # The tilemap size, walls included, so it errs towards warning (code review R2, n4)
        diag = Math.hypot(dims[0], dims[1])
        next unless radius < diag

        what = given ? "noticeRadius #{radius}" : "the default noticeRadius (#{NOTICE_RADIUS_TILES})"
        issues << "⚠️ WARNING: #{where} interest '#{tag}': #{what} tiles is less than notice room '#{r}' (#{dims[0]} x #{dims[1]} tiles, #{diag.round(1)} across), so from one end of it the NPC does not see an item at the other. #{diag.ceil <= 100 ? "Set noticeRadius to #{diag.ceil} or more if the whole room should count." : 'Even the largest noticeRadius (100) does not span it; list a smaller noticeRooms set or accept the cut.'}"
      end
      if leashed && raw.is_a?(Hash) && raw['noticeRooms'].is_a?(Array)
        raw['noticeRooms'].each do |r|
          rule = leash_rule(json, npc, r, home_room)
          issues << "⚠️ WARNING: #{where} interest '#{tag}' noticeRooms names room '#{r}', which its leash forbids (#{rule})." if rule
        end
      end
      if leashed && !accepters.empty?
        kept = accepters.reject { |t| leash_rule(json, npc, t.room, home_room) }
        if kept.empty?
          issues << "❌ ERROR: #{where} interest '#{tag}' is impossible under its room leash: every accepting object is in a room it may not enter (#{accepters.map(&:id).inspect})."
          next
        end
        accepters = kept
        free_items = items.reject { |i| leash_rule(json, npc, i.room, home_room) }
        if !items.empty? && free_items.empty?
          issues << "⚠️ WARNING: #{where} interest '#{tag}' items all sit in rooms its leash forbids; it will never fetch one."
        end
      end
      if accepters.empty?
        issues << "❌ ERROR: #{where} interest '#{tag}' has no object whose affordance.accepts includes '#{tag}'; a collected item would have nowhere to go."
      else
        accepters.each { |t| room_warnings(json, where, "interest '#{tag}' accepting object '#{t.id}'", t, home_room, issues) }
        carry_receptacle_loaded(where, tag, accepters, [npc_room, home_room], issues, json: json)
      end
      next if items.empty?

      notice = raw.is_a?(Hash) && raw['noticeRooms'].is_a?(Array) ? raw['noticeRooms'] : [home_room]
      if raw.is_a?(Hash) && raw['noticeRooms'].is_a?(Array)
        raw['noticeRooms'].each { |r| issues << "❌ ERROR: #{where} interest '#{tag}' noticeRooms names unknown room '#{r}'." unless json['rooms'].key?(r) }
      end
      item_rooms = items.map(&:room).compact.uniq
      next unless (item_rooms & notice).empty? && !item_rooms.empty?

      if items.all? { |i| i.data['droppable'] == true }
        issues << "ℹ️ NPC needs #{nid}.#{tag}: tagged items start outside #{notice.inspect}; the player must drop one in #{notice.join(' or ')}."
      else
        issues << "⚠️ WARNING: #{where} interest '#{tag}' only notices #{notice.inspect} but items with that tag sit in #{item_rooms.inspect}; the NPC will not see them there."
      end
    end
  end

  # ── reveal slots and carry outcomes (OFFICE_LIFE_PLAN 2.2 Part A, slice 7) ──
  # A slot is a declared object with outputOf and an engine-owned revealOnGlobal: the engine sets
  # that global true on reveal and false on stow, so nothing else may use it. A non-takeable
  # readable notes* slot must read in place (readDisplay gameDisplay): the notes minigame removes
  # what it opens, so the slot could never cycle. onDeliver only affects slots.
  def self.check_slots(json, objs, issues)
    slots = objs.select { |o| o.data.key?('outputOf') }
    by_id = objs.group_by(&:id)
    slots.each do |o|
      d = o.data
      label = "slot '#{o.id || d['name']}'"
      issues << "❌ ERROR: #{label} has no id; reveal slots are revealed and stowed by id." if o.id.to_s.empty?
      unless d['outputOf'].is_a?(String) && by_id.key?(d['outputOf'])
        issues << "❌ ERROR: #{label} outputOf names '#{d['outputOf']}', which is not an object id in this scenario."
      end
      g = d['revealOnGlobal']
      unless g.is_a?(String) && !g.empty?
        issues << "❌ ERROR: #{label} has outputOf but no revealOnGlobal; the engine shows and files a slot through its own global."
        next
      end
      others = objs.reject { |x| x.equal?(o) }.select { |x| x.data['revealOnGlobal'] == g }
      issues << "❌ ERROR: #{label} revealOnGlobal '#{g}' is shared with #{others.map(&:id).inspect}; each slot needs its own global." unless others.empty?
      if global_used_elsewhere?(json, g)
        issues << "❌ ERROR: #{label} revealOnGlobal '#{g}' is used elsewhere in the scenario; the engine owns it (true on reveal, false on stow), so no condition or mapping may read or set it."
      end
      if d['readable'] == true && d['type'].to_s.start_with?('notes') && d['takeable'] != true && d['readDisplay'] != 'gameDisplay'
        issues << "❌ ERROR: #{label} is a non-takeable readable #{d['type']} without readDisplay \"gameDisplay\"; the notes minigame removes what it opens, so the slot would vanish on first read. Add \"readDisplay\": \"gameDisplay\" (reads in place) or make it takeable (one beat)."
      end
    end
    slots.group_by { |o| o.data['outputOf'] }.each do |prod, list|
      takeable = list.count { |o| o.data['takeable'] == true }
      cycling = list.length - takeable
      issues << "ℹ️ Reveal slots for '#{prod}': #{list.length} (#{takeable} takeable, one beat each; #{cycling} read in place and cycle). Used in id order: #{list.map(&:id).sort.inspect}."
    end
    slot_tags = slots.map { |o| o.data['needsTag'] }.compact
    objs.each do |o|
      aff = o.data['affordance']
      next unless aff.is_a?(Hash) && aff.key?('onDeliver')

      unless %w[place stow].include?(aff['onDeliver'])
        issues << "❌ ERROR: object '#{o.id}' affordance.onDeliver must be \"place\" or \"stow\"."
        next
      end
      next unless (list(aff['accepts']) & slot_tags).empty?

      issues << "⚠️ WARNING: object '#{o.id}' sets affordance.onDeliver, but no slot's needsTag is in its accepts; onDeliver only affects reveal slots (plain items are always consumed)."
    end
  end

  # ── left-behind items (OFFICE_LIFE_PLAN 2.10, slice 11) ─────────────────
  # A declared item with leftBehindChance is a slot by Part A's definition: the engine shows
  # it at its owner's post on a real leave (seeded roll under leftBehindChance) and stows it on
  # return, through its own revealOnGlobal. Its owner is a single NPC id (owner). Same global and
  # read-in-place rules as a reveal slot.
  def self.check_left_behind(json, npcs, objs, issues)
    by_npc = npcs.to_h { |room_id, n| [n['id'], [room_id, n]] }
    by_id = objs.group_by(&:id)
    objs.each do |o|
      d = o.data
      next unless d.key?('leftBehindChance')

      label = "left-behind item '#{o.id || d['name']}'"
      issues << "❌ ERROR: #{label} has no id; left-behind items are shown and stowed by id." if o.id.to_s.empty?
      issues << "❌ ERROR: #{label} has both outputOf and leftBehindChance; a slot belongs to a producer or an owner, not both." if d.key?('outputOf')
      owner_id = d['owner'].is_a?(String) && !d['owner'].empty? ? d['owner'] : nil
      if owner_id.nil?
        issues << "❌ ERROR: #{label} has leftBehindChance but no owner; only a named owner leaving a post can leave something behind."
      else
        owner = by_npc[owner_id]
        if owner.nil?
          issues << "❌ ERROR: #{label} owner names '#{owner_id}', which is not an NPC id in this scenario."
        elsif owner[1]['needsHome'].nil?
          issues << "❌ ERROR: #{label} owner '#{owner_id}' has no needsHome; only a leave from a post can leave something behind."
        else
          home = owner[1]['needsHome']
          home_room = home.is_a?(Hash) ? home['room'] : by_id[home]&.first&.room
          if home_room && o.room && o.room != home_room
            issues << "⚠️ WARNING: #{label} is in room '#{o.room}', but its owner's post is in '#{home_room}'; it shows wherever it is declared, so put it at the post."
          end
        end
      end
      c = d['leftBehindChance']
      if !c.is_a?(Numeric) || c.negative? || c > 1
        issues << "❌ ERROR: #{label} leftBehindChance must be a number from 0 to 1."
      end
      g = d['revealOnGlobal']
      unless g.is_a?(String) && !g.empty?
        issues << "❌ ERROR: #{label} has leftBehindChance but no revealOnGlobal; the engine shows and stows it through its own global."
        next
      end
      others = objs.reject { |x| x.equal?(o) }.select { |x| x.data['revealOnGlobal'] == g }
      issues << "❌ ERROR: #{label} revealOnGlobal '#{g}' is shared with #{others.map(&:id).inspect}; each left-behind item needs its own global." unless others.empty?
      if global_used_elsewhere?(json, g)
        issues << "❌ ERROR: #{label} revealOnGlobal '#{g}' is used elsewhere in the scenario; the engine owns it (true when left, false when collected), so no condition or mapping may read or set it."
      end
      if d['readable'] == true && d['type'].to_s.start_with?('notes') && d['takeable'] != true && d['readDisplay'] != 'gameDisplay'
        issues << "❌ ERROR: #{label} is a non-takeable readable #{d['type']} without readDisplay \"gameDisplay\"; the notes minigame removes what it opens. Add \"readDisplay\": \"gameDisplay\" or make it takeable (one beat)."
      end
      beat = d['takeable'] == true ? 'takeable: one beat, gone for good once taken' : 'not takeable: repeats on later leaves'
      issues << "ℹ️ Left-behind item '#{o.id}' (#{d['owner']}, chance #{c.inspect}): #{beat}."
    end
  end

  # Any string in the scenario (conditions, mappings, ink-free fields) naming the global, other than
  # the slots' own revealOnGlobal and the globalVariables declaration.
  def self.global_used_elsewhere?(json, name)
    re = /(?<![A-Za-z0-9_])#{Regexp.escape(name)}(?![A-Za-z0-9_])/
    walk = lambda do |v, key|
      case v
      when Hash then v.any? { |k, x| k != 'globalVariables' && (re.match?(k.to_s) && key != 'globalVariables' ? true : walk.call(x, k)) }
      when Array then v.any? { |x| walk.call(x, key) }
      when String then key != 'revealOnGlobal' && re.match?(v)
      else false
      end
    end
    walk.call(json, nil)
  end

  # True when a door into `room` has an ownRoom gate naming the NPC.
  def self.own_room_of?(json, room, npc_id)
    json['rooms'].is_a?(Hash) && json['rooms'].values.any? do |r|
      r.is_a?(Hash) && Array(r['doors']).any? do |d|
        d.is_a?(Hash) && d['connectedRoom'] == room && d['gate'].is_a?(Hash) && d['gate']['ownRoom'] == true &&
          list(d['gate']['openFor']).include?(npc_id)
      end
    end
  end

  def self.known_for?(npc, room, need)
    k = npc['needsKnownRooms']
    k.is_a?(Hash) && k[room].is_a?(Array) && k[room].include?(need)
  end

  # The doors[] entries on the doorway an NPC would use to reach `room` from one of `sources`: an
  # entry in the source room that leads to `room`, or one in `room` that leads back to the source
  # (doors.js reads the entry of whichever room's sprite it builds). Other neighbours do not count.
  def self.known_room_doorway_entries(json, room, sources)
    near = sources.select { |s| s != room && connected?(json, s, room) }
    json['rooms'].flat_map do |rid, r|
      next [] unless r.is_a?(Hash)

      Array(r['doors']).select do |d|
        d.is_a?(Hash) && ((near.include?(rid) && d['connectedRoom'] == room) || (rid == room && near.include?(d['connectedRoom'])))
      end
    end
  end

  def self.connected?(json, a, b)
    [[a, b], [b, a]].any? do |x, y|
      conns = json.dig('rooms', x, 'connections')
      conns.is_a?(Hash) && conns.values.flat_map { |v| Array(v) }.include?(y)
    end
  end

  def self.each_hash(node, &blk)
    case node
    when Hash
      yield node
      node.each_value { |v| each_hash(v, &blk) }
    when Array
      node.each { |v| each_hash(v, &blk) }
    end
  end

  # needsKnownRooms (NPC_UNLOADED_ROOM_PLAN section 5): room id => need names. Errors 1-7, plus the
  # holds-NPCs warning.
  def self.check_known_rooms(json, npc, where, home_room, needs, objs, npcs, issues)
    kr = npc['needsKnownRooms']
    unless kr.is_a?(Hash)
      issues << "❌ ERROR: #{where} needsKnownRooms must be an object of room id to a list of need names."
      return
    end

    start = json['startRoom']
    reach = leash_reach(json, npc, home_room)
    sources = [home_room]
    sources << start if start.is_a?(String) && start != home_room && reach.include?(start)
    kr.each do |room, list|
      tag = "#{where} needsKnownRooms room '#{room}'"
      unless list.is_a?(Array) && !list.empty? && list.all? { |n| n.is_a?(String) }
        issues << "❌ ERROR: #{tag} must list one or more need names."
        next
      end
      r = json.dig('rooms', room)
      if !r.is_a?(Hash)
        issues << "❌ ERROR: #{tag} does not exist."
        next
      end
      if npc['eventMappings'].is_a?(Hash) && npc['eventMappings'].values.any? { |m| m.is_a?(Hash) && list(m['unlockDoor']).include?(room) }
        issues << "❌ ERROR: #{tag} relies on an unlockDoor in a hash-shaped eventMappings; the server reads eventMappings as an array only (keyed by index), so it refuses that unlock. Make eventMappings an array."
      end
      # An own room (gate.ownRoom naming the NPC): the guest goes in offstage and never asks the
      # server, so no unlock permission is needed (check_own_rooms errors if one is listed)
      own_doorway = known_room_doorway_entries(json, room, sources).any? do |d|
        d['gate'].is_a?(Hash) && d['gate']['ownRoom'] == true && list(d.dig('gate', 'openFor')).include?(npc['id'])
      end
      issues << "❌ ERROR: #{tag} is locked; an NPC only opens an unlocked, shut room, unless the NPC has permission (unlockable or an unlockDoor mapping)." if r['locked'] == true && !npc_may_unlock?(npc, room) && !own_doorway
      list.each do |need|
        if !(needs.is_a?(Hash) && needs.key?(need))
          issues << "❌ ERROR: #{tag} lists need '#{need}', which is not one of the NPC's needs."
        elsif objs.none? { |o| o.room == room && o.data['affordance'].is_a?(Hash) && list(o.data['affordance']['satisfies']).include?(need) }
          issues << "❌ ERROR: #{tag} lists need '#{need}', but no object in that room satisfies it."
        end
      end
      unless sources.any? { |s| s != room && connected?(json, s, room) }
        issues << "❌ ERROR: #{tag} is not one door from the NPC's home room '#{home_room}'#{start ? " or the start room '#{start}'" : ''}; the trip starts from a room the NPC can be in with that room loaded."
      end
      if (why = leash_rule(json, npc, room, home_room))
        issues << "❌ ERROR: #{tag} is #{why}; the leash forbids the NPC entering it."
      end
      doorway = known_room_doorway_entries(json, room, sources)
      gates = doorway.select { |d| d['gate'].is_a?(Hash) && d['gate']['enabled'] != false }
      if gates.any? { |d| !list(d.dig('gate', 'openFor')).include?(npc['id']) }
        issues << "❌ ERROR: #{tag} has a gated door on the doorway the NPC would use; a gate is the player's to pass, so an NPC not on the gate's openFor may not open it."
      elsif own_doorway
        # Own room: check_own_rooms (validate_scenario.rb) holds its rules; the gate always splits
        # and the client plans the trip from gate.ownRoom alone
        nil
      elsif !gates.empty? || (r['locked'] == true && npc_may_unlock?(npc, room))
        # The gate/locked-room route takes BOTH halves: the NPC on the gate's openFor and permitted
        # to unlock the room, and a gate that splits the rooms (else her unlock would open the room
        # for the player for good). Either half alone fails at runtime (a 403 on the room load, or an
        # unsplit unlock) and is refused here.
        locked_ok = r['locked'] == true && npc_may_unlock?(npc, room)
        if gates.empty?
          issues << "❌ ERROR: #{tag} is locked with an unlock permission but its doorway has no gate whose openFor names the NPC; without the gate her unlock opens the room for the player for good. Add the gate, or make the room unlocked."
        elsif !locked_ok
          issues << "❌ ERROR: #{tag} has a gate naming the NPC on its openFor but the room is not locked with an unlock permission (unlockable or an unlockDoor mapping naming the room); the gate route needs both halves, and a gate alone fails the room load."
        else
          owned = scenario_server_owned_globals(json)
          if !BreakEscape::ServerEvidence.split_gate_into?(json, room, ->(n) { owned.include?(n.to_s) })
            issues << "❌ ERROR: #{tag} has a gate that does not split the rooms: its playerMayPassIf must be a server-owned global (or the scenario needs a room rfid_cloner), and every NPC that can open the room must be on the gate's openFor; otherwise her unlock opens the room for the player for good."
          elsif gates.none? { |d| d.dig('gate', 'playerMayPassIf').is_a?(String) && !d.dig('gate', 'playerMayPassIf').empty? }
            # The page's bootstrap strips room objects, so the client cannot see a cloner; it plans
            # the trip only from the gate's own playerMayPassIf (E-Gate R2 m1). The server would split
            # on the cloner alone, but the NPC would then park with no message.
            issues << "❌ ERROR: #{tag} has a gate that splits only through a room rfid_cloner; the client reads only the gate's own playerMayPassIf, so set a non-empty playerMayPassIf on the gate (a server-owned global, or any global name the cloner path credits) or the NPC never plans the trip."
          end
        end
      end
      if doorway.any? { |d| d['locked'] == true }
        issues << "❌ ERROR: #{tag} has a doors[] entry with locked: true on the doorway the NPC would use; the door stays locked though the room is not, and the NPC's open is refused."
      end
      each_hash(json['objectives']) do |h|
        next unless h['type'] == 'unlock_room' && h['targetRoom'] == room

        issues << "❌ ERROR: #{tag} is the targetRoom of unlock_room task '#{h['taskId']}'; a bridged NPC open of a locked room fires door_unlocked_by_npc, which would complete the task without the player earning it (and the client has no unlocked-room list to reconcile it from on a reload)."
      end
      each_hash(json) do |h|
        pat = h['eventPattern']
        next unless pat.is_a?(String) && pat =~ /\Adoor_(unlocked|opened)(:|\z)/

        text = "#{pat} #{h['condition']}"
        q = "['\"]#{Regexp.escape(room)}['\"]"
        field = '(?:connectedRoom|roomId)'
        named = text =~ /#{field}\s*={2,3}\s*#{q}/ || text =~ /#{q}\s*={2,3}\s*[\w.]*#{field}\b/ ||
                text =~ /\[[^\]]*#{q}[^\]]*\]\.includes\(\s*[\w.]*#{field}\b/
        next unless named || pat =~ /:#{Regexp.escape(room)}\z/

        issues << "❌ ERROR: #{tag} is named by an eventMapping on #{pat}; an NPC open removes the door, so the player can never fire this until a reload."
      end
      held = json['rooms'].dig(room, 'npcs')
      issues << "⚠️ WARNING: #{tag} holds NPCs; opening it records them as met for the player." if held.is_a?(Array) && !held.empty?
    end
  end

  # Carry lever: a dropped item an NPC is interested in is only noticed and delivered if a receptacle
  # for its tag is among the objects the needs system can see. Mirrors the runtime: the system reads
  # world.listObjects(), which covers loaded rooms only (npc-needs.js listObjects ~5943-5960), and
  # _carryCandidate (~3536-3538) returns null when no loaded object has affordance.accepts including
  # the tag. The NPC's own room (where it spawns) and its home room (needsHome object's room, or
  # needsHome.room) are the rooms loaded with it; any other room may never have been loaded.
  #
  # A scenario with "roomPreload": true also loads the rooms the player can reach without a lock or gate
  # (preview components), so for it the loaded set is the preview component of each of those rooms and the
  # warning stays only when the receptacle sits behind a lock or gate (ROOM_PRELOAD_PLAN section 6).
  def self.carry_receptacle_loaded(where, tag, accepters, loaded_rooms, issues, json: nil)
    rooms = loaded_rooms.compact.uniq
    if json.is_a?(Hash) && json['roomPreload'] == true
      rooms = ValidateRoomPreload.preview_component(json, rooms)
      return if accepters.any? { |t| t.room.nil? || rooms.include?(t.room) }

      found = accepters.map(&:room).compact.uniq
      issues << "⚠️ WARNING: #{where} interest '#{tag}': no receptacle accepting it in a room preloaded with them; receptacle only in " \
                "#{found.map { |r| "'#{r}'" }.join(', ')}, which is behind a lock or gate; the NPC ignores dropped items until that room is opened."
      return
    end
    return if accepters.any? { |t| t.room.nil? || rooms.include?(t.room) }

    found = accepters.map(&:room).compact.uniq
    issues << "⚠️ WARNING: #{where} interest '#{tag}': no receptacle accepting it in a room loaded with them (#{rooms.join(', ')}); found only in #{found.join(', ')}. Dropped items may be ignored if that room has not been visited yet (fine if every route from the start passes through it)."
  end

  # A target in another room may be unloaded when needed (rooms load lazily and the
  # system only sees loaded rooms); behind a locked room it may be unreachable.
  def self.room_warnings(json, where, what, target, home_room, issues, known = false)
    return if target.room.nil? || target.room == home_room

    # A room the NPC knows to open (needsKnownRooms) is loaded by its own trip, so no unloaded warning
    issues << "⚠️ WARNING: #{where} #{what} is in room '#{target.room}', not the NPC's home room '#{home_room}'; it may be unloaded when needed." unless known
    return unless json.dig('rooms', target.room, 'locked') == true

    issues << "⚠️ WARNING: #{where} #{what} is in locked room '#{target.room}'; the NPC cannot reach it until the door is open (the selector skips it until then)."
  end
end
