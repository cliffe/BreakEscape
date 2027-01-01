# frozen_string_literal: true

# The capture log and capture proofs (docs/achitechture/PHYSICAL_PENTEST_FEEDBACK_PLAN_ENGINE.md,
# section 6). One entry point, check_capture_log, called by scripts/validate_scenario.rb beside
# check_network_model. The capture-writer walk and the proof rules come from
# BreakEscape::CaptureModel, which the server shares, so the validator agrees with the server on
# which target ids are declared and which proofs count for an account. Messages never quote a
# password.
require 'json'
require 'set'
require_relative '../lib/break_escape/capture_model'
require_relative '../lib/break_escape/access_identities'
require_relative '../lib/break_escape/network_model'

# How a public capture string quotes a lock answer: :whole, :part or nil. An answer with a digit or a
# symbol is :whole wherever it occurs. An answer made only of letters is :whole when it stands as its own
# word, in any letter case: beside a digit, underscore, hyphen or apostrophe, set off by capitals
# ("theMarketDoor"), or as a simple plural. Inside a longer word it is :part, because a dealt password
# that is an ordinary short word can sit there by chance and tells the player nothing.
def capture_string_quote(text, answer)
  return (text.include?(answer) ? :whole : nil) unless answer.match?(/\A[[:alpha:]]+\z/)

  found = nil
  at = 0
  while (hit = text.match(/#{Regexp.escape(answer)}/i, at))
    first = hit.begin(0)
    return :whole if capture_word_starts?(text, first) && capture_word_ends?(text, first, hit.end(0))

    found = :part
    at = first + 1
  end
  found
end

# A word starts after a non-letter, or where capitals set it off: "the|Market", "PC|Market", "THE|market".
def capture_word_starts?(text, first)
  before = text[0...first]
  return true unless before.match?(/[[:alpha:]]\z/)

  after = text[first..-1]
  (before.match?(/[[:lower:]]\z/) && after.match?(/\A[[:upper:]]/)) ||
    (before.match?(/[[:upper:]]\z/) && after.match?(/\A[[:upper:]][[:lower:]]/)) ||
    (before.match?(/[[:upper:]]{2}\z/) && after.match?(/\A[[:lower:]]/))
end

# A word ends, with or without a plural ending, before a non-letter or where the case changes:
# "Market|Door", "MARKET|Door", "MARKET|door".
def capture_word_ends?(text, first, last)
  ['', 's', 'es'].any? do |plural|
    stop = last + plural.length
    next false unless text[last...stop].casecmp?(plural)

    word = text[first...stop]
    rest = text[stop..-1]
    !rest.match?(/\A[[:alpha:]]/) ||
      (word.match?(/[[:lower:]]\z/) && rest.match?(/\A[[:upper:]]/)) ||
      (word.match?(/[[:upper:]]\z/) && rest.match?(/\A[[:upper:]][[:lower:]]/)) ||
      (word.match?(/\A[[:upper:]]{2,}\z/) && rest.match?(/\A[[:lower:]]/))
  end
end

# inRoom and whileGlobals narrow a planted proof (CaptureProofs#capture_proof_holds?). The server
# reads them on no other kind, and a name it cannot match means the proof never holds.
def check_proof_narrowing(proof, kind, where, json_data, item_defs, err)
  keys = %w[inRoom whileGlobals].select { |key| proof.key?(key) }
  return if keys.empty?

  unless kind == 'planted'
    err.call("#{where}: #{keys.join(' and ')} are read on a planted proof only, not a #{kind} proof")
    return
  end
  if proof.key?('inRoom')
    room = proof['inRoom']
    rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
    hideable = item_defs.dig(proof['planted'].to_s, 'hideable')
    if !(room.is_a?(String) && rooms.key?(room))
      err.call("#{where}: inRoom names #{room.inspect}, which is not a room in this scenario")
    elsif hideable.is_a?(Hash) && !Array(hideable['rooms']).include?(room)
      err.call("#{where}: inRoom \"#{room}\" is not in \"#{proof['planted']}\" hideable.rooms, so the device " \
               'can never be there and the proof never holds')
    end
  end
  return unless proof.key?('whileGlobals')

  want = proof['whileGlobals']
  unless want.is_a?(Hash) && !want.empty?
    err.call("#{where}: whileGlobals is a non-empty { \"global\": value } object")
    return
  end
  declared = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
  want.each_key do |name|
    err.call("#{where}: whileGlobals names \"#{name}\", which is not in globalVariables") unless declared.key?(name)
  end
end

def check_capture_log(json_data)
  issues = []
  return issues unless json_data.is_a?(Hash)

  cm = BreakEscape::CaptureModel
  ai = BreakEscape::AccessIdentities
  nm = BreakEscape::NetworkModel
  err = ->(msg) { issues << "❌ ERROR: capture log: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: capture log: #{msg}" }

  # ---- Unique target ids: first capture wins, so a second writer is never recorded ----
  # Two writers whose mapping conditions cannot both hold (pass4c_conditions_exclusive?, e.g.
  # data.footholdId === 'a' against === 'b') never both fire, so they may share an id.
  seen = Hash.new { |h, k| h[k] = [] }
  cm.capture_writers(json_data).each do |writer|
    id = writer[:target_id]
    clash = seen[id].find do |prev|
      !(respond_to?(:pass4c_conditions_exclusive?, true) &&
        pass4c_conditions_exclusive?(prev[:condition], writer[:condition]))
    end
    if clash
      err.call("two capture routes write targetId \"#{id}\" (#{clash[:path]} and #{writer[:path]}): " \
               'first capture wins: the second is never recorded. Give each capture its own targetId')
    end
    seen[id] << writer
  end

  # ---- Sign-ins list row fields (K3d, plan 8.7) ----
  check_capture_row_fields(json_data, err, warn)

  # ---- Authored capture strings are bounded (sync deltas R2, 6a) ----
  # A note is at most MAX_CAPTURE_NOTE_CHARS code points; roleLabel, address and host at most
  # MAX_CAPTURE_FIELD_CHARS; a target id at most MAX_CAPTURE_TARGET_CHARS. The server stores each
  # whole, so an over-long authored string is an error, not a cut.
  # A hard-access value (a lock-opening password/PIN, a Wi-Fi PSK, a flag) in a capture's own
  # note/roleLabel/address/host (review 6a-server M1): the secret field is withheld four ways on
  # the serving path, but these string fields ride the bootstrap mirror and the sync answer
  # verbatim, so an author who put a lock code into a note would leak it on a forged pre-beat
  # claim. Keep the note channel as safe as the secret channel.
  hard_values = cm.hard_access_raw_values(json_data).to_a.select { |v| v.is_a?(String) && v.length >= 3 }
  # Names the lock whose answer matched, never the answer: a scenario that deals its codes per game
  # can match in some renders only, and the message is then all there is to go on.
  hard_value_source = lambda do |hard_value|
    hit = cm.each_lock_answer(json_data).find { |_type, answer, _path| Array(answer).any? { |v| v.to_s == hard_value } }
    hit ? "the answer of #{hit[2]}" : 'a Wi-Fi key or a flag'
  end
  cm.all_capture_candidates(json_data).each do |cand|
    fields = cand[:fields]
    tid = fields['targetId'].to_s
    err.call("capture targetId \"#{tid[0, 40]}...\" is over #{cm::MAX_CAPTURE_TARGET_CHARS} characters") if tid.length > cm::MAX_CAPTURE_TARGET_CHARS
    if fields['note'].is_a?(String) && fields['note'].length > cm::MAX_CAPTURE_NOTE_CHARS
      err.call("capture note for \"#{tid}\" is over #{cm::MAX_CAPTURE_NOTE_CHARS} characters")
    end
    %w[roleLabel address host].each do |field|
      value = fields[field]
      next unless value.is_a?(String) && value.length > cm::MAX_CAPTURE_FIELD_CHARS

      err.call("capture #{field} for \"#{tid}\" is over #{cm::MAX_CAPTURE_FIELD_CHARS} characters")
    end
    %w[note roleLabel address host].each do |field|
      value = fields[field]
      next unless value.is_a?(String)
      quotes = hard_values.group_by { |hv| capture_string_quote(value, hv) }
      if quotes[:whole]
        err.call("capture #{field} for \"#{tid}\" contains a hard-access value (a lock code, PSK or flag; " \
                 "here #{hard_value_source.call(quotes[:whole].first)}): " \
                 'these fields ride the bootstrap and sync answer, so a secret here leaks on a forged claim. ' \
                 'Keep lock-opening values out of capture note/roleLabel/address/host')
      elsif quotes[:part]
        warn.call("capture #{field} for \"#{tid}\" has a longer word with #{hard_value_source.call(quotes[:part].first)} inside it: " \
                  'probably chance, but these fields are public, so reword the field or change the answer')
      end
    end
  end

  # ---- Where a proof may live ----
  cm.action_proofs(json_data).each do |entry|
    err.call("#{entry[:path]}: a proof on an add_capture action is not read: put it on the account holder as captureProof")
  end
  shorthands = cm.shorthand_proofs(json_data)
  account_passwords = cm.room_npc_list(json_data).filter_map do |holder|
    holder['creds']['password'] if cm.account_holder?(holder) && cm.present_string?(holder['creds']['password'])
  end.to_set
  # A holderless proof is allowed when it carries a non-account secret (the staff Wi-Fi key,
  # written by a phone NPC): it is checked like any other proof, with no holder.
  holderless_key = lambda do |entry|
    entry[:holder].nil? && cm.present_string?(entry[:secret]) && !account_passwords.include?(entry[:secret])
  end
  shorthands.each do |entry|
    next if entry[:holder] || holderless_key.call(entry)

    err.call("#{entry[:path]}: this proof resolves to no account holder (its capture's address names no " \
             'account, and the mapping is not on one): put it on the account holder as captureProof')
  end

  room_npcs = ai.room_npcs(json_data)
  holders = room_npcs.map { |e| e[:npc] }.select { |npc| ai.account?(npc) }

  # A capture writer on an account holder whose targetId is a different NPC must author an
  # explicit address (review 6a-server M2). The account-address default is scoped to self
  # captures, so without an address the server stores none and would key the holder's
  # password on the wrong target. Error at authoring time.
  account_holder_ids = holders.map { |npc| npc['id'].to_s }.to_set
  # One authored capture yields several candidates (the plain mapping and its usePayload
  # overlay), so report each (owner, targetId) pair once, not once per candidate.
  reported_missing_address = Set.new
  cm.all_capture_candidates(json_data).each do |cand|
    source = cand[:source] || {}
    owner_id = source[:owner].to_s
    next unless source.key?(:owner) && !owner_id.empty? && account_holder_ids.include?(owner_id)

    fields = cand[:fields]
    # Only a credential capture binds an account's secret by address (capture_secrets_for_client's
    # by_username); a foothold capture keys on host, so a missing address is fine there.
    next unless fields['kind'] == 'credential'
    next if owner_id == fields['targetId'].to_s
    next if fields['address'].is_a?(String) && !fields['address'].strip.empty?
    next unless reported_missing_address.add?([owner_id, fields['targetId'].to_s])

    err.call("capture for targetId \"#{fields['targetId']}\" is written on account holder " \
             "\"#{owner_id}\" but names no address: a cross-account capture must author an explicit " \
             'address, or the holder\'s password would be served for the wrong target')
  end

  objects = ai.room_objects(json_data)
  object_ids = objects.map { |e| e[:object]['id'] }.compact.map(&:to_s).to_set
  login_pcs = objects.map { |e| e[:object] }.select { |obj| ai.login_pc?(obj) }
  login_pc_ids = login_pcs.map { |pc| pc['id'].to_s }.to_set
  item_defs = capture_log_item_definitions(json_data)
  resources = nm.resources(json_data)
  networks = nm.networks(json_data).any?

  pc_admits = lambda do |pc, npc|
    ai.account_admitted?(pc, npc)
  end
  lock_answer_keys = cm.lock_answer_keys(json_data)
  # The server's rule (CaptureProofs#account_password_opens_something?): a sign-in PC that
  # admits the account, a password, PIN, combination or cryptex lock whose answer is the password,
  # or an access-listed share that admits it.
  opens_something = lambda do |npc|
    return true if cm.password_opens_lock?(npc, json_data, lock_answer_keys)
    return true if login_pcs.any? { |pc| pc_admits.call(pc, npc) }
    return false unless networks

    resources.values.any? { |res| !res['access'].nil? && ai.acl_admits?(res['access'], npc) }
  end
  capture_route = lambda do |npc|
    npc['usePayload'].is_a?(Hash) ||
      (npc['eventMappings'].is_a?(Array) && npc['eventMappings'].any? { |m| m.is_a?(Hash) && m['addCapture'].is_a?(Hash) })
  end

  # ---- Each proof: well formed, naming what exists ----
  plant_objects = cm.top_level_room_objects(json_data) # the server records a plant on these only
  jack_ids = cm.reachable_jack_ids(json_data) # a jack plant is a foothold, found through contents
  sign_in_pc_ids = cm.sign_in_pc_ids(json_data) # login_scope_of's rule, not top level only
  # Pass or fail comes from CaptureModel.proof_satisfiable? (the helper the network validator
  # shares, written to the server's capture_proof_holds? and its recorders); this lambda keeps
  # the per-reason messages and the extra warnings.
  check_proof = lambda do |proof, where, holder|
    kind = cm.proof_kind(proof)
    unless kind
      err.call("#{where}: a proof is one of { \"planted\": item, \"on\"?: object }, { \"dropped\": item } " \
               "or { \"session\": pc }, got #{proof.to_json}")
      next
    end
    ok = cm.proof_satisfiable?(proof, item_defs, plant_objects, holder, jack_ids: jack_ids, sign_in_pc_ids: sign_in_pc_ids,
                                scenario: json_data)
    check_proof_narrowing(proof, kind, where, json_data, item_defs, err)
    case kind
    when 'planted'
      item_id = proof['planted'].to_s
      on = proof['on']
      item = item_defs[item_id]
      err.call("#{where}: planted names \"#{item_id}\", which is no item in the scenario") unless item
      hideable = item.is_a?(Hash) && item['hideable'].is_a?(Hash)
      if hideable
        # A hideable device is planted through the hide flow (HidingSpots): `on` may be a decor plant
        err.call("#{where}: planted \"#{item_id}\" needs hideable.rooms and, with `on`, a plant spot") unless ok
        next
      end
      if on && !object_ids.include?(on.to_s)
        err.call("#{where}: planted on \"#{on}\", which is no room object")
        next
      end
      # A nested jack is valid: the server records a jack plant as a foothold (find_jack walks contents).
      jack = on && objects.any? { |e| e[:object]['id'].to_s == on.to_s && nm.jack?(e[:object]) }
      next if jack || item.nil?

      takers = objects.select do |e|
        obj = e[:object]
        obj['id'].is_a?(String) && !obj['id'].empty? && (on.nil? || obj['id'].to_s == on.to_s) && cm.object_takes_item?(obj, item)
      end
      takers.each do |e|
        obj = e[:object]
        wanted = Array(obj['requiresItem']).map(&:to_s)
        next if wanted.include?(item_id)

        shared = item_defs.reject { |id, other| id == item_id || !other.is_a?(Hash) }.select do |_id, other|
          %w[type name].any? { |k| other[k].is_a?(String) && wanted.include?(other[k]) }
        end
        next if shared.empty?

        warn.call("#{where}: \"#{obj['id']}\" asks for its item by type or name (#{wanted.join(', ')}), which " \
                  "#{shared.keys.first(3).join(', ')} also match: the player may plant one of those instead, and " \
                  "this proof names \"#{item_id}\". Name the item by id in requiresItem")
      end
      next if ok

      err.call("#{where}: planted \"#{item_id}\"#{on ? " on \"#{on}\"" : ''} needs a room object with an id and a " \
               'triggerOnInteract list, whose requiresItem names the item and which consumes it (consumesItem, or a ' \
               "remove_item naming it)#{on ? ', or the network jack it names' : ''}: the server records a plant only there")
    when 'dropped'
      item_id = proof['dropped'].to_s
      item = item_defs[item_id]
      if !item
        err.call("#{where}: dropped names \"#{item_id}\", which is no item in the scenario")
      elsif !ok
        err.call("#{where}: dropped names \"#{item_id}\", which is not droppable: the server records only a player_drop")
      end
    when 'session'
      pc_id = proof['session'].to_s
      unless ok
        err.call("#{where}: session names \"#{pc_id}\", which is no sign-in PC (lockType login)")
        next
      end
      pc = login_pcs.find { |p| p['id'].to_s == pc_id }
      next unless pc

      others = holders.reject { |npc| npc.equal?(holder) }.select { |npc| pc_admits.call(pc, npc) }
      unless others.empty?
        after = holder ? 'after another account signs in there' : 'after any of these accounts signs in there'
        warn.call("#{where}: the session proof on \"#{pc_id}\" also holds #{after} " \
                  "(#{others.map { |n| n['id'] }.join(', ')}): signedInPcs records the PC, not the account")
      end
    end
  end

  room_npcs.each do |entry|
    npc = entry[:npc]
    next unless npc.key?('captureProof')

    unless ai.account?(npc)
      err.call("#{entry[:path]}/captureProof: #{npc['id']} has no account (creds.username), so the proof counts for nothing")
      next
    end
    list = npc['captureProof']
    unless list.is_a?(Array) && !list.empty?
      err.call("#{entry[:path]}/captureProof: a non-empty list of proofs")
      next
    end
    list.each_with_index { |proof, i| check_proof.call(proof, "#{entry[:path]}/captureProof[#{i}]", npc) }
  end
  shorthands.each do |entry|
    check_proof.call(entry[:proof], entry[:path], entry[:holder]) if entry[:holder] || holderless_key.call(entry)
  end

  # A non-account secret written on an account holder's own writer (a mapping or an add_capture
  # action), or addressed to an account's username, is never served:
  # build_authored_capture_secrets skips both. Put the writer on an NPC with no creds, and no
  # account address.
  holder_set = holders
  holder_names = holder_set.map { |npc| cm.normalise_username(npc['creds']['username']) }.to_set
  cm.each_capture_writer(json_data) do |capture, _kind, path, owner|
    next unless cm.present_string?(capture['secret']) && !account_passwords.include?(capture['secret'])

    owned = owner.is_a?(Hash) && holder_set.any? { |npc| npc.equal?(owner) }
    addressed = capture['address'].is_a?(String) && holder_names.include?(cm.normalise_username(capture['address']))
    next unless owned || addressed

    why = owned ? "on account holder \"#{owner['id']}\"" : "addressed to the account \"#{capture['address']}\""
    warn.call("#{path}: this capture writes a secret that is no account password (targetId \"#{capture['targetId']}\") " \
              "#{why}; the server skips such a writer, so the secret is never served. Move the writer to an NPC " \
              'with no creds and no account address')
  end

  # An account holder with a proof whose password opens nothing is served with no proof at all.
  room_npcs.each do |entry|
    npc = entry[:npc]
    next unless ai.account?(npc) && npc['captureProof'].is_a?(Array) && !npc['captureProof'].empty?
    next if opens_something.call(npc)

    warn.call("#{npc['id']} (#{entry[:path]}): captureProof is set but the password opens nothing (no lock, no sign-in " \
              'PC or share access list admits this account), so it is served with no proof at all. List the account ' \
              'on a PC or share, or drop the proof')
  end

  # ---- When the rule is strict ----
  strict = cm.declares_proofs?(json_data)
  room_npcs.each do |entry|
    npc = entry[:npc]
    next unless ai.account?(npc) && capture_route.call(npc)

    password = npc['creds']['password']
    next unless password.is_a?(String) && !password.empty?
    next unless opens_something.call(npc)
    next unless cm.proofs_for(npc, json_data).empty?

    if strict
      err.call("#{npc['id']} (#{entry[:path]}): this scenario declares capture proofs and #{npc['id']}'s password " \
               "opens a sign-in PC or a lock, so #{npc['id']} needs captureProof: with none the password is never served")
    else
      warn.call("#{npc['id']} (#{entry[:path]}): a capture route and a password that opens a sign-in PC or a lock, with no " \
                'captureProof: a forged capture is served the password. Add a proof (engine plan section 6)')
    end
  end

  # ---- Items filed in a holder (storeIn) ----
  holder_ids = Set.new
  capture_log_each_item(json_data) do |item, _path, _how|
    holder_ids << item['id'].to_s if item['holds'].is_a?(Hash) && item['id'].is_a?(String)
  end
  secrets = capture_log_secret_strings(json_data, holders)
  capture_log_each_item(json_data) do |item, path, how|
    next unless item.key?('storeIn')

    store_in = item['storeIn']
    unless store_in.is_a?(String) && !store_in.empty?
      err.call("#{path}: storeIn is the id of a holder item (one with holds)")
      next
    end
    warn.call("#{path}: storeIn \"#{store_in}\" names no holder item (an item with holds) in this scenario") unless holder_ids.include?(store_in)
    if how == :room && item['takeable'] != true
      warn.call("#{path}: an item with storeIn is filed only once held: make it takeable, a grant or a gift")
    end
    if item.key?('addToNotes')
      warn.call("#{path}: addToNotes is ignored on an item with storeIn (it is filed in the holder, not added to the Notepad)")
    end
    text = [item['text'], item['observations']].select { |t| t.is_a?(String) }.join("\n")
    hit = secrets.find { |s| text.include?(s) }
    if hit
      warn.call("#{path}: this storeIn text contains a lock code or an account password, and a granted text ships " \
                'in the bootstrap: put it in the contents of a session-style item, which the server holds back')
    end
  end

  # ---- A jack's linkStoreIn: the server copies it into the link item's storeIn ----
  objects.each do |e|
    obj = e[:object]
    next unless nm.jack?(obj) && obj.key?('linkStoreIn')

    where = "#{e[:path]}/linkStoreIn"
    link_store_in = obj['linkStoreIn']
    unless link_store_in.is_a?(String) && !link_store_in.empty?
      err.call("#{where}: linkStoreIn is the id of a holder item (one with holds)")
      next
    end
    unless holder_ids.include?(link_store_in)
      warn.call("#{where}: linkStoreIn \"#{link_store_in}\" names no holder item (an item with holds) in this scenario, so the link item stays in the tray")
    end
  end

  issues
end

# { itemId => definition } for every item-like hash with an id: room objects (and their
# contents), NPC itemsHeld, startItemsInInventory and give_item items.
def capture_log_item_definitions(json_data)
  out = {}
  capture_log_each_item(json_data) { |item, _path, _how| out[item['id'].to_s] ||= item if item['id'].is_a?(String) }
  out
end

# Yields (item, path, how) for every item definition: how is :room (a room object or its
# contents), :held (an NPC's itemsHeld, a gift), :start (startItemsInInventory) or :grant (a
# give_item's item, anywhere).
def capture_log_each_item(json_data, &block)
  list_walk = lambda do |list, path, how|
    next unless list.is_a?(Array)

    list.each_with_index do |obj, i|
      next unless obj.is_a?(Hash)

      block.call(obj, "#{path}[#{i}]", how)
      list_walk.call(obj['contents'], "#{path}[#{i}]/contents", how)
    end
  end
  list_walk.call(json_data['startItemsInInventory'], 'startItemsInInventory', :start)
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
  rooms.each do |room_id, room|
    next unless room.is_a?(Hash)

    list_walk.call(room['objects'], "rooms/#{room_id}/objects", :room)
    Array(room['npcs']).each_with_index do |npc, i|
      list_walk.call(npc['itemsHeld'], "rooms/#{room_id}/npcs[#{i}]/itemsHeld", :held) if npc.is_a?(Hash)
    end
  end
  grant_walk = lambda do |node, path|
    case node
    when Hash
      if node['type'] == 'give_item' && node['item'].is_a?(Hash)
        block.call(node['item'], "#{path}/item", :grant)
        list_walk.call(node['item']['contents'], "#{path}/item/contents", :grant)
      end
      node.each { |k, v| grant_walk.call(v, "#{path}/#{k}") }
    when Array
      node.each_with_index { |v, i| grant_walk.call(v, "#{path}[#{i}]") }
    end
  end
  grant_walk.call(json_data, '')
end

# Every lock code (a string requires) and every account password, for the storeIn text check.
def capture_log_secret_strings(json_data, holders)
  cm = BreakEscape::CaptureModel
  out = Set.new
  holders.each do |npc|
    pw = npc['creds']['password']
    out << pw if pw.is_a?(String) && pw.length >= 3
  end
  # Over the whole-tree lock-answer walk (step 3), so the storeIn text check also catches a
  # combination, cryptex or door-entry answer written into visible text, not only pin/password.
  cm.each_lock_answer(json_data) do |lock_type, value, _path|
    case lock_type
    when 'pin', 'password', 'cryptex'
      str = value.to_s
      out << str if str.length >= 3
    when 'combination'
      nums = cm.combination_numbers(value)
      next unless nums

      str = nums.join('-')
      out << str if str.length >= 3
    end
  end
  out.to_a
end

# The authored rowTag and rowSource on a capture writer, and a capture address that names two
# account holders. Mirrors CaptureModel.capture_row_meta: rowTag must be one of the writer kind's
# tags (credential: password, pin; foothold: foothold, finding), rowSource only "phished" and only
# on a credential capture. A mapping on an NPC with a usePayload gives a plain and an overlaid
# candidate, so each message is reported once.
def check_capture_row_fields(json_data, err, warn)
  cm = BreakEscape::CaptureModel
  seen = Set.new
  once = lambda do |level, msg|
    level.call(msg) if seen.add?(msg)
  end
  cm.all_capture_candidates(json_data).each do |cand|
    fields = cand[:fields]
    source = cand[:source] || {}
    kind = fields['kind'].to_s
    tid = fields['targetId'].to_s[0, 40]
    tags = cm::ROW_TAGS[kind]

    unless source[:row_tag].nil?
      tag = source[:row_tag]
      if !tag.is_a?(String) || !cm::ROW_TAGS.values.flatten.include?(tag)
        once.call(err, "capture \"#{tid}\" has rowTag #{tag.is_a?(String) ? "\"#{tag[0, 20]}\"" : '(not a string)'}: " \
                       'it must be password, pin, foothold or finding')
      elsif tags && !tags.include?(tag)
        once.call(err, "capture \"#{tid}\" has rowTag \"#{tag}\" on a #{kind} capture: " \
                       "a #{kind} capture takes #{tags.join(' or ')}")
      end
    end

    unless source[:row_source].nil?
      row_source = source[:row_source]
      if row_source != 'phished'
        once.call(err, "capture \"#{tid}\" has rowSource #{row_source.is_a?(String) ? "\"#{row_source[0, 20]}\"" : '(not a string)'}: " \
                       'the only allowed value is "phished"')
      elsif kind == 'foothold'
        once.call(err, "capture \"#{tid}\" has rowSource on a foothold capture: a foothold row carries " \
                       'no source tag, so remove it')
      end
    end

    next unless kind == 'credential' && cm.ambiguous_account_address?(json_data, fields['address'])

    once.call(warn, "ambiguous capture address on \"#{tid}\": two or more account holders share that username, " \
                    'so the Sign-ins list cannot join the capture to an account')
  end
end
