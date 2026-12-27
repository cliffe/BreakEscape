# frozen_string_literal: true

module BreakEscape
  # Tide events (T5_TIDE_EVENTS.md sections 3, 4 and 7): pure Ruby, no database, no clock, no ActiveSupport, so the
  # validator can load it by path. Every name and number is data in the scenario's top-level `tideEvents` block:
  #
  #   "tideEvents": {
  #     "marks": [ { "id": "ev_1", "peakRise": 6, "minutes": 10 },
  #                { "id": "deep", "peakRise": 13, "minutes": 18, "fixed": "deep" }, ... ],   ascending
  #     "fixed": { "deep": { "due": "tide_deep_due", "closedBy": "tide_deep_clear" } },
  #     "pool":  [ { "id": "lights", "due": "...", "warned": "...", "cost": "...", "fixedTask": "...",
  #                  "lostTo": "...", "notSlots": ["ev_1"] }, ... ],
  #     "gapSeconds": 90, "deadlineMinutes": 3, "unwarnedMinutes": 10,
  #     "dropGlobals": ["..."],      R7: drops dealt events not yet warned
  #     "finaleGlobals": ["..."],    drops every queued event and the fixed one, and dealt ones not yet warned
  #     "bringForward": [ { "when": "pq_<s>_helped", "cause": "<global>" } ],   optional, see below
  #     "holdSeconds": 20, "fromGlobal": "<global>", "graceCapSeconds": 120      optional
  #   }
  #
  # bringForward (opt-in): each entry acts once, the first step its `when` global is true. After holdSeconds the next
  # event not yet due comes forward: the first queued mark no other entry has claimed, else the next unreached mark in
  # mark order (marked reached and queued). No event is added, skipped or run twice, and while an entry holds nothing
  # is released, so a rise that crossed a mark on the same hand-in still starts exactly one event. Nothing left, or the
  # finale open = nothing. The release still waits for a running event and the gap. `cause` (a server-only global) is
  # written true just before the brought-forward event's due global, and kept in state['forward']['claimed'].
  # fromGlobal (opt-in): the events' clock (the minutes fallback, holds, gaps, deadlines) starts when it turns true.
  # A pool event's graceNpc (opt-in): a deadline that falls while that NPC's chat is open (the tick's `chat`, which is
  # the client's word and so only ever delays, once per event, at most graceCapSeconds) is charged one tick after the
  # chat closes; the fix task done meanwhile wins, and lostTo still charges at once.
  #
  # A mark with `fixed` runs that fixed event in every game; every other mark is a slot the deal fills from the pool.
  # The state (player_state['tideEvents'], string keys, mutated by `step`):
  #   { 'cfg', 'dealt' => { slot => pool id }, 'peakRise', 'reached' => [mark], 'queue' => [mark],
  #     'active' => { 'mark', 'dueMs', 'warnedMs' } | nil, 'closed' => { mark => outcome }, 'lastClosedMs' }
  # lostTo (optional) is a global the client writes (from ink) when the player has already lost the event: the cost
  # lands on the next step, warned or not, finale or not; a completed fix task still wins. It is not server-only.
  # Outcomes: handled (fix task done), ignored (deadline passed or lostTo: cost written), dropped, cleared (fixed event).
  module TideEventModel
    DEFAULTS = { 'gapSeconds' => 90, 'deadlineMinutes' => 3, 'unwarnedMinutes' => 10 }.freeze
    OPTIONAL_DEFAULTS = { 'holdSeconds' => 20, 'graceCapSeconds' => 120 }.freeze
    # The tick's chat argument when the step is not a tick (a doom apply): the grace neither starts nor moves on.
    NO_TICK = :no_tick

    module_function

    def str?(value)
      value.is_a?(String) && !value.empty?
    end

    def num?(value)
      value.is_a?(Numeric) && value >= 0
    end

    def names(list)
      list.is_a?(Array) ? list.select { |n| str?(n) } : []
    end

    # The block, normalised (unknown keys dropped), or nil when the scenario has none or it has no marks.
    def config_in(data)
      block = data.is_a?(Hash) ? data['tideEvents'] : nil
      return nil unless block.is_a?(Hash)

      marks = (block['marks'].is_a?(Array) ? block['marks'] : []).select { |m| m.is_a?(Hash) && str?(m['id']) }.map do |m|
        mark = { 'id' => m['id'], 'peakRise' => num?(m['peakRise']) ? m['peakRise'] : nil,
                 'minutes' => num?(m['minutes']) ? m['minutes'] : nil }
        mark['fixed'] = m['fixed'] if str?(m['fixed'])
        mark
      end
      return nil if marks.empty?

      fixed = (block['fixed'].is_a?(Hash) ? block['fixed'] : {}).each_with_object({}) do |(id, f), out|
        out[id] = { 'due' => f['due'], 'closedBy' => f['closedBy'] } if f.is_a?(Hash) && str?(f['due'])
      end
      pool = (block['pool'].is_a?(Array) ? block['pool'] : []).select { |p| p.is_a?(Hash) && str?(p['id']) && str?(p['due']) }.map do |p|
          ev = { 'id' => p['id'], 'due' => p['due'], 'warned' => p['warned'], 'cost' => p['cost'],
               'fixedTask' => p['fixedTask'], 'lostTo' => p['lostTo'], 'notSlots' => names(p['notSlots']) }
        ev['graceNpc'] = p['graceNpc'] if str?(p['graceNpc'])
        ev
      end
      cfg = { 'marks' => marks, 'fixed' => fixed, 'pool' => pool,
              'dropGlobals' => names(block['dropGlobals']), 'finaleGlobals' => names(block['finaleGlobals']) }
      DEFAULTS.each { |key, default| cfg[key] = num?(block[key]) ? block[key] : default }
      add_optional_config!(cfg, block)
      cfg
    end

    # The opt-in keys, only when authored, so a scenario without them stores the same cfg as before.
    def add_optional_config!(cfg, block)
      forward = (block['bringForward'].is_a?(Array) ? block['bringForward'] : []).select { |f| f.is_a?(Hash) && str?(f['when']) }
      unless forward.empty?
        cfg['bringForward'] = forward.map { |f| { 'when' => f['when'], 'cause' => str?(f['cause']) ? f['cause'] : nil } }
        cfg['holdSeconds'] = num?(block['holdSeconds']) ? block['holdSeconds'] : OPTIONAL_DEFAULTS['holdSeconds']
      end
      cfg['fromGlobal'] = block['fromGlobal'] if str?(block['fromGlobal'])
      return unless cfg['pool'].any? { |p| p['graceNpc'] }

      cfg['graceCapSeconds'] = num?(block['graceCapSeconds']) ? block['graceCapSeconds'] : OPTIONAL_DEFAULTS['graceCapSeconds']
    end

    # The globals only the server may write, dealt or not, so a refused write never shows the deal: every pool
    # event's due and cost, and every fixed event's due.
    def server_only_names(cfg)
      return [] unless cfg

      out = cfg['pool'].flat_map { |p| [p['due'], p['cost']] } + cfg['fixed'].values.map { |f| f['due'] }
      out += Array(cfg['bringForward']).map { |f| f['cause'] }
      out.select { |n| str?(n) }.uniq.sort
    end

    def slots(cfg)
      cfg['marks'].reject { |m| m['fixed'] }.map { |m| m['id'] }
    end

    # { slot => pool id }: one deal, uniform over every valid assignment (each slot a different pool event, never one
    # of the event's notSlots). {} when no assignment fits.
    def deal(cfg, seed)
      ids = slots(cfg)
      valid = assignments(ids, cfg['pool'], [])
      return {} if valid.empty?

      pick = valid[Random.new(seed.to_i).rand(valid.size)]
      ids.zip(pick).to_h
    end

    def assignments(slots_left, pool, used)
      return [[]] if slots_left.empty?

      slot = slots_left.first
      pool.each_with_object([]) do |p, out|
        next if used.include?(p['id']) || p['notSlots'].include?(slot)

        assignments(slots_left.drop(1), pool, used + [p['id']]).each { |rest| out << [p['id']] + rest }
      end
    end

    # A mark is reached by its peak rise or by its fallback in active minutes, whichever comes first.
    def reached?(mark, peak_rise, active_min)
      (!mark['peakRise'].nil? && peak_rise >= mark['peakRise']) || (!mark['minutes'].nil? && active_min >= mark['minutes'])
    end

    def fresh_state(cfg, dealt)
      { 'cfg' => cfg, 'dealt' => dealt, 'peakRise' => 0, 'reached' => [], 'queue' => [], 'active' => nil,
        'closed' => {}, 'lastClosedMs' => nil }
    end

    def truthy?(globals, name)
      v = globals[name]
      !(v.nil? || v == false || v == 0 || v == '')
    end

    # One step. peak_rise: the tide's level now minus its start. active_ms: active ms since the evening started.
    # globals: the player's globals (read only). tasks_done: completed task ids. chat: on a tick, the NPC whose chat
    # the client says is open (nil = none); NO_TICK otherwise. Returns the globals to write ({} when none); mutates state.
    def step(state, peak_rise:, active_ms:, globals:, tasks_done:, chat: NO_TICK)
      cfg = state['cfg']
      writes = {}
      state['peakRise'] = [state['peakRise'].to_i, peak_rise.to_i].max
      finale = cfg['finaleGlobals'].any? { |g| truthy?(globals, g) }
      drop = cfg['dropGlobals'].any? { |g| truthy?(globals, g) }
      queue_reached!(state, cfg, active_ms)
      prune_queue!(state, finale: finale, drop: drop)
      note_forward!(state, cfg, globals, active_ms)
      run_active!(state, cfg, writes, active_ms: active_ms, globals: globals, tasks_done: tasks_done,
                                      finale: finale, drop: drop, chat: chat)
      resolve_forward!(state, cfg, active_ms, finale)
      release!(state, cfg, writes, active_ms) unless finale || forward_holding?(state)
      writes
    end

    # --- bringForward ---

    def forward_state(state)
      state['forward'] ||= { 'done' => [], 'pending' => [], 'claimed' => {} }
    end

    # Each entry whose `when` is true for the first time starts its hold.
    def note_forward!(state, cfg, globals, active_ms)
      list = cfg['bringForward']
      return unless list.is_a?(Array) && !list.empty?

      fw = forward_state(state)
      list.each_with_index do |entry, i|
        next if fw['done'].include?(i) || fw['pending'].any? { |p| p['i'] == i } || !truthy?(globals, entry['when'])

        fw['pending'] << { 'i' => i, 'atMs' => active_ms }
      end
    end

    def forward_holding?(state)
      fw = state['forward']
      fw.is_a?(Hash) && !fw['pending'].empty?
    end

    # Entries whose hold is over, in the order they started: each claims one event, or nothing.
    def resolve_forward!(state, cfg, active_ms, finale)
      fw = state['forward']
      return unless fw.is_a?(Hash) && !fw['pending'].empty?

      hold_ms = cfg['holdSeconds'].to_f * 1000
      while (head = fw['pending'].first) && (finale || active_ms - head['atMs'].to_i >= hold_ms)
        fw['pending'].shift
        fw['done'] << head['i']
        next if finale

        target = forward_target!(state, cfg)
        fw['claimed'][target] = cfg['bringForward'][head['i']]['cause'] if target
      end
    end

    # The first queued mark not yet claimed, else the next unreached mark that carries an event (reached and queued
    # here). A mark with no event dealt is marked reached on the way, as the clock would. nil when none is left.
    def forward_target!(state, cfg)
      claimed = state['forward']['claimed']
      queued = state['queue'].find { |id| !claimed.key?(id) }
      return queued if queued

      cfg['marks'].each do |mark|
        id = mark['id']
        next if state['reached'].include?(id)

        state['reached'] << id
        next unless mark['fixed'] ? cfg['fixed'][mark['fixed']] : state['dealt'][id]

        state['queue'] << id
        order = cfg['marks'].map { |m| m['id'] }
        state['queue'] = state['queue'].sort_by { |q| [fixed_mark?(cfg, q) ? 0 : 1, order.index(q)] }
        return id
      end
      nil
    end

    def queue_reached!(state, cfg, active_ms)
      cfg['marks'].each do |mark|
        id = mark['id']
        next if state['reached'].include?(id) || !reached?(mark, state['peakRise'], active_ms / 60_000.0)

        state['reached'] << id
        state['queue'] << id if mark['fixed'] ? cfg['fixed'][mark['fixed']] : state['dealt'][id]
      end
      order = cfg['marks'].map { |m| m['id'] }
      # A jump past several marks queues them in mark order; the fixed event always goes first (section 4)
      state['queue'] = state['queue'].sort_by { |id| [fixed_mark?(cfg, id) ? 0 : 1, order.index(id)] }
    end

    def fixed_mark?(cfg, id)
      !cfg['marks'].find { |m| m['id'] == id }&.dig('fixed').nil?
    end

    def prune_queue!(state, finale:, drop:)
      cfg = state['cfg']
      state['queue'] = state['queue'].reject do |id|
        gone = finale || (drop && !fixed_mark?(cfg, id))
        state['closed'][id] = 'dropped' if gone
        gone
      end
    end

    def pool_event(state, cfg, mark_id)
      cfg['pool'].find { |p| p['id'] == state['dealt'][mark_id] }
    end

    def fixed_event(cfg, mark_id)
      cfg['fixed'][cfg['marks'].find { |m| m['id'] == mark_id }&.dig('fixed')]
    end

    def run_active!(state, cfg, writes, active_ms:, globals:, tasks_done:, finale:, drop:, chat: NO_TICK)
      active = state['active']
      return unless active

      id = active['mark']
      if fixed_mark?(cfg, id)
        ev = fixed_event(cfg, id)
        if finale
          writes[ev['due']] = false
          close!(state, id, 'dropped', active_ms)
        elsif str?(ev['closedBy']) && truthy?(globals, ev['closedBy'])
          close!(state, id, 'cleared', active_ms)
        end
        return
      end

      ev = pool_event(state, cfg, id)
      if ev.nil?
        close!(state, id, 'dropped', active_ms)
      elsif str?(ev['fixedTask']) && tasks_done.include?(ev['fixedTask'])
        close!(state, id, 'handled', active_ms)
      elsif str?(ev['lostTo']) && truthy?(globals, ev['lostTo'])
        # already lost: ahead of the warned, finale and drop checks, so nothing swallows the cost
        writes[ev['cost']] = true if str?(ev['cost'])
        close!(state, id, 'ignored', active_ms)
      else
        active['warnedMs'] = active_ms if active['warnedMs'].nil? && str?(ev['warned']) && truthy?(globals, ev['warned'])
        if finale && !active['warnedMs'].nil?
          # nothing lands during the finale: a warned event closes with no cost (its due stays as it is)
          close!(state, id, 'dropped', active_ms)
        elsif active['warnedMs'].nil?
          # never warned: a drop global, the finale or the unwarned limit drops it, with no cost
          if finale || drop || active_ms - active['dueMs'].to_i >= cfg['unwarnedMinutes'] * 60_000
            writes[ev['due']] = false
            close!(state, id, 'dropped', active_ms)
          end
        elsif active_ms - active['warnedMs'] >= cfg['deadlineMinutes'] * 60_000
          return if grace_hold?(active, ev, cfg, active_ms, chat)

          # warned: it runs to its end whatever else happens (the finale aside, above)
          writes[ev['cost']] = true if str?(ev['cost'])
          close!(state, id, 'ignored', active_ms)
        end
      end
    end

    # The deadline has passed. True while the event's own chat holds the charge (see graceNpc above). Once per event:
    # the first tick that finds the chat closed is its last, and the cap ends it whatever the client says.
    def grace_hold?(active, ev, cfg, active_ms, chat)
      npc = ev['graceNpc']
      return false unless str?(npc)

      grace = active['grace']
      if grace.nil?
        return true if chat == NO_TICK # not a tick: the next tick decides, with the chat it reports
        return false unless chat == npc

        active['grace'] = { 'fromMs' => active_ms, 'closedSeen' => false }
        return true
      end
      return false if grace['closedSeen'] == true && chat != NO_TICK
      return false if active_ms - grace['fromMs'].to_i >= cfg['graceCapSeconds'].to_f * 1000
      return true if chat == NO_TICK || chat == npc

      grace['closedSeen'] = true
      true
    end

    def close!(state, id, outcome, active_ms)
      state['closed'][id] = outcome
      state['active'] = nil
      state['lastClosedMs'] = active_ms
    end

    def release!(state, cfg, writes, active_ms)
      return if state['active'] || state['queue'].empty?
      return if state['lastClosedMs'] && active_ms - state['lastClosedMs'] < cfg['gapSeconds'] * 1000

      id = state['queue'].shift
      ev = fixed_mark?(cfg, id) ? fixed_event(cfg, id) : pool_event(state, cfg, id)
      cause = state.dig('forward', 'claimed', id)
      writes[cause] = true if str?(cause) # just before the due global, so the line can hang on it
      writes[ev['due']] = true
      state['active'] = { 'mark' => id, 'dueMs' => active_ms, 'warnedMs' => nil }
    end
  end
end
