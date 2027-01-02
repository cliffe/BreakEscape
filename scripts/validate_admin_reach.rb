# frozen_string_literal: true

require 'json'
require_relative 'validate_privilege'
require_relative '../lib/break_escape/deduction_routes'

# What every admin session opens: a report, and warnings (never errors), for each PC with a route to
# admin. It mirrors Game#admin_profiles_at, Game#admitted_profiles, cached_accounts_at and
# NetworkAccess#mapped_shares from the authored scenario, calling the same plain model code.
# Every network is taken as up, and an `after: "borrow"` account as already cached.
#
# Run alone to print only the blocks: ruby scripts/validate_admin_reach.rb scenarios/x/scenario.json.erb ...
module ValidateAdminReach
  module_function

  AI = BreakEscape::AccessIdentities
  CM = BreakEscape::CredentialModel
  NM = BreakEscape::NetworkModel

  def report_lines(data)
    facts = analyse(data)
    return [] if facts.empty?

    ['Admin reach: what an admin session opens'] + facts.flat_map { |f| block(f) }
  end

  def warnings(data)
    analyse(data).flat_map { |f| warnings_for(f) }.map { |m| "⚠️ WARNING: admin reach: #{m}" }
  end

  # Errors for the PCs a mission marks as staff machines: no suspect may own one, be cached on it,
  # be able to sign in to it or be granted a session at it. With no list, nothing.
  def staff_errors(data, staff_pc_ids)
    ids = Array(staff_pc_ids).map(&:to_s)
    return [] if ids.empty?

    suspects = suspect_ids(data)
    pcs = CM.sign_in_pcs(data).to_h { |pc| [pc['id'].to_s, pc] }
    ids.flat_map do |pc_id|
      pc = pcs[pc_id]
      next ["staff machine '#{pc_id}' is not a sign-in PC."] unless pc

      suspects.flat_map { |s| staff_reasons(data, pc, s).map { |r| "suspect '#{s}' #{r} staff machine '#{pc_id}'." } }
    end.map { |m| "❌ ERROR: admin reach: #{m}" }
  end

  def staff_reasons(data, pc, suspect)
    npc = CM.account_npc(data, suspect)
    reasons = []
    reasons << 'owns' if AI.owner_id(pc) == suspect
    reasons << 'is cached on' if BreakEscape::CachedAccounts.candidates(pc).any? { |c| c['npc'] == suspect }
    reasons << 'can sign in to' if npc && CM.pc_admits_account?(pc, npc)
    reasons << 'is granted a session at' if granted_accounts(data, pc).include?(suspect)
    reasons
  end

  def suspect_ids(data)
    Array(BreakEscape::DeductionRoutes.deduction(data)['suspects']).grep(String)
  end

  # Account ids a weakness on this PC grants a session as, at any level.
  def granted_accounts(data, pc, access = nil)
    NM.weaknesses(data).filter_map do |rec|
      next unless rec[:host_id].to_s == pc['id'].to_s

      session = rec[:entry].dig('grants', 'session')
      session['account'].to_s if session.is_a?(Hash) && (access.nil? || session['access'] == access)
    end.uniq
  end

  # One Hash of facts for each PC with a route to admin.
  def analyse(data)
    return [] unless data.is_a?(Hash) && data['rooms'].is_a?(Hash)

    AI.sign_in_pcs(data).filter_map do |entry|
      pc = entry[:object]
      admins = privilege_admin_accounts_at(data, pc)
      facts_for(data, entry, pc, admins) if admins.any?
    end
  end

  def facts_for(data, entry, pc, admins)
    owner_id = AI.owner_id(pc)
    cached = BreakEscape::CachedAccounts.candidates(pc).filter_map do |c|
      npc = CM.account_npc(data, c['npc'])
      { npc: npc, after: c['after'] } if npc
    end
    present = ([owner_id && room_npc(data, owner_id)] + cached.map { |c| c[:npc] }).compact.uniq { |n| n['id'] }
    present_profiles = profiles(data).select { |_id, p| present.any? { |n| AI.acl_admits?(p['for'], n) } }.keys
    own_profiles = admins.to_h { |a| [a['id'], admitted_profiles(data, a)] }
    opened = (present_profiles + own_profiles.values.flat_map { |list| list.map(&:first) }).uniq
    step_ups = granted_accounts(data, pc, 'admin')
    facts = {
      pc: pc, room: entry[:room], owner: owner_id, cached: cached, admins: admins,
      step_ups: admins.select { |a| step_ups.include?(a['id'].to_s) },
      present_profiles: present_profiles, own_profiles: own_profiles, opened: opened,
      shares: shares(data, pc, admins)
    }
    facts[:hashes] = cached.map do |c|
      [c[:npc]['id'], BreakEscape::CachedAccounts.hash_record_id(data, pc['id'], c[:npc]['id'])]
    end
    facts[:credentials] = credentials(data, facts)
    facts[:suspects] = suspects_at(data, facts)
    facts
  end

  def room_npc(data, id)
    AI.room_npcs(data).map { |e| e[:npc] }.find { |n| n['id'].to_s == id.to_s }
  end

  def profiles(data)
    list = data['accountProfiles']
    list.is_a?(Hash) ? list.select { |_id, p| p.is_a?(Hash) } : {}
  end

  # [[profile id, 'role' | 'personal']], role-matched first, as Game#admitted_profiles orders them.
  def admitted_profiles(data, npc)
    roles = AI.identity_roles(npc)
    found = profiles(data).filter_map do |id, p|
      next unless AI.acl_admits?(p['for'], npc)

      [id, (Array(p['for']['roles']).map(&:to_s) & roles).any? ? 'role' : 'personal']
    end
    found.partition { |_id, how| how == 'role' }.flatten(1)
  end

  # { resource id => { resource:, open: } } an admin account maps here, all links up.
  def shares(data, pc, admins)
    info = NM.room_objects(data).find { |e| e[:object]['id'] == pc['id'] }
    home = info && NM.network_of(info[:object], info[:room])
    return {} unless home

    reached = [home]
    reached.each { |net| NM.linked_networks(data, net).each { |n| reached << n unless reached.include?(n) } }
    found = reached.flat_map do |net|
      NM.resources_on(net, data).filter_map do |id, r|
        next unless r['kind'] == 'file_share' && !NM.listed_only_share?(r)

        open = r['access'].nil?
        next unless open ? net == home : admins.any? { |a| AI.acl_admits?(r['access'], a) }

        [id, { resource: r, open: open }]
      end
    end
    found.sort_by { |id, _| id.to_s }.to_h
  end

  # Every Hash in the tree.
  def walk(node, &blk)
    case node
    when Hash
      yield node
      node.each_value { |v| walk(v, &blk) }
    when Array
      node.each { |v| walk(v, &blk) }
    end
  end

  # { item id => [places] } and the item Hashes, for opened profiles and admin shares.
  def opened_items(data, facts)
    places = facts[:opened].map { |id| ["profile #{id}", profiles(data).dig(id, 'contents')] }
    places += facts[:shares].map { |id, s| ["share #{id}", s[:resource]['contents']] }
    places.flat_map do |place, contents|
      out = []
      walk(contents) { |h| out << [place, h] }
      out
    end
  end

  def credentials(data, facts)
    items = opened_items(data, facts)
    CM.registry(data).filter_map do |id, cred|
      next unless cred.is_a?(Hash)

      proof = cred['proof'].is_a?(Hash) ? cred['proof'] : {}
      wanted = [proof['held'], cred['foundIn']].compact.map(&:to_s)
      places = items.filter_map do |place, h|
        place if wanted.include?(h['id'].to_s) || h['credential'].to_s == id.to_s
      end.uniq
      next if places.empty?

      { id: id, account: cred['account'], places: places,
        other_suspects: other_suspects(data, facts[:pc], id) }
    end
  end

  # Suspects, other than this PC's owner, whose own or remembered machine the credential works on.
  def other_suspects(data, here, cred_id)
    suspects = suspect_ids(data)
    return [] if suspects.empty?

    CM.pcs_accepting(data, cred_id).reject { |pc| pc['id'] == here['id'] }.flat_map do |pc|
      [AI.owner_id(pc)] + BreakEscape::CachedAccounts.candidates(pc).map { |c| c['npc'] }
    end.uniq & (suspects - [AI.owner_id(here)])
  end

  # nil outside a deduction case. A suspect's account "opens" when they own the PC, are cached on it,
  # are an admin account there, or have a profile of their own among those opened.
  def suspects_at(data, facts)
    suspects = suspect_ids(data)
    return nil if suspects.empty?

    named = facts[:opened].flat_map { |id| Array(profiles(data).dig(id, 'for', 'people')).map(&:to_s) }
    there = [facts[:owner]] + facts[:cached].map { |c| c[:npc]['id'] } + facts[:admins].map { |a| a['id'] } + named
    clue = clue_test(data)
    all = []
    walk(data) { |h| all << h if clue.call(h) }
    seen = []
    walk(facts[:pc]) { |h| seen << h if clue.call(h) }
    opened_items(data, facts).each { |_place, h| seen << h if clue.call(h) }
    { open: suspects & there, total: suspects.length,
      clues_open: seen.map { |h| clue_key(h) }.uniq.length, clues_total: all.map { |h| clue_key(h) }.uniq.length }
  end

  def clue_key(item)
    item['id'] ? item['id'].to_s : item.object_id
  end

  # An item is a clue if it reveals or grants a case fact, or a topic-clue case deals a text to it.
  def clue_test(data)
    cells = BreakEscape::DeductionRoutes.cell_ids(data)
    topic = BreakEscape::DeductionRoutes.deduction(data)['topicClues']
    topic = {} unless topic.is_a?(Hash)
    dealt = %w[objectTexts readers].flat_map { |k| topic[k].is_a?(Hash) ? topic[k].keys : [] }
    dealt += Array(topic['relics'].is_a?(Hash) ? topic['relics'].values : nil).flat_map do |r|
      r.is_a?(Hash) ? Array(r['items']) : []
    end
    lambda do |h|
      facts = Array(h['revealsFacts'])
      walk(h['triggerOnInteract']) do |action|
        facts += [action['grant_fact']].compact + Array(action['grant_facts'])
      end
      facts &= cells if cells.any?
      facts.any? || (h['id'] && dealt.include?(h['id'].to_s)) || false
    end
  end

  def warnings_for(facts)
    pc = facts[:pc]['id']
    out = facts[:step_ups].reject { |a| AI.account_only?(a) }.map do |a|
      "the step-up at '#{pc}' makes the player '#{a['id']}', a named person, not a separate administrator account."
    end
    open = facts.dig(:suspects, :open)
    out << "'#{pc}' opens #{open.length} suspects' accounts (#{open.join(', ')})." if open && open.length > 1
    facts[:credentials].each do |c|
      next if c[:other_suspects].empty?

      out << "credential '#{c[:id]}', reachable from '#{pc}' (#{c[:places].join(', ')}), works on a machine of " \
             "another suspect (#{c[:other_suspects].join(', ')})."
    end
    out
  end

  def block(facts)
    lines = ["  #{facts[:pc]['id']} (#{facts[:room]}): admin = #{admin_text(facts)}"]
    lines << "    owner: #{facts[:owner] || 'none'}; cached: #{cached_text(facts)}"
    lines << "    profiles opened for owner and cached: #{join(facts[:present_profiles])}"
    own = facts[:own_profiles].map do |id, list|
      "#{id}: #{join(list.map { |profile, how| "#{profile} (#{how})" })}"
    end
    lines << "    admin account's own profiles: #{own.join('; ')}"
    hashes = facts[:hashes].map { |npc, id| "#{npc} (#{id || 'no hash record'})" }
    lines << "    hashes to collect: #{join(hashes)}"
    creds = facts[:credentials].map { |c| "#{c[:id]} for #{c[:account]} in #{c[:places].join(' + ')}" }
    lines << "    credentials reachable: #{join(creds)}"
    shares = facts[:shares].map { |id, s| s[:open] ? "#{id} (open to anyone on its network)" : id.to_s }
    lines << "    shares: #{join(shares)}"
    return lines unless (s = facts[:suspects])

    lines << "    suspects' accounts open: #{s[:open].length} of #{s[:total]} (#{join(s[:open])}); " \
             "clue items: #{s[:clues_open]} of #{s[:clues_total]}"
  end

  def admin_text(facts)
    facts[:admins].map do |a|
      next "#{a['id']} (signs in)" unless facts[:step_ups].include?(a)

      "#{a['id']} (step-up: #{AI.account_only?(a) ? 'separate administrator account' : 'NAMED PERSON'})"
    end.join(', ')
  end

  def cached_text(facts)
    join(facts[:cached].map { |c| c[:after] == 'borrow' ? "#{c[:npc]['id']} (after a borrow)" : c[:npc]['id'] })
  end

  def join(list)
    list.empty? ? 'none' : list.join(', ')
  end
end

def check_admin_reach(json_data)
  ValidateAdminReach.warnings(json_data)
end

if __FILE__ == $PROGRAM_NAME
  require_relative '../lib/break_escape/scenario_binding'
  ARGV.each do |path|
    data = JSON.parse(BreakEscape::ScenarioBinding.render(File.read(path), {}))
    lines = ValidateAdminReach.report_lines(data)
    next if lines.empty?

    puts "== #{File.basename(File.dirname(path))}", lines, ValidateAdminReach.warnings(data), ''
  rescue StandardError, ScriptError => e
    warn "== #{File.basename(File.dirname(path))}: not read (#{e.class})"
  end
end
