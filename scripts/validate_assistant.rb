# frozen_string_literal: true

# The hacking assistant: `networkView.assistant` and the room-object field `networkHost`. One entry
# point, check_assistant, called by scripts/validate_scenario.rb. The shape is the schema's job.
require_relative '../lib/break_escape/deduction_routes'
require_relative '../lib/break_escape/network_model'
require_relative 'server_owned_globals'
require_relative '../lib/break_escape/npc_records'

def check_assistant(json_data)
  return [] unless json_data.is_a?(Hash)

  nm = BreakEscape::NetworkModel
  issues = []
  err = ->(msg) { issues << "❌ ERROR: assistant: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: assistant: #{msg}" }

  view = json_data['networkView']
  setting = view.is_a?(Hash) ? view['assistant'] : nil
  if setting == true || setting.is_a?(Hash)
    setting = {} if setting == true
    name = setting['tokensGlobal']
    globals = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
    if !name.is_a?(String) || name.empty?
      warn.call("'networkView.assistant' has no tokensGlobal, so the tokens start again on a reload")
    elsif !globals.key?(name)
      err.call("tokensGlobal '#{name}' is not declared in globalVariables")
    elsif !(globals[name].is_a?(Integer) && globals[name] >= 0)
      err.call("tokensGlobal '#{name}' must be declared as a whole number, 0 or more (the starting count)")
    elsif setting.key?('tokens') && setting['tokens'] != globals[name]
      warn.call("tokens is #{setting['tokens']} but tokensGlobal '#{name}' starts at #{globals[name]}, which wins")
    end
    if name.is_a?(String) && globals.key?(name) && scenario_server_owned_globals(json_data).include?(name)
      err.call("tokensGlobal '#{name}' is one only the server may write, so spent tokens would not be saved " \
               "and a reload would refill them; give the assistant a global of its own")
    end
    issues.concat(check_hint_givers(json_data, setting['hintGivers'])) if setting.key?('hintGivers')
  elsif view.is_a?(Hash) && view['hailMary'] == true
    warn.call("'networkView.hailMary' does nothing yet (the console command is not available); " \
              "set networkView.assistant for the button")
  end

  objects = nm.room_objects(json_data)
  known = nm.hosts(json_data).keys + objects.filter_map { |e| e[:object]['id'] if nm.sign_in_object?(e[:object]) }
  objects.each do |entry|
    obj = entry[:object]
    next unless obj.key?('networkHost')

    next if known.include?(obj['networkHost'])

    err.call("'#{entry[:path]}' networkHost #{obj['networkHost'].inspect} names no host " \
             "(a key of the top-level hosts, or a sign-in PC's id)")
  end
  issues.concat(check_mythos_reads(json_data, objects, setting))
  issues
end

# `mythosReads` on a sign-in PC (Mythos reads mail it broke into, app/models/break_escape/mythos_reads.rb): the mailbox
# Mythos reads from that machine. It must sit on a sign-in PC and name a mailbox an account reads.
def check_mythos_reads(json_data, objects, setting)
  issues = []
  mail = json_data.dig('social', 'mailClient')
  boxes = Array(mail.is_a?(Hash) ? mail['accounts'] : nil).grep(Hash).filter_map do |a|
    box = a['mailbox'].is_a?(String) && !a['mailbox'].empty? ? a['mailbox'] : a['id']
    box if box.is_a?(String)
  end
  objects.each do |entry|
    obj = entry[:object]
    next unless obj.key?('mythosReads')

    at = "'#{entry[:path]}' mythosReads #{obj['mythosReads'].inspect}"
    issues << "❌ ERROR: assistant: #{at} is on an object that is not a sign-in PC (lockType login)" unless BreakEscape::NetworkModel.sign_in_object?(obj)
    issues << "❌ ERROR: assistant: #{at} names no mailbox a social.mailClient account reads" unless boxes.include?(obj['mythosReads'])
    unless setting.is_a?(Hash) && setting['people'] == true
      issues << "⚠️ WARNING: assistant: #{at} does nothing without networkView.assistant.people: true"
    end
  end
  issues.concat(check_mythos_mail_devices(json_data, objects)) if setting.is_a?(Hash) && setting['people'] == true
  issues
end

# A mail device with no accountIds shows every account on the page, but Mythos reads only the accounts a device lists
# (or a sign-in PC's mythosReads mailbox), so it reads nothing there. Looks inside sign-in PCs, and at the devices in
# startItemsInInventory and every NPC's itemsHeld, where the server looks for a held laptop.
def check_mythos_mail_devices(json_data, objects)
  all = []
  inner = lambda do |list, path|
    Array(list).each_with_index do |obj, idx|
      next unless obj.is_a?(Hash)

      all << { object: obj, path: "#{path}[#{idx}]" }
      inner.call(obj['contents'], "#{path}[#{idx}]/contents")
    end
  end
  objects.each do |entry|
    all << entry
    inner.call(entry[:object]['contents'], "#{entry[:path]}/contents") if BreakEscape::NetworkModel.sign_in_object?(entry[:object])
  end
  inner.call(json_data['startItemsInInventory'], 'startItemsInInventory')
  holders = { 'npcs' => json_data['npcs'] }
  BreakEscape::DeductionRoutes.rooms(json_data).each { |id, room| holders["rooms/#{id}/npcs"] = room['npcs'] }
  holders.each do |at, npcs|
    Array(npcs).each_with_index do |npc, i|
      inner.call(npc['itemsHeld'], "#{at}[#{i}]/itemsHeld") if npc.is_a?(Hash)
    end
  end
  all.filter_map do |entry|
    obj = entry[:object]
    next unless obj['type'] == 'mail_terminal' || (obj['laptopApp'].is_a?(Hash) && obj['laptopApp']['kind'] == 'mail')

    ids = obj['minigameData'].is_a?(Hash) ? obj['minigameData']['accountIds'] : nil
    next if ids.is_a?(Array) && !ids.empty?

    "⚠️ WARNING: assistant: '#{entry[:path]}' is a mail device with no minigameData.accountIds: the page shows " \
      'every account on it, but Mythos reads no mail through it (list the accounts, or set mythosReads on its sign-in PC)'
  end
end

# networkView.assistant.hintGivers (Mythos hints, app/models/break_escape/mythos_hints.rb): each entry's
# giver must be an NPC, its roles playerRoles ids, its favour a social.deduction.favours key, and its
# globals declared. The shape is the schema's job; a mission without the list is not looked at.
def check_hint_givers(json_data, list)
  issues = []
  err = ->(msg) { issues << "❌ ERROR: assistant: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: assistant: #{msg}" }
  unless list.is_a?(Array)
    err.call('hintGivers must be a list')
    return issues
  end

  npcs = BreakEscape::NpcRecords.scenario_npc_records(json_data).filter_map { |n| n['id'] if n.is_a?(Hash) }
  roles = Array(json_data['playerRoles']).filter_map { |r| r['id'] if r.is_a?(Hash) }
  favours = json_data.dig('social', 'deduction', 'favours')
  favours = favours.is_a?(Hash) ? favours.keys : []
  globals = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'].keys : []
  list.each_with_index do |entry, i|
    at = "hintGivers[#{i}]"
    next err.call("#{at} must be an object") unless entry.is_a?(Hash)

    giver = entry['giver']
    err.call("#{at} giver #{giver.inspect} is no NPC in the scenario") unless npcs.include?(giver)
    Array(entry['roles']).each do |role|
      err.call("#{at} roles names #{role.inspect}, which is no playerRoles id") unless roles.include?(role)
    end
    if entry.key?('favour') && !favours.include?(entry['favour'])
      err.call("#{at} favour #{entry['favour'].inspect} is no social.deduction.favours key")
    end
    %w[closedBy openedBy].each do |key|
      Array(entry[key]).each do |name|
        warn.call("#{at} #{key} global #{name.inspect} is not declared in globalVariables") unless globals.include?(name)
      end
    end
    if %w[key keycard].include?(entry['item']) && !entry.key?('opens')
      warn.call("#{at} gives a #{entry['item']} but has no opens list, so it counts for every #{entry['item']} lock")
    end
  end
  issues
end
