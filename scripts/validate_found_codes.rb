# frozen_string_literal: true

# codeFoundIn (captured passwords button): a PIN or password lock names the readable objects that
# state its code outright, so the server can list the code once the player has read one. A sign-in
# PC (lockType login) may name them too: each must state, word for word, the password of an account
# the PC admits (authored, or the one a help desk issues). One entry
# point, check_found_codes, called by scripts/validate_scenario.rb beside check_capture_log.
# The objects and text fields read here are the ones the server reads for found Wi-Fi keys
# (app/models/break_escape/found_wifi_keys.rb): rooms' objects and their contents, what people
# hold, and start items; text, observations, postitNote and their *Variants copies.
# Messages never quote a code.
require 'json'
require_relative '../lib/break_escape/access_identities'
require_relative '../lib/break_escape/credential_model'

FOUND_CODE_LOCK_TYPES = %w[pin password].freeze
FOUND_CODE_TEXT_FIELDS = %w[text observations postitNote].freeze

def found_code_texts(obj, fields = FOUND_CODE_TEXT_FIELDS)
  texts = fields.filter_map { |f| obj[f] if obj[f].is_a?(String) }
  obj.each do |key, value|
    next unless key.to_s.end_with?('Variants', 'variants') && value.is_a?(Array)

    value.each do |variant|
      next unless variant.is_a?(Hash)

      fields.each { |f| texts << variant[f] if variant[f].is_a?(String) }
    end
  end
  texts.join("\n")
end

# Read in place and never added to the notes: the page records it from `text` alone.
def found_code_in_view?(obj)
  return false if obj['takeable'] == true
  return true if obj['type'] == 'text_file'

  !!obj['readable'] && obj['addToNotes'] == false
end

# Every object a player can meet: [{ obj:, id:, path:, room:, containers:, carried:, held: }].
# `containers` are the objects around it, outermost first.
def found_code_objects(json_data)
  out = []
  walk = lambda do |list, path, room, containers, carried, held, held_by|
    Array(list).each_with_index do |obj, i|
      next unless obj.is_a?(Hash)

      id = obj['id'].is_a?(String) && !obj['id'].empty? ? obj['id'] : nil
      id ||= "#{held_by}_held_#{i}" if held_by
      here = "#{path}[#{i}]"
      out << { obj: obj, id: id, path: here, room: room, containers: containers, carried: carried, held: held }
      walk.call(obj['contents'], "#{here}.contents", room, containers + [obj], carried, held, nil)
    end
  end
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
  rooms.each do |room_id, room|
    next unless room.is_a?(Hash)

    walk.call(room['objects'], "rooms.#{room_id}.objects", room_id.to_s, [], false, false, nil)
    Array(room['npcs']).each_with_index do |npc, i|
      next unless npc.is_a?(Hash) && !BreakEscape::AccessIdentities.account_only?(npc)

      walk.call(npc['itemsHeld'], "rooms.#{room_id}.npcs[#{i}].itemsHeld", room_id.to_s, [], false, true, npc['id'])
    end
  end
  walk.call(json_data['startItemsInInventory'], 'startItemsInInventory', nil, [], true, false, nil)
  out
end

# Lines of a named source that hold the code and are more than the bare code: what a player's note
# can quote to prove they read it (FoundCodes#code_source_read?).
def found_code_lines(entry, code)
  fields = found_code_in_view?(entry[:obj]) ? %w[text] : FOUND_CODE_TEXT_FIELDS
  found_code_texts(entry[:obj], fields).split("\n").map(&:strip).select { |l| l.include?(code) && l != code }
end

def check_found_codes(json_data)
  issues = []
  return issues unless json_data.is_a?(Hash)

  err = ->(msg) { issues << "❌ ERROR: found codes: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: found codes: #{msg}" }

  objects = found_code_objects(json_data)
  by_id = objects.group_by { |e| e[:id] }
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}

  locks = rooms.filter_map do |room_id, room|
    { lock: room, path: "rooms.#{room_id}", door_of: room_id.to_s } if room.is_a?(Hash) && room.key?('codeFoundIn')
  end
  objects.each do |e|
    next unless e[:obj].key?('codeFoundIn')

    if e[:carried] || e[:held]
      err.call("#{e[:path]} has codeFoundIn, but the server never reads a lock that a person holds or " \
               'the player starts with, so its code is never listed.')
      next
    end
    locks << { lock: e[:obj], path: e[:path], door_of: nil }
  end
  repeated = []

  locks.each do |entry|
    lock = entry[:lock]
    at = lock['id'].is_a?(String) && !entry[:door_of] ? "#{entry[:path]} ('#{lock['id']}')" : entry[:path]
    type = lock['lockType']
    login = !entry[:door_of] && BreakEscape::AccessIdentities.login_pc?(lock)
    unless login || FOUND_CODE_LOCK_TYPES.include?(type)
      err.call("#{at} has codeFoundIn but its lockType is not pin or password, and it is no sign-in PC (login).")
      next
    end
    if login
      check_login_found_codes(json_data, lock, at, by_id, err)
      next
    end
    code = lock['requires']
    unless code.is_a?(String) && !code.strip.empty?
      err.call("#{at} has codeFoundIn but no requires (the code, as a string).")
      next
    end
    ids = lock['codeFoundIn']
    unless ids.is_a?(Array) && !ids.empty? && ids.all? { |id| id.is_a?(String) && !id.empty? }
      err.call("#{at}: codeFoundIn must be a non-empty list of object ids.")
      next
    end

    ids.each do |id|
      sources = by_id[id]
      unless sources
        err.call("#{at}: codeFoundIn names '#{id}', which is no object in a room, a container, " \
                 'a person\'s itemsHeld or the start items.')
        next
      end
      stating = sources.select { |s| found_code_texts(s[:obj]).include?(code) }
      if stating.empty?
        err.call("#{at}: codeFoundIn names '#{id}', whose text, observations and postitNote do not state the code.")
        next
      end

      if type == 'pin' && code.match?(/\A\d+\z/) &&
         stating.none? { |s| found_code_texts(s[:obj]).match?(/(?<!\d)#{code}(?!\d)/) }
        warn.call("#{at}: '#{id}' states the PIN only as part of a longer number.")
      end
      # A note proves nothing for a line that an unnamed text shares. Only a source read through
      # notes can lose by it: not a start item, an NPC's item or a card read in place.
      stating.reject { |s| s[:carried] || s[:held] || found_code_in_view?(s[:obj]) }.each do |s|
        lines = found_code_lines(s, code)
        objects.each do |other|
          next if ids.include?(other[:id])

          text = found_code_texts(other[:obj])
          repeated << [other[:id] || other[:path], id] if lines.any? { |l| text.include?(l) }
        end
      end
      behind = stating.all? do |s|
        s[:containers].any? { |c| c.equal?(lock) } || (entry[:door_of] && !s[:held] && s[:room] == entry[:door_of])
      end
      warn.call("#{at}: '#{id}' is behind the lock it gives the code to.") if behind
      unseen = stating.all? do |s|
        !s[:carried] && !s[:held] && found_code_in_view?(s[:obj]) && !found_code_texts(s[:obj], %w[text]).include?(code)
      end
      if unseen
        warn.call("#{at}: '#{id}' is read in place and states the code only in observations or postitNote, " \
                  'so the code is never listed. Put it in text.')
      end
    end
  end
  repeated.uniq.each do |other, source|
    warn.call("'#{other}' repeats a line of '#{source}' that states a code, and no codeFoundIn names it: " \
              "a note with that line will not list the code, only taking or holding '#{source}' will.")
  end
  issues
end

# The passwords a sign-in PC's note may state: authored and desk-issued, of every account the PC
# admits (BreakEscape::CredentialModel.pc_admits_account?, as the server reads it).
def found_code_login_passwords(json_data, pc)
  BreakEscape::CredentialModel.room_npcs(json_data).flat_map do |npc|
    next [] unless BreakEscape::AccessIdentities.account?(npc) && BreakEscape::CredentialModel.pc_admits_account?(pc, npc)

    %w[password resetPassword].filter_map do |k|
      v = npc['creds'][k]
      v if v.is_a?(String) && !v.strip.empty?
    end
  end.uniq
end

# codeFoundIn on a sign-in PC: a list of object ids, each stating an admitted account's password.
def check_login_found_codes(json_data, pc, at, by_id, err)
  ids = pc['codeFoundIn']
  unless ids.is_a?(Array) && !ids.empty? && ids.all? { |id| id.is_a?(String) && !id.empty? }
    err.call("#{at}: codeFoundIn must be a non-empty list of object ids.")
    return
  end
  passwords = found_code_login_passwords(json_data, pc)
  if passwords.empty?
    err.call("#{at} has codeFoundIn but no account it admits has a password.")
    return
  end

  ids.each do |id|
    sources = by_id[id]
    unless sources
      err.call("#{at}: codeFoundIn names '#{id}', which is no object in a room, a container, " \
               'a person\'s itemsHeld or the start items.')
      next
    end
    next if sources.any? { |s| passwords.any? { |pw| found_code_texts(s[:obj]).include?(pw) } }

    err.call("#{at}: codeFoundIn names '#{id}', whose text, observations and postitNote do not state the " \
             'password of an account this sign-in admits.')
  end
end
