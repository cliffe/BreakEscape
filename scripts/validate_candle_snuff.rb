# frozen_string_literal: true

# Snuffable candles (EH2 slice A1 adds the shape checks; slice C extends them). One entry point,
# check_candle_snuff, called by scripts/validate_scenario.rb. The schema gives the shape of `snuffable`;
# this checks that the candle can actually go out and look out:
#
#   - a spriteVariants row on the object whose condition reads globalVars.<id>_snuffed, and its
#     sprite exists as assets/objects/<value>.png;
#   - an id-keyed emitter list in the room's lighting.emitters, whose first entry reads the same
#     global (it switches the pool off) and whose second entry has a colour and a radius (the lit pool);
#   - (warning) a lighting.variants[] block that names the id in its emitters without that first entry.
#
# `snuffable` belongs on a scenario object. Tiled decor cannot swap its sprite, so it cannot carry the key.
# A scenario with no `snuffable` gets no line from this file.
# True when `id` appears as a token (as BreakEscape::ReferencedObjects reads tokens) anywhere in the scenario except
# an object's own "id" value and the keys of an `emitters` hash (the candle's own lighting entry).
def candle_id_named_elsewhere?(data, id)
  walk = lambda do |v, key_is_emitter_map|
    case v
    when String then v.scan(/[A-Za-z0-9_-]+/).include?(id)
    when Array then v.any? { |x| walk.call(x, false) }
    when Hash
      v.any? do |k, x|
        next false if k == 'id'

        (!key_is_emitter_map && walk.call(k, false)) || walk.call(x, k == 'emitters')
      end
    else false
    end
  end
  walk.call(data, false)
end

def check_candle_snuff(json_data, repo_root = File.expand_path('..', __dir__))
  issues = []
  rooms = json_data.is_a?(Hash) ? json_data['rooms'] : nil
  return issues unless rooms.is_a?(Hash)

  rooms.each do |room_id, room|
    next unless room.is_a?(Hash) && room['objects'].is_a?(Array)

    room['objects'].each do |obj|
      next unless obj.is_a?(Hash) && obj['snuffable'] # truthy, as the game reads it: "snuffable": false is ignored

      id = obj['id']
      unless id.is_a?(String) && !id.empty?
        issues << "❌ ERROR: snuffable object in room '#{room_id}' has no id, so its <id>_snuffed global has no name"
        next
      end
      global = "#{id}_snuffed"
      reads = ->(cond) { cond.is_a?(String) && cond.match?(/(?<![\w.])globalVars\.#{Regexp.escape(global)}(?!\w)/) } # whole name, as candle-snuff.js readsGlobal

      variant = Array(obj['spriteVariants']).find { |v| v.is_a?(Hash) && reads.call(v['condition']) }
      if variant.nil?
        issues << "❌ ERROR: snuffable '#{id}' in room '#{room_id}' has no spriteVariants row with condition globalVars.#{global}"
      elsif variant['value'].is_a?(String) && !File.exist?(File.join(repo_root, 'public/break_escape/assets/objects', "#{variant['value']}.png"))
        issues << "❌ ERROR: snuffable '#{id}' in room '#{room_id}': its unlit sprite #{variant['value'].inspect} has no file assets/objects/#{variant['value']}.png"
      end

      emitters = room['lighting']['emitters'] if room['lighting'].is_a?(Hash)
      list = emitters[id] if emitters.is_a?(Hash)
      list = [list] if list.is_a?(Hash)
      if !list.is_a?(Array) || list.empty?
        issues << "❌ ERROR: snuffable '#{id}' in room '#{room_id}' has no id-keyed list in lighting.emitters, so its light pool would stay on"
      else
        first = list[0].is_a?(Hash) ? list[0] : {}
        lit = list[1].is_a?(Hash) ? list[1] : {}
        issues << "❌ ERROR: snuffable '#{id}' in room '#{room_id}': the first emitter entry must have condition globalVars.#{global}" unless reads.call(first['condition'])
        issues << "❌ ERROR: snuffable '#{id}' in room '#{room_id}': the second emitter entry (the lit pool) needs a colour and a radius" unless lit['color'] && lit['radius']
      end

      if candle_id_named_elsewhere?(json_data, id)
        issues << "⚠️ WARNING: snuffable '#{id}' in room '#{room_id}' is named outside lighting.emitters (an objective, trigger, lock or mapping); a lit candle is not a tap target, so the player cannot tap it to act on that"
      end

      Array(room.dig('lighting', 'variants')).each_with_index do |var, i|
        next unless var.is_a?(Hash) && var['emitters'].is_a?(Hash) && var['emitters'].key?(id)

        vlist = var['emitters'][id]
        vlist = [vlist] if vlist.is_a?(Hash)
        first = vlist.is_a?(Array) && vlist[0].is_a?(Hash) ? vlist[0] : {}
        issues << "⚠️ WARNING: room '#{room_id}' lighting.variants[#{i}] sets emitters for snuffable '#{id}' without the globalVars.#{global} entry first; the candle would relight in that variant" unless reads.call(first['condition'])
      end
    end
  end
  issues
end
