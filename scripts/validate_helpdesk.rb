# frozen_string_literal: true

# Helpdesk recovery lints (MFA plan, stage S8b, feature A23). One entry point, check_helpdesk, called by
# scripts/validate_scenario.rb beside check_mfa. Every question about what a desk covers is answered
# through BreakEscape::HelpdeskModel, so the validator, the dungeon graph and the server agree. No line
# ever quotes a recovery answer, a reset password or a code: lines name an account, a desk or a
# question id only.
#
# A scenario with no `helpdesks` key, no `creds.recovery`, no `creds.resetPassword`, no `helpdesk` on a
# pretext ask, no `helpdesk_form` item and no `#helpdesk_request:` ink tag gets no line from this file.
require 'json'
require 'set'
require_relative '../lib/break_escape/access_identities'
require_relative '../lib/break_escape/credential_model'
require_relative '../lib/break_escape/mfa_model'
require_relative '../lib/break_escape/helpdesk_model'
require_relative '../lib/break_escape/npc_habits/clues'
require_relative 'validate_mfa'
require_relative 'validate_access_work'

HELPDESK_FORM_TYPE = 'helpdesk_form'
HELPDESK_TAG = /helpdesk_request:([A-Za-z0-9_\-]*)/.freeze
HELPDESK_MFA_WAY = 'a helpdesk that resets mfa'

def check_helpdesk(json_data, repo_root = nil, scenario_dir = nil)
  issues = []
  return issues unless json_data.is_a?(Hash)

  err = ->(msg) { issues << "❌ ERROR: helpdesk: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: helpdesk: #{msg}" }
  info = ->(msg) { issues << "ℹ️ INFO: helpdesk: #{msg}" }
  hm = BreakEscape::HelpdeskModel
  every_account = mfa_room_npcs(json_data).map(&:first).select { |n| BreakEscape::AccessIdentities.account?(n) }
  # A people desk never serves an account-only or a local account, so the rest of the checks leave them out
  accounts = every_account.select { |n| hm.desk_serves_account?(n) }
  desks = json_data['helpdesks']
  desks = {} unless desks.is_a?(Hash)

  helpdesk_kind_errors(json_data, desks, every_account - accounts, err)
  helpdesk_desk_errors(json_data, desks, accounts, err)
  helpdesk_recovery_errors(json_data, desks, accounts, err)
  helpdesk_password_errors(json_data, desks, accounts, repo_root, scenario_dir, err)
  helpdesk_reference_errors(json_data, desks, repo_root, scenario_dir, err)
  helpdesk_burn_write_errors(json_data, desks, repo_root, err)
  helpdesk_lock_for_good(json_data, desks, accounts, err, warn) unless desks.empty?
  helpdesk_desk_warnings(json_data, desks, accounts, scenario_dir, warn)
  helpdesk_info(json_data, desks, accounts, hm, info)
  issues
end

# A desk rule that targets an account a people desk never resets: creds.recovery or
# creds.resetPassword on an account-only or local account, or a desk whose own NPC is account-only.
def helpdesk_kind_errors(json_data, desks, unserved, err)
  unserved.each do |npc|
    creds = npc['creds'].is_a?(Hash) ? npc['creds'] : {}
    %w[recovery resetPassword].each do |key|
      next unless creds.key?(key)

      kind = BreakEscape::AccessIdentities.account_only?(npc) ? 'an account-only' : 'a local'
      err.call("#{mfa_name(npc)}: creds.#{key} is on #{kind} account; a people desk never resets it (it answers a request naming it as an unknown name).")
    end
  end
  desks.each do |id, desk|
    npc = desk.is_a?(Hash) ? BreakEscape::AccessIdentities.room_npcs(json_data).map { |e| e[:npc] }.find { |n| n['id'] == desk['npc'] } : nil
    next unless npc && BreakEscape::AccessIdentities.account_only?(npc)

    err.call("helpdesks.#{id}: npc '#{npc['id']}' is an account-only NPC; a desk is a person who answers the phone.")
  end
end

def helpdesk_desk_errors(json_data, desks, accounts, err)
  hm = BreakEscape::HelpdeskModel
  room_ids = mfa_room_npcs(json_data).map { |npc, _| npc['id'] }.compact
  served = Hash.new { |h, k| h[k] = [] }
  desks.each do |id, desk|
    at = "helpdesks.#{id}"
    unless desk.is_a?(Hash)
      err.call("#{at} must be an object.")
      next
    end
    npc = desk['npc']
    if !npc.is_a?(String) || !room_ids.include?(npc)
      err.call("#{at}: npc #{npc.inspect} is not a room NPC (an NPC under rooms.<id>.npcs).")
    else
      served[npc] << id
    end
    if desk.key?('phoneLine')
      line = mfa_room_npcs(json_data).map(&:first).find { |n| n['id'] == desk['phoneLine'] }
      if !(line && line['npcType'] == 'phone')
        err.call("#{at}: phoneLine #{desk['phoneLine'].inspect} is not a phone-type room NPC.")
      elsif hm.phone_line_sources(json_data, desk['phoneLine']).empty?
        err.call("#{at}: phoneLine #{desk['phoneLine'].inspect} is listed by no phone (a starting phone or a room phone on the line's phoneId whose npcIds, if any, name it), so no player could ring it.")
      end
    end
    verify = desk['verify']
    unless hm::VERIFY.include?(verify)
      err.call("#{at}: verify #{verify.inspect} is not one of #{hm::VERIFY.join(', ')}.")
    end
    resets = desk['resets']
    if !resets.is_a?(Array) || resets.empty?
      err.call("#{at}: resets must list at least one of #{hm::RESETS.join(', ')}.")
    else
      resets.reject { |r| hm::RESETS.include?(r) }.each do |bad|
        err.call("#{at}: resets has #{bad.inspect}; allowed: #{hm::RESETS.join(', ')}.")
      end
    end
    if desk.key?('maxTries') && !(desk['maxTries'].is_a?(Integer) && desk['maxTries'].between?(1, 9))
      err.call("#{at}: maxTries must be a whole number from 1 to 9.")
    end
    range = hm::MIN_STOP_SECONDS..hm::DESK_STOP_SECONDS
    if desk.key?('stopSeconds') && !(desk['stopSeconds'].is_a?(Integer) && range.cover?(desk['stopSeconds']))
      err.call("#{at}: stopSeconds must be a whole number from #{range.min} to #{range.max}.")
    end
    helpdesk_question_errors(at, desk, err)
    helpdesk_on_fail_global_errors(json_data, at, desk, err)
    helpdesk_last_try_warning_errors(at, desk, err)
    helpdesk_tries_left_global_errors(json_data, desks, at, desk, err)
    if resets.is_a?(Array) && resets.include?('password') && accounts.none? { |n| helpdesk_reset_password(n) }
      err.call("#{at}: resets names password, but no account has a creds.resetPassword.")
    end
  end
  served.each do |npc, ids|
    err.call("NPC '#{npc}' serves #{ids.size} desks (#{ids.join(', ')}): one NPC serves at most one desk.") if ids.size > 1
  end
end

# The server writes an onFailGlobal; an ink `~ var =`, #set_global / #set_variable tag or a scenario
# set_global action that writes it changes only the browser's copy, which the server then drops: the
# browser would show a burned (or reopened) desk the server does not agree with. Uses the carry-over
# write scan (scripts/validate_scenario.rb) for the ink and the scenario JSON.
def helpdesk_burn_write_errors(json_data, desks, repo_root, err)
  names = desks.values.filter_map { |d| d['onFailGlobal'] if d.is_a?(Hash) && d['onFailGlobal'].is_a?(String) && !d['onFailGlobal'].empty? }.uniq
  return if names.empty? || !respond_to?(:carry_over_json_writes, true)

  writes = carry_over_json_writes(json_data)
  if repo_root
    ink = carry_over_ink_writes(carry_over_ink_files(json_data, repo_root), repo_root)
    ink.each { |name, where| writes[name].concat(where) }
  end
  names.each do |name|
    writes[name].map(&:first).uniq.each do |where|
      err.call("onFailGlobal '#{name}' is written at #{where}. The server owns it (a client write is dropped), so the browser would disagree with the server; remove the write and react to the global's change instead.")
    end
  end
end

# onFailGlobal (set by the server when the desk's tries are used up) must name a declared boolean
# global whose initial value is false
def helpdesk_on_fail_global_errors(json_data, at, desk, err)
  return unless desk.key?('onFailGlobal')

  name = desk['onFailGlobal']
  globals = json_data['globalVariables']
  if !name.is_a?(String) || name.empty?
    err.call("#{at}: onFailGlobal must be the name of a declared global.")
  elsif !globals.is_a?(Hash) || !globals.key?(name)
    err.call("#{at}: onFailGlobal '#{name}' is not declared in globalVariables.")
  elsif globals[name] != false
    err.call("#{at}: onFailGlobal '#{name}' must be a boolean global with initial value false.")
  end
end

# lastTryWarning is the desk NPC's line when one try is left. Plain text, 200 characters at most,
# and only for a desk that can burn (an onFailGlobal): with none there is nothing to warn about.
def helpdesk_last_try_warning_errors(at, desk, err)
  return unless desk.key?('lastTryWarning')

  text = desk['lastTryWarning']
  max = BreakEscape::HelpdeskModel::WARNING_MAX
  if !desk['onFailGlobal'].is_a?(String) || desk['onFailGlobal'].empty?
    err.call("#{at}: lastTryWarning needs an onFailGlobal; a desk that cannot burn has nothing to warn about.")
  elsif !text.is_a?(String) || text.strip.empty?
    err.call("#{at}: lastTryWarning must be a non-empty string.")
  elsif text.length > max
    err.call("#{at}: lastTryWarning is #{text.length} characters; keep it to #{max}.")
  elsif text.match?(/[[:cntrl:]<>]/)
    err.call("#{at}: lastTryWarning must be plain text: no markup or control characters.")
  end
end

# triesLeftGlobal (the browser writes a refusal's triesLeft into it) must name a declared global whose
# initial value is a whole number. It cannot be any desk's onFailGlobal: that one is server-owned and
# boolean, and a client write to it is dropped.
def helpdesk_tries_left_global_errors(json_data, desks, at, desk, err)
  return unless desk.key?('triesLeftGlobal')

  name = desk['triesLeftGlobal']
  globals = json_data['globalVariables']
  burn_names = desks.values.filter_map { |d| d['onFailGlobal'] if d.is_a?(Hash) && d['onFailGlobal'].is_a?(String) }
  if !name.is_a?(String) || name.empty?
    err.call("#{at}: triesLeftGlobal must be the name of a declared global.")
  elsif !globals.is_a?(Hash) || !globals.key?(name)
    err.call("#{at}: triesLeftGlobal '#{name}' is not declared in globalVariables.")
  elsif burn_names.include?(name)
    err.call("#{at}: triesLeftGlobal '#{name}' is also an onFailGlobal; the server owns that one, so use a separate number global.")
  elsif !globals[name].is_a?(Integer)
    err.call("#{at}: triesLeftGlobal '#{name}' must be a number global with a whole-number initial value.")
  end
end

def helpdesk_question_errors(at, desk, err)
  hm = BreakEscape::HelpdeskModel
  questions = desk['questions']
  list = questions.is_a?(Array) ? questions.select { |q| q.is_a?(String) && !q.empty? }.uniq : []
  if desk['verify'] == 'questions' && list.empty?
    err.call("#{at}: verify is questions but the desk asks no question.")
  end
  if desk.key?('minCorrect')
    min = desk['minCorrect']
    if !min.is_a?(Integer) || min < 1
      err.call("#{at}: minCorrect must be a whole number of at least 1.")
    elsif min > list.size
      err.call("#{at}: minCorrect is #{min} but the desk asks #{list.size} question#{list.size == 1 ? '' : 's'}.")
    end
  end
  labels = desk['questionLabels'].is_a?(Hash) ? desk['questionLabels'] : {}
  list.each do |qid|
    label = labels[qid]
    if !label.is_a?(String) || label.empty?
      err.call("#{at}: question '#{qid}' has no questionLabels entry, so the form could not ask it.")
    elsif label.length > hm::LABEL_MAX
      err.call("#{at}: the label for question '#{qid}' is #{label.length} characters; at most #{hm::LABEL_MAX}.")
    end
  end
end

def helpdesk_reset_password(npc)
  creds = npc['creds']
  creds.is_a?(Hash) && creds['resetPassword'].is_a?(String) && !creds['resetPassword'].empty? ? creds['resetPassword'] : nil
end

# The right answers: 64 code points each, and present for every question a desk asks of an account
# that a reset could matter to
def helpdesk_recovery_errors(json_data, desks, accounts, err)
  hm = BreakEscape::HelpdeskModel
  mfa_accounts = mfa_pcs(json_data).flat_map { |e| e[:accounts] }.map { |n| n['id'] }.uniq
  mfa_room_npcs(json_data).each do |npc, path|
    recovery = npc.dig('creds', 'recovery') if npc['creds'].is_a?(Hash)
    next unless recovery.is_a?(Hash)

    recovery.each do |qid, value|
      if !value.is_a?(String) || value.empty?
        err.call("#{path}: creds.recovery.#{qid} must be a non-empty string.")
      elsif value.length > hm::ANSWER_MAX
        err.call("#{path}: creds.recovery.#{qid} is #{value.length} characters; at most #{hm::ANSWER_MAX}.")
      end
    end
  end
  desks.each do |id, desk|
    next unless desk.is_a?(Hash) && desk['verify'] == 'questions' && desk['questions'].is_a?(Array)

    questions = desk['questions'].select { |q| q.is_a?(String) && !q.empty? }.uniq
    accounts.each do |npc|
      next unless helpdesk_reset_password(npc) || mfa_accounts.include?(npc['id'])

      recovery = npc.dig('creds', 'recovery')
      recovery = {} unless recovery.is_a?(Hash)
      questions.reject { |q| recovery[q].is_a?(String) && !recovery[q].strip.empty? }.each do |qid|
        err.call("helpdesks.#{id}: question '#{qid}' is not in creds.recovery of #{mfa_name(npc)}, so the desk could never pass that account.")
      end
    end
  end
end

# resetPassword differs from password and never sits in ink (the rule creds.password has)
def helpdesk_password_errors(json_data, desks, accounts, repo_root, scenario_dir, err)
  resets = accounts.filter_map { |n| [n, helpdesk_reset_password(n)] if helpdesk_reset_password(n) }
  resets.each do |npc, pw|
    err.call("#{mfa_name(npc)}: creds.resetPassword is the same as creds.password.") if npc.dig('creds', 'password') == pw
  end
  return if resets.empty?

  helpdesk_ink_files(json_data, repo_root, scenario_dir).each do |file|
    resets.each do |npc, pw|
      next unless file[:text].include?(pw)

      err.call("#{mfa_name(npc)} creds.resetPassword appears in ink file '#{file[:label]}'. Ink is served verbatim; the desk gives " \
               'the password away in its answer instead.')
    end
  end
end

# Every ink file the scenario names or keeps: [{ label:, users: [npc ids], text:, tags: [desk ids] }].
# Compiled strings and the source, both read, since a tag shows in either.
def helpdesk_ink_files(json_data, repo_root, scenario_dir)
  users = Hash.new { |h, k| h[k] = Set.new }
  if repo_root
    find = lambda do |node|
      case node
      when Array then node.each { |n| find.call(n) }
      when Hash
        sp = node['storyPath']
        if sp.is_a?(String) && sp.start_with?('scenarios/')
          compiled = File.expand_path(File.join(repo_root, sp.sub(/\.ink\z/, '.json')))
          users[compiled]
          users[compiled] << node['id'].to_s if node['id']
        end
        node.each_value { |v| find.call(v) }
      end
    end
    find.call(json_data)
  end
  Dir.glob(File.join(scenario_dir, 'ink', '*.json')).each { |f| users[File.expand_path(f)] } if scenario_dir
  prefix = repo_root ? "#{File.expand_path(repo_root)}/" : ''
  users.filter_map do |compiled, who|
    source = compiled.sub(/\.json\z/, '.ink')
    texts = []
    if File.exist?(compiled)
      texts << begin
        strings = []
        collect = lambda do |node|
          case node
          when String then strings << node
          when Array then node.each { |n| collect.call(n) }
          when Hash then node.each { |k, v| strings << k.to_s; collect.call(v) }
          end
        end
        collect.call(JSON.parse(File.read(compiled)))
        strings.join("\n")
      rescue JSON::ParserError
        File.read(compiled)
      end
    end
    texts << File.read(source) if File.exist?(source)
    next if texts.empty?

    text = texts.join("\n")
    { label: compiled.delete_prefix(prefix), users: who.to_a, text: text, tags: text.scan(HELPDESK_TAG).flatten.uniq }
  end
end

# A pretext ask, an ink tag or a helpdesk_form item must name a desk that exists; the item lives in a
# sign-in PC's contents; the tag is in the desk NPC's own story
def helpdesk_reference_errors(json_data, desks, repo_root, scenario_dir, err)
  social = json_data['social']
  calls = social.is_a?(Hash) && social['pretextNpcs'].is_a?(Array) ? social['pretextNpcs'] : []
  calls.each_with_index do |call, i|
    next unless call.is_a?(Hash) && call['asks'].is_a?(Hash)

    call['asks'].each do |ask_id, ask|
      next unless ask.is_a?(Hash) && ask.key?('helpdesk')

      name = ask['helpdesk']
      next if name.is_a?(String) && desks.key?(name)

      err.call("social.pretextNpcs[#{i}].asks.#{ask_id}: helpdesk #{name.inspect} is not a desk in helpdesks.")
    end
  end
  helpdesk_form_items(json_data).each do |entry|
    item = entry[:item]
    where = item['id'] || entry[:path]
    name = item['desk']
    if !name.is_a?(String) || !desks.key?(name)
      err.call("helpdesk_form '#{where}': desk #{name.inspect} is not a desk in helpdesks.")
    end
    err.call("helpdesk_form '#{where}' is not in a sign-in PC's contents: the form is a request over that PC.") unless entry[:in_pc]
  end
  helpdesk_ink_files(json_data, repo_root, scenario_dir).each do |file|
    file[:tags].each do |name|
      desk = desks[name]
      if !desk.is_a?(Hash)
        err.call("ink file '#{file[:label]}' has #helpdesk_request:#{name}, which is not a desk in helpdesks.")
      elsif !file[:users].include?(desk['npc'].to_s)
        err.call("ink file '#{file[:label]}' has #helpdesk_request:#{name}, but it is not NPC '#{desk['npc']}''s story: the tag opens the form from the desk NPC's own conversation.")
      end
    end
  end
end

# [{ item:, path:, in_pc: }] for every helpdesk_form item anywhere in the rooms
def helpdesk_form_items(json_data)
  out = []
  walk = lambda do |list, path, in_pc|
    Array(list).each_with_index do |o, i|
      next unless o.is_a?(Hash)

      here = "#{path}[#{i}]"
      out << { item: o, path: here, in_pc: in_pc } if o['type'] == HELPDESK_FORM_TYPE
      inner = in_pc || BreakEscape::AccessIdentities.login_pc?(o)
      walk.call(o['contents'], "#{here}/contents", inner)
      walk.call(o['itemsHeld'], "#{here}/itemsHeld", false)
    end
  end
  rooms = json_data['rooms'].is_a?(Hash) ? json_data['rooms'] : {}
  rooms.each do |room_id, room|
    next unless room.is_a?(Hash)

    walk.call(room['objects'], "rooms/#{room_id}/objects", false)
    Array(room['npcs']).each_with_index do |npc, i|
      walk.call(npc['itemsHeld'], "rooms/#{room_id}/npcs[#{i}]/itemsHeld", false) if npc.is_a?(Hash)
    end
  end
  walk.call(json_data['startItemsInInventory'], 'startItemsInInventory', false)
  out
end

# A code step that can lock for good: wrong codes count towards the PC's lockout, and nothing in the
# scenario lifts it. A warning per account no desk covers for password; an error when that account is
# the PC's only admitted enrolled account and nothing goes round the step.
def helpdesk_lock_for_good(json_data, desks, accounts, err, warn)
  hm = BreakEscape::HelpdeskModel
  mm = BreakEscape::MfaModel
  built = hm.desks(json_data)
  mfa_pcs(json_data).each do |entry|
    policy = entry[:policy]
    next unless entry[:kind] == 'code' && policy.is_a?(Hash) && !policy['maxAttempts'].nil?

    who = "PC '#{entry[:pc]['id']}' (policy '#{entry[:policy_name]}', code)"
    entry[:accounts].each do |npc|
      next if built.values.any? { |desk| hm.covers?(desk, npc, 'password') }

      ways = mfa_ways(json_data, entry, npc, mm, [], []).reject { |w| w == HELPDESK_MFA_WAY }
      ways += helpdesk_exempt_saved_connections(json_data, entry)
      if entry[:accounts].size == 1 && ways.empty?
        err.call("#{who}: policy has maxAttempts and #{mfa_name(npc)} is the only account that can pass it; no desk resets that account's password and nothing goes round the step, so wrong codes can lock the sign-in for good.")
      else
        warn.call("#{who}: policy has maxAttempts and no desk resets the password of #{mfa_name(npc)}, so wrong codes can lock that sign-in for good.")
      end
    end
  end
end

# Saved connections of an exempt account that the PC admits: a way round the second step
def helpdesk_exempt_saved_connections(json_data, entry)
  cm = BreakEscape::CredentialModel
  pc = entry[:pc]
  cm.registry(json_data).filter_map do |id, cred|
    next unless cred['kind'] == 'saved_connection' && cred['connectsTo'].to_s == pc['id'].to_s

    npc = cm.account_npc(json_data, cred['account'])
    next unless npc && npc.dig('creds', 'mfa') == false && cm.pc_admits_account?(pc, npc)

    "a saved connection (#{id}) of an exempt account"
  end
end

def helpdesk_desk_warnings(json_data, desks, accounts, scenario_dir, warn)
  hm = BreakEscape::HelpdeskModel
  mm = BreakEscape::MfaModel
  built = hm.desks(json_data)
  return if built.empty?

  story = ->(path) { ValidateAccessWork.story_file(path) }
  pcs = mfa_pcs(json_data)
  mfa_accounts = pcs.flat_map { |e| e[:accounts] }
  phones = nil
  texts = nil
  built.group_by { |_id, desk| desk['onFailGlobal'] }.each do |name, group|
    next if name.nil? || group.size < 2

    warn.call("helpdesks #{group.map(&:first).join(', ')} share onFailGlobal '#{name}': burning any one of them closes all of them.")
  end
  built.each do |id, desk|
    covered = accounts.select { |n| desk['resets'].any? { |what| hm.covers?(desk, n, what) } }
    warn.call("helpdesk '#{id}' grants to anyone who asks (verify none): every account it covers can be reset by any caller.") if desk['verify'] == 'none'
    if desk['resets'].include?('mfa') && mfa_accounts.empty?
      warn.call("helpdesk '#{id}' resets mfa, but no account is under an MFA policy: that reset does nothing.")
    end
    if desk['verify'] == 'callback'
      phones ||= mfa_holdable_phone_owners(json_data, mm, story)
      covered.reject { |n| phones.include?(n['id']) }.each do |npc|
        warn.call("helpdesk '#{id}' uses a callback, but the player can never hold #{mfa_name(npc)}'s phone (no phone item of theirs they can come to hold): nobody can take that callback.")
      end
    end
    if desk['onFailGlobal'] && (desk['verify'] == 'none' || desk['maxTries'].to_i < 3)
      warn.call("helpdesk '#{id}' has an onFailGlobal and #{desk['verify'] == 'none' ? 'verify none, so only an unknown name or an account the desk cannot reset can burn it' : "maxTries #{desk['maxTries']}"}: tries count per username, a wrong or mistyped username counts like a wrong answer, and any one name using up maxTries burns the desk for everyone. Allow at least 3 tries, or make sure the player can find the usernames.")
    end
    if json_data['creditsTheme'] == 'eldritch' && desk['onFailGlobal'].is_a?(String) && !desk['onFailGlobal'].empty?
      warn.call("helpdesk '#{id}': this desk closes for good after wrong answers; drop onFailGlobal; the desk then stops for stopSeconds (default 300) and the player can try again")
    end
    if desk['lastTryWarning'] && desk['maxTries'].is_a?(Integer) && desk['maxTries'] < 2
      warn.call("helpdesk '#{id}' has a lastTryWarning but maxTries #{desk['maxTries']}: the warning shows when one try is left after a wrong answer, so with fewer than 2 tries it can never show.")
    end
    next unless desk['verify'] == 'questions'

    texts ||= helpdesk_readable_text(json_data, scenario_dir)
    covered.each do |npc|
      recovery = npc.dig('creds', 'recovery')
      next unless recovery.is_a?(Hash)

      desk['questions'].each do |qid|
        right = hm.normalise_answer(recovery[qid])
        next if right.empty? || texts.any? { |t| t.include?(right) }

        warn.call("helpdesk '#{id}': the player cannot find the answer to question '#{qid}' for #{mfa_name(npc)} in any readable text, feed post, document or ink line.")
      end
    end
  end
end

# Everything a player can read, lower-cased with inner spaces collapsed to match normalise_answer
def helpdesk_readable_text(json_data, scenario_dir)
  hm = BreakEscape::HelpdeskModel
  clues = BreakEscape::NpcHabits::Clues
  all = clues.readable_texts(json_data, scenario_dir) + clues.set_member_texts(json_data)
  all.map { |e| hm.normalise_text(e[:text]) }
end

def helpdesk_info(json_data, desks, accounts, hm, info)
  hm.desks(json_data).each do |id, desk|
    covered = accounts.filter_map do |npc|
      what = desk['resets'].select { |w| hm.covers?(desk, npc, w) }
      "#{npc['id']} (#{what.join(' and ')})" unless what.empty?
    end
    rule = desk['verify']
    rule += " (#{desk['minCorrect']} of #{desk['questions'].size})" if rule == 'questions'
    info.call("helpdesk '#{id}' (NPC '#{desk['npc']}'): rule #{rule}, resets #{desk['resets'].empty? ? 'nothing' : desk['resets'].join(' and ')}; " \
              "covers #{covered.empty? ? 'no account' : covered.join(', ')}.")
  end
end
