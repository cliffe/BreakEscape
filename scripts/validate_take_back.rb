# frozen_string_literal: true

# Keylogger take-back: an object's `takeBack` (true or { "clearGlobal": "<global>" }). One entry
# point, check_take_back, called by scripts/validate_scenario.rb. The server reads the setting in
# CaptureProofs#take_back_setting and judges the take-back in Game#retrieve_device!.
require 'json'
require_relative 'server_owned_globals'

def take_back_each_object(json_data)
  Array(json_data['rooms']&.values).each do |room|
    next unless room.is_a?(Hash)

    Array(room['objects']).each { |obj| yield obj if obj.is_a?(Hash) }
  end
end

# Every addCapture / captureProof proof hash naming a planted item, wherever it sits.
def take_back_planted_proofs(node, out = [])
  case node
  when Hash
    out << node if node['planted'].is_a?(String)
    node.each_value { |v| take_back_planted_proofs(v, out) }
  when Array
    node.each { |v| take_back_planted_proofs(v, out) }
  end
  out
end

def check_take_back(json_data)
  issues = []
  return issues unless json_data.is_a?(Hash) && json_data['rooms'].is_a?(Hash)

  err = ->(msg) { issues << "❌ ERROR: takeBack: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: takeBack: #{msg}" }
  globals = json_data['globalVariables'].is_a?(Hash) ? json_data['globalVariables'] : {}
  proofs = take_back_planted_proofs(json_data['rooms'])
  owned = scenario_server_owned_globals(json_data)

  take_back_each_object(json_data) do |obj|
    next unless obj.key?('takeBack')

    id = obj['id'].to_s
    value = obj['takeBack']
    next if value == false

    unless value == true || (value.is_a?(Hash) && (value.keys - ['clearGlobal']).empty?)
      err.call("\"#{id}\": takeBack is true or { \"clearGlobal\": \"<global>\" }, got #{value.to_json}")
      next
    end
    if id.empty?
      err.call('an object with takeBack needs an id (the take-back names it)')
      next
    end
    unless obj['requiresItem'] && obj['consumesItem'] == true && obj['triggerOnInteract'].is_a?(Array)
      err.call("\"#{id}\": takeBack needs requiresItem, consumesItem: true and a triggerOnInteract list " \
               '(the fit the server records and the browser offers back)')
    end

    name = value.is_a?(Hash) ? value['clearGlobal'] : nil
    if value.is_a?(Hash) && !(name.is_a?(String) && !name.empty?)
      err.call("\"#{id}\": clearGlobal names a global, got #{name.to_json}")
    elsif name
      if owned.include?(name)
        err.call("\"#{id}\": clearGlobal \"#{name}\" is server-owned; the fit and take-back would overwrite it")
      end
      if !globals.key?(name)
        err.call("\"#{id}\": clearGlobal \"#{name}\" is not in globalVariables")
      elsif globals[name] != false
        warn.call("\"#{id}\": clearGlobal \"#{name}\" should default to false (it is set false on take-back)")
      end
      sets = Array(obj['triggerOnInteract']).any? do |a|
        a.is_a?(Hash) && a['type'] == 'set_global' && a['key'] == name && a['value'] == true
      end
      warn.call("\"#{id}\": triggerOnInteract never sets \"#{name}\" true, so clearing it changes nothing") unless sets
    end

    wanted = Array(obj['requiresItem']).map(&:to_s)
    proofs.each do |proof|
      next unless wanted.include?(proof['planted']) && !proof.key?('on')

      warn.call("a capture proof on \"#{proof['planted']}\" has no `on`: name \"#{id}\" so only a fit there " \
                'catches and keeps the capture after a take-back')
    end
  end
  issues
end
