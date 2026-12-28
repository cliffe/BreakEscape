# frozen_string_literal: true

module BreakEscape
  # Ruby twin of public/break_escape/js/systems/doom-model.js (doom contract section 5). Pure: no
  # database, no clock. Both run test/fixtures/doom/vectors.json. A change goes through
  # planning_notes/.../deduction/doom/CONTRACT.md first.
  #
  # config: { 'start', 'max', 'drift' => { 'perMinute', 'until', 'from', 'fromDefault' } | nil,
  #           'sources' => { id => { 'amount', 'repeat', 'reason', 'quiet' } | [amount, repeat, reason, quiet?] },
  #           'thresholds' => [[id, at]] ascending, 'serverOnly' => [id] }
  # state (string keys, mutated in place): added, applied, recent, activeMs, lastTickAt, driftFromMs, crossed
  module DoomModel
    GRACE_MS = 90_000
    SANITY_MS = 300_000
    NEXT_DEFAULT = 'Next: {threshold} at {at}'
    # The threshold action that opens the rite screen (personal quests S6c). It is a client action: the server hands it
    # to the browser in the threshold's effect list like any other it does not run itself. The validator accepts it
    # only on the `rite` threshold of a case with `quests`.
    RITE_ACTION = 'open_rite'
    RITE_THRESHOLD = 'rite'

    module_function

    def fresh_state
      { 'added' => 0, 'applied' => {}, 'recent' => [], 'activeMs' => 0, 'lastTickAt' => nil,
        'driftFromMs' => nil, 'crossed' => [] }
    end

    def blank?(value)
      value.nil? || value == false || value == 0 || value == ''
    end

    def drift_from?(drift)
      drift && !drift['from'].nil? && drift['from'] != ''
    end

    def drift_of(config, state)
      drift = config['drift']
      return 0 unless drift

      from_ms = 0
      if drift_from?(drift)
        return 0 if state['driftFromMs'].nil?

        from_ms = state['driftFromMs']
      end
      drift_ms = [0, state['activeMs'].to_i - from_ms].max
      until_level = drift['until'] || config['max']
      [((drift['perMinute'] * drift_ms) / 60_000.0).floor, until_level - config['start']].min
    end

    def level_of(config, state)
      [config['max'], [0, config['start'] + state['added'].to_i + drift_of(config, state)].max].min
    end

    def source_parts(src)
      if src.is_a?(Array)
        return { amount: src[0], repeat: src[1].nil? ? 1 : src[1], reason: src[2], quiet: src[3] == true }
      end

      { amount: src['amount'], repeat: src['repeat'] || 1, reason: src['reason'], quiet: src['quiet'] == true }
    end

    def crossings(config, state)
      level = level_of(config, state)
      out = []
      (config['thresholds'] || []).each do |id, at|
        next unless at <= level && !state['crossed'].include?(id)

        state['crossed'] << id
        out << id
      end
      out
    end

    # n is the browser's send count (nil for a server-run apply). Returns { applied:, reason:, newly_crossed: }.
    def apply_source(config, state, source_id, n = nil)
      raw = (config['sources'] || {})[source_id]
      return refusal('unknown') unless raw

      src = source_parts(raw)
      done = state['applied'][source_id].to_i
      unless n.nil?
        return refusal('server') if (config['serverOnly'] || []).include?(source_id)
        return refusal('done') if n <= done
      end
      return refusal('used') if done >= src[:repeat]

      # Clamp the level (drift included), so a fall under drift is never lost.
      lvl = level_of(config, state)
      state['added'] = [config['max'], [0, lvl + src[:amount]].max].min - config['start'] - drift_of(config, state)
      state['applied'][source_id] = done + 1
      entry = { 'source' => source_id, 'amount' => src[:amount], 'reason' => src[:reason],
                'level' => level_of(config, state) }
      entry['quiet'] = true if src[:quiet]
      state['recent'] << entry
      state['recent'].shift while state['recent'].length > 3
      { applied: true, reason: nil, newly_crossed: crossings(config, state) }
    end

    # What the rite screen shows as "why the tide is here" (plan 1.6): one line per source the player has applied, in the
    # order of the stored `applied` hash (jsonb re-sorts its keys, so this is not the order they happened), from `applied` (source id to count) and the memo's amount and reason, plus the
    # drift as its own figure. No new storage; a source never applied has no line, and no source config is returned
    # beyond the amount and reason of what already happened. Bounded by the number of declared sources.
    def rite_view(config, state)
      causes = []
      (state['applied'] || {}).each do |id, count|
        raw = (config['sources'] || {})[id]
        n = count.to_i
        next unless raw && n.positive?

        src = source_parts(raw)
        causes << { 'amount' => src[:amount] * n, 'reason' => src[:reason].to_s, 'count' => n }
      end
      view = { 'level' => level_of(config, state), 'max' => config['max'], 'drift' => drift_of(config, state), 'causes' => causes }
      view['start'] = config['start'] if config['start'].to_i.positive?
      view
    end

    def refusal(reason)
      { applied: false, reason: reason, newly_crossed: [] }
    end

    # One tick at server time now (ms). resume: true counts a gap of 0 (the browser's pause ended). elapsed_ms: the saved scenarioClock (nil for no cap).
    def tick(config, state, now, elapsed_ms: nil, globals: {}, resume: false)
      gap = state['lastTickAt'].nil? ? 0 : now - state['lastTickAt']
      gap = 0 unless gap >= 1 && gap <= GRACE_MS
      gap = 0 if resume # H-m2: a pause just ended, so the time since the last tick was not played
      state['lastTickAt'] = now
      nxt = state['activeMs'] + gap
      nxt = [nxt, elapsed_ms + SANITY_MS].min unless elapsed_ms.nil?
      state['activeMs'] = [state['activeMs'], nxt].max
      drift = config['drift']
      if drift_from?(drift) && state['driftFromMs'].nil?
        value = (globals || {}).key?(drift['from']) ? globals[drift['from']] : drift['fromDefault']
        state['driftFromMs'] = state['activeMs'] unless blank?(value)
      end
      { newly_crossed: crossings(config, state) }
    end

    # display: { 'format', 'scale', 'unit', 'decimals', 'bands' }
    def readout(display, level, max)
      d = display || {}
      case d['format']
      when 'value' then level.to_s
      when 'unit'
        decimals = d['decimals'].to_i
        text = format("%.#{decimals}f", (level * (d['scale'] || 1)).round(decimals)) # round half up, as toFixed
        d['unit'].to_s.empty? ? text : "#{text} #{d['unit']}"
      when 'band'
        (d['bands'] || []).select { |b| b['from'] <= level }.last&.fetch('label', '').to_s
      else "#{(level * 100.0 / max).round}%"
      end
    end

    def next_mark(thresholds, level)
      (thresholds || []).find { |t| t['at'] > level }
    end

    def aria_value_text(view, level, strings = nil)
      head = "#{view['label']}: #{readout(view['display'], level, view['max'])}"
      mark = next_mark(view['thresholds'], level)
      return head unless mark

      tpl = (strings && strings['cardNext']) || NEXT_DEFAULT
      # hideLabelsUntilNear: the bar shows "?" until the level is within 15 % of max; the aria text must not name it either.
      hidden = view['hideLabelsUntilNear'] && mark['at'] - level > 0.15 * view['max']
      vars = { 'threshold' => hidden ? '?' : mark['label'], 'at' => readout(view['display'], mark['at'], view['max']) }
      "#{head}. #{tpl.gsub(/\{(\w+)\}/) { vars.fetch(Regexp.last_match(1), Regexp.last_match(0)) }}."
    end
  end
end
