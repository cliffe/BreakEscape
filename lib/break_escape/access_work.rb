# frozen_string_literal: true

require 'json'
require_relative 'access_identities' unless defined?(BreakEscape::AccessIdentities)
require_relative 'network_model' unless defined?(BreakEscape::NetworkModel)

module BreakEscape
  # Access model slice 9.2 (docs/achitechture/ACCESS_MODEL_SLICE_9_2_PLAN.md, section 10): one
  # resolver for work, outages and frustration, called by the server (Game) and by the validator,
  # so the two cannot drift apart. It resolves an NPC's work list (its roles in order, `staff`
  # last, then its own `+` and `-`), its frustration settings (defaults, then role defaults, then
  # its own, field by field), its workarounds, the "can fail" rule, use times, the desk rule, an
  # NPC's places for a need and its shortest use time there, and the causes the server owns.
  #
  # Plain Ruby with no Rails methods, as AccessIdentities and NetworkModel are.
  module AccessWork
    module_function

    FRUSTRATION_DEFAULTS = { 'perFail' => 25, 'easePerSuccess' => 10, 'breakDrain' => 10 }.freeze
    FRUSTRATION_BOUNDS = { 'perFail' => [1, 100], 'easePerSuccess' => [0, 100], 'breakDrain' => [0, 50] }.freeze
    NEEDS_DEFAULT_USE_SECONDS = 20   # npc-needs.js: clamp(useSeconds, 0, 600), else 20
    NEEDS_DEFER_MIN = 4              # npc-needs.js NEEDS_DEFER_MIN
    SOCIAL_USE_SECONDS = 20          # plan 8.1: socialUse.useSeconds default
    JUDGED_NEEDS = %w[work social_media].freeze
    WORKAROUND_KINDS = %w[writes_down prop_door emit borrow_session share_login].freeze
    PRESETS_FILE = File.expand_path('../../public/break_escape/js/data/office-presets.json', __dir__)
    FAIL_CAUSES = %w[down unreachable no_access off locked_out social_blocked usb_refused].freeze
    # The needs a lockout at the NPC's own station stops (sub-slice L; user decision q33: every
    # use of that PC, social media included)
    LOCKOUT_NEEDS = %w[work social_media].freeze

    # ── scenario reads ──────────────────────────────────────────────────

    def resources(data)
      NetworkModel.resources(data)
    end

    # Only roles whose value is an object (the schema's shape): a malformed entry (a list or a
    # string) is dropped here, so room loading and encounter tracking never raise on it.
    def roles_block(data)
      r = data.is_a?(Hash) ? data['roles'] : nil
      r.is_a?(Hash) ? r.select { |_k, v| v.is_a?(Hash) } : {}
    end

    # The NPC's roles in authored order with `staff` last (AccessIdentities.identity_roles adds
    # the implicit staff of an NPC with creds or a card).
    def npc_roles(npc)
      roles = AccessIdentities.identity_roles(npc)
      roles.include?('staff') ? (roles - ['staff']) + ['staff'] : roles
    end

    INDEX_KEY = :break_escape_access_work_index

    # Every room object (recursing into contents) by id: { obj, room_id, room }. Inside
    # with_index for the same scenario hash the walk is done once (review R1 M1).
    def object_index(data)
      held = Thread.current[INDEX_KEY]
      return held[1] if held && held[0].equal?(data)

      build_object_index(data)
    end

    def build_object_index(data)
      NetworkModel.room_objects(data).each_with_object({}) do |e, h|
        id = e[:object]['id']
        h[id] ||= { obj: e[:object], room_id: e[:room_id], room: e[:room] } if id.is_a?(String) && !id.empty?
      end
    end

    # Runs the block with the object index of `data` built once and reused (compared by
    # identity, dropped when the block ends, so a later change to the scenario hash is seen).
    # Nests: an inner call for the same hash reuses the outer index.
    def with_index(data)
      held = Thread.current[INDEX_KEY]
      return yield if held && held[0].equal?(data)

      Thread.current[INDEX_KEY] = [data, build_object_index(data)]
      begin
        yield
      ensure
        Thread.current[INDEX_KEY] = held
      end
    end

    def object(data, id)
      (id.is_a?(String) ? object_index(data)[id]&.dig(:obj) : nil)
    end

    # ── work list, frustration, workarounds ─────────────────────────────

    # The NPC's resolved work list: the union of its roles' workNeeds (roles in order, staff
    # last), then its own entries ("x" or "+x" adds, "-x" removes). Ids only, in order.
    def work_list(data, npc)
      return [] unless npc.is_a?(Hash)

      out = []
      roles = roles_block(data)
      npc_roles(npc).each do |role|
        Array(roles.dig(role, 'workNeeds')).each do |id|
          next unless id.is_a?(String)

          id = id.delete_prefix('+')
          out << id unless id.empty? || id.start_with?('-') || out.include?(id)
        end
      end
      Array(npc['workNeeds']).each do |entry|
        next unless entry.is_a?(String) && !entry.empty?

        if entry.start_with?('-')
          out.delete(entry[1..])
        else
          id = entry.delete_prefix('+')
          out << id unless id.empty? || out.include?(id)
        end
      end
      out
    end

    # Defaults, then each field from the first of the NPC's roles that sets it, then its own
    def frustration(data, npc)
      out = FRUSTRATION_DEFAULTS.dup
      roles = roles_block(data)
      FRUSTRATION_DEFAULTS.each_key do |field|
        role = npc_roles(npc).find { |r| roles.dig(r, 'frustration').is_a?(Hash) && roles.dig(r, 'frustration', field).is_a?(Numeric) }
        out[field] = roles.dig(role, 'frustration', field) if role
      end
      own = npc.is_a?(Hash) && npc['frustration'].is_a?(Hash) ? npc['frustration'] : {}
      FRUSTRATION_DEFAULTS.each_key { |f| out[f] = own[f] if own[f].is_a?(Numeric) }
      FRUSTRATION_BOUNDS.each { |f, (lo, hi)| out[f] = out[f].to_f.clamp(lo, hi) }
      out
    end

    # The NPC's own list, else the first of its roles that has one; never merged
    def workarounds(data, npc)
      return npc['workarounds'].select { |w| w.is_a?(Hash) } if npc.is_a?(Hash) && npc['workarounds'].is_a?(Array)

      roles = roles_block(data)
      role = npc_roles(npc).find { |r| roles.dig(r, 'workarounds').is_a?(Array) }
      role ? roles.dig(role, 'workarounds').select { |w| w.is_a?(Hash) } : []
    end

    def need?(npc, name)
      npc.is_a?(Hash) && npc['needs'].is_a?(Hash) && npc['needs'][name].is_a?(Hash)
    end

    # A `work` plan: a work need and a non-empty resolved list (plan 5.2, "judged")
    def work_plan?(data, npc)
      need?(npc, 'work') && !work_list(data, npc).empty?
    end

    def phone?(npc)
      npc.is_a?(Hash) && npc['phone'] != false
    end

    # Whether an NPC's ink or JSON record offers an item type (Friendface phone review R1 M1 and
    # R2 M1, m2): a give_item tag for the type, with or without a `|` or `:` selector, or a
    # give_npc_inventory_items tag whose comma filter is empty or names the type. Read by the
    # server (SocialFeed#npc_offers_item?) and by the validator, so the two cannot drift. `text`
    # is a compiled story, an .ink source or a JSON record; a tag ends at a quote, a backslash
    # (an escape in JSON), a newline or the next `#` (another ink tag on the same line).
    GIVE_INVENTORY_RE = /give_npc_inventory_items(?:\s*:([^"\\\n#]*))?/.freeze

    # The engine trims around the first colon (chat-helpers.js), so `give_item : type` gives too
    # (review R3 n1). The type must be literal: a tag built from an ink variable never matches.
    def give_item_re(type)
      /give_item\s*:\s*#{Regexp.escape(type.to_s)}(?![\w-])/
    end

    def offers_item_text?(text, type)
      return false unless text.is_a?(String) && type.is_a?(String) && !type.empty?
      return true if text.match?(give_item_re(type))

      text.scan(GIVE_INVENTORY_RE).any? do |(param)|
        types = param.to_s.split(',').map(&:strip).reject(&:empty?)
        types.empty? || types.include?(type)
      end
    end

    # The texts an NPC's offers are read from: its JSON record without itemsHeld, then its story,
    # found by `story_file` (storyPath -> path or nil; the server and the validator each resolve
    # it their own way)
    def offer_texts(npc, &story_file)
      return [] unless npc.is_a?(Hash)

      texts = [JSON.generate(npc.reject { |k, _| k == 'itemsHeld' })]
      sp = npc['storyPath']
      if sp.is_a?(String) && !sp.empty? && story_file
        path = story_file.call(sp)
        texts << File.read(path) if path && File.exist?(path)
      end
      texts
    end

    # Judged: work with a plan, or social_media
    def judged?(data, npc, need)
      case need
      when 'work' then work_plan?(data, npc)
      when 'social_media' then need?(npc, 'social_media')
      else false
      end
    end

    def defer_min(npc)
      v = npc.is_a?(Hash) ? npc['needsDeferMin'] : nil
      v.is_a?(Numeric) && v.positive? ? v.to_f.clamp(0.1, 120) : NEEDS_DEFER_MIN
    end

    # ── objects: affordances, use times, desks ──────────────────────────

    # Read once per process (review R2 n4): after editing office-presets.json in development,
    # restart the server before its floors and places follow the edit.
    def preset_table
      @preset_table ||= File.file?(PRESETS_FILE) ? (JSON.parse(File.read(PRESETS_FILE))['presets'] || {}) : {}
    end

    def presets_on?(data)
      data.is_a?(Hash) && data['officePresets'] == true
    end

    # office-presets.js presetIdFor, ignoring the scenario switch. One difference: Ruby treats
    # `"lockType": ""` as set where the JS treats it as unset; no scenario authors an empty
    # lockType, so the two agree on every real object.
    def preset_id(obj)
      return nil unless obj.is_a?(Hash)
      return nil if !obj['id'].is_a?(String) || obj['id'].empty? || obj['decor'] == true
      return nil if obj['affordance'] == false || obj['takeable'] == true || obj['lockType']
      return (preset_table.key?(obj['officeType']) ? obj['officeType'] : nil) if obj['officeType'].is_a?(String)

      preset_table.find { |_id, p| Array(p['types']).include?(obj['type']) }&.first
    end

    # The object's affordance: its own fields over its preset (presets on); nil for none
    def affordance(data, obj)
      return nil if !obj.is_a?(Hash) || obj['affordance'] == false

      own = obj['affordance'].is_a?(Hash) ? obj['affordance'] : nil
      pid = presets_on?(data) ? preset_id(obj) : nil
      return own unless pid

      (preset_table.dig(pid, 'affordance') || {}).merge(own || {})
    end

    def satisfies?(data, obj, need)
      Array(affordance(data, obj)&.dig('satisfies')).include?(need)
    end

    # The needs system's use time: authored, else the preset's, else 20 seconds
    def use_seconds(data, obj)
      v = affordance(data, obj)&.dig('useSeconds')
      v.is_a?(Numeric) && v.finite? ? v.to_f.clamp(0, 600) : NEEDS_DEFAULT_USE_SECONDS
    end

    # A desk (plan 5.2): a workstation by isWorkstation's rule, or an object whose preset is desk_pc.
    # isWorkstation tests the id for truthiness; here it must be a non-empty string (an object
    # with no usable id is never a place, so the answer is the same).
    def desk?(data, obj)
      return false unless obj.is_a?(Hash)
      return true if obj['id'].is_a?(String) && !obj['id'].empty? &&
                     (obj['workstation'] == true || obj.key?('locksScreenOnLeave') || obj.key?('lockChance') || obj['lockType'] == 'login')

      presets_on?(data) && preset_id(obj) == 'desk_pc'
    end

    # affordance.shared (5.14): a desk anyone may use; a blocking policy still rules out social media
    def shared_desk_for?(data, obj, need)
      affordance(data, obj)&.dig('shared') == true &&
        !(need == 'social_media' && policy_of(data, obj)&.dig('social') == 'blocked')
    end

    def station(data, npc)
      home = npc.is_a?(Hash) ? npc['needsHome'] : nil
      home.is_a?(String) ? object(data, home) : nil
    end

    # PCs the NPC's borrow_session workarounds name. Not a place, station or cause yet: in
    # sub-slice A nothing is handed over, and naming a borrow PC before its hand-over would let a
    # report learn the workaround (review R1 M2). Sub-slice H adds a handed-over borrow PC back
    # to places, can_fail? and cause_belongs?. The validator still reads it for its mutters check.
    def borrow_pcs(data, npc)
      workarounds(data, npc).filter_map { |w| w['pc'] if w['do'] == 'borrow_session' && w['pc'].is_a?(String) }.uniq
    end

    # The NPC's places for a judged need (plan 9.1): its own station, or an object that satisfies
    # the need and is not a desk. Ids, sorted. (A PC a handed-over borrow_session names joins in
    # sub-slice H; see borrow_pcs.)
    def places(data, npc, need)
      with_index(data) do
        out = []
        st = station(data, npc)
        out << st['id'] if st && (satisfies?(data, st, need) || social_station?(data, npc, need))
        object_index(data).each_value do |e|
          o = e[:obj]
          out << o['id'] if satisfies?(data, o, need) && (!desk?(data, o) || shared_desk_for?(data, o, need))
        end
        out.uniq.sort
      end
    end

    # places for the pace floors: a shared desk counts for anyone the room limits let in, the
    # client's rule (npc-needs.js _permitted), so no floor is stricter than what the client allows
    def pace_places(data, npc, need)
      with_index(data) do
        st = station(data, npc)
        places(data, npc, need).select do |id|
          o = object(data, id)
          (st && st['id'] == id) || !desk?(data, o) || permitted?(data, npc, o, object_index(data)[id][:room_id])
        end
      end
    end

    # needsRooms, needsAvoidRooms and needsPrivateTo (never the home room), and a private object
    # only for its owner
    def permitted?(data, npc, obj, room_id)
      return false if obj['private'] == true && !Array(obj['owner']).include?(npc['id'])
      return true if room_id == home_room(data, npc)

      allow = npc['needsRooms']
      return false if allow.is_a?(Array) && !allow.include?(room_id)
      return false if Array(npc['needsAvoidRooms']).include?(room_id)

      priv = data.dig('rooms', room_id, 'needsPrivateTo')
      !priv.is_a?(Array) || priv.include?(npc['id'])
    end

    # As npc-needs.js _homeRoom: needsHome's room, else the needsHome object's, else the NPC's own
    def home_room(data, npc)
      home = npc.is_a?(Hash) ? npc['needsHome'] : nil
      return home['room'] if home.is_a?(Hash) && home['room'].is_a?(String)

      (home.is_a?(String) && object_index(data)[home]&.dig(:room_id)) ||
        AccessIdentities.room_npcs(data).find { |e| e[:npc].equal?(npc) || e[:npc]['id'] == npc['id'] }&.dig(:room)
    end

    # The NPC's shortest use time for a need over its places (and, for social_media with a
    # phone, the phone use); 20 seconds when it has none
    def shortest_use_seconds(data, npc, need)
      with_index(data) do
        here = pace_places(data, npc, need)
        st = station(data, npc)
        # Sub-slice C (8.1): a social_media use at the own PC takes socialUse's time, not the PC's
        own = need == 'social_media' && st ? st['id'] : nil
        times = here.reject { |id| id == own }.map { |id| use_seconds(data, object(data, id)) }
        if need == 'social_media'
          su = npc.is_a?(Hash) && npc['socialUse'].is_a?(Hash) ? npc['socialUse']['useSeconds'] : nil
          social = su.is_a?(Numeric) ? su.to_f.clamp(0, 600) : SOCIAL_USE_SECONDS
          times << social if phone?(npc) || (st && here.include?(st['id']))
        end
        times.min || NEEDS_DEFAULT_USE_SECONDS
      end
    end

    # Sub-slice C (plan 8.1): for social_media the NPC's own workstation is a source whatever its
    # affordance says (a use there takes socialUse's time and restores). Mirrors npc-needs.js
    # _socialStation.
    def social_station?(data, npc, need)
      return false unless need == 'social_media' && need?(npc, 'social_media')

      st = station(data, npc)
      !st.nil? && desk?(data, st)
    end

    # ── social media feeds (sub-slice C, plan 8.3) ──────────────────────

    # The feed's posts (hashes with a non-empty string id), or [] for an NPC with no feed
    def feed_posts(npc)
      f = npc.is_a?(Hash) ? npc['feed'] : nil
      posts = f.is_a?(Hash) && f['posts'].is_a?(Array) ? f['posts'] : []
      posts.select { |p| p.is_a?(Hash) && present_string?(p['id']) }
    end

    # Whether the NPC posts at all: a feed with posts and a usable social_media need, one with a
    # numeric decayPerMin above 0 (route check 2). Review C R1 n1: a need the server cannot pace
    # (a string or missing decayPerMin) is no feed, rather than a feed with no floor.
    def feeds?(npc)
      return false unless need?(npc, 'social_media') && !feed_posts(npc).empty?

      decay = npc['needs']['social_media']['decayPerMin']
      decay.is_a?(Numeric) && decay.positive?
    end

    # Every fact id a room NPC's feed post names, sorted: withheld from the bootstrap's
    # social.intelFacts until its post is out
    def feed_facts(data)
      # C3: a reply is never an own post, so a fact wrongly authored on one is not withheld with no
      # post to grant it (ACCESS_MODEL_SLICE_9_2_C3_PLAN.md section 3)
      AccessIdentities.room_npcs(data).flat_map { |e| own_feed_posts(e[:npc]).map { |p| p['fact'] } }
                      .select { |f| present_string?(f) }.uniq.sort
    end

    SOCIAL_RESTORES = 60 # plan 8.1: socialUse.restores default

    # The post period of plan 8.3, in seconds of game time: min(restores, 100 - urgentAt) /
    # decayPerMin minutes, with the smallest restores among the NPC's options (socialUse for the
    # phone and its own PC; each non-desk place's affordance) taken at the low end of the need's
    # jitter. nil for an NPC with no valid social_media need.
    def post_period_seconds(data, npc)
      n = need?(npc, 'social_media') ? npc['needs']['social_media'] : nil
      return nil unless n

      decay = n['decayPerMin'].is_a?(Numeric) ? n['decayPerMin'].to_f : 0
      return nil unless decay.positive?

      # Clamped as the client's normaliseNeed clamps them (review C R1 n1)
      urgent = n['urgentAt'].is_a?(Numeric) ? n['urgentAt'].to_f.clamp(1, 99) : 0
      jitter = n['jitterPct'].is_a?(Numeric) ? n['jitterPct'].to_f.clamp(0, 50) : 0
      su = npc['socialUse'].is_a?(Hash) ? npc['socialUse']['restores'] : nil
      options = [su.is_a?(Numeric) ? su.to_f.clamp(0, 100) : SOCIAL_RESTORES]
      st = station(data, npc)
      pace_places(data, npc, 'social_media').each do |id|
        next if st && st['id'] == id

        obj = object(data, id)
        r = affordance(data, obj)&.dig('restores')
        # A shared desk with no restores is left out: counted as 0 it would take the floor to nothing
        next if shared_desk_for?(data, obj, 'social_media') && !(r.is_a?(Numeric) && r.positive?)

        options << (r.is_a?(Numeric) ? r.to_f : 0)
      end
      restores = options.min * (1 - (jitter / 100))
      ([restores, 100 - urgent].min / decay) * 60
    end

    # The server's post floor (plan 9.1): 0.9 of the period less the 3 second allowance the other
    # floors give, not below 0
    def post_floor(data, npc)
      period = post_period_seconds(data, npc)
      period ? [(0.9 * period) - 3, 0].max : 0
    end

    # ── reactive feed posts (sub-slice C2, plan ACCESS_MODEL_SLICE_9_2_C2_PLAN.md) ────────
    #
    # A feed post with a `when` is a reactive post: the server serves it only when its condition
    # holds, read from state the server already records. A post with no `when` is an ordered post
    # (C's behaviour). `feed.order` interleaves the two kinds. All of the selection, the condition
    # evaluation and the static reachability live here so the route and the validator share one
    # copy and cannot drift.

    FEED_ORDERS = %w[facts_first reactive_first mixed].freeze
    # q38: a met use counts for needMet once the last failure of that need is this old (seconds)
    NEED_MET_QUIET_S = 5

    WHEN_KEYS = %w[frustrationAtLeast frustrationBelow cause need workaround needMet global].freeze

    def reactive_post?(post)
      post.is_a?(Hash) && post['when'].is_a?(Hash)
    end

    def feed_order(npc)
      o = npc.is_a?(Hash) ? npc.dig('feed', 'order') : nil
      FEED_ORDERS.include?(o) ? o : 'facts_first'
    end

    # The post ids a feedRevealed entry records as shown, in reveal order. C2 stores `shown`; a
    # game saved under C holds `{ n, at }`, so a legacy entry migrates to the first `n` ids of
    # the feed's posts (authored order) that have no `when` (C served `posts[0..n-1]`, all ordered).
    def feed_shown_ids(npc, entry)
      return [] unless entry.is_a?(Hash)

      shown = entry['shown']
      # C2 R1 n4: a saved id the scenario no longer has is dropped, so `revealed`, the next post's
      # index and GET /scenario's block all count the same posts
      if shown.is_a?(Array)
        known = feed_posts(npc).map { |p| p['id'] }
        return shown.select { |i| present_string?(i) && known.include?(i) }
      end

      n = entry['n'].is_a?(Integer) ? [entry['n'], 0].max : 0
      feed_posts(npc).reject { |p| reactive_post?(p) || reply_post?(p) }.first(n).map { |p| p['id'] }
    end

    # The extracted live checks (plan 3): a cause condition and a global condition, pure over the
    # arguments. `globals` is player globals merged over the scenario defaults by key presence;
    # `lockout_keys` is player_state.loginLockouts, pre-gated by the per-NPC check record (empty
    # when no check holds), so a `locked_out` cause matches only behind the record.
    # Delegates to NetworkModel.truthy?, the single Ruby truthy source, so frustration, the feed
    # and outages read a global's truthiness one way.
    def truthy_global?(value)
      NetworkModel.truthy?(value)
    end

    def globals_hold?(cond, globals)
      globals = {} unless globals.is_a?(Hash)
      case cond
      when String then truthy_global?(globals[cond])
      when Hash then cond.all? { |k, v| globals[k.to_s] == v }
      else false
      end
    end

    # A per-cause primitive: it takes a full cause `{ 'id', 'why' }` and branches on the `why`.
    # The same rule NpcFrustration#frustration_cause_holds? used, lifted out so the live route and
    # the frustration path share one copy.
    def cause_holds?(data, npc, need, cause, globals, lockout_keys)
      return false unless cause.is_a?(Hash)

      globals = {} unless globals.is_a?(Hash)
      id = cause['id']
      case cause['why']
      when 'down'
        cond = resources(data)[id]&.dig('offWhen')
        off_when_present?(cond) && globals_hold?(cond, globals)
      when 'unreachable'
        rt = routes(data, npc, resources(data)[id])
        # Format 1 (step 8a): a route entry is a network's outage condition (offWhen, requireGlobal
        # form), evaluated by globals_hold? so the { name: value } form takes a route down too. A
        # route is open while none of its conditions holds; unreachable means every route is down.
        !rt.nil? && rt.none? { |route| route.none? { |cond| globals_hold?(cond, globals) } }
      when 'no_access'
        !admitted?(resources(data)[id], npc)
      when 'off'
        cond = object_off_when(object(data, id))
        !cond.nil? && globals_hold?(cond, globals)
      when 'social_blocked'
        need == 'social_media' && social_blocked?(data, npc)
      when 'locked_out'
        locked_out_at?(npc, object(data, id), lockout_keys)
      when 'usb_refused'
        need == 'work' && usb_habit_refused?(data, npc) && station(data, npc)&.dig('id') == id
      else
        false
      end
    end

    # The candidate causes of a `why` the NPC can meet for a need (plan 3): the NPC's work-list
    # resources for down/unreachable/no_access, its station for off/social_blocked/locked_out.
    def cause_candidates(data, npc, need, why)
      st = station(data, npc)
      case why
      when 'down', 'unreachable', 'no_access'
        return [] unless need == 'work'

        work_list(data, npc).select { |id| resources(data).key?(id) }.map { |id| { 'id' => id, 'why' => why } }
      when 'off'
        st ? [{ 'id' => st['id'], 'why' => 'off' }] : []
      when 'social_blocked'
        need == 'social_media' && st ? [{ 'id' => st['id'], 'why' => 'social_blocked' }] : []
      when 'locked_out'
        LOCKOUT_NEEDS.include?(need) && st ? [{ 'id' => st['id'], 'why' => 'locked_out' }] : []
      when 'usb_refused'
        need == 'work' && st ? [{ 'id' => st['id'], 'why' => 'usb_refused' }] : []
      else
        []
      end
    end

    # Whether a cause with this `why` still holds now for the NPC and need: a per-why enumeration
    # over the candidate causes, true when any one holds by cause_holds? (so "Printer's down AGAIN"
    # fires only while a down-able work resource is actually down).
    def cause_why_holds?(data, npc, need, why, globals, lockout_keys)
      cause_candidates(data, npc, need, why).any? { |c| cause_holds?(data, npc, need, c, globals, lockout_keys) }
    end

    # The static sibling of cause_why_holds? (plan 3): can a cause with this `why` ever hold for
    # the NPC and need, from the scenario alone. Mirrors the can_fail? pieces.
    def cause_why_reachable?(data, npc, need, why)
      st = station(data, npc)
      case why
      when 'down'
        need == 'work' && work_list(data, npc).any? { |id| off_when_present?(resources(data)[id]&.dig('offWhen')) }
      when 'unreachable'
        need == 'work' && work_list(data, npc).any? do |id|
          r = resources(data)[id]
          r && (rt = routes(data, npc, r)) && (rt.empty? || rt.any? { |route| !route.empty? })
        end
      when 'no_access'
        need == 'work' && work_list(data, npc).any? { |id| (r = resources(data)[id]) && !admitted?(r, npc) }
      when 'off'
        !st.nil? && off_when?(data, st)
      when 'social_blocked'
        need == 'social_media' && social_blocked?(data, npc)
      when 'locked_out'
        LOCKOUT_NEEDS.include?(need) && lockout_station?(data, npc)
      when 'usb_refused'
        need == 'work' && usb_habit_refused?(data, npc)
      else
        false
      end
    end

    # ── condition evaluation (live) ─────────────────────────────────────

    # Whether a `when` holds now: every predicate holds (logical AND). `entry` is the NPC's raw
    # npcFrustration record, or nil before it has one (then every predicate but `global` is false).
    # `met_use` is { 'need' =>, 'at' => } for the met use a request is for (a feed request after a
    # met social media use), else nil (see need_met_now?).
    def when_holds?(data, npc, cond, entry, globals, lockout_keys, met_use = nil)
      return false unless cond.is_a?(Hash) && !cond.empty?

      need = cond['need'].is_a?(String) ? cond['need'] : nil
      cond.all? { |key, val| when_predicate_holds?(data, npc, key, val, need, entry, globals, lockout_keys, met_use) }
    end

    def when_predicate_holds?(data, npc, key, val, need, entry, globals, lockout_keys, met_use = nil)
      case key
      when 'need'
        true # a scope for cause/needMet, not a predicate of its own
      when 'global'
        globals_hold?(val, globals)
      when 'frustrationAtLeast'
        entry.is_a?(Hash) && entry['level'].to_f >= val.to_f
      when 'frustrationBelow'
        entry.is_a?(Hash) && entry['level'].to_f < val.to_f
      when 'workaround'
        entry.is_a?(Hash) && workaround_performed?(data, npc, val, entry)
      when 'needMet'
        entry.is_a?(Hash) && need_met_now?(val, need, entry, met_use)
      when 'cause'
        entry.is_a?(Hash) && cause_predicate_holds?(data, npc, val, need, entry, globals, lockout_keys)
      else
        false
      end
    end

    # The named workaround has been performed: a lasting kind in `done`, or a repeating kind whose
    # lastSpent[index].done is true. A string matches any of the NPC's workarounds of that `do`; an
    # integer names the workarounds[index].
    def workaround_performed?(data, npc, val, entry)
      was = workarounds(data, npc)
      idxs = case val
      when Integer then [val]
      when String then was.each_index.select { |i| was[i]['do'] == val }
      else []
      end
      return false if idxs.empty?

      done = entry['done'].is_a?(Array) ? entry['done'] : []
      spent = entry['lastSpent'].is_a?(Hash) ? entry['lastSpent'] : {}
      idxs.any? do |i|
        i.is_a?(Integer) && i >= 0 && i < was.size &&
          (done.include?(i) || (spent[i.to_s].is_a?(Hash) && spent[i.to_s]['done'] == true))
      end
    end

    # "Fixed at last": the need had a recorded failure and its last event was a met use
    # (failAt set, easeAt set and later). `true` means any judged need; a `need` scope narrows it.
    # User decision q38: the met use a request is for (`met_use`, the feed request that follows a
    # met social media use) also counts once NEED_MET_QUIET_S have passed since the last failure
    # with no new one. The feed request goes at once while that use's ease waits in the report
    # queue, so without this a need that fails again between met uses (a borrower back at a
    # blocked desk) would never read as met when the request lands.
    def need_met_now?(val, need, entry, met_use = nil)
      needs = if JUDGED_NEEDS.include?(val) then [val]
      elsif val == true then (need ? [need] : JUDGED_NEEDS)
      else []
      end
      fails = entry['failAt']
      eases = entry['easeAt']
      return false unless fails.is_a?(Hash) && eases.is_a?(Hash)

      needs.any? do |n|
        next false unless fails[n]
        next true if eases[n] && eases[n].to_f > fails[n].to_f

        met_use.is_a?(Hash) && met_use['need'] == n && met_use['at'].to_f - fails[n].to_f >= NEED_MET_QUIET_S
      end
    end

    # A `cause` predicate holds only when both the NPC has actually failed at that why
    # (failWhy[need] lists it) and a cause with that why still holds now (cause_why_holds?).
    def cause_predicate_holds?(data, npc, val, need, entry, globals, lockout_keys)
      whys = Array(val).select { |w| FAIL_CAUSES.include?(w) }
      return false if whys.empty?

      needs = need ? [need] : JUDGED_NEEDS
      failwhy = entry['failWhy'].is_a?(Hash) ? entry['failWhy'] : {}
      needs.any? do |n|
        listed = Array(failwhy[n])
        whys.any? { |w| listed.include?(w) && cause_why_holds?(data, npc, n, w, globals, lockout_keys) }
      end
    end

    # ── static reachability (validator and the `done` test) ─────────────

    def declared_global?(data, val)
      names = case val
      when String then [val]
      when Hash then val.keys.map(&:to_s)
      else return false
      end
      gv = data.is_a?(Hash) ? data['globalVariables'] : nil
      gv.is_a?(Hash) && !names.empty? && names.all? { |n| gv.key?(n) }
    end

    def workaround_present?(data, npc, val)
      was = workarounds(data, npc)
      case val
      when Integer then val >= 0 && val < was.size
      when String then was.any? { |w| w['do'] == val }
      else false
      end
    end

    def cause_reachable?(data, npc, val, need)
      whys = Array(val).select { |w| FAIL_CAUSES.include?(w) }
      return false if whys.empty?

      needs = need ? [need] : JUDGED_NEEDS
      whys.any? { |w| needs.any? { |n| cause_why_reachable?(data, npc, n, w) } }
    end

    # True only when every predicate in the `when` is statically reachable for the NPC. Shared by
    # the validator's dead-post warning and the `done` test's branch (b).
    def when_reachable?(data, npc, cond)
      return false unless cond.is_a?(Hash) && !cond.empty?

      need = cond['need'].is_a?(String) ? cond['need'] : nil
      cond.all? { |key, val| when_predicate_reachable?(data, npc, key, val, need) }
    end

    def when_predicate_reachable?(data, npc, key, val, need)
      case key
      when 'need' then true
      when 'global' then declared_global?(data, val)
      when 'cause' then cause_reachable?(data, npc, val, need)
      when 'workaround' then workaround_present?(data, npc, val)
      when 'frustrationAtLeast', 'frustrationBelow', 'needMet'
        JUDGED_NEEDS.any? { |n| can_fail?(data, npc, n) }
      else
        false
      end
    end

    # ── selection and completion ────────────────────────────────────────

    # Whether the feed is finished (plan 4): the ordered queue is empty and every reactive post is
    # already shown or statically unable ever to fire. Reads only scenario reachability, never the
    # live globals or lockouts, so a transiently-false but reachable post keeps the feed open.
    # C3: walks own posts only. An own post's alternative set is finished when any member is
    # shown, or when the post is reactive and can never fire (no reply in its place can either).
    def feed_done?(data, npc, shown)
      shown = Array(shown)
      replies = feed_replies(npc)
      own_feed_posts(npc).all? do |post|
        members = [post['id']] + replies.select { |r| r['insteadOf'] == post['id'] }.map { |r| r['id'] }
        members.any? { |m| shown.include?(m) } || (reactive_post?(post) && !when_reachable?(data, npc, post['when']))
      end
    end

    # Pick the next post to serve by the feed's `order` and the eligibility tests (plan 4).
    # Returns { 'post' => id or nil, 'done' => bool, 'to' => { 'post', 'npc' } or nil }. Pure:
    # every piece of state it reads is passed in. `feed_entry` is the feedRevealed record,
    # `frustration_entry` the raw npcFrustration[id] (or nil), `globals` the merged globals,
    # `lockout_keys` the pre-gated set. `met_use` (q38) is the met use the request is for, passed
    # on to needMet (need_met_now?). `revealed` (C3) is revealed_map of the whole feedRevealed
    # record: every served post id => { 'npc', 'seq', 'to' }, built by the server alone.
    #
    # C3 (ACCESS_MODEL_SLICE_9_2_C3_PLAN.md section 3): the walk runs over own posts only. When it
    # reaches a candidate own post P, a reply standing in for P (`insteadOf`) whose `when` holds and
    # whose thread is open is served in P's slot, the one with the oldest thread first, ties by
    # authored order; otherwise P.
    def select_feed_post(data, npc, feed_entry, frustration_entry, globals, lockout_keys = [], met_use = nil,
                         revealed: {})
      shown = feed_shown_ids(npc, feed_entry)
      replies = feed_replies(npc)
      revealed = revealed.is_a?(Hash) ? revealed : {}
      holds = ->(cond) { when_holds?(data, npc, cond, frustration_entry, globals, lockout_keys, met_use) }
      candidate = lambda do |post|
        next false if shown.include?(post['id'])
        next false if replies.any? { |r| r['insteadOf'] == post['id'] && shown.include?(r['id']) } # spent

        reactive_post?(post) ? holds.call(post['when']) : true
      end

      chosen = nil
      to = nil
      walk_order(npc).each do |post|
        next unless candidate.call(post)

        chosen = post
        best = nil
        replies.each_with_index do |r, idx|
          next unless r['insteadOf'] == post['id'] && !shown.include?(r['id'])
          next unless reply_servable_in?(r, post) && holds.call(r['when'])

          thread = open_threads(data, npc, r, revealed).min_by { |t| t[:seq] }
          next unless thread

          key = [thread[:seq], idx]
          best = [key, r, thread] if best.nil? || (key <=> best[0]).negative?
        end
        if best
          chosen = best[1]
          to = { 'post' => best[2][:post], 'npc' => best[2][:named] }
        end
        break
      end

      # `done` reflects the state after this serve: when a post is chosen it counts as shown, so
      # the reveal of the last post answers done (matching C's n + 1 >= posts.size)
      after = chosen ? shown + [chosen['id']] : shown
      { 'post' => chosen ? chosen['id'] : nil, 'done' => feed_done?(data, npc, after), 'to' => to }
    end

    # ── replies between NPCs (sub-slice C3, ACCESS_MODEL_SLICE_9_2_C3_PLAN.md) ───────────

    REPLY_FIELDS = %w[replyTo replyToComplaint insteadOf].freeze
    SEQ_MAX = (2**31) - 1
    FRIENDFACE_NAME_MAX = 40

    # A post with any reply field is a reply everywhere the server reads feeds
    def reply_post?(post)
      post.is_a?(Hash) && REPLY_FIELDS.any? { |k| !post[k].nil? }
    end

    def own_feed_posts(npc)
      feed_posts(npc).reject { |p| reply_post?(p) }
    end

    def feed_replies(npc)
      feed_posts(npc).select { |p| reply_post?(p) }
    end

    # A reply the server may ever serve: a `when`, an `insteadOf`, and exactly one of `replyTo`
    # and `replyToComplaint`, each a non-empty string
    def well_formed_reply?(post)
      return false unless reply_post?(post) && reactive_post?(post) && present_string?(post['insteadOf'])

      [present_string?(post['replyTo']), present_string?(post['replyToComplaint'])].count(true) == 1 &&
        [post['replyTo'], post['replyToComplaint']].compact.size == 1
    end

    # Runtime guards for reply R standing in for own post P: R is well formed, P is reactive and
    # carries no fact (a reply never spends a fact post), and R's replyTo is not P
    def reply_servable_in?(reply, post)
      well_formed_reply?(reply) && reactive_post?(post) && !present_string?(post['fact']) &&
        reply['replyTo'] != post['id']
    end

    # The order selection tries an NPC's own posts in, by its `order` mode (section 1)
    def walk_order(npc)
      own = own_feed_posts(npc)
      case feed_order(npc)
      when 'reactive_first' then own.select { |p| reactive_post?(p) } + own.reject { |p| reactive_post?(p) }
      when 'mixed' then own
      else own.reject { |p| reactive_post?(p) } + own.select { |p| reactive_post?(p) }
      end
    end

    # Every post id in the alternative sets of an NPC's feed: every post with a reply field (well
    # formed or not) and every own post some reply's `insteadOf` names
    def set_member_ids(npc)
      posts = feed_posts(npc)
      replies = posts.select { |p| reply_post?(p) }
      named = replies.map { |r| r['insteadOf'] }.select { |i| present_string?(i) }
      own = posts.reject { |p| reply_post?(p) }.map { |p| p['id'] }
      (replies.map { |r| r['id'] } + own.select { |i| named.include?(i) }).uniq
    end

    # A feedRevealed entry's `seq`, keeping only a non-empty string id and an integer 1..2^31-1
    def feed_seq_map(entry)
      seq = entry.is_a?(Hash) ? entry['seq'] : nil
      return {} unless seq.is_a?(Hash)

      seq.each_with_object({}) do |(k, v), out|
        out[k] = v if present_string?(k) && v.is_a?(Integer) && v >= 1 && v <= SEQ_MAX
      end
    end

    # A feedRevealed entry's `to`, keeping only entries whose post and npc are non-empty strings
    def feed_to_map(entry)
      to = entry.is_a?(Hash) ? entry['to'] : nil
      return {} unless to.is_a?(Hash)

      to.each_with_object({}) do |(k, v), out|
        next unless present_string?(k) && v.is_a?(Hash) && present_string?(v['post']) && present_string?(v['npc'])

        out[k] = { 'post' => v['post'], 'npc' => v['npc'] }
      end
    end

    # One more than the largest seq in the whole feedRevealed record, or 1; capped at 2^31-1
    def next_seq(store)
      return 1 unless store.is_a?(Hash)

      top = store.values.flat_map { |e| feed_seq_map(e).values }.max || 0
      [top + 1, SEQ_MAX].min
    end

    def room_npc(data, id)
      return nil unless present_string?(id)

      AccessIdentities.room_npcs(data).find { |e| e[:npc]['id'] == id }&.dig(:npc)
    end

    # A served reply's thread record { 'post', 'npc' } from the stored `to`, or, for a replyTo
    # reply that is not an answer, its authored replyTo and that post's poster (an edited save).
    # nil for a complaint reply or an answer with no usable `to`, which is then no word anywhere.
    def reply_target(data, npc, post, to_map)
      stored = to_map[post['id']]
      return stored if stored
      return nil unless present_string?(post['replyTo'])

      poster = AccessIdentities.room_npcs(data).find do |e|
        own_feed_posts(e[:npc]).any? { |p| p['id'] == post['replyTo'] }
      end&.dig(:npc)
      return nil if poster.nil? || poster['id'] == npc['id']

      { 'post' => post['replyTo'], 'npc' => poster['id'] }
    end

    # Every post shown on any NPC's feed => { 'npc' => npcId, 'seq' => n (0 when missing),
    # 'to' => threadPostId or nil }, from the feedRevealed record. A later entry wins on a reused id.
    def revealed_map(data, store)
      return {} unless store.is_a?(Hash)

      store.each_with_object({}) do |(npc_id, entry), out|
        npc = room_npc(data, npc_id)
        next unless npc && entry.is_a?(Hash)

        seq = feed_seq_map(entry)
        to = feed_to_map(entry)
        posts = feed_posts(npc).to_h { |p| [p['id'], p] }
        feed_shown_ids(npc, entry).each do |pid|
          post = posts[pid]
          target = reply_post?(post) ? reply_target(data, npc, post, to) : nil
          out[pid] = { 'npc' => npc_id, 'seq' => seq[pid] || 0, 'to' => target && target['post'],
                       'reply' => reply_post?(post) }
        end
      end
    end

    # The threads open to reply R by NPC X now: [{ post:, seq:, named: }]. See section 3.
    def open_threads(data, npc, reply, revealed)
      x = npc['id']
      site = npc.dig('feed', 'site')
      candidates =
        if present_string?(reply['replyTo'])
          [reply['replyTo']]
        else
          revealed.select { |_pid, rec| rec['npc'] != x }.keys
        end

      candidates.filter_map do |t|
        rec = revealed[t]
        next unless rec && !rec['reply']

        poster = room_npc(data, rec['npc'])
        tpost = poster && own_feed_posts(poster).find { |p| p['id'] == t }
        next unless tpost && poster.dig('feed', 'site') == site
        next if present_string?(reply['replyToComplaint']) && (tpost['complaint'] != reply['replyToComplaint'] || poster['id'] == x)
        next if reply['insteadOf'] == t

        words = [{ npc: poster['id'], seq: rec['seq'] }] +
                revealed.select { |_pid, r2| r2['reply'] && r2['to'] == t }.map { |_pid, r2| { npc: r2['npc'], seq: r2['seq'] } }
        next unless thread_open_to?(words, poster['id'], x)

        named = poster['id']
        if poster['id'] == x
          newest = words.reject { |w| w[:npc] == x }.max_by { |w| w[:seq] }
          named = newest[:npc]
        end
        { post: t, seq: rec['seq'], named: named }
      end
    end

    # The last-word rule and the turn rule over a thread's words ({ npc:, seq: }, the thread post
    # first), for X; the poster's own words are the thread post and her answers
    def thread_open_to?(words, poster_id, x)
      last = words.max_by { |w| w[:seq] }
      return false if last.nil? || last[:npc] == x

      mine = words.select { |w| w[:npc] == x }
      return true if mine.empty?

      newest_mine = mine.map { |w| w[:seq] }.max
      if x == poster_id
        words.any? { |w| w[:npc] != x && w[:seq] > newest_mine }
      else
        words.any? { |w| w[:npc] == poster_id && w[:seq] > newest_mine && !w.equal?(words.first) }
      end
    end

    # ── reactions (docs/achitechture/FRIENDFACE_REACTIONS_PLAN.md section 5) ─────────

    # The fixed reaction keys, in display order. Copies: REACTION_KEYS in social-feed.js and in
    # tools/playtest/lib/access_leak_scanner.rb; tests check they match this one.
    REACTION_KEYS = %w[like laugh sad angry].freeze
    REACTION_FIELDS = %w[to toComplaint key alongside].freeze

    # An NPC's `feed.reacts`, cleaned (section 5.1 step 1): hashes with a known key and exactly
    # one of `to` and `toComplaint` as non-empty strings; `alongside`, when present, a non-empty
    # string. Other keys in an entry are ignored. Each kept entry carries its authored index.
    def feed_reacts(npc)
      f = npc.is_a?(Hash) ? npc['feed'] : nil
      list = f.is_a?(Hash) ? f['reacts'] : nil
      return [] unless list.is_a?(Array)

      list.each_with_index.filter_map do |r, idx|
        next unless r.is_a?(Hash) && REACTION_KEYS.include?(r['key'])
        next unless [present_string?(r['to']), present_string?(r['toComplaint'])].count(true) == 1
        next unless r['alongside'].nil? || present_string?(r['alongside'])

        { 'to' => present_string?(r['to']) ? r['to'] : nil,
          'toComplaint' => present_string?(r['toComplaint']) ? r['toComplaint'] : nil,
          'key' => r['key'], 'alongside' => r['alongside'], 'index' => idx }
      end
    end

    # The served posts that can be a reaction's target or carry one (section 5.1, "drawable"):
    # post id => { npc:, seq:, site:, reply:, complaint: }. A post needs a seq above 0, an NPC that
    # still feeds, and, for a reply, a thread record whose post is served by a room NPC and whose
    # named NPC is a room NPC (the conditions under which feed_answer draws it).
    def drawable_feed_posts(data, store, revealed)
      by_id = AccessIdentities.room_npcs(data).to_h { |e| [e[:npc]['id'], e[:npc]] }
      revealed.each_with_object({}) do |(pid, rec), out|
        next unless rec.is_a?(Hash) && rec['seq'].is_a?(Integer) && rec['seq'].positive?

        npc = by_id[rec['npc']]
        next unless npc && feeds?(npc)

        post = feed_posts(npc).find { |p| p['id'] == pid }
        next unless post

        if reply_post?(post)
          tgt = reply_target(data, npc, post, feed_to_map(store[rec['npc']]))
          next unless tgt.is_a?(Hash)

          thread = revealed[tgt['post']]
          next unless thread.is_a?(Hash) && by_id[thread['npc']] && by_id[tgt['npc']]
        end
        out[pid] = { npc: rec['npc'], seq: rec['seq'], site: npc.dig('feed', 'site'), reply: reply_post?(post),
                     complaint: post['complaint'] }
      end
    end

    # Every visible reaction (section 5.1): { targetPostId => [{ 'npc', 'person', 'key', 'via' }] },
    # each list in key order then reactor id. Derived from the scenario and the feedRevealed record
    # only; nothing is stored. `revealed` is a revealed_map the caller already holds (built when
    # nil). `via`, when given, keeps only reactions that come out with that post, applied after the
    # one-per-(reactor, post) dedupe. Never raises on junk `reacts`.
    def feed_reactions(data, store, revealed: nil, via: nil)
      return {} unless store.is_a?(Hash)

      # Review R1 n3: most missions have no reactor, so the drawable set is built only when one
      # exists (this runs on every GET /scenario and, under the game lock, every /feed_post)
      reactors = AccessIdentities.room_npcs(data).filter_map do |e|
        x = e[:npc]
        next unless feeds?(x) && present_string?(x.dig('feed', 'person'))

        reacts = feed_reacts(x)
        [x, reacts] unless reacts.empty?
      end
      return {} if reactors.empty?

      revealed = revealed_map(data, store) unless revealed.is_a?(Hash)
      drawable = drawable_feed_posts(data, store, revealed)
      won = {}
      reactors.each do |x, reacts|
        reactor_candidates(data, store, x, reacts, drawable).each do |c|
          k = [x['id'], c[:target]]
          best = won[k]
          won[k] = c if best.nil? || ([c[:vseq], c[:index]] <=> [best[:vseq], best[:index]]).negative?
        end
      end

      out = {}
      won.each_value do |c|
        next if via && c[:via] != via

        (out[c[:target]] ||= []) << { 'npc' => c[:npc], 'person' => c[:person], 'key' => c[:key], 'via' => c[:via] }
      end
      out.each_value { |list| list.sort_by! { |r| [REACTION_KEYS.index(r['key']), r['npc']] } }
      out
    end

    # Each of reactor X's cleaned reactions that resolves to a target T and a post V it comes out
    # with: [{ npc:, person:, key:, target:, via:, vseq:, index: }]
    def reactor_candidates(data, store, x, reacts, drawable)
      xid = x['id']
      site = x.dig('feed', 'site')
      entry = store[xid]
      shown = feed_shown_ids(x, entry)
      seqs = feed_seq_map(entry)
      mine = drawable.select { |_pid, d| d[:npc] == xid }.sort_by { |_pid, d| d[:seq] }
      others = drawable.reject { |_pid, d| d[:npc] == xid || d[:site] != site }
      done_before = lambda do |tseq|
        before = shown.select { |pid| (seqs[pid] || 0) < tseq }
        !before.empty? && feed_done?(data, x, before)
      end

      reacts.filter_map do |r|
        along = r['alongside'] && mine.find { |pid, _d| pid == r['alongside'] }
        next if r['alongside'] && along.nil?

        target =
          if r['to']
            others.key?(r['to']) ? [r['to'], others[r['to']]] : nil
          else
            vents = others.select { |_pid, d| !d[:reply] && d[:complaint] == r['toComplaint'] }.sort_by { |_pid, d| d[:seq] }
            vents = vents.select { |_pid, d| d[:seq] < along[1][:seq] } if along
            vents.first
          end
        next unless target

        tid, td = target
        v =
          if along
            along[1][:seq] > td[:seq] ? along : nil
          elsif done_before.call(td[:seq])
            target
          else
            mine.find { |_pid, d| d[:seq] > td[:seq] }
          end
        next unless v

        { npc: xid, person: x['feed']['person'], key: r['key'], target: tid, via: v[0], vseq: v[1][:seq], index: r['index'] }
      end
    end

    # A reply text's literal pieces around {name}: each stripped of the spaces and punctuation at
    # its ends, empty pieces dropped. The validator's 12-character and unique-text rules and the
    # leak scanner's match read the same pieces.
    def reply_text_pieces(text)
      return [] unless text.is_a?(String)

      text.split('{name}', -1).map { |pc| pc.gsub(/\A[[:space:][:punct:]]+|[[:space:][:punct:]]+\z/, '') }.reject(&:empty?)
    end

    # The name a colleague would use for the NPC on its Friendface site: social.people forms.first
    # for its feed.person, else that person's profile name on its feed.site, else displayName, else
    # the id. Control characters removed, cut to 40 characters. The route and the validator share it.
    def friendface_name(data, npc)
      return '' unless npc.is_a?(Hash)

      person = npc.dig('feed', 'person')
      site = npc.dig('feed', 'site')
      social = data.is_a?(Hash) && data['social'].is_a?(Hash) ? data['social'] : {}
      people = social['people'].is_a?(Array) ? social['people'] : []
      entry = people.find { |p| p.is_a?(Hash) && p['id'] == person }
      first = entry && entry['forms'].is_a?(Hash) ? entry['forms']['first'] : nil
      sites = social.dig('osint', 'sites')
      st = sites.is_a?(Array) ? sites.find { |s| s.is_a?(Hash) && s['id'] == site } : nil
      prof = st && st['profiles'].is_a?(Array) ? st['profiles'].find { |p| p.is_a?(Hash) && p['person'] == person } : nil
      [first, prof && prof['name'], npc['displayName'], npc['id']].each do |c|
        next unless c.is_a?(String)

        clean = c.gsub(/[[:cntrl:]\p{Cf}]/, '')   # Cf: no bidi override or zero-width character (C3 R1 n1)
        return clean[0, FRIENDFACE_NAME_MAX] unless clean.strip.empty?
      end
      ''
    end

    # ── resources, admission, reach ─────────────────────────────────────

    def admitted?(resource, npc)
      return true unless resource.is_a?(Hash) && !resource['access'].nil?

      AccessIdentities.acl_admits?(resource['access'], npc)
    end

    def present_string?(v)
      v.is_a?(String) && !v.strip.empty?
    end

    # Format 1 (step 8a): an outage condition is "present" (can switch the thing off) when it is a
    # non-empty string or a non-empty Hash (the requireGlobal form). The shared reader for every
    # network, resource and object outage, so a bare name and the { name: value } form read one way.
    def off_when_present?(cond)
      case cond
      when String then !cond.strip.empty?
      when Hash then !cond.empty?
      else false
      end
    end

    # Routes from the NPC's home station to a resource, or nil in a scenario with no networks
    def routes(data, npc, resource)
      return nil if NetworkModel.networks(data).empty?

      st_id = npc.is_a?(Hash) ? npc['needsHome'] : nil
      entry = st_id.is_a?(String) ? object_index(data)[st_id] : nil
      net = entry ? NetworkModel.network_of(entry[:obj], entry[:room]) : nil
      NetworkModel.reach_conditions(data, net, resource)
    end

    # Routes from a borrowed PC (sub-slice H, 6.4): { resourceId => routes } for each resource in
    # the NPC's work list, or nil in a scenario with no networks. Sent in a borrow's `run`, so the
    # verdict at the hot desk uses that PC's reach.
    def routes_from(data, npc, pc_id)
      return nil if NetworkModel.networks(data).empty?

      entry = pc_id.is_a?(String) ? object_index(data)[pc_id] : nil
      net = entry ? NetworkModel.network_of(entry[:obj], entry[:room]) : nil
      res = resources(data)
      work_list(data, npc).each_with_object({}) do |id, out|
        out[id] = NetworkModel.reach_conditions(data, net, res[id]) if res[id]
      end
    end

    # The work plan the server attaches to a room NPC as `work` (plan 5.2): ids, kinds and
    # global names, never a display name or a network. nil for an NPC with no plan.
    def plan(data, npc)
      return nil unless work_plan?(data, npc)

      res = resources(data)
      needs = work_list(data, npc).filter_map do |id|
        r = res[id]
        next nil unless r

        entry = { 'id' => id, 'kind' => r['kind'].is_a?(String) ? r['kind'] : nil, 'admitted' => admitted?(r, npc) }
        entry['offWhen'] = r['offWhen'] if off_when_present?(r['offWhen'])
        entry['object'] = r['object'] if present_string?(r['object'])
        rt = routes(data, npc, r)
        entry['routes'] = rt unless rt.nil?
        entry
      end
      out = { 'breakDrain' => frustration(data, npc)['breakDrain'], 'needs' => needs }
      usb = usb_habit(npc)
      if usb
        out['usb'] = { 'every' => usb_every(npc) }
        out['usb']['setGlobal'] = usb['setGlobal'] if usb['setGlobal'].is_a?(String) && declared_global?(data, usb['setGlobal'])
        # The stick the copy goes to (USB stick, 2026-11-12): the browser copies only while the
        # NPC's record still holds an item with this id
        stick = usb_stick(npc)
        out['usb']['stick'] = stick['id'] if stick
      end
      out
    end

    # ── the USB policy (sub-slice U, plan 7), as pc-policy.js decides it ─

    USB_VALUES = %w[allowed storage_blocked blocked].freeze
    USB_CLASSES = %w[storage hid].freeze

    # Governed: a workstation by its own fields (isWorkstation), or an object naming a policy
    def usb_governed?(obj)
      return false unless obj.is_a?(Hash)

      (obj['id'].is_a?(String) && !obj['id'].empty? &&
        (obj['workstation'] == true || obj.key?('locksScreenOnLeave') || obj.key?('lockChance') || obj['lockType'] == 'login')) ||
        present_string?(obj['policy'])
    end

    # The object's effective usb value ('allowed' when its policy says nothing), nil when not governed
    def usb_policy_for(data, obj)
      return nil unless usb_governed?(obj)

      v = policy_of(data, obj)&.dig('usb')
      USB_VALUES.include?(v) ? v : 'allowed'
    end

    # Whether the object's policy refuses a held item (its usbClass); an item with no class never is.
    # `admin: true` (exactly true, S5a) is the player-side override of an admin session: nothing is
    # refused. The NPC-side readers and the validators never pass it.
    def plant_refused?(data, obj, item, admin: false)
      return false if admin == true

      usb = usb_policy_for(data, obj)
      cls = item.is_a?(Hash) ? item['usbClass'] : nil
      return false unless usb && USB_CLASSES.include?(cls)

      usb == 'blocked' || (usb == 'storage_blocked' && cls == 'storage')
    end

    # ── the USB habit (USB_HABIT_PLAN.md, user decision q39) ───────────

    USB_EVERY_DEFAULT = 2
    USB_EVERY_RANGE = (1..10).freeze

    # The NPC's habits.usb object, or nil
    def usb_habit(npc)
      h = npc.is_a?(Hash) && npc['habits'].is_a?(Hash) ? npc['habits']['usb'] : nil
      h.is_a?(Hash) ? h : nil
    end

    # Every nth judged work use at the station carries a copy to a stick (1 to 10, default 2)
    def usb_every(npc)
      v = usb_habit(npc)&.dig('every')
      v.is_a?(Integer) && USB_EVERY_RANGE.cover?(v) ? v : USB_EVERY_DEFAULT
    end

    # The stick the habit copies to (USB stick, 2026-11-12): the first `usb` item with an id in
    # the NPC's itemsHeld, or nil. The validator requires one on a habit NPC.
    def usb_stick(npc)
      return nil unless usb_habit(npc) && npc['itemsHeld'].is_a?(Array)

      # Review R2 m4: a storage stick (usbClass storage, or none); a HID device is never the habit's stick
      npc['itemsHeld'].find do |i|
        i.is_a?(Hash) && i['type'] == 'usb' && present_string?(i['id']) && [nil, 'storage'].include?(i['usbClass'])
      end
    end

    USB_STICK_DEFAULT_FILE = 'work_file.txt'
    USB_STICK_DEFAULT_TEXT = "Work in progress.\n\nCopied to finish at home tonight. Do not lose this stick."

    # The files on a habit stick: its authored `contents`, else one work_file.txt. Served only by
    # GET /container (and /unlock) to a player who holds the stick; never in room data.
    def usb_stick_files(stick)
      list = stick.is_a?(Hash) && stick['contents'].is_a?(Array) ? stick['contents'].select { |f| f.is_a?(Hash) } : []
      return list unless list.empty?

      [{ 'type' => 'text_file', 'id' => "#{stick['id']}_work_file", 'name' => USB_STICK_DEFAULT_FILE,
         'takeable' => false, 'readable' => true, 'text' => USB_STICK_DEFAULT_TEXT }]
    end

    # Every habit stick in the scenario's rooms, as [npc, stick] pairs
    def usb_habit_sticks(data)
      return [] unless data.is_a?(Hash) && data['rooms'].is_a?(Hash)

      data['rooms'].each_value.flat_map do |room|
        Array(room.is_a?(Hash) ? room['npcs'] : nil).filter_map do |npc|
          stick = usb_stick(npc)
          stick ? [npc, stick] : nil
        end
      end
    end

    # The habit can be refused: a habits.usb, a work plan and a station whose policy refuses a
    # storage stick. Static, since a policy does not change in play.
    def usb_habit_refused?(data, npc)
      return false unless usb_habit(npc) && work_plan?(data, npc)

      st = station(data, npc)
      !st.nil? && plant_refused?(data, st, { 'usbClass' => 'storage' })
    end

    # ── can fail, belongs to, owned causes ──────────────────────────────

    # Format 1 (step 8a): an object's outage condition, read from the object itself (was
    # affordance.offWhen). nil for a non-Hash object or one with no offWhen.
    def object_off_when(obj)
      obj.is_a?(Hash) ? obj['offWhen'] : nil
    end

    def off_when?(_data, obj)
      off_when_present?(object_off_when(obj))
    end

    def policy_of(data, obj)
      return nil unless data.is_a?(Hash)

      name = obj.is_a?(Hash) && present_string?(obj['policy']) ? obj['policy'] : data['defaultPolicy']
      p = present_string?(name) && data['policies'].is_a?(Hash) ? data['policies'][name] : nil
      p.is_a?(Hash) ? p : nil
    end

    def social_blocked?(data, npc)
      policy_of(data, station(data, npc))&.dig('social') == 'blocked'
    end

    # "Can fail" (plan 9.1): the scenario makes a failure possible for this NPC and need
    def can_fail?(data, npc, need)
      case need
      when 'work'
        return false unless work_plan?(data, npc)

        res = resources(data)
        list = work_list(data, npc).filter_map { |id| res[id] }
        return true if list.any? { |r| !admitted?(r, npc) || off_when_present?(r['offWhen']) }
        return true if list.any? { |r| (rt = routes(data, npc, r)) && (rt.empty? || rt.any? { |route| !route.empty? }) }

        # Sub-slice L (6.6): its own sign-in PC under a policy with maxAttempts can lock it out
        return true if lockout_station?(data, npc)
        # The USB habit (q39): its station's policy refuses the stick
        return true if usb_habit_refused?(data, npc)

        # The station only: a borrow PC counts once handed over (sub-slice H; review R1 M2)
        off_when?(data, station(data, npc))
      when 'social_media'
        return false unless need?(npc, 'social_media') && !phone?(npc)

        st = station(data, npc)
        # q33 (2026-11-12): a lockout stops every use of the PC, social media too; with no phone
        # the NPC's attempt there fails, as for work
        !st.nil? && (social_blocked?(data, npc) || off_when?(data, st) || lockout_station?(data, npc))
      else
        false
      end
    end

    # Whether a cause in a report names this NPC's own thing (plan 9.1, "Belongs to the NPC")
    def cause_belongs?(data, npc, need, cause)
      return false unless cause.is_a?(Hash) && FAIL_CAUSES.include?(cause['why'].to_s) && cause['id'].is_a?(String)

      id = cause['id']
      case cause['why']
      when 'down', 'unreachable'
        need == 'work' && work_list(data, npc).include?(id) && resources(data).key?(id)
      when 'no_access'
        need == 'work' && work_list(data, npc).include?(id) && !admitted?(resources(data)[id], npc)
      when 'usb_refused' # the USB habit (q39): a work use at the station only, of an NPC whose
        # habit its station refuses (review R1 m2)
        st = station(data, npc)
        need == 'work' && !st.nil? && st['id'] == id && usb_habit_refused?(data, npc)
      else # off, locked_out, social_blocked: the station only (a lockout is per PC, and a failed
        # borrowed use is never reported, 6.4)
        st = station(data, npc)
        !st.nil? && st['id'] == id
      end
    end

    # The causes the server owns that hold for an NPC and need (plan 9.1, gate 2): none can
    # clear in play. `lockouts` is player_state.loginLockouts (sub-slice L reads it).
    def owned_causes(data, npc, need, lockouts = nil)
      out = []
      if need == 'work' && work_plan?(data, npc)
        res = resources(data)
        work_list(data, npc).each do |id|
          r = res[id]
          next unless r

          out << { 'id' => id, 'why' => 'no_access' } unless admitted?(r, npc)
          rt = routes(data, npc, r)
          out << { 'id' => id, 'why' => 'unreachable' } if rt && rt.empty?
        end
      end
      st = station(data, npc)
      out << { 'id' => st['id'], 'why' => 'social_blocked' } if need == 'social_media' && st && social_blocked?(data, npc)
      # Sub-slice L, widened by user decision q33 (2026-11-12): a lockout stops every use of the
      # PC, so it is an owned cause for social_media as well as work, and an ease at the station
      # for either need is refused
      out << { 'id' => st['id'], 'why' => 'locked_out' } if LOCKOUT_NEEDS.include?(need) && st && locked_out_at?(npc, st, lockouts)
      out
    end

    # Sub-slice L (6.6): the NPC's own station is a sign-in PC it owns (no owner, or its
    # own id there), the NPC has an account, and the PC's policy (its own, else defaultPolicy)
    # sets a positive maxAttempts. Only then can a lockout stop its work, and only then does the
    # server answer a `check` for it.
    def lockout_station?(data, npc)
      lockout_pc?(data, npc, station(data, npc))
    end

    # q36: the same test for any PC the NPC signs in at (its station, or a borrowed hot desk, which
    # has no owner): a sign-in PC, not owned by someone else, under a policy with a positive
    # maxAttempts, for an NPC with an account
    def lockout_pc?(data, npc, st)
      return false unless st.is_a?(Hash) && AccessIdentities.login_pc?(st) && AccessIdentities.account?(npc)

      owner = st['owner']
      return false if present_string?(owner) && owner != npc['id']
      return false if st['maxAttempts'] == 0

      max = policy_of(data, st)&.dig('maxAttempts')
      max.is_a?(Numeric) && max.positive?
    end

    # Sub-slice L: whether loginLockouts (a list of "pcId|username" keys) holds the NPC's
    # username at its station
    def locked_out_at?(npc, st, lockouts)
      return false unless lockouts.is_a?(Array) && AccessIdentities.account?(npc)

      key = AccessIdentities.lockout_key(st['id'], npc.dig('creds', 'username'))
      lockouts.include?(key)
    end

    # The pace floors (plan 9.1), in seconds of server time
    def park_floor(npc)
      (0.9 * defer_min(npc) * 60) - 3
    end
    # `u` is the shortest use over AccessWork.places, which leaves out a handed-over hot desk
    # (sub-slice H) on purpose: the floor is then stricter, not looser, and honest eases are
    # spaced by the need's period, so nothing honest is refused (review R1 n3)
    def use_floor(data, npc, need)
      [(0.9 * shortest_use_seconds(data, npc, need)) - 3, 0].max
    end
  end
end
