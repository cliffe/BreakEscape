# frozen_string_literal: true

# The hacking assistant: `networkView.assistant` and the room-object field `networkHost`. One entry
# point, check_assistant, called by scripts/validate_scenario.rb. The shape is the schema's job.
require_relative '../lib/break_escape/network_model'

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
  issues
end
